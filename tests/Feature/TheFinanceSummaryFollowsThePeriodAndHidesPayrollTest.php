<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Books;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * الملخّص المالي بالفترة الموحَّدة — وسرّيّةُ الرواتب.
 *
 * ═══ ما يُحرس ═══
 *
 *   - الملخّصُ يتبع `ReportingPeriod`: الشهرُ الافتراضيّ، والشهرُ السابق، والمخصّصة،
 *     و`?range=week` القديم. ومصروفٌ بتاريخ الشهر القادم ليس في «هذا الشهر».
 *   - والصندوقُ والبنكُ رصيدٌ تراكميّ حاليّ: لا يتبدّل بتبدّل الفترة.
 *   - والرواتبُ لمن يملك «عرض مسيرة الرواتب» وحده: لا مبلغَ ولا صفَّ مسيرةٍ ولا عددَ
 *     موظّفين في ما يصل من لا يملكها — ولا في إعادة التحميل الجزئيّة.
 *   - ولا يظهر في المتجر مالُ متجرٍ آخر.
 */
class TheFinanceSummaryFollowsThePeriodAndHidesPayrollTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $admin;

    private const SECRET_NET = 4321.5;

    private const SECRET_NAME = 'موظف-سري-٩٩';

    private const OTHER_NET = 8765.25;

    protected function setUp(): void
    {
        parent::setUp();

        // خميسٌ في منتصف الشهر — والأسبوعُ يبدأ الأحد
        Carbon::setTestNow('2026-10-15 10:00:00');

        [$this->business, $this->admin] = $this->shop('ورود مسقط', 'a@abaad.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User} */
    private function shop(string $name, string $email): array
    {
        $business = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create([
            'business_id' => $business->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($business->id);
        $admin = User::create([
            'business_id' => $business->id, 'name' => 'المالك', 'email' => $email,
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        return [$business, $admin];
    }

    private function financeOnly(): User
    {
        return User::create([
            'business_id' => $this->business->id, 'name' => 'مالية', 'email' => 'f'.uniqid().'@abaad.om',
            'password' => bcrypt('password'), 'role' => 'staff', 'status' => 'نشط', 'permissions' => ['finance'],
        ]);
    }

    private function expense(Business $business, float $amount, string $on, string $type = 'إيجار'): void
    {
        Books::recordExpense(Expense::create([
            'business_id' => $business->id, 'type' => $type, 'description' => $type,
            'amount' => $amount, 'method' => 'نقدي', 'status' => Expense::PAID,
            'spent_at' => $on, 'employee_name' => 'المالك',
        ]));

        // والحركةُ التي يقرؤها الملخّص بتاريخها
        Transaction::create([
            'business_id' => $business->id, 'reference' => Transaction::nextReference($business->id),
            'description' => $type, 'method' => 'نقدي', 'type' => 'مصروف', 'kind' => 'expense',
            'amount' => $amount, 'employee_name' => 'المالك', 'occurred_at' => $on,
        ]);
    }

    private function payroll(Business $business, float $net, string $name): void
    {
        $staff = User::create([
            'business_id' => $business->id, 'name' => $name, 'email' => 'p'.uniqid().'@abaad.om',
            'password' => bcrypt('password'), 'role' => 'staff', 'status' => 'نشط',
        ]);
        $run = PayrollRun::create([
            'business_id' => $business->id, 'number' => 'PR-'.uniqid(), 'period' => '2026-09',
            'status' => 'معتمدة', 'gross' => $net, 'deductions' => 0, 'net' => $net,
            'created_at' => '2026-09-28', 'updated_at' => '2026-09-28',
        ]);
        PayrollLine::create([
            'payroll_run_id' => $run->id, 'user_id' => $staff->id,
            'employee_name' => $name, 'basic' => $net, 'allowances' => 0,
            'overtime' => 0, 'deductions' => 0, 'net' => $net, 'paid' => false,
        ]);
    }

    /** @return array<string, mixed> */
    private function summary(array $query = []): array
    {
        return $this->get(route('admin.finance.summary', $query))->assertOk()->viewData('page')['props'];
    }

    /** @return array<string, mixed> */
    private function partial(string $routeName, string $component, string $only): array
    {
        $version = $this->get(route($routeName))->assertOk()->viewData('page')['version'];

        return $this->get(route($routeName), [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => $version,
            'X-Inertia-Partial-Component' => $component,
            'X-Inertia-Partial-Data' => $only,
        ])->assertOk()->json('props');
    }

    private function everything(array $props): string
    {
        return json_encode($props, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    }

    /* ═══════════════ الفترة ═══════════════ */

    public function test_the_summary_follows_the_unified_period_and_the_balances_do_not_move(): void
    {
        $this->actingAs($this->admin);
        $this->expense($this->business, 10, '2026-10-12');        // هذا الشهر وهذا الأسبوع
        $this->expense($this->business, 20, '2026-09-10');        // الشهر السابق
        $this->expense($this->business, 40, '2026-11-05');        // الشهر القادم

        $month = $this->summary();
        $this->assertSame('month', $month['range']);
        $this->assertSame(10.0, $month['period']['out'], 'مصروفُ الشهر القادم دخل «هذا الشهر»');

        $previous = $this->summary(['period' => 'previous_month']);
        $this->assertSame(20.0, $previous['period']['out']);
        $this->assertNull($previous['range']);
        $this->assertSame('previous_month', $previous['periodState']['kind']);

        $custom = $this->summary(['period' => 'custom', 'from' => '2026-09-01', 'to' => '2026-09-30']);
        $this->assertSame(20.0, $custom['period']['out']);

        $week = $this->summary(['range' => 'week']);
        $this->assertSame('week', $week['range']);
        $this->assertSame(10.0, $week['period']['out']);

        // والصندوقُ رصيدٌ تراكميّ: واحدٌ في كلّ فترة
        foreach ([$previous, $custom, $week] as $other) {
            $this->assertSame($month['cash'], $other['cash'], 'الصندوق تبدّل بتبدّل الفترة');
            $this->assertSame($month['bank'], $other['bank'], 'البنك تبدّل بتبدّل الفترة');
        }
        $this->assertSame(-70.0, $month['cash']);
    }

    /* ═══════════════ الرواتب ═══════════════ */

    public function test_a_finance_user_without_the_payroll_permission_gets_no_payroll_anywhere(): void
    {
        $this->payroll($this->business, self::SECRET_NET, self::SECRET_NAME);
        $this->expense($this->business, 15, '2026-10-12');
        $this->actingAs($this->financeOnly());

        $summary = $this->summary();
        $this->assertTrue($summary['payrollHidden']);
        $this->assertArrayNotHasKey('payroll', $summary['dues']);
        $this->assertEqualsWithDelta($summary['dues']['expenses'] + $summary['dues']['invoices'], $summary['dues']['total'], 0.0005);

        $dues = $this->get(route('admin.finance.dues'))->assertOk()->viewData('page')['props'];
        $this->assertTrue($dues['payrollHidden']);
        $this->assertSame([], $dues['payroll'], 'الرواتبُ تُرسل قائمةً فارغة لا مفتاحًا محذوفًا — انظر سحبَ الصلاحيّة');
        $this->assertArrayNotHasKey('payroll', $dues['totals']);

        foreach ([$summary, $dues] as $props) {
            $json = $this->everything($props);
            $this->assertStringNotContainsString('4321.5', $json);
            $this->assertStringNotContainsString(self::SECRET_NAME, $json);
            $this->assertStringNotContainsString('"employees"', $json);
        }
    }

    public function test_the_same_holds_for_partial_reloads(): void
    {
        $this->payroll($this->business, self::SECRET_NET, self::SECRET_NAME);
        $this->actingAs($this->financeOnly());

        $summary = $this->partial('admin.finance.summary', 'Admin/Finance/Summary', 'dues,payrollHidden,period');
        $this->assertTrue($summary['payrollHidden']);
        $this->assertArrayNotHasKey('payroll', $summary['dues']);

        $dues = $this->partial('admin.finance.dues', 'Admin/Finance/Dues', 'payroll,payrollHidden,totals');
        $this->assertTrue($dues['payrollHidden']);

        foreach ([$summary, $dues] as $props) {
            $json = $this->everything($props);
            $this->assertStringNotContainsString('4321.5', $json);
            $this->assertStringNotContainsString(self::SECRET_NAME, $json);
            $this->assertStringNotContainsString('"employees"', $json);
        }
    }

    /**
     * الصلاحيّةُ تُسحب والصفحةُ مفتوحة: التحديثُ الجزئيّ التالي يدمج ردَّه فوق ما في المتصفّح،
     * فكلُّ ما يحمل رواتبَ يُعاد بلا رواتب — لا يُحذف مفتاحٌ فيبقى قديمُه.
     */
    public function test_revoking_payroll_view_while_the_page_is_open_replaces_every_payroll_prop(): void
    {
        $this->payroll($this->business, self::SECRET_NET, self::SECRET_NAME);
        $accountant = $this->financeOnly();
        $accountant->forceFill(['permissions' => ['finance', 'payroll.view']])->save();
        $this->actingAs($accountant);

        $before = $this->partial('admin.finance.dues', 'Admin/Finance/Dues', 'payroll,payrollHidden,totals');
        $this->assertCount(1, $before['payroll'], 'صاحبُ الصلاحيّة يرى الرواتب قبل سحبها');
        $this->assertSame(self::SECRET_NET, $before['totals']['payroll']);

        // المالكُ يسحب الصلاحيّة من جهازٍ آخر
        $accountant->forceFill(['permissions' => ['finance']])->save();
        $this->actingAs($accountant->fresh());

        // ما تطلبه صفحتا الملخّص والمستحقّات في التحديث التلقائيّ نفسه
        $dues = $this->partial('admin.finance.dues', 'Admin/Finance/Dues', 'expenses,invoices,payroll,payrollHidden,totals,holds,boutiqueAccrued,liveStamp');
        $summary = $this->partial('admin.finance.summary', 'Admin/Finance/Summary', 'cash,bank,accounts,period,periodState,settlements,dues,pending_invoices,receivables,payrollHidden,liveStamp');

        // كلُّ مفتاحٍ كان يحمل رواتب حاضرٌ في الردّ (فيُستبدل) وخالٍ منها
        $this->assertArrayHasKey('payroll', $dues);
        $this->assertSame([], $dues['payroll']);
        $this->assertTrue($dues['payrollHidden']);
        $this->assertArrayHasKey('totals', $dues);
        $this->assertArrayNotHasKey('payroll', $dues['totals']);
        $this->assertTrue($summary['payrollHidden']);
        $this->assertArrayHasKey('dues', $summary);
        $this->assertArrayNotHasKey('payroll', $summary['dues']);
        foreach ([$dues, $summary] as $props) {
            $json = $this->everything($props);
            $this->assertStringNotContainsString('4321.5', $json);
            $this->assertStringNotContainsString(self::SECRET_NAME, $json);
            $this->assertStringNotContainsString('"employees"', $json);
        }
    }

    /** وصفحاتُ الرواتب نفسُها: تحديثُها بعد السحب لا يحمل رقمًا ولا اسمًا — يُصدّ كما يُصدّ الفتح */
    public function test_a_payroll_page_left_open_after_the_withdrawal_gets_nothing_on_its_next_refresh(): void
    {
        $this->payroll($this->business, self::SECRET_NET, self::SECRET_NAME);
        $accountant = $this->financeOnly();
        $accountant->forceFill(['permissions' => ['finance', 'employees', 'payroll.view']])->save();
        $this->actingAs($accountant);
        $version = $this->get(route('admin.payroll.payments'))->assertOk()->viewData('page')['version'];

        // المالكُ يسحب الصلاحيّة والصفحةُ مفتوحة
        $accountant->forceFill(['permissions' => ['finance', 'employees']])->save();
        $this->actingAs($accountant->fresh());

        foreach (['admin.payroll.payments' => ['Admin/Payroll/Payments', 'runs,current,remaining,due,today,liveStamp'], 'admin.payroll.index' => ['Admin/Payroll/Index', 'runs,current,employeeCount,liveStamp']] as $name => [$component, $only]) {
            $res = $this->get(route($name), [
                'X-Inertia' => 'true', 'X-Inertia-Version' => $version,
                'X-Inertia-Partial-Component' => $component, 'X-Inertia-Partial-Data' => $only,
            ]);
            $this->assertNotSame(200, $res->getStatusCode(), $name.' أجاب من سُحبت صلاحيّتُه');
            $this->assertStringNotContainsString('4321.5', (string) $res->getContent());
            $this->assertStringNotContainsString(self::SECRET_NAME, (string) $res->getContent());
            fwrite(STDERR, $name.' => '.$res->getStatusCode().' '.($res->headers->get('Location') ?? '')."\n");
        }
    }

    public function test_the_owner_sees_exactly_what_he_saw_before(): void
    {
        $this->payroll($this->business, self::SECRET_NET, self::SECRET_NAME);
        $this->actingAs($this->admin);

        $summary = $this->summary();
        $this->assertFalse($summary['payrollHidden']);
        $this->assertSame(self::SECRET_NET, $summary['dues']['payroll']);
        $this->assertSame(self::SECRET_NET, $summary['dues']['total']);

        $dues = $this->get(route('admin.finance.dues'))->assertOk()->viewData('page')['props'];
        $this->assertFalse($dues['payrollHidden']);
        $this->assertSame(self::SECRET_NET, $dues['totals']['payroll']);
        $this->assertCount(1, $dues['payroll']);
        $this->assertSame(1, $dues['payroll'][0]['employees']);

        $partial = $this->partial('admin.finance.dues', 'Admin/Finance/Dues', 'payroll,totals,payrollHidden');
        $this->assertSame(self::SECRET_NET, $partial['totals']['payroll']);
        $this->assertCount(1, $partial['payroll']);
    }

    /* ═══════════════ العزل ═══════════════ */

    public function test_another_shops_money_never_appears(): void
    {
        [$other] = $this->shop('متجر آخر', 'o@abaad.om');
        $this->payroll($other, self::OTHER_NET, 'موظف-آخر-٧٧');
        $this->expense($other, 333.333, '2026-10-12', 'نوع-الآخر');
        $this->expense($this->business, 5, '2026-10-12');

        $this->actingAs($this->admin);

        $summary = $this->summary(['business_id' => $other->id]);
        $dues = $this->get(route('admin.finance.dues'))->assertOk()->viewData('page')['props'];

        $this->assertSame(5.0, $summary['period']['out']);
        $this->assertSame(0.0, $summary['dues']['total']);
        $this->assertSame(0.0, $dues['totals']['total']);

        foreach ([$summary, $dues] as $props) {
            $json = $this->everything($props);
            $this->assertStringNotContainsString('8765.25', $json);
            $this->assertStringNotContainsString('333.333', $json);
            $this->assertStringNotContainsString('موظف-آخر-٧٧', $json);
        }
    }
}
