<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\PayrollLine;
use App\Models\PayrollPayment;
use App\Models\PayrollRun;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Books;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * الصرف من بنكٍ بعينه: بمفتاح `outflow_bank_choice` (مطفأ افتراضًا) يخرج المال من البنك المسمّى، وإلا من الأساسيّ كما اليوم.
 */
class AnOutflowLeavesTheBankItNamesOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private BankAccount $a;

    private BankAccount $b;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->actingAs(User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط']));
        $this->a = $this->bank('بنك مسقط');
        $this->b = $this->bank('بنك ظفار');
    }

    private function bank(string $label): BankAccount
    {
        $this->post(route('admin.finance.banks.store'), ['label' => $label, 'bank_name' => $label, 'opening_balance' => 0])->assertSessionHasNoErrors();

        return BankAccount::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function key(): void
    {
        $this->policyOn($this->shop->id, 'outflow_bank_choice');
    }

    private function balance(BankAccount $x): float
    {
        return round((float) $x->fresh()->balance(), 3);
    }

    private function spend(array $over = [])
    {
        return $this->post(route('admin.expenses.store'), $over + ['type' => 'إيجار', 'amount' => 50, 'status' => 'مدفوع', 'method' => 'تحويل بنكي']);
    }

    public function test_without_the_key_the_named_bank_is_ignored_and_the_primary_pays(): void
    {
        $this->spend(['bank_account_id' => $this->b->id])->assertSessionHasNoErrors();
        $this->assertNull(Expense::firstOrFail()->bank_account_id);
        $this->assertSame(-50.0, $this->balance($this->a));
        $this->assertSame(0.0, $this->balance($this->b));
    }

    public function test_as_shipped_the_policy_is_unavailable_so_a_row_or_the_old_raw_key_changes_nothing(): void
    {
        \App\Support\AccountingPolicies::fake(null);
        foreach (['outflow_bank_choice' => '1', \App\Support\AccountingPolicies::PREFIX.'outflow_bank_choice' => now()->startOfSecond()->format('Y-m-d\TH:i:sP')] as $key => $value) {
            \Illuminate\Support\Facades\DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value, 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->spend(['bank_account_id' => $this->b->id])->assertSessionHasNoErrors();

        $this->assertNull(Expense::firstOrFail()->bank_account_id);
        $this->assertSame(-50.0, $this->balance($this->a));
        $this->assertSame(0.0, $this->balance($this->b));
    }

    public function test_with_the_key_the_named_bank_pays_and_the_cash_row_carries_it(): void
    {
        $this->key();
        $this->spend(['bank_account_id' => $this->b->id])->assertSessionHasNoErrors();
        $this->assertSame(-50.0, $this->balance($this->b));
        $this->assertSame(0.0, $this->balance($this->a));
        $this->assertSame($this->b->id, Transaction::where('type', 'مصروف')->firstOrFail()->bank_account_id);
    }

    public function test_cash_never_takes_a_bank(): void
    {
        $this->key();
        $this->spend(['method' => 'نقدي', 'bank_account_id' => $this->b->id])->assertSessionHasNoErrors();
        $this->assertNull(Expense::firstOrFail()->bank_account_id);
        $this->assertSame(0.0, $this->balance($this->b));
    }

    public function test_another_shops_bank_is_refused(): void
    {
        $this->key();
        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        $theirs = BankAccount::create(['business_id' => $other->id, 'bank_name' => 'غريب', 'account_name' => 'x', 'opening_balance' => 0]);
        $this->spend(['bank_account_id' => $theirs->id])->assertSessionHasErrors('bank_account_id');
        $this->assertSame(0, Expense::count());
    }

    public function test_a_bill_paid_later_leaves_the_bank_chosen_at_payment(): void
    {
        $this->key();
        $this->spend(['status' => 'غير مدفوع'])->assertSessionHasNoErrors();
        $bill = Expense::firstOrFail();
        $this->post(route('admin.expenses.paid', $bill->id), ['method' => 'تحويل بنكي', 'bank_account_id' => $this->b->id])->assertSessionHasNoErrors();
        $this->assertSame(-50.0, $this->balance($this->b));
        $this->assertSame(0.0, $this->balance($this->a));
    }

    public function test_a_deleted_bank_is_never_replaced_silently_by_the_primary(): void
    {
        $this->key();
        $this->spend(['bank_account_id' => $this->b->id])->assertSessionHasNoErrors();
        $e = Expense::firstOrFail();
        BankAccount::whereKey($this->b->id)->delete();
        $this->expectException(\RuntimeException::class);
        Books::payingLeaf($e->fresh());
    }

    public function test_payroll_pays_from_the_chosen_bank_and_records_it(): void
    {
        $this->key();
        User::create(['business_id' => $this->shop->id, 'name' => 'سالم', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 300]);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();
        $line = PayrollLine::firstOrFail();

        $this->post(route('admin.payroll.pay', $run->id), [
            'lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $this->b->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(-300.0, $this->balance($this->b));
        $this->assertSame(0.0, $this->balance($this->a));
        $this->assertSame($this->b->id, PayrollPayment::firstOrFail()->bank_account_id);
    }

    private function approvedRun(): array
    {
        User::create(['business_id' => $this->shop->id, 'name' => 'سالم', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 300]);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();

        return [$run, PayrollLine::firstOrFail()];
    }

    public function test_payroll_refuses_another_shops_bank_and_moves_nothing(): void
    {
        $this->key();
        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        $theirs = BankAccount::create(['business_id' => $other->id, 'bank_name' => 'غريب', 'account_name' => 'x', 'opening_balance' => 0]);
        [$run, $line] = $this->approvedRun();

        $this->post(route('admin.payroll.pay', $run->id), [
            'lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $theirs->id,
        ])->assertSessionHasErrors('bank_account_id');

        $this->assertSame(0, PayrollPayment::count());
        $this->assertSame(0.0, $this->balance($this->a));
    }

    public function test_a_bank_without_a_ledger_leaf_is_refused_not_replaced_by_the_primary(): void
    {
        $this->key();
        [$run, $line] = $this->approvedRun();
        BankAccount::whereKey($this->b->id)->update(['account_id' => null]);

        $this->post(route('admin.payroll.pay', $run->id), [
            'lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $this->b->id,
        ]);

        $this->assertSame(0, PayrollPayment::count());
        $this->assertFalse((bool) $line->fresh()->paid);
        $this->assertSame(0.0, $this->balance($this->a));
    }

    public function test_a_double_submit_debits_the_chosen_bank_once(): void
    {
        $this->key();
        [$run, $line] = $this->approvedRun();
        $body = ['lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $this->b->id];
        $this->post(route('admin.payroll.pay', $run->id), $body);
        $this->post(route('admin.payroll.pay', $run->id), $body);

        $this->assertSame(-300.0, $this->balance($this->b));
        $this->assertSame(0.0, $this->balance($this->a));
        $this->assertSame(1, PayrollPayment::count());
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
