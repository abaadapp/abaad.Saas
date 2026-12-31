<?php

namespace Tests\Feature;

use App\Console\Commands\BoutiqueBackfillInvoiceDues;
use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BooksPeriod;
use App\Support\Boutiques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\ClassifiesLegacyBoutiques;
use Tests\TestCase;

/**
 * فواتيرُ عملاءٍ يدويّةٌ صدرت والسياسةُ غيرُ متاحة: لم يُكتب لبوتيكها مستحقّ — فصافي الربح زائدٌ و2160 ناقص.
 *
 * والمثالُ يحاكي ما وُجد (بلا معرّفات الإنتاج): بوتيكٌ 10٪ له 17 بندًا إجماليُّها 125.000 (عمولة 12.500، نصيب 112.500)،
 * وبوتيكٌ 20٪ له بندٌ 12.000 (2.400 / 9.600) — المجموعُ 122.100 في 15 فاتورة. والتصحيحُ عرضٌ لا يكتب، ثمّ تطبيقٌ
 * برمز الخطّة يكتب الصفوفَ والقيودَ بالضبط، ولا يكتب شيئًا ثانيةً.
 */
class ABoutiqueShareMissingOnOldManualInvoicesIsBackfilledOnlyByAConfirmedPlanTest extends TestCase
{
    use ClassifiesLegacyBoutiques, RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Customer $company;

    private Boutique $lama;

    private Boutique $reem;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-01-05 10:00:00');

