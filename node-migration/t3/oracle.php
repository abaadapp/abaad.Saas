<?php

// T3 — ثوابت البيع ومتّجهات التقريب تُولَّد من شيفرة Laravel نفسها (لا تُنسخ يدويًّا) → t3/data/constants.json و vectors.json
require dirname(__DIR__).'/t4/boot.php';

use App\Support\Baisa;
use App\Support\Money;
use App\Support\VatLines;

$messages = [];
foreach (['ar', 'en'] as $locale) {
    app()->setLocale($locale);
    $messages[$locale] = [
        'pay' => __('اختر وسيلة الدفع.'),
        'unavailable' => __('صنف غير متاح للبيع.'),
        'missing' => __('صنف غير موجود في هذا المتجر.'),
        'stopped' => __('«:name» موقوف عن البيع.'),
        'not_pos' => __('«:name» غير متاح للبيع في نقطة البيع.'),
        'coupon_wrong' => __('كود الخصم غير صحيح'),
        'coupon_off' => __('هذا الكوبون موقوف'),
        'coupon_old' => __('انتهت صلاحية الكوبون'),
        'coupon_used' => __('انتهت مرات استخدام الكوبون'),
        'coupon_min' => __('الحد الأدنى للطلب :amount'),
        'short' => __(':name — المتوفر :have والمطلوب :want'),
        'total_changed' => __('تغيّر مبلغ البيعة منذ فُتحت الشاشة: الصحيح :total لا :shown. راجعه مع العميل ثمّ اضغط الدفع مرّةً أخرى لتأكيده.'),
        'screen_old' => __('شاشة الصندوق قديمة وتحسب :shown، والصحيح :total. أعد تحميل الصفحة ثمّ أكمل البيع.'),
        'sale_entry' => __('بيع — فاتورة '),
        'cost_entry' => __('تكلفة بيع — فاتورة '),
        'unknown' => __('غير معروف'),
        'symbol' => __('ر.ع'),
        'and_more' => trans_choice('(and :count more error)|(and :count more errors)', 2, ['count' => 2]),
        'and_one' => trans_choice('(and :count more error)|(and :count more errors)', 1, ['count' => 1]),
    ];
}

