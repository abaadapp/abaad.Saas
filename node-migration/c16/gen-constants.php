<?php

/** C16 — جدولا Str::ascii وmb_strwidth من Laravel نفسِه.   php c16/gen-constants.php [--check] */
require dirname(__DIR__).'/t4/boot.php';
$f = dirname(__DIR__).'/server/app/t11/gen/ascii.json';
$t = [];
for ($c = 0x80; $c <= 0x1FFFF; $c++) {
    if ($c >= 0xD800 && $c <= 0xDFFF) { continue; }
    $x = mb_chr($c, 'UTF-8'); $a = Illuminate\Support\Str::ascii($x);
    if ($a !== '') { $t[$x] = $a; }
}
$w = []; $open = null;
for ($c = 0x80; $c <= 0x3FFFF; $c++) {
    $two = ! ($c >= 0xD800 && $c <= 0xDFFF) && mb_strwidth(mb_chr($c, 'UTF-8'), 'UTF-8') === 2;
    if ($two && $open === null) { $open = $c; } elseif (! $two && $open !== null) { $w[] = [$open, $c - 1]; $open = null; }
}
if ($open !== null) { $w[] = [$open, 0x3FFFF]; }
$g = dirname($f).'/wide.json'; $wj = json_encode($w)."\n";
$json = json_encode($t, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
if (in_array('--check', $argv, true)) { $ok = is_file($f) && file_get_contents($f) === $json && is_file($g) && file_get_contents($g) === $wj; echo $ok ? "PASS  c16 ascii\n" : "FAIL  c16: ascii.json قديم\n"; exit($ok ? 0 : 1); }
file_put_contents($f, $json); file_put_contents($g, $wj); echo count($t)." chars\n";
