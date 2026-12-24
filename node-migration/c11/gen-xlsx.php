<?php
// C11 — الأجزاءُ الثابتة لملفّ PhpSpreadsheet البسيط (صفُّ رأسٍ أسودُ وصفوفٌ تحته) كما يكتبها Laravel، إلى support/plain_sheet_parts.ts
//   php c11/gen-xlsx.php [--check]
require dirname(__DIR__).'/t4/boot.php';
use PhpOffice\PhpSpreadsheet\{Spreadsheet, Writer\Xlsx, Style\Fill, Style\Alignment};
$book = new Spreadsheet(); $sheet = $book->getActiveSheet(); $sheet->setRightToLeft(true); $sheet->setTitle('TITLE');
$sheet->fromArray(['H'], null, 'A1');
$sheet->getStyle('A1:A1')->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
$sheet->getStyle('A1:A1')->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('111111');
$sheet->getStyle('A1:A1')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
$sheet->getColumnDimension('A')->setAutoSize(true);
$file = tempnam(sys_get_temp_dir(), 'c11'); (new Xlsx($book))->save($file);
$zip = new ZipArchive; $zip->open($file); $parts = [];
for ($i = 0; $i < $zip->numFiles; $i++) { $parts[] = [$zip->getNameIndex($i), $zip->getFromIndex($i)]; }
$zip->close();
foreach ($parts as &$p) {
    if ($p[0] === 'docProps/core.xml') { $p[1] = preg_replace('/\d{4}-\d\d-\d\dT[\d:]+[+-][\d:]+/', 'NOW', $p[1]); }
    if ($p[0] === 'xl/worksheets/sheet1.xml') { $p[1] = preg_replace(['/<dimension [^>]*>/', '/<selection [^>]*>/', '/<cols>.*<\/cols>/', '/<sheetData>.*<\/sheetData>/'], ['DIMENSION', 'SELECTION', 'COLS', 'DATA'], $p[1]); }
    if ($p[0] === 'xl/sharedStrings.xml') { $p[1] = 'STRINGS'; }
}
$text = "/* مولَّد من c11/gen-xlsx.php — لا يُحرَّر باليد */\n/* prettier-ignore */\nexport const PARTS: [string, string][] = ".json_encode($parts, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
$to = dirname(__DIR__).'/server/app/purchases/support/plain_sheet_parts.ts';
if (in_array('--check', $argv, true)) { $ok = @file_get_contents($to) === $text; echo $ok ? "PASS xlsx parts\n" : "FAIL xlsx parts: أعد التوليد\n"; exit($ok ? 0 : 1); }
file_put_contents($to, $text); echo count($parts)." parts\n";
