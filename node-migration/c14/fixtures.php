<?php

// C14 — صورٌ اصطناعيّة حتميّة لاختبار صور المنتجات (رسمٌ بلا أيّ صورة حقيقيّة).
//   php c14/fixtures.php <مجلّد>
[, $dir] = $argv;

/** تدرّجٌ وأشكال: تُضغط كصورةٍ لا كلونٍ واحد */
$draw = function (int $w, int $h, int $seed): GdImage {
    $im = imagecreatetruecolor($w, $h);
    for ($y = 0; $y < $h; $y++) {
        for ($x = 0; $x < $w; $x += 4) {
            $c = (intdiv($x * 255, $w)) << 16 | (intdiv($y * 255, $h)) << 8 | (($x * $seed + $y * 3) & 255);
            imagefilledrectangle($im, $x, $y, $x + 3, $y, $c);
        }
    }
    for ($i = 0; $i < 12; $i++) {
        imagefilledellipse($im, ($i * 97 * $seed) % $w, ($i * 61) % $h, intdiv($w, 7), intdiv($h, 7), ($i * 0x1F3D5B) & 0xFFFFFF);
    }

    return $im;
};
$jpeg = fn (string $name, GdImage $im, int $q = 92) => imagejpeg($im, "$dir/$name", $q);

$jpeg('small.jpg', $draw(300, 200, 3));
$jpeg('photo.jpg', $draw(1200, 900, 5));
$jpeg('large.jpg', $draw(2000, 1500, 7), 80);
$jpeg('other.jpg', $draw(640, 480, 11));
imagepng($draw(400, 300, 13), "$dir/art.png");
imagewebp($draw(500, 400, 17), "$dir/ready.webp", 60);
imagegif($draw(200, 200, 19), "$dir/pic.gif");

// شفافيّة
$im = imagecreatetruecolor(320, 240);
imagealphablending($im, false);
imagesavealpha($im, true);
imagefill($im, 0, 0, imagecolorallocatealpha($im, 0, 0, 0, 127));
imagealphablending($im, true);
imagefilledellipse($im, 160, 120, 200, 140, imagecolorallocatealpha($im, 200, 30, 60, 40));
imagepng($im, "$dir/alpha.png");

// JPEG بوسم اتّجاه EXIF ‏6 (صورةُ هاتفٍ مائلة)
$jpeg('turned.jpg', $draw(600, 400, 23));
$raw = file_get_contents("$dir/turned.jpg");
$tiff = 'II'.pack('v', 42).pack('V', 8).pack('v', 1).pack('vvVvv', 0x0112, 3, 1, 6, 0).pack('V', 0);
$exif = "Exif\0\0".$tiff;
file_put_contents("$dir/turned.jpg", "\xFF\xD8\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($raw, 2));

// بكسلاتٌ واحدة في ملفّين مختلفين
$twin = $draw(260, 180, 29);
imagepng($twin, "$dir/twin.png", 9);
imagepng($twin, "$dir/twin2.png", 1);

file_put_contents("$dir/broken.jpg", substr($raw, 0, 900));
file_put_contents("$dir/not-image.txt", str_repeat("ليست صورة\n", 20));
file_put_contents("$dir/done", 'ok');
