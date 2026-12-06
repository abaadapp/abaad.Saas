<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\Profitability;
use App\Support\ReportData;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApprovedPolicyAvailability;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * حصّةُ البوتيك تُقيَّد يومَ البيع لا يومَ الورقة — `boutique_sale_accrual` (لجنة المحاسبة، و1/و2).
 *
 * ═══ ما يُحرس ═══
 *
 *   - مطفأةً: لا حسابَ ولا وسمَ ولا قيدَ — الورقةُ تقيّد 5900 كما كانت حرفًا.
 *   - مشغّلةً: يومَ البيع مدين 4190 (وكيل) أو 5110 (أصيل) دائن 2160 بحصّة الورقة بالبيسة، و4100 و2300 والنقد لا تتغيّر.
 *   - الورقةُ تُسوّي ما قُيّد ولا تقيّده ثانيةً — وسدادُها يُطفئ 2160 إلى صفر.
 *   - ما بيع قبل التشغيل على طريق الورقة، ولا يُعبَّأ.
 *   - الإلغاءُ والإنقاصُ قبل الورقة يعكسان مرّةً، وبعدها يبقى القيدُ ويُردّ الإشعارُ إلى 4190/5110 لا 5900.
 *   - المرتجعاتُ الجزئيّةُ تجمع إلى ما قُيّد بالبيسة (تقريبُ البند وتقريبُ الصنف)، وميزانُ المراجعة متوازنٌ في كلّ حال.
 *   - بيعٌ واحدٌ يُعترف به من طريقٍ واحد: بندُ طلبٍ هنا، وبندُ فاتورةٍ بلا طلب في مستحقّات الفواتير، وفاتورةٌ تغطّي طلبًا لا شيء.
 */
