<?php

// T3B — ثوابت العميل والولاء والآجل ومتّجهات `Loyalty::quote` تُولَّد من شيفرة Laravel نفسها → t3b/data/constants.json و vectors.json
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Business;
use App\Support\CreditSales;
use App\Support\CustomerFlags;
use App\Support\Loyalty;
use App\Support\PaymentMethods;
use App\Support\PlanFeatures;
use App\Support\RibbonPortal\Portal;
use App\Support\WhatsAppFeature;

$messages = [];
foreach (['ar', 'en'] as $locale) {
    app()->setLocale($locale);
    $messages[$locale] = [
        'blocked' => __('البيع لهذا العميل موقوف.'),
        'blocked_reason' => __('البيع لهذا العميل موقوف — اكتب سببَ التجاوز للمتابعة.'),
        'coupon_needs_phone' => __('هذا الكوبون محدودٌ لكلّ زبون — أضف رقم هاتف الزبون ليُحسب له.'),
        'coupon_customer_limit' => __('حدُّ هذا الكوبون :n استخدام لكل زبون، وقد بلغه هذا الزبون.'),
        'coupon_used' => __('انتهت مرات استخدام الكوبون'),
        'language' => __('اختر لغة رسائل واتساب للعميل قبل إتمام البيع.'),
        'redeem_changed' => __('تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، والخصم المتاح :discount مقابل :points نقطة. أكّد من جديد قبل الدفع.'),
        'redeem_none' => __('تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط على هذه الفاتورة. أكمل البيع بلا خصم.'),
        'credit_off' => __('البيع الآجل مُطفأ في إعدادات المتجر — يُفعَّل من الإعدادات: طرق الدفع.'),
        'credit_customer' => __('اختر العميل لاستخدام البيع الآجل.'),
        'credit_not_allowed' => __('البيع الآجل غير مفعّل لهذا العميل — يُفعَّل من صفحة العميل.'),
        'credit_over_reason' => __('سيتجاوز العميل حدَّ الائتمان بمقدار :n — اكتب سببَ التجاوز للمتابعة.'),
        'credit_over' => __('سيتجاوز العميل حدَّ الائتمان بمقدار :n — يلزم إذنُ صاحب المتجر.'),
        'receipt_entry' => __('تحصيل '),
    ];
}

$perShop = [];
foreach ([1, 2] as $bid) {
    $b = Business::find($bid);
    $perShop[$bid] = [
        // محرّك الباقات والإضافات لا يُنقل في هذه التجربة: تؤخذ نتيجته لكلّ متجر ثابتًا
        'loyalty_allowed' => PlanFeatures::allows($b, 'loyalty'),
        'portal_on' => Portal::on($bid),
        // لا رسالة واتساب تُكتب لبيعةٍ ما دام المتجر محجوبًا عن واتساب (WhatsAppFeature::blockReason)
        'whatsapp_blocked' => WhatsAppFeature::blockReason($b) !== null,
    ];
}

