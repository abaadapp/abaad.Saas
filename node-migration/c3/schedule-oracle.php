<?php
// C3 — مجدولُ Laravel نفسُه: --events يطبع المدخلات؛ --from=… --minutes=N يسأل Schedule::dueEvents عند كلّ دقيقة (الساعةُ تُنقل بـsetTestNow) ويطبع ما حلّ بأرقامه؛ --mutex=i:action يأخذ قفلَ المدخل أو يحرّره
require dirname(__DIR__).'/t4/boot.php';
$schedule = app(Illuminate\Console\Scheduling\Schedule::class); $events = $schedule->events(); $o = getopt('', ['events', 'from:', 'minutes:', 'mutex:', 'claim:', 'full']);
if (isset($o['events'])) {
    echo json_encode(array_map(fn ($e) => ['command' => trim(preg_replace("/^.*'?artisan'?\s+/", '', $e->command)), 'cron' => $e->expression, 'tz' => $e->timezone, 'overlap' => $e->withoutOverlapping ? $e->expiresAt : null,
        'background' => $e->runInBackground, 'when' => count((new ReflectionProperty($e, 'filters'))->getValue($e)) > 0, 'mutex' => $e->mutexName(), 'server' => $e->onOneServer, 'env' => $e->environments, 'repeat' => $e->repeatSeconds], $events)); exit;
}
if (isset($o['mutex'])) { [$i, $a] = explode(':', $o['mutex']); $e = $events[(int) $i]; echo $a === 'take' ? json_encode($e->mutex->create($e)) : ($a === 'free' ? json_encode($e->mutex->forget($e) ?? true) : json_encode($e->mutex->exists($e))); exit; }
// --claim=i:'Y-m-d H:i' — مطالبةُ onOneServer الحقيقيّة (Schedule::serverShouldRun)
if (isset($o['claim'])) { [$i, $at] = explode(':', $o['claim'], 2); echo json_encode($schedule->serverShouldRun($events[(int) $i], Carbon\Carbon::parse($at, config('app.timezone')))); exit; }
// --full: Schedule::dueEvents الحقيقيّة عند كلّ دقيقة (8 دقائق لأربعمئة يوم على 4 أنوية). بلا --full: مكتبةُ cron نفسُها مرّةً لكلّ صيغة، وdueEvents الحقيقيّة كلَّ 97 دقيقة لتُثبت أنّ الطريقين واحد
$ids = new WeakMap; foreach ($events as $i => $e) $ids[$e] = $i;
$cron = []; foreach ($events as $e) $cron[$e->expression] ??= new Cron\CronExpression($e->expression);
$t = Carbon\Carbon::parse($o['from'], config('app.timezone'));
$real = function () use ($t, $schedule, $app, $ids) { Carbon\Carbon::setTestNow($t); $d = []; foreach ($schedule->dueEvents($app) as $e) $d[] = $ids[$e]; Carbon\Carbon::setTestNow(); return implode(',', $d); };
for ($i = 0; $i < (int) $o['minutes']; $i++) {
    if (isset($o['full'])) $due = $real();
    else {
        $at = $t->format('Y-m-d H:i:s'); $hit = []; foreach ($cron as $x => $c) $hit[$x] = $c->isDue($at);
        $d = []; foreach ($events as $k => $e) if ($hit[$e->expression]) $d[] = $k; $due = implode(',', $d);
        if ($i % 97 === 0 && $due !== $real()) { fwrite(STDERR, "fast path differs from dueEvents at $at\n"); exit(1); }
    }
    echo $t->format('Y-m-d H:i'), ' ', $due, "\n"; $t->addMinute();
}
