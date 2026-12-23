<?php
// C9 — ثوابتُ القسم تُؤخذ من Laravel نفسه (انعكاسًا): كلُّ ثوابت الأصناف أدناه، خاصِّها وعامِّها. الناتجُ لا يُحرَّر بيد.
//   php c9/gen-constants.php [--check]     server/app/website/constants.ts
require dirname(__DIR__).'/t4/boot.php';
app()->setLocale('ar');
$classes = [
    'App\Support' => ['MarketingSettings', 'Loyalty', 'Seo', 'SiteAudit', 'GooglePlaces', 'GoogleReviews', 'GoogleBusiness', 'BranchGoogle', 'Storefront', 'FlowerOrder', 'WhatsAppEvent', 'ReportingPeriod', 'LiveStamp'],
    'App\Models' => ['Review', 'WebsitePage', 'WebsiteSection', 'WebsiteVersion', 'Order', 'Product', 'Business', 'Website'],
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