$const = fn (string $class, string $name) => (new ReflectionClassConstant($class, $name))->getValue();
$out = [
    'SALE' => $const(\App\Support\Books::class, 'SALE'),
    'SALE_COST' => $const(\App\Support\Books::class, 'SALE_COST'),
    'COMPLETED' => \App\Support\OrderStatus::COMPLETED,
    'CHANNEL_POS' => \App\Support\SalesChannel::POS,
    'TILL_LIVE' => \App\Support\TillTicket::LIVE,
    'STOCK_SALE' => 'بيع',
    'PAYMENT_KEYS' => $const(\App\Support\PaymentMethods::class, 'KEYS'),
    'CASH' => \App\Support\PaymentMethods::CASH,
    'BANK_METHODS' => \App\Support\Bank::METHODS,
    'CASH_WORDS' => ['نقدي', 'كاش'],
    'SNAPSHOT_VERSION' => $const(\App\Support\Document\Snapshot::class, 'VERSION'),
    'TEMPLATE' => \App\Support\Document\Version::CURRENT,
    'DEFAULT_CURRENCY' => Money::of(1),
    'VAT_DEFAULT_OFF_FROM' => \App\Support\Vat::DEFAULT_OFF_FROM,
    'VAT_RULE' => VatLines::RULE,
    'SOURCEABLE' => \App\Models\Order::class,
    'DEVICE_COOKIE' => $const(\App\Support\PosTerminal::class, 'COOKIE'),
    'CASHIER_KEY' => $const(\App\Support\PosCashier::class, 'KEY'),
    'CLOSED_SETTING' => \App\Support\BooksPeriod::SETTING,
    'TIMEZONE' => config('app.timezone'),
    'MESSAGES' => $messages,
    'FINGERPRINT' => array_map(fn ($f) => substr(hash_file('sha256', base_path($f)), 0, 16), [
        'PosController' => 'app/Http/Controllers/Pos/PosController.php',
        'SaleLines' => 'app/Support/SaleLines.php',
        'VatLines' => 'app/Support/VatLines.php',
        'Baisa' => 'app/Support/Baisa.php',
        'Vat' => 'app/Support/Vat.php',
        'StockLedger' => 'app/Support/StockLedger.php',
        'Books' => 'app/Support/Books.php',
        'Ledger' => 'app/Support/Ledger.php',
        'OrderNumbers' => 'app/Support/OrderNumbers.php',
        'Coupon' => 'app/Models/Coupon.php',
    ]),
];
@mkdir(__DIR__.'/data');
file_put_contents(__DIR__.'/data/constants.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

/*
 * متّجهات التقريب: ما تقوله PHP نفسها لكلّ دالّةٍ حسابيّة يعتمد عليها البيع.
 * يقرؤها اختبار Node ويقارن دوالّه بها واحدًا واحدًا — قبل أيّ بيعة.
 */
mt_srand(20261219);
$xs = [];
// أنصاف البيسة وما حولها: أسعار بثلاث خانات × كمّيّات × نسب
foreach ([0.0005, 0.0015, 0.0025, 0.2855, 1.0005, 1.005, 2.675, 0.285, 1.255, 6.005 * 10 / 100, 0.335 * 3, 12.345 * 0.85, 0.1 + 0.2, 1e-9, 123456.7895, 99999.9995] as $x) {
    $xs[] = $x;
}
for ($i = 0; $i < 4000; $i++) {
    $price = mt_rand(1, 99999) / 1000;
    $qty = mt_rand(1, 40);
    $pct = [5, 10, 15, 7.5, 33.333, 12.5, 2.5, 20][mt_rand(0, 7)];
    $xs[] = $price * $qty;
    $xs[] = $price * $qty * $pct / 100;
    $xs[] = $price * (1 - $pct / 100);
    $xs[] = (mt_rand(0, 9999999) * 2 + 1) / 2000;        // نصف بيسة تمامًا (بقدر ما يحمله double)
    $xs[] = $price * $qty - $price * $qty * $pct / 100 + 0.335;
}
$vectors = ['round3' => [], 'baisa' => [], 'float14' => [], 'tax' => [], 'spread' => [], 'format' => []];
foreach ($xs as $x) {
    // المُدخل بسبع عشرة خانة: يعيد Node بناء الـdouble نفسه بلا لبس
    $in = sprintf('%.17g', $x);
    $vectors['round3'][] = [$in, sprintf('%.17g', round($x, 3))];
    $vectors['baisa'][] = [$in, Baisa::of($x)];
    $vectors['float14'][] = [$in, (string) $x];
}
for ($i = 0; $i < 3000; $i++) {
    $net = mt_rand(0, 5000000);
    $rate = [5, 10, 0, 7.5, 12.5, 15, 100, 0.5][mt_rand(0, 7)];
    $vectors['tax'][] = [$net, $rate, VatLines::lineTax($net, $rate, false), VatLines::lineTax($net, $rate, true)];
}
for ($i = 0; $i < 1500; $i++) {
    $n = mt_rand(1, 6);
    $weights = [];
    for ($k = 0; $k < $n; $k++) {
        $weights[] = mt_rand(0, 9) === 0 ? 0 : mt_rand(1, 400000);
    }
    $amount = mt_rand(0, (int) (array_sum($weights) * 1.2));
    $vectors['spread'][] = [$amount, $weights, Baisa::spread($amount, $weights)];
}
foreach ([0, 0.001, 6.005, 1234.5, 1234567.891, 0.3, 12, 999.9995] as $x) {
    $vectors['format'][] = [sprintf('%.17g', $x), Money::format((float) $x, Money::of(1))];
}
file_put_contents(__DIR__.'/data/vectors.json', json_encode($vectors, JSON_UNESCAPED_UNICODE));
echo 'constants: '.count($out).' keys; vectors: '.implode(', ', array_map(fn ($k) => $k.'='.count($vectors[$k]), array_keys($vectors)))."\n";
