<?php
// C9 — ثوابتُ القسم تُؤخذ من Laravel نفسه (انعكاسًا): كلُّ ثوابت الأصناف أدناه، خاصِّها وعامِّها. الناتجُ لا يُحرَّر بيد.
//   php c9/gen-constants.php [--check]     server/app/website/constants.ts
require dirname(__DIR__).'/t4/boot.php';
app()->setLocale('ar');
$classes = [
    'App\Support' => ['MarketingSettings', 'Loyalty', 'Seo', 'SiteAudit', 'GooglePlaces', 'GoogleReviews', 'GoogleBusiness', 'BranchGoogle', 'Storefront', 'FlowerOrder', 'WhatsAppEvent', 'ReportingPeriod', 'LiveStamp', 'PaymentMethods', 'ImageVariants', 'Color', 'SalesChannel', 'OrderStatus'],
    'App\Models' => ['PaymentGateway', 'CustomerPaymentLink', 'StoreLegalVersion', 'StorePaymentIntent', 'Season', 'Review', 'WebsitePage', 'WebsiteSection', 'WebsiteVersion', 'Order', 'Product', 'Business', 'Website'],
    'App\Http\Middleware' => ['CheckPlanFeature'],
];
foreach (['Store', 'Website', 'Website/Domain'] as $dir)
    foreach (glob(base_path("app/Support/$dir/*.php")) as $f) $classes['App\Support\\'.str_replace('/', '\\', $dir)][] = basename($f, '.php');
$out = [];
$clean = function ($v) use (&$clean) { return is_array($v) ? array_map($clean, $v) : (is_object($v) ? ($v instanceof UnitEnum ? $v->value ?? $v->name : null) : $v); };
foreach ($classes as $ns => $names) foreach ($names as $n) {
    $class = "$ns\\$n"; if (! class_exists($class)) continue;
    $own = []; foreach ((new ReflectionClass($class))->getReflectionConstants() as $c) if ($c->getDeclaringClass()->getName() === $class) $own[$c->getName()] = $clean($c->getValue());
    if ($own) $out[(str_contains($ns, 'Website') ? 'Site' : '').$n] = $own;
}
// ما ليس من البيئة في config/storefront.php (وما منها يُقرأ وقت الطلب)
$out['storefront'] = array_diff_key(config('storefront'), array_flip(['domain', 'subdomains', 'connect', 'connect_ip', 'custom_domains', 'pricing', 'currency', 'paymob_auto_refund', 'ribbon_customer_portal']));
(new Illuminate\Foundation\Exceptions\RegisterErrorViewPaths)();
foreach (['ar', 'en'] as $loc) { app()->setLocale($loc); $out['TOO_MANY'][$loc] = view('errors::429', ['exception' => new Illuminate\Http\Exceptions\ThrottleRequestsException('Too Many Attempts.')])->render(); }
app()->setLocale('ar');
// خياراتُ الأقسام أزواجٌ مرتّبة: مفاتيحُها أرقامٌ أحيانًا، وكائنُ JS يعيد ترتيبها
$pairs = function ($v) use (&$pairs) { if (! is_array($v)) return $v; foreach ($v as $k => $x) $v[$k] = $k === 'options' && is_array($x) ? array_map(fn ($a, $b) => [(string) $a, $b], array_keys($x), $x) : $pairs($x); return $v; };
$out['SiteSections']['CATALOGUE'] = $pairs($out['SiteSections']['CATALOGUE']);
// القوالبُ القانونيّة: كلُّ سطرٍ نصٌّ ثابت، أو [القيمُ الممكنة، أيُّها لكلّ تركيبةٍ من الميزات الأربع (orders=8، card=4، whatsapp=2، analytics=1)]
$legal = App\Support\Store\LegalTemplates::class;
foreach (['privacy', 'deletion', 'terms'] as $kind) foreach (['ar', 'en'] as $lang) {
    $m = new ReflectionMethod($legal, $kind.ucfirst($lang)); $all = [];
    for ($i = 0; $i < 16; $i++) $all[] = $m->invoke(null, ['orders' => (bool) ($i & 8), 'card' => (bool) ($i & 4), 'whatsapp' => (bool) ($i & 2), 'analytics' => (bool) ($i & 1)]);
    foreach (array_keys($all[0]) as $k) { $vals = array_map(fn ($a) => $a[$k], $all); $set = []; foreach ($vals as $v) if (! in_array($v, $set, true)) $set[] = $v; $out['LEGAL'][$kind][$lang][] = count($set) === 1 ? $set[0] : [$set, implode('', array_map(fn ($v) => array_search($v, $set, true), $vals))]; }
}
$out['cors'] = config('cors');
$out['APP_TZ'] = config('app.timezone');
$out['CACHE_PREFIX'] = config('cache.prefix');
$file = dirname(__DIR__).'/server/app/website/constants.ts';
$text = "// مولَّد من Laravel: php c9/gen-constants.php — لا يُحرَّر بيدٍ (c9/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const K: Record<string, any> = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION | JSON_THROW_ON_ERROR)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL c9 constants.ts يخالف Laravel\n"); exit(1); }
    echo "PASS  [c9] constants.ts = Laravel\n"; exit(0);
}
file_put_contents($file, $text); echo 'constants.ts '.strlen($text).' bytes, '.count($out)." classes\n";