        [$this->shop, $this->owner, $this->main, $this->company] = $this->aShop('متجر التصحيح', 'one@abaad.om');
        $this->actingAs($this->owner);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 10, 'active' => true]);
        $this->reem = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ريم', 'commission_rate' => 20, 'active' => true]);
        $this->cardsOlderThanTheInvoices();
    }

    /** بطاقاتُ البوتيكات تسبق كلَّ فاتورةٍ هنا — وإلّا وقف الأمرُ لتعديلٍ بعد البيع (حارسٌ له اختبارُه) */
    private function cardsOlderThanTheInvoices(): void
    {
        DB::table('boutiques')->update(['updated_at' => '2026-11-01 09:00:00']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Branch, 3: Customer} */
    private function aShop(string $name, string $email): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

        return [$shop, $owner, $branch, $customer];
    }

    private function product(Business $shop, Branch $branch, string $name, float $price, ?int $boutique): Product
    {
        $product = Product::create([
            'business_id' => $shop->id, 'name' => $name, 'price' => $price, 'cost' => 0,
            'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    /** فاتورةٌ يدويّة تصدر في يومها، وتُحصَّل كاملةً إن طُلب — والسياسةُ مطفأةٌ كما كانت */
    private function invoice(string $day, array $lines, bool $pay = true, ?Business $shop = null, ?Customer $customer = null, ?User $user = null): CustomerInvoice
    {
        Carbon::setTestNow($day.' 11:00:00');
        $shop ??= $this->shop;
        $user ??= $this->owner;
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($shop->id, $customer ?? $this->company, ['branch_id' => $this->main->id], array_map(
            fn (array $l) => ['product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1] ?? 1, 'unit_price' => (float) $l[0]->price], $lines,
        ), $user->id), $user->id);
        if ($pay) {
            CustomerPayments::record($shop->id, $customer ?? $this->company, (float) $invoice->fresh()->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->fresh()->total], $user->id);
        }

        return $invoice->fresh();
    }

    /** 15 فاتورة: 14 للمى (17 بندًا، 125.000) في ديسمبر ويناير، وواحدةٌ لريم (12.000) */
    private function theFifteen(): void
    {
        $seven = $this->product($this->shop, $this->main, 'باقة لمى', 7.0, $this->lama->id);
        $thirteen = $this->product($this->shop, $this->main, 'صندوق لمى', 13.0, $this->lama->id);
        $twelve = $this->product($this->shop, $this->main, 'شمعة ريم', 12.0, $this->reem->id);
        $own = $this->product($this->shop, $this->main, 'ورد المتجر', 5.0, null);

        for ($i = 1; $i <= 13; $i++) {
            $this->invoice(sprintf('2026-12-%02d', $i + 1), [[$seven]]);
        }
        // وبندٌ للمتجر في فاتورةٍ مختلطة: لا يُستحقّ عنه شيء
        $this->invoice('2027-01-03', [[$seven], [$seven], [$seven], [$thirteen], [$own]]);
        $this->invoice('2027-01-04', [[$twelve]]);
        Carbon::setTestNow('2027-01-05 10:00:00');
    }

    private function code(string $code): float
    {
        $id = Account::where('business_id', $this->shop->id)->where('code', $code)->value('id');

        return round((float) JournalLine::where('account_id', $id)->sum('debit') - (float) JournalLine::where('account_id', $id)->sum('credit'), 3) + 0.0;
    }

    private function profit(string $month): float
    {
        $start = Carbon::parse($month.'-01');

        return Profitability::summary($this->shop->id, $start, (clone $start)->addMonth())['net_profit'];
    }

    /** @return array{0: int, 1: string} */
    private function cmd(array $options, ?int $business = null): array
    {
        $code = Artisan::call('boutique:backfill-invoice-dues', ['business' => $business ?? $this->shop->id] + $options);

        return [$code, Artisan::output()];
    }

    private function token(string $out): string
    {
        $this->assertMatchesRegularExpression('/رمزُ الخطّة: ([0-9a-f]{16})/u', $out);
        preg_match('/رمزُ الخطّة: ([0-9a-f]{16})/u', $out, $m);

        return $m[1];
    }

    private function written(): array
    {
        return [BoutiqueInvoiceLine::count(), JournalEntry::count(), DB::table('journal_lines')->count(), DB::table('accounts')->count(), DB::table('settings')->count()];
    }

    public function test_the_dry_run_shows_the_exact_plan_and_writes_nothing(): void
    {
        $this->theFifteen();
        $this->assertSame(0, BoutiqueInvoiceLine::count(), 'السياسةُ مطفأة: لم يُكتب مستحقٌّ عند الإصدار');
        $before = $this->written();

        [$code, $out] = $this->cmd(['--date' => 'original']);

        $this->assertSame(0, $code);
        $this->assertSame($before, $this->written(), 'العرضُ لا يكتب حرفًا');
        $this->assertStringContainsString('لمى: 17 بند · إجماليّ 125.000 · عمولة 12.500 · للبوتيك 112.500', $out);
        $this->assertStringContainsString('ريم: 1 بند · إجماليّ 12.000 · عمولة 2.400 · للبوتيك 9.600', $out);
        $this->assertStringContainsString('المجموع: 18 بند في 15 فاتورة — 122.100', $out);
        $this->assertStringContainsString('قيد: مدين 4190 9.600 / دائن 2160 9.600', $out);
        $this->assertStringContainsString('رصيد 2160 مستحقّات البوتيكات: قبل 0.000 · بعد 122.100 (+122.100)', $out);
        $this->assertStringContainsString('عرضٌ فقط: لم يُكتب شيء.', $out);
        $this->token($out);
    }

    public function test_the_date_is_an_explicit_accounting_choice(): void
    {
        $this->theFifteen();

        [$code, $out] = $this->cmd([]);

        $this->assertSame(1, $code);
        $this->assertStringContainsString('--date إلزاميّ', $out);
    }

    public function test_apply_with_the_token_writes_exactly_the_plan_once_and_the_sheet_does_not_charge_it_again(): void
    {
        $this->theFifteen();
        [$other, $otherOwner, , $otherCustomer] = $this->aShop('متجر آخر', 'two@abaad.om');
        $otherBoutique = Boutique::create(['business_id' => $other->id, 'name' => 'غيرها', 'commission_rate' => 10, 'active' => true]);
        $this->invoice('2027-01-02', [[$this->product($other, $this->main, 'صنفها', 9.0, $otherBoutique->id)]], true, $other, $otherCustomer, $otherOwner);
        Carbon::setTestNow('2027-01-05 10:00:00');
        $otherBefore = [JournalEntry::where('business_id', $other->id)->count(), BoutiqueInvoiceLine::where('business_id', $other->id)->count()];

        $payable = Ledger::balance($this->shop->id, 'boutique_payable');
        $profit = ['2026-12' => $this->profit('2026-12'), '2027-01' => $this->profit('2027-01')];
        $token = $this->token($this->cmd(['--date' => 'original'])[1]);

        // بلا رمز، وبرمزٍ خاطئ، وبلا سبب: لا شيء
        $this->assertSame(1, $this->cmd(['--date' => 'original', '--apply' => true, '--reason' => 'س'])[0]);
        $this->assertSame(1, $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => 'deadbeefdeadbeef', '--reason' => 'س'])[0]);
        $this->assertSame(1, $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $token])[0]);
        $this->assertSame(0, BoutiqueInvoiceLine::count());

        [$code, $out] = $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $token, '--reason' => 'اعتماد المحاسب م-1']);
        $this->assertSame(0, $code, $out);

        // 18 صفًّا و18 قيدًا، كلٌّ متوازن، مرجعُه بندُه ويومُه يومُ فاتورته
        $lines = BoutiqueInvoiceLine::where('business_id', $this->shop->id)->orderBy('id')->get();
        $this->assertCount(18, $lines);
        $this->assertSame(122.1, round((float) $lines->sum('net'), 3));
        $this->assertSame(14.9, round((float) $lines->sum('commission'), 3));
        $entries = BoutiqueBackfillInvoiceDues::entries($this->shop->id)->get();
        $this->assertCount(18, $entries);
        foreach ($entries as $entry) {
            $this->assertSame(BoutiqueInvoiceLine::class, $entry->sourceable_type);
            $line = $lines->firstWhere('id', $entry->sourceable_id);
            $this->assertSame(Carbon::parse($line->invoice->issued_at)->toDateString(), Carbon::parse($entry->entry_date)->toDateString());
            $this->assertSame(round((float) $entry->lines()->sum('debit'), 3), round((float) $entry->lines()->sum('credit'), 3));
            $this->assertNotNull($line->accrued_on);
            $this->assertNotNull($line->collected_at, 'اكتمل تحصيلُها: تحملها الورقةُ القادمة');
        }

        $this->assertSame(round($payable + 122.1, 3), Ledger::balance($this->shop->id, 'boutique_payable'));
        $this->assertSame(122.1, $this->code('4190'));
        $this->assertSame(round($profit['2026-12'] - 91.0 * 0.9, 3), $this->profit('2026-12'));
        $this->assertSame(round($profit['2027-01'] - (34.0 * 0.9 + 9.6), 3), $this->profit('2027-01'));
        $this->assertSame(round($profit['2026-12'] + $profit['2027-01'] - 122.1, 3), round($this->profit('2026-12') + $this->profit('2027-01'), 3));

        // والثانيةُ لا تكتب شيئًا — ولا رمزُ الأولى يصلح لها
        $after = $this->written();
        $this->assertSame(1, $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $token, '--reason' => 'ثانية'])[0]);
        $again = $this->cmd(['--date' => 'original']);
        $this->assertStringContainsString('المجموع: 0 بند في 0 فاتورة — 0.000', $again[1]);
        $this->assertSame(0, $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $this->token($again[1]), '--reason' => 'ثانية'])[0]);
        $this->assertSame($after, $this->written());

        // والمتجرُ الآخر لم يُمسّ
        $this->assertSame($otherBefore, [JournalEntry::where('business_id', $other->id)->count(), BoutiqueInvoiceLine::where('business_id', $other->id)->count()]);

        // وورقةُ الشهر الجاري تحملها ولا تقيّدها ثانيةً: 2160 لا يزيد بإصدارها
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-01');
        $this->assertSame(112.5, round((float) $sheet->accrued_at_sale, 3));
        $this->assertSame(17, BoutiqueInvoiceLine::where('boutique_settlement_id', $sheet->id)->count());
        $this->assertSame(round($payable + 122.1, 3), Ledger::balance($this->shop->id, 'boutique_payable'));
    }

    public function test_today_puts_the_whole_correction_in_the_current_month(): void
    {
        $this->theFifteen();
        $dec = $this->profit('2026-12');
        $jan = $this->profit('2027-01');
        $token = $this->token($this->cmd(['--date' => 'today'])[1]);

        $this->assertSame(0, $this->cmd(['--date' => 'today', '--apply' => true, '--confirm' => $token, '--reason' => 'م-2'])[0]);

        $this->assertSame($dec, $this->profit('2026-12'), 'ديسمبر كما كان');
        $this->assertSame(round($jan - 122.1, 3), $this->profit('2027-01'));
        $this->assertSame(['2027-01-05'], BoutiqueBackfillInvoiceDues::entries($this->shop->id)->pluck('entry_date')->map(fn ($d) => Carbon::parse($d)->toDateString())->unique()->values()->all());
    }

    public function test_cancelled_credited_and_unpaid_invoices_are_skipped_and_said(): void
    {
        $p = $this->product($this->shop, $this->main, 'باقة لمى', 7.0, $this->lama->id);
        $paid = $this->invoice('2027-01-02', [[$p]]);
        $cancelled = $this->invoice('2027-01-02', [[$p]], false);
        CustomerInvoices::cancel($cancelled, 'خطأ', $this->owner->id);
        $credited = $this->invoice('2027-01-03', [[$p], [$p]]);
        CustomerInvoices::creditNote($credited->fresh(), 2.0, 0.0, 'خصم', $this->owner->id, basis: CustomerCreditNote::DISCOUNT);
        $unpaid = $this->invoice('2027-01-04', [[$p]], false);
        Carbon::setTestNow('2027-01-05 10:00:00');

        [, $out] = $this->cmd(['--date' => 'original']);

        $this->assertStringContainsString("{$cancelled->number} — ملغاة", $out);
        $this->assertStringContainsString("{$credited->number} — عليها إشعارُ دائن", $out);
        $this->assertStringContainsString("{$unpaid->number} — لم يكتمل تحصيلُها", $out);
        $this->assertStringContainsString('المجموع: 1 بند في 1 فاتورة — 6.300', $out);

        $this->assertSame(0, $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $this->token($out), '--reason' => 'م-3'])[0]);
        $this->assertSame([$paid->id], BoutiqueInvoiceLine::pluck('customer_invoice_id')->unique()->values()->all());
    }

    public function test_a_closed_period_refuses_the_original_date_and_writes_nothing(): void
    {
        $this->theFifteen();
        Setting::create(['business_id' => $this->shop->id, 'key' => BooksPeriod::SETTING, 'value' => '2026-12-31']);
        $before = $this->written();

        [, $out] = $this->cmd(['--date' => 'original']);
        $this->assertStringContainsString('فترةٍ مقفلة حتى 2026-12-31', $out);

        [$code, $out] = $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $this->token($out), '--reason' => 'م-4']);
        $this->assertSame(1, $code);
        $this->assertStringContainsString('لم يُكتب شيء', $out);
        $this->assertSame($before, $this->written());
    }

    public function test_a_boutique_without_a_presentation_account_refuses_rather_than_guessing_one(): void
    {
        $own = Boutique::create(['business_id' => $this->shop->id, 'name' => 'نور', 'commission_rate' => 15, 'active' => true, 'sold_in_name' => 'boutique']);
        $this->cardsOlderThanTheInvoices();
        $this->invoice('2027-01-02', [[$this->product($this->shop, $this->main, 'صنف نور', 10.0, $own->id)]]);
        Carbon::setTestNow('2027-01-05 10:00:00');
        $before = $this->written();

        [, $out] = $this->cmd(['--date' => 'original']);
        $this->assertStringContainsString('بوتيك «نور»: غيرُ مصنَّف', $out);

        $this->assertSame(1, $this->cmd(['--date' => 'original', '--apply' => true, '--confirm' => $this->token($out), '--reason' => 'م-5'])[0]);
        $this->assertSame($before, $this->written());
    }
}
