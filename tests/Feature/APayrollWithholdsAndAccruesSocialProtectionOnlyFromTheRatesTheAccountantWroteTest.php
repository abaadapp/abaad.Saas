<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\SocialProtectionRate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsAPayrollShop;
use Tests\TestCase;

/**
 * الحماية الاجتماعية: النسبُ والسقوفُ والتواريخ صفوفٌ يكتبها المحاسب — لا شيء منها في الكود.
 * مفتاحٌ مطفأ؛ وبلا صفوفٍ سارية لا يُقيَّد ولا يُحجز شيء.
 */
class APayrollWithholdsAndAccruesSocialProtectionOnlyFromTheRatesTheAccountantWroteTest extends TestCase
{
    use BuildsAPayrollShop, RefreshDatabase;

    private const PERIOD = '2026-04'; // آخر يومٍ فيه 2026-04-30

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildShop();
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }

    private function rate(string $branch, string $party, string $pct, ?string $ceiling, string $from, ?string $to = null, string $basis = 'gross'): SocialProtectionRate
    {
        return SocialProtectionRate::create([
            'business_id' => $this->business->id, 'branch_code' => $branch, 'party' => $party, 'rate_percent' => $pct,
            'ceiling' => $ceiling, 'wage_basis' => $basis, 'effective_from' => $from, 'effective_to' => $to,
        ]);
    }

    public function test_rows_effective_on_the_last_day_with_a_ceiling_post_the_exact_entry(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        // سقفٌ لفرع كبار السن وحده؛ أمان وظيفي بلا سقف
        $this->rate('old_age', 'employer', '11.000', '3000.000', '2026-01-01');
        $this->rate('old_age', 'employee', '7.500', '3000.000', '2026-01-01');
        $this->rate('job_security', 'employer', '0.500', null, '2026-01-01');
        $this->rate('job_security', 'employee', '0.500', null, '2026-01-01');
        // لا تسري على نيسان: بدأت بعد آخره / انتهت قبله
        $this->rate('sickness', 'employer', '1.000', null, '2026-05-01');
        $this->rate('old_age', 'employer', '99.000', '1.000', '2025-01-01', '2025-12-31');
        // وصفٌّ ينتهي في آخر يوم من الشهر يسري عليه
        $this->rate('maternity', 'employer', '1.000', null, '2026-01-01', '2026-04-30');

        $e = $this->employee('عامل', 4000, 500, ['social_protection_covered' => true]);
        $plain = $this->employee('غير مشمول', 1000);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run)->assertSessionHasNoErrors();

        // الأجر 4500: كبار السن 11% × min(4500,3000)=330 ؛ أمان وظيفي 0.5% × 4500 = 22.5 ؛ أمومة 1% × 4500 = 45
        // صاحب العمل = 330 + 22.5 + 45 = 397.5 ؛ الموظف = 7.5% × 3000 + 0.5% × 4500 = 225 + 22.5 = 247.5
        $this->assertSame([
            'salaries' => ['d' => '5500.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '5252.500'],
            'social_protection_expense' => ['d' => '397.500', 'c' => '0.000'],
            'social_protection_payable' => ['d' => '0.000', 'c' => '645.000'],
        ], $this->entryOf($run));

        $line = $this->lineOf($run, $e);
        $this->assertSame(['397.500', '247.500', '4252.500'], [$line->sp_employer, $line->sp_employee, $line->net]);
        $this->assertSame(['0.000', '0.000', '1000.000'], [$this->lineOf($run, $plain)->sp_employer, $this->lineOf($run, $plain)->sp_employee, $this->lineOf($run, $plain)->net]);
        $this->assertSame('5252.500', $run->fresh()->net, 'صافي المسيرة ينقص بحجز الموظف');
        $this->assertBalanced();
    }

    public function test_a_basic_only_row_uses_the_basic_wage(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        $this->rate('provident', 'employer', '9.000', null, '2026-01-01', null, 'basic');
        $e = $this->employee('غير عماني', 1000, 200, ['social_protection_covered' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run);

        $this->assertSame('90.000', $this->lineOf($run, $e)->sp_employer);
    }

    public function test_with_no_rows_nothing_is_posted_and_nothing_withheld(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        $e = $this->employee('عامل', 4000, 500, ['social_protection_covered' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->get(route('admin.payroll.index', ['run' => $run->id]))->assertInertia(fn ($p) => $p
            ->where('current.compliance.social_protection_rates', 0)->where('current.compliance.social_protection', true));
        $this->approve($run);

        $this->assertSame([
            'salaries' => ['d' => '4500.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '4500.000'],
        ], $this->entryOf($run));
        $this->assertSame(['0.000', '0.000', '4500.000'], [$this->lineOf($run, $e)->sp_employer, $this->lineOf($run, $e)->sp_employee, $this->lineOf($run, $e)->net]);
        $this->assertBalanced();
    }

    public function test_with_the_key_off_the_entry_is_the_same_as_before_even_with_rows(): void
    {
        $this->rate('old_age', 'employer', '11.000', '3000.000', '2026-01-01');
        $this->rate('old_age', 'employee', '7.500', '3000.000', '2026-01-01');
        $e = $this->employee('عامل', 4000, 500, ['social_protection_covered' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run);

        $this->assertSame([
            'salaries' => ['d' => '4500.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '4500.000'],
        ], $this->entryOf($run));
        $line = $this->lineOf($run, $e);
        $this->assertNull($line->sp_employer);
        $this->assertNull($line->sp_employee);
        $this->assertSame('4500.000', $line->net);
    }

    public function test_the_draft_line_previews_the_employee_deduction_and_an_approved_one_shows_what_was_posted(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        $this->rate('old_age', 'employee', '7.500', '3000.000', '2026-01-01');
        $this->employee('عامل', 4000, 500, ['social_protection_covered' => true]);
        $run = $this->openRun(self::PERIOD);

        $this->get(route('admin.payroll.index', ['run' => $run->id]))
            ->assertInertia(fn ($p) => $p->where('current.lines.0.sp_employee', 225)->where('current.lines.0.net', 4500));
        $this->approve($run);
        // وبعد الاعتماد يُقرأ المقيَّد لا المعاينة — ولو تغيّر الجدول
        SocialProtectionRate::query()->delete();
        $this->get(route('admin.payroll.index', ['run' => $run->id]))
            ->assertInertia(fn ($p) => $p->where('current.lines.0.sp_employee', 225)->where('current.lines.0.net', 4275));
    }

    public function test_overlapping_rows_for_one_branch_and_party_are_refused_on_save_and_on_approval(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        $this->rate('old_age', 'employer', '11.000', null, '2026-01-01', '2026-06-30');

        $this->post(route('admin.payroll.social.store'), [
            'branch_code' => 'old_age', 'party' => 'employer', 'rate_percent' => 12, 'wage_basis' => 'gross',
            'effective_from' => '2026-06-30',
        ])->assertSessionHasErrors('effective_from');
        $this->assertSame(1, SocialProtectionRate::count());

        // الجارُ المتتابع غير المتداخل يُقبل، وفرعٌ أو جهةٌ أخرى لا تتداخل
        $this->post(route('admin.payroll.social.store'), [
            'branch_code' => 'old_age', 'party' => 'employer', 'rate_percent' => 12, 'wage_basis' => 'gross',
            'effective_from' => '2026-07-01',
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.payroll.social.store'), [
            'branch_code' => 'old_age', 'party' => 'employee', 'rate_percent' => 7.5, 'wage_basis' => 'gross',
            'effective_from' => '2026-01-01',
        ])->assertSessionHasNoErrors();

        // صفٌّ متداخلٌ دخل بغير الشاشة: الاعتماد يرفض ولا يعدّ اشتراكًا مرّتين
        $this->rate('old_age', 'employer', '5.000', null, '2026-04-15');
        $this->employee('عامل', 1000, 0, ['social_protection_covered' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run)->assertSessionHasErrors('approve');
        $this->assertSame('مسودة', $run->fresh()->status);
        $this->assertSame(0, JournalEntry::count());
    }

    public function test_an_employee_share_above_the_net_pay_stops_the_approval_naming_the_employee(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        $this->rate('x', 'employee', '90.000', null, '2026-01-01');
        $e = $this->employee('سالم', 1000, 0, ['social_protection_covered' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->put(route('admin.payroll.lines.update', $this->lineOf($run, $e)->id), [
            'basic' => 1000, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'other', 'amount' => 200]],
        ])->assertSessionHasNoErrors();

        $this->approve($run)->assertSessionHasErrors('approve');
        $this->assertSame('مسودة', $run->fresh()->status);
    }

    public function test_the_rates_screen_saves_edits_and_deletes_only_this_shops_rows(): void
    {
        $this->post(route('admin.payroll.social.store'), [
            'branch_code' => 'old_age', 'party' => 'employer', 'rate_percent' => 11, 'ceiling' => 3000, 'wage_basis' => 'gross',
            'effective_from' => '2026-01-01',
        ])->assertSessionHasNoErrors();
        $row = SocialProtectionRate::firstOrFail();
        $this->assertSame(['11.000', '3000.000'], [$row->rate_percent, $row->ceiling]);

        $this->put(route('admin.payroll.social.update', $row->id), [
            'branch_code' => 'old_age', 'party' => 'employer', 'rate_percent' => 12, 'wage_basis' => 'gross', 'effective_from' => '2026-01-01',
        ])->assertSessionHasNoErrors();
        $this->assertSame('12.000', $row->fresh()->rate_percent);
        $this->assertNull($row->fresh()->ceiling);

        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        $theirs = SocialProtectionRate::create(['business_id' => $other->id, 'branch_code' => 'x', 'party' => 'employer', 'rate_percent' => 1, 'wage_basis' => 'gross', 'effective_from' => '2026-01-01']);
        $this->delete(route('admin.payroll.social.destroy', $theirs->id))->assertNotFound();
        $this->assertNotNull($theirs->fresh());

        $this->delete(route('admin.payroll.social.destroy', $row->id))->assertSessionHasNoErrors();
        $this->assertSame(1, SocialProtectionRate::count());
        $this->get(route('admin.payroll.social'))->assertOk();
    }

    public function test_a_new_shop_has_no_rates_dates_or_percentages_seeded(): void
    {
        $this->assertSame(0, SocialProtectionRate::count());
    }
}
