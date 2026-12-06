<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\EmployeeAdvance;
use App\Models\PayrollDeduction;
use App\Models\PayrollLine;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** بنودُ الخصم: أنواعٌ متعددة للموظّف الواحد، مبلغٌ وسبب، وقسطُ السلفة مربوطٌ برصيدها (قرار 3 و4). */
class APayrollLineKeepsEachDeductionWithItsTypeTest extends TestCase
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
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
    }

    private function save(array $items): TestResponse
    {
        return $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => $items,
        ]);
    }

    private function advance(float $amount): EmployeeAdvance
    {
        return EmployeeAdvance::create(['business_id' => $this->business->id, 'user_id' => $this->emp->id,
            'amount' => $amount, 'granted_on' => now()->toDateString()]);
    }

    public function test_one_employee_can_carry_several_deductions_of_different_types(): void
    {
        $this->save([
            ['type' => 'absence', 'amount' => 30, 'reason' => 'يومان'],
            ['type' => 'lateness', 'amount' => 5, 'reason' => 'تأخّر'],
            ['type' => 'penalty', 'amount' => 10, 'reason' => 'مخالفة'],
        ])->assertSessionHasNoErrors();

        $line = PayrollLine::first();
        $this->assertSame(3, PayrollDeduction::count());
        $this->assertSame(45.0, (float) $line->deductions);
        $this->assertSame(255.0, (float) $line->net);
        $this->assertSame('يومان', PayrollDeduction::where('type', 'absence')->value('reason'));
    }

    public function test_an_installment_cannot_exceed_the_advance_balance_nor_repeat(): void
    {
        $a = $this->advance(100);

        $this->save([['type' => 'advance_installment', 'amount' => 120, 'employee_advance_id' => $a->id]])
            ->assertSessionHasErrors('items.0.amount');
        $this->assertSame(0, PayrollDeduction::count());

        $this->save([
            ['type' => 'advance_installment', 'amount' => 40, 'employee_advance_id' => $a->id],
            ['type' => 'advance_installment', 'amount' => 40, 'employee_advance_id' => $a->id],
        ])->assertSessionHasErrors('items.1.amount');

        $this->save([['type' => 'advance_installment', 'amount' => 40, 'employee_advance_id' => $a->id]])
            ->assertSessionHasNoErrors();
        $this->assertSame(60.0, $a->fresh()->reserved());
    }

    public function test_an_advance_of_another_employee_is_refused(): void
    {
        $other = User::create(['business_id' => $this->business->id, 'name' => 'ريم', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 100, 'allowances' => 0]);
        $a = EmployeeAdvance::create(['business_id' => $this->business->id, 'user_id' => $other->id,
            'amount' => 100, 'granted_on' => now()->toDateString()]);

        $this->save([['type' => 'advance_installment', 'amount' => 10, 'employee_advance_id' => $a->id]])
            ->assertSessionHasErrors('items.0.employee_advance_id');
    }

    public function test_the_old_single_field_still_works_and_clears_stale_items(): void
    {
        $this->save([['type' => 'absence', 'amount' => 30]])->assertSessionHasNoErrors();

        $this->put(route('admin.payroll.lines.update', PayrollLine::first()->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'deductions' => 50,
        ])->assertSessionHasNoErrors();

        $this->assertSame(50.0, (float) PayrollLine::first()->deductions);
        $this->assertSame(0, PayrollDeduction::count());
    }

    public function test_deductions_over_the_pay_are_still_refused_with_items(): void
    {
        $this->save([['type' => 'penalty', 'amount' => 500]])->assertSessionHasErrors('deductions');
        $this->assertSame(0, PayrollDeduction::count());
    }

    public function test_the_page_hands_the_items_and_each_advance_balance_to_the_form(): void
    {
        $a = $this->advance(100);
        $this->save([['type' => 'advance_installment', 'amount' => 40, 'employee_advance_id' => $a->id, 'reason' => 'قسط 1']])
            ->assertSessionHasNoErrors();

        $this->get(route('admin.payroll.index'))->assertInertia(fn ($page) => $page
            ->where('current.lines.0.items.0.type', 'advance_installment')
            ->where('current.lines.0.items.0.reason', 'قسط 1')
            // رصيدُ التعديل يستثني قسطَ السطر نفسِه: يظهر 100 لا 60 كي لا يُحجَب قسطٌ صحيح
            ->where('current.lines.0.advances.0.left', 100)
        );
    }
}
