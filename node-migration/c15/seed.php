<?php

/**
 * C15 — ما لا تبلغه بذور C2 من الأوراق (تُشغَّل فوقها): عروضُ أسعار، مذكّراتُ تسليم، تجهيزُ فواتير، هدايا وبطاقات، بنودٌ مخصَّصة وإضافات،
 * نصوصٌ عدائيّة وصفحاتٌ كثيرة، شعارٌ وغلاف، ومستنداتُ المنصّة (طلبُ تسجيلٍ ← اتفاقيةٌ موقّعة ← فاتورةٌ مدفوعة ← ملحق).
 * اصطناعيّةٌ كلُّها، وبخدمات Laravel نفسها. لا يخرج شيء: المحرّكاتُ الخارجيّة مطفأة وHttp محجوب.
 */
require dirname(__DIR__).'/t4/boot.php';
spl_autoload_register(function ($c) { if (str_starts_with($c, 'Tests\\')) { require dirname(__DIR__).'/laravel-ref/tests/'.str_replace('\\', '/', substr($c, 6)).'.php'; } });
use App\Models\{Addon, BankAccount, Branch, Business, Customer, CustomerInvoice, CustomerInvoicePreparation, Invoice, Order, OrderItem, OrderItemAddon, OrderItemComponent, PlatformDocument, PlatformDocumentTemplate, Product, Quotation, Setting, User};
use App\Support\{CustomerInvoicePreparations, CustomerInvoices, CustomerPayments, DocumentForms, InvoiceDeliveries, OrderStatus, PlatformDocuments, Quotations};
use App\Support\Addons\{AddonOrders, Catalog, IntegrationAddons};
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Signup\SignupRequests;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\{Auth, Cache, DB, Http, Storage};
error_reporting(E_ALL & ~E_DEPRECATED);
if (Quotation::exists()) { fwrite(STDERR, "c15 seed: مبذورة\n"); exit(3); }
Http::preventStrayRequests(); config(['cache.default' => 'array', 'session.driver' => 'array', 'queue.default' => 'null', 'mail.default' => 'array']);
$log = fn (string $m) => fwrite(STDERR, "· $m\n");
$owner = User::where('email', 'admin_a@poc.test')->firstOrFail(); Auth::setUser($owner);
$EVIL = ['<script>alert("x")</script> & \'مرحبا\' "اقتباس"', "سطرٌ أوّل\nسطرٌ ثانٍ\r\n\tبجدولة", '٠١٢٣٤٥٦٧٨٩ ۰۱۲۳ و0123 ‏RTL‎ &amp; &lt;b&gt;', 'Lama حقيبة رقم #A-102 (6)', '💐 ورد — «هديّة» 100% \\ / $1 {{ $x }} @if', str_repeat('كلمةطويلةجدًّا', 14), '؟؟؟ ... !!!', 'O\'Neil <img src=x onerror=1>'];
$png = function (string $path, int $w, int $h, array $rgb) { $i = imagecreatetruecolor($w, $h); imagefill($i, 0, 0, imagecolorallocate($i, ...$rgb)); imagefilledellipse($i, $w >> 1, $h >> 1, $w >> 1, $h >> 1, imagecolorallocate($i, 255, 255, 255)); ob_start(); imagepng($i); Storage::disk('public')->put($path, ob_get_clean()); };
$png('logos/c15.png', 300, 120, [20, 90, 60]); $png('covers/c15.png', 1240, 300, [200, 220, 210]);

// ── المتجر 1: شعارٌ وغلافٌ وألوانٌ وأرقامُ إثبات؛ والمتجر 2 بلا شيء
DB::table('businesses')->where('id', 1)->update(['logo' => 'logos/c15.png', 'customer_invoice_preparation_enabled' => true]);
foreach (['document_primary' => '#0f766e', 'document_accent' => '#b45309', 'document_cover' => 'covers/c15.png', 'vat_number' => 'OM1100223344', 'cr_number' => '1234567', 'tpl_header' => 'أهلًا <b>بكم</b> & شكرًا', 'tpl_footer' => "نراكم قريبًا\nabaad.test <3", 'tpl_header_en' => 'Welcome & enjoy', 'tpl_footer_en' => "See you soon\n<abaad>"] as $k => $v) { Setting::updateOrCreate(['business_id' => 1, 'key' => $k], ['value' => $v]); }
$b = Branch::where('business_id', 1)->orderBy('id')->first();
BankAccount::where('business_id', 1)->exists() || BankAccount::create(['business_id' => 1, 'bank_name' => 'بنك <اصطناعيّ>', 'account_name' => 'متجر أ', 'iban' => 'OM00TEST', 'is_primary' => true]);
$c = Customer::create(['business_id' => 1, 'name' => $EVIL[0], 'phone' => '91000001', 'payment_terms_days' => 30, 'tax_number' => 'OM"1000', 'commercial_registration' => '12<345', 'billing_address' => $EVIL[1], 'allow_credit_sales' => true]);
$p = Product::where('business_id', 1)->where('quantity', '>', 50)->where('tracks_stock', true)->orderBy('id')->take(3)->get();
$log('متجر');

