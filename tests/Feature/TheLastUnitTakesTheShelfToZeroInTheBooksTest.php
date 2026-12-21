<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Support\CostsAndLosses;
use App\Support\Demo;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\ReportingPeriod;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\ReceiptDefectsScenario;
use Tests\TestCase;

/**
 * آخرُ وحدةٍ تُخرج من المخزون آخرَ بيسة — وفرقُ التقريب يُعترف به يومَ الاستلام في حسابه.
 *
 * ═══ العطبُ ═══
 *
 * كان الاستلامُ يُقيّد المخزونَ (1400) بما دُفع، والبيعُ يُخرجه بـ «الكمّيّة × البطاقة» والبطاقةُ بثلاث منازل. فيبقى
 * بعد بيع آخر وحدةٍ فتاتٌ موجبٌ أو سالب (مقيسٌ في #463): ربطةُ ثلاثٍ بعشرة ⇒ +0.001، والمتوسّطُ المرجَّح ⇒ −0.001،
 * وسبعٌ بـ10.333 بضريبةٍ غير مستردّة ⇒ −0.002.
 *
 * ═══ الإصلاح (الخيار ب، معتمَد مرحليًّا) ═══
 *
 * يُقيَّد المخزونُ عند الاستلام بالقيمة الحاملة (الكمّيّة بعد × البطاقة الجديدة − الكمّيّة قبل × البطاقة القديمة)،
 * والفرقُ على «فروق تقريب المشتريات» (5910) بقيدٍ مستقلّ — ضمن سقفٍ لا يبتلع فرقًا حقيقيًّا.
 *
 * والمتجرُ في كلّ حالةٍ بلا رصيدٍ سابق، فرصيدُ 1400 هو رصيدُ أصنافه هنا.
 */
