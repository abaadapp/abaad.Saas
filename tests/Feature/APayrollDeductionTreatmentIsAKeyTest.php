<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * معالجة خصومات الرواتب مفتاحٌ لكل متجر، مطفأ افتراضيًا (قرار 3).
 * الغياب = السلوك القائم (إيراد آخر). `reduce_salaries` = تخفيض مصروف الرواتب.
 */
class APayrollDeductionTreatmentIsAKeyTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    protected function setUp(): void
    {
        parent::setUp();
        $this->business = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        $owner = User::create([
            'business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
            'basic_salary' => 0, 'allowances' => 0,
        ]);
        User::create([
            'business_id' => $this->business->id, 'name' => 'سالم', 'password' => bcrypt('password'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 300, 'allowances' => 0,
        ]);
        $this->actingAs($owner);
        $this->get(route('admin.payroll.index'));
    }

    private function approveWithDeduction50(): void
    {
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'deductions' => 50,
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));
    }

    public function test_without_the_key_a_deduction_stays_other_income(): void
    {
        $this->approveWithDeduction50();
        $b = $this->business->id;

        $this->assertSame(300.0, Ledger::account($b, 'salaries')->balance());
        $this->assertSame(50.0, Ledger::account($b, 'other_income')->balance());
        $this->assertSame(250.0, Ledger::account($b, 'salaries_payable')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
    }

    public function test_with_the_key_a_deduction_lowers_the_salaries_expense(): void
    {
        Setting::create(['business_id' => $this->business->id, 'key' => 'payroll_deduction_treatment', 'value' => 'reduce_salaries']);
        $this->approveWithDeduction50();
        $b = $this->business->id;

        $this->assertSame(250.0, Ledger::account($b, 'salaries')->balance());
        $this->assertSame(0.0, Ledger::account($b, 'other_income')->balance());
        $this->assertSame(250.0, Ledger::account($b, 'salaries_payable')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
    }

    public function test_an_unknown_value_falls_back_to_the_existing_behaviour(): void
    {
        Setting::create(['business_id' => $this->business->id, 'key' => 'payroll_deduction_treatment', 'value' => 'anything']);
        $this->approveWithDeduction50();

        $this->assertSame(50.0, Ledger::account($this->business->id, 'other_income')->balance());
    }
}
