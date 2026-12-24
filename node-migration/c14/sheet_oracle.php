<?php

// C14 — أوراكل قارئ الجداول: يولّد ملفّات اصطناعيّة (CSV عشوائيّ، XLSX وXLS بكاتب PhpSpreadsheet وبأجزاء XML مكتوبة) ثمّ يقرؤها بـApp\Support\Sheet.
//   php c14/sheet_oracle.php <مجلّد>   ⇒ ملفّاتٌ و expected.jsonl
require dirname(__DIR__).'/laravel-ref/vendor/autoload.php';
$app = require dirname(__DIR__).'/laravel-ref/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Support\Sheet;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\RichText\RichText;
use PhpOffice\PhpSpreadsheet\Spreadsheet;

[, $dir] = $argv;
@mkdir($dir, 0755, true);
mt_srand(20261223);
ini_set('memory_limit', '2G');
app()->setLocale('ar');
$n = 0;
$files = [];
$put = function (string $bytes, string $kind) use (&$n, &$files, $dir) {
    $f = sprintf('%05d.%s', ++$n, $kind);
    file_put_contents("$dir/$f", $bytes);
    $files[] = $f;
};
$pick = fn (array $a) => $a[mt_rand(0, count($a) - 1)];

// ── CSV ──
$words = ['وردة', 'باقة حمراء', 'Rose', '1.250', '007', '12', '-3', '+5', '1e3', '1E400', '.5', '5.', '0', '0.0', '00', '9999999999999999', '6281234567890', '1,250', '١٢', 'TRUE', 'false', '', ' ', ' x ', '"', 'a"b', "سطر\nثانٍ", "a\r\nb", '\\', 'a\\"b', '#N/A', '#X', '10%', '-', '1-2', 'é', '5 5', "\u{FEFF}x", '-0', '1.10', '999999999999999', '1000000000000000'];
$field = function (string $w, string $d) use ($pick): string {
    return match (mt_rand(0, 9)) {
        0, 1, 2 => '"'.str_replace('"', '""', $w).'"',
        3 => ' "'.str_replace('"', '""', $w).'"x',
        4 => '"'.$w,
        default => str_replace(["\n", "\r"], ' ', $w),
    };
};
for ($i = 0; $i < 2500; $i++) {
    $d = $pick([',', ',', ';', "\t", '|', ':', ' ', '~']);
    $eol = $pick(["\n", "\r\n", "\r\n", "\r"]);
    $out = mt_rand(0, 9) === 0 ? "\xEF\xBB\xBF" : '';
    if (mt_rand(0, 15) === 0) {
        $out .= "sep=$d$eol";
    }
    $rows = mt_rand(0, 6);
    $cols = mt_rand(1, 6);
    for ($r = 0; $r < $rows; $r++) {
        $line = [];
        for ($c = 0; $c < (mt_rand(0, 5) ? $cols : mt_rand(1, 7)); $c++) {
            $line[] = $field($pick($words), $d);
        }
        $out .= (mt_rand(0, 12) === 0 ? '' : implode($d, $line)).($r === $rows - 1 && mt_rand(0, 1) ? '' : $eol);
    }
    if (mt_rand(0, 9) === 0) {
        $out = (string) @iconv('UTF-8', 'CP1256//IGNORE', $out);
    }
    $put($out, 'csv');
}
$put('', 'csv');
$put("\x00\x01\x02binary", 'csv');
$put("name,price\nx,1\n", 'xlsx'); // الامتدادُ لا يحكم
$put(str_repeat("الاسم;السعر\nوردة;1,250\n", 700), 'csv');

