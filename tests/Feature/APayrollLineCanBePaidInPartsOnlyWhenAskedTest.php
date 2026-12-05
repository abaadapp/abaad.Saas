<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalLine;
use App\Models\PayrollLine;
use App\Models\PayrollPayment;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * الصرف الجزئي للراتب: بمفتاح `payroll_part_payment` (مطفأ افتراضًا) يُصرف جزءٌ من راتب السطر ويبقى الباقي ينتظر.
 * وبلا المفتاح يُصرف المتبقّي كلُّه كما كان.
 */
class APayrollLineCanBePaidInPartsOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private PayrollLine $salem;

    private PayrollLine $reem;

    private PayrollRun $run;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        foreach ([['سالم', 300], ['ريم', 400]] as [$n, $sal]) {
            User::create(['business_id' => $this->shop->id, 'name' => $n, 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => $sal]);
        }
        $this->actingAs($owner);
        Ledger::seedChart($this->shop->id);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $this->run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $this->run->id))->assertSessionHasNoErrors();
        $this->salem = PayrollLine::where('employee_name', 'سالم')->firstOrFail();
        $this->reem = PayrollLine::where('employee_name', 'ريم')->firstOrFail();
    }

    private function key(): void
    {
        $this->policyOn($this->shop->id, 'payroll_part_payment');
    }

    private function pay(array $lines, array $amounts = [], string $from = 'cash')
    {
        return $this->post(route('admin.payroll.pay', $this->run->id), [
            'lines' => $lines, 'paid_at' => now()->toDateString(), 'from' => $from,
        ] + ($amounts ? ['amounts' => $amounts] : []));
    }

    private function net(string $key): float
    {
        $a = Account::where('business_id', $this->shop->id)->where('system_key', $key)->first();

        return $a ? round((float) JournalLine::where('account_id', $a->id)->sum('debit') - (float) JournalLine::where('account_id', $a->id)->sum('credit'), 3) : 0.0;
    }

    public function test_without_the_key_the_amounts_are_ignored_and_the_whole_net_is_paid(): void
    {
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasNoErrors();
        $this->assertTrue($this->salem->fresh()->paid);
        $this->assertSame(-300.0, $this->net('cash'));
    }

    public function test_with_the_key_a_part_is_paid_and_the_rest_waits(): void
    {
        $this->key();
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasNoErrors();

        $l = $this->salem->fresh();
        $this->assertFalse($l->paid);
        $this->assertEqualsWithDelta(100.0, (float) $l->paid_amount, 0.0001);
        $this->assertEqualsWithDelta(200.0, $l->remaining(), 0.0001);
        $this->assertSame(-100.0, $this->net('cash'));
        $this->assertSame(1, PayrollPayment::where('payroll_line_id', $l->id)->count());
        $this->assertSame('معتمدة', $this->run->fresh()->status, 'the run is not paid while a part waits');
    }

    public function test_the_rest_is_paid_later_and_the_run_closes_only_when_everything_is_paid(): void
    {
        $this->key();
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasNoErrors();
        $this->pay([$this->salem->id, $this->reem->id])->assertSessionHasNoErrors(); // بلا مبلغ = المتبقّي كلُّه

        $this->assertTrue($this->salem->fresh()->paid);
        $this->assertTrue($this->reem->fresh()->paid);
        $this->assertEqualsWithDelta(300.0, (float) $this->salem->fresh()->paid_amount, 0.0001);
        $this->assertSame(-700.0, $this->net('cash'));
        $this->assertSame(0.0, $this->net('salaries_payable'), 'the whole payable is cleared, no more and no less');
        $this->assertSame('مصروفة', $this->run->fresh()->status);
    }

    public function test_an_amount_above_the_remainder_is_refused_and_nothing_is_written(): void
    {
        $this->key();
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasNoErrors();
        $this->pay([$this->salem->id], [$this->salem->id => 250])->assertSessionHasErrors('lines');

        $this->assertEqualsWithDelta(100.0, (float) $this->salem->fresh()->paid_amount, 0.0001);
        $this->assertSame(-100.0, $this->net('cash'));
        $this->assertSame(1, PayrollPayment::count());
    }

    public function test_the_same_part_clicked_twice_is_not_paid_twice(): void
    {
        $this->key();
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasNoErrors();
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasErrors('lines');
        $this->assertEqualsWithDelta(100.0, (float) $this->salem->fresh()->paid_amount, 0.0001);
    }

    public function test_the_run_screen_remaining_counts_what_is_left_of_a_partly_paid_line(): void
    {
        $this->key();
        $this->pay([$this->salem->id], [$this->salem->id => 100])->assertSessionHasNoErrors();
        $this->assertEqualsWithDelta(600.0, \App\Http\Controllers\Admin\Payroll\PayrollRunController::unpaidNet($this->run->fresh()), 0.0001);
    }

    public function test_every_payment_has_its_entry_and_the_books_balance(): void
    {
        $this->key();
        $this->pay([$this->salem->id, $this->reem->id], [$this->salem->id => 120.5, $this->reem->id => 400], 'bank')->assertSessionHasNoErrors();
        $this->assertSame(2, PayrollPayment::whereNotNull('journal_entry_id')->count());
        $this->assertSame(0.0, round((float) JournalLine::sum('debit') - (float) JournalLine::sum('credit'), 3));
        $this->assertSame(-520.5, $this->net('bank'));
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
