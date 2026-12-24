<?php

/** C9 — إعدادُ C15 كما هو، وفوقه ما تلمسه الواجهةُ العامّة: دوالُّ PHP وأصنافٌ وثوابتُ ليست في الأوراق */
$c = require dirname(__DIR__, 2).'/c15/gen/config.php';
$lib = file_get_contents(dirname(__DIR__, 2).'/server/app/website/front/runtime/lib.ts');
preg_match_all('/^export (async )?(?:function|const) (\w+)/m', $lib, $m, PREG_SET_ORDER);
foreach ($m as $x) { $c['functions'][$x[2] === '__' ? '__' : rtrim($x[2], '_')] = $x[1] ? 'async' : 'sync'; }
preg_match_all('/^  (\w+): \(/m', substr($x = file_get_contents(dirname(__DIR__, 2).'/server/app/website/front/runtime/ext.ts'), strpos($x, 'export const X = {')), $m);
foreach ($m[1] as $x) { $c['functions'][$x] = 'sync'; }
$c['consts'] += ['FILTER_VALIDATE_BOOL' => '258', 'PHP_QUERY_RFC3986' => '2', 'IDNA_DEFAULT' => '0', 'INTL_IDNA_VARIANT_UTS46' => '1'];
$c['externals'] += [
    'Illuminate\Validation\Rule' => 'Rule', 'Illuminate\Http\Request' => 'Req', 'Illuminate\Http\UploadedFile' => 'UploadedFile', 'Illuminate\Http\JsonResponse' => 'Response', 'Illuminate\Http\RedirectResponse' => 'Response',
    'Illuminate\Support\Facades\RateLimiter' => 'RateLimiter', 'Str' => 'Str', 'Throwable' => 'Exception', 'Illuminate\Contracts\Cache\LockTimeoutException' => 'LockTimeoutException', 'Illuminate\Database\QueryException' => 'QueryException',
];
$c['externals'] += ['Illuminate\Support\Facades\Bus' => 'Bus', 'Illuminate\Support\Facades\Mail' => 'Mail', 'Illuminate\Support\Facades\Validator' => 'Validator', 'Inertia\Inertia' => 'Inertia', 'Illuminate\Support\Facades\Cookie' => 'CookieJar', 'Symfony\Component\HttpFoundation\Cookie' => 'Cookie'];
array_push($c['asyncStatics'], 'Illuminate\Support\Facades\DB::afterCommit', 'Illuminate\Support\Facades\Bus::dispatch', 'App\Events\OrderStatusChanged::dispatch', ...array_map(fn ($m) => "Illuminate\\Support\\Facades\\Cache::$m", ['get', 'has', 'put', 'forever', 'forget']), ...array_map(fn ($m) => "Illuminate\\Support\\Facades\\RateLimiter::$m", ['attempts', 'tooManyAttempts', 'hit', 'availableIn', 'clear']));
array_push($c['asyncRuntime'], 'post', 'queue', 'validate', 'fails', 'passes');
$c['natives'] = require __DIR__.'/natives.php';
// كلُّ ‎static async‎ في ملفٍّ أصيل يُنادى بـawait: من الملفّ نفسه لا من قائمةٍ تُنسى (قيدُ البيعة نُودي مرّةً بلا انتظار)
foreach ($c['natives'] as $class => $file) {
    preg_match_all('/^  static async (\w+)\(/m', file_get_contents(dirname(__DIR__, 2).'/server/app/website/front/'.preg_replace('/\.js$/', '.ts', $file)), $m);
    array_push($c['asyncStatics'], ...array_map(fn ($x) => "$class::$x", $m[1]));
}
$c['stubs'] = [...$c['stubs'], ...require __DIR__.'/stubs.php'];
return $c;