// ── XLSX وXLS بكاتب PhpSpreadsheet ──
$cells = [['وردة', DataType::TYPE_STRING], ['007', DataType::TYPE_STRING], [5, DataType::TYPE_NUMERIC], [1.25, DataType::TYPE_NUMERIC], [0, DataType::TYPE_NUMERIC], [-3.005, DataType::TYPE_NUMERIC], [6281234567890, DataType::TYPE_NUMERIC], [1.0E+16, DataType::TYPE_NUMERIC], [0.1 + 0.2, DataType::TYPE_NUMERIC], [1 / 3, DataType::TYPE_NUMERIC], [12345678.9, DataType::TYPE_NUMERIC], [99.99, DataType::TYPE_NUMERIC], [true, DataType::TYPE_BOOL], [false, DataType::TYPE_BOOL], ['#N/A', DataType::TYPE_ERROR], ['  ', DataType::TYPE_STRING], [' نصّ ', DataType::TYPE_STRING], ["a\nb", DataType::TYPE_STRING], ['a_x000D_b & <c> "د"', DataType::TYPE_STRING], ['=1+1', DataType::TYPE_STRING], ['Ünïcode', DataType::TYPE_STRING], ['=2*3.5', DataType::TYPE_FORMULA], ['=UPPER("ab")', DataType::TYPE_FORMULA], ['=1=1', DataType::TYPE_FORMULA], [str_repeat('ط', 300), DataType::TYPE_STRING], [str_repeat('long ', 900), DataType::TYPE_STRING]];
for ($i = 0; $i < 160; $i++) {
    $book = new Spreadsheet;
    $sheet = $book->getActiveSheet()->setTitle('ورقة '.$i);
    for ($k = mt_rand(0, 60); $k > 0; $k--) {
        [$v, $t] = $pick($cells);
        $sheet->setCellValueExplicit([mt_rand(1, 9), mt_rand(1, 12)], $v, $t);
    }
    if (mt_rand(0, 5) === 0) {
        $rich = new RichText;
        $rich->createText('نصٌّ ');
        $rich->createTextRun('غامق')->getFont()?->setBold(true);
        $sheet->setCellValue('B2', $rich);
    }
    if (mt_rand(0, 3) === 0) {
        $sheet->getColumnDimension($pick(['C', 'L']))->setWidth(20);
    }
    if (mt_rand(0, 3) === 0) {
        $book->createSheet()->setTitle('ثانية')->setCellValue('A1', 'أخرى');
        $book->setActiveSheetIndex(1);
    }
    foreach (['Xlsx' => 'xlsx', 'Xls' => 'xls'] as $w => $ext) {
        ob_start();
        PhpOffice\PhpSpreadsheet\IOFactory::createWriter($book, $w)->save('php://output');
        $put((string) ob_get_clean(), $ext);
    }
}
// ── XLSX بأجزاءٍ كما تكتبها برامج أخرى ──
$zip = function (array $parts) use ($dir): string {
    $tmp = tempnam(sys_get_temp_dir(), 'c14');
    $z = new ZipArchive;
    $z->open($tmp, ZipArchive::OVERWRITE);
    foreach ($parts as $name => $xml) {
        $z->addFromString($name, $xml);
    }
    $z->close();

    return tap((string) file_get_contents($tmp), fn () => unlink($tmp));
};
$REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
$MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
$foreign = fn (string $sheetData, string $extra = '', string $strings = '', string $p = '') => $zip([
    '[Content_Types].xml' => '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    '_rels/.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="'.$REL.'/officeDocument" Target="/xl/workbook.xml"/></Relationships>',
    'xl/_rels/workbook.xml.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'.$REL.'/worksheet" Target="worksheets/Sheet1.xml"/><Relationship Id="rId2" Type="'.$REL.'/sharedStrings" Target="/xl/sharedStrings.xml"/><Relationship Id="rId9" Type="'.$REL.'/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml' => '<styleSheet xmlns="'.$MAIN.'"/>',
    'xl/sharedStrings.xml' => '<sst xmlns="'.$MAIN.'">'.$strings.'</sst>',
    'xl/workbook.xml' => '<workbook xmlns="'.$MAIN.'" xmlns:r="'.$REL.'"><sheets><sheet name="أ &amp; ب" sheetId="1" r:id="rId1"/><sheet name="غائبة" sheetId="2" r:id="rId7"/></sheets></workbook>',
    'xl/worksheets/sheet1.xml' => $p === '' ? '<worksheet xmlns="'.$MAIN.'">'.$extra.'<sheetData>'.$sheetData.'</sheetData></worksheet>' : '<x:worksheet xmlns:x="'.$MAIN.'"><x:sheetData>'.$sheetData.'</x:sheetData></x:worksheet>',
]);
$si = '<si><t xml:space="preserve"> اسم </t></si><si><r><t>أ</t></r><r><rPr><b/></rPr><t> ب</t></r></si><si/><si><t>a_x000D_b</t></si>';
foreach ([
    ['<row r="2"><c r="B2" t="s"><v>0</v></c><c r="C2" t="s"><v>1</v></c><c r="D2" t="s"><v>2</v></c><c r="E2" t="s"><v>3</v></c></row>', '', $si],
    ['<row><c><v>1</v></c><c t="n"><v>2.50</v></c><c/><c><v>x</v></c></row><row><c t="str"><v>نصّ</v></c></row>', '<cols><col min="2" max="7" width="9"/></cols>'],
    ['<row r="1"><c r="A1" t="inlineStr"><is><t>ضمن&#10;السطر</t></is></c><c r="B1" t="inlineStr"><is><r><t>أ</t></r><r><t>ب</t></r></is></c><c r="C1" t="b"><v>1</v></c><c r="D1" t="b"><v>0</v></c><c r="E1" t="b"/><c r="F1" t="e"><v>#REF!</v></c><c r="G1" t="e"><v>#ODD</v></c></row>'],
    ['<row r="1"><c r="A1" t="d"><v>2026-12-23</v></c><c r="B1" t="d"><v>2026-12-23T12:00:00</v></c></row>'],
    ['<row r="1"><c r="A1" t="n"><v>abc</v></c></row>'],
    ['<row r="1"><c r="A1"><f>1+1</f><v>2</v></c><c r="B1" t="str"><f>"a"</f><v>a</v></c><c r="C1" t="b"><f>TRUE</f><v>1</v></c><c r="D1"><f></f><v>9</v></c></row>'],
    ['<row r="1"><c r="A1"><v>1.0E-3</v></c><c r="B1"><v>123456789012345678</v></c><c r="C1"><v>12345678901234567890</v></c><c r="D1"><v>1E+20</v></c><c r="E1"><v> 7 </v></c><c r="F1"><v>-0</v></c></row>'],
    ['<x:row r="1"><x:c r="A1"><x:v>5</x:v></x:c><x:c r="C1" t="str"><x:v><![CDATA[<ض>]]></x:v></x:c></x:row>', '', '', 'x'],
    ['', '<cols><col min="1" max="3" hidden="1"/><col min="9" max="9"/></cols>'],
    ['<row r="1"><c r="A1"/><c r="B1" t="s"/><c r="C1" t="str"/><c r="D1" t="e"/><c r="E1" t="n"/><c r="F1" t="inlineStr"/><c r="G1"><v></v></c><c r="H1" t="n"><v></v></c><c r="L1"/></row><row r="4"><c r="A4"/></row>'],
    ['<row r="1"><c r="A1" t="d"/></row>'],
    ['<row r="1"><c r="A1"><v>1</v></row>'],
] as $args) {
    $put($foreign(...$args), 'xlsx');
}
$put(substr($foreign('<row r="1"><c r="A1"><v>1</v></c></row>'), 0, 300), 'xlsx');
$put($zip(['a.txt' => 'x']), 'xlsx');
$put("\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1".str_repeat("\0", 1000), 'xls');

// ── ما يولّده Node قبلنا: صيغُ الملفّات الأخرى والحدودُ والصيغُ (‎c11/samples_*‎) وحجمُ الملفّ ──
foreach (glob("$dir/extra-*") as $f) {
    $files[] = basename($f);
}

$show = fn ($v) => match (true) {
    $v === null => null, is_bool($v) => $v ? 'b1' : 'b0', is_int($v), is_float($v) => 'n'.$v, default => 's'.$v,
};
$h = fopen("$dir/expected.jsonl", 'w');
foreach ($files as $f) {
    // Laravel يقرأ الملفَّ المؤقّت: اسمٌ بلا امتداد
    copy("$dir/$f", "$dir/current");
    try {
        $s = Sheet::spreadsheet("$dir/current");
        $row = ['sheets' => $s->getSheetNames(), 'rows' => array_map(fn ($r) => array_map($show, $r), $s->getActiveSheet()->toArray(null, true, false, false))];
    } catch (Throwable $e) {
        $row = ['error' => $e::class] + ($e instanceof App\Support\SheetRefused ? ['message' => $e->getMessage()] : []);
    }
    fwrite($h, json_encode(['file' => $f] + $row, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE)."\n");
}
unlink("$dir/current");
echo count($files), " files\n";
