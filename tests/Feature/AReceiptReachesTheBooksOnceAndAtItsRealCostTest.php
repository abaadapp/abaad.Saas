<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\InventoryMovement;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\SupplierInvoice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\Support\ReceiptDefectsScenario;
use Tests\TestCase;

/**
 * ثلاثةُ عيوبٍ في مسار الاستلام والسند القائم (كلُّ أمرٍ وكلُّ متجر) — من الأبواب الحقيقيّة:
 *
 *  ١) استلامُ منتجٍ غيرِ متتبَّعٍ كان يزيد كمّيّتَه ورفَّه.
 *  ٢) سندٌ اعتُمد بتجاوزٍ قبل وصول بضاعته ثمّ استُلمت فكانت الشحنةُ تُقيَّد مخزونًا مرّتين.
 *  ٣) ضريبةُ المشتريات غيرُ المستردّةِ لمتجرٍ غيرِ مسجَّلٍ كانت تبقى خارجَ تكلفة المنتج فتعلق في المخزون ويتضخّم الربح.
 *
 * وبعد كلّ خطوةٍ يُسأل الدفتر (المخزون، «مستلمة بلا فاتورة»، الدائنون، ضريبة المدخلات، تكلفة المبيعات، الميزان) وبطاقةُ المنتج.
 */
class AReceiptReachesTheBooksOnceAndAtItsRealCostTest extends TestCase
{
    use ReceiptDefectsScenario, RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function shelfSum(Product $p): int
    {
        return (int) BranchStock::where('business_id', $this->shop->id)->where('product_id', $p->id)->sum('quantity');
    }

    /* ══════════════ العيب ١: غيرُ المتتبَّع لا يكسب كمّيّةً بالاستلام ══════════════ */

    public function test_receiving_an_untracked_product_adds_no_quantity_no_shelf_no_movement_but_keeps_its_cost_and_the_book_entry(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(false, cost: 4, qty: 0);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);

        $note = $this->receiveOrder($po);

