<?php

// C2 — الأجزاءُ الثابتة لورقة PhpSpreadsheet من اليمين إلى اليسار، مولَّدةً من المكتبة نفسها إلى server/app/reports/plain_parts.ts
//   php c2/plain_parts.php [--check]
require dirname(__DIR__).'/t4/boot.php';
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

$book = App\Support\Exports\TextOnlyBinder::spreadsheet();
$book->getProperties()->setCreated(1000000000)->setModified(1000000000);
$book->getActiveSheet()->setRightToLeft(true)->setTitle('TITLE')->setCellValue('A1', 'x');
$file = tempnam(sys_get_temp_dir(), 'c2'); (new Xlsx($book))->save($file);
$zip = new ZipArchive; $zip->open($file); $parts = [];
for ($i = 0; $i < $zip->numFiles; $i++) {
    $name = $zip->getNameIndex($i);
    $body = match ($name) { 'xl/worksheets/sheet1.xml' => '«sheet»', 'xl/sharedStrings.xml' => '«strings»', 'xl/styles.xml' => '«styles»', default => $zip->getFromIndex($i) };
    $parts[] = [$name, preg_replace('/(<dcterms:\w+ [^>]*>)[^<]+/', '$1«now»', str_replace('TITLE', '«title»', $body))];
}
unlink($file);
$ts = "/** مولَّد من PhpSpreadsheet: php c2/plain_parts.php — لا يُحرَّر. */\n// prettier-ignore\nexport const PARTS: [string, string][] = ".json_encode($parts, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR)."\n";
$to = dirname(__DIR__).'/server/app/reports/plain_parts.ts';
if (in_array('--check', $argv, true)) { $ok = is_file($to) && file_get_contents($to) === $ts; echo $ok ? "PASS  plain_parts.ts يطابق PhpSpreadsheet\n" : "FAIL  plain_parts.ts قديم\n"; exit($ok ? 0 : 1); }
file_put_contents($to, $ts); echo strlen($ts)." bytes\n";
