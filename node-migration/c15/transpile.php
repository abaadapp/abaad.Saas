<?php

/**
 * C15 — يولّد server/app/pdf/generated من قوالب Blade وبُناة الورق في نسخة Laravel المرجعيّة.
 *   php c15/transpile.php [--mutants] [--out DIR]     يفشل ويُسرد ما لا مقابل له
 */
require dirname(__DIR__).'/t4/boot.php';
ini_set('memory_limit', '2G');
error_reporting(E_ALL & ~E_DEPRECATED);
foreach (['Program', 'Emitter'] as $f) { require __DIR__."/gen/$f.php"; }
$o = getopt('', ['mutants', 'out:', 'force']);
$out = $o['out'] ?? dirname(__DIR__).'/server/app/pdf/generated';
// caught: عجزُ المترجم لا يبلعه catch منقول (caught وGap في runtime/core.ts). من يشارك المولّدَ بمكتبةٍ أخرى يضيفهما إليها ثمّ يفتحه عنده
$p = new Program(['caught' => true] + require __DIR__.'/gen/config.php'); $p->mutate = isset($o['mutants']);
$roots = require __DIR__.'/gen/roots.php';
foreach ($roots['consts'] as [$c, $n]) { $p->useConst($c, $n); }
$r = $p->run($roots['methods'], $roots['views'], $roots['classes']);
$file = fn (string $v) => str_replace(['.', '/'], ['__', '__'], $v);
foreach (['classes', 'views'] as $d) { @mkdir("$out/$d", 0777, true); array_map('unlink', glob("$out/$d/*.ts")); }
$loc = (new ReflectionProperty($p, 'local'))->getValue($p);
foreach ($r['classes'] as $c => $ts) { if ($p->isApp($c)) { file_put_contents("$out/classes/{$loc[$c]}.ts", $ts); } }
$all = array_filter(array_keys($r['classes']), fn ($c) => $p->isApp($c)); sort($all);
file_put_contents("$out/models.ts", "// مولَّد من Laravel بـ c15/gen — كلُّ نموذجٍ في النطاق يُسجَّل باسمه (العلاقاتُ تطلبه به)\n".implode('', array_map(fn ($c) => "import './classes/{$loc[$c]}.js'\n", $all)));
$idx = "// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد.\n"; $map = '';
foreach ($r['views'] as $v => $ts) { file_put_contents("$out/views/{$file($v)}.ts", $ts); $idx .= "import {$file(strtr($v, '-', '_'))} from './{$file($v)}.js'\n"; $map .= '  '.json_encode($v).": {$file(strtr($v, '-', '_'))},\n"; }
file_put_contents("$out/views/index.ts", "$idx\nexport const views: Record<string, (env: any, v: any) => Promise<void>> = {\n$map}\n");
// ما يقرؤه config من البيئة يُكتب باسم متغيّره وافتراضيِّه ويُقرأ وقت التشغيل: قيمةُ جهاز التوليد (منفذُه ونطاقُه) لا تُجمَّد
$parser = (new PhpParser\ParserFactory)->createForHostVersion(); $find = new PhpParser\NodeFinder;
$fromEnv = function (string $key) use ($parser, $find): mixed {
    $path = explode('.', $key); $file = config_path(array_shift($path).'.php'); if (! is_file($file)) { return config($key); }
    $e = $find->findFirstInstanceOf($parser->parse(file_get_contents($file)), PhpParser\Node\Stmt\Return_::class)->expr;
    foreach ($path as $k) { $hit = null; foreach ($e instanceof PhpParser\Node\Expr\Array_ ? $e->items : [] as $it) { if ($it->key instanceof PhpParser\Node\Scalar\String_ && $it->key->value === $k) { $hit = $it->value; } } if ($hit === null) { return config($key); } $e = $hit; }
    $envs = $find->find([$e], fn ($n) => $n instanceof PhpParser\Node\Expr\FuncCall && $n->name instanceof PhpParser\Node\Name && $n->name->toString() === 'env');
    if (! $envs) { return config($key); }
    $cast = null; if ($e instanceof PhpParser\Node\Expr\Cast\Bool_) { $cast = 'bool'; $e = $e->expr; }
    if ($e !== $envs[0]) { return null; }
    $d = $e->args[1]->value ?? null; $lit = match (true) { $d === null => null, $d instanceof PhpParser\Node\Scalar\String_ => $d->value, $d instanceof PhpParser\Node\Scalar\Int_ => $d->value, $d instanceof PhpParser\Node\Expr\ConstFetch => ['true' => true, 'false' => false, 'null' => null][strtolower($d->name->toString())], default => throw new RuntimeException("config $key: افتراضيٌّ مركّب") };

    return ['$env' => $e->args[0]->value->value, 'default' => $lit] + ($cast ? ['cast' => $cast] : []);
};
$derived = ['app.url', 'app.key', 'filesystems.disks.public.url']; // من ملفّ البيئة في conf.ts
$cfg = []; foreach (array_keys($p->configKeys) as $k) { if (in_array($k, $derived, true)) { continue; } if (preg_match('/key|secret|password|token/i', $k)) { $p->missing["config $k"][] = 'سرٌّ لا يُكتب في المولَّد ولا يُقرأ بصمتٍ فارغًا: له سطرٌ في conf.ts'; continue; } $v = $fromEnv($k); if ($v === null && config($k) !== null) { $p->missing["config $k"][] = 'تعبيرُ بيئةٍ لا يُعرف شكلُه'; } $cfg[$k] = $v; } ksort($cfg);
file_put_contents("$out/config.json", json_encode((object) $cfg, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n");
// Str::ascii: ما له مقابلٌ لاتينيّ من جدول voku/portable-ascii، محرفًا محرفًا
$asc = []; for ($c = 0x80; $c < 0x110000; $c++) { if ($c >= 0xD800 && $c <= 0xDFFF) continue; $x = mb_chr($c); if (($y = Illuminate\Support\Str::ascii($x)) !== '') $asc[$x] = $y; }
file_put_contents("$out/ascii.json", json_encode($asc, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n");
$st = []; foreach ($p->statics as $c => $ns) { foreach (array_keys($ns) as $n) { $st[] = [$c, $n]; } } sort($st); file_put_contents("$out/statics.json", json_encode($st));
if ($p->mutate) { file_put_contents("$out/mutants.json", json_encode($p->mutantList, JSON_UNESCAPED_UNICODE)); }
$loc2 = 0; foreach ($r as $g) { foreach ($g as $ts) { $loc2 += substr_count($ts, "\n"); } }
echo count($r['classes']).' classes, '.count($p->methods).' methods, '.count($r['views'])." views, $loc2 lines\n";
ksort($p->missing);
foreach ($p->missing as $k => $w) { echo "MISSING $k  ← ".implode(' ', array_slice(array_unique($w), 0, 3))."\n"; }
exit($p->missing ? 1 : 0);
