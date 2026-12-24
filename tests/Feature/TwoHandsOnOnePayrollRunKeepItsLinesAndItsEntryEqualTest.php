<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Support\PayrollMoney;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BuildsAPayrollShop;
use Tests\TestCase;

/**
 * ═══ مسيرةُ رواتبٍ تحت يدين: ما في سطورها هو ما في قيدها، بالبيسة ═══
 *
 * الاعتماد يقفل المسيرة ثمّ يقرأ سطورها. وإضافةُ سطرٍ وحذفُه وحذفُ المسيرة كانت تسأل «أمسودة؟» قبل أيّ قفل ثمّ
 * تكتب: فيقع الاعتمادُ بين السؤال والكتابة، ويبقى في المسيرة سطرٌ لا يعرفه الدفتر — أو في الدفتر راتبٌ لا سطر له.
 *
 * والتداخلُ هنا مفروضٌ لا مُصادَف: عمليّتان بطلبين حقيقيّين؛ الأولى تقف وقد كتبت ولم تُثبِّت (`pg_advisory_lock`)،
 * والثانية تُطلَق حتى تقف على قفلها أو تنتهي، ثمّ تُفلت الأولى.
 */
class TwoHandsOnOnePayrollRunKeepItsLinesAndItsEntryEqualTest extends TestCase
{
    use BuildsAPayrollShop, DatabaseTruncation;

    private const GATE = 770071;

    private const LOCKED = 'warning: المسيرة اعتُمدت — لا تُعدَّل سطورها';

    /** ما تقف عنده اليدُ الأولى: بعد الكتابة وقبل التثبيت */
    private const HOLDS = [
        'approve' => 'App\Models\JournalEntry::created',
        'add' => 'App\Models\PayrollLine::created',
        'update' => 'App\Models\PayrollLine::updated',
        'remove' => 'App\Models\PayrollLine::deleted',
        'destroy' => 'App\Models\PayrollRun::deleted',
    ];

