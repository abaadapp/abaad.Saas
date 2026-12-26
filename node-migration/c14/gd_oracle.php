<?php

// C14 — أوراكل GD: ما يفعله StoreImageUpload وImageFingerprints بصورٍ من كلّ صيغة وحجم واتّجاه.
//   php c14/gd_oracle.php <مجلّد>   ⇒ صورٌ و expected.jsonl (بصمةُ البكسلات بعد كلّ خطوة، وPNG0، وWebP)
require dirname(__DIR__).'/laravel-ref/vendor/autoload.php';
$app = require dirname(__DIR__).'/laravel-ref/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Support\ImageFingerprints;
use App\Support\Store\StoreImageUpload;

config(['images.batch_gate' => false]);
[, $dir] = $argv;
@mkdir($dir, 0755, true);
mt_srand(1405);
$n = 0;
$files = [];
$put = function (string $bytes, string $kind) use (&$n, &$files, $dir) {
    $f = sprintf('%03d.%s', ++$n, $kind);
    file_put_contents("$dir/$f", $bytes);
    $files[] = $f;
};
$out = function (callable $write): string { ob_start(); $write(); return (string) ob_get_clean(); };
$draw = function (int $w, int $h, bool $alpha = false): GdImage {
    $im = imagecreatetruecolor($w, $h);
    imagealphablending($im, false);
    for ($i = 0; $i < 40; $i++) {
        $c = mt_rand(0, 0xFFFFFF) | ($alpha ? mt_rand(0, 127) << 24 : 0);
        imagefilledrectangle($im, mt_rand(0, $w), mt_rand(0, $h), mt_rand(0, $w), mt_rand(0, $h), $c);
    }
    for ($i = 0; $i < 300; $i++) {
        imagesetpixel($im, mt_rand(0, $w - 1), mt_rand(0, $h - 1), mt_rand(0, 0xFFFFFF) | ($alpha ? mt_rand(0, 127) << 24 : 0));
    }
    imagesavealpha($im, $alpha);

    return $im;
};
$sizes = [[1, 1], [7, 3], [60, 60], [63, 65], [64, 64], [300, 200], [333, 777], [900, 700], [641, 100], [1700, 40], [2000, 1500], [1601, 1601], [20000, 2], [3, 2000], [8191, 5], [2047, 40]];
foreach ($sizes as [$w, $h]) {
    $im = $draw($w, $h);
    imagejpeg($im, "$dir/tmp", 90);
    $put(file_get_contents("$dir/tmp"), 'jpg');
    $put($out(fn () => imagepng($draw($w, $h, true))), 'png');
    if ($w < 3000) {
        $put($out(fn () => imagewebp($draw($w, $h, true), null, 70)), 'webp');
    }
}
// الاتّجاهاتُ الثمانية والكثافة
foreach (range(0, 9) as $o) {
    $im = $draw(90, 50);
    imageresolution($im, 72 + $o, 300);
    $raw = $out(fn () => imagejpeg($im, null, 90));
    $tiff = ($o % 2 ? 'II' : 'MM').($o % 2 ? pack('v', 42).pack('V', 8).pack('v', 1).pack('vvVvv', 0x0112, 3, 1, $o, 0) : pack('n', 42).pack('N', 8).pack('n', 1).pack('nnNnn', 0x0112, 3, 1, $o, 0)).pack('V', 0);
    $exif = "Exif\0\0".$tiff;
    // بعد JFIF كما تكتبها الكاميرات، ومرّةً قبله
    $jfif = 2 + 2 + unpack('n', substr($raw, 4, 2))[1];
    $app1 = "\xFF\xE1".pack('n', strlen($exif) + 2).$exif;
    $put(substr($raw, 0, $jfif).$app1.substr($raw, $jfif), 'jpg');
    $put("\xFF\xD8".$app1.substr($raw, 2), 'jpg');
}
// لوحٌ وشفافيّتُه، ورماديّة، و16 بتًا، ومتشابك — بـImageMagick إن وُجد
foreach ([[50, 40], [300, 200], [1800, 60]] as [$w, $h]) {
    $im = $draw($w, $h, true);
    imagetruecolortopalette($im, false, 200);
    $put($out(fn () => imagepng($im)), 'png');
    imagecolortransparent($im, imagecolorat($im, 5, 5));
    $put($out(fn () => imagepng($im)), 'png');
    imagepng($draw($w, $h, true), "$dir/tmp");
    foreach (['-colorspace Gray -alpha off', '-colorspace Gray -alpha off -depth 2', '-colorspace Gray', '-depth 16', '-interlace PNG', '-alpha off -transparent white', '-colorspace Gray -alpha off -transparent black -define png:color-type=0'] as $flags) {
        @unlink("$dir/tmp2");
        @exec('convert '.escapeshellarg("png:$dir/tmp")." $flags ".escapeshellarg("png:$dir/tmp2").' 2>/dev/null');
        if (is_file("$dir/tmp2")) {
            $put(file_get_contents("$dir/tmp2"), 'png');
        }
    }
    foreach (['-colorspace Gray', '-interlace JPEG', '-sampling-factor 4:4:4', '-sampling-factor 4:2:2 -units PixelsPerCentimeter -density 40', '-colorspace CMYK'] as $flags) {
        @unlink("$dir/tmp2");
        @exec('convert '.escapeshellarg("png:$dir/tmp")." -alpha off $flags ".escapeshellarg("jpg:$dir/tmp2").' 2>/dev/null');
        if (is_file("$dir/tmp2")) {
            $put(file_get_contents("$dir/tmp2"), 'jpg');
        }
    }
}
// مبتورة
foreach (['jpg', 'png', 'webp'] as $kind) {
    $im = $draw(400, 300);
    $raw = $out(fn () => ['jpg' => 'imagejpeg', 'png' => 'imagepng', 'webp' => 'imagewebp'][$kind]($im));
    foreach ([0.3, 0.9] as $part) {
        $put(substr($raw, 0, (int) (strlen($raw) * $part)), $kind);
    }
}
@unlink("$dir/tmp");
@unlink("$dir/tmp2");

