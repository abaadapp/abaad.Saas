<?php

/** C16 — جدولا Str::ascii وmb_strwidth من Laravel نفسِه.   php c16/gen-constants.php [--check] */
require dirname(__DIR__).'/t4/boot.php';
$f = dirname(__DIR__).'/server/app/t11/gen/tables.ts';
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
// وحدةُ TypeScript لا ملفُّ JSON: بناءُ الإنتاج لا ينسخ JSON من app/
$lit = fn ($x) => json_encode(json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$ts = "// مولَّد من PHP: php c16/gen-constants.php — لا يُحرَّر بيد\n/** Str::ascii() لكلّ محرف */\nexport const ASCII = JSON.parse(\n  {$lit($t)}\n) as Record<string, string>\n/** أزواجُ [من، إلى] لما عرضُه 2 في mb_strwidth */\nexport const WIDE = JSON.parse({$lit($w)}) as [number, number][]\n";
if (in_array('--check', $argv, true)) { $ok = is_file($f) && file_get_contents($f) === $ts; echo $ok ? "PASS  c16 tables\n" : "FAIL  c16: tables.ts قديم\n"; exit($ok ? 0 : 1); }
file_put_contents($f, $ts); echo count($t)." chars\n";
