<?php
// C3 — `php artisan <أمر>` من النسخة المرجعيّة بساعةٍ مجمَّدة (Carbon::setTestNow) وعلى القاعدة المعزولة وحدها (حارس t4/boot.php).
// متغيّرات: C3_NOW='2026-01-31 23:59:59' (بتوقيت التطبيق) · C3_POLICIES='a,b' سياساتٌ محاسبيّة تُعلَّم «متاحة» (كلّها false في الكود اليوم، فمسارُها لا يُبلَغ بلا هذا).
require dirname(__DIR__).'/t4/boot.php';
if ($now = getenv('C3_NOW')) { \Carbon\Carbon::setTestNow($t = \Carbon\Carbon::parse($now, config('app.timezone'))); \Carbon\CarbonImmutable::setTestNow($t); }
if ($p = getenv('C3_POLICIES')) {
    $reg = \App\Support\AccountingPolicies::REGISTRY; foreach (explode(',', $p) as $k) { if (! isset($reg[$k])) { fwrite(STDERR, "unknown policy $k\n"); exit(2); } $reg[$k]['available'] = true; }
    (new ReflectionProperty(\App\Support\AccountingPolicies::class, 'fake'))->setValue(null, $reg);
}
if ($hook = getenv('C3_PHP_HOOK')) { require $hook; }
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$status = $kernel->handle($input = new Symfony\Component\Console\Input\ArgvInput(), new Symfony\Component\Console\Output\ConsoleOutput());
$kernel->terminate($input, $status);
exit($status);
