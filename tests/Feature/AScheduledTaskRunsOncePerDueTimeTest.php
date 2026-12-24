<?php

namespace Tests\Feature;

use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Console\Scheduling\ScheduleRunCommand;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ مهمّةٌ مجدولةٌ تجري مرّةً لكلّ موعد — ولو عمل مجدولان ═══
 *
 * ‏`withoutOverlapping` وحده يحرّر قفلَه حين تنتهي المهمّة، فمجدولٌ ثانٍ في الدقيقة نفسها يعيدها:
 * بريدٌ مرّتين، وعملٌ على المال يُسأل عنه مرّتين. و`onOneServer` يطالب بالموعد في `cache_locks` ولا يحرّره.
 *
 * والصفُّ نفسُه يطالب به مجدولُ Node أثناء النقل، فاسمُه عقدٌ بين النظامين: يُثبَّت هنا حرفًا.
 */
class AScheduledTaskRunsOncePerDueTimeTest extends TestCase
{
    // لا معاملةَ حول الاختبار: القفلُ يُدرج فيُردّ بالمفتاح المكرّر، وPostgreSQL تُبطل المعاملةَ عندها — ومجدولُ الإنتاج بلا معاملة
    use DatabaseTruncation;

    protected function setUp(): void
    {
        parent::setUp();
        // مخزنُ الإنتاج، لا مصفوفةُ الاختبار: القفلُ صفٌّ تراه كلُّ عمليّة
        config(['cache.default' => 'database']);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** `schedule:run` في عمليّةٍ جديدة: جدولٌ جديدٌ وأمرٌ جديد، والقاعدةُ وحدها مشتركة */
    private function schedulerRuns(\ArrayObject $ran, bool $once = true): void
    {
        $schedule = new Schedule;
        $task = $schedule->call(fn () => $ran->append(now()->format('H:i:s')))->everyMinute()->name('test-task')->withoutOverlapping();
        if ($once) {
            $task->onOneServer();
        }
        $this->app->instance(Schedule::class, $schedule);
        // الأمرُ مفردٌ في الحاوية ويحفظ لحظةَ بدئه: يُنسى كما تنساه عمليّةٌ جديدة
        $this->app->forgetInstance(ScheduleRunCommand::class);
        $this->app->make(Kernel::class)->setArtisan(null);
        $this->artisan('schedule:run')->assertSuccessful();
    }

    public function test_every_task_on_the_real_schedule_claims_its_due_time(): void
    {
        $events = $this->app->make(Schedule::class)->events();

        $this->assertGreaterThan(30, count($events), 'الضابط: الجدولُ الحقيقيّ مقروء');
        $this->assertSame([], array_values(array_map(
            fn (Event $e) => (string) $e->command,
            array_filter($events, fn (Event $e) => ! $e->onOneServer),
        )), 'مهمّةٌ كُتبت بعد آخر سطرٍ في routes/console.php فلا تطالب بموعدها');
        // واسمان لمهمّتين مختلفتين لا يلتقيان: وإلّا أسقطت إحداهما الأخرى
        $names = array_map(fn (Event $e) => $e->mutexName(), $events);
        $this->assertSame($names, array_values(array_unique($names)));
    }

    public function test_two_schedulers_in_the_same_minute_run_it_once_and_the_next_minute_runs_again(): void
    {
        $ran = new \ArrayObject;

        $this->travelTo('2026-03-10 01:30:02');
        $this->schedulerRuns($ran);
        $this->travelTo('2026-03-10 01:30:41');
        $this->schedulerRuns($ran);
        $this->assertSame(['01:30:02'], $ran->getArrayCopy(), 'المجدولُ الثاني أعاد المهمّة بعد أن انتهت');

        $this->travelTo('2026-03-10 01:31:02');
        $this->schedulerRuns($ran);
        $this->travelTo('2026-03-11 01:30:02');
        $this->schedulerRuns($ran);
        $this->assertSame(['01:30:02', '01:31:02', '01:30:02'], $ran->getArrayCopy(), 'موعدٌ جديدٌ لم يجرِ');
    }

    /** الضابط: بلا المطالبة يعيدها الثاني — وهذا ما كان */
    public function test_without_the_claim_the_second_scheduler_repeats_it(): void
    {
        $ran = new \ArrayObject;
        $this->travelTo('2026-03-10 01:30:02');
        $this->schedulerRuns($ran, once: false);
        $this->schedulerRuns($ran, once: false);

        $this->assertCount(2, $ran);
    }

    /** اسمُ الصفّ كما يكتبه مجدولُ Node (`claimRun`): من طالب به أوّلًا منع الآخر */
    public function test_a_claim_written_by_the_other_system_is_respected(): void
    {
        $this->travelTo('2026-03-10 01:30:05');
        $schedule = $this->app->make(Schedule::class);
        $sales = collect($schedule->events())->first(fn (Event $e) => str_contains((string) $e->command, 'finance:post-missing-sales'));
        $name = 'framework/schedule-'.sha1('30 1 * * *'.'php artisan finance:post-missing-sales').'0130';

        DB::table('cache_locks')->insert(['key' => config('cache.prefix').$name, 'owner' => 'node', 'expiration' => now()->addHour()->getTimestamp()]);
        $this->assertFalse($schedule->serverShouldRun($sales, now()));

        DB::table('cache_locks')->delete();
        $this->assertTrue((new Schedule)->serverShouldRun($sales, now()));
        $this->assertSame([config('cache.prefix').$name], DB::table('cache_locks')->pluck('key')->all());
    }
}
