<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** من غادر في منتصف الشهر يسقط من المسيرة المفتوحة — فيُضاف سطرُه بيد المسؤول (المغادر يسقط). */
class APayrollRunCanTakeALeaverAsALineTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $leaver;

    protected function setUp(): void
    {
        parent::setUp();
        $this->business = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('p'), 'role' => 'admin', 'status' => 'نشط', 'basic_salary' => 0, 'allowances' => 0]);
        User::create(['business_id' => $this->business->id, 'name' => 'سالم', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 300, 'allowances' => 0]);
        $this->leaver = User::create(['business_id' => $this->business->id, 'name' => 'ريم', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'غير نشط', 'basic_salary' => 200, 'allowances' => 0]);
        $this->actingAs($owner);
        $this->get(route('admin.payroll.index'));
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
    }

    private function add(array $over = [])
    {
        return $this->post(route('admin.payroll.lines.add', PayrollRun::first()->id), array_merge([
            'user_id' => $this->leaver->id, 'basic' => 100, 'allowances' => 0, 'overtime' => 0,
        ], $over));
    }

    public function test_a_leaver_is_not_in_the_opened_run_but_can_be_added(): void
    {
        $this->assertSame(1, PayrollLine::count());

        $this->add()->assertSessionHasNoErrors();

        $run = PayrollRun::first()->fresh();
        $this->assertSame(2, PayrollLine::count());
        $this->assertSame(400.0, (float) $run->gross, '300 + 100 لنصف شهرٍ عمله');
        $this->assertSame(100.0, (float) PayrollLine::where('user_id', $this->leaver->id)->value('net'));
    }

    public function test_the_same_employee_is_not_added_twice(): void
    {
        $this->add()->assertSessionHasNoErrors();
        $this->add()->assertSessionHasErrors('user_id');
        $this->assertSame(2, PayrollLine::count());
    }

    public function test_an_empty_line_and_a_foreign_employee_are_refused(): void
    {
        $this->add(['basic' => 0])->assertSessionHasErrors('basic');

        $other = Business::create(['name' => 'غيري', 'type' => 'عام', 'status' => 'نشط']);
        $x = User::create(['business_id' => $other->id, 'name' => 'غريب', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 100, 'allowances' => 0]);
        $this->add(['user_id' => $x->id])->assertSessionHasErrors('user_id');
        $this->assertSame(1, PayrollLine::count());
    }

    public function test_an_approved_run_takes_no_new_line(): void
    {
        $this->post(route('admin.payroll.approve', PayrollRun::first()->id));
        $this->add();
        $this->assertSame(1, PayrollLine::count());
    }

    public function test_the_page_lists_who_can_be_added(): void
    {
        $this->get(route('admin.payroll.index'))->assertInertia(fn ($page) => $page
            // المالك بلا راتب وريم مغادرة: كلاهما بلا سطر، ولا يظهر سالم لأنّ له سطرًا
            ->has('current.addable', 2)
            ->where('current.addable.1.name', 'ريم')
            ->where('current.addable.1.status', 'غير نشط')
        );
    }
}
