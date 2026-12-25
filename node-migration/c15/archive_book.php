<?php
// C13 — مصنّفُ الأرشيف (App\Support\Archive\Book) من Laravel نفسِه: يقرأ سيناريوهاتٍ JSON من الدخل ويكتب أجزاءَ كلّ ملفّ.   php c15/archive_book.php < cases.json
require dirname(__DIR__).'/t4/boot.php';
use App\Support\Archive\{Amount, Book, Text};
if (in_array('--parts', $argv) || in_array('--check', $argv)) { // الأجزاءُ الثابتة ⇒ server/app/t11/gen/native/book_parts.ts
    $b = Book::start('«title»', true); $b->caption(['x']); $b->head(['h', 'i']); $b->row([Amount::of(1), 'y']); $f = tempnam(sys_get_temp_dir(), 'bk'); $b->saveTo($f);
    $z = new ZipArchive; $z->open($f); $p = [];
    for ($i = 0; $i < $z->numFiles; $i++) {
        $p[] = [$z->getNameIndex($i), preg_replace(['~(<dcterms:(?:created|modified) [^>]*>)[^<]+~', '~<sst .*</sst>~s', '~<numFmts.*</numFmts>~', '~<cellXfs.*</cellXfs>~', '~<dimension ref="[^"]+"~', '~ rightToLeft="true"~', '~ySplit="3"~', '~topLeftCell="A4"~', '~activeCell="[^"]+" sqref="[^"]+"~', '~<cols>.*</cols>~', '~<sheetData>.*</sheetData>~'],
            ['$1«now»', '«strings»', '«numfmts»', '«xfs»', '<dimension ref="«dimension»"', '«rtl»', 'ySplit="«split»"', 'topLeftCell="A«first»"', 'activeCell="«active»" sqref="«selected»"', '<cols>«cols»</cols>', '<sheetData>«rows»</sheetData>'], $z->getFromIndex($i))];
    }
    $file = dirname(__DIR__).'/server/app/t11/gen/native/book_parts.ts'; $ts = "/** C13 — مولَّد من PhpSpreadsheet: php c15/archive_book.php --parts — لا يُحرَّر باليد */\nexport const PARTS: [string, string][] = ".json_encode($p, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
    if (in_array('--check', $argv)) { $ok = file_get_contents($file) === $ts; echo ($ok ? 'PASS' : 'FAIL')." book_parts.ts\n"; exit($ok ? 0 : 1); }
    file_put_contents($file, $ts); exit(0);
}
$out = [];
foreach (json_decode(stream_get_contents(STDIN), true) as $c) {
    $b = Book::start($c['title'], $c['rtl']); $b->caption($c['caption']); $b->head($c['head']);
    foreach ($c['rows'] as $r) { $b->row(array_map(fn ($v) => is_array($v) ? (isset($v['t']) ? Text::of($v['t']) : (isset($v['f']) ? (float) $v['f'] : Amount::of($v['a']))) : $v, $r)); }
    $f = tempnam(sys_get_temp_dir(), 'bk'); $b->saveTo($f); $b->close();
    $z = new ZipArchive; $z->open($f); $p = []; for ($i = 0; $i < $z->numFiles; $i++) { $p[$z->getNameIndex($i)] = $z->getFromIndex($i); } $z->close(); unlink($f); $out[] = $p;
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
