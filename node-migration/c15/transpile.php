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
$p = new Program(require __DIR__.'/gen/config.php'); $p->mutate = isset($o['mutants']);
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
$cfg = []; foreach (array_keys($p->configKeys) as $k) { if (! preg_match('/key|secret|password|token/i', $k)) { $cfg[$k] = config($k); } } ksort($cfg);
file_put_contents("$out/config.json", json_encode((object) $cfg, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n");
$st = []; foreach ($p->statics as $c => $ns) { foreach (array_keys($ns) as $n) { $st[] = [$c, $n]; } } sort($st); file_put_contents("$out/statics.json", json_encode($st));
if ($p->mutate) { file_put_contents("$out/mutants.json", json_encode($p->mutantList, JSON_UNESCAPED_UNICODE)); }
$loc2 = 0; foreach ($r as $g) { foreach ($g as $ts) { $loc2 += substr_count($ts, "\n"); } }
echo count($r['classes']).' classes, '.count($p->methods).' methods, '.count($r['views'])." views, $loc2 lines\n";
ksort($p->missing);
foreach ($p->missing as $k => $w) { echo "MISSING $k  ← ".implode(' ', array_slice(array_unique($w), 0, 3))."\n"; }
exit($p->missing ? 1 : 0);
