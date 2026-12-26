<?php

/**
 * C15 — أوراكل الطبقة A: يرسم الورقة بقوالب Laravel الحقيقيّة ويكتب HTML بايتًا ببايت.
 *   php c15/oracle.php --in cases.jsonl --out out.jsonl
 *   {op, locale, now, user?, …}  والعمليّاتُ في c15/ops.php (تقابلها c15/ops.mjs). كلُّ حالةٍ في معاملةٍ تُلغى.
 */
require dirname(__DIR__).'/t4/boot.php';
use App\Support\Demo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
eval('namespace App\Support\Platform; function random_bytes($n) { return str_repeat(chr(7), $n); }'); // الاسمُ العشوائيّ للملفّ المحفوظ يُثبَّت في الطرفين
error_reporting(E_ALL & ~E_DEPRECATED);
$o = getopt('', ['in:', 'out:']);
config(['cache.default' => 'array', 'session.driver' => 'array']);
$ops = require __DIR__.'/ops.php';
$in = fopen($o['in'], 'r'); $out = fopen($o['out'], 'w'); $users = [];
$FLAGS = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION;
while (($line = fgets($in)) !== false) {
    $v = json_decode($line, true, 512, JSON_THROW_ON_ERROR);
    again:
    Carbon::setTestNow($v['now'] ?? null); app()->setLocale($v['locale'] ?? 'ar'); Demo::flushCurrency();
    foreach (glob_statics() as [$p, $d]) { $p->setValue(null, $d); }
    $u = isset($v['user']) ? App\Models\User::find($v['user']) : null; $u ? auth()->setUser($u) : auth()->guard()->forgetUser();
    Illuminate\Support\Facades\Facade::clearResolvedInstance('request'); app()->instance('request', $r = Illuminate\Http\Request::create(config('app.url').'/', 'GET', $v['query'] ?? [])); $r->setLaravelSession(app('session')->driver()); $r->setUserResolver(fn () => auth()->user()); session()->flush(); url()->setRequest($r);
    foreach ($v['session'] ?? [] as $k => $x) { session()->put($k, $x); }
    foreach ($v['cookies'] ?? [] as $k => $x) { $r->cookies->set($k, $x); }
    if ($v['https'] ?? false) { $r->server->set('HTTPS', 'on'); }
    $conf = array_combine($ks = array_keys($v['config'] ?? []), array_map(fn ($k) => config($k), $ks)); config($v['config'] ?? []);
    foreach ($v['files'] ?? [] as [$disk, $path, $b64]) { Illuminate\Support\Facades\Storage::disk($disk)->put($path, base64_decode($b64)); }
    if ($v['policies'] ?? false) { (new ReflectionProperty(App\Support\AccountingPolicies::class, 'fake'))->setValue(null, array_map(fn ($e) => ['available' => true] + $e, App\Support\AccountingPolicies::REGISTRY)); } // كلُّ سياسةٍ كأنّها أُتيحت: ما ليس متاحًا اليوم يُختبر قبل يومه
    $rnd = 0; Illuminate\Support\Str::createRandomStringsUsing(function ($n) use (&$rnd) { return str_pad('R'.(++$rnd), $n, 'x'); });
    DB::beginTransaction();
    if ($v['sql'] ?? []) { DB::statement('select pg_advisory_xact_lock(15)'); } // كما في draw.mjs
    try {
        foreach ($v['sql'] ?? [] as $s) { try { DB::transaction(fn () => DB::statement($s)); } catch (Illuminate\Database\QueryException $q) { if ($q->getCode() === '40P01') { throw $q; } } } // ما ترفضه القاعدةُ يُترك في الطرفين
        $res = ['out' => $ops[$v['op']]($v)];
    } catch (Throwable $e) {
        // عمليّاتُ الاختبار المتوازية تتعارك على الأقفال: تُعاد الحالةُ كلُّها ولا يُبتلع تعديلٌ في طرفٍ وحده
        if ($e instanceof Illuminate\Database\QueryException && $e->getCode() === '40P01') { DB::rollBack(); goto again; }
        $res = ['throws' => get_class($e), 'status' => $e instanceof Symfony\Component\HttpKernel\Exception\HttpExceptionInterface ? $e->getStatusCode() : null, 'message' => mb_substr($e->getMessage(), 0, 400), 'at' => basename($e->getFile()).':'.$e->getLine()]; }
    DB::rollBack(); config($conf); foreach ($v['files'] ?? [] as [$disk, $path]) { Illuminate\Support\Facades\Storage::disk($disk)->delete($path); }
    fwrite($out, json_encode($res, $FLAGS)."\n");
}
/** مخابئُ ساكنةٌ تعيش بعمر الطلب في Laravel — تُصفَّر بين الحالات */
function glob_statics(): array
{
    static $l = null;
    return $l ??= array_map(fn ($x) => [$p = new ReflectionProperty($x[0], $x[1]), $p->getDeclaringClass()->getDefaultProperties()[$x[1]] ?? null], json_decode(file_get_contents(dirname(__DIR__).'/server/app/pdf/generated/statics.json')));
}
