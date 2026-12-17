<?php

namespace Tests\Feature;

use App\Console\Commands\DeployStateCommand;
use App\Support\DeployState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * #299 · النشرُ يقرأ عمرَ كلّ حجزٍ ومهمّةٍ بالساعة التي كتبته — ولا يتغيّر قرارُه.
 *
 * ═══ ما تغيّر ═══
 *
 * `DeployState` كان يطرح بـ`time()`، وصار يطرح بـ`now()->getTimestamp()`. والطابورُ نفسُه
 * (`Illuminate\Queue\DatabaseQueue`) يكتب `reserved_at` بـ`Carbon::now()->getTimestamp()`:
 * فالعمرُ يُقرأ الآن بالساعة التي كتبته. وعلى الخادم لا يثبّت شيءٌ الساعة، فالساعتان واحدة.
 *
 * ═══ ما يثبته هذا الملفّ ═══
 *
 *   1. لا كودَ إنتاجٍ يثبّت الساعة، والساعتان واحدةٌ حين لا تُثبَّت.
 *   2. الطابورُ الحقيقيّ يكتب الحجزَ بالساعة التي يقرؤها النشر.
 *   3. المنطقةُ الزمنيّة لا تغيّر عمرًا ولا قرارًا.
 *   4. القرارُ ينقلب عند الحدّ نفسه (المهلة + الهامش، وبدءُ العامل + ثانيتين)، لا قبله ولا بعده.
 *   5. ما يتغيّر بين سؤالين (حجزٌ يُؤخذ أو يُترك، مهمّةٌ تبدأ أو تنتهي، ثانيةٌ تمرّ) يُرى في السؤال التالي.
 *
 * والشرطُ القديم (75 ثانيةً بالضبط) واختبارُ /proc الحقيقيّ في `TheDeployAsksTheAppWhatStillRunsTest` كما هما.
 */
class TheDeployReadsEveryAgeOnTheClockThatWroteItTest extends TestCase
{
    use RefreshDatabase;

    /** لحظةٌ بعيدةٌ عن ساعة الجهاز: من يطرح بـ`time()` يقرأ عمرًا خاطئًا لا يخفى */
    private const FAR = '2031-03-14 09:26:53';

    private string $phpZone = '';

    protected function setUp(): void
    {
        parent::setUp();
        $this->phpZone = date_default_timezone_get();
        $this->travelTo(Carbon::parse(self::FAR, 'UTC'));
        config(['queue.default' => 'database', 'queue.connections.database.retry_after' => 90]);
        DeployState::fakeProcesses([$this->worker(11, 3600)]);
    }

    protected function tearDown(): void
    {
        DeployState::fakeProcesses(null);
        date_default_timezone_set($this->phpZone);
        parent::tearDown();
    }

    private function worker(int $pid, int $startedSecondsAgo): array
    {
        return ['pid' => $pid, 'started' => now()->getTimestamp() - $startedSecondsAgo, 'argv' => ['/usr/bin/php', '/var/www/abaad/artisan', 'queue:work', '--queue=whatsapp,default']];
    }

    private function task(int $pid, int $startedSecondsAgo, string $command = 'backup:run'): array
    {
        return ['pid' => $pid, 'started' => now()->getTimestamp() - $startedSecondsAgo, 'argv' => ['/usr/bin/php8.4', 'artisan', $command]];
    }

    private function payload(?int $timeout = null, string $name = 'App\\Jobs\\SendWhatsAppMessage'): string
    {
        return (string) json_encode(['uuid' => (string) Str::uuid(), 'displayName' => $name, 'job' => 'Illuminate\\Queue\\CallQueuedHandler@call',
            'timeout' => $timeout, 'maxTries' => null, 'data' => ['commandName' => $name, 'command' => 'O:8:"stdClass":0:{}']]);
    }

    /** حجزٌ زُرع بعمره — كما يكتبه الطابور: `reserved_at` طابعٌ بالثواني */
    private function reservedAgo(int $seconds, ?int $timeout = null, string $queue = 'whatsapp'): int
    {
        return (int) DB::table('jobs')->insertGetId([
            'queue' => $queue,
            'payload' => $this->payload($timeout),
            'attempts' => 1,
            'reserved_at' => now()->getTimestamp() - $seconds,
            'available_at' => now()->getTimestamp() - $seconds,
            'created_at' => now()->getTimestamp() - $seconds,
        ]);
    }

