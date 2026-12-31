<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\EmployeeAdvance;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\PayrollDeduction;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\EmployeeAdvances;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/** كلُّ نوع خصمٍ بمعالجته (مفتاح by_type مطفأ افتراضيًا) وسلفةٌ تُصرف وتُستردّ دون إيراد (قراران 3 و4). */
class APayrollDeductionsPostByTheirTypeTest extends TestCase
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
        $this->get(route('admin.payroll.index'));
    }

    private function set(string $k, string $v): void
    {
        $this->policyOn($this->business->id, $k);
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

    public function test_an_installment_never_posts_as_income_whatever_the_key(): void
    {
        foreach ([null, 'by_type'] as $mode) {
            JournalEntry::query()->delete();
            JournalLine::query()->delete();
            PayrollRun::query()->each(fn ($r) => $r->lines()->each(fn ($l) => PayrollDeduction::where('payroll_line_id', $l->id)->delete()));
            PayrollLine::query()->delete();
            PayrollRun::query()->delete();
            EmployeeAdvance::query()->delete();
            foreach (['payroll_deduction_treatment', 'employee_advances_enabled'] as $key) {
                $this->policyOn($this->business->id, $key, false);
            }

            // السلفة تُنشأ مباشرةً (مصروفةً قبل أن يُقفل المفتاح) والمفتاح بعدها يتبدّل
            $adv = EmployeeAdvance::create(['business_id' => $this->business->id, 'user_id' => $this->emp->id, 'amount' => 100, 'granted_on' => now()->toDateString()]);
            if ($mode) {
                $this->set('payroll_deduction_treatment', $mode);
            }
            $this->approveWith([['type' => 'advance_installment', 'amount' => 20, 'employee_advance_id' => $adv->id]]);

            $this->assertSame(0.0, Ledger::account($this->business->id, 'other_income')->balance(), 'أقساط السلفة صارت إيرادًا في الوضع '.($mode ?? 'الافتراضي'));
            $this->assertSame(-20.0, Ledger::account($this->business->id, 'employee_advances')->balance(), 'تخفيض سلف الموظفين');
            $this->assertTrue(Ledger::trialBalance($this->business->id)['balanced']);
        }
    }

    public function test_an_advance_cannot_be_paid_out_without_the_proper_treatment(): void
    {
        $this->set('employee_advances_enabled', '1');
        $this->expectException(RuntimeException::class);
        EmployeeAdvances::grant($this->business->id, $this->emp->id, 100, now()->toDateString());
    }

    public function test_approval_refuses_installments_that_exceed_an_advance_after_the_fact(): void
    {
        $adv = EmployeeAdvance::create(['business_id' => $this->business->id, 'user_id' => $this->emp->id, 'amount' => 30, 'granted_on' => now()->toDateString()]);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'advance_installment', 'amount' => 25, 'employee_advance_id' => $adv->id]],
        ])->assertSessionHasNoErrors();
        // اعتُمد قسطٌ آخر من مسيرةٍ أخرى بعد حفظ هذا: الرصيد لم يعد يكفي
        $other = PayrollRun::create(['business_id' => $this->business->id, 'number' => 'PR-X', 'period' => now()->subMonthNoOverflow()->startOfMonth()->toDateString(), 'status' => 'معتمدة']);
        $ol = PayrollLine::create(['payroll_run_id' => $other->id, 'user_id' => $this->emp->id, 'employee_name' => 'سالم', 'basic' => 100, 'allowances' => 0, 'overtime' => 0, 'deductions' => 20, 'net' => 80]);
        PayrollDeduction::create(['business_id' => $this->business->id, 'payroll_line_id' => $ol->id, 'type' => 'advance_installment', 'amount' => 20, 'employee_advance_id' => $adv->id]);

        $this->post(route('admin.payroll.approve', PayrollRun::where('number', '!=', 'PR-X')->first()->id));

        $this->assertSame('مسودة', PayrollRun::where('number', '!=', 'PR-X')->first()->status, 'اعتُمدت مسيرةٌ تتجاوز أقساطُها رصيد السلفة');
        $this->assertSame(0, JournalEntry::count());
    }

    public function test_a_line_edit_after_approval_is_refused_and_leaves_items_alone(): void
    {
        $this->approveWith([['type' => 'penalty', 'amount' => 10]]);
        $line = PayrollLine::first();

        $this->put(route('admin.payroll.lines.update', $line->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'penalty', 'amount' => 99]],
        ]);

        $this->assertSame(10.0, (float) PayrollDeduction::where('payroll_line_id', $line->id)->sum('amount'));
        $this->assertSame(10.0, (float) $line->fresh()->deductions);
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
