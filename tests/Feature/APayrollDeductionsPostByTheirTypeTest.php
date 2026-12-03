<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\Setting;
use App\Models\User;
use App\Support\EmployeeAdvances;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

/** كلُّ نوع خصمٍ بمعالجته (مفتاح by_type مطفأ افتراضيًا) وسلفةٌ تُصرف وتُستردّ دون إيراد (قراران 3 و4). */
class APayrollDeductionsPostByTheirTypeTest extends TestCase
{
    use RefreshDatabase;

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
        $this->get(route('admin.payroll.index'));
    }

    private function set(string $k, string $v): void
    {
        Setting::create(['business_id' => $this->business->id, 'key' => $k, 'value' => $v]);
    }

    private function approveWith(array $items): void
    {
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => $items,
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));
    }

    public function test_each_type_posts_to_its_own_account(): void
    {
        $this->set('payroll_deduction_treatment', 'by_type');
        $this->set('employee_advances_enabled', '1');
        $adv = EmployeeAdvances::grant($this->business->id, $this->emp->id, 100, now()->toDateString());

        $this->approveWith([
            ['type' => 'absence', 'amount' => 30],
            ['type' => 'penalty', 'amount' => 10],
            ['type' => 'advance_installment', 'amount' => 20, 'employee_advance_id' => $adv->id],
        ]);
        $b = $this->business->id;

        $this->assertSame(270.0, Ledger::account($b, 'salaries')->balance(), 'الغياب يخفّض المصروف');
        $this->assertSame(10.0, Ledger::account($b, 'other_income')->balance(), 'الجزاء وحده إيراد');
        $this->assertSame(80.0, Ledger::account($b, 'employee_advances')->balance(), '100 صُرفت − 20 قسطًا');
        $this->assertSame(240.0, Ledger::account($b, 'salaries_payable')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
        $this->assertSame(80.0, $adv->fresh()->remaining());
    }

    public function test_without_the_key_the_types_are_kept_but_all_post_as_before(): void
    {
        $this->approveWith([['type' => 'absence', 'amount' => 30], ['type' => 'penalty', 'amount' => 10]]);
        $b = $this->business->id;

        $this->assertSame(300.0, Ledger::account($b, 'salaries')->balance());
        $this->assertSame(40.0, Ledger::account($b, 'other_income')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
    }

    public function test_an_advance_cannot_be_granted_while_the_key_is_off(): void
    {
        $this->expectException(RuntimeException::class);
        EmployeeAdvances::grant($this->business->id, $this->emp->id, 100, now()->toDateString());
    }

    public function test_a_legacy_run_without_items_posts_as_other_income_under_by_type(): void
    {
        $this->set('payroll_deduction_treatment', 'by_type');
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'deductions' => 50,
        ]);
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));

        $this->assertSame(50.0, Ledger::account($this->business->id, 'other_income')->balance());
        $this->assertTrue(Ledger::trialBalance($this->business->id)['balanced']);
    }
}
