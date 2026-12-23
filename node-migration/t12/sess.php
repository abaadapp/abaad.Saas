<?php
// T12 — يعدّل حِمل جلسات الدعم في جدول sessions للاختبار: php t12/sess.php strip-fp <adminId> | count <adminId>
if (getenv('ABAAD_POC_DB') !== 'abaad_t12') { fwrite(STDERR, "REFUSED: هذا السكربت يعمل على فتحة t12 فقط (ABAAD_POC_DB=abaad_t12)\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
use Illuminate\Support\Facades\DB;
[$cmd, $admin] = [$argv[1] ?? '', (int) ($argv[2] ?? 0)];
$n = 0;
foreach (DB::table('sessions')->get() as $row) {
    $raw = base64_decode($row->payload);
    $json = str_starts_with($raw, '{');
    $data = $json ? json_decode($raw, true) : @unserialize($raw, ['allowed_classes' => false]);
    if (! is_array($data) || (int) ($data['impersonator_id'] ?? 0) !== $admin) continue;
    $n++;
    if ($cmd === 'strip-fp') { unset($data['impersonator_fp']); DB::table('sessions')->where('id', $row->id)->update(['payload' => base64_encode($json ? json_encode($data, JSON_UNESCAPED_UNICODE) : serialize($data))]); }
}
echo $n."\n";
