<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * معالجة خصومات الرواتب سياسةٌ في السجلّ لكل متجر، مطفأةٌ وغيرُ متاحةٍ كما تُشحن (قرار 3).
 * مطفأةً = السلوك القائم (إيراد آخر 4800). مشغّلةً = غيابٌ وتأخير يخفّضان مصروف الرواتب.
 */
class APayrollDeductionTreatmentIsAKeyTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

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

    public function test_with_the_policy_an_untyped_deduction_still_stays_other_income(): void
    {
        // «بلا بنود» (خصمٌ مجمَّع) لا نوعَ له: يبقى إيرادًا آخر ولو شُغّلت السياسة — لا يُعاد تفسيرُه غيابًا
        $this->policyOn($this->business->id, 'payroll_deduction_treatment');
        $this->approveWithDeduction50();
        $b = $this->business->id;

        $this->assertSame(300.0, Ledger::account($b, 'salaries')->balance());
        $this->assertSame(50.0, Ledger::account($b, 'other_income')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
    }

    public function test_with_the_policy_an_absence_item_lowers_the_salaries_expense(): void
    {
        $this->policyOn($this->business->id, 'payroll_deduction_treatment');
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'absence', 'amount' => 50]],
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));
        $b = $this->business->id;

        $this->assertSame(250.0, Ledger::account($b, 'salaries')->balance());
        $this->assertSame(0.0, Ledger::account($b, 'other_income')->balance());
        $this->assertSame(250.0, Ledger::account($b, 'salaries_payable')->balance());
        $this->assertTrue(Ledger::trialBalance($b)['balanced']);
    }

    public function test_a_raw_settings_row_or_a_policy_row_in_the_shipped_registry_changes_nothing(): void
    {
        // كما يُشحن السجلّ: السياسةُ غيرُ متاحة. الصفُّ الخام القديم لا يُقرأ، وصفُّ السياسة لا يفعل شيئًا
        AccountingPolicies::fake(null);
        $b = $this->business->id;
        foreach ([
            'payroll_deduction_treatment' => 'by_type',
            AccountingPolicies::PREFIX.'payroll_deduction_treatment' => now()->startOfSecond()->format('Y-m-d\TH:i:sP'),
        ] as $key => $value) {
            DB::table('settings')->insert(['business_id' => $b, 'key' => $key, 'value' => $value, 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'absence', 'amount' => 50]],
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));

        $this->assertSame(300.0, Ledger::account($b, 'salaries')->balance());
        $this->assertSame(50.0, Ledger::account($b, 'other_income')->balance());
    }

    public function test_the_platform_kill_switch_turns_the_policy_off(): void
    {
        $b = $this->business->id;
        $this->policyOn($b, 'payroll_deduction_treatment');
        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.'payroll_deduction_treatment', 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'absence', 'amount' => 50]],
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));

        $this->assertSame(50.0, Ledger::account($b, 'other_income')->balance());
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