// ── عروضُ أسعار: كلُّ حالٍ، وبنودٌ عدائيّة، وثلاثُ صفحات
$line = fn (string $d, $q, $u, array $x = []) => ['description' => $d, 'quantity' => $q, 'unit_price' => $u] + $x;
$evil = array_map(fn ($t, $i) => $line(mb_substr($t, 0, 250), 1.5 + $i, 1.005 * ($i + 1), $i % 2 ? ['unit' => 'حبة', 'discount' => 0.505] : []), $EVIL, array_keys($EVIL));
foreach ([[$evil, ['terms' => $EVIL[1], 'notes' => $EVIL[2], 'subject' => $EVIL[3]], null], [[$line('خدمة', 2, 10)], ['valid_until' => now()->subDay()->toDateString()], 'مُرسل'], [[$line('مقبول', 4, 25.25, ['product_id' => $p[0]->id])], [], 'مقبول'], [array_map(fn ($i) => $line("بند رقم $i — باقة", $i, 1.115), range(1, 55)), ['notes' => 'طويل'], 'مرفوض']] as [$items, $more, $st]) {
    $q = Quotations::save(1, null, $c, $more + ['issued_at' => now()->toDateString()], $items, $owner->id); if ($st) { Quotations::mark($q, $st); }
}
$log('عروض');

// ── فواتير: عدائيّة، طويلة، مسودّة، بمذكّرة تسليم، وبتجهيزٍ وهديّة
$inv = fn (array $items, array $d = [], bool $issue = true) => ($x = CustomerInvoices::create(1, $c, $d + ['issued_at' => now()->toDateString(), 'branch_id' => $b->id], $items, $owner->id)) && $issue ? CustomerInvoices::issue($x, $owner->id)->fresh() : $x->fresh();
$i1 = $inv(array_map(fn ($x) => array_diff_key($x, ['unit' => 1]), $evil), ['notes' => $EVIL[0]."\n".$EVIL[1], 'payment_terms_days' => 0]);
$inv(array_map(fn ($i) => $line("بند رقم $i: ".$EVIL[$i % 4], 1 + $i % 5, round(1.005 * $i, 3)), range(1, 70)));
$inv([$line('مسودّة', 1, 20)], ['notes' => 'م'], false);
$i2 = $inv([$line('للتسليم', 10, 3.335, ['product_id' => $p[0]->id]), $line('بندٌ حرّ', 2, 5)]);
foreach ([[4, 1], [6, 1]] as $k => [$a, $z]) { $ids = $i2->items()->orderBy('id')->pluck('id'); InvoiceDeliveries::create($i2, [$ids[0] => $a, $ids[1] => $z], ['recipient' => $k ? null : $EVIL[0], 'driver' => 'سائق', 'address' => $EVIL[1], 'notes' => $k ? $EVIL[2] : null], $owner->id, $owner->name); }
$prep = function (array $x, array $items) use ($inv, $owner, $b, $c) {
    $i = $inv($items, ['notes' => 'ملاحظة على الفاتورة', 'internal_notes' => 'داخليّة']);
    CustomerInvoicePreparations::save($i, $x + ['fulfillment_type' => 'delivery', 'branch_id' => $b->id, 'scheduled_for' => now()->addDay()->format('Y-m-d 16:00'), 'recipient_name' => 'مريم البلوشية', 'recipient_phone' => '99887766', 'delivery_address' => 'الخوير، شارع 45', 'delivery_notes' => 'الاتصال قبل الوصول', 'internal_notes' => 'تغليف أبيض — سرّي'], $owner->id);
    CustomerPayments::record(1, $c, (float) $i->total, ['method' => 'نقدي', 'occurred_at' => now()->toDateString()], [$i->id => (float) $i->total], $owner->id);
    CustomerInvoicePreparations::activate($i->id, CustomerInvoicePreparations::FROM_PAYMOB);
};
$prep([], [$line('باقة ورد أبيض فاخرة', 2, 50, ['discount' => 5])]);
$prep(['is_gift' => true, 'occasion_type' => 'birthday', 'card_message' => "كل عام وأنتِ بخير\n<3 & Happy", 'sender_name' => 'سالم', 'hide_sender' => true, 'delivery_notes' => $EVIL[1], 'internal_notes' => $EVIL[0], 'recipient_name' => $EVIL[3]], $evil ? array_map(fn ($x) => array_diff_key($x, ['unit' => 1]), $evil) : []);
$prep(['fulfillment_type' => 'pickup', 'delivery_address' => null], [$line('استلام', 1, 7)]);
$log('فواتير وتجهيز');

