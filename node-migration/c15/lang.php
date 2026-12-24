<?php

/** C15 — يولّد c15/lang/Lang.php إلى مجلّدٍ ويكتب ناتجَ كلّ دالّةٍ من PHP.   php c15/lang.php <مجلّد>   (المقارنة: node c15/lang.mjs) */
require dirname(__DIR__).'/t4/boot.php';
error_reporting(E_ALL & ~E_DEPRECATED & ~E_WARNING);
foreach (['gen/Program', 'gen/Emitter', 'lang/Lang'] as $f) { require __DIR__."/$f.php"; }
$out = $argv[1]; $L = App\C15Lang\Lang::class; $names = array_values(array_filter(array_map(fn ($m) => $m->getNumberOfParameters() ? null : $m->getName(), (new ReflectionClass($L))->getMethods(ReflectionMethod::IS_PUBLIC))));
$p = new Program(require __DIR__.'/gen/config.php'); $r = $p->run(array_map(fn ($n) => "$L::$n", $names), []);
@mkdir("$out/classes", 0777, true);
foreach ($r['classes'] as $c => $ts) { if ($p->isApp($c)) { file_put_contents("$out/classes/".class_basename($c).'.ts', $ts); } }
// المصفوفةُ بمفاتيحها وترتيبها وأنواع قيمها: 1 غيرُ 1.0 وغيرُ '1'
$show = function ($v) use (&$show): string { return match (true) { is_array($v) => '['.implode(', ', array_map(fn ($k, $x) => (is_int($k) ? $k : "'$k'").' => '.$show($x), array_keys($v), $v)).']', is_float($v) => 'num '.(string) $v, is_int($v) => "num $v", is_string($v) => "'$v'", is_bool($v) => $v ? 'true' : 'false', $v === null => 'null', default => get_class($v) }; };
$res = []; foreach ($names as $n) { try { $res[$n] = $show($L::$n()); } catch (Throwable $e) { $res[$n] = 'يرمي '.get_class($e).': '.$e->getMessage(); } }
file_put_contents("$out/php.json", json_encode($res, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
foreach ($p->missing as $k => $w) { echo "MISSING $k\n"; }
echo count($names)." دالّة\n";
