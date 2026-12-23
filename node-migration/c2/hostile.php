<?php

// C2 — قاعدةٌ «عدائيّة» للطفرات وحدها، تُصنع من القاعدة المبذورة في مكانها (ويُعاد البذر بعدها): ليست بياناتِ متجرٍ ولا دفاترَ متوازنة، ولا يُستدلّ بها على رقم.
//   ١) مبالغُ عشوائيّةٌ بثلاث خانات في كلّ عمودٍ ماليّ: يظهر ضجيجُ الفاصلة العائمة حيث يُجمع في الشيفرة، فتُقتل طفراتُ r3.
//   ٢) عُشرُ صفوف كلّ جدولٍ ينتقل إلى متجرٍ آخر (1 ↔ 2) وتبقى مراجعُه حيث كانت: فتُقتل طفراتُ الحراسة المزدوجة (القيدُ من متجرٍ وحسابُه من آخر).
//   php c2/hostile.php [1|2]    يرفض غير القاعدة المبذورة
require dirname(__DIR__).'/t4/boot.php';
use Illuminate\Support\Facades\DB;
if (! DB::table('products')->where('sku', 'C2-ROSE')->exists()) { fwrite(STDERR, "c2 hostile: القاعدة غير مبذورة ببذور C2\n"); exit(3); }
DB::statement('set session_replication_role = replica'); $round = (int) ($argv[1] ?? 1); DB::statement('select setseed('.(0.2612 + $round / 100).')'); // 2: يُنقل نصفُ الجداول الصغيرة

$cols = collect(DB::select("select c.table_name t, c.column_name c, c.numeric_scale s from information_schema.columns c join information_schema.tables x on x.table_name = c.table_name and x.table_type = 'BASE TABLE' and x.table_schema = c.table_schema where c.table_schema = 'public' and c.data_type = 'numeric' and c.numeric_scale = 3"))
    ->filter(fn ($x) => ! preg_match('/rate|percent|quantity|qty|target|threshold/', $x->c) && ! preg_match('/^(plans|currencies|businesses|settings|coupons|invoices|subscriptions)/', $x->t));
// ما كان صفرًا أو سالبًا يبقى على إشارته: الشروطُ (cost > 0، total > paid) تبقى تعمل
foreach ($cols as $x) { DB::update("update \"{$x->t}\" set \"{$x->c}\" = round((0.001 + random() * 9.998)::numeric, 3) where \"{$x->c}\" > 0 and random() < 0.9"); }
$moved = 0; $kept = 0;
$tables = collect(DB::select("select table_name t from information_schema.columns where table_schema = 'public' and column_name = 'business_id'"))->pluck('t')->reject(fn ($t) => preg_match('/^(users|settings|currencies|sessions|subscription|business_|activity_logs|plans|payment_gateways)/', $t))->sort();
foreach ($tables as $t) {
    if (! collect(DB::select("select 1 from information_schema.columns where table_name = ? and column_name = 'id'", [$t]))->count()) { continue; }
    $share = $round > 1 && DB::table($t)->count() < 300 ? 0.5 : 0.1;
    foreach (DB::select("select id, business_id b from \"$t\" where business_id in (1, 2, 6) and random() < $share order by id") as $r) {
        try { DB::transaction(fn () => DB::update("update \"$t\" set business_id = ? where id = ?", [$r->b === 1 ? 2 : 1, $r->id])); $moved++; } catch (Throwable) { $kept++; } // قيدُ تفرّدٍ أو فحص: يبقى الصفُّ مكانه
    }
}
echo json_encode(['columns' => $cols->count(), 'tables' => $tables->count(), 'moved' => $moved, 'kept' => $kept])."\n";
