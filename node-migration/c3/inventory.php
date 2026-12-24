<?php
// C3 — جردٌ مولَّد من الكود نفسه: كلُّ مدخلٍ مجدول، وكلُّ أمر Artisan في app/Console، وكلُّ مهمّةِ طابور، ومن ينادي من.
//   php c3/inventory.php  ← يكتب c3/inventory.json وc3/inventory.md      ·   --check يفشل إن لم يعد الملفُّ مطابقًا للكود
// التصنيفُ وأثرُ المال وما يخرج عن الخادم كُتبت بيدٍ في c3/classify.json (ما يُنقل بقراءة صنفه كاملًا، وأدواتُ «manual» وserver-ops من توقيعها ووصفها ومسحها النصّيّ)؛ وأمرٌ أو مهمّةٌ بلا تصنيفٍ تُسقط التوليد.
require dirname(__DIR__).'/t4/boot.php';
use Illuminate\Console\Scheduling\Schedule;
$C = json_decode(file_get_contents(__DIR__.'/classify.json'), true, 512, JSON_THROW_ON_ERROR);
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class); $all = $kernel->all();
$prop = fn ($o, $p) => (new ReflectionProperty($o, $p))->getValue($o);
$src = fn ($cls) => file_get_contents((new ReflectionClass($cls))->getFileName());
$rel = fn ($cls) => 'app/'.str_replace([app_path().'/'], '', (new ReflectionClass($cls))->getFileName());

$schedule = [];
foreach (app(Schedule::class)->events() as $e) {
    $cmd = trim(preg_replace("/^.*'?artisan'?\s+/", '', $e->command));
    $schedule[] = [
        'command' => $cmd, 'expression' => $e->expression, 'timezone' => $e->timezone ?: config('app.timezone'),
        'without_overlapping' => $e->withoutOverlapping, 'overlap_minutes' => $e->withoutOverlapping ? $e->expiresAt : null,
        'on_one_server' => $e->onOneServer, 'background' => $e->runInBackground, 'environments' => $e->environments, 'maintenance' => $e->evenInMaintenanceMode,
        'when_filters' => count($prop($e, 'filters')), 'reject_filters' => count($prop($e, 'rejects')),
    ];
}
$scheduled = array_unique(array_map(fn ($s) => explode(' ', $s['command'])[0], $schedule));

$scan = function (string $code): array {
    $hits = [];
    foreach (['mail' => 'Mail::', 'http' => 'Http::', 'dispatch' => '::dispatch\(|Bus::dispatch', 'storage' => 'Storage::', 'shell' => 'Process::|exec\(|proc_open', 'cache' => 'Cache::', 'log' => 'Log::|report\('] as $k => $re) if (preg_match('/'.$re.'/', $code)) $hits[] = $k;
    return $hits;
};
$uses = function (string $code): array { preg_match_all('/^use App\\\\([\w\\\\]+)/m', $code, $m); preg_match_all('/\\\\App\\\\([\w\\\\]+)::/', $code, $n); $u = array_values(array_unique(array_merge($m[1], $n[1]))); sort($u); return $u; };

