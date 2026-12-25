<?php
// C3 — `schedule:run` الحقيقيّ عند دقيقةٍ مجمَّدة: ما يقرّر Laravel تشغيلَه يُطبع، ولا يُشغَّل شيء (PHP_BINARY بديلٌ يكتب سطرَ الأمر ويخرج).
//   php c3/schedule-run.php 'Y-m-d H:i:s'      ومطالبةُ onOneServer من routes/console.php نفسِه (#486)
require dirname(__DIR__).'/t4/boot.php';
Carbon\Carbon::setTestNow($t = Carbon\Carbon::parse($argv[1], config('app.timezone'))); Carbon\CarbonImmutable::setTestNow($t);
foreach (app(Illuminate\Console\Scheduling\Schedule::class)->events() as $e) {
    $e->runInBackground = false;
    (new ReflectionProperty($e, 'filters'))->setValue($e, []); // شروطُ when (إعداداتٌ وخدمات) ليست موضوعَ الفحص: يُشغَّل كلُّ ما حان
}
Illuminate\Support\Facades\Artisan::call('schedule:run');
