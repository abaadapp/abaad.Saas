<?php

/**
 * C16 — يولّد server/app/t11/gen/generated من متحكّمات الواجهة العامّة وقوالبها و`WebCheckout`، بمولّد C15 نفسه (c15/gen) ومعه c16/gen/emitter.patch.
 *   bash c16/gen/generate.sh [--check]        يفشل ويُسرد ما لا مقابل له
 */
require dirname(__DIR__, 2).'/t4/boot.php';
ini_set('memory_limit', '3G'); error_reporting(E_ALL & ~E_DEPRECATED);
foreach (['Program', 'Emitter'] as $f) { require __DIR__."/work/$f.php"; }
$o = getopt('', ['mutants', 'out:']);
$out = $o['out'] ?? dirname(__DIR__, 2).'/server/app/t11/gen/generated';
$p = new Program(require __DIR__.'/config.php'); $p->mutate = isset($o['mutants']);
$roots = require __DIR__.'/roots.php';
$r = $p->run($roots['methods'], $roots['views'], $roots['classes']);
$file = fn (string $v) => str_replace(['.', '/'], '__', $v); $id = fn (string $v) => strtr($file($v), '-', '_');
foreach (['classes', 'views'] as $d) { @mkdir("$out/$d", 0777, true); array_map('unlink', glob("$out/$d/*.ts")); }
$loc = (new ReflectionProperty($p, 'local'))->getValue($p);
$app = array_values(array_filter(array_keys($r['classes']), $p->isApp(...))); sort($app);
$spread = fn (string $ts) => preg_replace(['/\\b([A-Z]\\w*)\\.(\\w+)\\(\\.\\.\\./', '/\\bthis\\.(\\w+)\\((\\$\\w+, )\\.\\.\\./'], ['($1.$2 as any)(...', '(this.$1 as any)($2...'], $ts); // ‎self::no(...$parts)‎: عددُ الوسائط لا يُعرف قبل التشغيل
// باني كائنٍ لا ينتظر في JavaScript: ما يسأل القاعدةَ فيه يُنقل إلى أوّل دالّةٍ تُنادى بعده
$year = 'App\Support\DemoChemicalsYear'; $ask = 'R.setProp(this, "bank", (await Bank.current(this.bid)));';
if (isset($r['classes'][$year])) { $r['classes'][$year] = preg_replace('/(async plan\([^)]*\): Promise<any> \{\n)/', "$1$ask ", str_replace("$ask\n", '', $r['classes'][$year], $n1), 1, $n2); $r['classes'][$year] = preg_replace('/^\$event\(\);$/m', '(await $event());', $r['classes'][$year], -1, $n3); /* وما يُختم به السنةُ يُنتظر */ if ($n1 !== 1 || $n2 !== 1 || $n3 !== 1) { throw new RuntimeException('DemoChemicalsYear: تبدّل البناء'); } }
foreach ($app as $c) { file_put_contents("$out/classes/{$loc[$c]}.ts", $spread($r['classes'][$c])); }
// المرجعُ مرقَّعٌ للاختبار (laravel-patches): عنوانُ Paymob فيه منفذٌ مغلق، والمولَّدُ يأخذه من مصدر Laravel نفسه
preg_match("/const BASE = '([^']+)'/", file_get_contents(dirname(__DIR__, 3).'/app/Support/Store/Paymob.php'), $m) || throw new RuntimeException('Paymob::BASE');
file_put_contents("$out/classes/Paymob.ts", str_replace(json_encode(App\Support\Store\Paymob::BASE, JSON_UNESCAPED_SLASHES), json_encode($m[1], JSON_UNESCAPED_SLASHES), file_get_contents("$out/classes/Paymob.ts")));
file_put_contents("$out/models.ts", "// مولَّد — كلُّ صنفٍ في النطاق يُسجَّل باسمه\n".implode('', array_map(fn ($c) => "import './classes/{$loc[$c]}.js'\n", $app)));
$idx = "// مولَّد — لا يُحرَّر بيد.\n"; $map = '';
foreach ($r['views'] as $v => $ts) { file_put_contents("$out/views/{$file($v)}.ts", $ts); $idx .= "import {$id($v)} from './{$file($v)}.js'\n"; $map .= '  '.json_encode($v).": {$id($v)},\n"; }
file_put_contents("$out/views/index.ts", "$idx\nexport const views: Record<string, (env: any, v: any) => Promise<void>> = {\n$map}\n");
$keys = new ReflectionProperty($p, 'configKeys'); $keys->setValue($p, $keys->getValue($p) + array_fill_keys($roots['config'] ?? [], true));
file_put_contents("$out/config.ts", $p->configs());
if ($p->mutate) { file_put_contents("$out/mutants.json", json_encode($p->mutantList, JSON_UNESCAPED_UNICODE)); }
$n = 0; foreach ($r as $g) { foreach ($g as $ts) { $n += substr_count($ts, "\n"); } }
echo count($app).' classes, '.count($p->methods).' methods, '.count($r['views'])." views, $n lines\n";
// ثابتٌ موروثٌ من صنفٍ كُتب بيد في المكتبة (‎Command::SUCCESS‎): يقرؤه JavaScript من أصله
foreach (array_keys($p->missing) as $k) { if (preg_match('/^const (.+)::(\w+)$/', $k, $m) && is_subclass_of($m[1], Illuminate\Console\Command::class) && defined("{$m[1]}::{$m[2]}")) { unset($p->missing[$k]); } }
ksort($p->missing);
foreach ($p->missing as $k => $w) { echo "MISSING $k  ← ".implode(' ', array_slice(array_unique($w), 0, 3))."\n"; }
exit($p->missing ? 1 : 0);
