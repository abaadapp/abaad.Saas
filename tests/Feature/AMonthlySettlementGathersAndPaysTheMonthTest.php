<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\SupplierSettlementPayment;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Profitability;
use App\Support\SupplierSettlements;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * «التسوية الشهريّة»: سنداتُ الشهر تتجمّع في تسويةٍ واحدة (لا `Expense` ولا قيدَ تكلفةٍ ثانٍ)، وتُعتمد من بداية الشهر التالي
 * بتوقيت مسقط، ويُسدَّد مستحقُّها كاملًا أو جزءًا — بتوزيعٍ افتراضيٍّ (الأقدم أوّلًا) أو مخصَّص — وتُشتقّ حالةُ كلّ سندٍ والتسوية.
 *
 * يُحرَس: الدفتر بعد كلّ خطوة (الذمّة = المتبقّي، الميزان متوازن، الربح لا يتحرّك باعتماد التسوية ولا بالسداد)،
 * والفتراتُ المقفلة، والتسويةُ التكميليّة لسندٍ متأخّر، وتبديلُ الطريقة، وعزلُ المتاجر، واستقلالُ الصلاحيّات، ومفتاحُ المحاولة.
 */
class AMonthlySettlementGathersAndPaysTheMonthTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Supplier $s1;

    private Supplier $s2;

    private Branch $b1;

    private Branch $b2;

    private BankAccount $bank;

    private BankAccount $bank2;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        // «الآن»: 10 شباط بتوقيت مسقط — فتسويةُ كانون الثاني جاهزة وتسويةُ شباط تتجمّع
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function shop(?string $mode = 'monthly'): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        $this->b1 = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->b2 = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->s1 = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->s2 = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد ثانٍ']);
        $this->actingAs($this->owner);
        foreach (['بنك مسقط', 'بنك ظفار'] as $name) {
            $this->post(route('admin.finance.banks.store'), ['bank_name' => $name, 'opening_balance' => 5000, 'opening_date' => '2026-12-01'])->assertSessionHasNoErrors();
        }
        [$this->bank, $this->bank2] = BankAccount::where('business_id', $this->shop->id)->orderBy('id')->get()->all();
        Ledger::post($this->shop->id, 'رصيد', [['account' => 'cash', 'debit' => 2000], ['account' => 'capital', 'credit' => 2000]], Carbon::parse('2026-12-02'));

        if ($mode) {
            $this->post(route('admin.purchases.settings.billMode'), ['mode' => $mode, 'confirm' => 1])->assertSessionHasNoErrors();
        }
    }

    /** سندٌ مُدخَلٌ ومعتمَد (ما لم يُطلب غيرُه) */
    private function bill(array $over = [], bool $approve = true): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->s1->id, 'supplier_ref' => 'M-'.(++$this->n).'-'.random_int(100, 999),
            'issued_at' => '2027-01-15', 'subtotal' => 100, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        if ($approve) {
            $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();
            $i = $i->fresh();
        }

        return $i;
    }

    private function settlement(string $month = '2027-01', int $seq = 1): SupplierSettlement
    {
        return SupplierSettlement::where('business_id', $this->shop->id)->where('month', $month)->where('sequence', $seq)->firstOrFail();
    }

    private function sApprove(SupplierSettlement $s)
    {
        return $this->post(route('admin.purchases.settlements.approve', $s->id));
    }

    private function sPay(SupplierSettlement $s, float $amount, array $over = [])
    {
        return $this->post(route('admin.purchases.settlements.pay', $s->id), $over + [
            'amount' => $amount, 'from' => 'bank', 'bank_account_id' => $this->bank->id,
            'request_key' => 'K'.(++$this->n), 'paid_at' => '2027-02-10',
        ]);
    }

    private function bal(BankAccount $b): float
    {
        return round(Bank::leaf((int) $b->business_id, $b->id)->balance(), 3);
    }

    private function cash(): float
    {
        return round(Ledger::account($this->shop->id, 'cash')->balance(), 3);
    }

    private function profit(): float
    {
        return round(Profitability::summary($this->shop->id, Carbon::parse('2027-01-01'), Carbon::parse('2027-04-01'))['net_profit'], 3);
    }

    private function ledgerNet(): float
    {
        $rows = JournalLine::query()->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->whereIn('accounts.type', ['إيراد', 'مصروف'])
            ->get(['journal_lines.debit', 'journal_lines.credit']);

        return round((float) $rows->sum(fn ($r) => $r->credit - $r->debit), 3);
    }

    /** الدفترُ بعد كلّ خطوة: الميزان متوازن، والذمّةُ = مجموع متبقّي السندات المعتمَدة، ولا `Expense` */
    private function books(string $at): void
    {
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced'], "الميزان بعد: $at");
        $owed = round((float) SupplierInvoice::where('business_id', $this->shop->id)->where('approval_status', 'معتمد')->get()->sum(fn ($i) => $i->outstanding()), 3);
        $this->assertSame($owed, round(Ledger::account($this->shop->id, 'payable')->balance(), 3), "ذمم الموردين بعد: $at");
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count(), "لا Expense بعد: $at");
    }

    private function row(SupplierSettlement $s): array
    {
        return SupplierSettlements::row($s->fresh());
    }

    private function entries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->count();
    }

    public function test_bills_accumulate_across_suppliers_branches_and_natures_without_an_expense(): void
    {
        $this->shop();
        $a = $this->bill(['supplier_id' => $this->s1->id, 'branch_id' => $this->b1->id, 'subtotal' => 100]);
        $b = $this->bill(['supplier_id' => $this->s2->id, 'branch_id' => $this->b2->id, 'subtotal' => 250, 'purchase_nature' => 'operating', 'expense_type' => 'إيجار']);
        $c = $this->bill(['supplier_id' => $this->s1->id, 'subtotal' => 50.5]);
        $feb = $this->bill(['issued_at' => '2027-02-03', 'subtotal' => 70]);

        $jan = $this->settlement('2027-01');
        $this->assertSame([$jan->id, $jan->id, $jan->id], [$a->settlement_id, $b->settlement_id, $c->settlement_id]);
        $this->assertSame('monthly', $a->settlement_mode);
        $this->assertSame($this->settlement('2027-02')->id, (int) $feb->settlement_id);
        $this->assertNotSame($jan->id, $this->settlement('2027-02')->id);

        $row = $this->row($jan);
        $this->assertSame([3, 400.5, 0.0, 400.5, 'مفتوحة', true], [$row['count'], $row['total'], $row['paid'], $row['due'], $row['status'], $row['ready']]);
        $feb = $this->row($this->settlement('2027-02'));
        $this->assertFalse($feb['ready']);

        // لا قيدَ للتسوية: قيودُ اعتماد السندات الأربعة وحدها (+ رصيد الافتتاح)
        $this->assertSame(4, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')->count());
        $this->books('التجميع');

        // شاشةُ التسويات: الخاصيّاتُ بالشكل الذي تقرؤه الواجهة
        $json = $this->getJson(route('admin.purchases.settlements'))->assertOk()->json();
        $this->assertCount(2, $json['settlements']);
        $this->assertTrue($json['canApprove'] && $json['canPay'] && $json['canReverse']);
        $detail = $this->getJson(route('admin.purchases.settlements.show', $jan->id))->assertOk()->json('settlement');
        $this->assertCount(3, $detail['invoices']);
        $this->assertSame(['ورد', 'ورد ثانٍ', 'ورد'], array_column($detail['invoices'], 'supplier'));
        $this->assertSame([$this->b1->name, $this->b2->name, null], array_column($detail['invoices'], 'branch'));
    }

    public function test_the_settlement_turns_ready_exactly_at_midnight_in_muscat(): void
    {
        $this->shop();
        $this->bill(['issued_at' => '2027-02-28']);
        $this->bill(['issued_at' => '2027-03-01']);
        $feb = $this->settlement('2027-02');
        $this->assertNotSame($feb->id, $this->settlement('2027-03')->id, 'آخرُ يومٍ وأوّلُ يومٍ في تسويتين');

        // 28 شباط 23:59:59 مسقط = 19:59:59 UTC ← لم تَحِنْ
        Carbon::setTestNow(Carbon::parse('2027-02-28 19:59:59', 'UTC'));
        $this->assertFalse(SupplierSettlements::isReady($feb));
        $before = $this->entries();
        $this->sApprove($feb)->assertSessionHasErrors('approve');
        $this->assertSame('مفتوحة', $feb->fresh()->status);

        // 00:00:00 مسقط = 20:00:00 UTC ← جاهزة
        Carbon::setTestNow(Carbon::parse('2027-02-28 20:00:00', 'UTC'));
        $this->assertTrue(SupplierSettlements::isReady($feb));
        $this->sApprove($feb)->assertSessionHasNoErrors();
        $this->assertSame('معتمدة', $feb->fresh()->status);
        $this->assertSame($before, $this->entries(), 'اعتمادُ التسوية لا يكتب قيدًا');

        // نهايةُ السنة وشباط الكبيس
        $this->assertSame('2027-01-01 00:00:00', SupplierSettlements::readyAt('2026-12')->format('Y-m-d H:i:s'));
        $this->assertSame('2026-12-31 20:00:00', SupplierSettlements::readyAt('2026-12')->utc()->format('Y-m-d H:i:s'));
        $this->assertSame('2028-03-01 00:00:00', SupplierSettlements::readyAt('2028-02')->format('Y-m-d H:i:s'));
    }

    public function test_approve_then_pay_in_full_updates_every_bill_and_leaves_profit_alone(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $b = $this->bill(['subtotal' => 250, 'supplier_id' => $this->s2->id]);
        $s = $this->settlement();
        $profit = [$this->profit(), $this->ledgerNet()];
        $this->assertSame(-350.0, $profit[1]);
        $this->books('قبل الاعتماد');

        $this->sPay($s, 350)->assertSessionHasErrors('amount');   // لم تُعتمد
        $this->sApprove($s)->assertSessionHasNoErrors();
        $s = $s->fresh();
        $this->assertSame([350.0, 2], [(float) $s->approved_total, (int) $s->approved_count]);
        $this->assertSame($profit, [$this->profit(), $this->ledgerNet()]);
        $this->books('اعتماد التسوية');
        $this->sApprove($s)->assertSessionHasErrors('approve');   // لا يُعاد

        $this->sPay($s, 350, ['bank_account_id' => $this->bank2->id])->assertSessionHasNoErrors();
        $this->assertSame([4650.0, 5000.0], [$this->bal($this->bank2), $this->bal($this->bank)]);
        $this->assertSame(['مدفوع', 'مدفوع'], [$a->fresh()->status, $b->fresh()->status]);
        $this->assertSame([100.0, 250.0], [(float) $a->fresh()->paid, (float) $b->fresh()->paid]);
        $this->assertSame('مسدّدة', $this->row($s)['status']);
        $this->assertSame($profit, [$this->profit(), $this->ledgerNet()], 'السداد ليس مصروفًا');
        $this->books('السداد الكامل');

        // قيدٌ لكلّ سند بمصدر «سداد مورّد» وصفُّ «حركة» لكلٍّ منها
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count());
        $this->assertSame(2, Transaction::where('business_id', $this->shop->id)->where('kind', Transaction::SUPPLIER_PAYMENT)->count());
        $this->assertSame(1, SupplierSettlementPayment::where('business_id', $this->shop->id)->count());
        // وفوق المستحقّ يُردّ
        $this->sPay($s, 1)->assertSessionHasErrors('amount');
        $this->assertSame(1, SupplierSettlementPayment::where('business_id', $this->shop->id)->count());
    }

    public function test_a_partial_payment_goes_to_the_oldest_bill_first_then_the_rest(): void
    {
        $this->shop();
        // الأقدم استحقاقًا: c (05-02) ثمّ b (20-02) ثمّ a بلا استحقاق (آخرًا) — ولو أُدخل أوّلًا
        $a = $this->bill(['subtotal' => 100]);
        $b = $this->bill(['subtotal' => 200, 'due_at' => '2027-02-20']);
        $c = $this->bill(['subtotal' => 300, 'due_at' => '2027-02-05']);
        $d = $this->bill(['subtotal' => 40, 'due_at' => '2027-02-20', 'issued_at' => '2027-01-02']);
        $s = $this->settlement();
        $this->sApprove($s)->assertSessionHasNoErrors();

        $this->sPay($s, 350)->assertSessionHasNoErrors();
        // c (استحقاق 05-02) ثمّ d (20-02 والأقدمُ إصدارًا) ثمّ b (20-02) ثمّ a بلا استحقاق
        $this->assertSame([300.0, 40.0, 10.0, 0.0], [(float) $c->fresh()->paid, (float) $d->fresh()->paid, (float) $b->fresh()->paid, (float) $a->fresh()->paid]);
        $this->assertSame(['مدفوع', 'مدفوع', 'جزئي', 'غير مدفوع'], [$c->fresh()->status, $d->fresh()->status, $b->fresh()->status, $a->fresh()->status]);
        $row = $this->row($s);
        $this->assertSame(['مسدّدة جزئيًا', 640.0, 350.0, 290.0], [$row['status'], $row['total'], $row['paid'], $row['due']]);
        $this->books('دفعة جزئية');

        $this->sPay($s, 290)->assertSessionHasNoErrors();
        $this->assertSame('مسدّدة', $this->row($s)['status']);
        $this->assertSame(['مدفوع', 'مدفوع', 'مدفوع', 'مدفوع'], [$a->fresh()->status, $b->fresh()->status, $c->fresh()->status, $d->fresh()->status]);
        $this->books('دفعة ثانية');
    }

    public function test_a_custom_allocation_is_followed_and_a_bad_one_writes_nothing(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $b = $this->bill(['subtotal' => 200]);
        $other = $this->bill(['issued_at' => '2027-02-04', 'subtotal' => 60]);   // تسوية شباط
        $s = $this->settlement();
        $this->sApprove($s)->assertSessionHasNoErrors();
        $e = $this->entries();

        $bad = [
            'المجموع ≠ المبلغ' => [150, [['invoice_id' => $a->id, 'amount' => 100], ['invoice_id' => $b->id, 'amount' => 40]]],
            'سندٌ فوق متبقّيه' => [150, [['invoice_id' => $a->id, 'amount' => 150]]],
            'سندٌ من تسويةٍ أخرى' => [60, [['invoice_id' => $other->id, 'amount' => 60]]],
            'سندٌ مجهول' => [10, [['invoice_id' => 999999, 'amount' => 10]]],
            'سندٌ مكرَّر' => [20, [['invoice_id' => $a->id, 'amount' => 10], ['invoice_id' => $a->id, 'amount' => 10]]],
            'مبلغٌ صفر' => [100, [['invoice_id' => $a->id, 'amount' => 100], ['invoice_id' => $b->id, 'amount' => 0]]],
        ];
        foreach ($bad as $why => [$amount, $alloc]) {
            $this->sPay($s, $amount, ['allocations' => $alloc])->assertSessionHasErrors();
            $this->assertSame($e, $this->entries(), $why);
            $this->assertSame(0, SupplierSettlementPayment::where('business_id', $this->shop->id)->count(), $why);
            $this->assertSame([0.0, 0.0], [(float) $a->fresh()->paid, (float) $b->fresh()->paid], $why);
        }

        // الصحيح: الأحدثُ أوّلًا على غير الترتيب الافتراضيّ
        $this->sPay($s, 150, ['allocations' => [['invoice_id' => $b->id, 'amount' => 150]]])->assertSessionHasNoErrors();
        $this->assertSame([0.0, 150.0], [(float) $a->fresh()->paid, (float) $b->fresh()->paid]);
        $this->assertSame(['غير مدفوع', 'جزئي'], [$a->fresh()->status, $b->fresh()->status]);
        $this->books('توزيع مخصَّص');
    }

    public function test_an_early_single_payment_counts_as_paid_inside_the_settlement(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $b = $this->bill(['subtotal' => 200]);
        $s = $this->settlement();

        // سدادٌ مفرد قبل التسوية (بابُ السند القائم) — الصندوق
        $this->post(route('admin.purchases.invoices.pay', $a->id), ['amount' => 100, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'early'])->assertSessionHasNoErrors();
        $row = $this->row($s);
        $this->assertSame([300.0, 100.0, 200.0], [$row['total'], $row['paid'], $row['due']]);

        $this->sApprove($s)->assertSessionHasNoErrors();
        $this->sPay($s, 201)->assertSessionHasErrors('amount');   // المستحقّ 200 لا 300
        $this->sPay($s, 200)->assertSessionHasNoErrors();
        $this->assertSame('مسدّدة', $this->row($s)['status']);
        $this->assertSame([100.0, 200.0], [(float) $a->fresh()->paid, (float) $b->fresh()->paid]);
        $this->assertSame(1900.0, $this->cash());
        $this->books('سدادٌ مبكّر');

        // وسندٌ مدفوعٌ كلُّه قبل الاعتماد في تسويةٍ وحيدة ← تُعتمد مسدّدةً
        $c = $this->bill(['issued_at' => '2026-12-12', 'subtotal' => 30]);
        $this->post(route('admin.purchases.invoices.pay', $c->id), ['amount' => 30, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'early2'])->assertSessionHasNoErrors();
        $dec = $this->settlement('2026-12');
        $this->sApprove($dec)->assertSessionHasNoErrors();
        $this->assertSame('مسدّدة', $this->row($dec)['status']);
        $this->sPay($dec, 1)->assertSessionHasErrors('amount');
    }

    public function test_a_late_bill_for_a_settled_month_lands_in_a_supplementary_settlement(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $s = $this->settlement();
        $this->sApprove($s)->assertSessionHasNoErrors();
        $this->sPay($s, 100)->assertSessionHasNoErrors();

        $late = $this->bill(['subtotal' => 40]);   // مؤرَّخ كانون الثاني ويُعتمد الآن
        $sup = $this->settlement('2027-01', 2);
        $this->assertSame($sup->id, (int) $late->settlement_id);
        $this->assertSame(['معتمدة', 'مفتوحة'], [$s->fresh()->status, $sup->status]);
        $this->assertSame([1, 100.0], [(int) $s->fresh()->approved_count, (float) $s->fresh()->approved_total], 'الأصلُ مجمَّدُ العضويّة');
        $this->assertSame(1, $this->row($s)['count']);
        $this->assertTrue($this->row($sup)['ready'], 'شهرٌ مضى — جاهزةٌ فورًا');

        // وسندٌ ثانٍ متأخّر قبل اعتماد التكميليّة ينضمّ إليها لا إلى ثالثة
        $late2 = $this->bill(['subtotal' => 10]);
        $this->assertSame($sup->id, (int) $late2->settlement_id);
        $this->assertSame(2, SupplierSettlement::where('business_id', $this->shop->id)->where('month', '2027-01')->count());

        $this->sApprove($sup)->assertSessionHasNoErrors();
        $this->sPay($sup, 50)->assertSessionHasNoErrors();
        $this->assertSame(['مسدّدة', 'مسدّدة'], [$this->row($s)['status'], $this->row($sup)['status']]);
        $this->assertSame('مدفوع', $late->fresh()->status);
        $this->books('تكميليّة');
    }

    public function test_cancelling_and_reversing_move_the_due_and_the_statuses(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $b = $this->bill(['subtotal' => 200]);
        $c = $this->bill(['subtotal' => 50]);
        $s = $this->settlement();

        // قبل اعتماد التسوية: السندُ المعتمَد غيرُ المدفوع يُلغى فيخرج من المجموع
        $this->post(route('admin.purchases.invoices.cancel', $c->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $this->assertSame([2, 300.0], [$this->row($s)['count'], $this->row($s)['due']]);
        $this->books('إلغاء قبل الاعتماد');

        $this->sApprove($s)->assertSessionHasNoErrors();
        $this->assertSame(2, (int) $s->fresh()->approved_count);

        // بعد اعتمادها: ألغِ b (غير مدفوع) فينقص المستحقّ
        $this->sPay($s, 100)->assertSessionHasNoErrors();           // a كلُّه (الأقدم إصدارًا)
        $this->post(route('admin.purchases.invoices.cancel', $b->id), ['reason' => 'مرتجع'])->assertSessionHasNoErrors();
        $row = $this->row($s);
        $this->assertSame([1, 100.0, 100.0, 0.0, 'مسدّدة'], [$row['count'], $row['total'], $row['paid'], $row['due'], $row['status']]);
        $this->books('إلغاء بعد الاعتماد');

        // المدفوعُ لا يُلغى قبل عكس دفعته
        $this->post(route('admin.purchases.invoices.cancel', $a->id), ['reason' => 'x'])->assertSessionHasErrors('approve');
        $this->assertSame('معتمد', $a->fresh()->approval_status);

        // وقيدُ سندٍ من دفعة تسويةٍ لا يُعكس منفردًا من بابه
        $payment = SupplierSettlementPayment::where('business_id', $this->shop->id)->firstOrFail();
        $entry = $payment->lines()->firstOrFail()->journal_entry_id;
        $e = $this->entries();
        $this->post(route('admin.purchases.invoices.payments.reverse', [$a->id, $entry]), ['reason' => 'x'])->assertSessionHasErrors('amount');
        $this->assertSame($e, $this->entries());

        // عكسُ الدفعة من التسوية: يعود المتبقّي والحالات والبنك
        $this->post(route('admin.purchases.settlements.payments.reverse', [$s->id, $payment->id]), ['reason' => 'خطأ تحويل'])->assertSessionHasNoErrors();
        $this->assertSame(5000.0, $this->bal($this->bank));
        $this->assertSame(['غير مدفوع', 0.0], [$a->fresh()->status, (float) $a->fresh()->paid]);
        $row = $this->row($s);
        $this->assertSame(['معتمدة', 100.0, 0.0, 100.0], [$row['status'], $row['total'], $row['paid'], $row['due']]);
        $this->assertNotNull($payment->fresh()->reversed_at);
        $this->books('عكس الدفعة');
        $this->post(route('admin.purchases.settlements.payments.reverse', [$s->id, $payment->id]), ['reason' => 'مرّةً أخرى'])->assertSessionHasErrors('amount');

        // والآن يُلغى a (لم يعد مدفوعًا) فتصير التسويةُ بلا سنداتٍ حيّة
        $this->post(route('admin.purchases.invoices.cancel', $a->id), ['reason' => 'x'])->assertSessionHasNoErrors();
        $this->assertSame('ملغاة', $this->row($s)['status']);
        $this->books('إلغاء الأخير');
    }

    public function test_a_closed_or_filed_period_refuses_and_writes_nothing(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $s = $this->settlement();
        $this->sApprove($s)->assertSessionHasNoErrors();
        $e = $this->entries();

        // سدادٌ بتاريخٍ مقفل ← يُردّ ولا يُكتب شيء
        Setting::create(['business_id' => $this->shop->id, 'key' => 'books_closed_through', 'value' => '2027-02-05']);
        $this->sPay($s, 100, ['paid_at' => '2027-02-03'])->assertSessionHasErrors();
        $this->assertSame($e, $this->entries());
        $this->assertSame([0, 0.0], [SupplierSettlementPayment::count(), (float) $a->fresh()->paid]);
        // ويُقبل بتاريخٍ مفتوح — السدادُ يتبع تاريخَه لا شهرَ سنده
        $this->sPay($s, 100, ['paid_at' => '2027-02-10'])->assertSessionHasNoErrors();

        // اعتمادُ سندٍ مؤرَّخٍ في فترةٍ مقفلة (أو مُقرّةٍ ضريبيًّا) ← يُردّ فلا تُنشأ له تسوية
        Setting::where('key', 'books_closed_through')->delete();
        foreach ([['books_closed_through', '2026-11-30', '2026-11-20'], ['vat_filed_through', '2026-11-30', '2026-11-25']] as [$key, $through, $date]) {
            Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => $key], ['value' => $through]);
            $i = $this->bill(['issued_at' => $date], false);
            $before = SupplierSettlement::count();
            $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasErrors();
            $this->assertSame('بانتظار الاعتماد', $i->fresh()->approval_status);
            $this->assertNull($i->fresh()->settlement_id);
            $this->assertSame($before, SupplierSettlement::count(), "لا تسويةَ تُنشأ: $key");
            Setting::where('key', $key)->delete();
        }
    }

    public function test_switching_the_mode_keeps_each_bills_snapshot_and_old_settlements_stay_payable(): void
    {
        $this->shop();
        $m = $this->bill(['subtotal' => 100]);
        $s = $this->settlement();

        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct', 'confirm' => 1])->assertSessionHasNoErrors();
        $d = $this->bill(['subtotal' => 60]);                         // مباشر ← لا يدخل تسوية
        $this->assertNull($d->settlement_id);
        $this->assertSame('direct', $d->settlement_mode);
        $this->assertSame($s->id, (int) $m->fresh()->settlement_id);
        $this->assertSame('monthly', $m->fresh()->settlement_mode);
        $this->assertSame(100.0, $this->row($s)['total']);

        // والتسويةُ القديمة تُعتمد وتُسدَّد ولو صار المتجرُ مباشرًا
        $this->sApprove($s)->assertSessionHasNoErrors();
        $this->sPay($s, 100)->assertSessionHasNoErrors();

        // ثمّ «لم يُختر»: ما بقي من تسويةٍ يُفتح، والسندُ الجديد بلا لقطة ولا تسوية
        $this->post(route('admin.purchases.settings.billMode'), ['mode' => null, 'confirm' => 1])->assertSessionHasNoErrors();
        $this->getJson(route('admin.purchases.settlements'))->assertOk();
        $n = $this->bill(['subtotal' => 10, 'purchase_nature' => null]);
        $this->assertSame([null, null], [$n->settlement_id, $n->settlement_mode]);

        // ومباشرٌ اعتُمد ثمّ عاد الشهريّ: لا يدخل تسوية
        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'monthly', 'confirm' => 1])->assertSessionHasNoErrors();
        $this->assertNull($d->fresh()->settlement_id);
        $this->assertNull($n->fresh()->settlement_id);
        $this->books('تبديل الطريقة');
    }

    public function test_another_shops_settlement_or_bank_is_refused_and_an_unchosen_shop_has_no_door(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $mine = $this->settlement();
        $this->sApprove($mine)->assertSessionHasNoErrors();
        $e = $this->entries();

        $theirs = Business::create(['name' => 'جار', 'type' => 'عام', 'status' => 'نشط']);
        $theirBank = BankAccount::create(['business_id' => $theirs->id, 'bank_name' => 'بنك', 'active' => true, 'opening_balance' => 0]);
        $this->sPay($mine, 100, ['bank_account_id' => $theirBank->id])->assertSessionHasErrors('bank_account_id');
        $this->assertSame($e, $this->entries());
        $this->assertSame(0.0, (float) $a->fresh()->paid);

        $mineId = $mine->id;
        $this->shop();   // متجرٌ ثانٍ باسم الداخل الآن
        $this->getJson(route('admin.purchases.settlements.show', $mineId))->assertNotFound();
        $this->sApprove($mine)->assertNotFound();
        $this->sPay($mine, 10)->assertNotFound();
        $this->post(route('admin.purchases.settlements.payments.reverse', [$mineId, 1]), ['reason' => 'x'])->assertNotFound();
        $this->assertSame([], $this->getJson(route('admin.purchases.settlements'))->json('settlements'));
        $this->assertSame(0.0, (float) $a->fresh()->paid);

        // متجرٌ لم يختر ولا تسوية له: لا باب (وسعودُ القائمة كذلك)
        $this->shop(null);
        $this->getJson(route('admin.purchases.settlements'))->assertNotFound();
        $this->post(route('admin.purchases.settlements.approve', $mineId))->assertNotFound();
    }

    public function test_permissions_are_independent_approve_alone_never_pays_and_reverse_needs_both(): void
    {
        $this->shop();
        $a = $this->bill(['subtotal' => 100]);
        $s = $this->settlement();
        $mk = fn (string $mail, array $perms) => User::create(['business_id' => $this->shop->id, 'name' => $mail, 'email' => $mail.'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'custom', 'status' => 'نشط', 'permissions' => array_merge(['dashboard', 'purchases'], $perms)]);

        $approver = $mk('ap', [Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE]);
        $payer = $mk('py', [Permissions::INVOICE_VIEW, Permissions::INVOICE_PAY]);
        $reverser = $mk('rv', [Permissions::INVOICE_VIEW, Permissions::INVOICE_PAY, Permissions::JOURNAL_REVERSE]);
        $viewer = $mk('vw', [Permissions::INVOICE_VIEW]);
        $nobody = $mk('nb', []);

        // الدافعُ لا يعتمد، والمشاهدُ لا يعتمد ولا يدفع، ومن لا عرضَ له لا يرى
        foreach ([$payer, $viewer] as $u) {
            $this->actingAs($u)->sApprove($s)->assertForbidden();
        }
        $this->actingAs($nobody)->getJson(route('admin.purchases.settlements'))->assertForbidden();
        $this->actingAs($viewer)->getJson(route('admin.purchases.settlements'))->assertOk()->assertJsonPath('canApprove', false);
        $this->assertSame('مفتوحة', $s->fresh()->status);

        // المعتمِدُ يعتمد، ثمّ لا يدفع: 403 ولا يُكتب شيء
        $this->actingAs($approver)->sApprove($s)->assertSessionHasNoErrors();
        $e = [$this->entries(), SupplierSettlementPayment::count(), Transaction::count()];
        $this->sPay($s, 100)->assertForbidden();
        $this->assertSame($e, [$this->entries(), SupplierSettlementPayment::count(), Transaction::count()]);
        $this->assertSame(5000.0, $this->bal($this->bank));
        $this->assertSame(0.0, (float) $a->fresh()->paid);

        // الدافعُ يدفع، والدافعُ وحده لا يعكس، والمعتمِدُ لا يعكس، ومن يملك الاثنين يعكس
        $this->actingAs($payer)->sPay($s, 100)->assertSessionHasNoErrors();
        $p = SupplierSettlementPayment::firstOrFail();
        foreach ([$payer, $approver] as $u) {
            $this->actingAs($u)->post(route('admin.purchases.settlements.payments.reverse', [$s->id, $p->id]), ['reason' => 'x'])->assertForbidden();
        }
        $this->assertNull($p->fresh()->reversed_at);
        $this->actingAs($reverser)->post(route('admin.purchases.settlements.payments.reverse', [$s->id, $p->id]), ['reason' => 'x'])->assertSessionHasNoErrors();
        $this->assertNotNull($p->fresh()->reversed_at);
    }

    public function test_the_same_key_pays_once_and_a_different_request_under_it_is_refused(): void
    {
        $this->shop();
        $this->bill(['subtotal' => 100]);
        $this->bill(['subtotal' => 100, 'issued_at' => '2027-02-02']);
        $s = $this->settlement();
        $other = $this->settlement('2027-02');
        $this->sApprove($s)->assertSessionHasNoErrors();

        $this->sPay($s, 60, ['request_key' => 'SAME'])->assertSessionHasNoErrors();
        $e = $this->entries();
        $this->sPay($s, 60, ['request_key' => 'SAME'])->assertSessionHasNoErrors();   // أُجيب بما كُتب
        $this->assertSame($e, $this->entries());
        $this->assertSame(1, SupplierSettlementPayment::count());
        $this->assertSame(60.0, (float) $this->row($s)['paid']);

        foreach ([['amount' => 70], ['bank_account_id' => $this->bank2->id], ['from' => 'cash'], ['paid_at' => '2027-02-11']] as $diff) {
            $this->sPay($s, $diff['amount'] ?? 60, ['request_key' => 'SAME'] + $diff)->assertSessionHasErrors('amount');
        }
        $this->sApprove($other)->assertSessionHasErrors('approve');   // لم تَحِنْ
        $this->sPay($other, 60, ['request_key' => 'SAME'])->assertSessionHasErrors('amount');
        $this->assertSame([$e, 1], [$this->entries(), SupplierSettlementPayment::count()]);

        // مفتاحٌ طويلٌ يُختزل في مفتاح قيد السند ولا يتصادم مع شبيهه بدايةً
        $long = str_repeat('x', 60);
        $this->sPay($s, 10, ['request_key' => $long.'1'])->assertSessionHasNoErrors();
        $this->sPay($s, 10, ['request_key' => $long.'2'])->assertSessionHasNoErrors();
        $this->assertSame(3, SupplierSettlementPayment::count());
        $this->books('مفاتيح');
    }
}
