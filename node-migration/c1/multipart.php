<?php
// C1 — أوراكل multipart: خادمُ PHP المدمج يردّ بما فسّره هو من الجسم
header('Content-Type: application/json');
$files = [];
$walk = function ($n, $t, $e, $s, $p, $path) use (&$walk, &$files) {
    if (is_array($n)) { foreach ($n as $k => $_) { $walk($n[$k], $t[$k], $e[$k], $s[$k], $p[$k], [...$path, bin2hex($k)]); } return; }
    $files[] = [$path, bin2hex($n), bin2hex($t), $e, $e ? 0 : $s, $e ? '' : md5_file($p)];
};
foreach ($_FILES as $k => $f) { $walk($f['name'], $f['type'], $f['error'], $f['size'], $f['tmp_name'], [bin2hex($k)]); }
$hex2 = function ($v) use (&$hex2) { return is_array($v) ? array_map(fn ($k) => [bin2hex($k), $hex2($v[$k])], array_keys($v)) : bin2hex($v); };
echo json_encode(['post' => $hex2($_POST), 'files' => $files]);
