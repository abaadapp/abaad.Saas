<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Support\GoodsReceipts;
use App\Support\Profitability;
use App\Support\SupplierBillMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * ‏‏المشتريات المخزونيّة بسند (`StockPurchases`): بنودٌ بمنتجٍ وفرعٍ وكمّيّةٍ وتكلفةٍ وخصمٍ وضريبة — والرفُّ والتكلفةُ يتحرّكان عند الاستلام المعتمَد وحدَه.
 *
 * كلُّ خطوةٍ من بابها الحقيقيّ: إنشاءُ السند ← استلامٌ ← اعتمادُ الاستلام ← اعتمادُ السند ← سداد ← بيع. وبعد كلّ خطوةٍ يُسأل الدفتر
 * (المخزون، «مستلمة بلا فاتورة»، الدائنون، ضريبة المدخلات، تكلفة المبيعات، ميزان المراجعة) وبطاقةُ المنتج.
 */
class AStockPurchaseMovesTheShelfOnlyAtReceiptTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @param  list<array<string, mixed>>  $items */
    private function stockBill(array $items, array $over = []): ?SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.stock.store'), $over + [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id,
            'supplier_ref' => 'S-'.random_int(1000, 999999), 'issued_at' => '2027-02-10', 'tax_rate' => 5, 'items' => $items,
        ]);

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->first();
    }

    private function line(Product $p, int $qty, float $cost, ?float $discount = null): array
    {
        return array_filter(['product_id' => $p->id, 'quantity' => $qty, 'cost' => $cost, 'discount' => $discount], fn ($v) => $v !== null);
    }

    private function ledgerNet(): float
    {
        $rows = JournalLine::query()->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->whereIn('accounts.type', ['إيراد', 'مصروف'])
            ->get(['accounts.type', 'journal_lines.debit', 'journal_lines.credit']);

        return round($rows->sum(fn ($r) => $r->credit - $r->debit), 3);
    }

    private function nothingChanged(Product $p, int $entries, int $qty, float $cost): void
    {
        $this->assertSame($entries, $this->entries());
        $this->assertSame($qty, (int) $p->fresh()->quantity);
        $this->assertSame($cost, (float) $p->fresh()->cost);
    }

    /* ─────────── إنشاءُ السند: لا قيدَ ولا رفَّ ولا تكلفة ─────────── */

    public function test_creating_the_bill_writes_lines_and_totals_but_neither_stock_nor_cost_nor_ledger(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);

        // ١٠ × ٦ − خصمُ البند ٥ = ٥٥؛ ضريبة ٥٪ = ٢٫٧٥؛ الإجماليّ ٥٧٫٧٥
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);

        $this->assertNotNull($inv);
        $this->assertSame('stock', $inv->purchase_nature);
        $this->assertSame($this->branch->id, (int) $inv->branch_id);
        $this->assertSame(55.0, (float) $inv->subtotal);
        $this->assertSame(2.75, (float) $inv->tax);
        $this->assertSame(57.75, (float) $inv->total);

        $po = PurchaseOrder::findOrFail($inv->purchase_order_id);
        $this->assertSame('invoice', $po->origin);
        $this->assertSame(57.75, (float) $po->total);
        $this->assertSame(5.0, (float) $po->items()->first()->discount);
        $this->assertSame($p->id, (int) $po->items()->first()->product_id);

        $this->nothingChanged($p, 0, 10, 4.0);
        $this->assertSame(0, InventoryMovement::where('business_id', $this->shop->id)->count());
    }

    /* ─────────── الاستلام: وحدَه يحرّك الرفَّ والتكلفة بالمتوسّط المرجّح ─────────── */

    public function test_receipt_moves_shelf_and_weighted_average_cost_with_the_discount_inside_it(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);
        $po = PurchaseOrder::findOrFail($inv->purchase_order_id);

        // قبل الاستلام الفعليّ: لا زيادةَ كمّيّة ولا تكلفة (ولو سُجّل الاستلامُ وانتظر الاعتماد)
        $this->post(route('admin.purchases.receive', $po->id))->assertSessionHasNoErrors();
        $this->nothingChanged($p, 0, 10, 4.0);

        $note = \App\Models\GoodsReceiptNote::where('business_id', $this->shop->id)->firstOrFail();
        $this->post(route('admin.inventory.receipts.approve', $note->id))->assertSessionHasNoErrors();

        // (١٠×٤ + ١٠×٥٫٥) ÷ ٢٠ = ٤٫٧٥ — تكلفةُ الوحدة بعد خصم البند (٦ − ٥÷١٠ = ٥٫٥)
        $this->assertSame(20, (int) $p->fresh()->quantity);
        $this->assertSame(4.75, (float) $p->fresh()->cost);
        $this->assertSame(20, (int) BranchStock::where('business_id', $this->shop->id)->where('product_id', $p->id)->where('branch_id', $this->branch->id)->value('quantity'));
        $this->assertSame(55.0, $this->bal('inventory'));
        $this->assertSame(-55.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(0.0, $this->bal('payable'));
        $this->assertTrue($this->trialBalanced());
    }

    public function test_approving_the_bill_clears_the_receipt_hold_and_never_debits_inventory_twice(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);
        $po = PurchaseOrder::findOrFail($inv->purchase_order_id);
        $this->receiveOrder($po);

        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

        $this->assertSame(55.0, $this->bal('inventory'), 'الشحنةُ الواحدة تُقيَّد مخزونًا مرّةً');
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(2.75, $this->bal('tax_input'));
        $this->assertSame(-57.75, $this->bal('payable'));
        $this->assertTrue($this->trialBalanced());
        $this->assertSame(0, \App\Models\Expense::where('business_id', $this->shop->id)->count(), 'لا مصروفَ مع شراءٍ مخزونيّ');

        // وإعادةُ الاعتماد لا تكتب قيدًا ثانيًا
        $entries = $this->entries();
        $this->post(route('admin.purchases.invoices.approve', $inv->id));
        $this->assertSame($entries, $this->entries());
    }

    public function test_unreceived_bill_is_blocked_then_overridden_and_payment_before_receipt_is_refused(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $inv = $this->stockBill([$this->line($p, 10, 6)]);

        // لا اعتمادَ بلا استلام
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasErrors('approve');
        $this->assertSame(0, $this->entries());

        // وبتجاوزٍ مكتوب يُعتمد ولا يُسدَّد: لا سلفةَ مورّدين
        $this->post(route('admin.purchases.invoices.approve', $inv->id), ['override_reason' => 'وصلت لكن لم تُسجَّل'])->assertSessionHasNoErrors();
        $before = $this->entries();
        $this->post(route('admin.purchases.invoices.pay', $inv->id), ['amount' => 10, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'pk1'])->assertSessionHasErrors();
        $this->assertSame($before, $this->entries());
        $this->assertSame(0.0, (float) $inv->fresh()->paid);
        // والكمّيّةُ لم تتحرّك بالاعتماد ولا بمحاولة السداد
        $this->assertSame(10, (int) $p->fresh()->quantity);
    }

    public function test_after_receipt_the_bill_can_be_paid_and_payment_is_not_a_new_cost(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $net = $this->ledgerNet();

        $this->post(route('admin.purchases.invoices.pay', $inv->id), ['amount' => 57.75, 'paid_at' => '2027-02-11', 'from' => 'cash', 'request_key' => 'pk2'])->assertSessionHasNoErrors();

        $this->assertSame('مدفوع', $inv->fresh()->status);
        $this->assertSame(0.0, $this->bal('payable'));
        $this->assertSame($net, $this->ledgerNet(), 'سدادُ المورّد لا يغيّر الربح');
        $this->assertSame(55.0, $this->bal('inventory'));
        $this->assertTrue($this->trialBalanced());
    }

    public function test_a_bill_approved_by_override_before_the_goods_arrive_is_not_booked_twice_when_they_do(): void
    {
        foreach ([true, false] as $vat) {
            $this->openShop($vat, SupplierBillMode::DIRECT, 'سلف'.(int) $vat);
            $p = $this->makeProduct(true, cost: 0, qty: 0);
            $inv = $this->stockBill([$this->line($p, 10, 6)]);
            $this->post(route('admin.purchases.invoices.approve', $inv->id), ['override_reason' => 'وصلت'])->assertSessionHasNoErrors();
            $booked = $this->bal('inventory');
            $this->assertSame($vat ? 60.0 : 63.0, $booked);
            $this->assertSame(0, (int) $p->fresh()->quantity, 'الاعتمادُ لا يُدخل رفًّا');

            $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));

            $this->assertSame($booked, $this->bal('inventory'), 'الشحنةُ الواحدة تُقيَّد مخزونًا مرّةً'.($vat ? ' (مسجَّل)' : ' (غيرُ مسجَّل)'));
            $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
            $this->assertSame(10, (int) $p->fresh()->quantity);
            $this->assertSame($vat ? 6.0 : 6.3, (float) $p->fresh()->cost, 'ضريبةُ غير المسجَّل في التكلفة (قرار المالك)');
            $this->assertTrue($this->trialBalanced());
        }
    }

    public function test_partial_receipt_then_bill_then_rest_books_each_unit_once(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $inv = $this->stockBill([$this->line($p, 10, 6)]);
        $po = PurchaseOrder::findOrFail($inv->purchase_order_id);

        $this->receiveOrder($po, 4);
        $this->assertSame(24.0, $this->bal('inventory'));
        // فاتورةُ كلّ الأمر على استلامٍ ناقص: تُمنع حتى تجاوز، وبه يُفرَّغ المحجوزُ ويُقيَّد الباقي
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasErrors('approve');
        $this->post(route('admin.purchases.invoices.approve', $inv->id), ['override_reason' => 'الباقي في الطريق'])->assertSessionHasNoErrors();
        $this->assertSame(60.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));

        $this->receiveOrder($po->fresh(), 6);
        $this->assertSame(60.0, $this->bal('inventory'), 'استلامُ الباقي لا يُضاعف');
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(10, (int) $p->fresh()->quantity);
        $this->assertSame(6.0, (float) $p->fresh()->cost);
        $this->assertTrue($this->trialBalanced());
    }

    /* ─────────── تكلفةُ المبيعات: لقطةٌ تاريخيّة، وتكلفةٌ مرّةً واحدة ─────────── */

    public function test_a_later_purchase_at_another_cost_never_changes_a_past_sales_cost_or_profit(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

        $this->sellOnTill($p, 4);
        $snapshot = (float) OrderItem::where('product_id', $p->id)->value('cost');
        $this->assertSame(4.75, $snapshot, 'لقطةُ التكلفة وقتَ البيع');
        $cogs = $this->bal('cogs');
        $this->assertSame(19.0, $cogs);
        $profit = Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));

        // شراءٌ لاحقٌ بتكلفةٍ أعلى بكثير
        $inv2 = $this->stockBill([$this->line($p, 10, 50)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv2->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv2->id))->assertSessionHasNoErrors();

        $this->assertNotSame(4.75, (float) $p->fresh()->cost, 'البطاقةُ تغيّرت بالمتوسّط');
        $this->assertSame($snapshot, (float) OrderItem::where('product_id', $p->id)->value('cost'));
        $this->assertSame($cogs, $this->bal('cogs'));
        $after = Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));
        /*
         * البيعُ والشراءُ في الفترة نفسها (فبراير): لقطةُ التكلفة وقيدُها لا يتحرّكان (أعلاه)، وربحُ الفترة يتحرّك بفرق تقريب
         * الاستلام وحدَه (#465، الخيار أ) — 16 بـ4.75 ثمّ 10 بـ50 ⇒ round3(576 ÷ 26) = 22.154، الحاملة 26×22.154 − 76 = 500.004
         * والمدفوع 500 ⇒ 0.004 دائنًا على 5910 (الحدّ 0.0005×26 = 0.013). فالربح = 61.000 + 0.004 بالضبط.
         */
        $this->assertSame(61.0, round((float) $profit['net_profit'], 3));
        $this->assertSame(-0.004, $this->bal('purchase_rounding'));
        $this->assertSame(61.004, round((float) $after['net_profit'], 3), 'ربحُ الفترة = القديم + فرق تقريب الاستلام فيها بالضبط');
        $this->assertSame(round((float) $profit['net_profit'] - $this->bal('purchase_rounding'), 3), round((float) $after['net_profit'], 3));
        $this->assertSame($this->ledgerNet(), round((float) $after['net_profit'], 3), 'لوحةُ الربح = قائمةُ الدخل من الدفتر');
    }

    public function test_a_later_purchase_in_a_later_month_leaves_the_earlier_months_profit_to_the_baisa(): void
    {
        // البيعُ في فبراير والشراءُ اللاحق في مارس: ربحُ فبراير يبقى 61.000 حرفًا، وفرقُ التقريب في مارس وحدَه
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $this->sellOnTill($p, 4);
        $feb = fn () => round((float) Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'))['net_profit'], 3);
        $this->assertSame(61.0, $feb());
        $cogsEntry = JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', Order::class)->with('lines')->get()
            ->map(fn ($e) => [$e->id, $e->entry_date?->toDateString(), $e->lines->map(fn ($l) => [$l->account_id, (string) $l->debit, (string) $l->credit])->all()])->all();

        Carbon::setTestNow('2027-03-05 10:00:00');
        $inv2 = $this->stockBill([$this->line($p, 10, 50)], ['issued_at' => '2027-03-05']);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv2->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv2->id))->assertSessionHasNoErrors();

        $this->assertSame(4.75, (float) OrderItem::where('product_id', $p->id)->value('cost'), 'لقطةُ البيع السابق ثابتة');
        $this->assertSame($cogsEntry, JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', Order::class)->with('lines')->get()
            ->map(fn ($e) => [$e->id, $e->entry_date?->toDateString(), $e->lines->map(fn ($l) => [$l->account_id, (string) $l->debit, (string) $l->credit])->all()])->all(), 'قيدُ البيع السابق لم يُمسّ');
        $this->assertSame(61.0, $feb(), 'ربحُ فبراير لا يتحرّك بيسةً بشراءٍ في مارس');
        $rounding = JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::ROUNDING_SOURCE)->sole();
        $this->assertSame('2027-03-05', $rounding->entry_date->toDateString(), 'قيدُ التقريب بتاريخ الاستلام');
        $mar = round((float) Profitability::summary($this->shop->id, Carbon::parse('2027-03-01'), Carbon::parse('2027-04-01'))['net_profit'], 3);
        $this->assertSame(0.004, $mar, 'ربحُ مارس = فرقُ التقريب فيه وحدَه');
    }

    public function test_cost_reaches_profit_once_through_cogs_and_never_as_an_expense_tracked_stock(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 0, qty: 0, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 6)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $from = Carbon::parse('2027-02-01');
        $to = Carbon::parse('2027-03-01');

        // قبل البيع: لا أثرَ للشراء على الربح (مخزونٌ لا مصروف)
        $this->assertSame(0.0, $this->ledgerNet());
        $this->assertSame(0.0, round((float) Profitability::summary($this->shop->id, $from, $to)['net_profit'], 3));

        $this->sellOnTill($p, 10);

        // ١٠ × ٢٠ = ٢٠٠ إيرادًا − تكلفة ٦٠ مرّةً واحدة = ١٤٠ (قبل ضريبة المبيعات؛ إيرادٌ بلا ضريبة)
        $this->assertSame(60.0, $this->bal('cogs'));
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(round((float) Profitability::summary($this->shop->id, $from, $to)['net_profit'], 3), $this->ledgerNet());
    }

    /* ─────────── منتجٌ غيرُ متتبَّع: آخرُ تكلفةٍ فعليّة بلا كمّيّة ولا رفّ ─────────── */

    public function test_untracked_product_stores_the_last_actual_cost_without_quantity_shelf_or_movement(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(false, cost: 3, qty: 0, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 6, 5)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));

        $this->assertSame(0, (int) $p->fresh()->quantity, 'لا يُفرض عليه تتبّع الكمّيّة');
        $this->assertSame(5.5, (float) $p->fresh()->cost, 'آخرُ تكلفةٍ فعليّة (لا متوسّطَ بلا كمّيّة)');
        $this->assertSame(0, BranchStock::where('business_id', $this->shop->id)->where('product_id', $p->id)->count());
        $this->assertSame(0, InventoryMovement::where('business_id', $this->shop->id)->count());
        $this->assertFalse($p->fresh()->tracksStock());
        // والدفترُ يقيّد المخزونَ وعاءً متّسقًا مع بيعٍ يدين cogs ويدائن inventory
        $this->assertSame(55.0, $this->bal('inventory'));

        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $this->assertSame(55.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));

        // وشراءٌ ثانٍ بتكلفةٍ أخرى: «آخر» تكلفة لا متوسّط
        $inv2 = $this->stockBill([$this->line($p, 2, 9)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv2->purchase_order_id));
        $this->assertSame(9.0, (float) $p->fresh()->cost);
        $this->assertSame(0, (int) $p->fresh()->quantity);
    }

    public function test_untracked_cost_reaches_profit_once_and_selling_keeps_the_ledger_and_the_dashboard_equal(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(false, cost: 0, qty: 0, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 6)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->ledgerNet(), 'الشراءُ لا يصل الربحَ قبل البيع');

        $this->sellOnTill($p, 10);

        $this->assertSame(60.0, $this->bal('cogs'), 'التكلفةُ مرّةً واحدة عند البيع');
        $this->assertSame(0.0, $this->bal('inventory'));
        $summary = Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));
        $this->assertSame($this->ledgerNet(), round((float) $summary['net_profit'], 3));
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertTrue($this->trialBalanced());
    }

    /* ─────────── ضريبةُ غير المسجَّل: المسارُ الجديد يحفظ سلوكَ اليوم (قياسٌ بلا تغيير) ─────────── */

    public function test_unregistered_shop_capitalises_its_tax_into_the_card_cost_on_the_new_path(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 0, qty: 0, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 10)]);
        $this->assertSame(105.0, (float) $inv->total);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

        $this->assertSame(105.0, $this->bal('inventory'), 'الضريبةُ جزءٌ من الثمن عند غير المسجَّل كما اليوم');
        $this->assertSame(0.0, $this->bal('tax_input'));
        $this->assertSame(10.5, (float) $p->fresh()->cost, 'البطاقةُ بعد الضريبة غيرِ المستردّة (قرار المالك)');
        $this->assertTrue($this->trialBalanced());
    }

    /* ─────────── رفضٌ لا يكتب شيئًا ─────────── */

    public function test_refusals_write_nothing(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $other = Business::create(['name' => 'جار', 'type' => 'عام', 'status' => 'نشط']);
        $otherBranch = Branch::create(['business_id' => $other->id, 'name' => 'ف']);
        $otherSupplier = Supplier::create(['business_id' => $other->id, 'name' => 'م']);
        $otherProduct = Product::create(['business_id' => $other->id, 'name' => 'غريب', 'price' => 1, 'cost' => 1, 'quantity' => 1, 'active' => true]);
        $boutiqueProduct = $this->makeProduct(true, name: 'بوتيك');
        $boutique = \App\Models\Boutique::create(['business_id' => $this->shop->id, 'name' => 'ب']);
        $boutiqueProduct->update(['boutique_id' => $boutique->id]);

        $cases = [
            'other shop product' => [[$this->line($otherProduct, 1, 5)], []],
            'other shop branch' => [[$this->line($p, 1, 5)], ['branch_id' => $otherBranch->id]],
            'other shop supplier' => [[$this->line($p, 1, 5)], ['supplier_id' => $otherSupplier->id]],
            'boutique goods' => [[$this->line($boutiqueProduct, 1, 5)], []],
            'discount above the line' => [[$this->line($p, 2, 5, 11)], []],
            'zero cost' => [[$this->line($p, 2, 0)], []],
        ];

        foreach ($cases as $why => [$items, $over]) {
            $this->post(route('admin.purchases.invoices.stock.store'), $over + [
                'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'R-'.$why, 'issued_at' => '2027-02-10', 'items' => $items,
            ]);
            $this->assertSame(0, SupplierInvoice::where('business_id', $this->shop->id)->count(), $why);
            $this->assertSame(0, PurchaseOrder::where('business_id', $this->shop->id)->count(), $why);
        }

        $this->assertSame(0, $this->entries());
        $this->assertSame(0, SupplierInvoice::where('business_id', $other->id)->count());
    }

    public function test_an_unchosen_shop_cannot_use_the_stock_door_and_nothing_is_written(): void
    {
        $this->openShop(true, null);
        $p = $this->makeProduct(true, cost: 4, qty: 10);

        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'U1', 'issued_at' => '2027-02-10', 'items' => [$this->line($p, 1, 5)],
        ])->assertSessionHasErrors('items');

        $this->assertSame(0, SupplierInvoice::where('business_id', $this->shop->id)->count());
        $this->assertSame(0, PurchaseOrder::where('business_id', $this->shop->id)->count());
    }

    public function test_a_duplicate_supplier_ref_is_refused_without_a_second_order(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $this->stockBill([$this->line($p, 1, 5)], ['supplier_ref' => 'DUP-1']);
        $this->stockBill([$this->line($p, 1, 5)], ['supplier_ref' => 'DUP-1']);

        $this->assertSame(1, SupplierInvoice::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, PurchaseOrder::where('business_id', $this->shop->id)->count());
    }

    public function test_closed_period_and_filed_vat_refuse_the_approval_and_write_nothing(): void
    {
        foreach (['books_closed_through' => '2027-02-28', 'vat_filed_through' => '2027-02-28'] as $key => $date) {
            $this->openShop(true, SupplierBillMode::DIRECT, 'م'.$key);
            $p = $this->makeProduct(true, cost: 4, qty: 10);
            $inv = $this->stockBill([$this->line($p, 10, 6)]);
            $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id), null, '2027-02-10');
            $entries = $this->entries();
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $date]);

            // استلامٌ بتاريخٍ داخل الفترة المقفلة يُرفض
            $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasErrors();
            $this->assertSame($entries, $this->entries(), $key);
            $this->assertSame('بانتظار الاعتماد', $inv->fresh()->approval_status, $key);
        }
    }

    /* ─────────── تعدّدُ الفروع ─────────── */

    public function test_receipt_goes_to_the_chosen_branch_shelf_only(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $inv = $this->stockBill([$this->line($p, 6, 5)], ['branch_id' => $second->id]);
        $this->assertSame($second->id, (int) $inv->branch_id);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));

        $this->assertSame(16, (int) $p->fresh()->quantity);
        $this->assertSame(6, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $second->id)->value('quantity'));
        $this->assertSame(10, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->branch->id)->value('quantity'));
    }

    /* ─────────── سعرُ البيع لا يتغيّر ─────────── */

    public function test_selling_prices_never_change(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, cost: 4, qty: 10, price: 20);
        $inv = $this->stockBill([$this->line($p, 10, 60, 100)]);
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

        $this->assertSame(20.0, (float) $p->fresh()->price);
    }

    /* ─────────── المسارُ القديم لا يتغيّر ─────────── */

    public function test_an_untracked_product_gets_no_quantity_from_a_receipt_on_every_order(): void
    {
        $this->openShop(true, null);
        $p = $this->makeProduct(false, cost: 3, qty: 0);
        $po = $this->placeOrder($p, 10, 6);
        $this->assertNull($po->origin);
        $this->receiveOrder($po);

        $this->assertSame(0, (int) $p->fresh()->quantity, 'قرارُ المالك: غيرُ المتتبَّع لا تزيد كمّيّتُه بالاستلام ولو لمتجرٍ لم يختر طريقة');
        $this->assertSame(6.0, (float) $p->fresh()->cost, 'ويحدّث تكلفتَه الأخيرةَ');
    }
}
