<?php
// C13 — صورُ الاختبار (c14/images.mjs): php c14/images.php <مجلّد app/public>
$d = $argv[1]; mt_srand(5);
$noise = function (int $w, int $h) { $i = imagecreatetruecolor($w, $h); for ($k = 0; $k < 400; $k++) { imagefilledellipse($i, mt_rand(0, $w), mt_rand(0, $h), mt_rand(20, max(21, intdiv($w, 3))), mt_rand(20, max(21, intdiv($h, 3))), imagecolorallocate($i, mt_rand(0, 255), mt_rand(0, 255), mt_rand(0, 255))); } return $i; };
$n = fn (string $k) => str_pad($k, 20, 'x');
foreach (['products', 'website/1', 'website/2', 'logos'] as $f) { @mkdir("$d/$f", 0777, true); }
imagejpeg($noise(2400, 1800), "$d/products/{$n('big')}.jpg", 95); imagepng($noise(900, 700), "$d/products/{$n('png')}.png", 1); imagejpeg($noise(500, 400), "$d/products/{$n('small')}.jpg", 60); imagewebp($noise(1500, 900), "$d/products/{$n('webp')}.webp", 95);
imagegif($noise(700, 700), "$d/products/{$n('gif')}.gif"); file_put_contents("$d/products/{$n('broken')}.jpg", 'not an image'); file_put_contents("$d/products/{$n('cut')}.jpg", substr(file_get_contents("$d/products/{$n('big')}.jpg"), 0, 900)); imagejpeg($noise(1200, 1200), "$d/products/{$n('lowq')}.jpg", 4);
imagejpeg($noise(3000, 1000), "$d/website/1/{$n('banner')}.jpg", 92); imagepng($noise(1700, 1700), "$d/website/2/{$n('hero')}.png", 2); imagejpeg($noise(1000, 800), "$d/logos/{$n('logo')}.jpg", 90); imagejpeg($noise(2000, 1500), "$d/products/{$n('second')}.jpg", 93); imagejpeg($noise(1900, 1500), "$d/products/{$n('third')}.jpg", 93);
