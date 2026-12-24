<?php

// C2 — مساعدُ c2/t3d_race.mjs وc2/race_money.mjs:   batch <json> ← يبيع قائمةَ بيعاتٍ ({kind}) ويطبع أرقامها    sell ← يبيع بندين من الصندوق ويطبع رقمَ الفاتورة وبندَيها    hold <رقم> <بند> ← يمسك order_items، ينتظر، ثمّ يصحّح البند من خدمة Laravel ويُثبّت
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, Order, OrderItem, Product, User};
use App\Support\OrderCorrection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

config(['session.driver' => 'array', 'app.debug' => false]); Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']);
$u = User::where('email', 'admin_a@poc.test')->firstOrFail(); auth()->setUser($u);
if ($argv[1] === 'batch') {
    // بيعاتٌ متطابقةٌ في كلّ نوع: أربعةُ أصنافٍ بضرائبَ وخصوماتٍ مختلفة وإضافتان؛ ثمّ بكوبون، ثمّ بنقاط
    $http = app(Illuminate\Contracts\Http\Kernel::class); $out = []; config(['cache.default' => 'array']);
    $p = Product::where('business_id', 1)->whereIn('sku', ['C2-ROSE', 'C2-DISC', 'C2-TEN', 'C2-CANDLE'])->get()->keyBy('sku'); $branch = Branch::where('business_id', 1)->orderBy('id')->value('id');
    foreach ($p as $x) { $x->increment('quantity', 5000); App\Models\BranchStock::adjust(1, $branch, $x->id, 5000); } // رفٌّ يكفي السباقات كلَّها
    $buyer = App\Models\Customer::where('business_id', 1)->where('name', 'عميل السباق')->first() ?? App\Models\Customer::create(['business_id' => 1, 'name' => 'عميل السباق', 'phone' => '92777001', 'language' => 'ar']); $buyer->forceFill(['points' => 1000000])->save();
    foreach (json_decode($argv[2], true) as $kind) {
        app()->forgetScopedInstances(); $s = app('session')->driver(); $s->flush(); $s->start(); $s->put('current_branch', $branch); auth()->setUser($u->fresh());
        $row = fn (string $sku, int $q, array $x = []) => ['id' => $p[$sku]->id, 'name' => $p[$sku]->name, 'qty' => $q] + $x;
        $adds = App\Models\Addon::where('business_id', 1)->whereIn('name', ['تغليف فاخر', 'بطاقة إهداء'])->orderBy('id')->pluck('id')->map(fn ($id) => ['addon_id' => $id, 'qty' => 5])->all();
        $body = ['items' => [$row('C2-ROSE', 7, ['addons' => $adds]), $row('C2-DISC', 7), $row('C2-TEN', 7), $row('C2-CANDLE', 7)], 'payment_method' => 'نقدي', 'client_uuid' => 'c2-race-'.bin2hex(random_bytes(6))]
            + match ($kind) { 'coupon' => ['coupon_code' => 'C2AAA'], 'points' => ['customer_id' => $buyer->id, 'redeem_points' => 700], 'allpoints' => ['customer_id' => $buyer->id, 'redeem_points' => 900000], default => [] };
        for ($try = 0; $try < 2; $try++) { $r = Request::create('/pos/checkout', 'POST', $body, [], [], ['HTTP_ACCEPT' => 'application/json']); $r->setLaravelSession($s); $res = $http->handle($r); if ($res->getStatusCode() === 422 && preg_match('/والصحيح ([\d,.]+)|correct[^\d]*([\d,.]+)/u', (string) (json_decode($res->getContent(), true)['message'] ?? ''), $m)) { $body['expected_total'] = (float) str_replace(',', '', rtrim(($m[1] ?? '') ?: $m[2], '.')); } else { break; } }
        if ($res->getStatusCode() >= 400) { fwrite(STDERR, "$kind ".$res->getStatusCode().' '.mb_substr(json_encode(json_decode($res->getContent()), JSON_UNESCAPED_UNICODE), 0, 400)); exit(1); }
        $o = Order::where('business_id', 1)->latest('id')->first(); $out[] = ['kind' => $kind, 'id' => $o->id, 'number' => $o->number, 'items' => $o->items()->orderBy('id')->pluck('id'), 'addon' => DB::table('order_item_addons')->where('order_item_id', $o->items()->orderBy('id')->value('id'))->orderBy('id')->value('id')];
    }
    echo json_encode($out); exit(0);
}
if ($argv[1] === 'sell') {
    $branch = Branch::where('business_id', 1)->orderBy('id')->value('id'); $s = app('session')->driver(); $s->start(); $s->put('current_branch', $branch);
    $items = Product::where('business_id', 1)->whereIn('sku', ['C2-STEM', 'C2-ROSE'])->orderBy('id')->get()->map(fn ($p) => ['id' => $p->id, 'name' => $p->name, 'qty' => 6])->all();
    $r = Request::create('/pos/checkout', 'POST', ['items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => 'c2-race-'.bin2hex(random_bytes(6))], [], [], ['HTTP_ACCEPT' => 'application/json']); $r->setLaravelSession($s);
    $res = app(Illuminate\Contracts\Http\Kernel::class)->handle($r); if ($res->getStatusCode() >= 400) { fwrite(STDERR, $res->getStatusCode().' '.mb_substr($res->getContent(), 0, 400)); exit(1); }
    $o = Order::where('business_id', 1)->latest('id')->first(); echo json_encode(['number' => $o->number, 'items' => $o->items()->orderBy('id')->pluck('id')]); exit(0);
}
if ($argv[1] === 'holdorder') { // يمسك صفَّ الفاتورة وحده: الطلبُ الآخر حمّلها ثمّ وقف على قفلها؛ ثمّ يُصحَّح بندٌ ويُثبَّت
    DB::beginTransaction(); $o = Order::where('business_id', 1)->where('number', $argv[2])->lockForUpdate()->firstOrFail(); echo "held\n"; fflush(STDOUT);
    for ($i = 0; $i < 200 && ! DB::selectOne('select 1 as x from pg_locks where not granted'); $i++) { usleep(50000); }
    OrderCorrection::setQuantity($o, OrderItem::findOrFail((int) $argv[3]), (int) $argv[4], 'تصحيحٌ في سباق', 'refunded', 'نقدي'); DB::commit(); echo $i < 200 ? "ok\n" : "nobody waited\n"; exit(0);
}
DB::beginTransaction(); DB::statement('LOCK TABLE order_items IN ACCESS EXCLUSIVE MODE'); echo "held\n"; fflush(STDOUT);
// حتّى يقف الطلبُ الآخر على الجدول: قرأ الفاتورةَ ولم يقرأ البنود
for ($i = 0; $i < 200 && ! DB::selectOne("select 1 as x from pg_locks where relation = 'order_items'::regclass and not granted"); $i++) { usleep(50000); }
$waited = $i < 200; $o = Order::where('business_id', 1)->where('number', $argv[2])->firstOrFail(); OrderCorrection::setQuantity($o, OrderItem::findOrFail((int) $argv[3]), 5, 'التصحيحُ الأوّل'); DB::commit(); echo $waited ? "ok\n" : "nobody waited\n";