    private function rc(): int
    {
        return Artisan::call('abaad:deploy-state');
    }

    /* ═══ 1 · على الخادم الساعتان واحدة ═══ */

    public function test_no_production_code_pins_the_clock(): void
    {
        $pins = '/(setTestNow|travelTo|travelBack|freezeTime|freezeSecond|Date::use\(|Date::useCallable|Carbon::setTestNow)/';
        $found = [];
        foreach (['app', 'bootstrap', 'config', 'routes', 'database'] as $dir) {
            $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path($dir), \FilesystemIterator::SKIP_DOTS));
            foreach ($it as $file) {
                if ($file->getExtension() !== 'php' || str_contains($file->getPathname(), '/bootstrap/cache/')) {
                    continue;
                }
                if (preg_match($pins, (string) file_get_contents($file->getPathname()))) {
                    $found[] = str_replace(base_path().'/', '', $file->getPathname());
                }
            }
        }

        /*
         * واستثناءٌ واحدٌ مسمّى: سنةُ مستودع الكيماويات التجريبيّ تُعاد على ساعةٍ مضبوطةٍ على
         * كلّ حدثٍ (`DemoChemicalsYear::run`) — فيُؤرَّخ كلُّ مستندٍ بيومه من بابه. وتُعاد الساعةُ
         * إلى ما كانت عليه في `finally` قبل أن يخرج البناء، فلا يرى ما بعده ساعةً مثبّتة.
         */
        $year = 'app/Support/DemoChemicalsYear.php';
        $this->assertContains($year, $found, 'الاستثناءُ لم يعد يثبّت الساعة — احذفه من هنا');
        $this->assertMatchesRegularExpression('/finally\s*\{[^}]*Carbon::setTestNow\(\$frozen\)/s',
            (string) file_get_contents(base_path($year)), 'سنةُ الديمو تُعيد الساعة في finally');

        $this->assertSame([], array_values(array_diff($found, [$year])), 'كودُ إنتاجٍ يثبّت الساعة: لن تكون now() هي time() على الخادم');
    }

    public function test_an_unpinned_laravel_clock_reads_the_system_clock(): void
    {
        $this->travelBack();
        Carbon::setTestNow();

        foreach (range(1, 50) as $_) {
            $before = time();
            $laravel = now()->getTimestamp();
            $after = time();
            $this->assertGreaterThanOrEqual($before, $laravel);
            $this->assertLessThanOrEqual($after, $laravel);
        }
    }

    public function test_freezing_laravels_clock_leaves_the_system_clock_that_the_proc_test_reads(): void
    {
        // setUp ثبّت ساعةَ Laravel على 2031. واختبارُ /proc الحقيقيّ يقارن بدءَ عمليّةٍ حقيقيّة من النواة
        // بـ`time()` — وهذه لم تتحرّك معها: فما زال اختبارًا على الساعة الحقيقيّة
        $far = Carbon::parse(self::FAR, 'UTC')->getTimestamp();
        $this->assertSame($far, now()->getTimestamp());
        $this->assertLessThan($far - 86_400, time(), 'تثبيتُ ساعة Laravel حرّك ساعةَ النظام');
    }

    /* ═══ 2 · الطابورُ يكتب بالساعة التي يقرؤها النشر ═══ */

    public function test_the_real_queue_reserves_on_the_clock_the_deploy_reads(): void
    {
        $queue = app('queue')->connection('database');
        $queue->pushRaw($this->payload(), 'whatsapp');
        $job = $queue->pop('whatsapp');
        $this->assertNotNull($job, 'العاملُ لم يحجز');

        $reservedAt = (int) DB::table('jobs')->value('reserved_at');
        $this->assertSame(now()->getTimestamp(), $reservedAt, 'الطابورُ يكتب الحجزَ بساعة Laravel');

        $this->travel(45)->seconds();
        $running = DeployState::runningJobs();

        $this->assertCount(1, $running);
        $this->assertSame(45, $running[0]['seconds'], 'العمرُ بالساعة التي كتبته');
        $this->assertSame(DeployStateCommand::BUSY, $this->rc());

        // ويمضي حتى مهلة العامل وهامشها (60 ← 90 retry_after + 30): ما بعدها متروك
        $this->travel(120 - 45 + 1)->seconds();
        $this->assertSame([], DeployState::runningJobs());
        $this->assertSame(1, DeployState::abandonedReservations());
        $this->assertSame(DeployStateCommand::IDLE, $this->rc());
    }

    public function test_a_scheduled_task_is_aged_on_the_same_clock(): void
    {
        DeployState::fakeProcesses([$this->worker(11, 3600), $this->task(201, 75)]);

        $tasks = DeployState::runningTasks();

        $this->assertSame([['pid' => 201, 'command' => 'backup:run', 'seconds' => 75]], $tasks);
    }

    /* ═══ 3 · المنطقةُ الزمنيّة لا تغيّر عمرًا ولا قرارًا ═══ */

    public function test_no_timezone_moves_an_age_or_a_decision(): void
    {
        $this->reservedAgo(40);                 // تجري
        $this->reservedAgo(121);                // متروكة: 121 > 90 + 30
        $this->reservedAgo(600, 3600, 'default'); // مهلةُ ساعة: تجري
        DeployState::fakeProcesses([$this->worker(11, 3600), $this->task(201, 75)]);

        $baseline = null;
        $zones = ['UTC', 'Asia/Muscat', 'America/St_Johns', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];
        foreach ($zones as $app) {
            foreach ($zones as $php) {
                date_default_timezone_set($php);
                config(['app.timezone' => $app]);
                $this->travelTo(Carbon::parse(self::FAR, 'UTC')->setTimezone($app));

                $seen = [
                    'jobs' => array_map(fn ($j) => [$j['id'], $j['seconds']], DeployState::runningJobs()),
                    'abandoned' => DeployState::abandonedReservations(),
                    'tasks' => DeployState::runningTasks(),
                    'rc' => $this->rc(),
                ];
                $baseline ??= $seen;
                $this->assertSame($baseline, $seen, "التطبيق $app · PHP $php");
            }
        }

        $this->assertSame(DeployStateCommand::BUSY, $baseline['rc']);
        $this->assertSame([40, 600], array_column($baseline['jobs'], 1));
        $this->assertSame(1, $baseline['abandoned']);
    }

    /* ═══ 4 · القرارُ ينقلب عند الحدّ نفسه ═══ */

    /** @return iterable<string, array{0: ?int, 1: int, 2: int}> مهلةُ المهمّة، وretry_after، والحدّ */
    public static function limits(): iterable
    {
        // الحدّ = max(retry_after, المهلة أو مهلة العامل 60) + هامش 30 — كما في main
        yield 'بلا مهلة معلنة' => [null, 90, 120];
        yield 'مهلة أقصر من retry_after' => [30, 90, 120];
        yield 'مهلة ساعة' => [3600, 90, 3630];
        yield 'retry_after أطول' => [null, 200, 230];
        // وretry_after أقصرُ من مهلة العامل: مهلةُ العامل (60) هي التي تقرّر
        yield 'retry_after أقصر من مهلة العامل' => [null, 30, 90];
    }

    #[DataProvider('limits')]
    public function test_a_reservation_flips_from_running_to_left_exactly_at_its_limit(?int $timeout, int $retryAfter, int $limit): void
    {
        config(['queue.connections.database.retry_after' => $retryAfter]);
        $this->assertSame($limit, max($retryAfter, $timeout ?? DeployState::WORKER_TIMEOUT) + DeployState::GRACE);

        // عاملٌ حيٌّ بدأ قبل كلّ حجز: الحدُّ وحده يقرّر هنا
        DeployState::fakeProcesses([$this->worker(11, $limit + 3600)]);
        foreach ([$limit - 1 => true, $limit => true, $limit + 1 => false] as $age => $runs) {
            DB::table('jobs')->delete();
            $this->reservedAgo($age, $timeout);

            $this->assertSame($runs ? 1 : 0, count(DeployState::runningJobs()), "عمره $age والحدّ $limit");
            $this->assertSame($runs ? 0 : 1, DeployState::abandonedReservations(), "عمره $age والحدّ $limit");
            $this->assertSame($runs ? DeployStateCommand::BUSY : DeployStateCommand::IDLE, $this->rc(), "عمره $age والحدّ $limit");
        }
    }

    public function test_a_job_with_no_limit_runs_at_any_age(): void
    {
        DeployState::fakeProcesses([$this->worker(11, 11 * 365 * 86_400)]);
        foreach ([0, 1, 86_400, 10 * 365 * 86_400] as $age) {
            DB::table('jobs')->delete();
            $this->reservedAgo($age, 0);
            $this->assertCount(1, DeployState::runningJobs(), "مهلةٌ صفرٌ بعمر $age");
        }
    }

    public function test_the_worker_that_holds_a_reservation_may_have_started_two_seconds_after_it_and_no_more(): void
    {
        $id = $this->reservedAgo(20);
        $reservedAt = (int) DB::table('jobs')->where('id', $id)->value('reserved_at');

        foreach ([0 => true, 2 => true, 3 => false] as $after => $held) {
            DeployState::fakeProcesses([['pid' => 11, 'started' => $reservedAt + $after, 'argv' => ['php', 'artisan', 'queue:work']]]);
            $this->assertSame($held ? 1 : 0, count(DeployState::runningJobs()), "بدأ العاملُ بعد الحجز بـ$after ثانية");
        }
    }

    public function test_a_scheduled_task_holds_the_deploy_at_any_age(): void
    {
        foreach ([0, 1, 75, 86_400] as $age) {
            DeployState::fakeProcesses([$this->worker(11, 3600), $this->task(201, $age)]);
            $this->assertSame(DeployStateCommand::BUSY, $this->rc(), "مهمّةٌ مجدولةٌ عمرها $age");
        }
        DeployState::fakeProcesses([$this->worker(11, 3600)]);
        $this->assertSame(DeployStateCommand::IDLE, $this->rc());
    }

    /* ═══ 5 · ما يتغيّر بين سؤالين ═══ */

    public function test_what_changes_between_two_reads_is_seen_by_the_next_one(): void
    {
        $queue = app('queue')->connection('database');
        $this->assertSame(DeployStateCommand::IDLE, $this->rc(), 'لا شيء');

        // حجزٌ يؤخذ بين سؤالين
        $queue->pushRaw($this->payload(), 'whatsapp');
        $this->assertSame(DeployStateCommand::IDLE, $this->rc(), 'تنتظر عاملًا: لا تجري');
        $job = $queue->pop('whatsapp');
        $this->assertSame(DeployStateCommand::BUSY, $this->rc(), 'حُجزت');

        // ويُترك (تُعاد إلى الطابور) بين سؤالين
        $job->release(0);
        $this->assertSame(DeployStateCommand::IDLE, $this->rc(), 'أُعيدت: لا تجري');

        // وتُحجز من جديد ثمّ تنتهي
        $job = $queue->pop('whatsapp');
        $this->assertSame(DeployStateCommand::BUSY, $this->rc());
        $job->delete();
        $this->assertSame(DeployStateCommand::IDLE, $this->rc(), 'انتهت');

        // ومهمّةٌ مجدولةٌ تبدأ ثمّ تنتهي بين سؤالين
        DeployState::fakeProcesses([$this->worker(11, 3600), $this->task(201, 0)]);
        $this->assertSame(DeployStateCommand::BUSY, $this->rc(), 'بدأت');
        DeployState::fakeProcesses([$this->worker(11, 3600)]);
        $this->assertSame(DeployStateCommand::IDLE, $this->rc(), 'انتهت');

        // وثانيةٌ تمرّ بين سؤالين عند الحدّ: 120 تجري، 121 متروكة
        $this->reservedAgo(120);
        $this->assertSame(DeployStateCommand::BUSY, $this->rc(), 'عند الحدّ');
        $this->travel(1)->seconds();
        $this->assertSame(DeployStateCommand::IDLE, $this->rc(), 'بعده بثانية');
    }
}
