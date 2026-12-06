<?php

namespace Tests\Feature;

use App\Models\JournalEntry;
use App\Models\PayrollDeduction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsAPayrollShop;
use Tests\TestCase;

/**
 * الجزاء الإداريّ (م63/م65 وقرار 618/2024): مفتاحٌ مطفأ؛ مشغّلًا يُقيَّد التزامًا مؤقّتًا 2230 لا إيرادًا 4800،
 * ولا يُحفظ بلا إخطارٍ كتابيّ وسماعٍ وأيامٍ (≤ 5)، والأساسُ الأجرُ الأساسي.
 */
class APenaltyIsATemporaryLiabilityWithItsMandatoryFieldsOnlyWhenAskedTest extends TestCase
{
    use BuildsAPayrollShop, RefreshDatabase;

    private const PERIOD = '2026-04'; // 30 يومًا: يومُ الأساسي 300 = 10.000

    private $e;

    private $run;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildShop();
        $this->e = $this->employee('سالم', 300, 100);
        $this->run = $this->openRun(self::PERIOD);
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }

    private function save(array $item)
    {
        return $this->put(route('admin.payroll.lines.update', $this->lineOf($this->run, $this->e)->id), [
            'basic' => 300, 'allowances' => 100, 'overtime' => 0, 'items' => [$item],
        ]);
    }

    private function full(array $over = []): array
    {
        return $over + ['type' => 'penalty', 'amount' => 20, 'penalty_notice_on' => '2026-04-10', 'penalty_hearing_on' => '2026-04-12', 'penalty_days' => 2];
    }

    public function test_a_valid_penalty_is_credited_to_the_liability_not_to_other_income(): void
    {
        $this->policyOn($this->business->id, 'payroll_penalty_liability');
        $this->save($this->full())->assertSessionHasNoErrors();
        $this->approve($this->run)->assertSessionHasNoErrors();

        $this->assertSame([
            'penalties_held' => ['d' => '0.000', 'c' => '20.000'],
            'salaries' => ['d' => '400.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '380.000'],
        ], $this->entryOf($this->run));
        $this->assertSame('20.000', $this->lineOf($this->run, $this->e)->penalty_held);
        $this->assertBalanced();
    }

    public function test_the_other_deductions_keep_their_treatment_beside_a_penalty(): void
    {
        $this->policyOn($this->business->id, 'payroll_penalty_liability');
        $this->policyOn($this->business->id, 'payroll_deduction_treatment');
        $this->put(route('admin.payroll.lines.update', $this->lineOf($this->run, $this->e)->id), [
            'basic' => 300, 'allowances' => 100, 'overtime' => 0,
            'items' => [$this->full(['amount' => 10, 'penalty_days' => 1]), ['type' => 'absence', 'amount' => 30], ['type' => 'other', 'amount' => 5]],
        ])->assertSessionHasNoErrors();
        $this->approve($this->run);

        $this->assertSame([
            'other_income' => ['d' => '0.000', 'c' => '5.000'],
            'penalties_held' => ['d' => '0.000', 'c' => '10.000'],
            'salaries' => ['d' => '370.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '355.000'],
        ], $this->entryOf($this->run));
        $this->assertBalanced();
    }

    public function test_the_mandatory_fields_and_the_cap_are_enforced_with_arabic_names(): void
    {
        $this->policyOn($this->business->id, 'payroll_penalty_liability');

        $r = $this->save($this->full(['penalty_notice_on' => null]));
        $r->assertSessionHasErrors('items.0.penalty_notice_on');
        $this->assertStringContainsString('تاريخ الإخطار', session('errors')->first('items.0.penalty_notice_on'));
        $this->save($this->full(['penalty_hearing_on' => null]))->assertSessionHasErrors('items.0.penalty_hearing_on');
        $this->save($this->full(['penalty_days' => null]))->assertSessionHasErrors('items.0.penalty_days');
        $this->save($this->full(['penalty_days' => 6, 'amount' => 20]))->assertSessionHasErrors('items.0.penalty_days');
        $this->save($this->full(['penalty_hearing_on' => '2026-04-09']))->assertSessionHasErrors('items.0.penalty_hearing_on');
        // يومان × 10 = 20 : 20.001 أكبر
        $this->save($this->full(['amount' => 20.001]))->assertSessionHasErrors('items.0.amount');
        $this->assertSame(0, PayrollDeduction::count());
        // الحدّ الأقصى 5 أيام × 10 = 50 يمرّ
        $this->save($this->full(['amount' => 50, 'penalty_days' => 5]))->assertSessionHasNoErrors();
    }

    public function test_the_five_day_cap_is_per_line_across_penalty_items(): void
    {
        $this->policyOn($this->business->id, 'payroll_penalty_liability');
        $this->put(route('admin.payroll.lines.update', $this->lineOf($this->run, $this->e)->id), [
            'basic' => 300, 'allowances' => 100, 'overtime' => 0,
            'items' => [$this->full(['penalty_days' => 3, 'amount' => 30]), $this->full(['penalty_days' => 3, 'amount' => 30])],
        ])->assertSessionHasErrors('items.1.penalty_days');
    }

    public function test_the_base_is_the_basic_not_the_allowances(): void
    {
        $this->policyOn($this->business->id, 'payroll_penalty_liability');
        // الشامل 400 → يوم 13.333؛ الأساسي 300 → يوم 10 : 2 يوم = 20 لا 26.667
        $this->save($this->full(['amount' => 26]))->assertSessionHasErrors('items.0.amount');
    }

    public function test_with_the_key_off_a_penalty_is_other_income_as_before_and_the_fields_are_not_required(): void
    {
        $this->save(['type' => 'penalty', 'amount' => 25])->assertSessionHasNoErrors();
        $this->approve($this->run);

        $this->assertSame([
            'other_income' => ['d' => '0.000', 'c' => '25.000'],
            'salaries' => ['d' => '400.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '375.000'],
        ], $this->entryOf($this->run));
        $this->assertNull($this->lineOf($this->run, $this->e)->penalty_held);
        $this->assertBalanced();
    }

    public function test_an_item_saved_before_the_key_was_on_does_not_slip_through_approval(): void
    {
        $this->save(['type' => 'penalty', 'amount' => 25])->assertSessionHasNoErrors();
        $this->policyOn($this->business->id, 'payroll_penalty_liability');

        $this->approve($this->run)->assertSessionHasErrors('approve');
        $this->assertStringContainsString('سالم', session('errors')->first('approve'));
        $this->assertSame('مسودة', $this->run->fresh()->status);
        $this->assertSame(0, JournalEntry::count());
    }

    public function test_absence_reduces_salary_expense_not_other_income_under_by_type(): void
    {
        $this->policyOn($this->business->id, 'payroll_deduction_treatment');
        $this->save(['type' => 'absence', 'amount' => 30])->assertSessionHasNoErrors();
        $this->approve($this->run);

        $this->assertSame([
            'salaries' => ['d' => '370.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '370.000'],
        ], $this->entryOf($this->run));
    }
}