$out = [
    'SHOPS' => $perShop,
    'LOYALTY_DEFAULTS' => Loyalty::DEFAULTS,
    'FLAGS' => ['alerts' => CustomerFlags::ALERTS, 'blocking' => CustomerFlags::BLOCKING, 'override' => CustomerFlags::MANAGER_OVERRIDE, 'block' => CustomerFlags::BLOCK],
    'BLOCK_OVERRIDE' => CustomerFlags::OVERRIDE,
    'CREDIT_OVERRIDE' => CreditSales::OVERRIDE,
    'CREDIT_KEY' => PaymentMethods::CREDIT_KEY,
    'CANCELLED' => \App\Models\Order::CANCELLED,
    'RECEIPT' => [
        'METHODS' => \App\Support\CustomerPayments::METHODS, 'PAYMOB' => \App\Support\CustomerPayments::PAYMOB, 'SOURCE' => \App\Support\CustomerPayments::SOURCE,
        'TRANSFER' => PaymentMethods::TRANSFER, 'SOURCEABLE' => \App\Models\CustomerPayment::class, 'CHEQUE' => 'شيك',
    ],
    'COUNTRY_CODE' => (string) config('whatsapp.default_country_code', '968'),
    'LANGUAGES' => \App\Support\WhatsAppEvent::LANGUAGES,
    'MESSAGES' => $messages,
    'FINGERPRINT' => array_map(fn ($f) => substr(hash_file('sha256', base_path($f)), 0, 16), [
        'PosController' => 'app/Http/Controllers/Pos/PosController.php',
        'Loyalty' => 'app/Support/Loyalty.php',
        'CustomerFlags' => 'app/Support/CustomerFlags.php',
        'CouponLimits' => 'app/Support/CouponLimits.php',
        'CreditSales' => 'app/Support/CreditSales.php',
        'Receivables' => 'app/Support/Receivables.php',
        'CustomerPayments' => 'app/Support/CustomerPayments.php',
        'Books' => 'app/Support/Books.php',
    ]),
];
@mkdir(__DIR__.'/data');
file_put_contents(__DIR__.'/data/constants.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

// متّجهات `Loyalty::quote`: قواعد عشوائيّة بالوضعين × أرصدة × مبالغ × خصم كوبون × نقاط مطلوبة
mt_srand(20261220);
$g = fn (float $x) => sprintf('%.17g', $x);
$pick = fn (array $a) => $a[mt_rand(0, count($a) - 1)];
$vectors = [];
for ($i = 0; $i < 12000; $i++) {
    $mode = $i % 2 ? Loyalty::PERCENT : Loyalty::FIXED;
    $rules = [
        'on' => mt_rand(0, 30) !== 0,
        'redeem' => mt_rand(0, 30) !== 0,
        'earn_rate' => 5.0,
        'min_points' => $pick([0, 0, 50, 100, 250]),
        'mode' => $mode,
        'points' => $pick([1, 10, 100, 100, 3, 7, 250]),
        'value' => (float) $pick([1, 0.5, 0.25, 0.001, 0.333, 2.5, 0.1, 0]),
        'percent' => (float) $pick([10, 5, 2.5, 33.333, 0.5, 100, 12.5, 0]),
        'min_invoice' => (float) $pick([0, 0, 0, 5, 10.5]),
        'max_pct' => $pick([null, 50.0, 100.0, 10.0, 33.333, 0.0]),
        'max_amount' => $pick([null, null, null, 5.0, 0.335, 2.5]),
    ];
    $base = $pick([mt_rand(1, 99999) / 1000, mt_rand(1, 400000) / 1000, 2.5 * mt_rand(1, 40), 0.335 * mt_rand(1, 300), 12.345 * 0.85 * mt_rand(1, 9), 0.0]);
    $other = $pick([0.0, 0.0, $base * 0.1, $base * 33.333 / 100, 1.505, $base, mt_rand(0, 5000) / 1000]);
    $balance = $pick([0, 1, 50, 99, 100, 150, 1000, 12345, mt_rand(0, 5000), null]);
    $requested = $pick([null, 0, 1, 50, 100, 200, 333, mt_rand(0, 3000), 100000]);
    $qt = Loyalty::quote($rules, $balance, $base, $other, $requested);
    $vectors[] = [
        ['on' => $rules['on'], 'redeem' => $rules['redeem'], 'min_points' => $rules['min_points'], 'mode' => $mode, 'points' => $rules['points'],
            'value' => $g($rules['value']), 'percent' => $g($rules['percent']), 'min_invoice' => $g($rules['min_invoice']),
            'max_pct' => $rules['max_pct'] === null ? null : $g($rules['max_pct']), 'max_amount' => $rules['max_amount'] === null ? null : $g($rules['max_amount'])],
        $balance, $g($base), $g($other), $requested,
        [$qt['eligible'], $qt['reason'], $qt['balance'], $qt['max_points'], $g($qt['max_discount']), $qt['points'], $g($qt['discount'])],
    ];
}
file_put_contents(__DIR__.'/data/vectors.json', json_encode(['quote' => $vectors], JSON_UNESCAPED_UNICODE));
$eligible = count(array_filter($vectors, fn ($v) => $v[5][0]));
echo 'constants: '.count($out).' keys; shops: '.json_encode($perShop).'; quote vectors: '.count($vectors)." (eligible $eligible)\n";
