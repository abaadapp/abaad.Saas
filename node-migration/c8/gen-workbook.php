<?php
// C8 — أجزاءُ ملفّ Excel التي يكتبها PhpSpreadsheet لقائمة العملاء (ترويسةٌ سوداء بخطٍّ أبيض، من اليمين) ⇒ support/workbook_parts.ts. ما يتبدّل بين ملفٍّ وآخر علاماتٌ يملؤها الكاتب.
//   php c8/gen-workbook.php [--check]
require __DIR__.'/../laravel-ref/vendor/autoload.php';
use PhpOffice\PhpSpreadsheet\{Spreadsheet, Style\Alignment, Style\Fill, Writer\Xlsx};
$book = new Spreadsheet; $sheet = $book->getActiveSheet(); $sheet->setRightToLeft(true); $sheet->setTitle('«title»'); $sheet->fromArray(['x', 'y'], null, 'A1');
$style = $sheet->getStyle('A1:B1'); $style->getFont()->setBold(true)->getColor()->setRGB('FFFFFF'); $style->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('111111'); $style->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
foreach (['A', 'B'] as $c) $sheet->getColumnDimension($c)->setAutoSize(true);
(new Xlsx($book))->save($tmp = tempnam(sys_get_temp_dir(), 'c8'));
$zip = new ZipArchive; $zip->open($tmp); $parts = [];
for ($i = 0; $i < $zip->numFiles; $i++) {
    $xml = $zip->getFromIndex($i);
    $xml = preg_replace('~(<dcterms:(?:created|modified) [^>]*>)[^<]+~', '$1«now»', $xml);
    $xml = preg_replace(['~<sst .*</sst>~s', '~ ref="A1:B1"~', '~sqref="A1:B1"~', '~<cols>.*</cols>~', '~<sheetData>.*</sheetData>~'], ['«strings»', ' ref="«dimension»"', 'sqref="«header»"', '<cols>«cols»</cols>', '<sheetData>«rows»</sheetData>'], $xml);
    $parts[] = [$zip->getNameIndex($i), $xml];
}
unlink($tmp);
if (! in_array('--check', $argv)) { // ملفٌّ يُستورد في السيناريوهات
    $book = new Spreadsheet; $book->getActiveSheet()->fromArray([['الاسم', 'الهاتف', 'النقاط', 'اللغة', 'تاريخ الميلاد'], ['من إكسل', 95006001, 12.7, 'ar', '12/03'], ['عميل كامل', '91230001', 130, null, '1/1/2001'], [null, null, null, null, null], ['ثالث', '+968 95006003', true, 'EN', 45000]], null, 'A1', true);
    (new Xlsx($book))->save(__DIR__.'/customers.xlsx');
}
$out = "/** C8 — مولَّد من PhpSpreadsheet: php c8/gen-workbook.php — لا يُحرَّر باليد */\nexport const PARTS: [string, string][] = ".json_encode($parts, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
$file = __DIR__.'/../server/app/orders/support/workbook_parts.ts';
if (in_array('--check', $argv)) { if (file_get_contents($file) !== $out) { echo "FAIL workbook_parts.ts قديم\n"; exit(1); } echo "PASS workbook_parts.ts\n"; exit(0); }
file_put_contents($file, $out); echo "written\n";
