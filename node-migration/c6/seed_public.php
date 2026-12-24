<?php

/**
 * C6 — مستنداتُ المنصّة التي تُفتح برمزها، فوق بذور القسم: اتفاقياتُ القوالب، وعرضُ سعرٍ صادر، واتفاقيةٌ موحَّدة بالعربيّة والإنجليزيّة، وفاتورةُ منصّةٍ مشتركة، وطلبٌ وصل بأصنافه.
 * بخدمات Laravel ومساعدات اختباراته نفسها (كما في c15/seed.php). لا يخرج شيء. يطبع الرموز.
 */
require dirname(__DIR__).'/t4/boot.php';
spl_autoload_register(function ($c) { if (str_starts_with($c, 'Tests\\')) { require dirname(__DIR__).'/laravel-ref/tests/'.str_replace('\\', '/', substr($c, 6)).'.php'; } });
use App\Models\{Invoice, Order, OrderItem, PlatformDocument, PlatformDocumentTemplate, Product, User};
use App\Support\Addons\{AddonOrders, IntegrationAddons};
use App\Support\Agreements\UnifiedAgreement;
use App\Support\{DocumentForms, PlatformDocuments};
use App\Support\Signup\SignupRequests;
use Illuminate\Support\Facades\{Auth, DB, Http};
error_reporting(E_ALL & ~E_DEPRECATED);
Http::preventStrayRequests(); config(['cache.default' => 'array', 'session.driver' => 'array', 'queue.default' => 'null', 'mail.default' => 'array']);
$kit = new class { use Tests\Support\SignsUnifiedAgreements, Tests\Support\SignupRequestFixtures, Tests\Support\AbaadSubscriptionContract;
    public function __call($m, $a) { return $this->$m(...$a); }
    public function go(string $f, ...$a) { return $this->$f(...$a); }
    public function actingAs($u) { Auth::setUser($u); return $this; }
    public function post($uri, $body) { return $this->send($uri, $body); }
    public function postJson($uri, $body) { return $this->send($uri, $body); }
    private function send($uri, $body) { Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']); Auth::forgetGuards(); $r = Illuminate\Http\Request::create($uri, 'POST', $body, [], [], ['HTTP_ACCEPT' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1', 'HTTP_USER_AGENT' => 'C6']); $s = app('session')->driver(); $s->flush(); $s->start(); $res = app(Illuminate\Contracts\Http\Kernel::class)->handle($r); if ($res->getStatusCode() !== 200) { throw new RuntimeException($uri.' '.$res->getStatusCode().' '.mb_substr((string) $res->getContent(), 0, 600)); } return $res; } };
