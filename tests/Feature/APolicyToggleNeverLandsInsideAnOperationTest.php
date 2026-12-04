<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\AccountingPolicies;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * تبديلُ سياسةٍ لا يقع في وسط عمليّة — على PostgreSQL باتّصالين حقيقيّين (`AccountingPolicies::set`).
 *
 * ═══ لمَ ═══
 *
 * العمليّةُ الماليّة تأخذ قفلَ المتجر ثمّ تقرأ سياستَها وتكتب بها (`Ledger::post`). ولو
 * كتب التبديلُ بلا ذلك القفل لقرأت العمليّةُ «مطفأة» في أوّلها و«مشغّلة» في آخرها —
 * نصفُ مستندٍ بسياسة ونصفُه بأخرى. فالتبديلُ يأخذ القفلَ نفسَه أوّلًا: ينتظر العمليّةَ
 * حتى تُثبت، وعمليّةٌ تبدأ بعده تقرأ ما كتبه كلَّه.
 *
 * ═══ كيف ═══
 *
 * عمليّةُ PHP مستقلّة تأخذ قفلَ المتجر وتقرأ صفَّ السياسة، وتمسكه ثانيةً ونصفًا ثمّ
 * تقرؤه ثانيةً. والتبديلُ هنا يبدأ في أثنائها: يجب أن ينتظر، وأن تقرأ هي القيمةَ نفسَها
 * مرّتين. وSQLite لا تُبقي معاملتين مفتوحتين معًا، فيُتخطّى عليها.
 *
 * ═══ والتبعيّةُ تُسأل تحت القفل نفسِه ═══
 *
 * سياسةٌ تعتمد على أخرى لا تُشغَّل قبلها، والأساسُ لا يُطفأ وهي مشغّلة (قرارُ المالك
 * 2026-12-01). ولو سُئل ذلك قبل القفل لأطفأت يدٌ أخرى الأساسَ بين السؤال والكتابة،
 * فتبقى سياسةٌ مشغّلةٌ بلا أساسها. فيدٌ تمسك القفلَ وتُطفئ الأساس — أو تشغّل ما يعتمد
 * عليه — والتبديلُ هنا ينتظرها ثمّ يُردّ بما كتبته، ولا يُكتب حرف.
 */
