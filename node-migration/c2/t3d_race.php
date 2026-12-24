<?php

// C2 — مساعدُ c2/t3d_race.mjs:   sell ← يبيع بندين من الصندوق ويطبع رقمَ الفاتورة وبندَيها    hold <رقم> <بند> ← يمسك order_items، ينتظر، ثمّ يصحّح البند من خدمة Laravel ويُثبّت
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, Order, OrderItem, Product, User};
use App\Support\OrderCorrection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

config(['session.driver' => 'array', 'app.debug' => false]); Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']);
$u = User::where('email', 'admin_a@poc.test')->firstOrFail(); auth()->setUser($u);
if ($argv[1] === 'sell') {
    $branch = Branch::where('business_id', 1)->orderBy('id')->value('id'); $s = app('session')->driver(); $s->start(); $s->put('current_branch', $branch);
    $items = Product::where('business_id', 1)->whereIn('sku', ['C2-STEM', 'C2-ROSE'])->orderBy('id')->get()->map(fn ($p) => ['id' => $p->id, 'name' => $p->name, 'qty' => 6])->all();
    $r = Request::create('/pos/checkout', 'POST', ['items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => 'c2-race-'.bin2hex(random_bytes(6))], [], [], ['HTTP_ACCEPT' => 'application/json']); $r->setLaravelSession($s);
    $res = app(Illuminate\Contracts\Http\Kernel::class)->handle($r); if ($res->getStatusCode() >= 400) { fwrite(STDERR, $res->getStatusCode().' '.mb_substr($res->getContent(), 0, 400)); exit(1); }
    $o = Order::where('business_id', 1)->latest('id')->first(); echo json_encode(['number' => $o->number, 'items' => $o->items()->orderBy('id')->pluck('id')]); exit(0);
}
DB::beginTransaction(); DB::statement('LOCK TABLE order_items IN ACCESS EXCLUSIVE MODE'); echo "held\n"; fflush(STDOUT);
// حتّى يقف الطلبُ الآخر على الجدول: قرأ الفاتورةَ ولم يقرأ البنود
for ($i = 0; $i < 200 && ! DB::selectOne("select 1 as x from pg_locks where relation = 'order_items'::regclass and not granted"); $i++) { usleep(50000); }
$waited = $i < 200; $o = Order::where('business_id', 1)->where('number', $argv[2])->firstOrFail(); OrderCorrection::setQuantity($o, OrderItem::findOrFail((int) $argv[3]), 5, 'التصحيحُ الأوّل'); DB::commit(); echo $waited ? "ok\n" : "nobody waited\n";
