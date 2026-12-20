<?php

// T5A — متّجهات ProductImages::iniKb (خاصّة، تُنادى بالانعكاس) وlimitsFrom من شيفرة Laravel نفسها
require dirname(__DIR__).'/t4/boot.php';

use App\Support\ProductImages;

$ini = ['', ' ', '-1', '0', '1', '1023', '1024', '2048', '512K', '4096K', '2M', '8M', '2m', '8m', '1G', '1g', '10G', '0.5M', '1.5M', '2MB', '2 M', ' 2M ', 'abc', 'M', '-5M', '100K', '20M', '128M', '999999999999', '1k', '3k', '4M', '0M', '00', '-1M', '1e3', '+2M'];
$m = new ReflectionMethod(ProductImages::class, 'iniKb');
$m->setAccessible(true);
$out = ['ini' => [], 'limits' => []];
// iniKb تقرأ ini_get($key): مفتاح `user_agent` قابلٌ للضبط وقت التشغيل ويحفظ النصّ كما هو، فيمرّ كلّ نصٍّ بالدالّة نفسها
foreach ($ini as $raw) {
    ini_set('user_agent', $raw);
    $out['ini'][] = [(string) ini_get('user_agent'), $m->invoke(null, 'user_agent')];
}
foreach ([0, 1, 100, 512, 513, 1000, 1024, 2048, 3072, 4095, 4096, 4097, 5000, 8192, 20480, 1048576] as $up) {
    foreach ([0, 1, 100, 512, 513, 600, 1000, 2048, 4096, 5000, 8192, 9000, 20480, 1048576] as $post) {
        $r = ProductImages::limitsFrom($up, $post);
        $out['limits'][] = [$up, $post, $r['perFile'], $r['batch']];
    }
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
