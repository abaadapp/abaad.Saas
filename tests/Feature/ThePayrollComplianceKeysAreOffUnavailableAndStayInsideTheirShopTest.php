<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Business;
use App\Models\SocialProtectionRate;
use App\Support\AccountingPolicies;
use App\Support\EndOfService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\Support\BuildsAPayrollShop;
use Tests\TestCase;

/** المفاتيح الثلاثة (م61، الحماية الاجتماعية، الجزاء): مطفأةٌ وغيرُ متاحةٍ كما تُشحن، وتعمل معًا بقيدٍ متوازن، ولا تعبر متجرًا. */
class ThePayrollComplianceKeysAreOffUnavailableAndStayInsideTheirShopTest extends TestCase
{
    use BuildsAPayrollShop, RefreshDatabase;

    private const KEYS = ['payroll_eosb', 'payroll_social_protection', 'payroll_penalty_liability'];

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }

    public function test_as_shipped_each_key_is_unavailable_off_and_cannot_be_turned_on(): void
    {
        $this->buildShop();
        foreach (self::KEYS as $key) {
            $this->assertFalse(AccountingPolicies::available($key));
            $this->assertFalse(AccountingPolicies::on($this->business->id, $key));
            $this->assertArrayNotHasKey('depends_on', AccountingPolicies::REGISTRY[$key]);
            $this->assertStringContainsString('لا يُشغَّل إلّا بموافقة المحاسب', AccountingPolicies::REGISTRY[$key]['warning']);
        }
        $this->expectException(ValidationException::class);
        AccountingPolicies::set($this->business->id, 'payroll_eosb', true, $this->owner, true);
    }

    public function test_the_three_keys_together_post_one_balanced_entry(): void
    {
        $this->buildShop();
        foreach (self::KEYS as $key) {
            $this->policyOn($this->business->id, $key);
        }
        SocialProtectionRate::create(['business_id' => $this->business->id, 'branch_code' => 'old_age', 'party' => 'employer', 'rate_percent' => '11.000', 'ceiling' => '3000.000', 'wage_basis' => 'gross', 'effective_from' => '2026-01-01']);
        SocialProtectionRate::create(['business_id' => $this->business->id, 'branch_code' => 'old_age', 'party' => 'employee', 'rate_percent' => '7.500', 'ceiling' => '3000.000', 'wage_basis' => 'gross', 'effective_from' => '2026-01-01']);
        $e = $this->employee('عامل', 600, 100, ['covered_by_art61' => true, 'social_protection_covered' => true]);
        $run = $this->openRun('2026-04');
        $this->put(route('admin.payroll.lines.update', $this->lineOf($run, $e)->id), [
            'basic' => 600, 'allowances' => 100, 'overtime' => 0,
            'items' => [['type' => 'penalty', 'amount' => 20, 'penalty_notice_on' => '2026-04-01', 'penalty_hearing_on' => '2026-04-03', 'penalty_days' => 1]],
        ])->assertSessionHasNoErrors();
        $this->approve($run)->assertSessionHasNoErrors();

        // أجر 700: الاشتراك صاحب العمل 11% = 77 ؛ الموظف 7.5% = 52.5 ؛ المكافأة 600/12 = 50 ؛ الجزاء 20
        $this->assertSame([
            'eosb_expense' => ['d' => '50.000', 'c' => '0.000'],
            'eosb_provision' => ['d' => '0.000', 'c' => '50.000'],
            'penalties_held' => ['d' => '0.000', 'c' => '20.000'],
            'salaries' => ['d' => '700.000', 'c' => '0.000'],
            // الصافي 700 − 20 جزاء − 52.5 حصة الموظف = 627.5
            'salaries_payable' => ['d' => '0.000', 'c' => '627.500'],
            'social_protection_expense' => ['d' => '77.000', 'c' => '0.000'],
            'social_protection_payable' => ['d' => '0.000', 'c' => '129.500'],
        ], $this->entryOf($run));
        $this->assertBalanced();
        // والصرف يتبع الصافي بعد الحجز
        $this->assertSame(627.5, (float) $this->lineOf($run, $e)->remaining());
    }

    public function test_another_shops_rates_and_balances_never_reach_this_shop(): void
    {
        $this->buildShop();
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط']);
        SocialProtectionRate::create(['business_id' => $other->id, 'branch_code' => 'old_age', 'party' => 'employee', 'rate_percent' => '50.000', 'wage_basis' => 'gross', 'effective_from' => '2026-01-01']);
        $this->policyOn($this->business->id, 'payroll_social_protection');
        $e = $this->employee('عامل', 1000, 0, ['social_protection_covered' => true]);
        $run = $this->openRun('2026-04');
        $this->approve($run);

        $this->assertSame('0.000', $this->lineOf($run, $e)->sp_employee);
        $this->get(route('admin.payroll.social'))->assertInertia(fn ($p) => $p->has('rates', 0));
        $this->assertSame(0, EndOfService::balance($other->id, $e->id));
    }

    public function test_the_new_accounts_exist_in_a_fresh_chart_with_distinct_codes(): void
    {
        $this->buildShop();
        $codes = Account::where('business_id', $this->business->id)
            ->whereIn('system_key', ['social_protection_payable', 'penalties_held', 'eosb_provision', 'eosb_expense', 'social_protection_expense'])
            ->pluck('code', 'system_key')->all();
        $this->assertSame(['eosb_expense' => '5210', 'eosb_provision' => '2250', 'penalties_held' => '2230', 'social_protection_expense' => '5220', 'social_protection_payable' => '2220'], $codes);
    }
}