    private PayrollRun $run;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تقفل صفًّا');
        }
        app()->setLocale('ar');
        $this->buildShop();
        // كسورٌ بالبيسة: مجموعٌ يُجمع بالكسور العائمة يفترق هنا
        $this->employee('سالم', 333.333, 0.001);
        $this->employee('مريم', 250.105, 10.010);
        $this->run = $this->openRun();
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::select('select pg_advisory_unlock_all()');
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array{string, string, array} الطريقةُ والعنوانُ والحمولة */
    private function act(string $what, array $payload = []): array
    {
        $first = PayrollLine::where('payroll_run_id', $this->run->id)->orderBy('id')->value('id');

        return [$what, ...match ($what) {
            'approve' => ['POST', route('admin.payroll.approve', $this->run->id, false), []],
            'add' => ['POST', route('admin.payroll.lines.add', $this->run->id, false),
                $payload + ['basic' => '100.007', 'allowances' => '0', 'overtime' => '0.005']],
            'update' => ['PUT', route('admin.payroll.lines.update', $first, false),
                $payload + ['basic' => '400.001', 'allowances' => '0', 'overtime' => '0', 'deductions' => '0']],
            'remove' => ['DELETE', route('admin.payroll.lines.destroy', $first, false), []],
            'destroy' => ['DELETE', route('admin.payroll.destroy', $this->run->id, false), []],
        }];
    }

    /** السطورُ والمجاميعُ والقيدُ وصفوفُ المصروف — كلُّها رقمٌ واحد بالبيسة */
    private function assertWhole(int $lines, int $net): void
    {
        $run = $this->run->fresh();
        $rows = PayrollLine::where('payroll_run_id', $run->id)->get();
        $this->assertCount($lines, $rows, 'عددُ السطور');
        $this->assertSame($rows->count(), $rows->pluck('user_id')->unique()->count(), 'موظّفٌ بسطرين');

        $gross = 0;
        foreach ($rows as $l) {
            $earned = PayrollMoney::of($l->basic) + PayrollMoney::of($l->allowances) + PayrollMoney::of($l->overtime);
            $this->assertSame($earned - PayrollMoney::of($l->deductions), PayrollMoney::of($l->net), 'صافي السطر غيرُ أجزائه');
            $gross += $earned;
            $this->assertSame(PayrollMoney::of($l->net), PayrollMoney::of(Expense::where('payroll_line_id', $l->id)->sole()->amount), 'صفُّ المصروف غيرُ السطر');
        }
        $this->assertSame($rows->count(), Expense::where('business_id', $this->business->id)->whereNotNull('payroll_key')->count(), 'صفُّ مصروفٍ بلا سطر');
        $this->assertSame($net, $rows->sum(fn ($l) => PayrollMoney::of($l->net)));
        $this->assertSame([$gross, $net], [PayrollMoney::of($run->gross), PayrollMoney::of($run->net)], 'مجاميعُ المسيرة غيرُ سطورها');

        $entries = JournalEntry::where('business_id', $this->business->id)->where('sourceable_type', PayrollRun::class)->where('sourceable_id', $run->id);
        if ($run->status === 'مسودة') {
            $this->assertSame(0, $entries->count());

            return;
        }
        $this->assertSame(1, $entries->count(), 'قيدان لمسيرةٍ واحدة');
        $entry = $this->entryOf($run);
        $this->assertSame($gross, PayrollMoney::of($entry['salaries']['d']), 'مصروفُ القيد غيرُ السطور');
        $this->assertSame($net, PayrollMoney::of($entry['salaries_payable']['c']), 'مستحقُّ القيد غيرُ الصافي');
        $this->assertBalanced();
        $this->assertSame(1, ActivityLog::where('business_id', $this->business->id)->where('description', 'like', 'اعتمد مسيرة%')->count());
    }

    /** @return array<string, array{string}> */
    public static function writes(): array
    {
        return ['إضافة سطر' => ['add'], 'تعديل سطر' => ['update'], 'حذف سطر' => ['remove'], 'حذف المسيرة' => ['destroy']];
    }

    #[DataProvider('writes')]
    public function test_a_write_that_waited_for_a_committed_approval_changes_nothing(string $write): void
    {
        $late = $this->employee('متأخّر', 0);
        [$a, $w] = $this->race($this->act('approve'), $this->act($write, $write === 'add' ? ['user_id' => $late->id] : []));

        $this->assertStringStartsWith('success: ', $a);
        $this->assertSame($write === 'destroy' ? 'warning: المسيرة دخلت الدفتر — لا تُحذف' : self::LOCKED, $w);
        $this->assertSame('معتمدة', $this->run->fresh()->status);
        $this->assertWhole(2, 333334 + 260115);
        $this->assertSame(0, ActivityLog::where('description', 'like', 'حذف مسيرة%')->count());
    }

    /** @return array<string, array{string, int, int}> */
    public static function writesBefore(): array
    {
        return ['إضافة سطر' => ['add', 3, 333334 + 260115 + 100012], 'تعديل سطر' => ['update', 2, 400001 + 260115], 'حذف سطر' => ['remove', 1, 260115]];
    }

    #[DataProvider('writesBefore')]
    public function test_an_approval_that_waited_for_a_committed_write_posts_it(string $write, int $lines, int $net): void
    {
        $late = $this->employee('متأخّر', 0);
        [$w, $a] = $this->race($this->act($write, $write === 'add' ? ['user_id' => $late->id] : []), $this->act('approve'));

        $this->assertStringNotContainsString('اعتُمدت', $w);
        $this->assertStringStartsWith('success: ', $a);
        $this->assertSame('معتمدة', $this->run->fresh()->status);
        $this->assertWhole($lines, $net);
    }

    public function test_an_approval_that_waited_for_the_runs_deletion_posts_nothing(): void
    {
        [, $a] = $this->race($this->act('destroy'), $this->act('approve'));

        $this->assertStringStartsWith('info: ', $a);
        $this->assertNull($this->run->fresh());
        $this->assertSame(0, JournalEntry::where('business_id', $this->business->id)->where('sourceable_type', PayrollRun::class)->count());
    }

    public function test_an_approval_that_waited_while_the_run_was_emptied_is_refused(): void
    {
        PayrollLine::where('payroll_run_id', $this->run->id)->orderByDesc('id')->first()->delete();
        $this->run->recalculate();

        [, $a] = $this->race($this->act('remove'), $this->act('approve'));

        $this->assertSame('danger: مسيرةٌ بلا صافٍ لا تُعتمد', $a);
        $this->assertSame('مسودة', $this->run->fresh()->status);
        $this->assertSame(0, JournalEntry::where('business_id', $this->business->id)->where('sourceable_type', PayrollRun::class)->count());
    }

    public function test_two_approvals_post_one_entry(): void
    {
        [, $b] = $this->race($this->act('approve'), $this->act('approve'));

        $this->assertSame('info: المسيرة معتمدةٌ أصلًا', $b);
        $this->assertWhole(2, 333334 + 260115);
    }

    public function test_two_additions_of_one_employee_leave_one_line(): void
    {
        $late = $this->employee('متأخّر', 0);
        [, $b] = $this->race($this->act('add', ['user_id' => $late->id]), $this->act('add', ['user_id' => $late->id]));

        $this->assertSame('error: للموظّف سطرٌ في هذه المسيرة أصلًا.', $b);
        $this->assertWhole(3, 333334 + 260115 + 100012);
    }

    public function test_two_additions_of_two_employees_are_both_in_the_totals(): void
    {
        $x = $this->employee('أوّل', 0);
        $y = $this->employee('ثانٍ', 0);
        $this->race($this->act('add', ['user_id' => $x->id]), $this->act('add', ['user_id' => $y->id, 'basic' => '7.003', 'overtime' => '0']));

        $this->assertWhole(4, 333334 + 260115 + 100012 + 7003);
    }

    public function test_an_edit_that_waited_for_another_edit_writes_every_part_it_was_given(): void
    {
        // الثانيةُ تُعيد الأساسيَّ إلى ما كان قبل الأولى: نسختُها القديمة تظنّه لم يتغيّر
        $this->race($this->act('update'), $this->act('update', ['basic' => '333.333', 'allowances' => '0.002']));

        $this->assertWhole(2, 333335 + 260115);
    }

    public function test_a_line_removed_twice_is_removed_once_and_an_edit_of_it_is_not_found(): void
    {
        [, $b] = $this->race($this->act('remove'), $this->act('update'));

        $this->assertSame('404', $b);
        $this->assertWhole(1, 260115);
    }

    /** @return array{string, string} ما ردّت به كلُّ يد */
    private function race(array $first, array $second): array
    {
        DB::select('select pg_advisory_lock(?)', [self::GATE]);
        $a = $this->spawn('hand_one', $first, self::HOLDS[$first[0]]);
        $this->waitFor("application_name = 'hand_one' and wait_event_type = 'Lock' and wait_event = 'advisory'", null, 'اليدُ الأولى لم تبلغ وقفتها');
        $b = $this->spawn('hand_two', $second, null);
        $this->waitFor("application_name = 'hand_two' and wait_event_type = 'Lock' and wait_event in ('transactionid', 'tuple')", $b[0], 'اليدُ الثانية لم تقف ولم تنتهِ');
        DB::select('select pg_advisory_unlock(?)', [self::GATE]);

        return [$this->finish($a), $this->finish($b)];
    }

    /** وتكفي نهايةُ العمليّة: يدٌ لا تقف على قفلٍ هي نفسُها ما يُختبَر — والحكمُ لما بقي في القاعدة */
    private function waitFor(string $where, $orEnded, string $why): void
    {
        $until = microtime(true) + 30;
        while (microtime(true) < $until) {
            if (DB::selectOne("select count(*) as n from pg_stat_activity where datname = current_database() and {$where}")->n > 0
                || ($orEnded && ! proc_get_status($orEnded)['running'])) {
                return;
            }
            usleep(20000);
        }
        DB::select('select pg_advisory_unlock_all()');
        $this->fail($why);
    }

    private function spawn(string $name, array $act, ?string $holdOn): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array', 'BROADCAST_CONNECTION' => 'null',
            'LOG_CHANNEL' => 'stderr', 'LOG_LEVEL' => 'error', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $script = (string) tempnam(sys_get_temp_dir(), 'payrace');
        file_put_contents($script, <<<'PHP'
            <?php
            [, $root, $in] = $argv; $in = json_decode($in, true);
            require $root.'/vendor/autoload.php'; $app = require $root.'/bootstrap/app.php';
            $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); app()->setLocale('ar');
            use Illuminate\Support\Facades\DB;
            DB::statement("set application_name = '{$in['name']}'");
            if ($in['hold']) {
                [$model, $event] = explode('::', $in['hold']);
                $held = false;
                $model::$event(function () use (&$held, $in) {
                    if (! $held) { $held = true; DB::select('select pg_advisory_xact_lock_shared(?)', [$in['gate']]); }
                });
            }
            auth()->setUser(App\Models\User::findOrFail($in['owner']));
            [, $method, $url, $payload] = $in['act'];
            $response = app(Illuminate\Contracts\Http\Kernel::class)->handle(Illuminate\Http\Request::create($url, $method, $payload, [], [], ['HTTP_ACCEPT' => 'text/html', 'REMOTE_ADDR' => '127.0.0.1']));
            $toast = app('session')->get('toast');
            $errors = app('session')->get('errors');
            $errors = is_object($errors) && method_exists($errors, 'all') ? $errors->all() : Illuminate\Support\Arr::flatten(array_map(fn ($bag) => $bag['messages'] ?? $bag, (array) $errors));
            echo $toast ? $toast['type'].': '.$toast['msg'] : ($errors ? 'error: '.implode(' | ', $errors) : $response->getStatusCode());
            PHP);
        $in = ['name' => $name, 'act' => $act, 'hold' => $holdOn, 'gate' => self::GATE, 'owner' => $this->owner->id];
        $proc = proc_open([PHP_BINARY, $script, base_path(), json_encode($in)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    private function finish(array $hand): string
    {
        [$proc, $pipes, $script] = $hand;
        $out = trim((string) stream_get_contents($pipes[1]));
        fclose($pipes[1]);
        proc_close($proc);
        $log = (string) @file_get_contents($script.'.err');
        @unlink($script);
        @unlink($script.'.err');
        $this->assertStringNotContainsString('40P01', $log, 'جمودٌ: '.mb_substr($log, 0, 300));

        return $out;
    }
}
