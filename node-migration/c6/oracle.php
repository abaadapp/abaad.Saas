<?php

// C6 — أوراكل الدوالّ: يقرأ JSONL {fn, args} ويكتب ناتجَ دالّة Laravel نفسِها سطرًا بسطر.   php c6/oracle.php in.jsonl out.jsonl
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{CustomerInvoices, DocumentPaper, Search};

$FN = [
    'compute' => fn ($lines, $rate, $inclusive) => CustomerInvoices::compute(1, $lines, (float) $rate, $inclusive),
    'fold' => fn ($s) => Search::fold($s),
    'words' => fn ($s) => Search::words($s),
    'qty' => fn ($n) => DocumentPaper::qty($n),
    'round' => fn ($x, $n) => round((float) $x, $n),
];
$in = fopen($argv[1], 'r'); $out = fopen($argv[2], 'w');
while (($l = fgets($in)) !== false) { $c = json_decode($l, true, 512, JSON_THROW_ON_ERROR); fwrite($out, json_encode($FN[$c['fn']](...$c['args']), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE)."\n"); }