class TheLastUnitTakesTheShelfToZeroInTheBooksTest extends TestCase
{
    use ReceiptDefectsScenario;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->openShop(false);
    }

    /* ═══════════ أدوات ═══════════ */

    /** أمرٌ ببندٍ واحدٍ وحدتُه ربطةٌ من `$per` حبّة */
    private function boxOrder(Product $p, int $boxes, float $cost, int $per, ?float $tax = null, ?Branch $branch = null): PurchaseOrder
    {
        $po = $this->placeOrder([[$p, $boxes, $cost]], $tax, $branch);
        $po->items()->update(['units_per_purchase_unit' => $per]);

        return $po->fresh();
    }

    /** ما خرج مصروفًا (التكلفة + فرق التقريب) = ما دخل المخزونَ بقيمته الفعليّة — والمخزونُ صفر */
    private function assertShelfEmptiedExactly(float $paid): void
    {
        $this->assertSame(0.0, $this->bal('inventory'), 'المخزون الدفتريّ بعد بيع الكلّ');
        $this->assertSame($paid, round($this->bal('cogs') + $this->bal('purchase_rounding'), 3), 'التكلفة + فرق التقريب = ما دُفع');
        $this->assertTrue($this->trialBalanced(), 'ميزان المراجعة متوازن');
        $this->assertBooksAgreeEverywhere();
    }

    /** اللوحةُ = الدفتر = التكاليف والخسائر */
    private function assertBooksAgreeEverywhere(): void
    {
        $this->assertSame($this->bal('cogs'), round(Demo::cogsFor($this->shop->id, null), 3), 'تكلفة المبيعات: اللوحة = الدفتر');
        $this->assertSame($this->ledgerNet(), round($this->dashboardNet(), 3), 'صافي الربح: اللوحة = الدفتر');

        $report = CostsAndLosses::report($this->shop->id, CostsAndLosses::scope($this->shop->id, ['_period' => ReportingPeriod::all()], $this->owner));
        $expenses = round($this->bal('cogs') + $this->bal('purchase_rounding'), 3);
        $this->assertSame($expenses, round((float) $report['summary']['total'], 3), 'التكاليف والخسائر = الدفتر');
    }

    private function roundingEntries(): int
    {
        return $this->entriesOf(GoodsReceipts::ROUNDING_SOURCE);
    }

    /* ═══════════ تحويلُ وحدة الشراء ═══════════ */

    public function test_a_box_of_three_at_ten_leaves_nothing_after_the_last_flower(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->boxOrder($p, 1, 10.000, 3));

        $this->assertSame(3.333, (float) $p->fresh()->cost, 'البطاقةُ بثلاث منازل كما كانت');
        $this->assertSame(9.999, $this->bal('inventory'), 'المخزونُ بما سيخرج');
        $this->assertSame(10.000, -$this->bal('goods_received_not_invoiced'), 'الخصمُ الوسيط بما دُفع');
        $this->assertSame(0.001, $this->bal('purchase_rounding'));
        $this->assertSame(1, $this->roundingEntries());

        $this->sellOnTill($p, 1);
        $this->sellOnTill($p, 2);

        $this->assertSame(9.999, $this->bal('cogs'));
        $this->assertShelfEmptiedExactly(10.000);
    }

    public function test_a_partial_receipt_with_sales_between_leaves_nothing(): void
    {
        $p = $this->makeProduct(true);
        $po = $this->boxOrder($p, 2, 10.000, 3);

        $this->receiveOrder($po, [1]);
        $this->sellOnTill($p, 3);
        $this->receiveOrder($po->fresh(), [1]);
        $this->sellOnTill($p, 3);

        $this->assertSame(0.002, $this->bal('purchase_rounding'));
        $this->assertShelfEmptiedExactly(20.000);
    }

    /* ═══════════ المتوسّطُ المرجَّح ═══════════ */

    public function test_the_weighted_average_of_two_prices_leaves_nothing(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->placeOrder([[$p, 1, 1.000]]));
        $this->receiveOrder($this->placeOrder([[$p, 2, 1.001]]));

        // 3.002 ÷ 3 = 1.000666… ⇒ 1.001: ما على الرفّ يُعاد تسعيرُه، فيخرج 3.003 وقد دُفع 3.002
        $this->assertSame(1.001, (float) $p->fresh()->cost);
        $this->assertSame(-0.001, $this->bal('purchase_rounding'), 'فرقٌ دائن: يخرج أكثرُ ممّا دُفع');

        $this->sellOnTill($p, 3);

        $this->assertSame(3.003, $this->bal('cogs'));
        $this->assertShelfEmptiedExactly(3.002);
    }

    public function test_the_weighted_average_of_three_prices_with_a_sale_between_leaves_nothing(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->placeOrder([[$p, 1, 1.000]]));
        $this->receiveOrder($this->placeOrder([[$p, 2, 1.001]]));
        $this->sellOnTill($p, 1);
        $this->receiveOrder($this->placeOrder([[$p, 4, 1.003]]));
        $this->sellOnTill($p, 6);

        $this->assertShelfEmptiedExactly(7.014);
    }

    public function test_a_single_unit_onto_a_full_shelf_reprices_the_whole_shelf_within_the_cap(): void
    {
        // عشرٌ بدينار ثمّ واحدةٌ بـ1.006 ⇒ 11.006 ÷ 11 = 1.000545… ⇒ 1.001: يُعاد تسعيرُ العشر فيخرج 11.011 وقد دُفع 11.006
        // فالفرقُ 0.005 يتجاوز نصفَ بيسةٍ للوارد وحده — وهو تقريبٌ حقًّا لأنّ السقفَ يعدّ الرصيدَ القائم أيضًا
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->placeOrder([[$p, 10, 1.000]]));
        $this->receiveOrder($this->placeOrder([[$p, 1, 1.006]]));

        $this->assertSame(-0.005, $this->bal('purchase_rounding'));

        $this->sellOnTill($p, 11);

        $this->assertShelfEmptiedExactly(11.006);
    }

    /* ═══════════ ضريبةٌ غير مستردّة (#459) ═══════════ */

    public function test_non_recoverable_tax_spread_over_seven_leaves_nothing(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->placeOrder([[$p, 7, 10.333]], 5));

        // 72.331 + ضريبة 3.617 = 75.948 دُفعت؛ والبطاقة 10.850 × 7 = 75.950 تخرج
        $this->assertSame(10.850, (float) $p->fresh()->cost);
        $this->assertSame(75.950, $this->bal('inventory'));
        $this->assertSame(-0.002, $this->bal('purchase_rounding'));

        $this->sellOnTill($p, 7);

        $this->assertShelfEmptiedExactly(75.948);
    }

    /* ═══════════ أصنافٌ وفروعٌ في ورقةٍ واحدة ═══════════ */

    public function test_two_products_on_one_sheet_in_a_second_branch_leave_nothing(): void
    {
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الفرع الثاني']);
        $a = $this->makeProduct(true, name: 'أ');
        $b = $this->makeProduct(true, name: 'ب');

        $po = $this->placeOrder([[$a, 1, 10.000], [$b, 1, 10.000]], null, $second);
        $ids = $po->items()->orderBy('id')->pluck('id')->all();
        $po->items()->whereKey($ids[0])->update(['units_per_purchase_unit' => 3]);
        $po->items()->whereKey($ids[1])->update(['units_per_purchase_unit' => 7]);
        $this->receiveOrder($po->fresh());

        // أ: 3 × 3.333 = 9.999 (−0.001)؛ ب: 7 × 1.429 = 10.003 (+0.003) ⇒ صافٍ +0.002 في قيدٍ واحد
        $this->assertSame(1, $this->roundingEntries());
        $this->assertSame(-0.002, $this->bal('purchase_rounding'));
        $this->assertSame(
            $second->id,
            (int) JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::ROUNDING_SOURCE)->value('branch_id'),
            'قيدُ التقريب بفرع الورقة',
        );

        $this->sellOnTill($a, 3, $second);
        $this->sellOnTill($b, 7, $second);

        $this->assertShelfEmptiedExactly(20.000);
    }

    /* ═══════════ مرتجعُ العميل ═══════════ */

    public function test_a_customer_return_then_a_full_sale_leaves_nothing(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->boxOrder($p, 1, 10.000, 3));

        $this->sellOnTill($p, 2);
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $line = $order->items()->firstOrFail();
        $this->put(route('admin.orders.items.update', [$order->number, $line->id]), ['quantity' => 1, 'reason' => 'أعاد وردة', 'settle' => 'refunded', 'payment_method' => 'نقدي'])
            ->assertSessionHasNoErrors();
        $this->assertSame(2, (int) $p->fresh()->quantity, 'عادت الوردة إلى الرفّ');

        $this->sellOnTill($p, 2);

        $this->assertShelfEmptiedExactly(10.000);
    }

    /* ═══════════ إلغاءُ السند بعد استلامٍ مغطّى (`rebookAfterCancel`) ═══════════ */

    public function test_a_bill_cancelled_after_a_covered_receipt_still_leaves_nothing(): void
    {
        $p = $this->makeProduct(true);
        $po = $this->boxOrder($p, 1, 10.000, 3);

        $bill = $this->approveBill($this->writeBill($po), 'وصل السند قبل البضاعة');
        $note = $this->receiveOrder($po->fresh());
        $this->assertSame(10.000, (float) $note->covered_value, 'الاستلامُ مغطّى بالسند بقيمته الفعليّة لا الحاملة');

        $this->cancelBill($bill);
        $this->assertSame(10.000, GoodsReceipts::recognizedStock($this->shop->id, $po->id), 'ما يعرفه الدفتر من الأمر بقيمته الفعليّة — التقريبُ خارجه');

        $this->sellOnTill($p, 3);

        $this->assertShelfEmptiedExactly(10.000);
    }

    /* ═══════════ لا يُبتلع فرقٌ حقيقيّ ═══════════ */

    public function test_an_unbooked_opening_balance_stays_visible_and_only_the_baisa_moves(): void
    {
        // رصيدٌ افتتاحيٌّ بلا قيد: حبّتان ببطاقة 3.000 لا يعرفهما الدفتر
        $p = $this->makeProduct(true, 3.000, 2);
        $this->receiveOrder($this->placeOrder([[$p, 5, 4.000]]));

        // (6 + 20) ÷ 7 = 3.714285… ⇒ 3.714؛ 7 × 3.714 − 2 × 3 = 19.998 ⇒ فرقُ التقريب 0.002 وحدَه
        $this->assertSame(0.002, $this->bal('purchase_rounding'));

        $this->sellOnTill($p, 7);

        $this->assertSame(-6.000, $this->bal('inventory'), 'فرقُ الرصيد غير المقيَّد يبقى ظاهرًا بكامله');
        $this->assertSame(0.002, $this->bal('purchase_rounding'), 'لم يُحمَّل عليه شيءٌ منه');
    }

    public function test_a_negative_shelf_restarting_the_average_is_not_swallowed(): void
    {
        // رصيدٌ سالب: حبّتان بيعتا ببطاقة 3.000 قبل وصولهما، ثمّ وصلت خمسٌ بأربعة فتبدأ البطاقة 4.000
        $p = $this->makeProduct(true, 3.000, -2);
        $note = $this->receiveOrder($this->placeOrder([[$p, 5, 4.000]]));

        // 3 × 4 − (−2 × 3) = 18 والمدفوع 20 ⇒ −2.000 = −2 × (4 − 3): ما بيع بالسالب ببطاقةٍ قديمة — فرقٌ حقيقيّ يُحسب بعينه؛
        // وتقريبُ الوارد 5 × 4 − 20 = 0 ⇒ لا شيءَ على 5910
        $this->assertSame(0, $this->roundingEntries(), 'لا قيدَ تقريبٍ لفرقٍ ليس تقريبًا');
        $this->assertSame(0.0, $this->bal('purchase_rounding'));
        $this->assertSame(20.000, $this->bal('inventory'), 'المخزونُ بما دُفع كما كان');
        $this->assertTrue(
            ActivityLog::where('subject_type', 'goods_receipt_note')->where('subject_id', $note->id)->where('description', 'like', '%يتجاوز التقريب%')->exists(),
            'ويُذكر تنبيهًا في سجلّ النشاط',
        );
    }

    /* ═══════════ ما لا يتغيّر ═══════════ */

    public function test_an_untracked_product_books_only_its_cards_baisa_and_no_shelf(): void
    {
        /*
         * قرار المالك: لغير المتتبَّع قيمةٌ حاملة = round3(الكمّيّة الواردة × البطاقة) — ما سيخرج لو بيع ما استُلم بها.
         * ربطةٌ من 3 بعشرة ⇒ البطاقة round3(10 ÷ 3) = 3.333 و3 × 3.333 = 9.999 ⇒ −0.001 (الحدّ 0.0005 × 3 = 0.0015).
         * ولا رفَّ يتحرّك، ولا ضمانَ لتصفير مخزونه الدفتريّ عمومًا (قد يُباع منه أكثر أو أقلّ ممّا استُلم) — ذلك ليس تقريبًا.
         */
        $p = $this->makeProduct(false);
        $this->receiveOrder($this->boxOrder($p, 1, 10.000, 3));

        $this->assertSame(0, (int) $p->fresh()->quantity, 'لا رفَّ له');
        $this->assertSame(3.333, (float) $p->fresh()->cost);
        $this->assertSame(1, $this->roundingEntries());
        $this->assertSame(0.001, $this->bal('purchase_rounding'));
        $this->assertSame(9.999, $this->bal('inventory'));

        $this->sellOnTill($p, 3);

        $this->assertShelfEmptiedExactly(10.000);
    }

    public function test_an_evenly_dividing_receipt_writes_no_rounding_entry(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->boxOrder($p, 1, 9.000, 3));

        $this->assertSame(0, $this->roundingEntries(), 'لا سطرَ حين الفرقُ صفر');
        $this->sellOnTill($p, 3);
        $this->assertShelfEmptiedExactly(9.000);
    }

    /* ═══════════ الحسابُ يُبنى عند أوّل حاجةٍ وحدَها ═══════════ */

    /** @return list<string> الدليلُ كما يُقرأ: رمزٌ واسمٌ ونوعٌ وطبيعةٌ ومفتاحٌ وأبٌ */
    private function chartOf(int $businessId): array
    {
        return DB::table('accounts as a')->leftJoin('accounts as p', 'p.id', '=', 'a.parent_id')->where('a.business_id', $businessId)
            ->orderBy('a.code')->get(['a.code', 'a.name', 'a.type', 'a.normal_side', 'a.system_key', 'p.code as parent'])
            ->map(fn ($r) => implode('|', (array) $r))->all();
    }

    public function test_a_shop_that_never_rounds_keeps_the_default_chart_exactly(): void
    {
        $this->assertNotContains('purchase_rounding', collect(Ledger::DEFAULT_CHART)->flatMap(fn ($g) => array_column($g[5], 4))->all(), 'لا يدخل الشجرةَ الافتراضيّة');

        $p = $this->makeProduct(true);
        $this->receiveOrder($this->boxOrder($p, 1, 9.000, 3));
        $this->sellOnTill($p, 3);

        $fresh = Business::create(['name' => 'متجرٌ جديد', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($fresh->id);
        $this->assertSame($this->chartOf($fresh->id), $this->chartOf($this->shop->id), 'دليلُ متجرٍ لم يقرّب = الدليلُ الافتراضيّ حرفًا');
        $this->assertNull(Ledger::account($this->shop->id, 'purchase_rounding'), 'ولا يبنيه الاستدراكُ العامّ');
    }

    public function test_the_first_rounding_builds_the_account_once_under_expenses(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->boxOrder($p, 1, 10.000, 3));
        $this->receiveOrder($this->boxOrder($p, 1, 10.000, 7));

        $rows = DB::table('accounts as a')->join('accounts as p', 'p.id', '=', 'a.parent_id')
            ->where('a.business_id', $this->shop->id)->where('a.system_key', 'purchase_rounding')
            ->get(['a.code', 'a.name', 'a.type', 'a.normal_side', 'p.code as parent']);
        $this->assertCount(1, $rows);
        $this->assertSame(['5910', 'فروق تقريب المشتريات', 'مصروف', 'debit', '5'], array_values((array) $rows[0]));
        $this->assertSame(2, $this->roundingEntries());
    }

    public function test_a_code_the_merchant_took_by_hand_pushes_the_account_to_a_free_code(): void
    {
        $parent = DB::table('accounts')->where('business_id', $this->shop->id)->where('code', '5')->value('id');
        DB::table('accounts')->insert(['business_id' => $this->shop->id, 'parent_id' => $parent, 'code' => '5910', 'name' => 'ضيافة', 'type' => 'مصروف', 'normal_side' => 'debit', 'active' => true, 'created_at' => now(), 'updated_at' => now()]);

        $p = $this->makeProduct(true);
        $this->receiveOrder($this->boxOrder($p, 1, 10.000, 3));

        $this->assertSame('5910-1', DB::table('accounts')->where('business_id', $this->shop->id)->where('system_key', 'purchase_rounding')->value('code'));
        $this->assertSame(0.0, round((float) DB::table('journal_lines')->where('account_id', DB::table('accounts')->where('business_id', $this->shop->id)->where('code', '5910')->value('id'))->sum('debit'), 3), 'حسابُ التاجر لا يُمسّ');
        $this->assertSame(0.001, $this->bal('purchase_rounding'));
    }
}