$commands = [];
foreach ($all as $name => $c) {
    if (! str_starts_with($c::class, 'App\\') && ! in_array($name, $scheduled, true)) continue;
    $k = $C['commands'][$name] ?? null; if (! $k) { fwrite(STDERR, "unclassified command: $name\n"); exit(1); }
    $code = $src($c::class); $own = str_starts_with($c::class, 'App\\');
    $commands[$name] = ['class' => $c::class, 'file' => $own ? $rel($c::class) : 'vendor (framework)', 'lines' => $own ? substr_count($code, "\n") + 1 : null, 'scheduled' => in_array($name, $scheduled, true),
        'arguments' => array_values(array_map(fn ($a) => $a->getName().($a->isRequired() ? '' : '?'), $c->getDefinition()->getArguments())),
        'options' => array_values(array_map(fn ($o) => '--'.$o->getName().($o->acceptValue() ? '=' : ''), array_filter($c->getDefinition()->getOptions(), fn ($o) => ! in_array($o->getName(), ['help', 'silent', 'quiet', 'verbose', 'version', 'ansi', 'no-ansi', 'no-interaction', 'env'], true)))),
        'uses' => $own ? $uses($code) : [], 'touches' => $own ? $scan($code) : []] + $k;
}
ksort($commands);
$jobs = [];
foreach (glob(app_path('Jobs/*.php')) as $f) $jobs[] = 'App\\Jobs\\'.basename($f, '.php');
foreach (glob(app_path('Mail/*.php')) as $f) { $cls = 'App\\Mail\\'.basename($f, '.php'); if (is_subclass_of($cls, Illuminate\Contracts\Queue\ShouldQueue::class)) $jobs[] = $cls; }
foreach (glob(app_path('{Listeners,Notifications}/*.php'), GLOB_BRACE) as $f) { $cls = 'App\\'.basename(dirname($f)).'\\'.basename($f, '.php'); if (is_subclass_of($cls, Illuminate\Contracts\Queue\ShouldQueue::class)) $jobs[] = $cls; }
$sites = []; $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(app_path()));
foreach ($it as $f) if ($f->isFile() && $f->getExtension() === 'php') foreach (file($f->getPathname()) as $n => $l) foreach ($jobs as $j) { $b = class_basename($j); if (preg_match('/\b'.$b.'::dispatch|new '.$b.'\(/', $l) && ! str_ends_with($f->getPathname(), "/$b.php")) $sites[$j][] = 'app/'.str_replace(app_path().'/', '', $f->getPathname()).':'.($n + 1); }
$out = [];
foreach ($jobs as $j) {
    $k = $C['jobs'][$j] ?? null; if (! $k) { fwrite(STDERR, "unclassified job: $j\n"); exit(1); }
    $r = new ReflectionClass($j); $d = $r->getDefaultProperties(); $code = $src($j);
    $b = $d['backoff'] ?? null; if ($b === null && $r->hasMethod('backoff')) { try { $b = $r->newInstanceWithoutConstructor()->backoff(); } catch (Throwable) { $b = 'method'; } }
    $t = $d['tries'] ?? null; if ($t === null && $r->hasMethod('tries')) { try { $t = $r->newInstanceWithoutConstructor()->tries(); } catch (Throwable) { $t = 'method'; } }
    $out[$j] = ['file' => $rel($j), 'tries' => $t, 'backoff' => $b, 'timeout' => $d['timeout'] ?? null, 'unique_for' => $r->implementsInterface(Illuminate\Contracts\Queue\ShouldBeUnique::class) ? ($d['uniqueFor'] ?? 0) : null,
        'encrypted' => $r->implementsInterface(Illuminate\Contracts\Queue\ShouldBeEncrypted::class), 'after_commit' => $r->implementsInterface(Illuminate\Contracts\Queue\ShouldQueueAfterCommit::class) || str_contains($code, 'afterCommit()'),
        'failed_hook' => $r->hasMethod('failed'), 'constructor' => array_map(fn ($p) => $p->getType().' $'.$p->getName(), $r->getConstructor()?->getParameters() ?? []), 'touches' => $scan($code), 'dispatched_from' => $sites[$j] ?? []] + $k;
}
$json = json_encode(['schedule' => $schedule, 'commands' => $commands, 'jobs' => $out], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";

$cell = fn ($v) => str_replace('|', '\\|', is_array($v) ? ($v === [] ? '—' : implode('، ', $v)) : (string) ($v === null || $v === '' ? '—' : ($v === true ? 'نعم' : ($v === false ? '—' : $v))));
$row = fn (array $c) => '| '.implode(' | ', array_map($cell, $c))." |\n";
$count = array_count_values(array_column($commands, 'class_c3')); ksort($count);
$md = "# جرد المجدول والأوامر والطابور (مولَّد)\n\n> يولّده `php c3/inventory.php` من نسخة Laravel المرجعيّة؛ لا يُحرَّر بيد. التصنيف في `c3/classify.json`. نقطة البدء `T11-QUEUE-SCHEDULER-DESIGN.md` (مسار T11) وقد طوبقت بالكود.\n\n";
$md .= '**'.count($schedule).'** مدخلًا مجدولًا ('.count($scheduled).' أمرًا مختلفًا) · **'.count($commands).'** أمرًا · **'.count($out)."** مهمّةً تدخل الطابور.\n\nالتصنيف: ".implode(' · ', array_map(fn ($k, $n) => "`$k` $n", array_keys($count), $count))."\n\n";
$md .= "- `pure-db`: قاعدةٌ وحدها — يُنقل ويُبرهن.\n- `external`: ينادي خارجًا (بريد، HTTP، تخزين) — يُنقل ببديلٍ محلّيّ على 127.0.0.1 أو يُوثَّق.\n- `whatsapp-instagram`: لمسار L-T11.\n- `server-ops`: نسخٌ أو نشرٌ أو فحصُ خادم — يُوثَّق ولا يُنقل.\n- `manual`: يُشغَّل بيدٍ ولا يُجدوَل (أدواتُ استدراكٍ أو قراءة).\n\n## 1) المجدول\n\nلا مدخلَ يستعمل `onOneServer` ولا `environments`. وكلُّ المداخل يحجبها `DeployHold` ما دام نشرٌ يبدّل الكود.\n\n";
$md .= $row(['الأمر', 'cron', 'المنطقة', 'منعُ التداخل (دقيقة)', 'خلفيّة', 'when', 'التصنيف', 'الأثر']).$row(array_fill(0, 8, '---'));
foreach ($schedule as $s) { $k = $commands[explode(' ', $s['command'])[0]]; $md .= $row(['`'.$s['command'].'`', '`'.$s['expression'].'`', $s['timezone'], $s['overlap_minutes'], $s['background'], $s['when_filters'] ?: null, $k['class_c3'], $k['impact']]); }
$md .= "\n## 2) الأوامر\n\n".$row(['الأمر', 'المعاملات والخيارات', 'أسطر', 'مجدول', 'التصنيف', 'يقرأ ← يكتب', 'يخرج عن القاعدة', 'المال/التاجر']).$row(array_fill(0, 8, '---'));
foreach ($commands as $n => $c) $md .= $row(["`$n`", array_merge($c['arguments'], $c['options']), $c['lines'], $c['scheduled'], $c['class_c3'], $c['data'], $c['external'], $c['impact']]);
$md .= "\n## 3) المهامّ\n\n".$row(['المهمّة', 'المعاملات', 'محاولات', 'backoff', 'مهلة', 'فريدة (ث)', 'مشفّرة', 'بعد التثبيت', 'failed()', 'التصنيف', 'ما تفعله', 'تُدفع من']).$row(array_fill(0, 12, '---'));
foreach ($out as $n => $j) $md .= $row(['`'.class_basename($n).'`', $j['constructor'], $j['tries'], is_array($j['backoff']) ? implode('/', $j['backoff']) : $j['backoff'], $j['timeout'], $j['unique_for'], $j['encrypted'], $j['after_commit'], $j['failed_hook'], $j['class_c3'], $j['data'], $j['dispatched_from']]);
$md .= "\n## 4) من ينادي من\n\n";
foreach ($C['calls'] as $l) $md .= "- $l\n";
if (in_array('--check', $argv, true)) { $ok = @file_get_contents(__DIR__.'/inventory.json') === $json && @file_get_contents(__DIR__.'/inventory.md') === $md; echo $ok ? "PASS  [c3] inventory matches the code\n" : "FAIL  [c3] inventory is stale: php c3/inventory.php\n"; exit($ok ? 0 : 1); }
file_put_contents(__DIR__.'/inventory.json', $json); file_put_contents(__DIR__.'/inventory.md', $md); echo count($schedule).' schedule, '.count($commands).' commands, '.count($out)." jobs\n";
