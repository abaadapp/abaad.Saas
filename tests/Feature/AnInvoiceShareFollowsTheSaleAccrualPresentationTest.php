<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * لجنة المحاسبة (و2): حصّةُ بند فاتورة العميل تُقيَّد في **عرض الوكيل/الأصيل نفسِه** الذي تُقيَّد به بنودُ الطلبات
 * (4190 / 5110) لا في 5900 — بمفتاح `boutique_invoice_dues` وحده، أيًّا كان `boutique_sale_accrual`، ولبوتيكٍ يبيع باسم المتجر وحده.
 *
 * ولا يبقى 5900 للفواتير: ما يبيعه البوتيكُ باسمه يبقى على الورقة (5900 عند صدورها)، وسطرٌ قُيّد في 5900 قبل التغيير
 * (لم يُقيَّد شيءٌ منه في الإنتاج) يُعكس إلى حسابه المسجَّل. والبندُ يُقيَّد مرّةً، والورقةُ تُسوّي ما قُيّد.
 */
class AnInvoiceShareFollowsTheSaleAccrualPresentationTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Boutique $agent;

    private Boutique $principal;

    private Boutique $own;

    private Product $silver;

    private Product $scent;

    private Product $dress;

    private Product $mine;

    private Customer $company;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر الحساب', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'acc@test.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        // وكيلٌ (الافتراضي) 20٪، وأصيلٌ 10٪، وبوتيكٌ يبيع باسمه 15٪
        $this->agent = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->principal = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ريم', 'commission_rate' => 10, 'active' => true, 'presentation' => 'principal']);
        $this->own = Boutique::create(['business_id' => $this->shop->id, 'name' => 'نور', 'commission_rate' => 15, 'active' => true, 'sold_in_name' => 'boutique']);
        $this->silver = $this->product('فضّة', 6, $this->agent);
        $this->scent = $this->product('عطر', 10, $this->principal);
        $this->dress = $this->product('فستان', 20, $this->own);
        $this->mine = $this->product('باقة', 20);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->actingAs($this->owner);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function accrualOn(bool $on = true): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, $on);
        // `policyOn` يمسح صفّ المفتاح المعنيّ وحده: يبقى مستحقّ الفواتير مشغّلًا
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
    }

    /** @param  list<array{0: Product, 1: float}>  $rows */
    private function invoice(array $rows): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->main->id], array_map(
            fn ($l) => ['product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => (float) $l[0]->price],
            $rows,
        ), $this->owner->id), $this->owner->id);
    }

    private function mixed(): CustomerInvoice
    {
        return $this->invoice([[$this->silver, 2], [$this->scent, 1], [$this->dress, 1], [$this->mine, 1]]);
    }

    private function pay(CustomerInvoice $i, float $amount): CustomerPayment
    {
        return CustomerPayments::record($this->shop->id, $this->company, $amount, ['method' => 'نقدي'], [$i->id => $amount], $this->owner->id);
    }

    /** @return array<string, array{0: float, 1: float}> رمزُ الحساب ⇒ [مدين، دائن] */
    private function trial(): array
    {
        $out = [];
        foreach (Ledger::trialBalance($this->shop->id)['accounts'] as $a) {
            $out[$a['code']] = [$a['debit'], $a['credit']];
        }

        return $out;
    }

    /** صافي الحساب مدينًا ناقصَ دائن */
    private function net(string $code): float
    {
        $t = $this->trial()[$code] ?? [0.0, 0.0];

        return round($t[0] - $t[1], 3) + 0.0;
    }

    private function line(Boutique $b): BoutiqueInvoiceLine
    {
        return BoutiqueInvoiceLine::where('boutique_id', $b->id)->orderBy('id')->firstOrFail();
    }

    /** مدينُ قيد اعتراف البند: رمزُ حسابه */
    private function debitCode(BoutiqueInvoiceLine $line): ?string
    {
        $entry = JournalEntry::where('sourceable_type', BoutiqueInvoiceLine::class)->where('sourceable_id', $line->id)
            ->where('source', BoutiqueInvoiceDues::ACCRUAL)->orderBy('id')->first();

        return $entry?->lines()->where('debit', '>', 0)->with('account')->first()?->account->code;
    }

    private function balanced(string $why): void
    {
        $t = Ledger::trialBalance($this->shop->id);
        $this->assertSame(number_format($t['total_debit'], 3), number_format($t['total_credit'], 3), "$why: ميزانُ المراجعة");
    }

    /* ═══════════ مستحقّ الفواتير وحده: عرضُ البوتيك لا 5900 ═══════════ */

    public function test_with_the_accrual_switch_off_the_invoice_share_is_still_in_the_presentation_never_5900(): void
    {
        $this->mixed();

        $this->assertSame(['4190', '5110'], [$this->debitCode($this->line($this->agent)), $this->debitCode($this->line($this->principal))]);
        $this->assertSame(9.6, $this->net('4190'));
        $this->assertSame(9.0, $this->net('5110'));
        $this->assertSame(0.0, $this->net('5900'));
        $this->assertSame(-18.6, $this->net('2160'));
        $this->balanced('مستحقّ الفواتير وحده');
        // والبوتيك الذي يبيع باسمه لا يُقيَّد عند الفاتورة أبدًا (البوابة): يبقى على الورقة
        $this->assertNull($this->line($this->own)->accrued_on);
    }

    /* ═══════════ المفتاحُ مشغّل ═══════════ */

    public function test_with_the_accrual_switch_on_the_share_is_recognised_in_the_boutiques_presentation(): void
    {
        $this->accrualOn();
        $this->mixed();

        $agent = $this->line($this->agent);
        $principal = $this->line($this->principal);
        $this->assertSame(['4190', '5110'], [$this->debitCode($agent), $this->debitCode($principal)]);
        $this->assertSame([9.6, 9.0], [(float) $agent->net, (float) $principal->net]);

        $this->assertSame(9.6, $this->net('4190'));
        $this->assertSame(9.0, $this->net('5110'));
        $this->assertSame(0.0, $this->net('5900'));
        // 2160 يحمل الاثنين، والإيرادُ كما هو: لا يُمسّ 4100
        $this->assertSame(-18.6, $this->net('2160'));
        $this->assertSame(0.0, $this->trial()['4100'][0]);
        $this->balanced('اعتراف');

        // وقيدُ الاعتراف يمسّ 2160 وحسابَ العرض وحدَهما
        $codes = JournalEntry::where('source', BoutiqueInvoiceDues::ACCRUAL)->get()
            ->flatMap(fn ($e) => $e->lines()->with('account')->get()->pluck('account.code'))->unique()->sort()->values()->all();
        $this->assertSame(['2160', '4190', '5110'], $codes);
    }

    public function test_the_vat_and_the_revenue_are_untouched_by_the_presentation(): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);

        $this->mixed();
        $off = $this->trial();

        $this->accrualOn();
        $this->mixed();
        $both = $this->trial();

        // الفاتورتان متماثلتان: 4100 و2300 ضعفٌ، ولا فرقَ بين مفتاح يوم البيع مطفأً ومشغّلًا
        $this->assertSame(round($off['4100'][1] * 2, 3), $both['4100'][1]);
        $this->assertSame(round($off['2300'][1] * 2, 3), $both['2300'][1]);
        $this->assertGreaterThan(0, $off['2300'][1]);
        $this->assertSame('4190', $this->debitCode(BoutiqueInvoiceLine::where('boutique_id', $this->agent->id)->orderBy('id')->first()));
        $this->assertSame('4190', $this->debitCode(BoutiqueInvoiceLine::where('boutique_id', $this->agent->id)->orderByDesc('id')->first()));
        $this->assertSame(0.0, $both['5900'][0] ?? 0.0);
        $this->balanced('ضريبة');
    }

    /* ═══════════ باسم من يبيع ═══════════ */

    public function test_a_boutique_that_sells_in_its_own_name_is_never_accrued_at_the_invoice(): void
    {
        $this->accrualOn();
        $invoice = $this->invoice([[$this->dress, 1]]);

        $this->assertNull($this->line($this->own)->accrued_on);
        $this->assertSame(0, JournalEntry::where('source', BoutiqueInvoiceDues::ACCRUAL)->count());
        $this->assertSame(0.0, $this->net('2160'));

        // ويبقى مستحقًّا على الورقة بطريقها القديم: 5900 مدين و2160 دائن عند صدورها
        $this->pay($invoice, 20);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->own, '2027-02');
        $this->assertSame([17.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame(17.0, $this->net('5900'));
        $this->assertSame(-17.0, $this->net('2160'));
        $this->assertSame(0.0, $this->net('4190'));
        $this->balanced('باسمه');
    }

    public function test_an_empty_sold_in_name_is_the_shop(): void
    {
        $this->accrualOn();
        $this->own->update(['sold_in_name' => null]);
        $this->invoice([[$this->dress, 1]]);
        $this->assertSame('4190', $this->debitCode($this->line($this->own)));
    }

    /* ═══════════ العكس على حسابه ═══════════ */

    public function test_a_partial_credit_note_reverses_to_the_account_the_line_was_accrued_to(): void
    {
        $this->accrualOn();
        $invoice = $this->mixed();
        $itemId = (int) $invoice->items()->where('product_id', $this->silver->id)->value('id');

        CustomerInvoices::creditNote($invoice->fresh(), 6.0, 0.0, 'مرتجع', $this->owner->id,
            items: BoutiqueInvoiceDues::noteItems($invoice, [$itemId => ['quantity' => 1]]), basis: CustomerCreditNote::RETURN);

        // 9.600 نصفُها 4.800 رُدّ إلى 4190 لا إلى 5900
        $this->assertSame(4.8, $this->net('4190'));
        $this->assertSame(0.0, $this->net('5900'));
        $this->assertSame(9.0, $this->net('5110'));
        $this->assertSame(-13.8, $this->net('2160'));
        $this->balanced('إشعار جزئيّ');
    }

    public function test_a_line_accrued_while_the_switch_was_on_is_reversed_to_its_account_after_the_switch_goes_off(): void
    {
        $invoice = $this->invoice([[$this->silver, 2]]);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, false);
        $this->assertSame(9.6, $this->net('4190'));

        Carbon::setTestNow('2027-02-12 10:00:00');
        CustomerInvoices::cancel($invoice, 'خطأ', $this->owner->id);

        $this->assertSame(0.0, $this->net('4190'));
        $this->assertSame(0.0, $this->net('5900'));
        $this->assertSame(0.0, $this->net('2160'));
        $this->balanced('إلغاء');
    }

    /** سطرٌ قُيّد في 5900 قبل التغيير (لم يُقيَّد شيءٌ منه في الإنتاج: المفتاحُ غيرُ متاح) يُعكس إلى حسابه المسجَّل لا إلى عرض البوتيك الآن */
    private function legacyTo5900(BoutiqueInvoiceLine $line): void
    {
        $entry = JournalEntry::where('sourceable_type', BoutiqueInvoiceLine::class)->where('sourceable_id', $line->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->sole();
        $legacy = Account::where('business_id', $this->shop->id)->where('code', '5900')->firstOrFail();
        $entry->lines()->where('debit', '>', 0)->update(['account_id' => $legacy->id]);
    }

    public function test_a_legacy_5900_line_is_reversed_to_5900_and_a_new_one_to_the_presentation_account(): void
    {
        $old = $this->invoice([[$this->silver, 1]]);
        $this->legacyTo5900($this->line($this->agent));
        $this->assertSame('5900', $this->debitCode($this->line($this->agent)));
        $this->assertSame(4.8, $this->net('5900'));

        Carbon::setTestNow('2027-02-12 10:00:00');
        CustomerInvoices::cancel($old, 'خطأ', $this->owner->id);

        // العكسُ على المسجَّل (5900) لا على 4190 الذي يُقيَّد فيه اليوم
        $this->assertSame(0.0, $this->net('5900'));
        $this->assertSame(0.0, $this->net('4190'));
        $this->assertSame(0.0, $this->net('2160'));
        $this->balanced('عكس قديم');
    }

    /* ═══════════ الورقةُ تُسوّي ما قُيّد ═══════════ */

    public function test_a_sheet_settles_what_was_accrued_once_and_a_legacy_line_beside_it(): void
    {
        $old = $this->invoice([[$this->silver, 1]]);
        $this->legacyTo5900($this->line($this->agent));
        $new = $this->invoice([[$this->silver, 2]]);
        $this->assertSame(['5900', '4190'], BoutiqueInvoiceLine::where('boutique_id', $this->agent->id)->orderBy('id')->get()->map(fn ($l) => $this->debitCode($l))->all());

        $this->pay($old, 6);
        $this->pay($new, 12);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->agent, '2027-02');

        // 4.8 + 9.6، وكلُّه قُيّد قبل الورقة
        $this->assertSame([14.4, 14.4], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame(0, JournalEntry::where('source', Boutiques::ACCRUAL)->count());
        $this->assertSame(4.8, $this->net('5900'));
        $this->assertSame(9.6, $this->net('4190'));
        $this->assertSame(-14.4, $this->net('2160'));

        $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->net('2160'));
        $this->assertSame(4.8, $this->net('5900'));
        $this->balanced('ورقة');
    }

    public function test_one_invoice_line_is_accrued_once_and_carried_by_one_sheet(): void
    {
        $this->accrualOn();
        $invoice = $this->invoice([[$this->silver, 1]]);
        $this->pay($invoice, 6);
        $line = $this->line($this->agent);
        $this->assertSame('4190', $this->debitCode($line));

        $sheet = Boutiques::settle($this->shop->fresh(), $this->agent, '2027-02');
        $this->assertSame([4.8, 4.8], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame(1, JournalEntry::where('source', BoutiqueInvoiceDues::ACCRUAL)->count());
        $this->assertSame(1, BoutiqueInvoiceLine::whereNotNull('accrued_on')->count());
        $this->assertSame((int) BoutiqueSettlement::first()->id, (int) $line->fresh()->boutique_settlement_id);
        $this->assertSame(-4.8, $this->net('2160'));
        $this->balanced('ورقة واحدة');
    }

    /* ═══════════ التقريب والنسب ═══════════ */

    public function test_the_entry_is_the_line_net_to_the_baisa_with_the_line_rounding_on_and_off(): void
    {
        $odd = $this->product('قطعة', 1.005, $this->agent);
        foreach ([false, true] as $rounding) {
            $this->accrualOn();
            $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING, $rounding);
            $this->accrualOn();
            $invoice = $this->invoice([[$odd, 7]]);
            $line = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole();
            $entry = JournalEntry::where('sourceable_id', $line->id)->where('sourceable_type', BoutiqueInvoiceLine::class)->sole();
            $this->assertSame(number_format((float) $line->net, 3), number_format((float) $entry->lines()->sum('debit'), 3));
            $this->assertSame('4190', $this->debitCode($line));
        }
        $this->balanced('تقريب');
    }

    public function test_a_zero_commission_boutique_accrues_the_whole_price(): void
    {
        $this->accrualOn();
        $this->agent->update(['commission_rate' => 0]);
        $this->invoice([[$this->silver, 1]]);
        $this->assertSame(6.0, (float) $this->line($this->agent)->net);
        $this->assertSame('4190', $this->debitCode($this->line($this->agent)));
        $this->assertSame(6.0, $this->net('4190'));
    }

    public function test_the_branch_reads_the_share_once_in_its_presentation_not_also_as_an_expense(): void
    {
        $this->accrualOn();
        $invoice = $this->invoice([[$this->silver, 2], [$this->scent, 1]]);
        $from = Carbon::parse('2027-02-01');
        $to = Carbon::parse('2027-03-01');

        $check = function (string $why) use ($from, $to): void {
            $whole = Profitability::summary($this->shop->id, $from, $to);
            $main = Profitability::summary($this->shop->id, $from, $to, $this->main->id);
            foreach (['net_revenue', 'cogs', 'expenses', 'net_profit'] as $k) {
                $this->assertSame(number_format($whole[$k], 3), number_format($main[$k], 3), "$why: $k");
            }
        };

        $check('عند الفاتورة');
        // 4190 يُنقص صافي الإيراد و5110 يزيد التكلفة، والمصروفُ التشغيليّ لا يحمل شيئًا
        $this->assertSame(0.0, Profitability::summary($this->shop->id, $from, $to, $this->main->id)['expenses']);

        $this->pay($invoice, 22);
        foreach ([$this->agent, $this->principal] as $b) {
            $sheet = Boutiques::settle($this->shop->fresh(), $b, '2027-02');
            $check('ورقة '.$b->name);
            $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
            $check('سداد '.$b->name);
        }
        $this->assertSame(0.0, Profitability::summary($this->shop->id, $from, $to, $this->main->id)['expenses']);
    }

    /* ═══════════ التبعيّة: شرطٌ يُسأل في الخادم ═══════════ */

    public function test_the_pieces_wait_for_the_invoice_dues_on_the_server_and_the_sale_accrual_and_the_dues_are_independent(): void
    {
        $this->assertSame(['boutique_invoice_dues'], AccountingPolicies::REGISTRY['boutique_invoice_pieces']['depends_on']);
        // يوم البيع لا يعتمد على مستحقّ الفواتير ولا العكس: وسومُهما منفصلة، وأيٌّ منهما وحده يعمل (`ABoutiqueShareIsRecognisedOnOneAccountWhicheverPolicyIsOnTest`)
        $this->assertArrayNotHasKey('depends_on', AccountingPolicies::REGISTRY['boutique_sale_accrual']);
        $this->assertArrayNotHasKey('depends_on', AccountingPolicies::REGISTRY['boutique_invoice_dues']);

        $bid = (int) $this->shop->id;
        // سجلٌّ حقيقيّ متاحٌ كلُّه، وصفُّ المتجر فارغٌ: لا تبديلَ إلا بالباب
        DB::table('settings')->where('business_id', $bid)->where('key', 'like', 'accounting_policy.%')->delete();
        AccountingPolicies::fake(array_map(fn (array $e) => ['available' => true] + $e, AccountingPolicies::REGISTRY));
        $set = fn (string $key, bool $on) => AccountingPolicies::set($bid, $key, $on, $this->owner, true);

        // وقيدُ يوم البيع يُشغَّل وحدَه بلا مستحقّ الفواتير، ويُطفأ وحدَه
        $set('boutique_sale_accrual', true);
        $this->assertTrue(AccountingPolicies::on($bid, 'boutique_sale_accrual'));
        $this->assertFalse(AccountingPolicies::on($bid, 'boutique_invoice_dues'));
        $set('boutique_sale_accrual', false);

        foreach (['boutique_invoice_pieces'] as $key) {
            try {
                $set($key, true);
                $this->fail($key.' شُغّلت بلا أساسها');
            } catch (ValidationException $e) {
                $this->assertStringContainsString('مستحق البوتيكات من فواتير العملاء', $e->errors()['enabled'][0]);
            }
            $this->assertFalse(AccountingPolicies::on($bid, $key));
        }

        // والشاشةُ تقول ما تنتظره ولماذا لا يُتاح
        $panel = collect(AccountingPolicies::panel($bid, $this->owner))->keyBy('key');
        foreach (['boutique_invoice_pieces'] as $key) {
            $this->assertSame([['key' => 'boutique_invoice_dues', 'label' => 'مستحق البوتيكات من فواتير العملاء', 'on' => false]], $panel[$key]['depends_on']);
            $this->assertStringContainsString('لا تُشغَّل', (string) $panel[$key]['blocked']);
        }

        $this->assertSame([], $panel['boutique_sale_accrual']['depends_on']);
        $this->assertNull($panel['boutique_sale_accrual']['blocked']);

        $set('boutique_invoice_dues', true);
        $set('boutique_invoice_pieces', true);
        $set('boutique_sale_accrual', true);
        $this->assertTrue(AccountingPolicies::on($bid, 'boutique_invoice_pieces'));

        // والأساسُ لا يُطفأ وتحته مشغَّل، ولا يُطفئ الباب شيئًا من تلقاء نفسه
        try {
            $set('boutique_invoice_dues', false);
            $this->fail('أُطفئ الأساسُ وتحته مشغَّل');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('لا تُطفأ', $e->errors()['enabled'][0]);
        }
        $set('boutique_invoice_pieces', false);
        $set('boutique_sale_accrual', false);
        $set('boutique_invoice_dues', false);
        $this->assertFalse(AccountingPolicies::on($bid, 'boutique_invoice_dues'));
    }
}
