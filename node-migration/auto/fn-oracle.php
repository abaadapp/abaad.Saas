<?php
// ط0 — أوراكل الدالّة: يستدعي دالّة PHP (صنف::دالّة ثابتة، أو دالّة PHP عامّة كـround، أو مُنشئ ثمّ دالّة بـ"Class->method") لكلّ متّجه معاملات
// ويكتب JSONL: سطرٌ لكلّ متّجه {i, out} أو {i, throws:"Class: message"}.   php fn-oracle.php --fn 'App\Support\Baisa::of' --in vectors.jsonl --out out.jsonl [--act-as email]
// الأعداد العائمة تُمرَّر وتُعاد موسومةً {"$f":"%.17g"} كي لا يضيع الفرق بين 5 و5.0 ولا الدقّة؛ الصحيحة كما هي. المتّجهات والنتائج لا تمسّ القاعدة إلّا إن فعلت الدالّة ذلك (قراءة).
// تقلع نسخة Laravel المعزولة عبر t4/boot.php (التي ترفض أيّ قاعدة غير معزولة).
require dirname(__DIR__).'/t4/boot.php';
$o = getopt('', ['fn:', 'in:', 'out:', 'act-as::', 'locale::']);
$fn = $o['fn'] ?? null; if (! $fn || empty($o['in']) || empty($o['out'])) { fwrite(STDERR, "usage: --fn X --in f.jsonl --out o.jsonl\n"); exit(2); }
if (! empty($o['act-as'])) { auth()->setUser(App\Models\User::where('email', $o['act-as'])->firstOrFail()); }
if (! empty($o['locale'])) { app()->setLocale($o['locale']); }
$dec = function ($v) use (&$dec) {
    if (is_array($v)) { if (array_key_exists('$f', $v) && count($v) === 1) { $s = $v['$f']; return match ($s) { 'NaN' => NAN, 'Infinity' => INF, '-Infinity' => -INF, default => (float) $s }; } return array_map($dec, $v); }
    return $v;
};
$enc = function ($v) use (&$enc) {
    if (is_float($v)) { return is_nan($v) ? ['$f' => 'NaN'] : (is_infinite($v) ? ['$f' => $v > 0 ? 'Infinity' : '-Infinity'] : ['$f' => (fdiv(1, $v) === -INF && $v == 0) ? '-0' : sprintf('%.17g', $v)]); }
    if (is_array($v)) { return array_map($enc, $v); }
    if (is_object($v)) { return method_exists($v, 'toArray') ? $enc($v->toArray()) : ['$object' => get_class($v)]; }
    return $v;
};
if (str_contains($fn, '->')) { [$cls, $m] = explode('->', $fn, 2); $call = fn (...$a) => (new $cls)->$m(...$a); }
elseif (str_contains($fn, '::')) { $call = fn (...$a) => call_user_func_array($fn, $a); }
else { $call = fn (...$a) => $fn(...$a); }
$out = fopen($o['out'], 'w'); $in = fopen($o['in'], 'r'); $i = 0;
while (($line = fgets($in)) !== false) {
    $line = trim($line); if ($line === '') continue;
    $args = array_map($dec, json_decode($line, true, 512, JSON_THROW_ON_ERROR));
    try { fwrite($out, json_encode(['i' => $i, 'out' => $enc($call(...$args))], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION)."\n"); }
    catch (Throwable $e) { fwrite($out, json_encode(['i' => $i, 'throws' => get_class($e).': '.$e->getMessage()], JSON_UNESCAPED_UNICODE)."\n"); }
    $i++;
}
fclose($out);
