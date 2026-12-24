<?php

// C2 — برهانُ C2-2: خياراتُ الترشيح في Laravel نفسِه بلا ترتيبٍ معرَّف. الاستعلامُ نفسُه على البيانات نفسِها بخطّتين من PostgreSQL ← ترتيبان.
//   php c2/undefined_order.php     يخرج 1 إن لم يختلف شيء (فالقولُ إذن غيرُ مثبت)
require dirname(__DIR__).'/t4/boot.php';
use App\Models\User;
use App\Support\{ReportData, Reports};
use Illuminate\Support\Facades\DB;
auth()->setUser(User::where('email', 'admin_a@poc.test')->firstOrFail());
$plans = ['تجزئة' => ['enable_sort' => 'off', 'enable_hashagg' => 'on'], 'فرز' => ['enable_sort' => 'on', 'enable_hashagg' => 'off']]; $seen = [];
foreach ($plans as $name => $set) { foreach ($set as $k => $v) { DB::statement("set $k = $v"); } foreach (['orders', 'finance', 'expenses', 'purchases'] as $key) { $seen[$key][$name] = array_map(fn ($o) => is_array($o) && array_is_list($o) ? array_map(fn ($x) => is_array($x) ? $x['value'] : $x, $o) : $o, ReportData::$key(1, Reports::period($key, ['range' => 'all'])->params())['options']); } }
$differs = false; foreach ($seen as $key => $two) { foreach ($two['فرز'] as $list => $a) { $b = $two['تجزئة'][$list]; if ($a !== $b) { $differs = true; $sa = $a; $sb = $b; sort($sa); sort($sb); echo "$key.$list: ".json_encode($a, JSON_UNESCAPED_UNICODE).' ≠ '.json_encode($b, JSON_UNESCAPED_UNICODE).($sa === $sb ? ' (المجموعةُ واحدة)' : ' (المجموعةُ تختلف!)')."\n"; } } }
echo $differs ? "PASS  ترتيبُ الخيارات غيرُ معرَّف في Laravel\n" : "FAIL  لم يظهر اختلاف\n"; exit($differs ? 0 : 1);
