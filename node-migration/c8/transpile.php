<?php

/**
 * C8 — ما يزيد على شجرة C6 (server/app/invoices/generated) من أفعال Laravel، بمولّدها نفسِه (c6/transpile.php) وبجذورٍ أكثر.
 * لا نسخةَ ثانيةً من نماذجها: صنفٌ جديدٌ يُكتب كاملًا، وصنفٌ عندها تُكتب دوالُّه الناقصةُ وحدها وتُضمّ إليه (render/extend.ts)، فالصنفُ واحدٌ في العمليّة.
 *   php c8/transpile.php [--out DIR]     يفشل ويُسرد ما لا مقابل له
 */
$out = getopt('', ['out:'])['out'] ?? dirname(__DIR__).'/server/app/orders/generated';
$tmp = sys_get_temp_dir().'/c8-gen-'.getmypid();
$c6 = dirname(__DIR__).'/c6/transpile.php';
$src = file_get_contents($c6);
$put = function (string $s, string $from, string $to): string { if (substr_count($s, $from) !== 1) { fwrite(STDERR, "c6/transpile.php تغيّر: $from\n"); exit(1); } return str_replace($from, $to, $s); };
// يُشغَّل مرّتين: كما هو (الأساس)، ثمّ بجذورنا؛ كلٌّ في عمليّته لأنّه يعرّف أصنافًا
if ($mode = getenv('C8_GEN')) {
    require __DIR__.'/gen.php';
    if ($mode === 'wide') {
        $src = $put($src, 'Program.php"), [', 'Program.php"), [\'$ast = $this->parser->parse($code);\' => \'$ast = $this->parser->parse(c8_source($code));\', ');
        $C = 'App\\\\Http\\\\Controllers\\\\'; $list = fn (string $c, string ...$m) => implode('', array_map(fn ($x) => ", '$C$c::$x'", $m));
        $src = $put($src, "\$p = new Program(\$config);", "array_push(\$mine, 'App\\\\Listeners\\\\SendWhatsAppOnOrderStatus::handle'"
            .$list('Admin\\\\OrderDetailController', 'boutiquePieces', 'boutiqueReturns', 'boutiqueChecks', 'cancelQuestion', 'status')
            .$list('Admin\\\\PreparationController', 'move', 'cancelQuestion', 'invoiceMove')
            .$list('Admin\\\\OrderController', 'destroy').$list('Admin\\\\CollectOnDeliveryController', 'store').$list('Admin\\\\PageController', 'ordersShow').");\n\$config = c8_config(\$config);\n\$p = new Program(\$config);");
    }
    if ($mode === 'wide') { $src = $put($src, "\$byReference = [", '$byReference = [...C8_BY_REFERENCE, '); }
    $src = $put($src, "\$out = getopt('', ['out:'])['out'] ?? dirname(__DIR__).'/server/app/invoices/generated';", "\$out = '".getenv('C8_GEN_OUT')."';");
    $src = str_replace('dirname(__DIR__)', "'".dirname(__DIR__)."'", $src);
    eval('?>'.$src);
    exit;
}
$fail = false; $runs = [];
foreach (['base', 'wide'] as $m) {
    @mkdir("$tmp/$m", 0777, true);
    $runs[] = proc_open(['php', __FILE__], [1 => STDOUT, 2 => STDERR], $pipes, null, ['C8_GEN' => $m, 'C8_GEN_OUT' => "$tmp/$m"] + getenv());
}
foreach ($runs as $run) { $fail = proc_close($run) !== 0 || $fail; }
/** أعضاءُ الصنف: [توقيعُه ← نصُّه]، وما قبله (الاستيراد) وترويستُه */
$parts = function (string $ts): array {
    if (! preg_match('/^(.*?)^(export class (\w+)[^\n]*\{)\n(.*)^\}\n?(.*)$/ms', $ts, $m)) { return [$ts, '', '', [], '']; }
    $members = []; $key = null;
    foreach (explode("\n", $m[4]) as $line) {
        if (preg_match('/^  (?! )((?:static )?)(?:async )?((?:get |set )?)([\w$]+)/', $line, $x)) { $key = $x[1].$x[2].$x[3]; $members[$key] = ''; }
        if ($key !== null) { $members[$key] .= $line."\n"; }
    }
    return [$m[1], $m[2], $m[3], $members, $m[5]];
};
// أرقامُ الحلقات (L1، v1) تُعاد مع ما زيد قبلها، و‎await‎ زيدت لأنّ اسمًا صار غيرَ متزامنٍ في الشجرة الأوسع: لا يغيّران المعنى
$same = fn (string $s) => preg_replace('/\b[Lkv]\d+\b|\b(?:await|async) |Promise<any>|\bany\b|await R\.\w+Async|[()\s]/', '', $s);
$files = []; $odd = [];
foreach (glob("$tmp/wide/classes/*.ts") as $f) {
    $n = basename($f); $wide = file_get_contents($f); $old = "$tmp/base/classes/$n";
    if (! is_file($old)) { $files[$n] = ['new', $wide]; continue; }
    [$imports, $head, $class, $now] = $parts($wide); [, , , $was] = $parts(file_get_contents($old));
    $more = array_diff_key($now, $was);
    foreach (array_intersect_key($now, $was) as $k => $text) { if ($same($text) !== $same($was[$k])) { $odd[] = "$class.$k"; } }
    foreach (array_diff_key($was, $now) as $k => $_) { $odd[] = "$class.$k (زال)"; }
    if ($more) { $files[$n] = ['more', $imports, $class, $more]; }
}
@mkdir("$out/classes", 0777, true); @mkdir("$out/views", 0777, true);
foreach (['classes', 'views'] as $d) { array_map('unlink', glob("$out/$d/*.ts")); }
// كلُّ استيرادٍ إلى حيث صاحبُه: عندنا إن زدنا عليه، وإلّا فعند C6
$fix = function (string $ts) use (&$files): string {
    $ts = preg_replace_callback("~from '(\\./|\\.\\./classes/)(\\w+)\\.js'~", fn ($m) => isset($files["$m[2].ts"]) ? $m[0] : "from '../../../invoices/generated/classes/$m[2].js'", $ts);
    return strtr($ts, ["'../../render/runtime.js'" => "'../../render/runtime.js'", 'php c6/transpile.php' => 'php c8/transpile.php']);
};
$new = [];
foreach ($files as $n => $f) {
    if ($f[0] === 'new') { file_put_contents("$out/classes/$n", $fix($f[1])); if (str_contains($f[1], 'static fqcn')) { $new[] = basename($n, '.ts'); } continue; }
    [, $imports, $class, $more] = $f; $body = implode('', $more);
    $used = implode("\n", array_filter(array_map(function ($l) use ($class, $body) {
        if (! preg_match('/^import \{ (.+) \} (.+)$/', $l, $m)) { return $l; }
        $names = array_filter(explode(', ', $m[1]), fn ($x) => $x !== $class && preg_match('/\b'.preg_quote($x, '/').'\b/', $body));
        return $names ? 'import { '.implode(', ', $names).' } '.$m[2] : '';
    }, explode("\n", $imports))))."\n";
    // الصنفُ نفسُه إن سمّى نفسَه داخل دوالّه
    file_put_contents("$out/classes/$n", $fix($used)."import { $class as Base } from '../../../invoices/generated/classes/$class.js'\nimport { extend } from '../../render/extend.js'\n\nexport const $class: any = extend(Base, class extends (Base as any) {\n$body})\n");
}
$head = "// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php\n";
$load = ''; foreach (array_keys($files) as $n) { $c = basename($n, '.ts'); $load .= in_array($c, $new, true) ? "import { $c } from './classes/$c.js'\n" : "import './classes/$c.js'\n"; }
file_put_contents("$out/models.ts", $head.$load."/** ما لم يكن في شجرة C6؛ وما زيد على أصنافها يُضمّ بالاستيراد */\nexport const all: any[] = [".implode(', ', $new)."]\n");
$index = $head; $map = '';
foreach (glob("$tmp/wide/views/*.ts") as $f) {
    $n = basename($f, '.ts'); if ($n === 'index' || is_file("$tmp/base/views/$n.ts")) { continue; }
    file_put_contents("$out/views/$n.ts", $fix(file_get_contents($f))); $id = strtr($n, '-', '_'); $index .= "import {$id} from './$n.js'\n"; $map .= '  '.json_encode(str_replace('__', '.', $n)).": $id,\n";
}
file_put_contents("$out/views/index.ts", "$index\nexport const views: Record<string, (env: any, v: any) => Promise<void>> = {\n$map}\n");
$a = json_decode(file_get_contents("$tmp/wide/config.json"), true) ?? []; $b = json_decode(file_get_contents("$tmp/base/config.json"), true) ?? [];
file_put_contents("$out/config.json", json_encode((object) array_diff_key($a, $b), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n");
echo count(array_filter($files, fn ($f) => $f[0] === 'new')).' new, '.count(array_filter($files, fn ($f) => $f[0] === 'more'))." extended\n";
if ($odd) { echo 'تغيّر نصُّ دوالَّ عند C6: '.implode(' · ', $odd)."\n"; }
if (! getenv('C8_KEEP')) { exec('rm -rf '.escapeshellarg($tmp)); } else { echo "$tmp\n"; }
exit($fail || $odd ? 1 : 0);
