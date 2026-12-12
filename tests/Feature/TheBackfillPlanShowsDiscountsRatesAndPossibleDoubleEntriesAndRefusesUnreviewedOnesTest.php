<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Books;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\Support\ClassifiesLegacyBoutiques;
use Tests\TestCase;

/**
 * حواجزُ ما قبل `--apply` في `boutique:backfill-invoice-dues` (بيانات اصطناعيّة فقط):
 * خصمُ البند يُعرض بلا أن يغيّر الصيغة، وقيدٌ يدويّ مشابه يُوقف، وبطاقةٌ عُدّلت بعد الفاتورة توقف، والتصنيفُ ومصدرُه يُطبعان.
 */
class TheBackfillPlanShowsDiscountsRatesAndPossibleDoubleEntriesAndRefusesUnreviewedOnesTest extends TestCase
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

    /** فاتورةٌ واحدة بخصم بند: 10.000 × 1 خصم 2.000 — بوتيك لمى 10٪ */
    private function discounted(): CustomerInvoice
    {
        $p = $this->product($this->shop, $this->main, 'باقة لمى', 10.0, $this->lama->id);
        Carbon::setTestNow('2026-12-02 11:00:00');
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->main->id], [
            ['product_id' => $p->id, 'description' => $p->name, 'quantity' => 1, 'unit_price' => 10.0, 'discount' => 2.0],
        ], $this->owner->id), $this->owner->id);
        CustomerPayments::record($this->shop->id, $this->company, (float) $invoice->fresh()->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->fresh()->total], $this->owner->id);
        Carbon::setTestNow('2027-01-05 10:00:00');

        return $invoice->fresh();
    }

    private function manual(string $description, float $amount, string $account = '2160', ?Business $shop = null, string $source = 'يدوي'): JournalEntry
    {
        $shop ??= $this->shop;

        return Ledger::post($shop->id, $description, [
            ['account' => $account === '2160' ? 'boutique_payable' : 'boutique_shares', 'credit' => $account === '2160' ? $amount : 0, 'debit' => $account === '2160' ? 0 : $amount],
            ['account' => $account === '2160' ? 'boutique_shares' : 'boutique_payable', 'debit' => $account === '2160' ? $amount : 0, 'credit' => $account === '2160' ? 0 : $amount],
        ], Carbon::parse('2026-12-20'), $source);
    }

    /** لقطةُ كلّ جداول التطبيق (عدّ + بصمة) — لإثبات أنّ العرضَ لا يكتب */
    private function snapshot(): array
    {
        $out = [];
        foreach (collect(Schema::getTableListing(schemaQualified: false))->sort() as $table) {
            $rows = DB::table($table)->get()->map(fn ($r) => json_encode($r))->sort()->values()->all();
            $out[$table] = [count($rows), md5(implode('|', $rows))];
        }

        return $out;
    }

    private function apply(string $date = 'original', array $extra = []): array
    {
        $out = $this->cmd(['--date' => $date])[1];

        return $this->cmd(['--date' => $date, '--apply' => true, '--confirm' => $this->token($out), '--reason' => 'م-9'] + $extra);
    }

    // ───── (أ) خصم البند: عرضٌ فقط والصيغةُ كما هي ─────

    public function test_the_line_discount_and_both_shares_are_shown_while_the_formula_stays_before_discount(): void
    {
        $this->discounted();

        [, $out] = $this->cmd(['--date' => 'original']);

        $this->assertStringContainsString('خصمُ البند 2.000 · النصيب قبل الخصم (المقيَّد) 9.000 · لو حُسب بعد الخصم 7.200 (للعرض فقط)', $out);
        $this->assertStringContainsString('خصومُ البنود: 2.000 · النصيب قبل الخصم 9.000 · لو بعده 7.200 (فرقٌ للعرض 1.800)', $out);

        // والمكتوب هو قبل الخصم 9.000 لا 7.200: الصيغةُ لم تتغيّر
        $this->assertSame(0, $this->apply()[0]);
        $this->assertSame(9.0, round((float) BoutiqueInvoiceLine::sum('net'), 3));
    }

    // ───── (ب) قيدٌ يدويّ مشابه ─────

    public function test_a_manual_entry_that_mentions_the_invoice_refuses_apply_until_its_id_is_accepted(): void
    {
        $invoice = $this->discounted();
        $entry = $this->manual('تسجيل مستحق لمى عن '.$invoice->number, 3.5);

        [, $out] = $this->cmd(['--date' => 'original']);
        $this->assertStringContainsString("#{$entry->id}", $out);
        $this->assertStringContainsString('تحذير: قيودٌ يدويّةٌ', $out);
        $this->assertStringContainsString("يذكر الفاتورة {$invoice->number}", $out);

        $before = $this->written();
        [$code, $o] = $this->apply();
        $this->assertSame(1, $code);
        $this->assertStringContainsString('وقفٌ للمراجعة', $o);
        $this->assertSame($before, $this->written(), 'لا شيء كُتب');

        // معرّفٌ خاطئ لا يكفي، والصحيحُ يمرّ
        $this->assertSame(1, $this->apply('original', ['--accept-manual-overlap' => '999999'])[0]);
        $this->assertSame(0, $this->apply('original', ['--accept-manual-overlap' => (string) $entry->id])[0]);
        $this->assertSame(1, BoutiqueInvoiceLine::count());
    }

    public function test_a_manual_entry_with_a_near_amount_or_the_boutique_name_is_also_held_but_an_unrelated_one_is_not(): void
    {
        $this->discounted();
        $near = $this->manual('قيد', 9.05, '4190');
        $named = $this->manual('دفعة إلى لمى', 40.0);
        $unrelated = $this->manual('تسوية مختلفة', 250.0);

        [, $out] = $this->cmd(['--date' => 'original']);
        $this->assertStringContainsString("#{$near->id}", $out);
        $this->assertStringContainsString('مبلغٌ قريب', $out);
        $this->assertStringContainsString("#{$named->id}", $out);
        $this->assertStringContainsString('يذكر البوتيك «لمى»', $out);
        $this->assertStringNotContainsString("#{$unrelated->id} ", $out);
        $this->assertStringContainsString('قيودٌ يدويّةٌ أخرى تمسّ هذه الحسابات ولا تشبه الخطّة: 1', $out);

        // قبولُ واحدٍ لا يكفي
        $this->assertSame(1, $this->apply('original', ['--accept-manual-overlap' => (string) $near->id])[0]);
        $this->assertSame(0, $this->apply('original', ['--accept-manual-overlap' => $near->id.','.$named->id])[0]);
    }

    public function test_an_accepted_id_that_is_not_a_match_is_refused_as_a_probable_typo(): void
    {
        $this->discounted();

        [$code, $out] = $this->apply('original', ['--accept-manual-overlap' => '424242']);

        $this->assertSame(1, $code);
        $this->assertStringContainsString('#424242 وليس من المطابقات', $out);
        $this->assertSame(0, BoutiqueInvoiceLine::count());
    }

    /** مصروفٌ كتبه موظّفٌ على 5900 (مصدره «مصروف») */
    private function expenseOn5900(float $amount, string $note): array
    {
        $expense = Expense::create(['business_id' => $this->shop->id, 'type' => 'مستحقات بوتيك', 'description' => $note, 'amount' => $amount, 'spent_at' => '2026-12-20']);
        $entry = Ledger::post($this->shop->id, 'مصروف: مستحقات بوتيك', [
            ['account' => Account::where('business_id', $this->shop->id)->where('code', '5900')->first(), 'debit' => $amount],
            ['account' => 'boutique_payable', 'credit' => $amount],
        ], Carbon::parse('2026-12-20'), Books::EXPENSE, null, null, $expense);

        return [$expense, $entry];
    }

    public function test_a_staff_expense_on_5900_that_looks_like_the_dues_is_held_but_a_sheets_own_payment_is_not(): void
    {
        $this->discounted();
        [, $staff] = $this->expenseOn5900(9.0, 'مستحق لمى');
        [$sheetExpense, $sheetEntry] = $this->expenseOn5900(9.0, 'سداد ورقة');
        DB::table('boutique_sheet_payments')->insert(['business_id' => $this->shop->id, 'boutique_settlement_id' => 1, 'expense_id' => $sheetExpense->id, 'amount' => 9.0, 'held' => 0, 'created_at' => now(), 'updated_at' => now()]);

        [, $out] = $this->cmd(['--date' => 'original']);

        $this->assertStringContainsString("#{$staff->id} ", $out);
        $this->assertStringNotContainsString("#{$sheetEntry->id} ", $out, 'سدادُ ورقةٍ مشروعٌ بحكم الإصدار');
        $this->assertSame(1, $this->apply('original')[0], 'بلا قبول المعرّف: وقف');
        $this->assertSame(0, $this->apply('original', ['--accept-manual-overlap' => (string) $staff->id])[0]);
    }

    public function test_only_an_unrelated_manual_entry_does_not_block(): void
    {
        $this->discounted();
        $this->manual('تسوية مختلفة', 250.0);
        $this->assertSame(0, $this->apply()[0]);
    }

    // ───── (ج) نسبة اليوم وتعديلُ البطاقة ─────

    public function test_the_rate_source_and_the_cards_modified_date_are_printed(): void
    {
        $this->discounted();

        [, $out] = $this->cmd(['--date' => 'original']);

        $this->assertStringContainsString('النسبة 10% — المصدر: بطاقة البوتيك اليوم — آخر تعديل للبطاقة: 2026-11-01 09:00:00 (updated_at)', $out);
    }

    public function test_a_card_modified_after_the_invoice_refuses_apply_unless_the_contract_rate_is_passed_and_matches(): void
    {
        $this->discounted();
        // عُدّلت البطاقة (اسمٌ مثلًا) بعد الفاتورة: النسبةُ ما زالت 10 لكنّ التاريخ بعد البيع
        $this->lama->update(['name' => 'لمى (محدّثة)']);

        [, $out] = $this->cmd(['--date' => 'original']);
        $this->assertStringContainsString('عُدّلت بطاقتُه 2027-01-05', $out);

        $before = $this->written();
        $this->assertSame(1, $this->apply()[0]);
        $this->assertSame($before, $this->written());

        // نسبةُ عقدٍ مخالفة لنسبة البطاقة: ترفض ولا تستبدل
        [$code, $o] = $this->apply('original', ['--contract-rate' => [$this->lama->id.':15']]);
        $this->assertSame(1, $code);
        $this->assertStringContainsString('تخالف نسبةَ البطاقة', $o);
        $this->assertSame($before, $this->written());

        // ونسبةُ عقدٍ مطابقة تمرّ، والمكتوبُ بنسبة البطاقة نفسِها
        $this->assertSame(0, $this->apply('original', ['--contract-rate' => [$this->lama->id.':10']])[0]);
        $this->assertSame(10.0, round((float) BoutiqueInvoiceLine::value('rate'), 2));
    }

    // ───── التصنيف ─────

    public function test_the_classification_and_its_source_are_printed(): void
    {
        $this->discounted();

        [, $out] = $this->cmd(['--date' => 'original']);

        $this->assertMatchesRegularExpression('/التصنيف يومَ القيد: agent — المصدر: سجلّ التصنيف #\d+ سارٍ من /u', $out);
    }

    // ───── العرض لا يكتب، والتكرار، وعزل المتجر ─────

    public function test_dry_run_with_every_warning_leaves_the_whole_database_unchanged(): void
    {
        $invoice = $this->discounted();
        $this->manual('عن '.$invoice->number, 9.0);
        $this->lama->update(['name' => 'لمى (محدّثة)']);
        $before = $this->snapshot();

        [$code, $out] = $this->cmd(['--date' => 'original']);

        $this->assertSame(0, $code);
        $this->assertStringContainsString('وقف (لا --apply قبل المراجعة)', $out);
        $this->assertSame($before, $this->snapshot(), 'لقطةُ قاعدة البيانات قبل العرض وبعده متطابقة');
    }

    public function test_a_second_apply_after_all_acceptances_writes_nothing(): void
    {
        $invoice = $this->discounted();
        $entry = $this->manual('عن '.$invoice->number, 9.0);
        $flags = ['--accept-manual-overlap' => (string) $entry->id];

        $this->assertSame(0, $this->apply('original', $flags)[0]);
        $after = $this->snapshot();

        $this->assertSame(0, $this->apply('original', $flags)[0], 'لا شيء ليُكتب: العرضُ فارغ');
        $this->assertSame($after, $this->snapshot());
        $this->assertSame(1, BoutiqueInvoiceLine::count());
    }

    public function test_another_shops_manual_entries_and_card_edits_do_not_hold_this_shop_and_its_run_leaves_theirs_untouched(): void
    {
        $invoice = $this->discounted();
        [$other, , , $otherCustomer] = $this->aShop('متجر آخر', 'two@abaad.om');
        $otherBoutique = Boutique::create(['business_id' => $other->id, 'name' => 'لمى', 'commission_rate' => 10, 'active' => true]);
        // قيدٌ يدويّ لمتجرٍ آخر يذكر الرقمَ نفسَه والاسمَ نفسَه والمبلغَ نفسَه — لا يخصّنا
        $this->manual('عن '.$invoice->number.' لمى', 9.0, '2160', $other);
        $otherBoutique->update(['name' => 'لمى (ب)']);
        $otherBefore = [JournalEntry::where('business_id', $other->id)->count(), BoutiqueInvoiceLine::where('business_id', $other->id)->count(), $otherBoutique->fresh()->updated_at->toDateTimeString()];

        [, $out] = $this->cmd(['--date' => 'original']);
        $this->assertStringNotContainsString('تحذير: قيودٌ يدويّةٌ', $out);
        $this->assertSame(0, $this->apply()[0]);

        $this->assertSame($otherBefore, [JournalEntry::where('business_id', $other->id)->count(), BoutiqueInvoiceLine::where('business_id', $other->id)->count(), $otherBoutique->fresh()->updated_at->toDateTimeString()]);
    }
}
