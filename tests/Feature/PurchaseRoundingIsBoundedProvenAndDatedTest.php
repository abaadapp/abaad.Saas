<?php

namespace Tests\Feature;

use App\Models\GoodsReceiptNote;
use App\Models\JournalEntry;
use App\Models\OrderItem;
use App\Models\Setting;
use App\Support\BooksPeriod;
use App\Support\GoodsReceipts;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use ReflectionMethod;
use Tests\Support\ReceiptDefectsScenario;
use Tests\TestCase;

/**
 * فروقُ تقريب الاستلام (#465، الخيار أ بقرار المالك): حدٌّ مبرهَنٌ لا سقفٌ موسَّع، وقيدٌ في فترة الاستلام وحدها.
 *
 * البرهان في `AI_COMMAND_CENTER/specs/purchase-rounding-differences.md`؛ وهنا: مسحٌ شاملٌ لقيمٍ صغيرة يثبت أنّ الفرقَ الحسابيّ
 * لا يتجاوز الحدَّ أبدًا وأنّ الحدَّ مشدود، وحالتا الحافّة وفوقها ببيسة، والحالتان اللتان كانتا تتجاوزان السقفَ القديم
 * (تحويلُ وحدةٍ فوق رصيدٍ قائم، وغيرُ متتبَّعٍ بحصّةٍ ضريبيّة)، وفروقٌ حقيقيّةٌ لا تُبتلع، وأثرُ الفترة.
 */
class PurchaseRoundingIsBoundedProvenAndDatedTest extends TestCase
{
    use ReceiptDefectsScenario;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->openShop(false);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function roundingEntries(): int
    {
        return $this->entriesOf(GoodsReceipts::ROUNDING_SOURCE);
    }

    /** @return array{0: float, 1: float} */
    private function roundingOf(array $carrying, float $paid): array
    {
        $m = new ReflectionMethod(GoodsReceipts::class, 'roundingOf');

        return $m->invoke(null, $carrying, $paid);
    }

    /* ═══════════ الحدّ: مسحٌ شامل ═══════════ */

    public function test_the_arithmetic_difference_never_exceeds_the_proven_bound_and_the_bound_is_tight(): void
    {
        $worst = 0.0;
        $checked = 0;

        foreach (range(-3, 12) as $q0) {
            foreach (range(1, 12) as $q) {
                foreach (range(1, 2000, 97) as $c0b) {
                    foreach (range(1, 600, 7) as $pb) {
                        $paid = $pb / 1000;
                        $unit = round($paid / $q, 3);
                        $c = GoodsReceipts::carryingOf($q0, $c0b / 1000, $q, $unit);
                        $intake = round($q * $unit - $paid, 3);
                        $bound = GoodsReceipts::roundingBound($q0, $q, abs($intake) < 0.0005);

                        // الرصيدُ الموجب: الفرقُ كلُّه تقريب؛ وغيرُه: تقريبُ الوارد وحدَه (الباقي q0·(u − c0) فرقٌ حقيقيّ)
                        $rounding = $q0 > 0 ? round($c['delta'] - $paid, 3) : $intake;
                        $this->assertLessThanOrEqual($bound + 1e-9, abs($rounding), "q0=$q0 q=$q c0=$c0b p=$pb");
                        if ($q0 <= 0) {
                            $this->assertSame(round($q0 * ($unit - $c0b / 1000), 3), round($c['delta'] - $paid - $intake, 3), 'الباقي = ما بيع بالسالب بعينه');
                        }
                        if ($bound > 0) {
                            $worst = max($worst, abs($rounding) / $bound);
                        }
                        $checked++;
                    }
                }
            }
        }

        $this->assertGreaterThan(300000, $checked);
        // مشدود: توجد حالةٌ تبلغ الحدَّ تمامًا (الفرقُ بالبيسة والحدُّ بنصف البيسة)
        $this->assertSame(1.0, round($worst, 6), 'الحدُّ يُبلغ ولا يُتجاوز');
    }

    public function test_a_difference_on_the_bound_is_booked_and_one_baisa_above_it_is_not(): void
    {
        // رصيدٌ 1 + وارد 1، الوارد تامّ: الحدّ 0.0005 × 2 = 0.001
        $onEdge = ['on_hand' => 1, 'qty' => 1, 'unit' => 3.332, 'new_cost' => 3.333, 'delta' => 3.333];
        $this->assertSame([0.001, 0.0], $this->roundingOf($onEdge, 3.332));

        $above = ['on_hand' => 1, 'qty' => 1, 'unit' => 3.331, 'new_cost' => 3.333, 'delta' => 3.333];
        $this->assertSame([0.0, 0.002], $this->roundingOf($above, 3.331), 'فوق الحدّ ببيسة: لا شيءَ على 5910 والفرقُ كلُّه ظاهر');
    }

    /* ═══════════ الحالتان اللتان تجاوزتا السقفَ القديم ═══════════ */

