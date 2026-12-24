<?php

// T5 — ثوابت قسم «المنتجات والمخزون» ومتّجهات التقريب من شيفرة Laravel نفسها → t5/data/constants.json و t5/data/vectors.json
// المتّجهات تُولَّد بدوالّ Laravel لا بنسخٍ منها: Product::sellingPrice/statusFor/stockStatusAt، RecipeItem::effectiveQuantity،
// Recipe::units، وGoodsReceipts::shelve (خاصّة — تُنادى بالانعكاس داخل معاملةٍ تُتراجع كلّها فلا يبقى أثر).
require dirname(__DIR__).'/t4/boot.php';

use App\Http\Middleware\NormalizeNumbers;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Support\GoodsReceipts;
use App\Support\Recipe;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

mt_srand(20261220);
$rnd = fn (float $lo, float $hi, int $dec = 3) => round($lo + (mt_rand() / mt_getrandmax()) * ($hi - $lo), $dec);
$pick = fn (array $a) => $a[mt_rand(0, count($a) - 1)];
$V = [];

// 1) سعر البيع: السعر والخصم (يشمل خارج النطاق والكسور)
$V['selling'] = [];
for ($i = 0; $i < 1500; $i++) {
    $price = $pick([$rnd(0, 999.999), $rnd(0, 20, 3), (float) mt_rand(0, 5000) / 1000, 0.005, 0.335, 12.345]);
    $disc = $pick([$rnd(0, 100, 3), $rnd(-20, 140, 3), (float) mt_rand(0, 100), 33.333, 7.5, 0]);
    $p = new Product;
    $p->setRawAttributes(['price' => number_format($price, 3, '.', ''), 'discount' => (string) $disc]);
    $V['selling'][] = [number_format($price, 3, '.', ''), (string) $disc, $p->sellingPrice()];
}

// 2) حالة المخزون
$V['status'] = [];
for ($i = 0; $i < 1500; $i++) {
    $qty = $pick([mt_rand(-5, 5), mt_rand(0, 40), mt_rand(-100, 1000)]);
    $alert = $pick([0, 1, 5, 10, mt_rand(0, 60)]);
    $tracked = mt_rand(0, 4) > 0;
    $p = new Product;
    $p->setRawAttributes(['alert_qty' => $alert, 'tracks_stock' => $tracked ? 1 : 0, 'quantity' => $qty]);
    $V['status'][] = [$qty, $alert, $tracked, Product::statusFor($qty, $alert), $p->stockStatusAt($qty), $p->stock_status];
}

// 3) الوصفة: الكمّيّة الفعليّة (فاقد) والوحدات المخصومة (ceil بعد round 4)
$V['recipe'] = [];
for ($i = 0; $i < 1500; $i++) {
    $q = $pick([$rnd(0.001, 20, 3), (float) mt_rand(1, 24), $rnd(0.0001, 3, 4)]);
    $w = $pick([0, $rnd(0, 50, 2), 10, 12.5, 33.333, 100]);
    $r = new RecipeItem;
    $r->setRawAttributes(['quantity' => (string) $q, 'wastage_percent' => (string) $w]);
    $eff = $r->effectiveQuantity();
    $n = mt_rand(1, 12);
    $V['recipe'][] = [(string) $q, (string) $w, $n, $eff, Recipe::units($eff * $n), Recipe::units($eff)];
}
// ومجاميع استهلاك أصنافٍ كسريّة: الجمع قبل الرفع
$V['units'] = [];
for ($i = 0; $i < 1000; $i++) {
    $x = $pick([$rnd(0, 30, 4), $rnd(0, 5, 6), 0.00004, 0.00005, 1.00005, 2.99995, (float) mt_rand(0, 50)]);
    $V['units'][] = [$x, Recipe::units($x)];
}