$hash = function (GdImage $im): string {
    $h = hash_init('sha1');
    for ($y = 0; $y < imagesy($im); $y++) {
        $row = '';
        for ($x = 0; $x < imagesx($im); $x++) {
            $row .= pack('V', imagecolorat($im, $x, $y));
        }
        hash_update($h, $row);
    }

    return imagesx($im).'x'.imagesy($im).' '.hash_final($h);
};
$lines = '';
foreach ($files as $f) {
    $kind = pathinfo($f, PATHINFO_EXTENSION);
    $im = @(['jpg' => 'imagecreatefromjpeg', 'png' => 'imagecreatefrompng', 'webp' => 'imagecreatefromwebp'][$kind])("$dir/$f");
    $row = ['file' => $f, 'info' => (@getimagesize("$dir/$f") ?: [0, 0])[0], 'orientation' => StoreImageUpload::orientation("$dir/$f"), 'read' => $im !== false];
    if ($im !== false) {
        if ($kind === 'jpg') {
            $im = StoreImageUpload::oriented($im, $row['orientation']);
        }
        $row['px'] = ImageFingerprints::pixels($im);
        $im = StoreImageUpload::fitted($im, 1600);
        $row['fitted'] = $hash($im);
        $row['webp'] = sha1($out(fn () => imagewebp($im, null, 80)));
        if ($kind === 'jpg') { // لا يُكتب JPEG إلّا لما رُفع JPEG
            $row['jpeg'] = sha1($out(fn () => imagejpeg($im, null, 88)));
        }
        file_put_contents("$dir/tmp", $out(fn () => imagepng($im, null, 7)));
        $again = imagecreatefrompng("$dir/tmp");
        $row['png'] = $hash($again);
        $small = StoreImageUpload::fitted($im, 640);
        $row['small'] = $hash($small);
        $row['thumb'] = sha1($out(fn () => imagewebp($small, null, 75)));
    }
    $lines .= json_encode($row)."\n";
}
@unlink("$dir/tmp");
file_put_contents("$dir/expected.jsonl", $lines);