// ── طلباتٌ على لوحة التجهيز: إضافاتٌ مجبيّة ومشمولةٌ ومجمّعة، وبندٌ مخصَّص، وهديّةٌ مخفيّةُ المرسل، وستّون بندًا
$order = function (array $o, array $items) use ($owner, $b) {
    static $n = 0; $n++;
    $x = Order::create($o + ['business_id' => 1, 'branch_id' => $b->id, 'branch' => $b->name, 'number' => 'C15-'.str_pad((string) $n, 4, '0', STR_PAD_LEFT), 'status' => OrderStatus::CONFIRMED, 'is_held' => false, 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع', 'subtotal' => 96.125, 'tax' => 4.806, 'total' => 100.931, 'ordered_at' => now(), 'employee_name' => 'موظّف']);
    foreach ($items as [$it, $ads, $comp]) { $l = OrderItem::create(['order_id' => $x->id] + $it); foreach ($ads as $a) { OrderItemAddon::create(['order_item_id' => $l->id] + $a); } foreach ($comp as $k) { OrderItemComponent::create(['order_item_id' => $l->id] + $k); } }
    return $x;
};
$gift = ['scheduled_for' => now()->addHours(3), 'fulfillment_type' => 'delivery', 'customer_id' => $c->id, 'customer_name' => $EVIL[0], 'recipient_name' => 'مريم البلوشية', 'recipient_phone' => '99887766', 'delivery_address' => $EVIL[1], 'delivery_notes' => 'من سالم 91000001 — الاتصال', 'internal_notes' => $EVIL[4], 'notes' => $EVIL[2], 'is_gift' => true, 'occasion_type' => 'birthday', 'card_message' => "كلّ عام\nHappy <birthday>", 'sender_name' => 'سالم', 'hide_sender' => true];
$ad = fn (string $ar, string $en, $u, $q) => ['name' => $ar, 'name_en' => $en, 'unit_price' => $u, 'quantity' => $q, 'total' => $u * $q];
$rich = [
    [['product_id' => $p[0]->id, 'name' => 'باقة ورد', 'variant_name' => 'كبيرة', 'price' => 25.75, 'cost' => 10, 'quantity' => 2, 'total' => 64.5, 'addons_total' => 13.0, 'note' => $EVIL[0]], [$ad('شوكولاتة', 'Chocolate', 3.25, 2), $ad('كرت <إهداء>', 'Greeting "card"', 6.5, 1)], []],
    [['name' => 'مشمول', 'price' => 5, 'quantity' => 1, 'total' => 5, 'addons_total' => 0], [$ad('شريط', 'Ribbon', 0, 3)], []],
    [['name' => 'مجمّع', 'price' => 5, 'quantity' => 1, 'total' => 9, 'addons_total' => 4], [$ad('أ', 'A', 3, 1), $ad('ب', 'B', 3, 1)], []],
    [['name' => 'تنسيق مخصص', 'price' => 31.625, 'quantity' => 1, 'total' => 31.625, 'custom_details' => ['v' => 2, 'fields' => [['label' => 'اللون', 'label_en' => 'Colour', 'values' => [['label' => 'أحمر', 'label_en' => 'Red'], ['label' => $EVIL[3], 'label_en' => 'White']], 'internal' => false], ['label' => 'ملاحظة المنسّق', 'values' => [['label' => 'شريط']], 'internal' => true]]]], [], [['name' => 'ورد أحمر', 'quantity' => 6], ['name' => 'ورق', 'quantity' => 1.5]]],
];
$order($gift, $rich);
$order(['hide_sender' => false, 'occasion_type' => 'other', 'occasion_text' => 'تخرّج <ماجستير>'] + $gift, array_slice($rich, 0, 2));
$order(['fulfillment_type' => 'pickup', 'scheduled_for' => now()->addDay(), 'discount' => 3.5, 'delivery_fee' => 2, 'coupon_discount' => 1.5, 'redeemed_points' => 40, 'status' => OrderStatus::CONFIRMED], $rich);
$order(['status' => 'ملغي', 'tax' => 0], array_map(fn ($i) => [['name' => "صنف إضافي رقم $i باقة صغيرة بشريط حريري", 'price' => 1.111, 'quantity' => 1 + $i % 3, 'total' => round(1.111 * (1 + $i % 3), 3)], [], []], range(1, 64)));
$order(['payment_status' => 'غير مدفوع', 'balance_due' => 20, 'fulfillment_type' => 'delivery', 'scheduled_for' => null, 'delivery_address' => 'عنوان'], array_slice($rich, 3, 1));
$order(['channel' => App\Support\SalesChannel::WEBSITE] + $gift, $rich);
$order(['channel' => App\Support\SalesChannel::WEBSITE, 'hide_sender' => false, 'fulfillment_type' => 'pickup'] + $gift, array_map(fn ($i) => [['name' => "صنف $i", 'price' => 1, 'quantity' => $i, 'total' => $i], [], []], range(1, 30)));
DB::table('businesses')->where('id', 1)->update(['thermal_delivery_note_enabled' => true]);
// بوّابةٌ مطفأة بمفاتيح وهميّة: حالاتُ «روابط الدفع بين الطلبات» تفتحها داخل معاملتها
App\Models\PaymentGateway::updateOrCreate(['business_id' => 1, 'provider' => 'paymob'], ['public_key' => 'c15-fake-public', 'secret_key' => 'c15-fake', 'hmac_secret' => 'c15-fake', 'api_key' => 'c15-fake', 'card_integration_id' => '1', 'mode' => 'test', 'active' => false]);
$dev = App\Models\PosDevice::create(['business_id' => 1, 'branch_id' => $b->id, 'name' => 'صندوق C15', 'token_hash' => hash('sha256', 'c15-till'), 'status' => 'نشط']);
foreach (CustomerInvoicePreparation::orderBy('id')->get() as $k => $pp) { $j = App\Support\PrintJobs::queueInvoiceInternal($pp); if ($k < 2) { $j->forceFill(['status' => App\Models\PrintJob::CLAIMED, 'claimed_by_device_id' => $dev->id, 'claimed_at' => now()])->save(); } }
$log('طلبات');

// ── المنصّة: الاتفاقياتُ الخمس من قوالبها (صادرةٌ وموقّعة)، ثمّ رحلةُ التسجيل كاملةً
$kit = new class { use Tests\Support\SignsUnifiedAgreements, Tests\Support\SignupRequestFixtures, Tests\Support\AbaadSubscriptionContract;
    public function __call($m, $a) { return $this->$m(...$a); }
    public function go(string $f, ...$a) { return $this->$f(...$a); }
    public function &ref(string $k) { return $this->$k; }
    public function actingAs($u) { Auth::setUser($u); return $this; }
    public function post($uri, $body) { return $this->send($uri, $body); }
    public function postJson($uri, $body) { return $this->send($uri, $body); }
    private function send($uri, $body) { Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']); Auth::forgetGuards(); $r = Illuminate\Http\Request::create($uri, 'POST', $body, [], [], ['HTTP_ACCEPT' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1', 'HTTP_USER_AGENT' => 'C15']); $s = app('session')->driver(); $s->flush(); $s->start(); $res = app(Illuminate\Contracts\Http\Kernel::class)->handle($r); if ($res->getStatusCode() !== 200) { throw new RuntimeException($uri.' '.$res->getStatusCode().' '.mb_substr((string) $res->getContent(), 0, 600)); } return $res; } };
