<?php

/** C16 — إعدادُ C15 كما هو، وفوقه ما تلمسه الواجهةُ العامّة: دوالُّ PHP وأصنافٌ وثوابتُ ليست في الأوراق */
$c = require dirname(__DIR__, 2).'/c15/gen/config.php';
$lib = file_get_contents(dirname(__DIR__, 2).'/server/app/t11/gen/runtime/lib.ts');
preg_match_all('/^export (async )?(?:function|const) (\w+)/m', $lib, $m, PREG_SET_ORDER);
foreach ($m as $x) { $c['functions'][$x[2] === '__' ? '__' : rtrim($x[2], '_')] = $x[1] ? 'async' : 'sync'; }
preg_match_all('/^  (\w+): \(/m', substr($x = file_get_contents(dirname(__DIR__, 2).'/server/app/t11/gen/runtime/ext.ts'), strpos($x, 'export const X = {')), $m);
foreach ($m[1] as $x) { $c['functions'][$x] = 'sync'; }
$c['consts'] += ['FILTER_VALIDATE_BOOL' => '258', 'PHP_QUERY_RFC3986' => '2', 'IDNA_DEFAULT' => '0', 'INTL_IDNA_VARIANT_UTS46' => '1'];
$c['externals'] += [
    'Illuminate\Validation\Rule' => 'Rule', 'Illuminate\Http\Request' => 'Req', 'Illuminate\Http\UploadedFile' => 'UploadedFile', 'Illuminate\Http\JsonResponse' => 'Response', 'Illuminate\Http\RedirectResponse' => 'Response',
    'Illuminate\Support\Facades\RateLimiter' => 'RateLimiter', 'Str' => 'Str', 'Throwable' => 'Exception', 'Illuminate\Contracts\Cache\LockTimeoutException' => 'LockTimeoutException', 'Illuminate\Database\QueryException' => 'QueryException',
];
$c['externals'] += ['Illuminate\Support\Facades\Bus' => 'Bus', 'Illuminate\Support\Facades\Mail' => 'Mail', 'Illuminate\Support\Facades\Validator' => 'Validator', 'Inertia\Inertia' => 'Inertia'];
array_push($c['asyncStatics'], 'Illuminate\Support\Facades\DB::afterCommit', 'Illuminate\Support\Facades\Bus::dispatch', 'App\Events\OrderStatusChanged::dispatch', ...array_map(fn ($m) => "Illuminate\\Support\\Facades\\Cache::$m", ['get', 'has', 'put', 'forever', 'forget']), ...array_map(fn ($m) => "Illuminate\\Support\\Facades\\RateLimiter::$m", ['attempts', 'tooManyAttempts', 'hit', 'availableIn', 'clear']));
array_push($c['asyncRuntime'], 'post', 'queue', 'validate', 'fails', 'passes');
// العرضُ التجريبيّ (C12): كلمةُ مرورٍ وطابورُ أيّام
$c['externals'] += ['Illuminate\Support\Facades\Hash' => 'Hash', 'SplPriorityQueue' => 'SplPriorityQueue'];
$c['asyncStatics'][] = 'Illuminate\Support\Facades\Hash::make';
$c['natives'] = require __DIR__.'/natives.php';
$c['stubs'] = [...$c['stubs'], ...require __DIR__.'/stubs.php'];
array_push($c['asyncStatics'], ...array_map(fn ($m) => "Illuminate\\Support\\Facades\\Cache::$m", ['add', 'pull']));
array_push($c['asyncRuntime'], 'block', 'release');
// دالّةٌ أصليّةٌ غيرُ متزامنة لا يعرفها المولّد تُنادى بلا await: يحرسها c16/lint.mjs
array_push($c['asyncStatics'], 'App\Support\Ledger::post', 'App\Support\BooksPeriod::assertOpen', 'App\Support\BooksPeriod::openOr', 'Illuminate\Support\Facades\Schema::getTableListing',
    ...array_map(fn ($m) => "App\\Support\\Ledger::$m", ['seedChart', 'ensureSystemAccounts', 'account', 'reverse', 'balance']));
// C13: ما تحمله كلُّ شاشة (HandleInertiaRequests::share)
$c['externals']['Inertia\\Middleware'] = 'InertiaMiddleware';
array_push($c['asyncStatics'], 'Illuminate\Support\Facades\Cache::many', 'App\Support\Ledger::operatingExpenses', 'App\Support\Ledger::netRevenue');
// وسيطٌ اختياريٌّ بالمرجع يصف ما وقع لمنادٍ يطلبه (رسالةُ الشاشة عند C6): لا يمرّره أحدٌ في هذا القسم، ويحرسه c16/lint.mjs
$c['byRefOut'] = ['effect'];
// الأوامرُ المجدولة: ‎Illuminate\Console\Command‎ — خياراتُها ومخرجاتُها (runtime/command.ts)
array_push($c['asyncStatics'], 'App\\Support\\Ledger::trialBalance', 'App\\Console\\Commands\\PrintingAudit::readOnly');
$c['externals'] += ['ZipArchive' => 'ZipArchive', 'Illuminate\\Support\\Facades\\File' => 'File'];
$c['consts'] += ['DIRECTORY_SEPARATOR' => '"/"'];
$c['externals']['Illuminate\\Console\\Command'] = 'Command';
return $c;