// 4) المتوسّط المرجّح للتكلفة وتحويل وحدة الشراء — بدالّة shelve نفسها داخل معاملة تُتراجع
$V['weighted'] = [];
$V['purchase'] = [];
DB::beginTransaction();
try {
    $bid = 1;
    $prod = Product::create(['business_id' => $bid, 'name' => 'T5 oracle', 'sku' => 'T5-ORACLE-TMP', 'price' => '1.000', 'cost' => '0.000', 'quantity' => 0, 'alert_qty' => 0, 'tracks_stock' => true]);
    $shelve = new ReflectionMethod(GoodsReceipts::class, 'shelve');
    for ($i = 0; $i < 1200; $i++) {
        $onHand = $pick([0, mt_rand(-5, 0), mt_rand(1, 200), mt_rand(1, 20)]);
        $cost = $pick([$rnd(0, 50, 3), 0.0, 4.0, 1.111]);
        $qty = mt_rand(1, 150);
        $lineCost = $pick([$rnd(0, 60, 3), 6.0, 0.001, 33.333]);
        DB::table('products')->where('id', $prod->id)->update(['quantity' => $onHand, 'cost' => number_format($cost, 3, '.', '')]);
        DB::table('branch_stocks')->where('product_id', $prod->id)->delete();
        $shelve->invoke(null, $bid, null, $prod->id, $qty, $lineCost, null);
        $after = DB::table('products')->where('id', $prod->id)->first();
        $V['weighted'][] = [$onHand, number_format($cost, 3, '.', ''), $qty, $lineCost, (string) $after->cost, (int) $after->quantity];
    }
} finally {
    DB::rollBack();
}
// تحويل الوحدة: التعبيران كما في GoodsReceipts::approve — تُقيَّمان في PHP نفسها
for ($i = 0; $i < 1200; $i++) {
    $qty = $pick([(float) mt_rand(1, 60), $rnd(0.1, 60, 2), 0.5, 2.5]);
    $cost = $pick([$rnd(0, 120, 3), 6.0]);
    $per = $pick([1.0, 20.0, 12.0, 0.5, 0.0, -3.0, $rnd(0.01, 40, 3), 24.0]);
    $per2 = (float) ($per ?: 1);
    $per2 = $per2 > 0 ? $per2 : 1.0;
    $V['purchase'][] = [$qty, $cost, $per, (int) round($qty * $per2), round($cost / $per2, 3)];
}

// 5) التحقّق: القواعد نفسها تُطبَّق على حالاتٍ عشوائيّة بالعربيّة والإنجليزيّة، وتُسجَّل الرسائل كما تخرج من Validator
$rules = [
    'name' => ['required', 'string', 'max:255'],
    'name_en' => ['nullable', 'string', 'max:255'],
    'price' => ['required', 'numeric', 'min:0'],
    'cost' => ['nullable', 'numeric', 'min:0'],
    'quantity' => ['nullable', 'integer', 'min:0'],
    'alert_qty' => ['nullable', 'integer', 'min:0'],
    'discount' => ['nullable', 'numeric', 'min:0', 'max:100'],
    'active' => ['nullable', 'boolean'],
    'unit' => ['nullable', 'in:piece,box'],
];
$attrs = ['name' => 'الاسم', 'price' => 'السعر', 'cost' => 'التكلفة', 'quantity' => 'الكمية', 'alert_qty' => 'حدّ التنبيه', 'discount' => 'الخصم'];
$gen = function () use ($pick, $rnd) {
    $num = fn () => $pick(['', '12', '12.5', '-3', 'abc', '١٢٫٥', '٣', '1e3', ' 7 ', '0', '100.001', '٠٫٥٠٠', null]);
    $d = [];
    foreach (['name', 'name_en', 'price', 'cost', 'quantity', 'alert_qty', 'discount', 'active', 'unit'] as $k) {
        if (mt_rand(0, 9) === 0) {
            continue; // الحقل غائب
        }
        $d[$k] = match ($k) {
            'name', 'name_en' => $pick(['', 'وردة', str_repeat('م', mt_rand(250, 260)), '  ', null, 'x']),
            'active' => $pick([true, false, 1, 0, '1', '0', 'yes', 'true', 2]),
            'unit' => $pick(['piece', 'box', 'kg', '']),
            default => $num(),
        };
    }

    return $d;
};
$V['validation'] = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    for ($i = 0; $i < 800; $i++) {
        $data = $gen();
        $req = Request::create('/x', 'POST', $data);
        // ما يمرّ به الطلب قبل التحقّق: الوسيطان TrimStrings/ConvertEmptyStringsToNull ثمّ NormalizeNumbers
        foreach ([\Illuminate\Foundation\Http\Middleware\TrimStrings::class, \Illuminate\Foundation\Http\Middleware\ConvertEmptyStringsToNull::class] as $mw) {
            $req = app($mw)->handle($req, fn ($r) => $r) ?? $req;
        }
        (new NormalizeNumbers)->handle($req, fn ($r) => $r);
        $input = $req->all();
        $v = Validator::make($input, $rules, [], $attrs);
        $V['validation'][] = [$loc, $data, $input, $v->fails() ? $v->errors()->messages() : []];
    }
}

