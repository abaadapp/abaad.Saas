<?php

/**
 * C9 — يولّد server/app/website/front/generated من متحكّمات الواجهة العامّة وقوالبها و`WebCheckout`، بمولّد C15 نفسه (c15/gen) ومعه c9/gen/emitter.patch.
 *   bash c9/gen/generate.sh [--check]        يفشل ويُسرد ما لا مقابل له
 */
require dirname(__DIR__, 2).'/t4/boot.php';
ini_set('memory_limit', '3G'); error_reporting(E_ALL & ~E_DEPRECATED);
foreach (['Program', 'Emitter'] as $f) { require __DIR__."/work/$f.php"; }
$o = getopt('', ['mutants', 'out:']);
$out = $o['out'] ?? dirname(__DIR__, 2).'/server/app/website/front/generated';
$p = new Program(require __DIR__.'/config.php'); $p->mutate = isset($o['mutants']);
$roots = require __DIR__.'/roots.php';
$r = $p->run($roots['methods'], $roots['views'], $roots['classes']);
$file = fn (string $v) => str_replace(['.', '/'], '__', $v); $id = fn (string $v) => strtr($file($v), '-', '_');
foreach (['classes', 'views'] as $d) { @mkdir("$out/$d", 0777, true); array_map('unlink', glob("$out/$d/*.ts")); }
$loc = (new ReflectionProperty($p, 'local'))->getValue($p);
$app = array_values(array_filter(array_keys($r['classes']), $p->isApp(...))); sort($app);
foreach ($app as $c) { file_put_contents("$out/classes/{$loc[$c]}.ts", $r['classes'][$c]); }
file_put_contents("$out/models.ts", "// مولَّد — كلُّ صنفٍ في النطاق يُسجَّل باسمه\n".implode('', array_map(fn ($c) => "import './classes/{$loc[$c]}.js'\n", $app)));
$idx = "// مولَّد — لا يُحرَّر بيد.\n"; $map = '';
foreach ($r['views'] as $v => $ts) { file_put_contents("$out/views/{$file($v)}.ts", $ts); $idx .= "import {$id($v)} from './{$file($v)}.js'\n"; $map .= '  '.json_encode($v).": {$id($v)},\n"; }
file_put_contents("$out/views/index.ts", "$idx\nexport const views: Record<string, (env: any, v: any) => Promise<void>> = {\n$map}\n");
file_put_contents("$out/config.ts", $p->configs());
// ما تدرجه القوالبُ من resources/js: داخل وحدةٍ تدخل البناء (tsc لا ينسخ ملفّاتٍ يقرؤها البرنامجُ من القرص)
$src = "// مولَّد — لا يُحرَّر بيد.\nexport const resources: Record<string, string> = {\n";
foreach (glob(resource_path('js/store/*.js')) as $f) { $src .= '  '.json_encode('js/store/'.basename($f), JSON_UNESCAPED_SLASHES).': '.json_encode(file_get_contents($f), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR).",\n"; }
file_put_contents("$out/resources.ts", $src."}\n");
if ($p->mutate) { file_put_contents("$out/mutants.json", json_encode($p->mutantList, JSON_UNESCAPED_UNICODE)); }
$n = 0; foreach ($r as $g) { foreach ($g as $ts) { $n += substr_count($ts, "\n"); } }
echo count($app).' classes, '.count($p->methods).' methods, '.count($r['views'])." views, $n lines\n";
ksort($p->missing);
foreach ($p->missing as $k => $w) { echo "MISSING $k  ← ".implode(' ', array_slice(array_unique($w), 0, 3))."\n"; }
exit($p->missing ? 1 : 0);
