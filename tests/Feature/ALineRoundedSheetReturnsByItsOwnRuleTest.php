<?php

namespace Tests\Feature;

use App\Exceptions\SettlementRefused;
use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnRecovery;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Bank;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\OrderStatus;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use App\Support\BoutiqueSwitches;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ورقةٌ قُرّبت بندًا بندًا (القرار 2 «ب»، مشغّلٌ لهذا المتجر) — ومرتجعُها بقاعدتها، وورقةٌ قبلها بقاعدتها هي.
 *
 * وهي الحالاتُ التي كتبها #272 في `ABoutiqueReturnAfterItsSheetIsANoteTest`، نُقلت إلى هنا: ذاك من main
 * يبقى كما هو والتقريبُ على البند مطفأ (8.249 بقاعدة main).
 */
class ALineRoundedSheetReturnsByItsOwnRuleTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private const REF = 'اتفاقية التوريد 2027/1 — البند 4';

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Branch $bausher;

    private Boutique $boutique;

    private Product $theirs;

    private Product $ours;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'storefront.ribbon_english_checkout_businesses' => [],
            'storefront.ribbon_gift_card_product_businesses' => [],
            'storefront.ribbon_free_gift_card_message_businesses' => [],
        ]);
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر المرتجع', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->bausher = Branch::create(['business_id' => $this->shop->id, 'name' => 'بوشر']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'returns@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);

        $this->post(route('admin.finance.banks.store'), [
            'bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01',
        ])->assertSessionHasNoErrors();

        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->theirs = $this->product('عطر لمى', 50, $this->boutique->id);
        $this->ours = $this->product('باقة ورد', 20);
        // القرار 2 «ب» مشغّلٌ لهذا المتجر — والمطفأُ (main) يحرسه الصنفُ الأصل
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function product(string $name, float $price, ?int $boutique = null): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0,
            'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        foreach ([$this->main, $this->bausher] as $branch) {
            BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $branch->id, 'product_id' => $product->id, 'quantity' => 50]);
        }

        return $product;
    }

    private function terms(?string $terms, ?string $ref = self::REF): void
    {
        $this->boutique->update(['returns_terms' => $terms, 'returns_terms_ref' => $terms ? $ref : null]);
    }

    private function sell(int $qty = 2, ?Branch $at = null, ?Product $product = null, ?float $price = null): Order
    {
        $product ??= $this->theirs;
        $this->withSession(['current_branch' => ($at ?? $this->main)->id])->postJson('/pos/checkout', [
            'items' => [['id' => $product->id, 'name' => $product->name, 'qty' => $qty, 'price' => $price ?? (float) $product->price]],
            'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function issue(string $period = '2027-02', string $at = '2027-03-02 09:00:00'): BoutiqueSettlement
    {
        Carbon::setTestNow($at);
        $this->post(route('admin.boutiques.settle', $this->boutique->id), ['period' => $period])->assertSessionHasNoErrors();

        return BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function pay(BoutiqueSettlement $sheet, string $at = '2027-03-05 11:00:00'): void
    {
        Carbon::setTestNow($at);
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
    }

    /** @param  array<string, int>  $pieces */
    private function cancel(Order $order, array $pieces = [], string $at = '2027-03-10 12:00:00'): void
    {
        Carbon::setTestNow($at);
        $line = $this->line($order);
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطعة', null, $pieces === [] ? null : [$line->id => $pieces]);
    }

    private function line(Order $order, ?Product $product = null): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->where('product_id', ($product ?? $this->theirs)->id)->firstOrFail();
    }

    /** @return Collection<int, BoutiqueReturn> */
    private function notes(): Collection
    {
        return BoutiqueReturn::where('business_id', $this->shop->id)->orderBy('id')->get();
    }

    private function owed(): float
    {
        return Ledger::balance($this->shop->id, 'boutique_payable');
    }

    private function claimed(): float
    {
        return Ledger::balance($this->shop->id, 'boutique_receivable');
    }

    private function share(): float
    {
        return Ledger::balance($this->shop->id, 'other_expenses');
    }

    private function bank(): float
    {
        return round(Bank::leaf($this->shop->id)->balance(), 3);
    }

    private function shelf(?Branch $branch = null): int
    {
        return (int) BranchStock::where('branch_id', ($branch ?? $this->main)->id)->where('product_id', $this->theirs->id)->value('quantity');
    }

    private function profit(string $month, ?Branch $branch = null): float
    {
        $start = Carbon::parse($month.'-01');

        return Profitability::summary($this->shop->id, $start, $start->copy()->addMonthNoOverflow(), $branch?->id)['net_profit'];
    }

    private function returnEntries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueReturns::SOURCE)->count();
    }

    /* ═══════════ قبل الورقة: كما كان ═══════════ */

    
    /* ═══════════ ورقةٌ لم تُسدَّد ═══════════ */

    
    
    
    /* ═══════════ ورقةٌ سُدِّدت ═══════════ */

    
    
    
    /* ═══════════ بلا شرطٍ موثَّق: المراجعة ═══════════ */

    
    
    
    
    /* ═══════════ حالُ القطعة ═══════════ */

    
    
    
    /* ═══════════ مرتجعٌ جزئيٌّ في يوم البيع ثمّ الباقي ═══════════ */

    
    
    
    /* ═══════════ التاريخُ المحاسبيّ ═══════════ */

    
    /* ═══════════ الأوراقُ القديمة ═══════════ */

    /** ورقةٌ صدرت قبل قيد الإصدار: لا دَينَ لها في 2160 */
    private function makeLegacy(BoutiqueSettlement $sheet): void
    {
        $entry = JournalEntry::where('business_id', $this->shop->id)->where('source', Boutiques::ACCRUAL)
            ->where('sourceable_id', $sheet->id)->sole();
        DB::table('journal_lines')->where('journal_entry_id', $entry->id)->delete();
        DB::table('journal_entries')->where('id', $entry->id)->delete();
    }

    
    
    /* ═══════════ الفروع ═══════════ */

    
    /* ═══════════ معاملةٌ واحدة ومرّةٌ واحدة ═══════════ */

    
    
    
    /* ═══════════ عزلُ المتاجر ═══════════ */

    
    /* ═══════════ وما بقي من قبل ═══════════ */

public function test_odd_prices_returned_one_by_one_close_the_sheet_to_the_fils(): void
    {
        $this->terms(BoutiqueReturns::TERMS_SELLABLE);
        $this->boutique->update(['commission_rate' => 17.5]);
        $odd = $this->product('عطر صغير', 3.333, $this->boutique->id);
        $orders = [$this->sell(1, null, $odd), $this->sell(1, null, $odd), $this->sell(1, null, $odd)];
        $sheet = $this->issue();
        // كلُّ بندٍ بتقريبه: 3.333 ← عمولة 0.583 وصافٍ 2.750 — وثلاثتُها 8.250
        $this->assertSame([8.25, 'line'], [(float) $sheet->net, $sheet->rounding]);

        foreach ($orders as $order) {
            Carbon::setTestNow('2027-03-10 12:00:00');
            OrderCorrection::cancel($order->fresh(), 'مرتجع', null, [$this->line($order, $odd)->id => ['sellable' => 1]]);
        }

        $this->assertSame([2.75, 2.75, 2.75], $this->notes()->map(fn ($n) => (float) $n->amount)->all());
        $this->assertSame(0.0, $this->owed());
    }

/** ورقةٌ صدرت قبل توحيد التقريب: جمعت الصنفَ ثمّ قرّبته (8.249) — ومرتجعُها بقاعدتها هي، فيجمع إليها */
    public function test_a_sheet_issued_before_the_one_rounding_is_returned_by_its_own_rule(): void
    {
        $this->terms(BoutiqueReturns::TERMS_SELLABLE);
        $this->boutique->update(['commission_rate' => 17.5]);
        $odd = $this->product('عطر صغير', 3.333, $this->boutique->id);
        $orders = [$this->sell(1, null, $odd), $this->sell(1, null, $odd), $this->sell(1, null, $odd)];
        $sheet = $this->issue();
        $this->asOld($sheet, 1.75, 8.249);

        foreach ($orders as $order) {
            Carbon::setTestNow('2027-03-10 12:00:00');
            OrderCorrection::cancel($order->fresh(), 'مرتجع', null, [$this->line($order, $odd)->id => ['sellable' => 1]]);
        }

        $this->assertSame([2.75, 2.749, 2.75], $this->notes()->map(fn ($n) => (float) $n->amount)->all());
        $this->assertSame(0.0, $this->owed());
        $this->assertSame([8.249, null], [(float) $sheet->fresh()->net, $sheet->fresh()->rounding], 'الورقةُ القديمة كما صدرت');
    }

/** بندٌ حملته ورقةٌ جديدة: نقص في يومه، ثمّ أُلغي ما بقي على ثلاثة أحوال — الأجزاءُ صافي البند */
    public function test_a_line_returned_in_every_way_adds_up_to_its_share_of_the_new_sheet(): void
    {
        $this->terms(BoutiqueReturns::TERMS_ALL);
        $this->boutique->update(['commission_rate' => 17.5]);
        $odd = $this->product('عطر صغير', 3.333, $this->boutique->id);
        $order = $this->sell(7, null, $odd);
        $sheet = $this->issue('2027-02', '2027-02-10 11:00:00');
        // 23.331 ← عمولة 4.083 وصافٍ 19.248
        $this->assertSame(19.248, (float) $sheet->net);

        OrderCorrection::setQuantity($order->fresh(), $this->line($order, $odd), 4, 'أعاد ثلاثًا', 'refunded', 'نقدي');
        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'مرتجع', null, [$this->line($order, $odd)->id => ['sellable' => 1, 'damaged' => 2]]);
        foreach ($this->notes()->where('status', BoutiqueReturn::AWAITING) as $note) {
            BoutiqueReturns::receive($note, (int) $note->quantity, 0, 'استُلمت');
        }

        $this->assertSame(19.248, round((float) $this->notes()->sum('amount'), 3));
        $this->assertSame(0.0, $this->owed());
    }

/** ورقةٌ كما كانت تصدر قبل توحيد التقريب — بمصروفها وقيدها */
    private function asOld(BoutiqueSettlement $sheet, float $commission, float $net): void
    {
        DB::table('boutique_settlements')->where('id', $sheet->id)->update(['rounding' => null, 'commission' => $commission, 'net' => $net]);
        DB::table('expenses')->where('id', $sheet->expense_id)->update(['amount' => $net]);
        $entry = JournalEntry::where('business_id', $this->shop->id)->where('source', Boutiques::ACCRUAL)->where('sourceable_id', $sheet->id)->sole();
        DB::table('journal_lines')->where('journal_entry_id', $entry->id)->where('debit', '>', 0)->update(['debit' => $net]);
        DB::table('journal_lines')->where('journal_entry_id', $entry->id)->where('credit', '>', 0)->update(['credit' => $net]);
    }
}
