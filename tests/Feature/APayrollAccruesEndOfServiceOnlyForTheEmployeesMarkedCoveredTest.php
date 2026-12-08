<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\EosbSettlement;
use App\Models\JournalEntry;
use App\Models\User;
use App\Support\EndOfService;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsAPayrollShop;
use Tests\TestCase;

/**
 * مكافأة نهاية الخدمة (م61 من قانون العمل 53/2023): استحقاقٌ شهريٌّ أساسي/12 لمن عُلِّم «مشمولًا» وحده،
 * مفتاحٌ مطفأ — وبلاه تُعتمد المسيرةُ كما كانت بالحرف.
 */
class APayrollAccruesEndOfServiceOnlyForTheEmployeesMarkedCoveredTest extends TestCase
{
    use BuildsAPayrollShop, RefreshDatabase;

    private const PERIOD = '2026-04';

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

    public function test_only_a_covered_employee_accrues_one_twelfth_of_the_basic(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $covered = $this->employee('وافد', 1200, 100, ['covered_by_art61' => true]);
        $plain = $this->employee('مواطن', 300);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run)->assertSessionHasNoErrors();

        $this->assertSame([
            'eosb_expense' => ['d' => '100.000', 'c' => '0.000'],
            'eosb_provision' => ['d' => '0.000', 'c' => '100.000'],
            'salaries' => ['d' => '1600.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '1600.000'],
        ], $this->entryOf($run));
        $this->assertSame('100.000', $this->lineOf($run, $covered)->eosb_accrued);
        $this->assertSame('0.000', $this->lineOf($run, $plain)->eosb_accrued, 'غيرُ المعلَّم لا يُقيَّد له شيء');
        $this->assertSame(100.0, Ledger::account($this->business->id, 'eosb_provision')->balance());
        $this->assertBalanced();
    }

    public function test_the_default_of_the_flag_is_not_covered_and_nobody_accrues_unmarked(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $e = $this->employee('وافد', 900);
        $this->assertFalse((bool) $e->fresh()->covered_by_art61);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run);

