<?php
// C15 — رموز mpdf/qrcode نفسها: كلّ سطرٍ [نصّ base64، مستوى] ← الوحداتُ الداكنة سطرًا سطرًا (مضغوطةً بـmd5)، وللمستوى M ناتجُ Qr::svg
require dirname(__DIR__).'/t4/boot.php';
while (($l = fgets(STDIN)) !== false) {
    [$b, $lv] = json_decode($l, true); $t = base64_decode($b); $q = new Mpdf\QrCode\QrCode($t, $lv); $n = $q->getQrSize(); $f = $q->getFinal(); $o = '';
    for ($y = 4; $y < $n - 4; $y++) { for ($x = 4; $x < $n - 4; $x++) { $o .= $f[$x + $y * $n + 1] ? '1' : '0'; } }
    echo json_encode([$n - 8, md5($o), $lv === 'M' && strlen($t) < 300 ? md5(App\Support\RibbonPortal\Qr::svg($t, strlen($t) % 2 ? 240 : 200)) : null])."\n";
}
