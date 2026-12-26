<?php

namespace Tests\Feature;

use App\Support\ScheduleOwnership;
use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Console\Scheduling\ScheduleRunCommand;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Foundation\Testing\WithConsoleEvents;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

/**
 * ═══ مهمّةٌ سُمّيت لمجدول Node يتركها مجدولُ Laravel ═══
 *
 * والقائمةُ فارغةٌ افتراضًا: الجدولُ كما هو. وحذفُ الاسم يعيد المهمّة. واسمٌ مجهولٌ يردّ
 * القائمةَ كلَّها — فمجدولُ Node يردّها كذلك، ولو أخذ Laravel ببعضها لما شغّله أحد.
 */
class ATaskOwnedByNodeIsLeftByLaravelsSchedulerTest extends TestCase
{
    // التنبيهُ يُقال من `CommandStarting`، ولا يُطلق في الاختبار بلا هذا
    use WithConsoleEvents;

    /** routes/console.php الحقيقيّ كما يقرؤه تشغيلٌ جديدٌ بهذه القائمة */
    private function realSchedule(string $owned): array
    {
        config(['app.schedule_owned_by_node' => $owned]);
        $this->app->instance(Schedule::class, $schedule = new Schedule);
        Facade::clearResolvedInstance(Schedule::class);
        require base_path('routes/console.php');

        return $schedule->events();
    }

    /** ما يمنع المهمّةَ من أن تجري (`skip`) — لا شروطُها (`when`)، فتلك تسأل القاعدة */
    private function rejects(Event $event): array
    {
        return (new \ReflectionProperty(Event::class, 'rejects'))->getValue($event);
    }

    private function skipped(array $events): array
    {
        return array_values(array_map(ScheduleOwnership::name(...), array_filter(
            $events,
            fn (Event $e) => collect($this->rejects($e))->contains(fn ($reject) => $this->app->call($reject)),
        )));
    }

    public function test_the_default_is_empty_and_leaves_the_schedule_as_it_is(): void
    {
        $this->assertSame('', config('app.schedule_owned_by_node'));

        foreach (['', ' , ,'] as $nothing) {
            $events = $this->realSchedule($nothing);
            $this->assertCount(36, $events);
            // ما في كلٍّ منها مانعُ `withoutOverlapping` وحدَه، حيث كُتب
            foreach ($events as $event) {
                $this->assertCount($event->withoutOverlapping ? 1 : 0, $this->rejects($event), 'قائمةٌ فارغةٌ أضافت إلى الجدول شيئًا: '.$event->command);
            }
        }
    }

    public function test_what_is_named_is_skipped_and_nothing_else(): void
    {
        $this->assertSame(
            ['trash:purge', 'queue:prune-failed --hours=720', 'cache:prune-expired'],
            $this->skipped($this->realSchedule(' cache:prune-expired, queue:prune-failed --hours=720 ,trash:purge')),
        );
    }

    /** الاسمُ بخياراته: لأمرٍ واحدٍ مدخلان، ولا يأخذ أحدُهما الآخر */
    public function test_two_entries_of_one_command_are_owned_apart(): void
    {
        $this->assertSame(['whatsapp:run-campaigns'], $this->skipped($this->realSchedule('whatsapp:run-campaigns')));
        $this->assertSame(['whatsapp:run-campaigns --templates'], $this->skipped($this->realSchedule('whatsapp:run-campaigns --templates')));
    }

    public function test_every_entry_can_be_named_and_taking_the_name_out_gives_it_back(): void
    {
        $names = array_map(ScheduleOwnership::name(...), $this->realSchedule(''));
        $this->assertSame($names, array_values(array_unique($names)), 'اسمان متساويان لمهمّتين');
        $this->assertSame([], array_filter($names, fn (string $n) => $n === '' || str_contains($n, ',') || str_contains($n, 'artisan')));

        $this->assertSame($names, $this->skipped($this->realSchedule(implode(',', $names))));
        $this->assertSame(array_slice($names, 1), $this->skipped($this->realSchedule(implode(',', array_slice($names, 1)))));
    }

    /** اسمٌ مجهولٌ بين معروفَين: لا يُتخطّى شيء، ويُقال ذلك في كلّ تشغيل */
    public function test_an_unknown_name_refuses_the_whole_list_and_says_so(): void
    {
        foreach (['cache:prune-expird', 'purge', '*', 'queue:prune-failed'] as $wrong) {
            $this->assertSame([], $this->skipped($this->realSchedule("trash:purge,{$wrong},cache:prune-expired")), $wrong);
        }
    }

    public function test_the_error_is_logged_when_the_scheduler_runs_and_not_for_other_commands(): void
    {
        $said = [];
        Log::listen(function ($m) use (&$said) {
            if (str_contains($m->message, 'SCHEDULE_OWNED_BY_NODE')) {
                $said[] = [$m->level, $m->context['unknown']];
            }
        });
        $ran = new \ArrayObject;

        $this->schedulerRuns('one,typo', $ran);
        $this->assertSame([['error', ['typo']]], $said);
        $this->assertSame(['one', 'two'], $ran->getArrayCopy(), 'اسمٌ مجهولٌ أوقف مهمّةً عند Laravel ولا يشغّلها Node');

        $this->artisan('env')->assertSuccessful();
        $this->assertCount(1, $said);
    }

    /** التشغيلُ نفسُه: المتروكةُ لا تجري **ولا يُطالَب بموعدها**، فيجده Node حرًّا */
    public function test_a_skipped_task_does_not_run_and_its_due_time_stays_free(): void
    {
        $this->travelTo('2026-03-10 01:30:05');
        $ran = new \ArrayObject;

        [$one, $two] = $this->schedulerRuns('one', $ran);
        $this->assertSame(['two'], $ran->getArrayCopy());
        $this->assertTrue((new Schedule)->serverShouldRun($one, now()), 'طالب Laravel بموعد مهمّةٍ تركها، فلا يشغّلها أحد');
        $this->assertFalse((new Schedule)->serverShouldRun($two, now()));

        $this->travelTo('2026-03-10 01:31:05');
        $this->schedulerRuns('', $ran);
        $this->assertSame(['two', 'one', 'two'], $ran->getArrayCopy(), 'حذفُ الاسم لم يُعد المهمّة');
    }

    /** `schedule:run` في تشغيلٍ جديد على مهمّتين بديلتين — @return array<int, Event> */
    private function schedulerRuns(string $owned, \ArrayObject $ran): array
    {
        config(['app.schedule_owned_by_node' => $owned]);
        $schedule = new Schedule;
        foreach (['one', 'two'] as $name) {
            $schedule->call(fn () => $ran->append($name))->everyMinute()->name($name)->onOneServer();
        }
        ScheduleOwnership::apply($schedule->events());
        $this->app->instance(Schedule::class, $schedule);
        // الأمرُ مفردٌ في الحاوية ويحفظ لحظةَ بدئه: يُنسى كما تنساه عمليّةٌ جديدة
        $this->app->forgetInstance(ScheduleRunCommand::class);
        $this->app->make(Kernel::class)->setArtisan(null);
        $this->artisan('schedule:run')->assertSuccessful();

        return $schedule->events();
    }
}
