<?php

/** C15 الطبقة B — المرجع: يرسم المهمّاتِ نفسَها بـMpdfDriver الحقيقيّ.  php c15/mpdf.php <jobs.jsonl> <مجلّد> */
require dirname(__DIR__).'/t4/boot.php';
error_reporting(E_ALL & ~E_DEPRECATED); ini_set('memory_limit', '1G');
$d = new App\Support\Document\Pdf\MpdfDriver; $out = $argv[2]; $log = [];
foreach (new SplFileObject($argv[1]) as $l) {
    if (trim($l) === '') { continue; }
    $j = json_decode($l, true); app()->setLocale($j['locale']); gc_collect_cycles(); $t = hrtime(true);
    $r = $j['kind'] === 'sheet' ? $d->sheet($j['html'], 'x', $j['preset'], $j['landscape'], $j['header'], $j['context']) : $d->strip($j['html'], 'x', $j['widthMm']);
    $log[$j['id']] = round((hrtime(true) - $t) / 1e6, 1); file_put_contents("$out/{$j['id']}.mpdf.pdf", $r->getContent());
}
file_put_contents("$out/mpdf-".basename($argv[1]).'.json', json_encode($log));
