<?php
// C16 — ينادي دالّةَ خدمةٍ بوسائطها ويطبع ما أعادته (خطوةُ call في c16/runner.mjs).   php c16/call.php '{"fn":"WhatsAppAutomation::handle","args":[{"model":"Order","id":1},"order_ready"]}'
if (! getenv('C16_WORLD')) { fwrite(STDERR, "يُنادى من c16/runner.mjs وحده\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
$in = json_decode($argv[1], true); [$c, $m] = explode('::', $in['fn']);
// {model,id[,columns]} صفٌّ (وبأعمدةٍ بعينها: صفٌّ لم يُقرأ كلُّه)؛ {changed: [طلب، من، إلى]} حدثُ OrderStatusChanged؛ و{invalid} و{runtime} استثناءان؛ و«new: true» دالّةُ كائنٍ لا صنف
if ($now = getenv('C3_NOW')) { Carbon\Carbon::setTestNow($t = Carbon\Carbon::parse($now, config('app.timezone'))); Carbon\CarbonImmutable::setTestNow($t); }
$arg = fn ($a) => ! is_array($a) ? $a : (array_key_exists('php', $a) ? $a['php'] : (isset($a['invalid']) ? Illuminate\Validation\ValidationException::withMessages($a['invalid']) : (isset($a['runtime']) ? new RuntimeException($a['runtime']) : (isset($a['model']) ? ("App\\Models\\{$a['model']}")::findOrFail($a['id'], $a['columns'] ?? ['*']) : (isset($a['changed']) ? new App\Events\OrderStatusChanged(App\Models\Order::findOrFail($a['changed'][0]), $a['changed'][1], $a['changed'][2]) : $a)))));
$c = str_contains($c, "\\") ? $c : "App\\Support\\$c"; $args = array_map($arg, $in['args']);
$r = ($in['new'] ?? false) ? (new $c)->$m(...$args) : $c::$m(...$args);
echo "\n".json_encode(is_string($r) ? ['text' => $r] : (is_array($r) || is_int($r) || is_bool($r) ? ['value' => $r] : ['id' => $r?->id, 'status' => $r?->status, 'code' => $r?->error_code]), JSON_UNESCAPED_UNICODE)."\n";