// 6) تطبيع الأرقام: ما تفعله NormalizeNumbers بقيمٍ عربيّة ومحايدة
$V['numerals'] = [];
foreach (['١٢٣', '٠٫٥٠٠', '١٢٬٥٠٠٫٧٥', 'abc١٢', '۱۲۳', '', '١٢ ٣', '12', '٣٫١٤'] as $s) {
    foreach (['price', 'quantity', 'name', 'password', 'wastage_percent', 'sku'] as $k) {
        $req = Request::create('/x', 'POST', [$k => $s]);
        (new NormalizeNumbers)->handle($req, fn ($r) => $r);
        $V['numerals'][] = [$k, $s, $req->all()[$k] ?? null];
    }
}

// ثوابت: النصوص كما يقولها Laravel بالعربيّة والإنجليزيّة
$M = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    $M[$loc] = [
        'out' => __('نفد المخزون'), 'low' => __('منخفض'), 'ok' => __('متوفر'), 'untracked' => __('غير مرتبط بالمخزون'),
        'all_branches' => __('كل الفروع'),
    ];
}
// قوالب رسائل التحقّق كما تخرج من Laravel (لا تُكتب باليد في Node)
$T = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    foreach (['required', 'string', 'numeric', 'integer', 'boolean', 'in', 'min.numeric', 'min.string', 'max.numeric', 'max.string'] as $k) {
        $T[$loc][$k] = trans("validation.$k");
    }
}
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    $T[$loc]['attributes'] = (array) trans('validation.attributes');
}
$ACCESS = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    $ACCESS[$loc] = [
        'section' => __('ليس لديك صلاحية للوصول إلى قسم «:section».'),
        'page' => __('ليس لديك صلاحية الوصول إلى هذه الصفحة.'),
        'action' => __('ليس لديك صلاحية لهذا الإجراء.'),
        'subscription_expired' => \App\Support\Tenancy::message(\App\Support\Tenancy::SUBSCRIPTION_EXPIRED),
        'maintenance' => __('النظام في وضع الصيانة مؤقّتًا. سنعود بعد قليل.'),
    ];
}
@mkdir(__DIR__.'/data');
file_put_contents(__DIR__.'/data/constants.json', json_encode([
    'MESSAGES' => $M, 'VALIDATION' => $T, 'STATUS' => ['out' => Product::statusFor(0, 1), 'low' => Product::statusFor(1, 5), 'ok' => Product::statusFor(9, 5), 'untracked' => Product::UNTRACKED ?? null],
    'PLAN' => ['KEYS' => \App\Support\PlanFeatures::keys(), 'ENTERPRISE' => \App\Support\PlanFeatures::ENTERPRISE, 'POS' => \App\Support\Addons\Catalog::POS],
    'CATEGORY_COLORS' => (new ReflectionClassConstant(\App\Support\Demo::class, 'CATEGORY_COLORS'))->getValue(),
    'WEBSITE_SOLD_OUT_BUSINESSES' => array_map('intval', (array) config('storefront.website_sold_out_businesses', [])),
    'REASONS' => \App\Models\StockAdjustment::REASONS,
    'RANGES' => \App\Support\Demo::RANGES,
    'CHART_KEYS' => collect(\App\Support\Ledger::DEFAULT_CHART)->flatMap(fn ($g) => collect($g[5])->pluck(4))->filter()->values()->all(),
    'RULES' => $rules, 'ATTRIBUTES' => $attrs, 'ACCESS' => $ACCESS,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
// lang/en.json لم يعد يُنسخ هنا: يجهّزه server/scripts/prepare-lang.mjs ضمن البناء (كان غيابه يُسقط الصفحات الإنجليزيّة بـ500 على جهاز نظيف)
file_put_contents(__DIR__.'/data/vectors.json', json_encode($V, JSON_UNESCAPED_UNICODE));
echo 't5 oracle: '.collect($V)->map(fn ($x) => count($x))->toJson()."\n";