class ABoutiqueShareIsRecognisedOnTheDayOfTheSaleTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private const REF = 'ع 7';

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Boutique $lama;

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

        $this->shop = $this->shop('متجر القيد');
        $this->main = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $this->owner = User::where('business_id', $this->shop->id)->firstOrFail();
        $this->actingAs($this->owner);
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->theirs = $this->product('عطر لمى', 50, $this->lama->id);
        $this->ours = $this->product('باقة ورد', 20);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function shop(string $name): Business
    {
        $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'acc'.$shop->id.'@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return $shop;
    }

    private function product(string $name, float $price, ?int $boutique = null, ?Business $shop = null): Product
    {
        $shop ??= $this->shop;
        $product = Product::create([
            'business_id' => $shop->id, 'name' => $name, 'price' => $price, 'cost' => 0,
            'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        foreach (Branch::where('business_id', $shop->id)->get() as $branch) {
            BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $product->id, 'quantity' => 50]);
        }

        return $product;
    }

    private function on(string $since = '2027-02-01', ?Business $shop = null): void
    {
        $this->policyOn((int) ($shop ?? $this->shop)->id, BoutiqueSwitches::SALE_ACCRUAL, true, $since);
    }

    private function set(string $key, string $value): void
    {
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => $key], ['value' => $value]);
    }

    /** @param  list<array{0: Product, 1: int}>|null  $lines */
    private function sell(int $qty = 2, ?Product $product = null, ?float $price = null, ?array $lines = null, ?Business $shop = null): Order
    {
        $shop ??= $this->shop;
        $product ??= $this->theirs;
        $lines ??= [[$product, $qty]];
        $this->actingAs(User::where('business_id', $shop->id)->firstOrFail());
        $this->withSession(['current_branch' => Branch::where('business_id', $shop->id)->value('id')])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => $price !== null && $l[0]->id === $product->id ? $price : (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $shop->id)->latest('id')->firstOrFail();
    }

    private function line(Order $order, ?Product $product = null): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->where('product_id', ($product ?? $this->theirs)->id)->firstOrFail();
    }

    private function issue(string $at = '2027-03-02 09:00:00', ?Boutique $boutique = null, string $period = '2027-02'): BoutiqueSettlement
    {
        Carbon::setTestNow($at);
        $this->post(route('admin.boutiques.settle', ($boutique ?? $this->lama)->id), ['period' => $period])->assertSessionHasNoErrors();

        return BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function pay(BoutiqueSettlement $sheet, string $at = '2027-03-05 11:00:00'): void
    {
        Carbon::setTestNow($at);
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
    }

    private function bal(string $key, ?Business $shop = null): float
    {
        return Ledger::balance((int) ($shop ?? $this->shop)->id, $key);
    }

    /** مجموعُ ما قُيّد مدينًا في حساب بمفتاحه — لا رصيدُه */
    private function debits(string $key, ?int $businessId = null): float
    {
        $account = Account::where('business_id', $businessId ?? $this->shop->id)->where('system_key', $key)->first();

        return $account ? round((float) JournalLine::where('account_id', $account->id)->sum('debit'), 3) : 0.0;
    }

    private function balanced(?Business $shop = null): void
    {
        $tb = Ledger::trialBalance((int) ($shop ?? $this->shop)->id);
        $this->assertTrue($tb['balanced'], 'ميزانُ المراجعة مختلّ: '.$tb['total_debit'].' ≠ '.$tb['total_credit']);
    }

    /** @return list<array<string, mixed>> سطورُ قيودٍ بمصدرها */
    private function entries(string $source): array
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', $source)->orderBy('id')->get()
            ->map(fn (JournalEntry $e) => $e->lines()->with('account')->orderBy('id')->get()
                ->map(fn ($l) => [$l->account->system_key, (float) $l->debit, (float) $l->credit])->all())->all();
    }

    private function terms(?string $terms): void
    {
        $this->lama->update(['returns_terms' => $terms, 'returns_terms_ref' => $terms ? self::REF : null]);
    }

    /* ═══════════ ١ · مطفأةً: كما كان حرفًا ═══════════ */

    public function test_off_the_sale_writes_nothing_new_and_the_sheet_posts_5900_as_it_always_did(): void
    {
        $order = $this->sell(2);
        $item = $this->line($order);

        $this->assertNull($item->boutique_accrued);
        $this->assertNull($item->boutique_accrual_entry_id);
        $this->assertSame([], $this->entries(BoutiqueSaleAccrual::SOURCE));
        $this->assertSame(0.0, $this->bal('boutique_payable'));

        $sheet = $this->issue();

        $this->assertSame(0.0, (float) $sheet->accrued_at_sale);
        $this->assertSame([[['other_expenses', 80.0, 0.0], ['boutique_payable', 0.0, 80.0]]], $this->entries(Boutiques::ACCRUAL));
        $this->assertSame(80.0, $this->bal('boutique_payable'));
        $this->assertSame(80.0, $this->bal('other_expenses'));
        $this->assertSame(0.0, $this->bal('boutique_shares'));
        $this->balanced();
    }

    public function test_the_policy_row_alone_is_not_enough_unless_the_key_is_available_and_not_killed(): void
    {
        // السجلُّ الحقيقيّ: غيرُ المتاح لا يشغّله صفُّ المتجر، والمتاحُ (بعد اعتماده) يشغّله الصفُّ ويوقفه مقبضُ المنصّة
        AccountingPolicies::fake(null);
        DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.BoutiqueSwitches::SALE_ACCRUAL, 'value' => '2027-02-01T00:00:00+00:00', 'created_at' => now(), 'updated_at' => now()]);

        $approved = in_array(BoutiqueSwitches::SALE_ACCRUAL, ApprovedPolicyAvailability::keys(), true);
        $this->assertSame($approved, BoutiqueSaleAccrual::on((int) $this->shop->id));

        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.BoutiqueSwitches::SALE_ACCRUAL, 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->assertFalse(BoutiqueSaleAccrual::on((int) $this->shop->id));
        $order = $this->sell(1);
        $this->assertNull($this->line($order)->boutique_accrued);
    }

    /* ═══════════ ٢ · يومَ البيع ═══════════ */

    public function test_agent_presentation_debits_4190_on_the_day_of_the_sale_and_leaves_revenue_vat_and_cash_alone(): void
    {
        $this->on();
        $order = $this->sell(2);   // 100 — حصّة لمى 80 بعمولة 20٪
        $item = $this->line($order);

        $this->assertSame(80.0, (float) $item->boutique_accrued);
        $this->assertNotNull($item->boutique_accrual_entry_id);
        $this->assertSame([[['boutique_shares', 80.0, 0.0], ['boutique_payable', 0.0, 80.0]]], $this->entries(BoutiqueSaleAccrual::SOURCE));
        $this->assertSame('2027-02-10', JournalEntry::find($item->boutique_accrual_entry_id)->entry_date->toDateString());

        // الإيرادُ والنقد كما هما: 4100 = 100 كاملًا، والضريبةُ صفر
        $this->assertSame(100.0, $this->bal('sales'));
        $this->assertSame(0.0, $this->bal('tax_payable'));
        $this->assertSame(80.0, $this->bal('boutique_shares'));
        $this->assertSame(80.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->balanced();

        // وقبل أيّ ورقة: الربحُ يقرأ الحصّةَ الآن لا يومَ الورقة
        $p = Profitability::summary((int) $this->shop->id, null);
        $this->assertSame(100.0, $p['sales']);
        $this->assertSame(20.0, $p['net_revenue']);
        $this->assertSame(80.0, $p['boutique_shares']);
        $this->assertSame(0.0, $p['expenses']);
        $this->assertSame(20.0, $p['net_profit']);
    }

    public function test_principal_presentation_debits_5110_and_reads_as_cost_of_goods_with_the_same_net_profit(): void
    {
        $this->on();
        $this->lama->update(['presentation' => BoutiqueSaleAccrual::PRINCIPAL]);
        $this->sell(2);

        $this->assertSame([[['consigned_cogs', 80.0, 0.0], ['boutique_payable', 0.0, 80.0]]], $this->entries(BoutiqueSaleAccrual::SOURCE));
        $this->assertSame(0.0, $this->bal('boutique_shares'));

        $p = Profitability::summary((int) $this->shop->id, null);
        $this->assertSame(100.0, $p['net_revenue'], 'الأصيل يعرض الإيرادَ كاملًا');
        $this->assertSame(80.0, $p['cogs'], 'وحصّتُه تكلفةُ بضاعةٍ لا مصروفٌ تشغيليّ');
        $this->assertSame(0.0, $p['expenses']);
        $this->assertSame(20.0, $p['net_profit']);
        $this->assertArrayNotHasKey('boutique_shares', $p);
        $this->balanced();
    }

    public function test_the_two_accounts_exist_for_new_shops_and_are_added_lazily_to_old_ones(): void
    {
        $this->assertSame('4190', Account::where('business_id', $this->shop->id)->where('system_key', 'boutique_shares')->value('code'));
        $this->assertSame('5110', Account::where('business_id', $this->shop->id)->where('system_key', 'consigned_cogs')->value('code'));

        // متجرٌ قديم بلا الحسابين، وحسابٌ للتاجر يحتلّ 4190
        Account::where('business_id', $this->shop->id)->whereIn('system_key', ['boutique_shares', 'consigned_cogs'])->delete();
        Account::create(['business_id' => $this->shop->id, 'code' => '4190', 'name' => 'حسابي', 'type' => 'إيراد', 'normal_side' => 'credit', 'parent_id' => Account::where('business_id', $this->shop->id)->where('code', '4')->value('id')]);

        $this->assertSame(2, Ledger::ensureSystemAccounts((int) $this->shop->id));
        $this->assertSame('4190-1', Account::where('business_id', $this->shop->id)->where('system_key', 'boutique_shares')->value('code'));
        $this->assertSame('5110', Account::where('business_id', $this->shop->id)->where('system_key', 'consigned_cogs')->value('code'));
        $shares = Account::where('business_id', $this->shop->id)->where('system_key', 'boutique_shares')->first();
        $this->assertSame(['إيراد', 'debit'], [$shares->type, $shares->normal_side]);
    }

    public function test_a_boutique_without_a_share_writes_no_entry_and_a_zero_commission_boutique_gets_it_all(): void
    {
        $this->on();
        $free = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بلا عمولة', 'commission_rate' => 0, 'active' => true]);
        $all = Boutique::create(['business_id' => $this->shop->id, 'name' => 'كلّها للمتجر', 'commission_rate' => 100, 'active' => true]);
        $a = $this->product('صنف ٠', 10, $free->id);
        $b = $this->product('صنف ١٠٠', 10, $all->id);

        $order = $this->sell(1, null, null, [[$a, 3], [$b, 2]]);

        $this->assertSame(30.0, (float) $this->line($order, $a)->boutique_accrued, '٠٪ عمولة: الحصّةُ كلُّ البند');
        $this->assertNull($this->line($order, $b)->boutique_accrued, '١٠٠٪: لا حصّةَ ولا قيد');
        $this->assertCount(1, $this->entries(BoutiqueSaleAccrual::SOURCE));
        $this->balanced();
    }

    public function test_vat_stays_whole_on_the_sale_and_the_share_follows_the_sheets_own_figure(): void
    {
        $this->set('vat_enabled', '1');
        $this->set('vat_rate', '5');
        $this->set('tax_mode', 'inclusive');
        $this->on();

        $order = $this->sell(1, $this->product('عطر شامل', 10.5, $this->lama->id));   // سعرٌ شاملٌ ضريبةَ 5٪: 10.500 = 10.000 + 0.500
        $item = $this->line($order, Product::where('name', 'عطر شامل')->first());

        // الحصّةُ حصّةُ الورقة: 10.500 − 20٪ = 8.400 (العمولةُ على المبلغ كما سُجّل)
        $this->assertSame(8.4, (float) $item->boutique_accrued);
        $this->assertSame(0.5, $this->bal('tax_payable'), '2300 يبقى على كامل البيع');
        $this->assertSame(10.0, $this->bal('sales'), '4100 يبقى كاملًا');
        $this->assertSame(0.5, Ledger::outputTax((int) $this->shop->id));
        $this->balanced();

        // والورقةُ تقول الرقمَ نفسَه بالبيسة
        $sheet = $this->issue();
        $this->assertSame(8.4, (float) $sheet->net);
        $this->assertSame(8.4, (float) $sheet->accrued_at_sale);
    }

    public function test_with_commission_before_vat_on_the_share_is_the_post_vat_figure(): void
    {
        $this->set('vat_enabled', '1');
        $this->set('vat_rate', '5');
        $this->set('tax_mode', 'inclusive');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::COMMISSION_BEFORE_VAT, true, '2027-02-01');
        $this->on();

        $this->lama->update(['commission_rate' => 10]);
        $order = $this->sell(1, $this->product('عطر شامل', 10.5, $this->lama->id));

        $this->assertSame(9.0, (float) $this->line($order, Product::where('name', 'عطر شامل')->first())->boutique_accrued, '10.000 − 10٪ = 9.000 (مثال اللجنة)');
        $this->assertSame(0.5, $this->bal('tax_payable'));
        $this->assertSame(9.0, $this->bal('boutique_shares'));
        $this->balanced();
    }

    /* ═══════════ ٣ · الورقةُ تُسوّي ولا تُعيد ═══════════ */

    public function test_the_sheet_settles_what_was_recorded_and_posts_nothing_a_second_time(): void
    {
        $this->on();
        $this->sell(2);

        $sheet = $this->issue();

        $this->assertSame(80.0, (float) $sheet->net);
        $this->assertSame(80.0, (float) $sheet->accrued_at_sale);
        $this->assertSame([], $this->entries(Boutiques::ACCRUAL), 'لا قيدَ لصدورها: كلُّها قُيّدت');
        $this->assertSame(80.0, $this->bal('boutique_payable'));
        $this->assertSame(80.0, $this->bal('boutique_shares'));
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertTrue(Boutiques::accrued(Expense::find($sheet->expense_id)));

        // وسدادُها يُطفئ 2160 ولا يكتب مصروفًا
        $this->pay($sheet);
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertSame(80.0, $this->bal('boutique_shares'));
        $this->assertSame(80.0, $this->debits('boutique_shares') + $this->debits('other_expenses'), 'الحصّةُ مدينةً مرّةً واحدة عبر الدورة كلِّها');
        $this->balanced();
    }

    public function test_what_was_sold_before_the_key_stays_on_the_sheet_path_and_a_mixed_sheet_posts_only_the_rest(): void
    {
        $this->on('2027-02-15');
        $old = $this->sell(1);                          // 10 فبراير — قبل التشغيل
        Carbon::setTestNow('2027-02-20 10:00:00');
        $new = $this->sell(2);                          // 20 فبراير — بعده

        $this->assertNull($this->line($old)->boutique_accrued, 'ما قبل التشغيل لا يُعبَّأ');
        $this->assertSame(80.0, (float) $this->line($new)->boutique_accrued);
        $this->assertSame(80.0, $this->bal('boutique_payable'));

        $sheet = $this->issue();

        $this->assertSame(120.0, (float) $sheet->net);
        $this->assertSame(80.0, (float) $sheet->accrued_at_sale);
        // الورقةُ تقيّد القديمَ وحدَه: 40 على 5900 كما كانت
        $this->assertSame([[['other_expenses', 40.0, 0.0], ['boutique_payable', 0.0, 40.0]]], $this->entries(Boutiques::ACCRUAL));
        $this->assertSame(120.0, $this->bal('boutique_payable'));

        $this->pay($sheet);
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(120.0, $this->bal('boutique_shares') + $this->bal('other_expenses'));
        $this->balanced();
    }

    #[DataProvider('presentations')]
    public function test_issuing_a_sheet_of_accrued_items_posts_no_entry_to_4190_5110_or_5900_and_payment_ends_2160_at_zero(?string $presentation): void
    {
        $this->on();
        $this->lama->update(['presentation' => $presentation]);
        $this->sell(2);
        $this->sell(1);
        $before = JournalEntry::where('business_id', $this->shop->id)->count();
        $debited = fn () => [$this->debits('boutique_shares'), $this->debits('consigned_cogs'), $this->debits('other_expenses')];
        $was = $debited();

        $sheet = $this->issue();

        $this->assertSame($before, JournalEntry::where('business_id', $this->shop->id)->count(), 'الورقةُ لا تكتب قيدًا');
        $this->assertSame($was, $debited(), 'ولا شيءَ مدينًا في 4190 أو 5110 أو 5900 بعد الإصدار');
        $this->assertSame(120.0, $this->bal('boutique_payable'));

        $this->pay($sheet);
        $this->assertSame($was, $debited(), 'ولا عند السداد');
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->balanced();
    }

    /* ═══════════ ٤ · الإلغاءُ والإنقاصُ قبل الورقة ═══════════ */

    public function test_cancelling_before_the_sheet_reverses_the_entry_exactly_once(): void
    {
        $this->on();
        $order = $this->sell(2);
        $entryId = $this->line($order)->boutique_accrual_entry_id;

        OrderCorrection::cancel($order->fresh(), 'ألغاها الزبون', null, null);

        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('boutique_shares'));
        $this->assertNotNull(JournalEntry::find($entryId)->reversed_at);
        $this->assertSame(1, JournalEntry::where('reverses_id', $entryId)->count());

        // ونداءٌ ثانٍ لا يعكس ثانيةً
        BoutiqueSaleAccrual::releaseOrder($order->fresh(), $this->owner->id, 'مرّة ثانية');
        $this->assertSame(1, JournalEntry::where('reverses_id', $entryId)->count());
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->balanced();
    }

    public function test_reducing_the_quantity_before_the_sheet_reaccrues_the_new_share_once(): void
    {
        $this->on();
        $order = $this->sell(1, null, null, [[$this->theirs, 3], [$this->ours, 1]]);   // 150 → حصّة 120
        $this->assertSame(120.0, (float) $this->line($order)->boutique_accrued);

        OrderCorrection::setQuantity($order->fresh(), $this->line($order), 1, 'نقص', 'refunded', 'نقدي');

        $this->assertSame(40.0, (float) $this->line($order)->fresh()->boutique_accrued);
        $this->assertSame(40.0, $this->bal('boutique_payable'));
        $this->assertSame(40.0, $this->bal('boutique_shares'));

        // وحذفُ البند كلِّه يعكسه ولا يُبقي قيدًا يتيمًا
        OrderCorrection::setQuantity($order->fresh(), $this->line($order)->fresh(), 0, 'حُذف', 'refunded', 'نقدي');
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('boutique_shares'));
        $this->balanced();
    }

    /* ═══════════ ٥ · بعد الورقة ═══════════ */

    public function test_cancelling_after_the_sheet_when_the_boutique_bears_it_reduces_2160_against_4190_not_5900(): void
    {
        $this->on();
        $this->terms(BoutiqueReturns::TERMS_ALL);
        $order = $this->sell(2);
        $sheet = $this->issue();
        $this->assertSame(80.0, $this->bal('boutique_payable'));

        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون', null, [$this->line($order)->id => ['sellable' => 2]]);

        $note = BoutiqueReturn::where('business_id', $this->shop->id)->sole();
        $this->assertSame(BoutiqueReturn::REDUCED, $note->status);
        $this->assertSame(0.0, $this->bal('boutique_payable'), 'نقص الدَّين بحصّتها');
        $this->assertSame(0.0, $this->bal('boutique_shares'), 'وعاد الحسابُ الذي حُمّلها');
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertNull(JournalEntry::find($this->line($order)->boutique_accrual_entry_id)?->reversed_at, 'قيدُ البيع نفسُه لا يُعكس بعد الورقة');
        $this->balanced();
    }

    public function test_cancelling_after_the_sheet_when_the_shop_bears_it_leaves_the_accrual_and_the_debt_as_they_are(): void
    {
        $this->on();
        $this->terms(null);
        $order = $this->sell(2);
        $this->issue();

        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون', null, [$this->line($order)->id => ['sellable' => 2]]);

        $this->assertSame(BoutiqueReturn::REVIEW, BoutiqueReturn::where('business_id', $this->shop->id)->sole()->status);
        $this->assertSame(80.0, $this->bal('boutique_payable'));
        $this->assertSame(80.0, $this->bal('boutique_shares'));
        $this->balanced();
    }

    public function test_an_unrelated_correction_on_an_order_whose_item_is_on_a_sheet_moves_neither_2160_nor_4190(): void
    {
        $this->on();
        $order = $this->sell(1, null, null, [[$this->theirs, 2], [$this->ours, 3]]);
        $this->issue('2027-02-10 18:00:00');
        $before = [$this->bal('boutique_payable'), $this->bal('boutique_shares'), $this->bal('other_expenses')];
        $entry = $this->line($order)->boutique_accrual_entry_id;

        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::setQuantity($order->fresh(), $this->line($order, $this->ours), 1, 'تصحيح باقة', 'refunded', 'نقدي');   // يعيد ترحيل البيعة

        $this->assertSame($before, [$this->bal('boutique_payable'), $this->bal('boutique_shares'), $this->bal('other_expenses')]);
        $this->assertSame($entry, $this->line($order)->fresh()->boutique_accrual_entry_id);
        $this->assertNull(JournalEntry::find($entry)->reversed_at);
        $this->assertSame(1, count($this->entries(BoutiqueSaleAccrual::SOURCE)), 'ولا قيدَ ثانٍ');
        $this->balanced();
    }

    /**
     * @return array<string, array{0: bool}>
     */
    public static function roundingModes(): array
    {
        return ['تقريب الصنف (main)' => [false], 'تقريب البند' => [true]];
    }

    #[DataProvider('roundingModes')]
    public function test_partial_returns_after_the_sheet_sum_to_the_accrued_share_to_the_baisa_and_2160_ends_at_zero(bool $byLine): void
    {
        if ($byLine) {
            $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING, true, '2027-02-01');
        }
        $this->on();
        $this->terms(BoutiqueReturns::TERMS_ALL);
        $this->lama->update(['commission_rate' => 10]);
        $odd = $this->product('قطعة ١٫٠٠٥', 1.005, $this->lama->id);

        $order = $this->sell(1, null, null, [[$odd, 3], [$this->ours, 5]]);
        $accrued = (float) $this->line($order, $odd)->boutique_accrued;
        $this->assertSame(2.713, $accrued, '3.015 − 0.302 (قاعدةُ البند في القيد)');
        $sheet = $this->issue('2027-02-10 18:00:00');
        $this->assertSame(2.713, (float) $sheet->net);
        $this->assertSame(2.713, $this->bal('boutique_payable'), '2160 = صافي الورقة بالبيسة');

        // ثلاثُ إنقاصاتٍ — قطعةً قطعة، ثمّ ما بقي كلُّه بالإلغاء
        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::setQuantity($order->fresh(), $this->line($order, $odd), 2, 'قطعة ١', 'refunded', 'نقدي');
        OrderCorrection::setQuantity($order->fresh(), $this->line($order, $odd)->fresh(), 1, 'قطعة ٢', 'refunded', 'نقدي');
        // وإنقاصُ الكمّيّة إشعارٌ ينتظر استلامَ القطعة — ثمّ يُحسم بشرط الاتّفاقية
        BoutiqueReturn::where('business_id', $this->shop->id)->where('condition', BoutiqueReturn::PENDING)->orderBy('id')->get()
            ->each(fn (BoutiqueReturn $n) => BoutiqueReturns::receive($n, (int) $n->quantity, 0, 'استُلمت'));
        OrderCorrection::cancel($order->fresh(), 'ما بقي', null, [$this->line($order, $odd)->id => ['sellable' => 1]]);

        $sum = round((float) BoutiqueReturn::where('business_id', $this->shop->id)->sum('amount'), 3);
        $this->assertSame(2.713, $sum, 'مجموعُ الإشعارات = حصّةُ الورقة بالبيسة');
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('boutique_shares'));
        $this->balanced();
    }

    /* ═══════════ ٦ · تقريب الصنف يفرّق بيسةً — فيذهب إلى حساب العرض ═══════════ */

    public function test_a_grouped_rounding_drift_goes_to_the_presentation_account_and_2160_still_pays_to_zero(): void
    {
        $this->on();
        $this->lama->update(['commission_rate' => 10]);
        $odd = $this->product('قطعة ١٫٠٠٥', 1.005, $this->lama->id);

        foreach ([1, 2, 3] as $i) {
            $this->sell(1, $odd);
        }
        $this->assertSame(2.712, $this->bal('boutique_payable'), 'ثلاثة بنودٍ كلٌّ منها 0.904');

        $sheet = $this->issue();

        $this->assertSame(2.713, (float) $sheet->net, 'الورقةُ تجمع الصنفَ ثمّ تقرّب (قاعدةُ main)');
        $this->assertSame(2.713, $this->bal('boutique_payable'));
        $this->assertSame(2.713, $this->bal('boutique_shares'), 'فرقُ البيسة في حساب العرض لا في 5900');
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertSame([[['boutique_shares', 0.001, 0.0], ['boutique_payable', 0.0, 0.001]]], $this->entries(Boutiques::ACCRUAL));

        $this->pay($sheet);
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->balanced();
    }

    /* ═══════════ ٧ · طريقٌ واحد لكلّ بيع ═══════════ */

    public function test_an_invoice_that_covers_an_accrued_order_records_nothing_a_second_time(): void
    {
        $this->on();
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
        $this->on();
        $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true]);
        $order = $this->sell(2);
        $order->update(['customer_id' => $customer->id]);
        $before = [$this->bal('boutique_payable'), $this->bal('boutique_shares'), $this->bal('other_expenses'), JournalEntry::count()];

        $invoice = CustomerInvoices::fromOrder($order->fresh(), ['customer_id' => $customer->id], $this->owner->id);

        $this->assertTrue($invoice->coversOrders());
        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'فاتورةٌ تغطّي طلبًا لا بنودَ لها');
        $this->assertSame(80.0, $this->bal('boutique_payable'));
        $this->assertSame(80.0, $this->bal('boutique_shares'));
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertSame($before[0], $this->bal('boutique_payable'));
    }

    public function test_a_standalone_invoice_line_is_recognised_once_by_invoice_dues_in_the_same_presentation_as_a_sale(): void
    {
        $this->on();
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
        $this->on();
        $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true]);

        CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $customer, ['branch_id' => $this->main->id], [
            ['product_id' => $this->theirs->id, 'description' => $this->theirs->name, 'quantity' => 2, 'unit_price' => 50],
        ], $this->owner->id), $this->owner->id);

        $this->assertSame(80.0, $this->bal('boutique_payable'));
        // لجنة المحاسبة: بيعٌ واحدٌ بعرضٍ واحد — بندُ الفاتورة يُقيَّد بـ4190 كبند الطلب، بقيدِ الفاتورة لا بقيد البيع
        $this->assertSame(80.0, $this->bal('boutique_shares'));
        $this->assertSame(0.0, $this->bal('other_expenses'), 'لا 5900 والمفتاحُ مشغّل');
        $this->assertSame(1, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count());
        $this->assertSame([], $this->entries(BoutiqueSaleAccrual::SOURCE), 'مصدرُ قيد الطلبات لا يُكتب لبند فاتورة');
        $this->assertSame(1, count($this->entries(BoutiqueInvoiceDues::ACCRUAL)));
    }

    /* ═══════════ ٧ب · الإعدادُ الذي يعمل فعلًا: المفتاحان معًا وثلاثةُ مصادر في ورقةٍ واحدة ═══ */

    public function test_one_sheet_carries_a_pre_key_item_an_accrued_item_and_a_collected_invoice_line_and_posts_only_the_old_one(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-15');
        $this->on('2027-02-15');
        $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true]);

        $old = $this->sell(1);                                  // 10 فبراير: قبل التشغيل — حصّتها 40 على طريق الورقة
        Carbon::setTestNow('2027-02-16 10:00:00');
        $new = $this->sell(2);                                  // بعده: حصّتها 80 يومَ البيع
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $customer, ['branch_id' => $this->main->id], [
            ['product_id' => $this->theirs->id, 'description' => $this->theirs->name, 'quantity' => 1, 'unit_price' => 50],
        ], $this->owner->id), $this->owner->id);
        CustomerPayments::record($this->shop->id, $customer, 50, ['method' => 'نقدي'], [$invoice->id => 50], $this->owner->id);

        $this->assertNull($this->line($old)->boutique_accrued);
        $this->assertSame(80.0, (float) $this->line($new)->boutique_accrued);
        $this->assertSame(120.0, $this->bal('boutique_payable'), '80 مع البيع و40 مع الفاتورة');

        $sheet = $this->issue();

        $this->assertSame(160.0, (float) $sheet->net);
        $this->assertSame(120.0, (float) $sheet->accrued_at_sale);
        $this->assertSame([[['other_expenses', 40.0, 0.0], ['boutique_payable', 0.0, 40.0]]], $this->entries(Boutiques::ACCRUAL), 'القديمُ وحدَه');
        $this->assertSame(160.0, $this->bal('boutique_payable'));
        $this->assertSame(120.0, $this->bal('boutique_shares'), '80 الطلب + 40 الفاتورة: كلاهما بعرض الوكيل');
        $this->assertSame(40.0, $this->bal('other_expenses'), 'القديمُ وحدَه على 5900');

        $this->pay($sheet);
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->balanced();

        $whole = Profitability::summary((int) $this->shop->id, null);
        $branch = Profitability::summary((int) $this->shop->id, null, null, $this->main->id);
        $this->assertSame($whole['net_profit'], $branch['net_profit'], 'ربحُ الفرع = ربحُ المتجر');
    }

    public function test_the_dues_screen_says_what_is_recorded_and_not_yet_on_a_sheet(): void
    {
        $this->actingAs($this->owner);
        $this->assertArrayNotHasKey('boutiqueAccrued', $this->get(route('admin.finance.dues'))->assertOk()->viewData('page')['props'], 'مطفأةً: كما كانت');

        $this->on();
        $this->sell(2);
        $props = $this->get(route('admin.finance.dues'))->assertOk()->viewData('page')['props'];
        $this->assertEquals(['awaiting' => 0.0, 'ready' => 80.0], $props['boutiqueAccrued']);

        $this->issue();
        $this->assertArrayNotHasKey('boutiqueAccrued', $this->get(route('admin.finance.dues'))->assertOk()->viewData('page')['props']);
    }

    public function test_the_vat_return_still_reads_the_whole_sale_with_the_key_on(): void
    {
        $this->set('vat_enabled', '1');
        $this->set('vat_rate', '5');
        $this->set('tax_mode', 'exclusive');
        $this->on();
        $this->sell(2);   // 100 بلا ضريبة مضافة 5.000
        $vat = ReportData::vat((int) $this->shop->id, ['range' => 'year']);

        $this->assertSame(100.0, $vat['summary']['taxable'], 'الوعاءُ كاملُ البيع لا ناقصَ حصص البوتيكات');
        $this->assertSame(5.0, $vat['summary']['output']);
        $this->assertSame(80.0, $this->bal('boutique_shares'));
    }

    /* ═══════════ ٨ · العزل ═══════════ */

    public function test_one_shops_key_never_accrues_another_shops_sale_and_a_foreign_item_is_never_touched(): void
    {
        $this->on();
        $other = $this->shop('متجر آخر');
        $theirBoutique = Boutique::create(['business_id' => $other->id, 'name' => 'بوتيك آخر', 'commission_rate' => 20, 'active' => true]);
        $theirProduct = $this->product('عطر آخر', 50, $theirBoutique->id, $other);

        $order = $this->sell(2, $theirProduct, null, null, $other);

        $this->assertNull(OrderItem::where('order_id', $order->id)->first()->boutique_accrued, 'مفتاحُ المتجر الأوّل لا يشغّل الثاني');
        $this->assertSame(0.0, $this->bal('boutique_payable', $other));
        $this->assertSame([], JournalEntry::where('business_id', $other->id)->where('source', BoutiqueSaleAccrual::SOURCE)->get()->all());

        // ومتجرٌ ثانٍ مشغِّلٌ يقيّد لنفسه وحدَه — ولا يبلغ الأوّلَ شيء
        $this->on('2027-02-01', $other);
        $this->sell(1, $theirProduct, null, null, $other);
        $this->assertSame(40.0, $this->bal('boutique_payable', $other));
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueSaleAccrual::SOURCE)->count());
        $this->balanced($other);
    }

    /* ═══════════ ٨ب · الهجرة مخطّطٌ فقط ═══════════ */

    public function test_the_migration_is_schema_only_nullable_and_writes_no_row(): void
    {
        $source = (string) file_get_contents(database_path('migrations/2026_12_28_090000_a_boutique_sale_can_be_recognised_on_its_day.php'));
        $up = substr($source, (int) strpos($source, 'function up'), (int) strpos($source, 'function down') - (int) strpos($source, 'function up'));
        $this->assertDoesNotMatchRegularExpression('/->(update|insert|upsert|delete)\(|DB::(table|statement|update|insert)|accounting_policy/', $up, 'الهجرةُ تكتب صفًّا أو سياسة');

        foreach ([['order_items', 'boutique_accrued'], ['order_items', 'boutique_accrual_entry_id'], ['boutiques', 'presentation']] as [$table, $column]) {
            $col = collect(Schema::getColumns($table))->firstWhere('name', $column);
            $this->assertNotNull($col, $column);
            $this->assertTrue($col['nullable'], $column.' يجب أن يقبل الفراغ');
            $this->assertNull($col['default'], $column.' بلا قيمةٍ افتراضيّة: لا صفَّ قديمًا يتغيّر');
        }
        // وكلُّ صفٍّ يُنشأ بلا مفتاحٍ يبقى فارغَ الوسم
        $this->assertNull(OrderItem::create(['order_id' => $this->sell(1)->id, 'name' => 'x', 'price' => 1, 'quantity' => 1, 'total' => 1])->fresh()->boutique_accrued);
        $this->assertNull($this->lama->fresh()->presentation);
    }

    /* ═══════════ ٩ · الشاشة ═══════════ */

    public function test_the_classification_fields_exist_only_while_the_key_is_on_and_only_for_who_may_change_terms(): void
    {
        $this->actingAs($this->owner);
        $props = fn () => $this->get(route('admin.boutiques.index'))->assertOk()->viewData('page')['props']['boutiques'][0];
        $answers = ['contract_ref' => 'ع 9', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_q6' => 'yes', 'accrual_signoff_ref' => 'اعتماد 4'];
        $put = fn (array $extra) => $this->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => 1] + $extra);

        $this->assertArrayNotHasKey('accrual_class', $props(), 'مطفأةً: الصفحةُ بحالها');

        // وطلبٌ يحمل الإجاباتِ والمفتاحُ مطفأ لا يكتب شيئًا
        $before = $this->lama->fresh()->contract_ref;
        $put($answers)->assertSessionHasNoErrors();
        $this->assertSame($before, $this->lama->fresh()->contract_ref);

        $this->on();
        $this->assertSame('agent', $props()['accrual_class']);
        $put($answers)->assertSessionHasNoErrors();
        $this->assertSame(['principal', 'principal'], [$this->lama->fresh()->accrual_class, $props()['accrual_class']]);

        // وقيمةٌ غريبة تُردّ
        $put(['accrual_q1' => 'weird'])->assertSessionHasErrors('accrual_q1');
    }

    public function test_a_change_of_presentation_applies_to_later_sales_only(): void
    {
        $this->on();
        $first = $this->sell(1);
        $this->lama->update(['presentation' => BoutiqueSaleAccrual::PRINCIPAL]);
        $second = $this->sell(1);

        $this->assertSame(40.0, $this->bal('boutique_shares'));
        $this->assertSame(40.0, $this->bal('consigned_cogs'));
        $this->assertSame('boutique_shares', BoutiqueSaleAccrual::accountOf((int) $this->shop->id, $first->id, $this->line($first)->id)->system_key);
        $this->assertSame('consigned_cogs', BoutiqueSaleAccrual::accountOf((int) $this->shop->id, $second->id, $this->line($second)->id)->system_key);
    }

    /* ═══════════ ١٠ · الفروع: الجملةُ تساوي مجموع الفروع ═══════════ */

    #[DataProvider('presentations')]
    public function test_branch_profit_counts_the_share_once_in_both_presentations_before_and_after_the_sheet(?string $presentation): void
    {
        $this->on();
        $this->lama->update(['presentation' => $presentation]);
        $this->sell(2);
        $whole = fn () => Profitability::summary((int) $this->shop->id, null);
        $branch = fn () => Profitability::summary((int) $this->shop->id, null, null, $this->main->id);

        $this->assertSame($whole()['net_profit'], $branch()['net_profit'], 'قبل الورقة');
        $this->assertSame(20.0, $branch()['net_profit']);

        $sheet = $this->issue();
        $this->assertSame(20.0, $whole()['net_profit'], 'الورقةُ لا تغيّر الربحَ');
        $this->assertSame(20.0, $branch()['net_profit'], 'والفرعُ لا يعدّ الحصّةَ مرّتين بعد الورقة');
        $this->pay($sheet);
        $this->assertSame(20.0, $whole()['net_profit']);
        $this->assertSame(20.0, $branch()['net_profit']);
    }

    /** @return array<string, array{0: ?string}> */
    public static function presentations(): array
    {
        return ['وكيل' => [null], 'أصيل' => [BoutiqueSaleAccrual::PRINCIPAL]];
    }

    /* ═══════════ باسم من يبيع (لجنة المحاسبة، ت7) ═══════════ */

    public function test_an_item_of_a_boutique_that_sells_in_its_own_name_is_not_recorded_on_the_day_of_the_sale(): void
    {
        $this->on();
        $this->lama->update(['sold_in_name' => 'boutique']);
        $order = $this->sell(2);

        $this->assertNull($this->line($order)->boutique_accrued);
        $this->assertSame([], $this->entries(BoutiqueSaleAccrual::SOURCE));
        $this->assertSame(0.0, $this->bal('boutique_payable'));

        // ويبقى على طريق الورقة القديم: 5900 / 2160 عند صدورها
        $sheet = $this->issue();
        $this->assertSame([80.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame(80.0, $this->bal('other_expenses'));
        $this->assertSame(0.0, $this->bal('boutique_shares'));
        $this->balanced();

        // وفراغُ الحقل = المتجر
        $this->lama->update(['sold_in_name' => null]);
        $this->assertSame(80.0, (float) $this->line($this->sell(2))->boutique_accrued);
    }

    public function test_the_sold_in_name_field_exists_only_while_a_sale_policy_is_on_and_only_for_who_may_change_terms(): void
    {
        $this->actingAs($this->owner);
        $props = fn () => $this->get(route('admin.boutiques.index'))->assertOk()->viewData('page')['props']['boutiques'][0];
        $send = fn (string $v) => $this->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => 1, 'sold_in_name' => $v]);

        $this->assertArrayNotHasKey('sold_in_name', $props(), 'مطفأةً: الصفحةُ بحالها');
        $send('boutique')->assertSessionHasNoErrors();
        $this->assertNull($this->lama->fresh()->sold_in_name, 'والمفتاحُ مطفأ لا يكتب شيئًا');

        // مستحقّ الفواتير وحدَه يفتح الحقل
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
        $this->assertSame('shop', $props()['sold_in_name']);
        $send('boutique')->assertSessionHasNoErrors();
        $this->assertSame('boutique', $this->lama->fresh()->sold_in_name);
        $this->assertSame('boutique', $props()['sold_in_name']);
        $send('weird')->assertSessionHasErrors('sold_in_name');
        $send('shop')->assertSessionHasNoErrors();
        $this->assertNull($this->lama->fresh()->sold_in_name, 'المتجرُ هو الفراغ');
    }
}
