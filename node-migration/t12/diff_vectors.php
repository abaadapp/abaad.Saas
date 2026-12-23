<?php
// T12 — متّجهات diffForHumans من Carbon نفسه (لغتان): php t12/diff_vectors.php > t12/data/diff-vectors.json
// «الآن» مثبَّتة؛ الأعمار حدّيّة (ثوانٍ ودقائق وساعات وأيّام وأسابيع وأشهر وسنوات ونهايات الأشهر) وعشوائيّة بذرتها ثابتة.
if (getenv('ABAAD_POC_DB') !== 'abaad_t12') { fwrite(STDERR, "REFUSED: هذا السكربت يعمل على فتحة t12 فقط (ABAAD_POC_DB=abaad_t12)\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
use Illuminate\Support\Carbon;

$tz = config('app.timezone');
$nowStr = '2026-12-22 10:00:00';
$now = Carbon::parse($nowStr, $tz);
Carbon::setTestNow($now);
$pasts = [];
foreach ([0, 1, 29, 30, 31, 44, 45, 46, 59, 60, 61, 89, 90, 119, 120, 121, 3599, 3600, 3601, 5399, 5400, 7199, 7200, 7201, 86399, 86400, 86401, 172799, 172800, 518399, 518400, 604799, 604800, 604801, 1209599, 1209600, 2591999, 2592000, 2678400, 2678401, 5183999, 5184000, 31535999, 31536000, 31536001, 63071999, 63072000, 94608000] as $s) {
    $pasts[] = $now->copy()->subSeconds($s)->format('Y-m-d H:i:s');
}
// أطراف الأشهر: نهاية يناير/فبراير/30-31 والسنة الكبيسة
foreach (['2026-11-30 10:00:00', '2026-11-22 10:00:00', '2026-11-21 10:00:00', '2026-10-31 10:00:00', '2026-10-22 10:00:00', '2026-02-28 23:59:59', '2026-01-31 10:00:00', '2025-12-22 10:00:00', '2025-12-23 10:00:00', '2024-02-29 12:00:00', '2026-12-01 00:00:00', '2026-12-15 10:00:01', '2026-12-08 09:59:59', '2020-12-22 10:00:00', '2026-03-31 10:00:00', '2026-05-31 23:00:00'] as $d) {
    $pasts[] = $d;
}
foreach ([1, 60, 3600, 86400] as $unit) { foreach (range(1, 12) as $n) { if ($n * $unit < 86400 * 7 && ($unit < 86400 || $n < 7)) $pasts[] = $now->copy()->subSeconds($n * $unit)->format('Y-m-d H:i:s'); } }
foreach (range(1, 4) as $w) { $pasts[] = $now->copy()->subDays(7 * $w)->format('Y-m-d H:i:s'); }
foreach (range(1, 14) as $mo) { $pasts[] = $now->copy()->subMonthsNoOverflow($mo)->format('Y-m-d H:i:s'); }
foreach (range(1, 12) as $y) { $pasts[] = $now->copy()->subYears($y)->format('Y-m-d H:i:s'); }
mt_srand(20261222);
for ($i = 0; $i < 600; $i++) {
    $pasts[] = $now->copy()->subSeconds(mt_rand(0, 4 * 366 * 86400))->format('Y-m-d H:i:s');
}
for ($i = 0; $i < 200; $i++) {
    $pasts[] = $now->copy()->subSeconds(mt_rand(0, 3 * 86400))->format('Y-m-d H:i:s');
}
$out = ['now' => $nowStr, 'tz' => $tz, 'rows' => []];
foreach ($pasts as $p) {
    $row = ['at' => $p];
    foreach (['ar', 'en'] as $loc) {
        app()->setLocale($loc);
        Carbon::setLocale($loc);
        $row[$loc] = Carbon::parse($p, $tz)->diffForHumans();
    }
    $out['rows'][] = $row;
}
// وقت مستقبليّ (لا يقع في الجرس لكنّه يُقاس)
foreach (['2026-12-22 10:00:30', '2026-12-22 10:05:00', '2026-12-22 12:00:00', '2026-12-22 13:00:00', '2026-12-25 10:00:00', '2026-12-29 10:00:00', '2027-02-22 10:00:00', '2028-12-22 10:00:00'] as $p) {
    $row = ['at' => $p];
    foreach (['ar', 'en'] as $loc) { app()->setLocale($loc); Carbon::setLocale($loc); $row[$loc] = Carbon::parse($p, $tz)->diffForHumans(); }
    $out['rows'][] = $row;
}
// «الآن» أخرى: ترحيل الأيّام يأخذ طول شهر التاريخ الأقدم (28/29/30/31) فيظهر فرقه في الأسابيع
foreach (['2027-03-05 10:00:00', '2027-05-02 08:30:00', '2026-08-03 23:00:00', '2028-03-01 00:10:00'] as $n2) {
    Carbon::setTestNow(Carbon::parse($n2, $tz));
    $b = Carbon::parse($n2, $tz);
    $ps = [];
    foreach (range(1, 45) as $dd) { $ps[] = $b->copy()->subDays($dd)->format('Y-m-d H:i:s'); $ps[] = $b->copy()->subDays($dd)->subHours(13)->format('Y-m-d H:i:s'); }
    foreach ($ps as $p) {
        $row = ['at' => $p, 'now' => $n2];
        foreach (['ar', 'en'] as $loc) { app()->setLocale($loc); Carbon::setLocale($loc); $row[$loc] = Carbon::parse($p, $tz)->diffForHumans(); }
        $out['rows'][] = $row;
    }
}
file_put_contents(__DIR__.'/data/diff-vectors.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)."\n");
echo count($out['rows'])." vectors; tz={$tz}\n";