class APolicyToggleNeverLandsInsideAnOperationTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        AccountingPolicies::fake(['alpha' => ['label' => 'سياسة ألف', 'warning' => 'تحذير ألف', 'available' => true]]);
        $this->shop = Business::create(['name' => 'متجر السباق', 'type' => 'عام', 'status' => 'نشط']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'مالك السباق', 'email' => 'owner@policy-race.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /**
     * عمليّةٌ في يدٍ أخرى: تقفل المتجر، وتقرأ السياسةَ مرّتين بينهما `$hold` ثانية.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function operation(float $hold = 1.5): array
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $bid = (int) $this->shop->id;
        $key = AccountingPolicies::PREFIX.'alpha';
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);'
            .' $p->beginTransaction(); $p->query("SELECT id FROM businesses WHERE id = %d FOR UPDATE")->fetchAll();'
            .' $read = fn () => $p->query("SELECT value FROM settings WHERE business_id = %d AND key = %s ORDER BY id DESC LIMIT 1")->fetchColumn();'
            .' $first = $read(); fwrite(STDOUT, "locked\n"); fflush(STDOUT); usleep(%d); $second = $read(); $p->commit();'
            .' fwrite(STDOUT, json_encode([$first, $second]));',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            $bid, $bid, "'".$key."'", (int) ($hold * 1_000_000),
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc);
        // ورسالةُ الفشل تُقرأ عند الفشل وحده: قراءةُ خطأ العمليّة تنتظر انتهاءها — فتُلغي السباقَ كلَّه
        if (fgets($pipes[1]) !== "locked\n") {
            $this->fail('لم تأخذ العمليّةُ قفلَ المتجر: '.stream_get_contents($pipes[2]));
        }

        return [$proc, $pipes];
    }

    /** @return list<mixed> ما قرأته العمليّة مرّتين */
    private function finish($proc, array $pipes, bool $reads = true): array
    {
        $out = stream_get_contents($pipes[1]);
        $err = stream_get_contents($pipes[2]);
        proc_close($proc);
        $this->assertSame('', trim((string) $err), 'سقطت العمليّة');

        return $reads ? json_decode((string) $out, true) : [];
    }

    /**
     * يدٌ أخرى تمسك قفلَ المتجر وتكتب `$sql` (بلا معاملاتٍ مربوطة)، ثمّ تُثبت بعد `$hold` ثانية.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function holding(string $sql, float $hold = 1.5): array
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);'
            .' $p->beginTransaction(); $p->query("SELECT id FROM businesses WHERE id = %d FOR UPDATE")->fetchAll(); $p->exec(%s);'
            .' fwrite(STDOUT, "locked\n"); fflush(STDOUT); usleep(%d); $p->commit();',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            (int) $this->shop->id, var_export($sql, true), (int) ($hold * 1_000_000),
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc);
        if (fgets($pipes[1]) !== "locked\n") {
            $this->fail('لم تأخذ اليدُ الأخرى قفلَ المتجر: '.stream_get_contents($pipes[2]));
        }

        return [$proc, $pipes];
    }

    private function dependent(): void
    {
        app()->setLocale('ar');
        AccountingPolicies::fake([
            'alpha' => ['label' => 'سياسة ألف', 'warning' => 'تحذير ألف', 'available' => true],
            'beta' => ['label' => 'سياسة باء', 'warning' => 'تحذير باء', 'available' => true, 'depends_on' => ['alpha']],
        ]);
    }

    public function test_a_dependent_waits_for_a_hand_turning_its_base_off_and_is_refused_by_what_it_wrote(): void
    {
        $this->dependent();
        AccountingPolicies::set($this->shop->id, 'alpha', true, $this->owner, true);
        $logs = DB::table('activity_logs')->count();

        [$proc, $pipes] = $this->holding(sprintf(
            "UPDATE settings SET value = NULL WHERE business_id = %d AND key = '%s'", $this->shop->id, AccountingPolicies::PREFIX.'alpha',
        ));
        $t = microtime(true);
        try {
            AccountingPolicies::set($this->shop->id, 'beta', true, $this->owner, true);
            $this->fail('شُغّلت سياسةٌ وأساسُها يُطفأ تحت القفل');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('شغّل «سياسة ألف» أوّلًا', $e->errors()['enabled'][0]);
        }
        $waited = microtime(true) - $t;
        $this->finish($proc, $pipes, false);

        $this->assertGreaterThan(1.0, $waited, 'سُئلت التبعيّةُ قبل قفل المتجر');
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'beta'));
        $this->assertSame(0, DB::table('settings')->where('key', AccountingPolicies::PREFIX.'beta')->count(), 'كُتب صفٌّ لسياسةٍ رُدّت');
        $this->assertSame($logs, DB::table('activity_logs')->count(), 'قُيّد تبديلٌ رُدّ');
    }

    public function test_a_base_waits_for_a_hand_turning_its_dependent_on_and_is_refused_by_what_it_wrote(): void
    {
        $this->dependent();
        AccountingPolicies::set($this->shop->id, 'alpha', true, $this->owner, true);
        $since = DB::table('settings')->where('key', AccountingPolicies::PREFIX.'alpha')->value('value');

        [$proc, $pipes] = $this->holding(sprintf(
            "INSERT INTO settings (business_id, key, value, created_at, updated_at) VALUES (%d, '%s', '%s', now(), now())",
            $this->shop->id, AccountingPolicies::PREFIX.'beta', now()->startOfSecond()->format('Y-m-d\TH:i:sP'),
        ));
        $t = microtime(true);
        try {
            AccountingPolicies::set($this->shop->id, 'alpha', false, $this->owner, true);
            $this->fail('أُطفئ أساسٌ وما يعتمد عليه يُشغَّل تحت القفل');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('أطفئ «سياسة باء» أوّلًا', $e->errors()['enabled'][0]);
        }
        $waited = microtime(true) - $t;
        $this->finish($proc, $pipes, false);

        $this->assertGreaterThan(1.0, $waited, 'سُئلت التبعيّةُ قبل قفل المتجر');
        $this->assertSame($since, DB::table('settings')->where('key', AccountingPolicies::PREFIX.'alpha')->value('value'), 'مُسّ الأساس');
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'beta'));
    }

    public function test_a_toggle_waits_for_the_operation_in_flight_which_reads_one_value_throughout(): void
    {
        [$proc, $pipes] = $this->operation();

        $t = microtime(true);
        AccountingPolicies::set($this->shop->id, 'alpha', true, $this->owner, true);
        $waited = microtime(true) - $t;

        $reads = $this->finish($proc, $pipes);
        $this->assertSame([false, false], $reads, 'قرأت العمليّةُ سياستين — وقع التبديلُ في وسطها');
        $this->assertGreaterThan(1.0, $waited, 'لم ينتظر التبديلُ العمليّةَ الماسكةَ قفلَ المتجر');
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'alpha'));
    }

    public function test_an_operation_after_the_toggle_reads_its_value_throughout_and_turning_off_waits_alike(): void
    {
        AccountingPolicies::set($this->shop->id, 'alpha', true, $this->owner, true);
        $since = DB::table('settings')->where('key', AccountingPolicies::PREFIX.'alpha')->value('value');

        [$proc, $pipes] = $this->operation();
        AccountingPolicies::set($this->shop->id, 'alpha', false, $this->owner, true);

        $this->assertSame([$since, $since], $this->finish($proc, $pipes), 'أُطفئت السياسةُ في وسط عمليّة');
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
    }
}
