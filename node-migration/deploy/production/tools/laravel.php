<?php
// ما يسأله full.sh من Laravel نفسِه، قراءةً: owned (ما تركه لـNode)، schedule (أسماءُ المواعيد كما يقارنها ScheduleOwnership)، jobs (المأخوذُ منذ أكثر من دقيقة، والكلّ)، stale (أقفالُ تداخلٍ باقية)
chdir($argv[1]); require 'vendor/autoload.php'; $app = require 'bootstrap/app.php'; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Support\ScheduleOwnership; use Illuminate\Console\Scheduling\Schedule; use Illuminate\Support\Facades\DB;
echo match ($argv[2]) {
    'owned' => implode(',', ScheduleOwnership::owned()),
    'schedule' => (function () use ($app) { $app->make(Illuminate\Contracts\Console\Kernel::class)->all(); return implode("\n", array_values(array_unique(array_map(ScheduleOwnership::name(...), app(Schedule::class)->events())))); })(),
    'jobs' => DB::table('jobs')->whereNotNull('reserved_at')->where('reserved_at', '<', time() - 60)->count().' '.DB::table('jobs')->count(),
    'stale' => DB::table('cache_locks')->where('key', '~', 'framework/schedule-[0-9a-f]{40}$')->where('expiration', '>', time())->count(),
}."\n";
