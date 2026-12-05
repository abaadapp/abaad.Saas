<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\EosbSettlement;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\SocialProtectionRate;
use App\Models\User;
use App\Support\EndOfService;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * سباقٌ حقيقيّ على PostgreSQL (يدان): اتّصالٌ آخر (`proc_open`) يمسك المتجر ويكتب ثمّ يُنهي،
 * وطلبُنا يقع وهو ممسوك.
 *
 *  ١ — صفُّ نسبةٍ متداخل: الطلبُ ينتظر قفلَ المتجر ثمّ يرى الصفَّ المكتوب فيُرفض — فلا يمرّ صفّان لفرعٍ وجهةٍ معًا.
 *  ٢ — تسويةُ مكافأة: الأخرى حرّرت الرصيدَ كلَّه قبلنا، فتسويتُنا ترى الرصيدَ صفرًا ولا تحرّر ما حُرِّر مرّتين.
 */
class TwoHandsOnSocialProtectionRowsAndAnEndOfServiceSettlementKeepThemConsistentTest extends TestCase
{
    use DatabaseTruncation, TurnsAccountingPoliciesOn;

    private Business $business;

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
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

    public function test_two_overlapping_rate_rows_saved_at_once_leave_only_the_first(): void
    {
        $b = $this->business->id;
        $now = now()->toDateTimeString();
        $proc = $this->otherHand([
            "SELECT id FROM businesses WHERE id = {$b} FOR UPDATE",
            "INSERT INTO social_protection_rates (business_id, branch_code, party, rate_percent, wage_basis, effective_from, created_at, updated_at) VALUES ({$b}, 'old_age', 'employer', 11, 'gross', '2026-01-01', '{$now}', '{$now}')",
        ], 1.5);

        $this->post(route('admin.payroll.social.store'), [
            'branch_code' => 'old_age', 'party' => 'employer', 'rate_percent' => 12, 'wage_basis' => 'gross', 'effective_from' => '2026-03-01',
        ])->assertSessionHasErrors('effective_from');
        proc_close($proc);

        $this->assertSame(1, SocialProtectionRate::count(), 'مرّ صفّان متداخلان لفرعٍ وجهةٍ واحدة');
        $this->assertSame('11.000', SocialProtectionRate::first()->rate_percent);
    }

    public function test_a_second_settlement_waits_and_does_not_release_the_provision_twice(): void
    {
        $b = $this->business->id;
        $this->policyOn($b, 'payroll_eosb');
        $emp = User::create(['business_id' => $b, 'name' => 'وافد', 'password' => bcrypt('p'), 'role' => 'cashier', 'status' => 'نشط',
            'basic_salary' => 1200, 'allowances' => 0, 'covered_by_art61' => true]);
        $run = PayrollRun::create(['business_id' => $b, 'number' => 'PR-00001', 'period' => '2026-04-01', 'status' => 'معتمدة']);
        PayrollLine::create(['payroll_run_id' => $run->id, 'user_id' => $emp->id, 'employee_name' => 'وافد', 'basic' => 1200, 'allowances' => 0, 'overtime' => 0, 'deductions' => 0, 'net' => 1200, 'eosb_accrued' => 100]);
        $this->assertSame(100000, EndOfService::balance($b, $emp->id));

        $now = now()->toDateTimeString();
        $proc = $this->otherHand([
            "SELECT id FROM businesses WHERE id = {$b} FOR UPDATE",
            "INSERT INTO eosb_settlements (business_id, user_id, amount, released, shortfall, paid_on, method, created_at, updated_at) VALUES ({$b}, {$emp->id}, 100, 100, 0, '2026-05-01', 'نقدي', '{$now}', '{$now}')",
        ], 1.5);

        $this->post(route('admin.payroll.eosb.settle'), ['user_id' => $emp->id, 'amount' => 100, 'paid_on' => '2026-05-02', 'method' => 'نقدي']);
        proc_close($proc);

        $ours = EosbSettlement::orderByDesc('id')->first();
        $this->assertSame(2, EosbSettlement::count());
        $this->assertSame(['100.000', '0.000', '100.000'], [$ours->amount, $ours->released, $ours->shortfall], 'حُرِّر الرصيدُ مرّتين');
        $this->assertSame(0, EndOfService::balance($b, $emp->id));
    }
}
