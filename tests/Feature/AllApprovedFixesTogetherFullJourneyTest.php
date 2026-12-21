<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Expense;
use App\Models\GoodsReceiptNote;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\Profitability;
use App\Support\ReportData;
use App\Support\SupplierBillMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * المراجعة المجمَّعة (#457 #460 #461 #462 #464 #465 #466 #458): رحلةٌ كاملة من الأبواب الحقيقيّة على المحرّكين.
 *
 * متجرٌ غيرُ مسجَّلٍ ضريبيًّا اختار التسويةَ الشهريّة، بفرعين:
 *
 *   S1 (سندُ مخزونٍ بالباب الجديد، فرع «الرئيسي»، بلا ضريبة، 2027-01-12):
 *     X: 3 × 3.333 بخصم بند 0.001 = 9.998 (تكلفةُ الوحدة الصافية 3.333)     Y: 7 × 1.117 = 7.819        الإجماليّ 17.817
 *   P2 (أمرُ شراءٍ بوحدة شراء، فرع «الثاني»، ضريبة 5% تدخل التكلفة، سندُه مخزونيّ 2027-01-15):
 *     Y: علبتان × 6 حبّات × 6.701 = 13.402         Z (غيرُ متتبَّع): 2 × 4.5 = 9.000
 *     المجموع 22.402، الضريبة round(1.1201) = 1.120، الإجماليّ 23.522
 *
 * ولا بابَ يقبل تحويلَ وحدةٍ وخصمَ بندٍ على السطر نفسه (`StockPurchases` يثبّت المعامل 1، وباب الأمر بلا خصم) — فوُزِّعا على سطرين.
 *
 * الحسابُ اليدويّ (بالبيسة، ROUND_HALF_UP؛ تكلفةُ البطاقة بالمتوسّط المرجَّح المقرَّب):
 *   استلام S1 جزئيّ (X2، Y4):  X: قيمة 6.665 (9.998×2/3)، بطاقة 3.333، حاملة 6.666 → تقريب +0.001؛ Y: 4.468 حاملة 4.468 → 0
 *   استلام P2 جزئيّ (Y علبة، Z2): الحصّة الضريبيّة round(1.120×15.701/22.402)=0.785 → Y 0.335 (round(0.785×6.701/15.701))، Z 0.450
 *     Y: 6 حبّات بـround(7.036/6)=1.173 فوق 4 بـ1.117 → round(12.506/10)=1.151، حاملة 11.510−4.468=7.042، مدفوع 7.036 → +0.006 (السقف 0.006)
 *     Z: غيرُ متتبَّع، بطاقة round(9.450/2)=4.725، مدفوع 9.450
 *   بيع: «الرئيسي» X1 بـ3.333 + Y2 بـ1.151؛ «الثاني» Y3 بـ1.151
 *   استلام S1 الباقي (X1، Y3): X 3.333 (9.998−6.665) حاملة 3.333 → 0؛ Y 3.351: 8 حبّات round((5×1.151+3×1.117)/8)=1.138، حاملة 9.104−5.755=3.349 → −0.002
 *   استلام P2 الباقي (Y علبة): حصّة 1.120−0.785=0.335، مدفوع 7.036، 1.173 فوق 8 بـ1.138 → 1.153، حاملة 16.142−9.104=7.038 → +0.002
 *   فرقُ التقريب كلُّه: +0.001 +0.006 −0.002 +0.002 = +0.007 (مدين المخزون، دائن 5910)
 *   بيعُ الكلّ: X2 بـ3.333، Y5 + Y9 بـ1.153، Z2 بـ4.725
 *   تكلفةُ المبيعات = 3.333+2.302+3.453+6.666+5.765+10.377+9.450 = 41.346 ؛ والمدفوع للمخزونيّ 17.817+23.522 = 41.339
 *   41.346 − 0.007 = 41.339 ؛ والإيراد: (10+10)+(15)+(20+25)+(45+16) = 141.000 ؛ المصروف اليدويّ 12.345
 *   صافي الربح = 141.000 − 41.346 + 0.007 − 12.345 = 87.316
 */
class AllApprovedFixesTogetherFullJourneyTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    private Branch $second;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function b(float $v): int
    {
        return (int) round($v * 1000);
    }

    /** يُكتب ثمّ يُعتمد بالبابين، بأسطرٍ كثيرة */
    private function receive(PurchaseOrder $po, array $qtyByProduct): GoodsReceiptNote
    {
        $items = $po->items()->get()->map(fn ($i) => ['id' => $i->id, 'quantity' => $qtyByProduct[$i->product_id] ?? 0])->values()->all();
        $this->post(route('admin.purchases.receive', $po->id), ['items' => $items])->assertSessionHasNoErrors();
        $note = GoodsReceiptNote::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.inventory.receipts.approve', $note->id))->assertSessionHasNoErrors();

        return $note->fresh();
    }

    private function sell(Branch $branch, array $lines): void
    {
        $this->activatePosDevice($this->shop->id, $branch->id);
        session(['current_branch' => $branch->id]);
        $this->postJson(route('pos.checkout'), [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1]], $lines), 'payment_method' => 'نقدي',
        ])->assertSuccessful();
    }

    private function incomeStatement(): float
    {
        $rows = DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('accounts.business_id', $this->shop->id)->where('journal_entries.posted', true)
            ->whereIn('accounts.type', ['إيراد', 'مصروف'])->get(['journal_lines.debit', 'journal_lines.credit']);

        return round((float) $rows->sum(fn ($r) => $r->credit - $r->debit), 3);
    }

    public function test_the_whole_road_from_bill_to_last_sale_leaves_every_account_exact_to_the_baisa(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        Ledger::post($this->shop->id, 'رصيد', [['account' => 'cash', 'debit' => 1000], ['account' => 'capital', 'credit' => 1000]], Carbon::parse('2027-01-02'));
        $this->second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $x = $this->makeProduct(true, price: 10, name: 'سلعة س');
        $y = $this->makeProduct(true, price: 5, name: 'سلعة ص');
        $z = $this->makeProduct(false, price: 8, name: 'خدمة ع');

        // ── S1: سندُ مخزونٍ بخصم بند، فرع «الرئيسي»
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'J-S1', 'issued_at' => '2027-01-12', 'tax_rate' => 0,
            'items' => [['product_id' => $x->id, 'quantity' => 3, 'cost' => 3.333, 'discount' => 0.001], ['product_id' => $y->id, 'quantity' => 7, 'cost' => 1.117]],
        ])->assertSessionHasNoErrors();
        $s1 = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $po1 = PurchaseOrder::findOrFail($s1->purchase_order_id);
        $this->assertSame(17817, $this->b($s1->total));

        // ── P2: أمرُ شراءٍ بوحدة شراء (علبة 6) وصنفٍ غير متتبَّع، فرع «الثاني»، ضريبة 5%
        $this->post(route('admin.purchases.store'), [
            'branch_id' => $this->second->id, 'supplier_id' => $this->supplier->id, 'payment_method' => 'آجل', 'tax_rate' => 5,
            'items' => [
                ['product_id' => $y->id, 'name' => $y->name, 'purchase_unit' => 'علبة', 'units_per_purchase_unit' => 6, 'cost' => 6.701, 'quantity' => 2],
                ['product_id' => $z->id, 'name' => $z->name, 'cost' => 4.5, 'quantity' => 2],
            ],
        ])->assertSessionHasNoErrors();
        $po2 = PurchaseOrder::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->assertSame([22402, 1120, 23522], [$this->b($po2->total - $po2->tax), $this->b($po2->tax), $this->b($po2->total)]);
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'J-P2', 'issued_at' => '2027-01-15', 'purchase_order_id' => $po2->id,
            'subtotal' => 22.402, 'tax' => 1.120, 'purchase_nature' => 'stock', 'branch_id' => $this->second->id,
        ])->assertSessionHasNoErrors();
        $p2 = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        // ── استلامٌ جزئيّ ثمّ بيعٌ ثمّ استلامُ الباقي
        $this->receive($po1, [$x->id => 2, $y->id => 4]);
        $this->receive($po2, [$y->id => 1, $z->id => 2]);
        $this->assertSame([3333, 1151, 4725], [$this->b($x->fresh()->cost), $this->b($y->fresh()->cost), $this->b($z->fresh()->cost)]);
        $this->sell($this->branch, [[$x, 1], [$y, 2]]);
        $this->sell($this->second, [[$y, 3]]);
        $this->receive($po1->fresh(), [$x->id => 1, $y->id => 3]);
        $this->receive($po2->fresh(), [$y->id => 1]);
        $this->assertSame([3333, 1153], [$this->b($x->fresh()->cost), $this->b($y->fresh()->cost)]);
        $this->assertSame([2, 14], [(int) $x->fresh()->quantity, (int) $y->fresh()->quantity]);

        // ── اعتمادُ السندين: إلى تسوية يناير، و«مستلمة بلا فاتورة» تُصفَّر
        foreach ([$s1, $p2] as $i) {
            $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();
        }
        $this->assertSame(0, $this->b($this->bal('goods_received_not_invoiced')));
        $this->assertSame(-41339, $this->b($this->bal('payable')));
        $this->assertSame(-7, $this->b($this->bal('purchase_rounding')), 'فرقُ التقريب +0.007 دائنًا');

        // ── المصروفاتُ الشهريّة: صفّان مشتقّان بلا `Expense`
        $props = [];
        $this->get(route('admin.expenses.index', ['month' => '2027-01']))->assertOk()->assertInertia(function (Assert $p) use (&$props) {
            $props = $p->toArray()['props'];
        });
        $rows = collect($props['supplierPurchases']['rows'])->keyBy('id');
        $this->assertEqualsCanonicalizing([$s1->id, $p2->id], $rows->keys()->all());
        $this->assertSame(['stock', 'stock'], [$rows[$s1->id]['nature'], $rows[$p2->id]['nature']]);
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());

        // ── التسويةُ الشهريّة وسدادُها على دفعتين
        $s = SupplierSettlement::where('business_id', $this->shop->id)->sole();
        $this->assertSame([$s->id, $s->id], [$s1->fresh()->settlement_id, $p2->fresh()->settlement_id]);
        $this->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => 20, 'from' => 'cash', 'request_key' => 'jr-pay-1', 'paid_at' => '2027-02-10'])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => 21.339, 'from' => 'cash', 'request_key' => 'jr-pay-2', 'paid_at' => '2027-02-10'])->assertSessionHasNoErrors();
        $this->assertSame(0, $this->b($this->bal('payable')));

        // ── مصروفٌ يدويٌّ بمفتاح طلبٍ يُعاد إرسالُه
        $spend = ['type' => 'كهرباء', 'amount' => 12.345, 'method' => 'نقدي', 'spent_at' => '2027-02-10', 'request_key' => 'journey-expense-0001'];
        $this->post(route('admin.expenses.store'), $spend)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
        $this->post(route('admin.expenses.store'), $spend)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());

        // ── بيعُ الكمّيّة كلِّها
        $this->sell($this->branch, [[$x, 2], [$y, 5]]);
        $this->sell($this->second, [[$y, 9], [$z, 2]]);
        $this->assertSame([0, 0], [(int) $x->fresh()->quantity, (int) $y->fresh()->quantity]);

        // ── التأكيدات بالبيسة (مكتوبةٌ يدويًّا أعلاه)
        $this->assertSame('1400', Ledger::account($this->shop->id, 'inventory')->code);
        $this->assertSame('2150', Ledger::account($this->shop->id, 'goods_received_not_invoiced')->code);
        $this->assertSame('5910', Ledger::account($this->shop->id, 'purchase_rounding')->code);
        $this->assertSame(0, $this->b($this->bal('inventory')), 'المخزون 1400 بعد بيع الكلّ');
        $this->assertSame(0, $this->b($this->bal('goods_received_not_invoiced')), 'الوسيط 2150');
        $this->assertSame(0, $this->b($this->bal('payable')), 'الدائنون');
        $this->assertSame(41346, $this->b($this->bal('cogs')), 'تكلفة المبيعات');
        $this->assertSame(-7, $this->b($this->bal('purchase_rounding')), 'فرق التقريب');
        $this->assertSame(41339, $this->b($this->bal('cogs') + $this->bal('purchase_rounding')), 'التكلفة + التقريب = المدفوع للمخزونيّ');
        $this->assertSame(0, $this->b(ReportData::inventory($this->shop->id, [])['summary']['value']));

        // لا قيدَ اعتمادٍ ولا استلامٍ مكرَّر، ولا `Expense` من السند، ومصروفٌ يدويٌّ واحد
        $perSource = fn (string $source, string $type) => JournalEntry::where('business_id', $this->shop->id)->where('source', $source)
            ->where('sourceable_type', $type)->whereNull('reverses_id')->select('sourceable_id')->groupBy('sourceable_id')->havingRaw('COUNT(*) > 1')->get()->count();
        $this->assertSame(0, $perSource('سند مورّد', SupplierInvoice::class));
        $this->assertSame(0, $perSource(GoodsReceipts::SOURCE, GoodsReceiptNote::class));
        $this->assertSame(0, $perSource(GoodsReceipts::ROUNDING_SOURCE, GoodsReceiptNote::class));
        $this->assertSame(4, JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::SOURCE)->count());
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')->count());
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame('journey-expense-0001', Expense::where('business_id', $this->shop->id)->value('request_key'));

        // اللوحة = قائمة الدخل = 87.316، وميزانُ المراجعة متوازن
        $dashboard = round(Profitability::summary($this->shop->id, Carbon::parse('2027-01-01'), Carbon::parse('2027-03-01'))['net_profit'], 3);
        $this->assertSame(87316, $this->b($this->incomeStatement()), 'قائمة الدخل');
        $this->assertSame(87316, $this->b($dashboard), 'اللوحة');
        $this->assertTrue($this->trialBalanced());
    }
    /**
     * قياسٌ لا حكم (#465): تحويلُ وحدة شراءٍ فوق رصيدٍ قائم يتجاوز سقفَ `roundingOf` وهو تقريبٌ حسابيٌّ خالص.
     *
     * 5 حبّات بـ1.117 (5.585) ثمّ علبةٌ من 6 بـ7.036: بطاقةُ الحبّة round(7.036/6)=1.173، والمتوسّط round(12.623/11)=1.148،
     * والحاملة 11×1.148−5.585 = 7.043، والمدفوع 7.036 → الفرق 0.007. والسقفُ 0.0005×(5+6)+0.001 = 0.0065 لا يغطّي إلّا تقريبَ
     * المتوسّط؛ وتقريبُ قسمة العلبة على حبّاتها (حتّى 0.0005 لكلّ حبّة واردة = 0.003) خارجه. فلا يُقيَّد شيءٌ على 5910، ويُذكر
     * تنبيهًا، ويبقى في المخزون بعد بيع الكلّ −0.007. القرارُ (توسيعُ السقف أو إبقاؤه) للمالك — لا يُغيَّر هنا.
     */
    public function test_a_purchase_unit_split_over_existing_stock_measures_a_rounding_beyond_the_cap(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $y = $this->makeProduct(true, price: 5, name: 'سلعة ص');
        $this->receiveOrder($this->placeOrder($y, 5, 1.117, 0));
        $this->post(route('admin.purchases.store'), [
            'branch_id' => $this->branch->id, 'supplier_id' => $this->supplier->id, 'payment_method' => 'آجل', 'tax_rate' => 0,
            'items' => [['product_id' => $y->id, 'name' => $y->name, 'purchase_unit' => 'علبة', 'units_per_purchase_unit' => 6, 'cost' => 7.036, 'quantity' => 1]],
        ])->assertSessionHasNoErrors();
        $this->receiveOrder(PurchaseOrder::where('business_id', $this->shop->id)->latest('id')->firstOrFail());

        $this->assertSame(1148, $this->b($y->fresh()->cost));
        $this->assertSame(12621, $this->b($this->bal('inventory')), 'المخزون بما دُفع: 5.585 + 7.036');
        $this->assertNull(Ledger::account($this->shop->id, 'purchase_rounding'), 'لا قيدَ تقريب: الفرقُ فوق السقف');
        $this->assertSame(1, DB::table('activity_logs')->where('business_id', $this->shop->id)->where('description', 'like', '%فرقٌ يتجاوز التقريب%(0.007)%')->count());

        $this->sellOnTill($y->fresh(), 11);
        $this->assertSame(-7, $this->b($this->bal('inventory')), 'العطبُ مقيسًا: −0.007 في 1400 بعد بيع الكلّ');
    }

    /**
     * قياسٌ لا حكم (#459/#465): صنفٌ غيرُ متتبَّع بحصّةٍ ضريبيّةٍ لا تنقسم يترك بيسةً في 1400.
     *
     * 7 × 1.117 = 7.819 وضريبة 5% round(0.39095) = 0.391 → المدفوع 8.210 يدخل 1400 (`$value` يجمع كلَّ سطرٍ له صنف)، والبطاقة
     * round(8.210/7) = 1.173، والبيعُ يُخرج 7 × 1.173 = 8.211 من 1400 (`Books::costOf`). و`roundingOf` يردّ صفرًا لما لا رفَّ له.
     */
    public function test_an_untracked_item_with_an_indivisible_tax_share_measures_a_baisa_left_in_inventory(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $z = $this->makeProduct(false, price: 8, name: 'خدمة ع');
        $this->receiveOrder($this->placeOrder($z, 7, 1.117, 5));

        $this->assertSame(1173, $this->b($z->fresh()->cost));
        $this->assertSame(8210, $this->b($this->bal('inventory')));
        $this->sellOnTill($z->fresh(), 7);
        $this->assertSame(-1, $this->b($this->bal('inventory')), 'العطبُ مقيسًا: −0.001 في 1400');
        $this->assertNull(Ledger::account($this->shop->id, 'purchase_rounding'));
    }
}