        $this->assertArrayNotHasKey('eosb_provision', $this->entryOf($run));
        $this->assertArrayNotHasKey('eosb_expense', $this->entryOf($run));
        $this->assertBalanced();
    }

    public function test_rounding_is_in_whole_baisa_half_up(): void
    {
        $this->assertSame(8333, EndOfService::accrual(100000));   // 100.000 ÷ 12 = 8.3333
        $this->assertSame(8334, EndOfService::accrual(100010));   // 8.33417
        $this->assertSame(8334, EndOfService::accrual(100006));   // 8.33383 → 8.334 (نصفٌ لأعلى)
        $this->assertSame(0, EndOfService::accrual(0));
    }

    public function test_a_part_month_accrues_from_the_prorated_basic_of_the_line_not_twice(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $this->policyOn($this->business->id, 'payroll_proration');
        // نيسان 30 يومًا: يعمل من 16 إلى 30 = 15 يومًا = نصف الأساسي 600 → 300 → 25.000
        $e = $this->employee('وافد', 600, 0, ['covered_by_art61' => true, 'hired_on' => '2026-04-16']);
        $run = $this->openRun(self::PERIOD);
        $this->assertSame('300.000', $this->lineOf($run, $e)->basic);
        $this->approve($run);

        $this->assertSame('25.000', $this->lineOf($run, $e)->eosb_accrued);
        $this->assertSame('25.000', $this->entryOf($run)['eosb_provision']['c']);
        $this->assertBalanced();
    }

    public function test_with_the_key_off_the_entry_is_the_same_as_before_and_nothing_is_recorded(): void
    {
        $this->employee('وافد', 1200, 100, ['covered_by_art61' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run);

        $this->assertSame([
            'salaries' => ['d' => '1300.000', 'c' => '0.000'],
            'salaries_payable' => ['d' => '0.000', 'c' => '1300.000'],
        ], $this->entryOf($run));
        $this->assertNull($run->lines()->first()->eosb_accrued, 'مفتاحٌ مطفأ لا يكتب شيئًا على السطر');
        $this->assertSame(0.0, (float) Ledger::account($this->business->id, 'eosb_provision')->balance());
    }

    public function test_turning_the_key_off_never_reprocesses_an_approved_run(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $e = $this->employee('وافد', 1200, 0, ['covered_by_art61' => true]);
        $run = $this->openRun(self::PERIOD);
        $this->approve($run);
        $before = JournalEntry::count();

        $this->policyOn($this->business->id, 'payroll_eosb', false);
        $this->get(route('admin.payroll.index'));

        $this->assertSame($before, JournalEntry::count());
        $this->assertSame('100.000', $this->lineOf($run, $e)->eosb_accrued);
        $this->assertSame(100000, EndOfService::balance($this->business->id, $e->id));
    }

    public function test_settlement_releases_the_provision_and_books_the_excess_as_expense(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $e = $this->employee('وافد', 1200, 0, ['covered_by_art61' => true]);
        $this->approve($this->openRun(self::PERIOD));
        $this->assertSame(100000, EndOfService::balance($this->business->id, $e->id));

        $this->post(route('admin.payroll.eosb.settle'), ['user_id' => $e->id, 'amount' => 130, 'paid_on' => '2026-05-01', 'method' => 'نقدي'])->assertSessionHasNoErrors();

        $s = EosbSettlement::firstOrFail();
        $this->assertSame(['130.000', '100.000', '30.000'], [$s->amount, $s->released, $s->shortfall]);
        $entry = JournalEntry::where('sourceable_type', EosbSettlement::class)->firstOrFail();
        $this->assertSame([
            'cash' => ['d' => '0.000', 'c' => '130.000'],
            'eosb_expense' => ['d' => '30.000', 'c' => '0.000'],
            'eosb_provision' => ['d' => '100.000', 'c' => '0.000'],
        ], $this->linesOf($entry->id));
        $this->assertSame(0, EndOfService::balance($this->business->id, $e->id));
        $this->assertBalanced();
    }

    public function test_a_settlement_below_the_balance_leaves_the_rest_in_the_provision(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $e = $this->employee('وافد', 1200, 0, ['covered_by_art61' => true]);
        $this->approve($this->openRun(self::PERIOD));

        $this->post(route('admin.payroll.eosb.settle'), ['user_id' => $e->id, 'amount' => 60, 'paid_on' => '2026-05-01', 'method' => 'نقدي']);

        $this->assertSame(40000, EndOfService::balance($this->business->id, $e->id));
        $this->assertSame(1, EosbSettlement::count());
        $this->assertBalanced();
    }

    public function test_a_settlement_is_refused_while_the_key_is_off_or_for_another_shops_employee(): void
    {
        $e = $this->employee('وافد', 1200, 0, ['covered_by_art61' => true]);
        $this->post(route('admin.payroll.eosb.settle'), ['user_id' => $e->id, 'amount' => 10, 'paid_on' => '2026-05-01', 'method' => 'نقدي']);
        $this->assertSame(0, EosbSettlement::count(), 'سُوّيت المكافأة والمفتاح مطفأ');

        $this->policyOn($this->business->id, 'payroll_eosb');
        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        $stranger = User::create(['business_id' => $other->id, 'name' => 'غريب', 'password' => bcrypt('p'), 'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 1, 'allowances' => 0]);
        $this->post(route('admin.payroll.eosb.settle'), ['user_id' => $stranger->id, 'amount' => 10, 'paid_on' => '2026-05-01', 'method' => 'نقدي'])->assertSessionHasErrors('user_id');
        $this->assertSame(0, EosbSettlement::count());
        $this->assertSame(0, JournalEntry::where('sourceable_type', EosbSettlement::class)->count());
    }

    public function test_the_end_of_service_screen_opens_and_lists_the_covered(): void
    {
        $this->policyOn($this->business->id, 'payroll_eosb');
        $this->employee('وافد', 1200, 0, ['covered_by_art61' => true]);
        $this->get(route('admin.payroll.eosb'))->assertOk()->assertInertia(fn ($p) => $p->component('Admin/Payroll/EndOfService')->has('employees', 1));
    }
}