$super = User::where('email', 'super@poc.test')->firstOrFail(); Auth::setUser($super);
$kit->go('completeProvider'); $kit->go('subscriptionContract'); DocumentForms::seedTemplates();
foreach (DocumentForms::SEEDED as $k => $slug) {
    $t = PlatformDocumentTemplate::where('name', DocumentForms::seed($slug)['name'])->firstOrFail();
    $d = PlatformDocuments::issue($super, ['template_id' => $t->id, 'template_hash' => $t->contentHash(), 'business_id' => $k % 2 ? 2 : 1, 'amount' => $t->default_amount, 'cycle' => 'yearly', 'plan_id' => App\Models\Plan::orderBy('id')->value('id'), 'client' => ['name' => $EVIL[3], 'phone' => '+96891234567', 'email' => 'x@c15.test', 'address' => $EVIL[0]]] + ($slug === 'whatsapp-integration' ? ['team' => ['itype' => 'WhatsApp Cloud API <x>', 'eta' => '2026-11-01', 'repName' => 'مدير & المنصة']] : []));
    $log("مستند $slug {$d->number}");
}
$sig = fn () => $kit->go('signaturePng');
$wa = ['org' => 'مؤسسة <زهور> الريان', 'person' => 'سالم الهنائي', 'phone' => '+96891234567', 'email' => 'salem@rayan.om', 'store' => 'زهور الريان', 'wa' => '+96891234567', 'biz' => 'زهور الريان', 'name' => 'سالم & أولاده', 'cr' => '123', 'address' => $EVIL[0]];
foreach (PlatformDocument::orderBy('id')->get() as $k => $dd) { try { if ($k !== 1) { PlatformDocuments::sign($dd, $wa, $sig(), '127.0.0.1', 'C15 <agent>', 'copy-key', $wa); $log('وُقِّع '.$dd->number); } } catch (Throwable $e) { $log('لم يُوقَّع '.$dd->number.': '.mb_substr($e->getMessage(), 0, 160)); } }
$kit->go('seedPlans'); IntegrationAddons::seed(); $kit->go('launch'); $kit->go('seedTerms'); $kit->go('approveTerms'); Auth::setUser($plat = User::where('email', 'platform@addons.om')->firstOrFail());
$addon = fn (string $code) => $kit->go('addon', $code);
$services = ['agreement' => ['custom' => true, 'reason' => 'اتفاقٌ <خاصّ>'], 'addons' => [['addon_id' => $addon('website')->id], ['addon_id' => $addon(Catalog::WA_BUSINESS_APP)->id, 'unit_price' => 4], ['addon_id' => $addon(Catalog::INSTAGRAM)->id, 'unit_price' => 3]]];
$kit->go('issued', ['business' => ['name' => 'متجر عرضٍ <فقط>'], 'owner' => ['phone' => '9222 1111', 'email' => 'a@c15.test', 'login_username' => 'c15a']]);
$kit->go('issued', ['subscription' => ['cycle' => 'yearly'], 'business' => ['name' => 'Quote Shop & Co'], 'owner' => ['phone' => '9222 1112', 'email' => 'b@c15.test', 'login_username' => 'c15b'], 'pricing' => ['discount' => ['type' => 'percent', 'value' => 5, 'reason' => 'خصمُ <إطلاق>']]] + $services);
$r = $kit->go('ready', ['owner' => ['phone' => '9222 1113', 'email' => 'c@c15.test', 'login_username' => 'c15c']] + $services);
$ag = UnifiedAgreement::issue($kit->go('currentDoc', $r), $plat); $kit->go('clientSigns', $ag->plainToken); $log('اتفاقيةٌ موقّعة '.$ag->number);
$out = SignupRequests::create($r->fresh(), 'c15c', 'Pa55word!x', $plat); $shop = $out['business'];
$bought = AddonOrders::orderManyFor($shop->fresh(), [['addon' => $addon('pos'), 'cycle' => 'monthly'], ['addon' => $addon(Catalog::WA_API), 'cycle' => 'monthly', 'unit_price' => 5.0]], $plat);
if ($ad2 = UnifiedAgreement::addendumOf($bought['invoice'])) { $kit->go('clientSigns', PlatformDocuments::reissueToken($ad2)); $log('ملحقٌ موقَّع '.$ad2->number); }
$log('فواتير المنصّة '.Invoice::count().' · مستنداتها '.PlatformDocument::count());
