<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\EmployeeAdvance;
use App\Models\PayrollDeduction;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * سباقٌ حقيقيّ على PostgreSQL: اعتمادُ مسيرةٍ أو أقساطُ سلفةٍ في مسيرةٍ أخرى
 * يمسكها اتّصالٌ آخر (`proc_open`) وطلبُ التعديل يقع وهي ممسوكة.
 *
 *  ١ — يمسك المسيرةَ ويعتمدها: تعديلُ سطرها ينتظر القفل ثمّ يُردّ، فلا تتبدّل بنودٌ
 *      بعد أن بُني القيدُ منها.
 *  ٢ — يمسك السلفةَ ويُدخل قسطًا في مسودّةٍ أخرى: القسطُ الثاني ينتظر ثمّ يرى الرصيدَ
 *      أقلّ فيُردّ — ولا يتجاوز قسطان رصيدَ سلفةٍ كلٌّ منهما يراه كافيًا.
 */
class ApprovingPayrollAndEditingItsAdvancesAtOnceStaysConsistentTest extends TestCase
{
    use DatabaseTruncation;

    private Business $business;

    private User $emp;

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تقفل صفًّا');
        }
        app()->setLocale('ar');
        $this->business = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('p'), 'role' => 'admin', 'status' => 'نشط', 'basic_salary' => 0, 'allowances' => 0]);
        $this->emp = User::create(['business_id' => $this->business->id, 'name' => 'سالم', 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 300, 'allowances' => 0]);
        $this->actingAs($owner);
        $this->get(route('admin.payroll.index'));
    }

    private function otherHand(array $statements, float $holdSeconds)
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $sql = implode('', array_map(fn ($s) => '$p->exec('.var_export($s, true).');', $statements));
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->beginTransaction(); %s usleep(%d); $p->commit();',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            $sql, (int) ($holdSeconds * 1_000_000),
        );
        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc, 'تعذّر تشغيل الاتّصال الآخر');
        usleep(600_000);

        return $proc;
    }

    public function test_a_line_edit_waits_for_an_approval_in_flight_then_is_refused(): void
    {
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $run = PayrollRun::first();
        $line = PayrollLine::first();

        $proc = $this->otherHand([
            "SELECT id FROM payroll_runs WHERE id = {$run->id} FOR UPDATE",
            "UPDATE payroll_runs SET status = 'معتمدة' WHERE id = {$run->id}",
        ], 1.5);

        $this->put(route('admin.payroll.lines.update', $line->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'items' => [['type' => 'penalty', 'amount' => 40]],
        ]);
        proc_close($proc);

        $this->assertSame(0, PayrollDeduction::count(), 'كُتبت بنودٌ بعد أن اعتُمدت المسيرة');
        $this->assertSame(0.0, (float) $line->fresh()->deductions);
    }

    public function test_two_drafts_cannot_both_take_the_same_advance_balance(): void
    {
        $adv = EmployeeAdvance::create(['business_id' => $this->business->id, 'user_id' => $this->emp->id,
            'amount' => 50, 'granted_on' => now()->toDateString()]);
        $this->post(route('admin.payroll.store'), ['period' => now()->format('Y-m')]);
        $line = PayrollLine::first();

        $other = PayrollRun::create(['business_id' => $this->business->id, 'number' => 'PR-2',
            'period' => now()->subMonthNoOverflow()->startOfMonth()->toDateString()]);
        $ol = PayrollLine::create(['payroll_run_id' => $other->id, 'user_id' => $this->emp->id, 'employee_name' => 'سالم',
            'basic' => 300, 'allowances' => 0, 'overtime' => 0, 'deductions' => 0, 'net' => 300]);

        // اتّصالٌ آخر يمسك السلفة ويُدخل قسط 40 في المسودّة الأخرى ثم يُنهي
        $now = now()->toDateTimeString();
        $proc = $this->otherHand([
            "SELECT id FROM employee_advances WHERE id = {$adv->id} FOR UPDATE",
            "INSERT INTO payroll_deductions (business_id, payroll_line_id, type, amount, employee_advance_id, created_at, updated_at) VALUES ({$this->business->id}, {$ol->id}, 'advance_installment', 40, {$adv->id}, '$now', '$now')",
        ], 1.5);

        $this->put(route('admin.payroll.lines.update', $line->id), [
            'basic' => 300, 'allowances' => 0, 'overtime' => 0,
            'items' => [['type' => 'advance_installment', 'amount' => 40, 'employee_advance_id' => $adv->id]],
        ])->assertSessionHasErrors('items.0.amount');
        proc_close($proc);

        $this->assertSame(40.0, (float) PayrollDeduction::where('employee_advance_id', $adv->id)->sum('amount'), 'تجاوزت الأقساطُ رصيد السلفة (50)');
    }
}
