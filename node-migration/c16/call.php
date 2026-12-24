<?php
// C16 — ينادي دالّةَ خدمةٍ بوسائطها ويطبع ما أعادته (خطوةُ call في c16/runner.mjs).   php c16/call.php '{"fn":"WhatsAppAutomation::handle","args":[{"model":"Order","id":1},"order_ready"]}'
if (! getenv('C16_WORLD')) { fwrite(STDERR, "يُنادى من c16/runner.mjs وحده\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
$in = json_decode($argv[1], true); [$c, $m] = explode('::', $in['fn']);
$r = (str_contains($c, "\\") ? $c : "App\\Support\\$c")::$m(...array_map(fn ($a) => is_array($a) && isset($a['model']) ? ("App\\Models\\{$a['model']}")::findOrFail($a['id']) : $a, $in['args']));
echo "\n".json_encode(is_string($r) ? ['text' => $r] : ['id' => $r?->id, 'status' => $r?->status, 'code' => $r?->error_code], JSON_UNESCAPED_UNICODE)."\n";