        $this->assertSame('معتمد', $note->status);
        $this->assertSame(0, (int) $p->fresh()->quantity, 'غيرُ المتتبَّع كسب كمّيّةً بالاستلام');
        $this->assertSame(0, BranchStock::where('business_id', $this->shop->id)->where('product_id', $p->id)->count(), 'صفُّ رفٍّ لمنتجٍ غير متتبَّع');
        $this->assertSame(0, InventoryMovement::where('business_id', $this->shop->id)->where('product_id', $p->id)->count(), 'حركةُ مخزونٍ لغير المتتبَّع');
        $this->assertSame(10.0, (float) $p->fresh()->cost, 'آخرُ تكلفةٍ فعليّة لم تُخزَّن على البطاقة');
        $this->assertSame(10, (int) $po->items()->value('received_quantity'), 'إثباتُ الوصول على بند الأمر');
        $this->assertSame(100.0, $this->bal('inventory'));
        $this->assertSame(-100.0, $this->bal('goods_received_not_invoiced'));
        $this->assertTrue($this->trialBalanced());
    }

    public function test_buying_and_selling_an_untracked_product_nets_inventory_to_zero_and_the_cost_reaches_profit_once(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(false, cost: 4);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);
        $this->receiveOrder($po);
        $this->approveBill($this->writeBill($po));

        $this->assertSame(100.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(-100.0, $this->bal('payable'));

        $this->sellOnTill($p, 10);

        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame(100.0, $this->bal('cogs'), 'تكلفةُ المبيعات تُقيَّد مرّةً');
        $this->assertSame(0.0, $this->bal('inventory'), 'المخزون في الدفتر يصفر بعد بيع الكلّ');
        $this->assertSame(10.0, (float) OrderItem::where('product_id', $p->id)->value('cost'), 'لقطةُ تكلفة الوحدة عند البيع');
        $this->assertSame(100.0, $this->dashboardNet(), 'ربحُ اللوحة: 200 − 100 (التكلفةُ مرّةً)');
        $this->assertSame(100.0, $this->ledgerNet(), 'قائمةُ الدخل في الدفتر: 200 − 100');
        $this->assertTrue($this->trialBalanced());
    }

    public function test_a_tracked_product_still_gains_its_quantity_and_the_weighted_average(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 4, qty: 10);
        $po = $this->placeOrder([[$p, 10, 6.0]], taxRate: 0);
        $this->receiveOrder($po);

        $this->assertSame(20, (int) $p->fresh()->quantity);
        $this->assertSame(20, $this->shelfSum($p));
        $this->assertSame(5.0, (float) $p->fresh()->cost);
        $this->assertSame(1, InventoryMovement::where('business_id', $this->shop->id)->where('product_id', $p->id)->count());
        $this->assertSame(60.0, $this->bal('inventory'));
    }

    /* ══════════════ العيب ٢: قيدُ المخزون مرّةً واحدة ══════════════ */

    private function invoiceFirst(array $lines, ?float $tax = 0): array
    {
        $po = $this->placeOrder($lines, taxRate: $tax);
        $inv = $this->approveBill($this->writeBill($po), 'اعتماد قبل وصول البضاعة');

        return [$po, $inv];
    }

    public function test_an_invoice_approved_by_override_before_the_goods_arrive_then_the_receipt_books_nothing_twice(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po, $inv] = $this->invoiceFirst([[$p, 6, 10.0]]);

        $this->assertSame(60.0, $this->bal('inventory'));
        $this->assertSame(-60.0, $this->bal('payable'));
        $before = $this->snapshot();

        $note = $this->receiveOrder($po);

        $this->assertSame(60.0, $this->bal('inventory'), 'الشحنةُ تدخل المخزونَ في الدفتر مرّةً');
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'), 'لا خصمَ وسيطَ دائنًا بلا مقابل');
        $this->assertSame($before['entries'], $this->entries(), 'لا قيدَ شكليًّا ولا مكرّرًا عند الاستلام');
        $this->assertSame(6, (int) $p->fresh()->quantity, 'الرفُّ يتحرّك بالكمّيّة');
        $this->assertSame(6, $this->shelfSum($p));
        $this->assertSame(10.0, (float) $p->fresh()->cost);
        $this->assertTrue($this->trialBalanced());

        $note = $note->fresh();
        $this->assertSame('معتمد', $note->status, 'إثباتُ الاستلام: الورقةُ معتمدةٌ');
        $this->assertNotNull($note->covered_by_journal_entry_id, 'الورقةُ تُربط بقيد السند الذي سبق فقيّد قيمتها');
        $this->assertSame(60.0, (float) $note->covered_value);
        $this->assertSame($note->covered_by_journal_entry_id, DB::table('journal_entries')->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $inv->id)->value('id'));
        $this->assertTrue(ActivityLog::where('description', 'like', '%'.$note->number.'%')->where('description', 'like', '%'.$inv->supplier_ref.'%')->exists(), 'سجلُّ العمليّات يقول إنّ القيمة قُيّدت بالسند');
    }

    public function test_a_partial_receipt_after_an_invoice_for_the_whole_order_books_nothing_each_time(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po] = $this->invoiceFirst([[$p, 10, 10.0]]);
        $n0 = $this->entries();

        $this->receiveOrder($po, [7]);
        $this->receiveOrder($po, [3]);

        $this->assertSame($n0, $this->entries());
        $this->assertSame(100.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(10, (int) $p->fresh()->quantity);
        $this->assertSame('مستلم', $po->fresh()->status);
    }

    public function test_an_invoice_approved_between_two_partial_receipts_counts_the_shipment_once(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);
        $this->receiveOrder($po, [7]);                       // 70 مدين المخزون / دائن الخصم الوسيط
        $this->assertSame(70.0, $this->bal('inventory'));
        $this->approveBill($this->writeBill($po), 'استلامٌ ناقص');  // يُفرغ 70 ويقيّد 30 مخزونًا سلفًا
        $this->assertSame(100.0, $this->bal('inventory'));
        $n = $this->entries();

        $this->receiveOrder($po, [3]);                       // مقيَّدةٌ سلفًا

        $this->assertSame($n, $this->entries());
        $this->assertSame(100.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(-100.0, $this->bal('payable'));
        $this->assertTrue($this->trialBalanced());
    }

    public function test_a_receipt_worth_more_than_what_the_invoice_booked_books_only_the_rest(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 6, 10.0]], taxRate: 0);
        // سندٌ بـ40 على أمر بـ60 (تنبيه: أقلّ) ويُعتمد قبل الاستلام بتجاوز
        $this->approveBill($this->writeBill($po, ['subtotal' => 40, 'tax' => 0]), 'سندٌ جزئيّ');
        $this->assertSame(40.0, $this->bal('inventory'));

        $this->receiveOrder($po);

        $this->assertSame(60.0, $this->bal('inventory'), '40 بالسند + 20 هي ما لم يقيّده السند');
        $this->assertSame(-20.0, $this->bal('goods_received_not_invoiced'), 'الباقي ينتظر سندَه كما في الاستلام العاديّ');
        $this->assertSame(-40.0, $this->bal('payable'));
        $n = DB::table('goods_receipt_notes')->where('business_id', $this->shop->id)->first();
        $this->assertSame(40.0, (float) $n->covered_value);
    }

    public function test_an_invoice_cancelled_after_pre_booking_then_the_goods_arrive_gets_the_normal_receipt_entry(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po, $inv] = $this->invoiceFirst([[$p, 6, 10.0]]);
        $this->cancelBill($inv);
        $this->assertSame(0.0, $this->bal('inventory'));

        $note = $this->receiveOrder($po);

        $this->assertSame(60.0, $this->bal('inventory'));
        $this->assertSame(-60.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(0.0, $this->bal('payable'));
        $this->assertNull($note->covered_by_journal_entry_id);
        $this->assertSame(1, $this->entriesOf('إذن استلام'));
    }

    public function test_an_invoice_cancelled_after_a_covered_receipt_re_books_the_goods_the_reversal_took_away(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po, $inv] = $this->invoiceFirst([[$p, 6, 10.0]]);
        $this->receiveOrder($po);
        $this->assertSame(60.0, $this->bal('inventory'));

        $this->cancelBill($inv);

        $this->assertSame(60.0, $this->bal('inventory'), 'البضاعةُ على الرفّ والدفترُ يعرفها');
        $this->assertSame(-60.0, $this->bal('goods_received_not_invoiced'), 'تنتظر سندًا جديدًا');
        $this->assertSame(0.0, $this->bal('payable'));
        $this->assertTrue($this->trialBalanced());

        // والسندُ الواحدُ للأمر (قاعدةُ الباب القائمة): فلا سندَ ثانيَ يُفرغ الخصمَ — كما كان بعد إلغاء سندٍ على استلامٍ سبقه
    }

    public function test_paying_the_bill_after_a_covered_receipt_writes_only_the_payment(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po, $inv] = $this->invoiceFirst([[$p, 6, 10.0]]);
        $this->receiveOrder($po);
        $before = $this->snapshot();

        $this->post(route('admin.purchases.invoices.pay', $inv->id), [
            'amount' => 60, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'pay-'.random_int(1, 999999),
        ])->assertSessionHasNoErrors();

        $this->assertSame(0.0, $this->bal('payable'), 'المستحقُّ صفر');
        $this->assertSame($before['inventory'], $this->bal('inventory'));
        $this->assertSame($before['grni'], $this->bal('goods_received_not_invoiced'));
        $this->assertSame($before['tax_input'], $this->bal('tax_input'));
        $this->assertSame($before['cogs'], $this->bal('cogs'));
        $this->assertSame($before['entries'] + 1, $this->entries(), 'قيدٌ واحدٌ جديد: السداد');
        $this->assertSame(60.0, (float) $inv->fresh()->paid);
        $this->assertTrue($this->trialBalanced());
    }

    public function test_receipt_first_then_invoice_is_unchanged_one_inventory_entry_and_the_hold_cleared(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 6, 10.0]], taxRate: 0);
        $note = $this->receiveOrder($po);
        $this->assertNull($note->covered_by_journal_entry_id);
        $this->approveBill($this->writeBill($po));

        $this->assertSame(60.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(-60.0, $this->bal('payable'));
    }

    /* ══════════════ العيب ٣: ضريبةُ المشتريات غيرُ المستردّة جزءٌ من التكلفة ══════════════ */

    public function test_an_unregistered_shops_purchase_tax_enters_the_card_cost_and_inventory_nets_to_zero_after_selling_everything(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);   // 100 + 5 = 105
        $this->assertSame(105.0, (float) $po->total);

        $this->receiveOrder($po);
        $this->assertSame(10.5, (float) $p->fresh()->cost, 'التكلفةُ الفعليّة للوحدة بضريبتها');
        $this->assertSame(105.0, $this->bal('inventory'));
        $this->assertSame(-105.0, $this->bal('goods_received_not_invoiced'));

        $this->approveBill($this->writeBill($po));
        $this->assertSame(105.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(0.0, $this->bal('tax_input'), 'غيرُ المسجَّل لا يستردّ');
        $this->assertSame(-105.0, $this->bal('payable'));

        $this->sellOnTill($p, 10);
        $this->assertSame(105.0, $this->bal('cogs'));
        $this->assertSame(0.0, $this->bal('inventory'), 'لا ضريبةَ عالقةً في المخزون');
        $this->assertSame(95.0, $this->dashboardNet(), '200 − 105');
        $this->assertSame(95.0, $this->ledgerNet());
        $this->assertSame(20.0, (float) $p->fresh()->price, 'سعرُ البيع لا يتغيّر');
    }

    public function test_a_registered_shop_keeps_the_tax_apart_the_card_stays_pre_tax(): void
    {
        $this->openShop(true);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->receiveOrder($po);
        $this->assertSame(10.0, (float) $p->fresh()->cost);
        $this->assertSame(100.0, $this->bal('inventory'));
        $this->approveBill($this->writeBill($po));

        $this->assertSame(100.0, $this->bal('inventory'));
        $this->assertSame(5.0, $this->bal('tax_input'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(-105.0, $this->bal('payable'));
    }

    public function test_an_unregistered_invoice_first_then_receipt_counts_the_taxed_cost_once(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po] = $this->invoiceFirst([[$p, 10, 10.0]], 5);
        $this->assertSame(105.0, $this->bal('inventory'));
        $n = $this->entries();

        $this->receiveOrder($po);

        $this->assertSame($n, $this->entries());
        $this->assertSame(105.0, $this->bal('inventory'));
        $this->assertSame(10.5, (float) $p->fresh()->cost);
        $this->sellOnTill($p, 10);
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(105.0, $this->bal('cogs'));
    }

    public function test_past_sales_snapshots_and_selling_prices_never_change(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 8, qty: 5, price: 20);
        $this->sellOnTill($p, 2);   // لقطةٌ بتكلفة البطاقة وقتها: 8
        $this->assertSame(8.0, (float) OrderItem::where('product_id', $p->id)->value('cost'));
        $cogsBefore = $this->bal('cogs');

        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->receiveOrder($po);

        $this->assertSame(8.0, (float) OrderItem::where('product_id', $p->id)->value('cost'), 'لقطةُ البيع التاريخيّة');
        $this->assertSame($cogsBefore, $this->bal('cogs'));
        $this->assertSame(20.0, (float) $p->fresh()->price);
        // 3 × 8 + 10 × 10.5 = 129 على 13 ⇒ 9.923 (المتوسّط المرجّح بالتكلفة الشاملة)
        $this->assertSame(9.923, (float) $p->fresh()->cost);
    }

    public function test_an_untracked_product_stores_its_last_cost_with_its_tax_share_and_sells_it_once(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(false, cost: 3);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->receiveOrder($po);
        $this->approveBill($this->writeBill($po));
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame(10.5, (float) $p->fresh()->cost);

        $this->sellOnTill($p, 10);
        $this->assertSame(105.0, $this->bal('cogs'));
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(95.0, $this->dashboardNet());
        $this->assertSame(95.0, $this->ledgerNet());
    }

    /** حالاتٌ لا تُصلَح بلا اختراع سياسة — تُثبَّت أرقامُها كما هي اليوم وتُسأل (انظر وصف الطلب) */
    public function test_conservative_cases_are_pinned_tax_known_only_on_the_invoice_stays_in_inventory(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);          // لا ضريبةَ على رأس الأمر
        $this->receiveOrder($po);
        $this->approveBill($this->writeBill($po, ['subtotal' => 100, 'tax' => 5]), 'ضريبةٌ كتبها المورّد'); // 105 على 100
        $this->assertSame(10.0, (float) $p->fresh()->cost, 'لا رفعَ للبطاقة من سندٍ بعد الاستلام');
        $this->assertSame(105.0, $this->bal('inventory'));

        $this->sellOnTill($p, 10);
        $this->assertSame(100.0, $this->bal('cogs'));
        $this->assertSame(5.0, $this->bal('inventory'), 'ضريبةُ السند وحدَه تبقى في المخزون (سؤالٌ مفتوح)');
    }

    public function test_conservative_case_registration_changing_between_receipt_and_invoice_is_pinned(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->receiveOrder($po);                              // وقتَها غير مسجَّل: 105 والبطاقة 10.5
        $this->setRegistered(true);
        $this->approveBill($this->writeBill($po));             // والسند مسجَّل: 100 + مدخلات 5

        $this->assertSame(105.0, $this->bal('inventory'));
        $this->assertSame(5.0, $this->bal('tax_input'));
        $this->assertSame(-5.0, $this->bal('goods_received_not_invoiced'), 'يبقى دائنًا بحصّة الضريبة — سؤالٌ مفتوح');
        $this->assertTrue($this->trialBalanced());
    }

    /* ══════════════ التقريب: ثلاثُ منازل والمجاميعُ حجّة ══════════════ */

    public function test_non_divisible_numbers_partial_receipts_book_the_document_total_exactly_with_no_drift(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        // 7 × 10.333 = 72.331 ؛ ضريبة 5% = 3.61655 ⇒ 3.617 ؛ الإجماليّ 75.948
        $po = $this->placeOrder([[$p, 7, 10.333]], taxRate: 5);
        $this->assertSame(3.617, (float) $po->tax);
        $this->assertSame(75.948, (float) $po->total);

        $this->receiveOrder($po, [4]);
        // 4 × 10.333 = 41.332 ؛ حصّة الضريبة التراكميّة round(3.617 × 41.332 / 72.331) = 2.067
        // المخزونُ بالقيمة الحاملة 4 × 10.850 = 43.400، والمدفوعُ 43.399 كما كان بفرق تقريبٍ على 5910
        $this->assertSame(43.4, $this->bal('inventory'));
        $this->assertSame(43.399, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3));
        $this->assertSame(10.85, (float) $p->fresh()->cost);   // 43.399 / 4 = 10.84975

        $this->receiveOrder($po, [3]);
        // والباقي من حصّة الضريبة 3.617 − 2.067 = 1.550 بلا انجراف
        $this->assertSame(75.948, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3), 'مجموعُ القيود = إجماليُّ الأمر بالبيسة');
        $this->assertSame(75.95, $this->bal('inventory'), 'والمخزونُ بالقيمة الحاملة 7 × 10.850');
        $this->assertSame(-75.948, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(10.85, (float) $p->fresh()->cost);

        $this->approveBill($this->writeBill($po));
        $this->assertSame(75.95, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'), 'السندُ يُفرغ الخصمَ تمامًا');
        $this->assertSame(-75.948, $this->bal('payable'));

        // البطاقةُ بثلاث منازل: 10.850 × 7 = 75.950 — وكان يبقى بعد بيع الكلّ −0.002؛ صار فرقُه على 5910 يومَ الاستلام
        $this->sellOnTill($p, 7);
        $this->assertSame(75.95, $this->bal('cogs'));
        $this->assertSame(0.0, $this->bal('inventory'));
    }

    /** ثلاثُ ورقاتٍ بوحدةٍ واحدة: 3 × 1.111 = 3.333 ؛ ضريبة 5% = 0.167 — وتقريبُ كلّ ورقةٍ وحدَها يعطي 0.168 */
    public function test_three_single_unit_receipts_carry_exactly_the_orders_tax_with_no_baisa_drift(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 3, 1.111]], taxRate: 5);
        $this->assertSame(0.167, (float) $po->tax);

        $this->receiveOrder($po, [1]);
        $this->receiveOrder($po, [1]);
        $this->receiveOrder($po, [1]);

        $this->assertSame(3.5, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3), '3.333 + 0.167 بالبيسة (الحصصُ 0.056 + 0.055 + 0.056)');
        $this->assertSame(3.501, $this->bal('inventory'), 'والمخزونُ بالقيمة الحاملة 3 × 1.167');
        $this->assertSame(0.167, round(array_sum(DB::table('goods_receipt_notes')->where('business_id', $this->shop->id)->pluck('capitalised_tax')->map(fn ($v) => (float) $v)->all()), 3));
        $this->approveBill($this->writeBill($po));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(3.501, $this->bal('inventory'));
    }

    /** سطران في ورقةٍ واحدة: كلٌّ 3 × 2.223 ؛ الضريبةُ 0.667 وتقريبُ كلّ سطرٍ وحدَه يعطي 0.334 + 0.334 — الباقي يقع على آخر سطر */
    public function test_the_baisa_remainder_of_the_tax_falls_on_the_last_line_of_the_note(): void
    {
        $this->openShop(false);
        $a = $this->makeProduct(true, cost: 0, qty: 0, name: 'أ');
        $b = $this->makeProduct(true, cost: 0, qty: 0, name: 'ب');
        $po = $this->placeOrder([[$a, 3, 2.223], [$b, 3, 2.223]], taxRate: 5);
        $this->assertSame(0.667, (float) $po->tax);

        $this->receiveOrder($po);

        $this->assertSame(14.005, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3), '13.338 + 0.667');
        $this->assertSame(14.004, $this->bal('inventory'), 'والمخزونُ بالقيمة الحاملة 3 × 2.334 + 3 × 2.334');
        $this->assertSame(2.334, (float) $a->fresh()->cost, '(6.669 + 0.334) ÷ 3 = 2.3343');
        $this->assertSame(2.334, (float) $b->fresh()->cost, '(6.669 + 0.333) ÷ 3 = 2.334 — الباقي على الأخير');
        $this->approveBill($this->writeBill($po));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
    }

    public function test_divisible_numbers_net_to_exactly_zero_after_partial_receipts_and_everything_sold(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 8, 10.0]], taxRate: 5);    // 84.000 ؛ 0.5 للوحدة
        $this->receiveOrder($po, [5]);
        $this->receiveOrder($po, [3]);
        $this->approveBill($this->writeBill($po));
        $this->sellOnTill($p, 8);

        $this->assertSame(84.0, $this->bal('cogs'));
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
    }

    /* ══════════════ أصنافٌ وفروعٌ متعدّدة ══════════════ */

    public function test_a_multi_product_order_across_two_branches_books_each_receipt_once_and_shelves_match_the_total(): void
    {
        $this->openShop(false);
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $a = $this->makeProduct(true, cost: 0, qty: 0, name: 'أ');
        $b = $this->makeProduct(false, cost: 0, qty: 0, name: 'ب');
        $c = $this->makeProduct(true, cost: 0, qty: 0, name: 'ج');
        $po1 = $this->placeOrder([[$a, 3, 3.337], [$b, 2, 1.111]], taxRate: 5);
        $po2 = $this->placeOrder([[$c, 4, 2.5], [$a, 2, 3.337]], taxRate: 5, branch: $second);

        $this->receiveOrder($po1);
        $this->receiveOrder($po2);

        $this->assertSame(5, (int) $a->fresh()->quantity);
        $this->assertSame(3, (int) BranchStock::where('product_id', $a->id)->where('branch_id', $this->branch->id)->sum('quantity'));
        $this->assertSame(2, (int) BranchStock::where('product_id', $a->id)->where('branch_id', $second->id)->sum('quantity'));
        $this->assertSame(5, $this->shelfSum($a), 'الرفُّ = مجموع الفروع');
        $this->assertSame(0, (int) $b->fresh()->quantity);
        $this->assertSame(0, BranchStock::where('product_id', $b->id)->count());
        $this->assertSame(4, (int) $c->fresh()->quantity);
        $held = round((float) $po1->total + (float) $po2->total, 3);
        /*
         * #465 (قرار المالك: غيرُ المتتبَّع يُقاس بالقيمة الحاملة لما استُلم): الأمر ١ — 12.233 وضريبة round3(0.61165) = 0.612؛
         * حصّةُ أ round3(0.612 × 10.011 ÷ 12.233) = 0.501 ⇒ 10.512 ÷ 3 = 3.504 تامّة؛ وب (غير متتبَّع) 0.111 ⇒ 2.333 ÷ 2 ⇒ 1.167،
         * و2 × 1.167 = 2.334 ⇒ +0.001. الأمر ٢ — حصّةُ ج 0.500 ⇒ 10.500 ÷ 4 = 2.625 تامّة؛ وأ 0.334 ⇒ 7.008 ÷ 2 = 3.504 فوق 3 بـ3.504 ⇒ 0.
         */
        $this->assertSame(round($held + 0.001, 3), $this->bal('inventory'), 'المخزونُ = إجماليّات الأمرين بضرائبها + بيسةُ بطاقة غير المتتبَّع');
        $this->assertSame(-0.001, $this->bal('purchase_rounding'));
        $this->assertSame($held, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3), 'المخزون + التقريب = إجماليّات الأمرين');

        $this->approveBill($this->writeBill($po1));
        $this->approveBill($this->writeBill($po2));
        $this->assertSame(round($held + 0.001, 3), $this->bal('inventory'));
        $this->assertSame($held, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3));
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(-$held, $this->bal('payable'));
        $this->assertTrue($this->trialBalanced());
    }

    /* ══════════════ حدودٌ لا تكتب شيئًا ══════════════ */

    public function test_a_neighbours_receipt_cannot_be_approved_and_nothing_is_written(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 5, 10.0]], taxRate: 0);
        $note = $this->writeReceipt($po);
        $mine = $this->shop;

        $this->openShop(false, 'جار');
        $n = DB::table('journal_entries')->count();
        $this->post(route('admin.inventory.receipts.approve', $note->id))->assertNotFound();

        $this->assertSame('بانتظار الاعتماد', $note->fresh()->status);
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame($n, DB::table('journal_entries')->count());
        $this->assertNotSame($mine->id, $this->shop->id);
    }

    public function test_a_closed_period_refuses_the_receipt_entry_and_writes_nothing(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 5, 10.0]], taxRate: 0);
        $note = $this->writeReceipt($po, null, '2027-02-10');
        Setting::create(['business_id' => $this->shop->id, 'key' => 'books_closed_through', 'value' => '2027-02-28']);
        $n = $this->entries();

        $this->post(route('admin.inventory.receipts.approve', $note->id));

        $this->assertSame('بانتظار الاعتماد', $note->fresh()->status);
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame(0, (int) $po->items()->value('received_quantity'));
        $this->assertSame($n, $this->entries());
        $this->assertNull($note->fresh()->covered_by_journal_entry_id);
    }

    public function test_a_filed_vat_period_refuses_the_receipt_entry_and_writes_nothing(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        $po = $this->placeOrder([[$p, 5, 10.0]], taxRate: 0);
        $note = $this->writeReceipt($po, null, '2027-02-10');
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_filed_through', 'value' => '2027-02-28']);
        $n = $this->entries();

        $this->post(route('admin.inventory.receipts.approve', $note->id));

        $this->assertSame('بانتظار الاعتماد', $note->fresh()->status);
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame($n, $this->entries());
    }

    public function test_a_covered_receipt_in_a_closed_or_filed_period_is_still_refused_and_writes_nothing(): void
    {
        $this->openShop(false);
        $p = $this->makeProduct(true, cost: 0, qty: 0);
        [$po] = $this->invoiceFirst([[$p, 4, 10.0]]);
        $note = $this->writeReceipt($po, null, '2027-02-11');
        $n = $this->entries();

        foreach (['books_closed_through', 'vat_filed_through'] as $key) {
            Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => $key], ['value' => '2027-02-28']);
            $this->post(route('admin.inventory.receipts.approve', $note->id));

            $this->assertSame('بانتظار الاعتماد', $note->fresh()->status, $key);
            $this->assertSame(0, (int) $p->fresh()->quantity, $key);
            $this->assertSame(0, (int) $po->items()->value('received_quantity'), $key);
            $this->assertNull($note->fresh()->covered_by_journal_entry_id, $key);
            $this->assertSame($n, $this->entries(), $key);
            Setting::where('business_id', $this->shop->id)->where('key', $key)->delete();
        }

        // وبلا إقفالٍ يمرّ بلا قيد
        $this->approveReceipt($note);
        $this->assertSame($n, $this->entries());
        $this->assertSame(4, (int) $p->fresh()->quantity);
    }

    /* ══════════════ الهجرة: إضافيّةٌ، بلا ترحيلٍ تاريخيّ ══════════════ */

    public function test_the_migration_only_adds_nullable_columns_and_touches_no_existing_row(): void
    {
        $this->assertTrue(Schema::hasColumns('goods_receipt_notes', ['covered_by_journal_entry_id', 'covered_value', 'capitalised_tax']));
        $this->openShop(false);
        $p = $this->makeProduct(true);
        $po = $this->placeOrder([[$p, 2, 1.0]], taxRate: 0);
        $note = $this->writeReceipt($po);
        $this->assertNull($note->covered_by_journal_entry_id);
        $this->assertSame(0.0, (float) $note->fresh()->covered_value);
        $this->assertSame(0.0, (float) $note->fresh()->capitalised_tax);
    }

    public function test_the_migration_down_refuses_over_data_and_round_trips_when_empty(): void
    {
        $migration = require base_path('database/migrations/2027_01_11_100000_a_receipt_remembers_what_already_booked_its_goods.php');
        $this->openShop(false);
        $p = $this->makeProduct(true);
        $po = $this->placeOrder([[$p, 2, 1.0]], taxRate: 0);
        $note = $this->writeReceipt($po);
        $note->update(['covered_value' => 1.5]);

        try {
            $migration->down();
            $this->fail('down() لم يرفض فوق قيمٍ مكتوبة');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('لا يُتراجع', $e->getMessage());
        }
        $this->assertTrue(Schema::hasColumn('goods_receipt_notes', 'covered_value'));

        $note->update(['covered_value' => 0]);
        $migration->down();
        $this->assertFalse(Schema::hasColumn('goods_receipt_notes', 'covered_by_journal_entry_id'));
        $migration->up();
        $this->assertTrue(Schema::hasColumns('goods_receipt_notes', ['covered_by_journal_entry_id', 'covered_value', 'capitalised_tax']));
    }
}