    public function test_a_purchase_unit_split_over_existing_stock_is_within_the_proven_bound_and_empties_the_shelf(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->placeOrder([[$p, 5, 1.117]]));
        $po = $this->placeOrder([[$p, 1, 7.036]]);
        $po->items()->update(['units_per_purchase_unit' => 6]);
        $this->receiveOrder($po->fresh());

        // round3(7.036 ÷ 6) = 1.173 (6 × 1.173 = 7.038: الوارد غيرُ تامّ)؛ round3((5.585 + 7.038) ÷ 11) = 1.148؛
        // الحاملة 11 × 1.148 − 5.585 = 7.043 والمدفوع 7.036 ⇒ +0.007 ≤ 0.0005×11 + 0.0005×6 = 0.0085 (كان السقفُ القديم 0.0065)
        $this->assertSame(1.148, (float) $p->fresh()->cost);
        $this->assertSame(-0.007, $this->bal('purchase_rounding'));
        $this->assertSame(12.628, $this->bal('inventory'));

        $this->sellOnTill($p, 11);
        $this->assertSame(0.0, $this->bal('inventory'), 'المخزون بعد بيع الكلّ');
        $this->assertSame(12.621, round($this->bal('cogs') + $this->bal('purchase_rounding'), 3), 'التكلفة + التقريب = المدفوع 5.585 + 7.036');
        $this->assertTrue($this->trialBalanced());
    }

    public function test_an_untracked_item_with_an_indivisible_tax_share_books_its_baisa_and_empties_what_was_received(): void
    {
        $z = $this->makeProduct(false, name: 'خدمة');
        $this->receiveOrder($this->placeOrder([[$z, 7, 1.117]], 5));

        // 7.819 + round3(0.39095) = 0.391 ⇒ 8.210؛ البطاقة round3(8.210 ÷ 7) = 1.173 ⇒ 7 × 1.173 = 8.211 ⇒ +0.001 ≤ 0.0005 × 7
        $this->assertSame(1.173, (float) $z->fresh()->cost);
        $this->assertSame(8.211, $this->bal('inventory'));
        $this->assertSame(-0.001, $this->bal('purchase_rounding'));

        $this->sellOnTill($z, 7);
        $this->assertSame(0.0, $this->bal('inventory'), 'بيعُ ما استُلم بعينه يصفّره — ولا ضمانَ لغير المتتبَّع إن بيع غيرُ ذلك');
        $this->assertSame(8.210, round($this->bal('cogs') + $this->bal('purchase_rounding'), 3));
    }

    /* ═══════════ فروقٌ حقيقيّة لا تُبتلع ═══════════ */

    public function test_a_card_edited_by_hand_keeps_its_whole_difference_visible(): void
    {
        $p = $this->makeProduct(true);
        $this->receiveOrder($this->placeOrder([[$p, 5, 1.000]]));
        $p->fresh()->update(['cost' => 1.200]);   // تعديلٌ يدويّ: الرفُّ يقول 6.000 والدفتر 5.000

        $this->receiveOrder($this->placeOrder([[$p, 5, 1.000]]));
        // (6 + 5) ÷ 10 = 1.100 تامّ؛ الحاملة 11 − 6 = 5.000 = المدفوع ⇒ لا تقريب
        $this->assertSame(0, $this->roundingEntries());
        $this->sellOnTill($p, 10);
        $this->assertSame(-1.000, $this->bal('inventory'), 'فرقُ البطاقة اليدويّ 5 × 0.200 يبقى ظاهرًا بكامله');
    }

    public function test_a_header_discount_and_shipping_never_reach_the_rounding_account(): void
    {
        $p = $this->makeProduct(true);
        $po = $this->placeOrder([[$p, 1, 10.000]], null, null, 1.000, 0.500);
        $po->items()->update(['units_per_purchase_unit' => 3]);
        $this->receiveOrder($po->fresh());

        // البطاقةُ من قيمة السطر وحدها: round3(10 ÷ 3) = 3.333 ⇒ 9.999 − 10 ⇒ −0.001؛ والخصمُ والشحنُ في مكانهما لا هنا
        $this->assertSame(0.001, $this->bal('purchase_rounding'));
        $this->assertSame(1, $this->roundingEntries());
    }

    public function test_a_bill_price_difference_is_not_rounding(): void
    {
        $p = $this->makeProduct(true);
        $po = $this->placeOrder([[$p, 1, 10.000]]);
        $po->items()->update(['units_per_purchase_unit' => 3]);
        $this->receiveOrder($po->fresh());
        $this->assertSame(0.001, $this->bal('purchase_rounding'));

        $this->approveBill($this->writeBill($po->fresh(), ['subtotal' => 10.500, 'tax' => 0]), 'فرقُ سعرٍ مع المورّد');
        $this->assertSame(0.001, $this->bal('purchase_rounding'), 'فرقُ السند (0.500) لا يمرّ على 5910');
        $this->assertSame(1, $this->roundingEntries());
    }

    /* ═══════════ الفترة ═══════════ */

    private function ledgerNetBetween(string $from, string $to): float
    {
        $rows = DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('accounts.business_id', $this->shop->id)->where('journal_entries.posted', true)
            ->whereBetween('journal_entries.entry_date', [$from, $to])
            ->whereIn('accounts.type', ['إيراد', 'مصروف'])->get(['journal_lines.debit', 'journal_lines.credit']);

        return round((float) $rows->sum(fn ($r) => $r->credit - $r->debit), 3);
    }

    private function dashboardBetween(string $from, string $toExclusive): float
    {
        return round((float) Profitability::summary($this->shop->id, Carbon::parse($from), Carbon::parse($toExclusive))['net_profit'], 3);
    }

    public function test_rounding_lands_in_the_receipts_period_only_and_never_moves_an_earlier_one(): void
    {
        $p = $this->makeProduct(true, price: 2);
        $this->receiveOrder($this->placeOrder([[$p, 10, 1.000]]));
        $this->sellOnTill($p, 4);   // فبراير: 4 × 2 − 4 × 1 = 4.000
        $sale = OrderItem::where('product_id', $p->id)->sole();
        $saleEntry = JournalEntry::where('business_id', $this->shop->id)->where('source', '!=', GoodsReceipts::SOURCE)
            ->orderBy('id')->get()->map(fn ($e) => [$e->id, $e->entry_date->toDateString(), $e->lines()->orderBy('id')->get(['account_id', 'debit', 'credit'])->toArray()])->all();
        $this->assertSame(4.0, $this->dashboardBetween('2027-02-01', '2027-03-01'));
        $this->assertSame(4.0, $this->ledgerNetBetween('2027-02-01', '2027-02-28'));

        // مارس: 6 بـ1 ثمّ 1 بـ1.006 ⇒ round3(7.006 ÷ 7) = 1.001، الحاملة 7.007 − 6 = 1.007 والمدفوع 1.006 ⇒ +0.001 (الحدّ 0.0035)
        Carbon::setTestNow('2027-03-03 09:00:00');
        $this->receiveOrder($this->placeOrder([[$p, 1, 1.006]]));

        // (أ) لقطةُ البيع السابق وقيدُه كما هما
        $this->assertSame((string) $sale->cost, (string) $sale->fresh()->cost);
        $this->assertSame($saleEntry, JournalEntry::whereIn('id', array_column($saleEntry, 0))->orderBy('id')->get()
            ->map(fn ($e) => [$e->id, $e->entry_date->toDateString(), $e->lines()->orderBy('id')->get(['account_id', 'debit', 'credit'])->toArray()])->all());
        // (ب) فبراير لا يتحرّك بيسةً في اللوحة ولا في قائمة الدخل
        $this->assertSame(4.0, $this->dashboardBetween('2027-02-01', '2027-03-01'));
        $this->assertSame(4.0, $this->ledgerNetBetween('2027-02-01', '2027-02-28'));
        // (ج) مارس يتحرّك برصيد حركة 5910 فيه بالضبط، بتاريخ الاستلام
        $entry = JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::ROUNDING_SOURCE)->sole();
        $this->assertSame('2027-03-03', $entry->entry_date->toDateString());
        $this->assertSame(-0.001, $this->bal('purchase_rounding'));
        $this->assertSame(0.001, $this->dashboardBetween('2027-03-01', '2027-04-01'));
        $this->assertSame(0.001, $this->ledgerNetBetween('2027-03-01', '2027-03-31'));
        $this->assertLessThanOrEqual(GoodsReceipts::roundingBound(6, 1, false), 0.001);
    }

    public function test_a_receipt_dated_in_a_closed_period_is_refused_and_writes_no_rounding(): void
    {
        $p = $this->makeProduct(true);
        $po = $this->placeOrder([[$p, 1, 10.000]]);
        $po->items()->update(['units_per_purchase_unit' => 3]);
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => BooksPeriod::SETTING], ['value' => '2027-01-31']);
        $entries = $this->entries();

        // الكتابةُ تُقبل (ورقةٌ بلا قيد)، والاعتمادُ في الفترة المقفلة يُرفض كلُّه
        $note = $this->writeReceipt($po->fresh(), null, '2027-01-20');
        $this->post(route('admin.inventory.receipts.approve', $note->id))->assertSessionHasErrors();
        $this->assertNotSame(GoodsReceipts::APPROVED, $note->fresh()->status);

        $this->assertSame($entries, $this->entries(), 'لا قيدَ استلامٍ ولا تقريب');
        $this->assertSame(0, $this->roundingEntries());
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertNull(\App\Support\Ledger::account($this->shop->id, 'purchase_rounding'), 'ولا يُبنى الحساب');
    }
}
