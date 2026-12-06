<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\EmployeeAdvance;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/** صفحة السلف: لا صرف قبل المفتاح، وصرفٌ بقيد صحيح بعده، وأرصدةٌ تُقرأ منها (قرار 4). */
class AnEmployeeAdvanceIsPaidOutAndFollowedOnItsOwnPageTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $business;

    private User $emp;

    protected function setUp(): void
    {
        parent::setUp();
        $this->business = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('p'), 'role' => 'admin', 'status' => 'نشط', 'basic_salary' => 0, 'allowances' => 0]);
        $this->emp = User::create(['business_id' => $this->business->id, 'name' => 'سالم', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 300, 'allowances' => 0]);
        $this->actingAs($owner);
        $this->get(route('admin.payroll.advances'));
    }

    private function grant(float $amount = 100)
    {
        return $this->post(route('admin.payroll.advances.store'), [
            'user_id' => $this->emp->id, 'amount' => $amount, 'granted_on' => now()->toDateString(),
        ]);
    }

    private function turnOn(): void
    {
        foreach (['payroll_deduction_treatment', 'employee_advances_enabled'] as $key) {
            $this->policyOn($this->business->id, $key);
        }
    }

    public function test_nothing_is_paid_out_while_the_keys_are_off(): void
    {
        $this->grant()->assertSessionHas('toast.type', 'danger');
        $this->assertSame(0, EmployeeAdvance::count());
        $this->assertSame(0.0, Ledger::account($this->business->id, 'employee_advances')?->balance() ?? 0.0);
    }

    public function test_one_key_without_the_other_is_still_refused(): void
    {
        $this->policyOn($this->business->id, 'employee_advances_enabled');
        $this->grant()->assertSessionHas('toast.type', 'danger');
        $this->assertSame(0, EmployeeAdvance::count());
    }

    public function test_with_both_keys_the_advance_posts_debit_advances_credit_cash(): void
    {
        $this->turnOn();
        $this->grant(100)->assertSessionHas('toast.type', 'success');

        $b = $this->business->id;
        $this->assertSame(100.0, Ledger::account($b, 'employee_advances')->balance());
        $this->assertSame(-100.0, Ledger::account($b, 'cash')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
    }

    public function test_the_page_shows_balance_and_whether_it_is_enabled(): void
    {
        $this->get(route('admin.payroll.advances'))->assertInertia(fn ($p) => $p->where('enabled', false)->has('advances', 0));

        $this->turnOn();
        $this->grant(100);
        $this->get(route('admin.payroll.advances'))->assertInertia(fn ($p) => $p
            ->where('enabled', true)->where('advances.0.amount', 100)->where('advances.0.left', 100)->where('advances.0.repaid', 0));
    }

    public function test_a_cashier_cannot_pay_out_an_advance(): void
    {
        $this->turnOn();
        $this->actingAs($this->emp)->post(route('admin.payroll.advances.store'), [
            'user_id' => $this->emp->id, 'amount' => 10, 'granted_on' => now()->toDateString(),
        ])->assertForbidden();
        $this->assertSame(0, EmployeeAdvance::count());
    }

    public function test_a_foreign_employee_is_refused(): void
    {
        $this->turnOn();
        $other = Business::create(['name' => 'غيري', 'type' => 'عام', 'status' => 'نشط']);
        $x = User::create(['business_id' => $other->id, 'name' => 'غريب', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 100, 'allowances' => 0]);
        $this->post(route('admin.payroll.advances.store'), ['user_id' => $x->id, 'amount' => 10, 'granted_on' => now()->toDateString()])
            ->assertSessionHasErrors('user_id');
        $this->assertSame(0, EmployeeAdvance::count());
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
