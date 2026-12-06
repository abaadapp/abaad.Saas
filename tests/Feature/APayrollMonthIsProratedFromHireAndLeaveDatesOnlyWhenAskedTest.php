<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\PayrollDraft;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * تواريخ التوظيف: لا تُقرأ إلا بمفتاح `payroll_proration` (مطفأ افتراضًا). وبلا مفتاح تبقى المسيرة كما كانت.
 */
class APayrollMonthIsProratedFromHireAndLeaveDatesOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private Carbon $period;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->period = Carbon::create(2026, 11, 1); // 30 يومًا
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'محل ورود', 'owner_name' => 'م', 'phone' => '+96890000000', 'status' => 'نشط']);
    }

    private function staff(string $name, array $over = []): User
    {
        return User::create($over + ['business_id' => $this->shop->id, 'name' => $name, 'email' => uniqid().'@x.om',
            'password' => bcrypt('x'), 'role' => 'staff', 'status' => 'نشط', 'basic_salary' => 300, 'allowances' => 60]);
    }

    private function open(): PayrollRun
    {
        return PayrollDraft::open($this->shop->id, $this->period, null);
    }

    private function key(): void
    {
        $this->policyOn($this->shop->id, 'payroll_proration');
    }

    public function test_without_the_key_the_dates_are_ignored_and_pay_is_full(): void
    {
        $this->staff('جديد', ['hired_on' => '2026-11-16']);
        $this->staff('مغادر', ['status' => 'غير نشط', 'left_on' => '2026-11-10']);
        $run = $this->open();
        $this->assertSame(1, $run->lines()->count(), 'the inactive leaver is not included as before');
        $this->assertEqualsWithDelta(360.0, (float) $run->net, 0.001);
        $this->assertNull($run->lines()->first()->notes);
    }

    public function test_with_the_key_a_mid_month_hire_gets_a_calendar_days_share(): void
    {
        $this->key();
        $this->staff('جديد', ['hired_on' => '2026-11-16']); // 15 من 30
        $run = $this->open();
        $line = $run->lines()->first();
        $this->assertEqualsWithDelta(150.0, (float) $line->basic, 0.001);
        $this->assertEqualsWithDelta(30.0, (float) $line->allowances, 0.001);
        $this->assertEqualsWithDelta(180.0, (float) $line->net, 0.001);
        $this->assertStringContainsString('15', (string) $line->notes);
    }

    public function test_with_the_key_a_leaver_marked_inactive_still_appears_for_the_days_worked(): void
    {
        $this->key();
        $this->staff('مغادر', ['status' => 'غير نشط', 'left_on' => '2026-11-10']); // 10 من 30
        $run = $this->open();
        $this->assertSame(1, $run->lines()->count());
        $this->assertEqualsWithDelta(120.0, (float) $run->net, 0.001);
    }

    public function test_with_the_key_someone_who_left_before_or_was_hired_after_the_month_has_no_line(): void
    {
        $this->key();
        $this->staff('غادر قبل', ['status' => 'غير نشط', 'left_on' => '2026-10-31']);
        $this->staff('يُعيَّن بعد', ['hired_on' => '2026-12-01']);
        $this->staff('كامل');
        $run = $this->open();
        $this->assertSame(1, $run->lines()->count());
        $this->assertEqualsWithDelta(360.0, (float) $run->net, 0.001);
    }

    public function test_a_hire_and_a_leave_in_the_same_month_count_the_days_between(): void
    {
        $this->key();
        $e = $this->staff('قصير', ['hired_on' => '2026-11-11', 'left_on' => '2026-11-20']); // 10 أيام
        [$share, $days, $total] = PayrollDraft::share($e->refresh(), $this->period);
        $this->assertSame([10, 30], [$days, $total]);
        $this->assertEqualsWithDelta(10 / 30, $share, 1e-9);
    }

    public function test_the_owner_saves_both_dates_from_the_employee_form_and_a_bad_order_is_refused(): void
    {
        $owner = User::create(['business_id' => $this->shop->id, 'name' => 'مالك', 'email' => 'o@x.om', 'password' => bcrypt('password12345'),
            'role' => 'admin', 'status' => 'نشط']);
        $e = $this->staff('موظف', ['job_title' => 'كاشير', 'role' => 'cashier']);

        $this->actingAs($owner)->put(route('admin.employees.update', $e->id), [
            'name' => 'موظف', 'job_title' => 'كاشير', 'hired_on' => '2026-11-16', 'left_on' => '',
        ])->assertSessionHasNoErrors();
        $e->refresh();
        $this->assertSame('2026-11-16', $e->hired_on->format('Y-m-d'));
        $this->assertNull($e->left_on);

        $this->actingAs($owner)->put(route('admin.employees.update', $e->id), [
            'name' => 'موظف', 'job_title' => 'كاشير', 'hired_on' => '2026-11-16', 'left_on' => '2026-11-01',
        ])->assertSessionHasErrors('left_on');
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
