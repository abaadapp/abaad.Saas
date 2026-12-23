<?php

/**
 * C6 — يولّد server/app/invoices/generated بمولّد C15 نفسه (c15/gen) وبجذوره، ومعها أفعالُ القراءة والصفحاتُ العامّة لهذا القسم.
 * الشجرةُ أوسعُ من شجرة C15 لا بديلَ عنها: تُسجَّل نماذجُها بعدها فتقرأ الشجرتان النموذجَ نفسه (render/bridge.ts). تزول حين يضمّ C15 هذه الجذور (PROGRESS-C6 §7).
 *   php c6/transpile.php [--out DIR]     يفشل ويُسرد ما لا مقابل له
 */
require dirname(__DIR__).'/t4/boot.php';
ini_set('memory_limit', '2G');
error_reporting(E_ALL & ~E_DEPRECATED);
$gen = dirname(__DIR__).'/c15/gen';
foreach (['Program', 'Emitter'] as $f) { require "$gen/$f.php"; }
$out = getopt('', ['out:'])['out'] ?? dirname(__DIR__).'/server/app/invoices/generated';
$config = require "$gen/config.php";
$config['functions'] += ['csrf_field' => 'sync', 'old' => 'sync', 'version_compare' => 'sync']; // render/runtime.ts
$config['externals'] += ['Inertia\Inertia' => 'Inertia'];
$roots = require "$gen/roots.php";
$C = 'App\\Http\\Controllers\\';
$mine = array_map(fn ($m) => $C.'Admin\\CustomerInvoiceController::'.$m, ['show', 'create', 'creditNoteShow', 'debitNoteShow', 'paymentShow']);
// علاقةٌ تُطلب بالنصّ (‎load('orderLink.order')‎) لا يراها المولّد
array_push($mine, 'App\\Models\\CustomerCreditNote::orderLink', 'App\\Models\\CustomerCreditNoteOrder::order', $C.'PublicPlatformInvoiceController::show', $C.'PublicSignupQuoteController::show', $C.'ContractSigningController::show', $C.'ReviewInviteController::show');
$p = new Program($config);
$r = $p->run(array_merge($roots['methods'], $mine), array_merge($roots['views'], ['public.sign', 'public.sign-agreement', 'public.review']), $roots['classes']);
$name = fn (string $v) => str_replace(['.', '/'], '__', $v);
$local = (new ReflectionProperty($p, 'local'))->getValue($p);
// الشجرةُ أعمقُ بمجلّد، ومكتبتُها مكتبةُ C15 بإضافات render/runtime.ts
// ومعاملٌ مسمّى في نداءٍ لا يعرف المولّدُ صاحبَه يُمرَّر بلا اسمه فيُقرأ خطأً: ‎diffInDays(now(), absolute: false)‎ ثاني معاملاته؛ وما سواه يُسقط التوليد
$put = function (string $file, string $ts) use ($out, $p) {
    $ts = str_replace('R.named(["absolute", false])', 'false', $ts);
    if (str_contains($ts, 'R.named([')) { $p->missing['named argument'][] = $file; }
    file_put_contents("$out/$file", strtr($ts, ["'../../runtime/index.js'" => "'../../render/runtime.js'", "'../../native/" => "'../../../pdf/native/", 'php c15/transpile.php' => 'php c6/transpile.php']));
};
foreach (['classes', 'views'] as $d) { @mkdir("$out/$d", 0777, true); array_map('unlink', glob("$out/$d/*.ts")); }
$app = array_filter(array_keys($r['classes']), fn ($c) => $p->isApp($c)); sort($app);
foreach ($app as $c) { $put("classes/{$local[$c]}.ts", $r['classes'][$c]); }
$head = "// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php\n";
$put('models.ts', $head.implode('', array_map(fn ($c) => "import { {$local[$c]} } from './classes/{$local[$c]}.js'\n", $app))."/** تُسجَّل صراحةً بعد نماذج C15: ترتيبُ الاستيراد لا يضمنه */\nexport const all: any[] = [".implode(', ', array_map(fn ($c) => $local[$c], $app))."]\n");
$index = $head; $map = '';
foreach ($r['views'] as $v => $ts) { $put("views/{$name($v)}.ts", $ts); $id = $name(strtr($v, '-', '_')); $index .= "import {$id} from './{$name($v)}.js'\n"; $map .= '  '.json_encode($v).": {$id},\n"; }
$put('views/index.ts', "$index\nexport const views: Record<string, (env: any, v: any) => Promise<void>> = {\n$map}\n");
// ما يزيد على إعداد C15 وحده
$theirs = json_decode(file_get_contents(dirname(__DIR__).'/server/app/pdf/generated/config.json'), true); $extra = [];
foreach (array_keys($p->configKeys) as $k) { if (! array_key_exists($k, $theirs) && ! preg_match('/key|secret|password|token/i', $k)) { $extra[$k] = config($k); } }
ksort($extra); $put('config.json', json_encode((object) $extra, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n");
echo count($app).' classes, '.count($p->methods).' methods, '.count($r['views'])." views\n";
foreach ($p->missing as $k => $w) { echo "MISSING $k  ← ".implode(' ', array_slice(array_unique($w), 0, 3))."\n"; }
exit($p->missing ? 1 : 0);