$super = User::where('email', 'super@poc.test')->firstOrFail(); Auth::setUser($super); $out = ['forms' => []];
$kit->go('completeProvider'); $kit->go('subscriptionContract'); DocumentForms::seedTemplates();
foreach (DocumentForms::SEEDED as $k => $slug) {
    $t = PlatformDocumentTemplate::where('name', DocumentForms::seed($slug)['name'])->firstOrFail();
    $d = PlatformDocuments::issue($super, ['template_id' => $t->id, 'template_hash' => $t->contentHash(), 'business_id' => 1, 'amount' => $t->default_amount, 'cycle' => 'yearly', 'plan_id' => App\Models\Plan::orderBy('id')->value('id'), 'client' => ['name' => 'سالم & أولاده', 'phone' => '+96891234567', 'email' => 'x@c6.test', 'address' => '<b>صحار</b>']] + ($slug === 'whatsapp-integration' ? ['team' => ['itype' => 'WhatsApp Cloud API <x>', 'eta' => '2026-11-01', 'repName' => 'مدير']] : []));
    $out['forms'][$slug] = ['id' => $d->id, 'token' => $d->token, 'form' => $d->form];
}
$kit->go('seedPlans'); IntegrationAddons::seed(); $kit->go('launch'); $kit->go('seedTerms'); $kit->go('approveTerms'); Auth::setUser($plat = User::where('email', 'platform@addons.om')->firstOrFail());
$services = ['agreement' => ['custom' => true, 'reason' => 'اتفاقٌ <خاصّ>'], 'addons' => [['addon_id' => $kit->go('addon', 'website')->id]]];
$token = fn (string $c, int $n = 48) => str_repeat($c, $n);
$quoted = $kit->go('issued', ['business' => ['name' => 'متجر عرضٍ <فقط>'], 'owner' => ['phone' => '9222 1111', 'email' => 'a@c6.test', 'login_username' => 'c6a']]);
DB::table('signup_request_documents')->where('signup_request_id', $quoted->id)->update(['token_hash' => hash('sha256', $token('Q'))]);
$english = $kit->go('issued', ['subscription' => ['cycle' => 'yearly'], 'business' => ['name' => 'Quote Shop & Co'], 'owner' => ['phone' => '9222 1112', 'email' => 'b@c6.test', 'login_username' => 'c6b']] + $services);
DB::table('signup_request_documents')->where('signup_request_id', $english->id)->update(['token_hash' => hash('sha256', $token('E'))]);
foreach (['ar' => ['9222 1113', 'c6c'], 'en' => ['9222 1114', 'c6d'], 'shop' => ['9222 1115', 'c6e']] as $lang => [$phone, $login]) {
    $r = $kit->go('ready', ['owner' => ['phone' => $phone, 'email' => $login.'@c6.test', 'login_username' => $login]] + $services);
    $ag = UnifiedAgreement::issue($kit->go('currentDoc', $r), $plat);
    if ($lang === 'en') { DB::table('platform_documents')->where('id', $ag->id)->update(['language' => 'en']); }
    $out[$lang] = ['id' => $ag->id, 'token' => $ag->plainToken];
    if ($lang === 'shop') {
        $kit->go('clientSigns', $ag->plainToken);
        $made = SignupRequests::create($r->fresh(), $login, 'Pa55word!x', $plat);
        AddonOrders::orderManyFor($made['business']->fresh(), [['addon' => $kit->go('addon', 'pos'), 'cycle' => 'monthly']], $plat);
    }
}
$out['invoices'] = [];
foreach (Invoice::orderBy('id')->pluck('id') as $n => $invoice) { $plain = $token(chr(97 + $n)); DB::table('invoices')->where('id', $invoice)->update(['share_token_hash' => hash('sha256', $plain), 'share_token_enc' => Illuminate\Support\Facades\Crypt::encryptString($plain), 'share_expires_at' => now()->addDays(5)]); $out['invoices'][] = ['id' => $invoice, 'token' => $plain]; }

// ── بابُ الرأي: طلبٌ وصل بصنفين، وطلبٌ بلا أصنافٍ معروفة، وطلبٌ لم يصل
$product = Product::where('business_id', 1)->orderBy('id')->first();
foreach (['done' => ['تم التسليم', true], 'bare' => ['مكتمل', false], 'open' => ['قيد التجهيز', true]] as $key => [$status, $lines]) {
    $o = (new Order)->forceFill(['business_id' => 1, 'number' => 'C6-R-'.$key, 'customer_name' => 'سالم <x>', 'status' => $status, 'total' => 10, 'subtotal' => 10, 'ordered_at' => now(), 'review_token' => $token(strtoupper($key[0]), 22)]); $o->saveQuietly();
    foreach ($lines ? ['وردٌ أحمر', 'وردٌ أبيض'] : [] as $name) { (new OrderItem)->forceFill(['order_id' => $o->id, 'product_id' => $product->id, 'name' => $name, 'quantity' => 1, 'price' => 5, 'total' => 5])->saveQuietly(); }
    $out['orders'][$key] = ['id' => $o->id, 'token' => $o->review_token, 'items' => $o->items()->orderBy('id')->pluck('id')->all()];
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
