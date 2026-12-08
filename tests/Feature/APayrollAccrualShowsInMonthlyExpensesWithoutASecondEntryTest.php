<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use App\Support\PayrollAccruals;
use App\Support\Permissions;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * راتبُ كلّ موظّفٍ يظهر في مصروفات الشهر مستحقًّا غير مدفوع — مرآةً للمسيرة لا قيدَ لها:
 * لا مصروفَ ثانيَ لموظّفٍ في شهر، ولا قيدَ ولا حركةَ صندوقٍ من الصفّ نفسه، والصرفُ يتبع المسيرة.
 */
class APayrollAccrualShowsInMonthlyExpensesWithoutASecondEntryTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = $this->makeShop('متجري');
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
    }

    private function makeShop(string $name): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($b->id);

        return $b;
    }

    private function staff(string $name, float $basic, float $allow = 0, array $extra = [], ?Business $shop = null): User
    {
        return User::create(array_merge(['business_id' => ($shop ?? $this->shop)->id, 'name' => $name, 'password' => bcrypt('x'), 'role' => 'cashier',
            'status' => 'نشط', 'basic_salary' => $basic, 'allowances' => $allow], $extra));
    }

    private function rows(?Business $shop = null)
    {
        return Expense::where('business_id', ($shop ?? $this->shop)->id)->whereNotNull('payroll_key')->orderBy('id')->get();
    }

    public function test_an_employee_with_a_salary_appears_as_a_due_expense_with_no_entry_and_no_cash(): void
    {
        $entries = JournalEntry::count();
        $cash = Transaction::count();

        $this->staff('سالم', 300, 50);
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();

        $row = $this->rows()->sole();
        $this->assertSame('رواتب', $row->type);
        $this->assertSame(Expense::UNPAID, $row->status);
        $this->assertEqualsWithDelta(350.0, (float) $row->amount, 0.0001);
        $this->assertEqualsWithDelta(300.0, (float) $row->payroll_basic, 0.0001);
        $this->assertEqualsWithDelta(50.0, (float) $row->payroll_allowances, 0.0001);
        $this->assertSame(now()->endOfMonth()->toDateString(), $row->due_date->toDateString());
        $this->assertNull($row->payroll_run_id);
        $this->assertSame($entries, JournalEntry::count(), 'an expected salary posts nothing to the ledger');
        $this->assertSame($cash, Transaction::count(), 'and moves no cash');
        $this->assertDatabaseHas('expense_types', ['business_id' => $this->shop->id, 'name' => 'رواتب']);
    }

    public function test_adding_an_employee_from_the_screen_creates_the_row_at_once(): void
    {
        \App\Models\JobTitle::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'role' => 'cashier']);
        $this->post(route('admin.employees.store'), [
            'name' => 'ريم', 'login_username' => 'reem', 'job_title' => 'كاشير', 'password' => 'Abcd1234xyz',
            'basic_salary' => 400, 'allowances' => 25,
        ])->assertSessionHasNoErrors();
        // من باب الشاشة نفسِه — لا نداءَ يدويّ: الصفُّ ولد من حفظ الموظّف
        $row = $this->rows()->sole();
        $this->assertSame('ريم', $row->employee_name);
        $this->assertEqualsWithDelta(425.0, (float) $row->amount, 0.0001);
    }

    public function test_running_the_command_again_or_after_a_manual_run_creates_no_duplicate(): void
    {
        $this->staff('سالم', 300);
        $this->staff('ريم', 400);
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->assertSame(2, $this->rows()->count());

        // ومسيرةٌ تُفتح بعدها تتبنّى الصفوف نفسها لا تُضاعفها
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->assertSame(2, $this->rows()->count());
        $this->assertSame(2, $this->rows()->whereNotNull('payroll_line_id')->count());
        $this->assertSame(2, Expense::where('business_id', $this->shop->id)->whereNotNull('payroll_key')->distinct('payroll_key')->count('payroll_key'));
    }

    public function test_paying_the_approved_run_marks_the_row_paid_and_the_only_cash_out_is_the_runs(): void
    {
        $this->staff('سالم', 300);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();

        $row = $this->rows()->sole();
        $this->assertSame(Expense::UNPAID, $row->status, 'approved but not disbursed is still due');
        $this->assertSame($run->id, (int) $row->payroll_run_id);

        $entries = JournalEntry::count();
        $cashRows = Transaction::count();
        $line = PayrollLine::firstOrFail();
        $this->post(route('admin.payroll.pay', $run->id), ['lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'bank'])
            ->assertSessionHasNoErrors();

        $row = $row->fresh();
        $this->assertSame(Expense::PAID, $row->status);
        $this->assertEqualsWithDelta(300.0, (float) $row->payroll_paid, 0.0001);
        $this->assertSame('تحويل بنكي', $row->method);
        $this->assertSame($entries + 1, JournalEntry::count(), 'exactly one entry: the run\'s disbursement');
        $this->assertSame($cashRows, Transaction::count(), 'the mirror row writes no cash-book row');
    }

    public function test_a_part_payment_shows_partial_with_the_remaining(): void
    {
        $this->staff('سالم', 300);
        $this->policyOn($this->shop->id, 'payroll_part_payment');
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id));
        $line = PayrollLine::firstOrFail();
        $this->post(route('admin.payroll.pay', $run->id), ['lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'cash',
            'amounts' => [$line->id => 100]])->assertSessionHasNoErrors();

        $row = $this->rows()->sole();
        $this->assertSame(PayrollAccruals::PARTIAL, $row->status);
        $d = PayrollAccruals::describe($row);
        $this->assertEqualsWithDelta(100.0, $d['paid'], 0.0001);
        $this->assertEqualsWithDelta(200.0, $d['remaining'], 0.0001);
        $this->assertEqualsWithDelta(300.0, $d['basic'] + $d['allowances'] - $d['deductions'], 0.0001);
    }

    public function test_the_expense_screen_cannot_pay_or_delete_a_salary_row(): void
    {
        $this->staff('سالم', 300);
        $this->artisan('payroll:accrue-expenses');
        $row = $this->rows()->sole();
        $entries = JournalEntry::count();
        $cash = Transaction::count();

        $this->post(route('admin.expenses.paid', $row->id), ['method' => 'نقدي'])->assertSessionHasErrors('pay');
        $this->delete(route('admin.expenses.destroy', $row->id))->assertSessionHasErrors();

        $this->assertSame(Expense::UNPAID, $row->fresh()->status);
        $this->assertNotNull(Expense::find($row->id));
        $this->assertSame($entries, JournalEntry::count());
        $this->assertSame($cash, Transaction::count());
    }

    public function test_a_salary_change_updates_only_the_expected_row_never_an_approved_run(): void
    {
        $sal = $this->staff('سالم', 300);
        $this->artisan('payroll:accrue-expenses');
        $sal->update(['basic_salary' => 500]);
        PayrollAccruals::syncEmployee($sal->fresh());
        $this->assertEqualsWithDelta(500.0, (float) $this->rows()->sole()->amount, 0.0001, 'expected rows follow the salary');

        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $run = PayrollRun::firstOrFail();
        // مسودّةٌ: تبقى على ما نُسخ حين فُتحت — سياسةُ المسودّة القائمة
        $sal->update(['basic_salary' => 900]);
        PayrollAccruals::syncEmployee($sal->fresh());
        $this->assertEqualsWithDelta(500.0, (float) $this->rows()->sole()->amount, 0.0001);

        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();
        $sal->update(['basic_salary' => 1200]);
        PayrollAccruals::syncEmployee($sal->fresh());
        $this->artisan('payroll:accrue-expenses');
        $this->assertEqualsWithDelta(500.0, (float) $this->rows()->sole()->amount, 0.0001, 'an approved run is never touched');
        $this->assertEqualsWithDelta(500.0, (float) $run->fresh()->net, 0.0001);
    }

    public function test_a_past_month_is_never_created_and_a_deactivated_employee_loses_the_unpaid_row(): void
    {
        $sal = $this->staff('سالم', 300);
        $this->artisan('payroll:accrue-expenses');
        $this->assertSame(now()->startOfMonth()->toDateString(), $this->rows()->sole()->payroll_period->toDateString());

        $sal->update(['status' => 'معطل']);
        PayrollAccruals::syncEmployee($sal->fresh());
        $this->assertSame(0, $this->rows()->count());

        $this->staff('ريم', 100);
        $this->artisan('payroll:accrue-expenses --period='.now()->subMonths(2)->format('Y-m'));
        $this->assertSame(0, $this->rows()->filter(fn ($r) => $r->payroll_period->lt(now()->startOfMonth()))->count(), 'a past month is never invented');
    }

    public function test_proration_respects_hire_and_leave_dates_only_when_the_shop_asked(): void
    {
        $month = now()->startOfMonth();
        $this->staff('جديد', 310, 0, ['hired_on' => $month->copy()->addDays(15)->toDateString()]);
        $this->staff('غادر', 310, 0, ['left_on' => $month->copy()->subDay()->toDateString(), 'status' => 'معطل']);

        // بلا السياسة: كما المسيرة — الراتب كاملًا لمن هو نشط، ولا شيء للمعطَّل
        $this->artisan('payroll:accrue-expenses');
        $this->assertSame(['جديد'], $this->rows()->pluck('employee_name')->all());
        $this->assertEqualsWithDelta(310.0, (float) $this->rows()->first()->amount, 0.0001);

        Expense::query()->whereNotNull('payroll_key')->forceDelete();
        $this->policyOn($this->shop->id, 'payroll_proration');
        $this->artisan('payroll:accrue-expenses');
        $new = $this->rows()->firstWhere('employee_name', 'جديد');
        $days = $month->daysInMonth;
        $worked = $days - 15;
        $this->assertEqualsWithDelta(round(310 * $worked / $days, 3), (float) $new->amount, 0.001);
        $this->assertNull($this->rows()->firstWhere('employee_name', 'غادر'), 'left before the month: no row');
    }

    public function test_the_row_is_visible_only_to_whoever_reads_payroll_and_never_leaks_across_shops(): void
    {
        $this->staff('سالم', 300);
        $other = $this->makeShop('آخر');
        $this->staff('غريب', 999, 0, [], $other);
        $this->artisan('payroll:accrue-expenses');
        $this->assertSame(1, $this->rows()->count());
        $this->assertSame(1, $this->rows($other)->count());
        $this->assertSame('سالم', $this->rows()->first()->employee_name);

        // صاحبُ النشاط يراها (يقرأ الرواتب) ومعه ملخّصُ الشهر
        $page = $this->get(route('admin.expenses.index'))->assertOk()->viewData('page')['props'];
        $this->assertSame(1, collect($page['expenses'])->whereNotNull('payroll')->count());
        $this->assertEqualsWithDelta(300.0, $page['payrollSummary']['due'], 0.0001);
        $this->assertEqualsWithDelta(300.0, (float) $page['monthUnpaid'], 0.0001, 'الرواتبُ داخل المستحقّ المعروض لمن يقرأ الرواتب (قرار المالك 2026-12-07)');

        // ومن لا يقرأ الرواتب لا يرى صفًّا ولا مجموعًا
        $clerk = User::create(['business_id' => $this->shop->id, 'name' => 'كاتب', 'email' => 'c@x.om', 'password' => bcrypt('x'),
            'role' => 'cashier', 'status' => 'نشط', 'permissions' => ['expenses']]);
        $this->actingAs($clerk);
        $this->assertFalse($clerk->may(Permissions::PAYROLL_VIEW));
        // يفتح المصروفاتِ بصلاحيّته، ولا يرى صفَّ راتبٍ ولا ملخّصًا ولا يجده بالبحث
        $page = $this->get(route('admin.expenses.index'))->assertOk()->viewData('page')['props'];
        $this->assertSame(0, collect($page['expenses'])->whereNotNull('payroll')->count());
        $this->assertNull($page['payrollSummary']);
        $this->assertStringNotContainsString('سالم', json_encode($page['expenses'], JSON_UNESCAPED_UNICODE));
    }

    public function test_salary_rows_do_not_enter_dues_or_branch_profit_readers(): void
    {
        $this->staff('سالم', 300);
        $this->artisan('payroll:accrue-expenses');
        $unpaid = Expense::where('business_id', $this->shop->id)->notPayroll()->unpaid()->sum('amount');
        $this->assertEqualsWithDelta(0.0, (float) $unpaid, 0.0001);
        $this->assertSame(0, Profitability::expenses($this->shop->id, null)->count());
    }

    /* ═══════════ قرارُ المالك 2026-12-07: الرواتبُ داخل المجاميع المعروضة، والربحُ من المسيرة مرّةً، ومفتاحُ إيقافٍ للمنصّة ═══════════ */

    public function test_salaries_enter_the_shown_totals_by_paid_and_remaining_and_profit_counts_the_run_once(): void
    {
        $this->staff('سالم', 300);
        $this->policyOn($this->shop->id, 'payroll_part_payment');
        Expense::create(['business_id' => $this->shop->id, 'type' => 'إيجار', 'amount' => 50, 'spent_at' => now()->startOfMonth()->addDay(), 'status' => Expense::PAID]);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id));
        $line = PayrollLine::firstOrFail();
        $this->post(route('admin.payroll.pay', $run->id), ['lines' => [$line->id], 'paid_at' => now()->toDateString(), 'from' => 'cash',
            'amounts' => [$line->id => 100]])->assertSessionHasNoErrors();

        $page = $this->get(route('admin.expenses.index'))->assertOk()->viewData('page')['props'];
        $this->assertEqualsWithDelta(150.0, (float) $page['monthTotal'], 0.0001, 'المدفوع = الإيجار + ما صُرف من الراتب');
        $this->assertEqualsWithDelta(200.0, (float) $page['monthUnpaid'], 0.0001, 'المستحقّ = باقي الراتب وحده');
        $this->assertSame(2, $page['monthCount']);
        $this->assertEqualsWithDelta(150.0, (float) $page['totalAmount'], 0.0001);
        $this->assertEqualsWithDelta(200.0, (float) $page['unpaidAmount'], 0.0001);
        $this->assertSame(['count' => 1, 'due' => 300.0, 'paid' => 100.0, 'remaining' => 200.0, 'open' => 1], $page['payrollSummary']);

        // والربحُ لا يقرأ صفَّ الراتب: مصروفُ الرواتب من قيد المسيرة المعتمدة مرّةً واحدة
        $this->assertSame(1, Profitability::expenses($this->shop->id, null)->count(), 'الإيجار وحده — لا صفَّ راتب');
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', 'رواتب')->count(), 'قيدُ مصروف الرواتب واحد: قيدُ اعتماد المسيرة');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', 'expense')->count(), 'صفُّ الراتب لم يُقيَّد مصروفًا');
    }

    public function test_the_platform_switch_stops_new_rows_keeps_old_ones_and_never_touches_payroll(): void
    {
        $this->staff('سالم', 300);
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->assertSame(1, $this->rows()->count());

        $super = User::create(['name' => 'مدير المنصة', 'email' => 'super@abaad.test', 'password' => bcrypt('x'), 'role' => 'super_admin', 'status' => 'نشط']);
        // صاحبُ المتجر لا يبلغه
        $this->post(route('super-admin.payroll-expenses.update'), ['enabled' => false]);
        $this->assertTrue(\App\Support\PayrollExpenseSwitch::on(), 'تاجرٌ أوقف المفتاح');

        $this->actingAs($super)->post(route('super-admin.payroll-expenses.update'), ['enabled' => false])->assertSessionHasNoErrors();
        $this->assertFalse(\App\Support\PayrollExpenseSwitch::on());
        $this->assertFalse($this->get(route('super-admin.settings.index'))->assertOk()->viewData('page')['props']['payrollExpenses']['on']);

        // موقوفًا: موظّفٌ جديدٌ لا صفَّ له، والقديمُ باقٍ كما هو، والمسيرةُ تُفتح وتُعتمد وتُصرف كما كانت
        $kept = $this->rows()->sole()->only(['id', 'amount', 'status']);
        $this->staff('ريم', 400);
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->actingAs($this->owner);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $run = PayrollRun::firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();
        $entries = JournalEntry::count();
        $lines = PayrollLine::pluck('id')->all();
        $this->post(route('admin.payroll.pay', $run->id), ['lines' => $lines, 'paid_at' => now()->toDateString(), 'from' => 'cash'])->assertSessionHasNoErrors();
        $this->assertGreaterThan($entries, JournalEntry::count(), 'الصرفُ قُيّد كما كان');
        $this->assertSame([$kept], $this->rows()->map->only(['id', 'amount', 'status'])->all(), 'لا صفَّ جديد ولا يُمسّ القديم');

        // ويعود فيُشفى الشهرُ من الأمر المجدول — بلا تكرار
        $this->actingAs($super)->post(route('super-admin.payroll-expenses.update'), ['enabled' => true]);
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->assertSame(2, $this->rows()->count());
        $this->assertSame([Expense::PAID, Expense::PAID], $this->rows()->pluck('status')->all());
    }

    public function test_the_migration_is_not_undone_while_mirror_rows_exist(): void
    {
        $this->staff('سالم', 300, 50);
        $this->artisan('payroll:accrue-expenses')->assertSuccessful();
        $this->assertCount(1, $this->rows());

        try {
            (require database_path('migrations/2026_12_20_090000_an_expense_can_mirror_a_payroll_accrual.php'))->down();
            $this->fail('الرجوع أسقط أعمدة المرآة وتحتها صفوف');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('payroll mirror rows exist', $e->getMessage());
        }
        // ولم يمسّ شيئًا: الصفُّ وأعمدتُه قائمة
        $this->assertNotNull($this->rows()->sole()->payroll_key);
    }
}
