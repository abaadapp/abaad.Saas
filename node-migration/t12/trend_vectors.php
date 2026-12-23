<?php
// T12 — متّجهات Demo::trend من Laravel نفسه (دالّة خاصّة: بالانعكاس): php t12/trend_vectors.php > t12/data/trend-vectors.json
// تغطّي: أساس صفر/سالب، تساوٍ، ارتفاع/انخفاض، أنصاف (التقريب)، أرقام كبيرة وصغيرة.
if (getenv('ABAAD_POC_DB') !== 'abaad_t12') { fwrite(STDERR, "REFUSED: ABAAD_POC_DB=abaad_t12\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';

$m = new ReflectionMethod(App\Support\Demo::class, 'trend');
$m->setAccessible(true);
$vals = [-500, -200, -0.5, 0, 0.001, 0.5, 1, 2, 3, 7, 10, 12.5, 33.333, 100, 100.125, 162.433, 400, 1000, 1e6];
$rows = [];
foreach ($vals as $c) { foreach ($vals as $p) { $rows[] = ['curr' => (float) $c, 'prev' => (float) $p, 'want' => $m->invoke(null, (float) $c, (float) $p)]; } }
// أنصاف النسبة بالضبط: (c-p)/p*100 = k.5
foreach ([[3, 2], [5, 4], [9, 8], [201, 200], [1.5, 1], [2.005, 2], [1.025, 1], [0.0065, 0.004]] as [$c, $p]) { $rows[] = ['curr' => (float) $c, 'prev' => (float) $p, 'want' => $m->invoke(null, (float) $c, (float) $p)]; }
file_put_contents(__DIR__.'/data/trend-vectors.json', json_encode(['rows' => $rows], JSON_UNESCAPED_UNICODE)."\n");
echo count($rows)." vectors\n";
