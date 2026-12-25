<?php
// C3 — ينادي دالّةَ خدمةٍ واحدة مباشرةً (ما لا يبلغه أمر): php c3/call.php '["record-sale", 5]'. بالساعة المجمَّدة نفسها
require dirname(__DIR__).'/t4/boot.php';
\Carbon\Carbon::setTestNow($t = \Carbon\Carbon::parse(getenv('C3_NOW'), config('app.timezone'))); \Carbon\CarbonImmutable::setTestNow($t);
[$fn, $id] = json_decode($argv[1], true); $code = 0;
try {
    match ($fn) {
        'record-sale' => App\Support\Books::recordSale(App\Models\Order::findOrFail($id)),
        'features' => print(json_encode(App\Support\PlanFeatures::map(App\Models\Business::find($id)))),
        'sweep-sessions' => print(app('session')->driver('database')->getHandler()->gc(config('session.lifetime') * 60)."\n"),
        'sync-month' => print(App\Support\PayrollAccruals::syncMonth($id, now())."\n"),
    };
} catch (Throwable $e) { echo $e->getMessage(), "\n"; $code = 1; }
$app->terminate(); exit($code);
