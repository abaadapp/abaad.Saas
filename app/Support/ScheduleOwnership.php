<?php

namespace App\Support;

use Illuminate\Console\Events\CommandStarting;
use Illuminate\Console\Scheduling\Event as ScheduledEvent;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;

/**
 * مَن يشغّل المهمّةَ المجدولة: Laravel أم مجدولُ Node أثناء النقل.
 *
 * `SCHEDULE_OWNED_BY_NODE` أسماءٌ بفواصل، يقرؤها الطرفان: ما سُمّي يتخطّاه Laravel
 * ويشغّله Node، وما لم يُسمَّ على العكس. **والفارغُ — وهو الافتراض — يعني أنّ Laravel
 * يشغّل كلَّ شيء كما اليوم، ولا يُضاف إلى الجدول حرف.** والرجوعُ حذفُ الاسم.
 *
 * والتخطّي (`skip`) يقع قبل المطالبة بالموعد (`onOneServer`): فلا يكتب Laravel صفًّا
 * لمهمّةٍ لم يشغّلها، ويجد Node موعدَها حرًّا.
 *
 * ═══ واسمٌ لا يعرفه الجدولُ يردّ القائمةَ كلَّها ═══
 *
 * مجدولُ Node يرفض أن يبدأ بقائمةٍ فيها اسمٌ مجهول. فلو تخطّى Laravel ما عُرف منها
 * لما شغّله أحد. فخطأُ إملاءٍ واحدٌ يُبقي كلَّ شيءٍ عند Laravel، ويُسجَّل خطأً في كلّ
 * تشغيلٍ حتى يُصلَح. ولا يُرمى استثناء: هذا الملفُّ يُقرأ مع كلّ أمر artisan، ومنها
 * `migrate` و`config:cache` اللذان يُصلَح بهما.
 */
final class ScheduleOwnership
{
    /** @param  array<int, ScheduledEvent>  $events */
    public static function apply(array $events): void
    {
        $owned = self::owned();

        if ($owned === []) {
            return;
        }

        $unknown = array_values(array_diff($owned, array_map(self::name(...), $events)));

        if ($unknown !== []) {
            Event::listen(CommandStarting::class, function (CommandStarting $starting) use ($unknown) {
                if ($starting->command === 'schedule:run') {
                    Log::error('SCHEDULE_OWNED_BY_NODE names a task that is not on the schedule — the whole list is ignored and Laravel runs every task; fix the name, then run config:cache', ['unknown' => $unknown]);
                }
            });

            return;
        }

        foreach ($events as $event) {
            if (in_array(self::name($event), $owned, true)) {
                $event->skip(true);
            }
        }
    }

    /** @return array<int, string> */
    public static function owned(): array
    {
        return array_values(array_filter(array_map('trim', explode(',', (string) config('app.schedule_owned_by_node'))), fn (string $name) => $name !== ''));
    }

    /** الاسمُ كما يعرفه مجدولُ Node: الأمرُ بخياراته — `queue:prune-failed --hours=720` */
    public static function name(ScheduledEvent $event): string
    {
        return trim((string) preg_replace("/^.*'?artisan'?\\s+/", '', (string) ($event->command ?? $event->description)));
    }
}
