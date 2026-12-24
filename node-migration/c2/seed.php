<?php

// C2 بند ٢ — بيانات اصطناعيّة غنيّة للتقارير، في القاعدة المعزولة وحدها. لا شيء منها من تاجرٍ حقيقيّ.
//
// الكتابة كلُّها عبر Laravel نفسه: مساراته الحقيقيّة داخل العمليّة (الصندوق، الفواتير، التحصيل، المشتريات، المخزون، البوتيك…) والزمنُ مُسافَرٌ به
// (Carbon::setTestNow)، فالقيودُ والحركاتُ حقيقيّة. لا صفَّ دفترٍ يُدرَج باليد. البياناتُ الأمّ (أصناف، أقسام، كوبونات…) بالنماذج.
//
//   متجر 1 (متجر أ): ثلاثة فروع، بوتيك، ضريبةٌ انطفأت ثمّ قامت، سنتان من التاريخ، حدودُ شهرٍ وسنةٍ ومنتصفِ ليل.
//   متجر 2 (متجر ب): بلا ضريبة، قليلُ الحركة — للعزل، وفيه بياناتٌ «قديمة» مباشرةٌ في الحالات التي لا يكتبها بابٌ اليوم (سندُ نقلٍ قديم).
//   متجر «كبير»: DemoStore (مولّد Laravel نفسه) — أكثر من 500 صفّ في تقاريره (اختبار السقف).
//
// يُشغَّل مرّةً على قاعدةٍ نظيفة (c2/db.sh seed يأخذ لقطةً ويعيدها).
putenv('INERTIA_DEVTOOLS_ENABLED=false'); $_ENV['INERTIA_DEVTOOLS_ENABLED'] = $_SERVER['INERTIA_DEVTOOLS_ENABLED'] = 'false'; // كما في servers.sh: فهرسُ الأداة يكبر مع كلّ بذر حتّى تنفد الذاكرة
require dirname(__DIR__).'/t4/boot.php';

use App\Models\{Addon, BankAccount, BankStatementLine, Boutique, BoutiqueSettlement, Branch, BranchStock, BranchTransfer, BranchSupplyRequest, Business, Category, Coupon, Currency, Customer, CustomerInvoice, CustomerPayment, Expense, FixedAsset, GoodsReceiptNote, Order, OrderItem, PayrollRun, Product, PurchaseOrder, Season, Setting, StockTransfer, Supplier, SupplierInvoice, User};
use App\Support\{AccountingPolicies, CustomerInvoices, DemoStore, Demo, Ledger};
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\{Auth, Cache, DB};

if (Product::where('sku', 'like', 'C2-%')->exists()) { fwrite(STDERR, "c2 seed: القاعدة مبذورة من قبل\n"); exit(3); }
config(['session.driver' => 'array', 'cache.default' => 'array', 'app.debug' => true]);
Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']);
$http = app(Illuminate\Contracts\Http\Kernel::class);
mt_srand(20261223);

$stats = []; $refused = [];
$now0 = Carbon::now();
$at = function (string|Carbon $when) { Carbon::setTestNow(is_string($when) ? Carbon::parse($when) : $when); };
/** طلبٌ حقيقيّ داخل العمليّة؛ الرفضُ يُسجَّل ويُعرض في آخر التشغيل ($must يوقف) */
$call = function (User $u, string $method, string $uri, array $data = [], bool $must = true, array $session = []) use ($http, &$stats, &$refused) {
    Cache::flush();
    app()->forgetScopedInstances();
    Auth::guard('web')->setUser($u->fresh());
    $json = str_starts_with($uri, '/pos');
    $r = Request::create($uri, $method, $data, [], [], ['HTTP_ACCEPT' => $json ? 'application/json' : 'text/html', 'HTTP_REFERER' => config('app.url').'/admin/app', 'REMOTE_ADDR' => '127.0.0.1']);
    $s = app('session')->driver(); $s->flush(); $s->start(); foreach ($session as $k => $v) { $s->put($k, $v); }
    $res = $http->handle($r);
    $errors = $s->get('errors'); $toast = $s->get('toast');
    $key = $method.' '.preg_replace('/\d+/', '#', $uri);
    $bad = $res->getStatusCode() >= 400 || $errors || (is_array($toast) && ($toast['type'] ?? '') === 'danger');
    $stats[$key][$bad ? 'refused' : 'ok'] = ($stats[$key][$bad ? 'refused' : 'ok'] ?? 0) + 1;
    if ($bad) {
        $why = $errors ? json_encode(is_array($errors) ? $errors : $errors->getBag('default')->all(), JSON_UNESCAPED_UNICODE) : ($toast['msg'] ?? mb_substr(strip_tags((string) $res->getContent()), 0, 300));
        $refused[] = [Carbon::now()->toDateTimeString(), $key, $res->getStatusCode(), $why, isset($res->exception) ? get_class($res->exception).': '.$res->exception->getMessage().' @'.$res->exception->getFile().':'.$res->exception->getLine() : ''];
        if ($must) { fwrite(STDERR, 'REFUSED '.json_encode(end($refused), JSON_UNESCAPED_UNICODE)."\n"); exit(1); }
    }
    return $res;
};

$user = fn (string $k) => User::where('email', $k.'@poc.test')->firstOrFail();
$owner = $user('admin_a'); $cashier = $user('cashier_a'); $sales = $user('sales_a'); $manager = $user('manager_a'); $keeper = $user('inventory_a');
$ownerB = $user('admin_b'); $cashierB = $user('cashier_b');
$A = Business::findOrFail(1); $B = Business::findOrFail(2);
DB::table('businesses')->whereIn('id', [1, 2])->update(['starts_at' => '2024-06-01', 'ends_at' => $now0->copy()->addYear()->toDateString(), 'created_at' => '2024-06-01 10:00:00']);
DB::table('businesses')->where('id', 1)->update(['boutiques_enabled' => true]);
$A->refresh();

$at('2024-12-01 09:00:00');
$set = fn (int $bid, array $kv) => array_map(fn ($k, $v) => Setting::updateOrCreate(['business_id' => $bid, 'key' => $k], ['value' => $v]), array_keys($kv), $kv);
$set(1, ['vat_enabled' => '1', 'vat_rate' => '5', 'vat_number' => 'OM1100000001', 'pay_credit' => '1', 'pay_bank_transfer' => '1', 'pay_card' => '1']);
// باقةٌ فيها ميزات المؤسّسات كلّها لمتجر أ؛ متجر ب يبقى على باقته (ميزات المؤسّسات مقفلة عليه)
$plan = App\Models\Plan::create(['name' => 'باقة C2 للمؤسّسات', 'code' => 'c2-ent', 'monthly_price' => 0, 'yearly_price' => 0, 'max_branches' => 9, 'max_employees' => 50, 'max_products' => 1000, 'features' => [], 'capabilities' => array_keys(App\Support\PlanFeatures::CAPABILITIES), 'color' => 'primary', 'is_popular' => false]);
DB::table('businesses')->where('id', 1)->update(['plan_id' => $plan->id]); $A->refresh();
// باقةٌ بلا «التقارير المتقدّمة» — يضع عليها c2/http.mjs متجر ب لحظةَ اختبار رفض التصدير ثمّ يعيده
$basic = $plan->replicate(); $basic->forceFill(['name' => 'باقة C2 الأساسيّة', 'code' => 'c2-basic', 'capabilities' => array_values(array_diff(array_keys(App\Support\PlanFeatures::CAPABILITIES), ['reports_advanced']))])->save();
$set(2, ['vat_enabled' => '0', 'pay_credit' => '1', 'pay_bank_transfer' => '1', 'pay_card' => '1']);
foreach ([1, 2] as $bid) {
    Ledger::ensureSystemAccounts($bid);
    Currency::firstOrCreate(['business_id' => $bid, 'code' => 'OMR'], ['name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
}
Currency::firstOrCreate(['business_id' => 1, 'code' => 'USD'], ['name' => 'دولار أمريكي', 'symbol' => '$', 'rate' => 0.385, 'is_base' => false, 'active' => true]);
$main = Branch::where('business_id', 1)->orderBy('id')->first(); $second = Branch::where('business_id', 1)->orderBy('id')->skip(1)->first();
$third = Branch::create(['business_id' => 1, 'name' => 'فرع C2 صحار', 'phone' => '90003', 'address' => 'عنوان اصطناعي']);
$mainB = Branch::where('business_id', 2)->orderBy('id')->first(); $secondB = Branch::where('business_id', 2)->orderBy('id')->skip(1)->first();

// ───── أقسام وأصناف (بعضها بأسماء إنجليزيّة وبعضها يترجمه Lexicon وبعضها لا يُترجَم) ─────
$cat = fn (int $bid, string $ar, ?string $en) => Category::create(['business_id' => $bid, 'name' => $ar, 'name_en' => $en]);
$cats = [$cat(1, 'باقات ورد', null), $cat(1, 'هدايا', 'Gifts & More'), $cat(1, 'شموع', null), $cat(1, 'قسم زحل', null), $cat(1, 'عطور', 'عطور')];
$catB = $cat(2, 'ورد متجر ب', null);
$P = []; // [sku, اسم, en, سعر, كلفة, كمّيّة, حدّ, ضريبة, خصم, قسم, زيادة]
foreach ([
    ['ROSE', 'باقة ورد أحمر', 'Red rose bouquet', '12.500', '5.111', 4000, 50, null, 0, 0, []],
    ['BAISA', 'شريط ساتان', null, '0.335', '0.111', 9000, 100, null, 0, 1, []],
    ['CANDLE', 'شمعة معطّرة', 'Scented candle', '3.333', '1.667', 3000, 3000, null, 0, 2, []],   // على حدّه تمامًا
    ['DISC', 'صندوق هدايا فاخر', 'Luxury gift box', '24.995', '13.337', 1500, 1600, null, 15, 1, []], // تحت الحدّ
    ['TEN', 'عطر عود', 'Oud perfume', '45.750', '22.125', 900, 10, 10, 0, 4, []],
    ['EXEMPT', 'بطاقة تهنئة', null, '0.500', '0.200', 5000, 0, 0, 0, 1, []],
    ['SERVICE', 'خدمة تنسيق', 'Arrangement service', '7.000', '0', 0, 5, null, 0, null, ['tracks_stock' => false]],
    ['NOCOST', 'مزهرية بلا كلفة', null, '9.999', '0', 800, 5, null, 0, 3, []],
    ['STEM', 'ساق جوري', null, '1.200', '0.450', 20000, 200, null, 0, 0, []],
    ['TIE1', 'صنف متعادل', 'Tie', '2.000', '1.000', 500, 5, null, 0, 3, []],
    ['TIE2', 'صنف متعادل', 'Tie', '2.000', '1.000', 500, 5, null, 0, 3, []],
    ['IDLE', 'صنف لم يُبع "اقتباس", فاصلة', 'Never sold, "quoted"', '5.000', '2.500', 40, 50, null, 0, null, []],
    ['ZERO', 'صنف نفد', null, '6.000', '3.000', 0, 4, null, 0, 2, []],
] as [$sku, $name, $en, $price, $cost, $qty, $alert, $tax, $disc, $ci, $extra]) {
    $P[$sku] = Product::create(['business_id' => 1, 'sku' => 'C2-'.$sku, 'name' => $name, 'name_en' => $en, 'price' => $price, 'cost' => $cost, 'quantity' => $qty, 'alert_qty' => $alert, 'tax' => $tax, 'discount' => $disc, 'category_id' => $ci === null ? null : $cats[$ci]->id, 'active' => true, 'published' => true, 'pos_enabled' => true] + $extra);
    if (($extra['tracks_stock'] ?? true) && $sku !== 'IDLE') { // IDLE بلا توزيع: الرصيد للفرع الأوّل بالقاعدة
        foreach ([[$main, intdiv($qty, 2)], [$second, intdiv($qty, 4)], [$third, $qty - intdiv($qty, 2) - intdiv($qty, 4)]] as [$b, $q]) { BranchStock::create(['business_id' => 1, 'branch_id' => $b->id, 'product_id' => $P[$sku]->id, 'quantity' => $q]); }
    }
}
// وصفة: كلّ مزهريّة تستهلك ثلاث سيقان وباقةٌ تستهلك شمعة — «الهالك مقابل الاستهلاك» يقرؤها
foreach ([['NOCOST', 'STEM', 3], ['TIE1', 'CANDLE', 1]] as [$own, $comp, $q]) { DB::table('recipe_items')->insert(['business_id' => 1, 'product_id' => $P[$own]->id, 'component_product_id' => $P[$comp]->id, 'quantity' => $q, 'created_at' => now(), 'updated_at' => now()]); }
// فرعٌ وصنفٌ لهما تاريخٌ ورصيد ثمّ يُحذفان (حذفًا ناعمًا) في آخر البذور؛ وصنفان بسعرٍ واحد للتعادل في «الأكثر مبيعًا»
$ghostBranch = Branch::create(['business_id' => 1, 'name' => 'فرع C2 سيُحذف', 'phone' => '90004', 'address' => 'عنوان اصطناعي']);
$P['GHOST'] = Product::create(['business_id' => 1, 'sku' => 'C2-GHOST', 'name' => 'صنف سيُحذف', 'name_en' => 'Deleted product', 'price' => '8.250', 'cost' => '3.125', 'quantity' => 300, 'alert_qty' => 400, 'category_id' => $cats[0]->id, 'active' => true, 'published' => true, 'pos_enabled' => true]);
foreach ([[$main, 100], [$ghostBranch, 200]] as [$b, $q]) { BranchStock::create(['business_id' => 1, 'branch_id' => $b->id, 'product_id' => $P['GHOST']->id, 'quantity' => $q]); }
BranchStock::create(['business_id' => 1, 'branch_id' => $ghostBranch->id, 'product_id' => $P['ROSE']->id, 'quantity' => 500]); $P['ROSE']->increment('quantity', 500);
$PB = [];
foreach ([['B1', 'ورد متجر ب', '10.000', '4.000', 900], ['B2', 'شمعة ب', '2.250', '1.125', 900]] as [$sku, $name, $price, $cost, $qty]) {
    $PB[$sku] = Product::create(['business_id' => 2, 'sku' => 'C2-'.$sku, 'name' => $name, 'price' => $price, 'cost' => $cost, 'quantity' => $qty, 'alert_qty' => 3, 'category_id' => $catB->id, 'active' => true, 'published' => true, 'pos_enabled' => true]);
    foreach ([$mainB, $secondB] as $b) { BranchStock::create(['business_id' => 2, 'branch_id' => $b->id, 'product_id' => $PB[$sku]->id, 'quantity' => 450]); }
}
// بوتيك: صنفان أمانةً (القيمة لا تُعدّ في مال المحلّ)
$lama = Boutique::create(['business_id' => 1, 'name' => 'بوتيك لمى', 'name_en' => 'Lama Boutique', 'commission_rate' => 12.5, 'active' => true]);
$noor = Boutique::create(['business_id' => 1, 'name' => 'بوتيك نور', 'commission_rate' => 20, 'active' => true]);
foreach ([['BAG', 'حقيبة لمى', '50.000', $lama], ['SCARF', 'وشاح نور', '18.750', $noor]] as [$sku, $name, $price, $bt]) {
    $P[$sku] = Product::create(['business_id' => 1, 'sku' => 'C2-'.$sku, 'name' => $name, 'price' => $price, 'cost' => '0', 'quantity' => 600, 'alert_qty' => 2, 'category_id' => $cats[1]->id, 'active' => true, 'published' => true, 'pos_enabled' => true, 'boutique_id' => $bt->id]);
    foreach ([[$main, 300], [$second, 200], [$third, 100]] as [$b, $q]) { BranchStock::create(['business_id' => 1, 'branch_id' => $b->id, 'product_id' => $P[$sku]->id, 'quantity' => $q]); }
}
$addons = [
    'WRAP' => Addon::create(['business_id' => 1, 'name' => 'تغليف فاخر', 'name_en' => 'Premium wrap', 'price' => '1.250', 'active' => true, 'inventory_product_id' => $P['STEM']->id, 'inventory_quantity' => 1]),
    'CARD' => Addon::create(['business_id' => 1, 'name' => 'بطاقة إهداء', 'price' => '0.750', 'active' => true]),
];
foreach (['ROSE', 'DISC'] as $sku) { foreach ($addons as $a) { DB::table('product_addons')->insert(['business_id' => 1, 'product_id' => $P[$sku]->id, 'addon_id' => $a->id, 'created_at' => now(), 'updated_at' => now()]); } }

$coupon = fn (int $bid, array $r) => Coupon::create(['business_id' => $bid] + array_combine(['code', 'type', 'value', 'min_order', 'max_uses', 'used_count', 'expires_at', 'active'], $r));
$coupon(1, ['C2PCT33', 'نسبة', '33.333', 0, null, 0, null, true]); $coupon(1, ['C2FIX', 'مبلغ', '1.505', 0, null, 0, null, true]);
$coupon(1, ['C2OFF', 'نسبة', '10', 0, null, 0, null, false]); $coupon(1, ['C2AAA', 'نسبة', '7.5', 0, null, 0, null, true]); $coupon(2, ['C2PCT33', 'نسبة', '20', 0, null, 0, null, true]);

$cust = fn (int $bid, string $n, ?string $phone, bool $credit = false) => Customer::create(['business_id' => $bid, 'name' => $n, 'phone' => $phone, 'language' => 'ar', 'allow_credit_sales' => $credit]);
$C = ['hotel' => $cust(1, 'فندق الواحة', '92110001', true), 'ministry' => $cust(1, 'وزارة اصطناعيّة', '92110002', true), 'salem' => $cust(1, 'سالم (تجريبي)', '92110003'), 'sara' => $cust(1, 'Sara Test', '92110004'), 'gone' => $cust(1, 'عميل حُذف', '92110005', true), 'renamed' => $cust(1, 'اسم قديم', '92110006')];
$CB = $cust(2, 'عميل متجر ب', '92110001', true);
$sup = fn (int $bid, string $n) => Supplier::create(['business_id' => $bid, 'name' => $n, 'phone' => '9333000'.$bid, 'contact_person' => 'شخص اصطناعي']);
$S = [$sup(1, 'مورّد الورود'), $sup(1, 'مورّد الهدايا'), $sup(1, 'مورّد بلا أوامر')]; $SB = $sup(2, 'مورّد ب');
$season = fn (array $a) => Season::create(['business_id' => 1, 'active' => true, 'show_in_pos' => true, 'show_on_website' => false, 'repeats' => false, 'calendar' => 'gregorian'] + $a);
$seasons = [
    'val' => $season(['name' => 'عيد الحب', 'name_en' => 'Valentine', 'starts_at' => '2025-02-01', 'ends_at' => '2025-02-20']),
    'ram' => $season(['name' => 'رمضان', 'starts_at' => '2025-03-01', 'ends_at' => '2025-03-29', 'repeats' => true, 'calendar' => 'hijri']),
    'nat' => $season(['name' => 'العيد الوطني', 'starts_at' => '2025-11-15', 'ends_at' => '2025-11-30', 'repeats' => true]),
    'ny' => $season(['name' => 'رأس السنة', 'name_en' => 'New Year', 'starts_at' => '2024-12-20', 'ends_at' => '2025-01-10', 'repeats' => true]),
    'off' => $season(['name' => 'موسم موقوف', 'starts_at' => '2025-06-01', 'ends_at' => '2025-06-30', 'active' => false]),
    'soon' => $season(['name' => 'موسم قادم', 'starts_at' => $now0->copy()->addDays(20)->toDateString(), 'ends_at' => $now0->copy()->addDays(40)->toDateString()]),
];
foreach ($seasons as $s) { $s->products()->attach([$P['ROSE']->id, $P['CANDLE']->id]); }

$call($owner, 'POST', '/admin/purchases/settings/bill-mode', ['mode' => 'direct', 'confirm' => 1]);
// رصيدٌ بنكيّ وحسابان
$call($owner, 'POST', '/admin/finance/banks', ['bank_name' => 'بنك اصطناعي', 'opening_balance' => 5000, 'opening_date' => '2024-12-01']);
$call($owner, 'POST', '/admin/finance/journal', ['entry_date' => '2024-12-01', 'description' => 'رأس مال اصطناعي', 'lines' => [
    ['account_id' => Ledger::account(1, 'cash')->id, 'debit' => 20000, 'credit' => 0], ['account_id' => Ledger::account(1, 'capital')->id, 'debit' => 0, 'credit' => 20000]]]);
$bank = BankAccount::where('business_id', 1)->first();
$call($ownerB, 'POST', '/admin/finance/journal', ['entry_date' => '2024-12-01', 'description' => 'رأس مال اصطناعي', 'lines' => [
    ['account_id' => Ledger::account(2, 'cash')->id, 'debit' => 9000, 'credit' => 0], ['account_id' => Ledger::account(2, 'capital')->id, 'debit' => 0, 'credit' => 9000]]]);

// ───── البيع عبر الصندوق ─────
$n = 0; // عدّادُ مفاتيح البيع (client_uuid): لا يُعاد استعمال الاسم في حلقة
$sell = function (User $u, Branch $b, string $when, array $lines, string $method = 'نقدي', array $extra = [], bool $must = true) use ($call, $at, &$n) {
    $at($when);
    $items = array_map(function ($l) { [$p, $q] = $l; return array_merge(['id' => $p->id, 'name' => $p->name, 'qty' => $q], $l[2] ?? []); }, $lines);
    $body = ['items' => $items, 'payment_method' => $method, 'client_uuid' => 'c2-'.(++$n)] + $extra;
    $res = $call($u, 'POST', '/pos/checkout', $body, $must, ['current_branch' => $b->id]);
    // الشاشةُ ترسل الإجماليّ الذي تعرضه؛ على نصف البيسة يردّه الخادم بالصحيح فيُؤكَّد كما يفعل البائع
    if ($res->getStatusCode() === 422 && preg_match('/والصحيح ([\d,.]+)/u', (string) (json_decode($res->getContent(), true)['message'] ?? ''), $m)) { $res = $call($u, 'POST', '/pos/checkout', ['expected_total' => (float) str_replace(',', '', rtrim($m[1], '.'))] + $body, $must, ['current_branch' => $b->id]); }
    return $res->getStatusCode() < 400 ? Order::where('business_id', $u->business_id)->where('is_held', false)->latest('id')->first() : null;
};
// موظّفٌ ترك العمل وله بيع، وهدفٌ شهريّ، وعميلٌ حُذف كان راكدًا ورقمُه ناقص، والعميلُ النقديّ العامّ بلا رقم، ومهلةُ ركودٍ لمتجر أ وحده
$leaver = User::create(['business_id' => 1, 'name' => 'موظّف غادر', 'email' => 'c2-left@poc.test', 'password' => 'x', 'role' => 'cashier', 'status' => 'نشط']);
DB::table('users')->whereIn('id', [$owner->id, $cashier->id])->update(['monthly_target' => 333.333]);
$C['stale'] = $cust(1, 'عميل راكد حُذف', '9211'); $cust(1, 'عميل نقدي', null); $set(1, ['dormant_customer_days' => '10']);
$sell($leaver, $main, '2025-03-10 11:00:00', [[$P['ROSE'], 40]], 'نقدي', ['customer_id' => $C['stale']->id], false); $sell($leaver, $main, $now0->copy()->startOfMonth()->addHours(11)->toDateTimeString(), [[$P['ROSE'], 60]], 'نقدي', [], false);
$sellers = [$cashier, $sales, $owner]; $branches = [$main, $second, $third]; $methods = ['نقدي', 'بطاقة', 'تحويل بنكي', 'نقدي'];
$skus = ['ROSE', 'BAISA', 'CANDLE', 'DISC', 'TEN', 'EXEMPT', 'SERVICE', 'NOCOST', 'STEM', 'TIE1', 'TIE2', 'BAG', 'SCARF'];
$people = [null, $C['salem'], $C['sara'], null, $C['renamed']];
$orders = [];
// أيّامٌ وساعاتٌ على الحدود: أوّل وآخر الشهر والسنة، ومنتصف ليل مسقط، ومنتصف ليل UTC (04:00 في مسقط)، وأوّل الأسبوع (الأحد)
$edges = ['2024-12-31 23:59:59', '2025-01-01 00:00:00', '2025-01-31 23:59:59', '2025-02-01 00:00:00', '2025-02-28 23:59:59', '2025-03-01 00:00:00', '2025-03-31 20:00:00', '2025-04-01 03:59:59', '2025-04-01 04:00:00', '2025-08-31 23:59:59', '2025-12-31 23:59:59', '2026-01-01 00:00:00', '2026-01-03 23:59:59', '2026-01-04 00:00:00', '2026-02-28 23:59:59', '2026-03-01 00:00:00'];
$dates = [];
for ($d = Carbon::parse('2024-12-05'); $d->lt($now0->copy()->startOfMonth()->subMonth()); $d->addDays(4)) { if ($d->format('Y-m') === '2025-09') { continue; } /* شهرٌ فارغ */ $dates[] = $d->format('Y-m-d').sprintf(' %02d:%02d:%02d', mt_rand(0, 23), mt_rand(0, 59), mt_rand(0, 59)); }
for ($d = $now0->copy()->startOfMonth()->subMonth(); $d->lte($now0); $d->addDay()) { $dates[] = $d->format('Y-m-d').sprintf(' %02d:%02d:00', mt_rand(8, 21), mt_rand(0, 59)); }
for ($h = 0; $h <= (int) $now0->format('H'); $h += 2) { $dates[] = $now0->format('Y-m-d').sprintf(' %02d:%02d:00', $h, $h === (int) $now0->format('H') ? 0 : 17); }
$dates = array_values(array_filter([...$dates, ...$edges], fn ($d) => Carbon::parse($d)->lte($now0)));
sort($dates);
$vatOff = fn (string $d) => $d >= '2025-06-01' && $d < '2025-08-01'; // شهران والضريبة مطفأة
$vatNow = true;
foreach ($dates as $i => $d) {
    if ($i === intdiv(count($dates), 2)) { $addons['WRAP']->update(['price' => '1.333']); $P['STEM']->update(['cost' => '0.467']); } // سعرٌ وكلفةٌ يتبدّلان في منتصف التاريخ: متوسّطٌ لا يقبل القسمة
    if ($vatOff($d) === $vatNow) { $vatNow = ! $vatNow; Setting::where('business_id', 1)->where('key', 'vat_enabled')->update(['value' => $vatNow ? '1' : '0']); }
    $lines = [];
    for ($k = 0; $k < 1 + $i % 4; $k++) { $sku = $skus[($i * 5 + $k * 3) % count($skus)]; $lines[] = [$P[$sku], 1 + ($i + $k) % 4]; }
    if ($i % 6 === 0) { $lines[] = [$P['ROSE'], 1, ['addons' => [['addon_id' => $addons['WRAP']->id, 'qty' => 2], ['addon_id' => $addons['CARD']->id, 'qty' => 1]]]]; }
    if ($i % 10 === 3) { $lines[] = [$addons['WRAP'], 1, ['id' => null, 'addon_id' => $addons['WRAP']->id]]; } // إضافةٌ بندًا مستقلًّا
    foreach ($seasons as $s) { if ($i % 2 === 0 && $s->isLive(Carbon::parse($d)->startOfDay()) && isset($lines[0])) { $lines[] = [$P['CANDLE'], 2, ['season_id' => $s->id]]; break; } }
    $extra = []; $c = $people[$i % count($people)];
    if (! $c && in_array($i % 9, [4, 7], true)) { $c = $C['salem']; }
    if ($c) { $extra += ['customer_id' => $c->id, 'customer' => $c->name]; }
    if ($i % 7 === 3) { $extra['coupon_code'] = ['C2PCT33', 'C2FIX'][$i % 2]; }
    if ($i % 9 === 4) { $extra += ['fulfillment_type' => 'delivery', 'delivery_fee' => 1.5, 'recipient_name' => 'مستلم', 'recipient_phone' => '92110099', 'delivery_address' => 'عنوان', 'scheduled_for' => Carbon::parse($d)->addDay()->format('Y-m-d H:i')]; }
    elseif ($i % 9 === 7) { $extra += ['fulfillment_type' => 'pickup', 'scheduled_for' => Carbon::parse($d)->addDay()->format('Y-m-d H:i')]; }
    $credit = $i % 11 === 5;
    if ($credit) { $extra = ['customer_id' => $C['hotel']->id, 'credit' => true, 'paid_now' => 0]; }
    $o = $sell($sellers[$i % 3], $branches[$i % 7 === 6 ? 2 : $i % 2], $d, $lines, $methods[$i % 4], $extra, false);
    if ($o) { $orders[] = $o->id; }
}
$stats['orders seeded'] = count($orders);
$at($now0);

// بيعُ الفرع والصنف اللذين سيُحذفان، وتعادلُ إيرادٍ في أسبوعٍ واحد، وبيعٌ على حدود الأسبوع
foreach (['2025-11-02 00:00:00', '2025-11-05 10:00:00', '2025-11-09 00:00:00', $now0->copy()->startOfMonth()->addHours(10)->toDateTimeString()] as $k => $d) { $sell($owner, $ghostBranch, $d, [[$P['GHOST'], 1 + $k], [$P['ROSE'], 1]], 'نقدي', [], false); $sell($owner, $main, $d, [[$P['TIE1'], 1], [$P['GHOST'], 1], [$P['BAG'], 1]], 'بطاقة', [], false); }

// إضافتان بإيرادٍ واحد (التعادلُ يُكسر بالاسم)، وبيعٌ في آخر ثانيةٍ من يناير لصنفٍ له وصفة، وموسمٌ على صنفٍ لا كلفةَ له يومَ البيع
$at('2025-01-15 10:00:00'); foreach (['TA' => 'ب إضافة متعادلة', 'TB' => 'أ إضافة متعادلة'] as $k => $nm) { $addons[$k] = Addon::create(['business_id' => 1, 'name' => $nm, 'price' => '0.250', 'active' => true]); DB::table('product_addons')->insert(['business_id' => 1, 'product_id' => $P['ROSE']->id, 'addon_id' => $addons[$k]->id, 'created_at' => now(), 'updated_at' => now()]); }
$sell($owner, $main, '2025-01-15 11:00:00', [[$P['ROSE'], 1, ['addons' => [['addon_id' => $addons['TA']->id, 'qty' => 3], ['addon_id' => $addons['TB']->id, 'qty' => 3]]]]], 'نقدي', [], false);
$sell($owner, $main, '2025-01-31 23:59:59', [[$P['NOCOST'], 6]], 'نقدي', [], false);
$seasons['val']->products()->attach([$P['NOCOST']->id, $P['BAG']->id]); $sell($owner, $main, '2025-02-15 12:00:00', [[$P['BAG'], 3, ['season_id' => $seasons['val']->id]]], 'نقدي', [], false);  $sell($owner, $main, '2025-02-14 12:00:00', [[$P['NOCOST'], 2, ['season_id' => $seasons['val']->id]]], 'نقدي', [], false);

// ───── إلغاءٌ ومرتجعٌ جزئيّ (من شاشة المبيعات) ─────
foreach (Order::where('business_id', 1)->where('payment_status', 'مدفوع')->orderBy('id')->get() as $i => $o) {
    if ($i % 13 === 6) { $at($o->ordered_at->copy()->addDays(3)->min($now0)); $call($owner, 'DELETE', '/admin/orders/'.$o->number, ['reason' => 'اختبار'], false); }
    elseif ($i % 17 === 8) {
        $item = OrderItem::where('order_id', $o->id)->where('quantity', '>', 1)->whereNull('boutique_id')->first();
        if ($item) { $at($o->ordered_at->copy()->addMinutes(5)->min($o->ordered_at->copy()->endOfDay())); $call($owner, 'PUT', '/admin/orders/'.$o->number.'/items/'.$item->id, ['quantity' => $item->quantity - 1, 'reason' => 'أعاد قطعة'], false); }
    }
}

// ───── فواتير عملاء يدويّة: إصدار، تحصيل، إشعار دائن، إلغاء ─────
$invoice = function (Customer $c, Branch $b, string $day, array $items, ?User $u = null) use ($call, $at, $owner) {
    $at($day.' 11:00:00');
    $call($u ?? $owner, 'POST', '/admin/customer-invoices', ['customer_id' => $c->id, 'issued_at' => $day, 'issue' => true, 'payment_method' => 'آجل', 'branch_id' => $b->id, 'items' => array_map(fn ($i) => ['description' => $i[0], 'quantity' => $i[1], 'unit_price' => $i[2]] + ($i[3] ?? []), $items)], false);
    return CustomerInvoice::where('business_id', $c->business_id)->latest('id')->first();
};
$pay = function (CustomerInvoice $inv, float $amount, string $day, string $method = 'نقدي') use ($call, $at, $owner, $bank) {
    $at($day.' 13:00:00');
    $call($owner, 'POST', '/admin/customer-payments', ['request_key' => (string) Illuminate\Support\Str::uuid(), 'customer_id' => $inv->customer_id, 'customer_invoice_id' => $inv->id, 'amount' => $amount, 'method' => $method] + ($method === 'تحويل' ? ['bank_account_id' => $bank->id] : []), false);
    return CustomerPayment::where('business_id', $inv->business_id)->latest('id')->first();
};
$inv = [];
foreach (['2025-01-31', '2025-02-01', '2025-04-15', '2025-07-10', '2025-12-31', '2026-01-01', '2026-06-30', $now0->copy()->startOfMonth()->toDateString(), $now0->copy()->subDays(2)->toDateString(), $now0->toDateString()] as $k => $day) {
    $inv[] = $invoice($k % 3 === 2 ? $C['gone'] : ($k % 2 ? $C['hotel'] : $C['ministry']), $branches[$k % 3], $day, [['توريد زهور', 1 + $k, 33.335], ['تنسيق حفل', 1, 120.125]]);
}
foreach ($inv as $k => $v) { if ($v && $v->status === CustomerInvoice::ISSUED) {
    if ($k % 2 === 0) { $p = $pay($v, 25.5 + $k, Carbon::parse($v->issued_at)->addDays(2)->min($now0)->toDateString(), $k % 4 === 0 ? 'نقدي' : 'تحويل'); if ($k === 4 && $p) { $at(Carbon::parse($v->issued_at)->addDays(5)); $call($owner, 'POST', '/admin/customer-payments/'.$p->id.'/cancel', ['reason' => 'سُجّل خطأً'], false); } }
    if ($k === 1 || $k === 7) { $at(Carbon::parse($v->issued_at)->addDays(6)->min($now0)); $call($owner, 'POST', '/admin/customer-invoices/'.$v->id.'/credit-note', ['amount' => 10.5, 'tax_amount' => 0.5, 'reason' => 'تصحيح', 'basis' => App\Models\CustomerCreditNote::ERROR, 'token' => 'c2-cn-'.$k], false); }
    if ($k === 3) { $at(Carbon::parse($v->issued_at)->addDays(40)); $call($owner, 'POST', '/admin/customer-invoices/'.$v->id.'/cancel', ['reason' => 'خطأ'], false); }
} }
// وفاتورةٌ مولودةٌ من طلبٍ آجل (لا تُعدّ ثانيةً) وتحصيلُها
$creditOrder = Order::where('business_id', 1)->where('customer_id', $C['hotel']->id)->where('status', '!=', Order::CANCELLED)->orderBy('id')->first();
if ($creditOrder) { $at($creditOrder->ordered_at->copy()->addDay()); Auth::setUser($owner); try { $fo = CustomerInvoices::issue(CustomerInvoices::fromOrder($creditOrder, [], $owner->id), $owner->id); $pay($fo, 5.0, $creditOrder->ordered_at->copy()->addDays(4)->toDateString()); $stats['invoice from order']['ok'] = 1; } catch (Throwable $e) { $refused[] = ['', 'fromOrder', 0, $e->getMessage(), '']; } }
$invoice($CB, $mainB, '2026-01-10', [['توريد ب', 2, 50]], $ownerB); $invoice($CB, $mainB, $now0->toDateString(), [['توريد ب', 1, 77.777]], $ownerB);

// ───── مصروفات: مدفوع وآجل، بفرعٍ وبلا فرع وموزّعة ─────
$expense = function (User $u, string $day, array $e) use ($call, $at, $now0) { $at(Carbon::parse($day.' 12:00:00')->min($now0)); $call($u, 'POST', '/admin/expenses', $e + ['spent_at' => $day], false); return Expense::where('business_id', $u->business_id)->latest('id')->first(); };
for ($m = Carbon::parse('2024-12-01'), $k = 0; $m->lte($now0); $m->addMonth(), $k++) {
    if ($m->format('Y-m') === '2025-09') { continue; }
    $day = fn (int $d) => $m->copy()->day($d)->min($now0)->toDateString();
    $expense($owner, $day(1), ['type' => 'إيجار', 'amount' => 300.125, 'method' => 'تحويل بنكي', 'branch_id' => $main->id, 'description' => 'إيجار الشهر']);
    $expense($owner, $day(15), ['type' => 'تسويق', 'amount' => 20.005 + $k, 'method' => 'نقدي', 'description' => 'إعلان, "ممول"']);
    if ($k % 3 === 0) { $expense($owner, $m->copy()->endOfMonth()->min($now0)->toDateString(), ['type' => 'كهرباء وماء', 'amount' => 45.333, 'method' => 'نقدي', 'branch_id' => $second->id, 'status' => 'غير مدفوع', 'due_date' => $m->copy()->endOfMonth()->addDays(20)->toDateString()]); }
    if ($k % 4 === 1) { $expense($owner, $day(20), ['type' => 'صيانة', 'amount' => 90, 'method' => 'نقدي', 'allocations' => [['branch_id' => $main->id, 'amount' => 50.5], ['branch_id' => $second->id, 'amount' => 39.5]]]); }
}
$expense($ownerB, '2026-01-05', ['type' => 'إيجار', 'amount' => 111, 'method' => 'نقدي']); $expense($ownerB, $now0->toDateString(), ['type' => 'تسويق', 'amount' => 9.999, 'method' => 'نقدي']);

// ───── مشتريات: أمر، استلام، سند مورّد (معتمد ومعلَّق ومرفوض وملغى)، سداد وعكسه ─────
foreach (['2025-01-20', '2025-05-31', '2025-07-15', '2025-12-30', '2026-04-01', $now0->copy()->startOfMonth()->addDay()->toDateString(), $now0->copy()->subDay()->toDateString()] as $k => $day) {
    $at($day.' 10:00:00');
    $call($owner, 'POST', '/admin/purchases', ['branch_id' => $branches[$k % 3]->id, 'supplier_id' => $S[$k % 2]->id, 'payment_method' => ['نقدي', 'آجل', 'تحويل بنكي'][$k % 3], 'ordered_at' => $day, 'form_token' => 'c2-po-'.$k, 'items' => [
        ['product_id' => $P['ROSE']->id, 'name' => $P['ROSE']->name, 'cost' => 5.25 + $k / 10, 'quantity' => 20], ['product_id' => $P['STEM']->id, 'name' => $P['STEM']->name, 'cost' => 0.455, 'quantity' => 100]]], false);
    $po = PurchaseOrder::where('business_id', 1)->latest('id')->first();
    if ($po && $k % 4 !== 3) { $at(Carbon::parse($day)->addDays(2)->setTime(9, 0)->min($now0)); $call($owner, 'POST', '/admin/purchases/'.$po->id.'/receive', [], false);
        foreach (GoodsReceiptNote::where('business_id', 1)->where('status', 'pending')->pluck('id') as $g) { $call($manager, 'POST', '/admin/inventory/receipts/'.$g.'/approve', [], false); } }
}
foreach (['2025-01-31', '2025-02-28', '2025-06-20', '2025-08-01', '2025-12-31', '2026-05-05', $now0->copy()->startOfMonth()->toDateString(), $now0->toDateString()] as $k => $day) {
    $at($day.' 14:00:00');
    $call($owner, 'POST', '/admin/purchases/invoices', ['supplier_id' => $S[$k % 2]->id, 'supplier_ref' => 'C2-SB-'.$k, 'issued_at' => $day, 'subtotal' => 100.105 + $k, 'tax' => round((100.105 + $k) * 0.05, 3), 'purchase_nature' => 'direct_nonstock'], false);
    $si = SupplierInvoice::where('business_id', 1)->latest('id')->first();
    if (! $si) { continue; }
    if ($k === 5) { continue; } // يبقى معلّقًا
    if ($k === 1) { $call($manager, 'POST', '/admin/purchases/invoices/'.$si->id.'/reject', ['reason' => 'مرفوض'], false); continue; }
    if ($k === 2) { Setting::where('business_id', 1)->where('key', 'vat_enabled')->update(['value' => '0']); } // اعتُمد والضريبة مطفأة
    $call($manager, 'POST', '/admin/purchases/invoices/'.$si->id.'/approve', [], false);
    Setting::where('business_id', 1)->where('key', 'vat_enabled')->update(['value' => '1']);
    if ($k % 2 === 0) { $call($owner, 'POST', '/admin/purchases/invoices/'.$si->id.'/pay', ['request_key' => 'c2-pay-'.$k, 'amount' => 40 + $k, 'paid_at' => $day, 'from' => $k % 4 === 0 ? 'cash' : 'bank'], false); }
    if ($k === 4) { $e = DB::table('transactions')->where('business_id', 1)->where('kind', App\Models\Transaction::SUPPLIER_PAYMENT)->orderByDesc('id')->value('journal_entry_id'); if ($e) { $call($owner, 'POST', "/admin/purchases/invoices/{$si->id}/payments/{$e}/reverse", ['reason' => 'خطأ'], false); } }
    if ($k === 3) { $at(Carbon::parse($day)->addDays(33)); $call($owner, 'POST', '/admin/purchases/invoices/'.$si->id.'/cancel', ['reason' => 'خطأ'], false); }
}

// سنداتٌ بفرعٍ وطبيعةٍ وموعدِ استحقاق، واثنان في يومٍ واحد، وفرعٌ حُذف بعدها، وسدادٌ من بنكين لا يحملان إلّا اسمَ الحساب أو لا اسمَ لهما
$plainBanks = []; foreach (['بنك بلا اسم أ', 'بنك بلا اسم ب'] as $name) { $at('2025-03-01 09:00:00'); $call($owner, 'POST', '/admin/finance/banks', ['bank_name' => $name, 'opening_balance' => 900, 'opening_date' => '2025-03-01'], false); $plainBanks[] = BankAccount::where('business_id', 1)->latest('id')->first(); }
foreach ([['2025-09-10', $main->id, 'direct_nonstock', '2025-09-20', 0], ['2025-09-10', $second->id, 'operating', null, 1], ['2025-10-05', $ghostBranch->id, 'operating', '2025-10-05', null], ['2026-02-10', $second->id, 'stock', '2099-01-01', null], ['2026-02-11', $main->id, 'direct_nonstock', $now0->toDateString(), null], ['2026-02-12', $main->id, 'operating', $now0->copy()->addDay()->toDateString(), 'all']] as $k => [$day, $branch, $nature, $due, $from]) {
    $at($day.' 15:00:00'); $call($owner, 'POST', '/admin/purchases/invoices', ['supplier_id' => $S[1]->id, 'supplier_ref' => 'C2-SN-'.$k, 'issued_at' => $day, 'due_at' => $due, 'subtotal' => 20.5 + $k, 'purchase_nature' => $nature, 'branch_id' => $branch, 'expense_type' => $nature === 'operating' ? 'إيجار' : null, 'product_id' => $nature === 'stock' ? $P['ROSE']->id : null], false);
    $si = SupplierInvoice::where('business_id', 1)->where('supplier_ref', 'C2-SN-'.$k)->first(); if (! $si) { continue; } $call($manager, 'POST', '/admin/purchases/invoices/'.$si->id.'/approve', [], false);
    if ($from !== null) { foreach ($from === 'all' ? [['cash', null, 10], ['bank', $plainBanks[0]->id, $si->fresh()->total - 10]] : [['bank', $plainBanks[$from]->id, 5]] as $j => [$f, $bk, $sum]) { $call($owner, 'POST', '/admin/purchases/invoices/'.$si->id.'/pay', ['request_key' => "c2-payn-$k-$j", 'amount' => $sum, 'paid_at' => $day, 'from' => $f, 'bank_account_id' => $bk], false); } }
}
// ومتجر ب بالطريقة الشهريّة: سندُ شهرٍ مضى مستحقّ، وسندُ هذا الشهر ضمن تسويته
$at('2025-08-01 09:00:00'); $call($ownerB, 'POST', '/admin/purchases/settings/bill-mode', ['mode' => 'monthly', 'confirm' => 1], false);
foreach (['2025-09-10', '2026-02-10', $now0->copy()->startOfMonth()->addDay()->toDateString()] as $k => $day) { $at(Carbon::parse($day.' 11:00:00')->min($now0)); $call($ownerB, 'POST', '/admin/purchases/invoices', ['supplier_id' => $SB->id, 'supplier_ref' => 'C2-BM-'.$k, 'issued_at' => $day, 'subtotal' => 31.5 + $k, 'purchase_nature' => 'operating', 'expense_type' => 'إيجار', 'branch_id' => $mainB->id, 'approve_now' => 1], false); }

// ───── مخزون: تلف وفقد وتصحيح وجرد، ونقلٌ بين الفروع بكلّ حالاته، وطلب تزويد ─────
foreach (['2025-01-15', '2025-03-31', '2025-10-31', '2026-01-01', '2026-08-08', $now0->copy()->startOfMonth()->toDateString(), $now0->copy()->subDays(3)->toDateString(), $now0->toDateString()] as $k => $day) {
    foreach ([['ROSE', -(2 + $k), 'تلف'], ['CANDLE', -1 - $k % 3, 'فقد'], ['STEM', $k % 2 ? 4 : -(6 + $k), $k % 2 ? 'تصحيح' : 'تلف'], ['EXEMPT', -5, 'إهداء'], ['TIE1', -2, 'تلف'], ['TIE2', -2, 'تلف']] as [$sku, $q, $why]) {
        $at(Carbon::parse($day.' 16:00:00')->min($now0)); $call($owner, 'POST', '/admin/inventory/adjustments', ['branch_id' => $branches[$k % 3]->id, 'product_id' => $P[$sku]->id, 'quantity_delta' => $q, 'reason' => $why, 'adjusted_at' => $day], false);
    }
    $b = $branches[$k % 2]; $book = fn (string $s) => (int) BranchStock::where('branch_id', $b->id)->where('product_id', $P[$s]->id)->value('quantity');
    $at(Carbon::parse($day.' 18:30:15')->min($now0)); $call($owner, 'POST', '/admin/inventory/stocktake', ['branch_id' => $b->id, 'counts' => [$P['DISC']->id => max(0, $book('DISC') - 1 - $k % 2), $P['BAISA']->id => $book('BAISA') + 3, $P['TEN']->id => $book('TEN')]], false);
}
$transfer = function (string $when, Branch $f, Branch $t, array $items, array $x = []) use ($call, $at, $owner, $now0) { $at(Carbon::parse($when)->min($now0)); $call($owner, 'POST', '/admin/inventory/transfers', ['from_branch_id' => $f->id, 'to_branch_id' => $t->id, 'items' => array_map(fn ($i) => ['product_id' => $i[0]->id, 'quantity' => $i[1]], $items)] + $x, false); return BranchTransfer::where('business_id', 1)->latest('id')->first(); };
$receive = function (?BranchTransfer $t, string $when, int $short = 0) use ($call, $at, $owner, $now0) { if (! $t) { return; } $at(Carbon::parse($when)->min($now0)); $q = []; foreach ($t->lines()->get() as $i => $l) { $q[$l->id] = max(0, $l->sent_qty - ($i === 0 ? $short : 0)); } $call($owner, 'POST', '/admin/inventory/transfers/'.$t->id.'/receive', ['quantities' => $q, 'notes' => 'اختبار'], false); };
$go = ['execute' => 1, 'self_approve' => 1];
$receive($transfer('2025-01-31 22:00:00', $main, $second, [[$P['ROSE'], 10], [$P['CANDLE'], 5]], $go), '2025-02-01 08:00:00');
$receive($transfer('2026-03-10 10:00:00', $second, $third, [[$P['STEM'], 40], [$P['ROSE'], 6]], $go), '2026-03-11 10:00:00', 7);
$receive($transfer($now0->copy()->subDays(4)->toDateTimeString(), $main, $third, [[$P['BAG'], 3]], $go), $now0->copy()->subDays(2)->toDateTimeString());
$transfer($now0->copy()->subDays(6)->toDateTimeString(), $main, $third, [[$P['TEN'], 4], [$P['ROSE'], 2]], $go);  // متأخّر في الطريق
$transfer($now0->copy()->subHours(2)->toDateTimeString(), $main, $second, [[$P['BAISA'], 9]], $go);
$transfer($now0->copy()->subHours(1)->toDateTimeString(), $main, $second, [[$P['BAISA'], 1]]);                  // بانتظار الموافقة
if ($t = $transfer('2026-05-01 09:00:00', $third, $main, [[$P['STEM'], 2]])) { $call($owner, 'POST', '/admin/inventory/transfers/'.$t->id.'/cancel', ['reason' => 'اختبار'], false); }
foreach ([1, 2] as $k) { $at($now0->copy()->subDays($k)); $call($owner, 'POST', '/admin/inventory/supply', ['branch_id' => $third->id, 'items' => [['product_id' => $P['ROSE']->id, 'quantity' => 5 * $k]]], false); }
if ($r = BranchSupplyRequest::where('business_id', 1)->orderBy('id')->first()) { $l = $r->lines()->first(); $call($owner, 'POST', '/admin/inventory/supply/'.$r->id.'/approve', ['self_approve' => 1, 'supply' => [$l->id => ['source_branch_id' => $main->id, 'quantity' => 3]]], false); }
// أسبوعٌ (2026-03-08 ← 14) فيه أكثرُ من نقلٍ مكتمل، واثنان على حدَّيه تمامًا؛ ومتأخّران وفرقان؛ وواحدٌ أُرسل قبل يومين بالضبط
foreach ([['2026-03-07 12:00:00', '2026-03-08 00:00:00'], ['2026-03-09 09:00:00', '2026-03-09 18:00:00'], ['2026-03-12 09:00:00', '2026-03-10 18:00:00'], ['2026-03-14 09:00:00', '2026-03-15 00:00:00']] as $k => [$go1, $got]) { $receive($transfer($go1, $main, $second, [[$P['STEM'], 5 + $k]], $go), $got); }
$transfer($now0->copy()->subDays(9)->toDateTimeString(), $second, $main, [[$P['STEM'], 8]], $go);
$receive($transfer('2026-02-20 10:00:00', $main, $second, [[$P['STEM'], 30]], $go), '2026-02-22 10:00:00', 4);
// عتباتُ رؤى الهالك بعينها: 5 ريالات، و25% عن المدّة السابقة، و40% لصنفٍ ولفرع — وتحتها بقليل (39.7%)
$W = []; foreach ([5, 2.5, 2.5, 0.1, 0.1] as $k => $cost) { $W[$k] = Product::create(['business_id' => 1, 'sku' => 'C2-W'.$k, 'name' => 'صنف هالك '.$k, 'price' => 6, 'cost' => $cost, 'quantity' => 2400, 'alert_qty' => 0, 'active' => true, 'published' => true]); foreach ($branches as $b) { BranchStock::create(['business_id' => 1, 'branch_id' => $b->id, 'product_id' => $W[$k]->id, 'quantity' => 800]); } }
foreach ([['2024-07-20', 0, 0, 1], ['2024-08-20', 0, 0, 4], ['2024-09-10', 0, 0, 2], ['2024-09-11', 1, 1, 3], ['2024-09-12', 2, 2, 3], ['2024-10-10', 0, 3, 397], ['2024-10-11', 1, 1, 12], ['2024-10-12', 2, 4, 303], ['2024-11-20', 0, 0, 1], ['2024-11-21', 1, 1, 2]] as [$day, $b, $w, $lost]) { $at($day.' 12:00:00'); $call($owner, 'POST', '/admin/inventory/adjustments', ['branch_id' => $branches[$b]->id, 'product_id' => $W[$w]->id, 'quantity_delta' => -$lost, 'reason' => 'تلف', 'adjusted_at' => $day], false); }
foreach (['2025-06-30', '2026-03-11'] as $day) { $at($day.' 17:00:00'); foreach ([['GHOST', -3], ['GHOST', -1]] as [$sku, $q]) { $call($owner, 'POST', '/admin/inventory/adjustments', ['branch_id' => $ghostBranch->id, 'product_id' => $P[$sku]->id, 'quantity_delta' => $q, 'reason' => 'تلف', 'adjusted_at' => $day], false); } $call($owner, 'POST', '/admin/inventory/stocktake', ['branch_id' => $ghostBranch->id, 'counts' => [$P['GHOST']->id => 150]], false); }
// نقلٌ قديم (قبل السندات): لا بابَ يكتبه اليوم — صفُّ النموذج نفسه بلا أثرٍ في الدفتر
foreach ([['TR-1', '2025-02-10 10:00:00', $main, $second, $P['ROSE']], ['TR-2', '2026-01-01 00:00:00', $second, $main, $P['CANDLE']]] as [$no, $when, $f, $t, $p]) { StockTransfer::create(['business_id' => 1, 'number' => $no, 'product_id' => $p->id, 'from_branch_id' => $f->id, 'to_branch_id' => $t->id, 'from_branch_name' => $f->name, 'to_branch_name' => $t->name, 'quantity' => 7, 'transferred_at' => $when]); }

// هالكٌ في آخر ثانيةٍ من الشهر، ونقلٌ أُرسل في لحظةٍ معلومة ولم يصل، وصفوفٌ قديمة بإشارةٍ معكوسة أو صفر (لا بابَ يكتبها اليوم)
$at('2025-01-31 23:59:59'); $call($owner, 'POST', '/admin/inventory/stocktake', ['branch_id' => $main->id, 'counts' => [$P['STEM']->id => max(0, (int) BranchStock::where('branch_id', $main->id)->where('product_id', $P['STEM']->id)->value('quantity') - 11)]], false);
$transfer('2026-05-10 10:00:00', $main, $third, [[$P['CANDLE'], 3]], $go);
foreach ([['C2-LEG1', 3, $P['GHOST'], '2025-04-04 10:00:00'], ['C2-LEG2', 0, $P['ROSE'], '2025-04-05 10:00:00'], ['C2-LEG3', 5, $P['ROSE'], '2025-04-03 10:00:00']] as [$no, $delta, $p, $when]) { App\Models\StockAdjustment::create(['business_id' => 1, 'branch_id' => $main->id, 'product_id' => $p->id, 'number' => $no, 'quantity_delta' => $delta, 'cost_at_time' => 1.5, 'reason' => 'هالك', 'notes' => 'صفّ قديم', 'created_by' => $owner->id, 'adjusted_at' => $when]); }
StockTransfer::create(['business_id' => 1, 'number' => 'TR-3', 'product_id' => $P['GHOST']->id, 'from_branch_id' => $main->id, 'to_branch_id' => $second->id, 'from_branch_name' => $main->name, 'to_branch_name' => $second->name, 'quantity' => 2, 'transferred_at' => '2025-02-11 10:00:00']);
$noor->update(['commission_rate' => 17.35]);
// ───── بوتيك: ورقةُ شهرٍ وسدادُها ─────
foreach (['2025-02', '2026-02', $now0->copy()->subMonth()->format('Y-m')] as $i => $period) {
    $at(Carbon::parse($period.'-01')->addMonth()->addDay()->setTime(9, 0)->min($now0));
    foreach ([$lama, $noor] as $bt) { $call($owner, 'POST', '/admin/products/boutiques/'.$bt->id.'/settle', ['period' => $period], false);
        $sheet = BoutiqueSettlement::where('business_id', 1)->latest('id')->first();
        if ($sheet?->expense_id && $i < 2 && $bt->is($lama)) { $at(Carbon::now()->addDays(3)); $call($owner, 'POST', '/admin/expenses/'.$sheet->expense_id.'/paid', ['method' => 'تحويل بنكي'], false); } }
}

// ───── أصولٌ وإهلاكٌ واستبعاد، ورواتب، وتحويلٌ بين الصندوق والبنك، وكشف بنك ─────
$at('2025-01-02 10:00:00');
$call($owner, 'POST', '/admin/finance/assets', ['name' => 'ثلاجة عرض', 'category' => 'أجهزة', 'purchased_at' => '2025-01-02', 'cost' => 1200, 'salvage_value' => 120, 'life_months' => 36], false);
$call($owner, 'POST', '/admin/finance/assets', ['name' => 'سيارة', 'category' => 'مركبات', 'purchased_at' => '2025-01-02', 'cost' => 3000, 'salvage_value' => 0, 'life_months' => 60], false);
for ($m = Carbon::parse('2025-01-31 20:00:00'); $m->lte($now0); $m = $m->copy()->startOfMonth()->addMonth()->endOfMonth()->setTime(20, 0)) {
    $at($m); $call($owner, 'POST', '/admin/finance/assets/depreciate', ['month' => $m->format('Y-m')], false);
    if ($m->format('Y-m') === '2026-02' && ($fa = FixedAsset::where('business_id', 1)->where('name', 'سيارة')->first())) { $call($owner, 'POST', '/admin/finance/assets/'.$fa->id.'/dispose', ['disposed_at' => $m->toDateString(), 'amount' => 500], false); }
}
DB::table('users')->whereIn('id', [$cashier->id, $sales->id])->update(['basic_salary' => 350, 'allowances' => 45.5]);
// مسيّران اعتُمدا ولم يُصرفا
foreach (['2026-03', '2026-04'] as $period) { $at($period.'-27 15:00:00'); $call($owner, 'POST', '/admin/payroll', ['period' => $period], false); if ($run = PayrollRun::where('business_id', 1)->latest('id')->first()) { $call($owner, 'POST', '/admin/payroll/'.$run->id.'/approve', [], false); } }
foreach (['2026-01', '2026-02', $now0->copy()->subMonth()->format('Y-m')] as $period) {
    $at(Carbon::parse($period.'-28 15:00:00')); $call($owner, 'POST', '/admin/payroll', ['period' => $period], false);
    if ($run = PayrollRun::where('business_id', 1)->latest('id')->first()) { $call($owner, 'POST', '/admin/payroll/'.$run->id.'/approve', [], false); $call($owner, 'POST', '/admin/payroll/'.$run->id.'/pay', ['lines' => $run->lines()->pluck('id')->all(), 'paid_at' => Carbon::now()->toDateString(), 'from' => 'cash'], false); }
}
foreach (['2025-02-03', '2026-01-01', $now0->toDateString()] as $day) { $at(Carbon::parse($day.' 10:10:00')->min($now0)); $call($owner, 'POST', '/admin/finance/transactions', ['kind' => 'cash_to_bank', 'amount' => 50.25], false); $call($owner, 'POST', '/admin/finance/transactions', ['kind' => 'bank_to_cash', 'amount' => 20], false); }
foreach ([['2025-01-31', 'إيداع', 'R1', '150.125', BankStatementLine::MATCHED], ['2025-02-01', 'رسوم', null, '-2.500', BankStatementLine::UNMATCHED], ['2026-01-01', 'تحويل', 'R3', '99.999', BankStatementLine::UNMATCHED], [$now0->toDateString(), 'إيداع اليوم', 'R4', '10', BankStatementLine::MATCHED], [$now0->copy()->startOfMonth()->toDateString(), 'إيداع', 'R5', '20.005', BankStatementLine::UNMATCHED]] as [$d, $t, $r, $a, $s]) { BankStatementLine::create(['business_id' => 1, 'bank_account_id' => $bank->id, 'date' => $d, 'description' => $t, 'reference' => $r, 'amount' => $a, 'match_status' => $s]); }

// الفواتيرُ التالية تأخذ أرقامَ طلباتٍ قائمة: ساعةُ الطلب لا تُنسب إلى فاتورةٍ برقمه (الوصلُ بالنوع لا بالرقم وحده)
$same = DB::table('orders')->where('business_id', 1)->where('id', '>', DB::table('customer_invoices')->max('id'))->whereRaw('extract(hour from ordered_at) > 0')->min('id'); if ($same) { DB::statement("select setval(pg_get_serial_sequence('customer_invoices', 'id'), ?, false)", [$same]); }
// متساوون في التاريخ: يفصلهم المعرّف
foreach ([1, 2] as $k) { $sell($owner, $main, $now0->copy()->subMinutes(30)->toDateTimeString(), [[$P['ROSE'], $k]], 'نقدي', ['customer_id' => $C['sara']->id], false); $invoice($C['ministry'], $main, $now0->copy()->subDays(1)->toDateString(), [['توريد متساوٍ '.$k, $k, 11.5]]); }
foreach ([1, 2] as $k) { BankStatementLine::create(['business_id' => 1, 'bank_account_id' => $bank->id, 'date' => '2025-02-01', 'description' => 'سطر متساوٍ '.$k, 'amount' => $k, 'match_status' => BankStatementLine::UNMATCHED]); $season(['name' => 'موسم متساوٍ '.$k, 'starts_at' => '2025-06-01', 'ends_at' => '2025-06-0'.(3 + $k)]);
    $at('2025-05-31 10:00:00'); $call($owner, 'POST', '/admin/purchases', ['branch_id' => $main->id, 'supplier_id' => $S[0]->id, 'payment_method' => 'نقدي', 'ordered_at' => '2025-05-31', 'form_token' => 'c2-po-eq'.$k, 'items' => [['product_id' => $P['STEM']->id, 'name' => 'ساق', 'cost' => 0.45, 'quantity' => $k]]], false); }

// ───── متجر ب: قليلٌ من كلّ شيء ─────
foreach (['2025-01-01 00:00:00', '2025-12-31 23:59:59', '2026-01-10 12:00:00', $now0->copy()->startOfMonth()->toDateTimeString(), $now0->copy()->subHour()->toDateTimeString()] as $k => $d) { $sell($cashierB, $k % 2 ? $secondB : $mainB, $d, [[$PB['B1'], 1 + $k], [$PB['B2'], 2]], $methods[$k % 4], $k === 2 ? ['coupon_code' => 'C2PCT33'] : [], false); }

// رصيدٌ دائن لعميلٍ بلا فواتير: قائمٌ، وملغى، وشيكٌ ارتدّ؛ وبيعٌ آجل أُلغيت فاتورتُه فبقي ذمّةً بلا فاتورة
$prepaid = function (float $sum, string $day, array $more = []) use ($call, $at, $owner, $C) { $at($day.' 12:00:00'); $call($owner, 'POST', '/admin/customer-payments', $more + ['request_key' => (string) Illuminate\Support\Str::uuid(), 'customer_id' => $C['salem']->id, 'amount' => $sum, 'method' => 'نقدي', 'confirm_new' => 1], false); return CustomerPayment::where('business_id', 1)->latest('id')->first(); };
$prepaid(40.25, '2026-04-20'); $dead = $prepaid(15, '2026-04-21'); $call($owner, 'POST', '/admin/customer-payments/'.$dead->id.'/cancel', ['reason' => 'خطأ'], false);
$cheque = $prepaid(22, '2026-04-22', ['method' => 'شيك', 'cheque_due_at' => '2026-05-22']); $at('2026-05-23 10:00:00'); $call($owner, 'POST', '/admin/finance/cheques/'.$cheque->id.'/bounce', ['reason' => 'بلا رصيد'], false);
foreach (DB::table('customer_invoice_orders as x')->join('customer_invoices as i', 'i.id', '=', 'x.customer_invoice_id')->join('orders as o', 'o.id', '=', 'x.order_id')->where('i.business_id', 1)->where('i.status', CustomerInvoice::ISSUED)->where('o.payment_status', 'غير مدفوع')->whereNotExists(fn ($q) => $q->selectRaw('1')->from('customer_payment_allocations as a')->whereColumn('a.customer_invoice_id', 'i.id'))->orderByDesc('i.id')->limit(2)->pluck('i.id') as $id) { $at($now0->copy()->subMinutes(20)); $call($owner, 'POST', '/admin/customer-invoices/'.$id.'/cancel', ['reason' => 'أُعيد إصدارها'], false); }
// بياناتٌ قديمة في متجر ب: باقٍ على طلبٍ من عمود balance_due، وعملاءُ على حدّ الشهر بالثانية
DB::table('orders')->where('id', DB::table('orders')->where('business_id', 2)->max('id'))->update(['customer_id' => Customer::where('business_id', 2)->min('id'), 'customer_name' => null]);
DB::table('orders')->where('id', DB::table('orders')->where('business_id', 2)->where('status', '!=', Order::CANCELLED)->min('id'))->update(['balance_due' => 3.525]);
foreach (['2026-02-01', '2026-03-01', '2026-03-01', '2026-04-01'] as $k => $day) { $c = Customer::create(['business_id' => 2, 'name' => 'عميل حدّ '.$k, 'phone' => '9355000'.$k]); $c->forceFill(['created_at' => $day.' 00:00:00'])->saveQuietly(); }

// يومٌ كلُّ بيعه بلا ثمن، وصنفٌ بيع بكلفةٍ صفرٍ مكتوبة ثمّ كُتبت كلفتُه، وصنفٌ هالكُه عُشر استهلاكه بالضبط
$free = Product::create(['business_id' => 1, 'sku' => 'C2-FREE', 'name' => 'بطاقة إهداء', 'price' => 0, 'cost' => 0, 'quantity' => 2400, 'alert_qty' => 0, 'active' => true, 'published' => true]); foreach ($branches as $b) { BranchStock::create(['business_id' => 1, 'branch_id' => $b->id, 'product_id' => $free->id, 'quantity' => 800]); }
$sell($owner, $main, '2024-06-10 12:00:00', [[$free, 2]], 'نقدي', [], false); $seasons['val']->products()->attach([$free->id]); $sell($owner, $main, '2025-02-15 13:00:00', [[$free, 4, ['season_id' => $seasons['val']->id]], [$P['ROSE'], 1]], 'نقدي', [], false);
// طلبٌ بكوبونٍ أُلغي: لا يُحسب في التسويق
if ($coupon = DB::table('coupons')->where('business_id', 1)->value('code')) { if ($co = $sell($owner, $main, '2026-04-18 12:00:00', [[$P['ROSE'], 9]], 'نقدي', ['coupon_code' => $coupon], false)) { DB::table('orders')->where('id', $co->id)->whereNull('coupon_code')->update(['coupon_code' => $coupon]); $at('2026-04-18 12:30:00'); $call($owner, 'DELETE', '/admin/orders/'.$co->number, ['reason' => 'اختبار'], false); } }
$sell($owner, $main, '2024-05-05 12:00:00', [[$P['NOCOST'], 10]], 'نقدي', [], false); $at('2024-05-06 11:00:00'); $call($owner, 'POST', '/admin/inventory/adjustments', ['branch_id' => $main->id, 'product_id' => $P['STEM']->id, 'quantity_delta' => -3, 'reason' => 'تلف', 'adjusted_at' => '2024-05-06'], false); $at('2024-05-06 12:00:00'); $call($owner, 'POST', '/admin/inventory/adjustments', ['branch_id' => $main->id, 'product_id' => $W[1]->id, 'quantity_delta' => -3, 'reason' => 'تلف', 'adjusted_at' => '2024-05-06'], false);
// ───── روابطُ دفعٍ لمتجر أ: الرابطُ كما يُحفظ بعد إنشائه (الإنشاءُ نفسُه يتّصل بـPaymob فلا يُطلب)، والدفعُ بإشعارٍ موقَّعٍ بسرٍّ وهميّ يقرؤه Laravel نفسُه — كما في c6/seed.php
// عقدٌ مع C8 (PROGRESS-C2 §7): روابطُ متجر أ المدفوعةُ من C2 وحده؛ وc8/world.mjs يربط أوّل 12 سندًا غير ملغى من المتجر نفسه، فتسبقُها هنا 12 سندًا بلا رابط — لا سندَ يحمل رابطين (customer_payment_id فريد)
$bare = fn () => CustomerPayment::where('business_id', 1)->whereNull('cancelled_at')->count();
foreach ([['2025-10-05', 10.005, 'salem', 'نقدي'], ['2025-12-31', 7.335, 'sara', 'بطاقة'], ['2026-01-01', 0.005, 'salem', 'نقدي'], ['2026-02-28', 33.333, 'sara', 'نقدي'], ['2026-06-30', 100, 'ministry', 'بطاقة'], ['2026-07-01', 1.001, 'hotel', 'نقدي']] as [$day, $sum, $who, $how]) { $prepaid($sum, $day, ['customer_id' => $C[$who]->id, 'method' => $how]); }
if ($bare() < 12) { fwrite(STDERR, 'سنداتُ متجر أ بلا رابط: '.$bare()." < 12 — سيتعارض c8/world.mjs مع روابط C2\n".json_encode(array_slice($refused, -6), JSON_UNESCAPED_UNICODE)); exit(1); }
App\Models\PaymentGateway::create(['business_id' => 1, 'provider' => 'paymob', 'public_key' => 'pk_fake', 'secret_key' => 'sk_fake', 'hmac_secret' => 'c2-hmac', 'api_key' => 'ak_fake', 'card_integration_id' => '1', 'mode' => 'live', 'active' => true]);
App\Models\PaymentGateway::create(['business_id' => 2, 'provider' => 'paymob', 'public_key' => 'pk_fake', 'secret_key' => 'sk_fake', 'hmac_secret' => 'x', 'api_key' => 'ak_fake', 'card_integration_id' => '1', 'mode' => 'live', 'active' => false]); // كاملةُ المفاتيح ومطفأة: ليست جاهزة
$link = fn (string $key, Customer $cu, ?CustomerInvoice $v, float $amount, array $more = []) => App\Models\CustomerPaymentLink::create($more + ['business_id' => 1, 'customer_id' => $cu->id, 'customer_invoice_id' => $v?->id, 'reference' => 'pay-c2-'.$key, 'provider_order_id' => '9'.crc32($key), 'provider_link_id' => 'L'.$key, 'amount' => $amount, 'currency' => 'OMR', 'status' => 'pending', 'is_live' => true, 'expires_at' => $now0->copy()->addDays(5), 'created_by' => $owner->id, 'meta' => ['state' => 'created']]);
$notice = function (App\Models\CustomerPaymentLink $l, string $when, array $more = []) use ($http, $at, &$stats, &$refused) {
    static $txn = 7000; $at($when); Auth::guard('web')->forgetUser();
    $obj = $more + ['id' => ++$txn, 'amount_cents' => (int) round($l->amount * 1000), 'currency' => 'OMR', 'created_at' => Carbon::now()->format('Y-m-d\TH:i:s.000000'), 'error_occured' => false, 'has_parent_transaction' => false, 'integration_id' => 1, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false, 'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false, 'is_live' => true, 'owner' => 5, 'pending' => false, 'success' => true, 'order' => ['id' => (int) $l->provider_order_id, 'merchant_order_id' => $l->reference], 'source_data' => ['pan' => '2346', 'sub_type' => 'MasterCard', 'type' => 'card'], 'data' => ['message' => 'Approved']];
    $flat = implode('', array_map(function ($f) use ($obj) { $v = data_get($obj, $f); return is_bool($v) ? ($v ? 'true' : 'false') : (string) $v; }, ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success']));
    $r = Request::create('/webhooks/paymob?hmac='.hash_hmac('sha512', $flat, 'c2-hmac'), 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(['type' => 'TRANSACTION', 'obj' => $obj]));
    Cache::flush(); app()->forgetScopedInstances(); $r->setLaravelSession(app('session')->driver()); $res = $http->handle($r); $ok = $res->getStatusCode() < 400; $stats['paymob notice'][$ok ? 'ok' : 'refused'] = ($stats['paymob notice'][$ok ? 'ok' : 'refused'] ?? 0) + 1;
    if (! $ok) { $refused[] = [$when, 'paymob '.$l->reference, $res->getStatusCode(), $res->getContent(), '']; } $l->refresh();
};
$open = CustomerInvoice::where('business_id', 1)->where('status', CustomerInvoice::ISSUED)->orderByDesc('id')->get()->filter(fn ($i) => $i->outstanding() > 30)->values(); $fromOrder = $fo ?? null;
$paid = ['inv' => $link('inv', $open[0]->customer, $open[0], 25.125), 'free' => $link('free', $C['salem'], null, 12.345), 'inv2' => $link('inv2', $open[1]->customer, $open[1], 10, ['created_by' => $manager->id]), 'part' => $link('part', $C['sara'], null, 40), 'void' => $link('void', $C['sara'], null, 7.5, ['created_by' => null]), 'odd' => $link('odd', $open[2]->customer, $open[2], 9), 'twice' => $link('twice', $C['salem'], null, 3.3), 'dead' => $link('dead', $C['salem'], null, 6)];
if ($fromOrder && $fromOrder->fresh()->outstanding() > 1) { $paid['order'] = $link('order', $fromOrder->customer, $fromOrder, 1); }
$days = ['inv' => '2026-05-04 10:00:00', 'free' => '2026-05-04 10:00:00', 'inv2' => '2026-02-28 23:59:59', 'part' => '2026-03-01 00:00:00', 'void' => '2025-12-31 23:59:59', 'odd' => $now0->copy()->subHours(2)->toDateTimeString(), 'twice' => $now0->copy()->startOfMonth()->addHours(3)->toDateTimeString(), 'dead' => '2026-04-15 12:00:00', 'order' => '2025-11-04 09:30:00'];
foreach ($paid as $k => $l) { $notice($l, $days[$k]); }
$later = $now0->copy()->subHour()->toDateTimeString();
$notice($paid['part'], $later, ['has_parent_transaction' => true, 'amount_cents' => 15250]); $notice($paid['void'], $later, ['id' => (int) $paid['void']->provider_transaction_id, 'is_voided' => true]); $notice($paid['twice'], $later);
$notice($paid['odd'], $later, ['id' => (int) $paid['odd']->provider_transaction_id, 'is_refunded' => true]);
if ($p = CustomerPayment::find($paid['dead']->customer_payment_id)) { $at($later); $call($owner, 'POST', '/admin/customer-payments/'.$p->id.'/cancel', ['reason' => 'خطأ'], false); }
$pendingInvoice = $open[3] ?? $open[0]; $link('wait1', $C['ministry'], $pendingInvoice, 5.5); $link('wait2', $C['ministry'], $pendingInvoice, 9999.5); $link('wait3', $C['salem'], null, 8.25, ['expires_at' => null]); $link('late', $C['salem'], null, 77, ['expires_at' => $now0->copy()->subDay()]); $link('trial', $C['salem'], null, 66, ['is_live' => false]);
if ($void = CustomerInvoice::where('business_id', 1)->where('status', CustomerInvoice::CANCELLED)->first()) { $link('gone', $C['hotel'], $void, 11); }
// تجهيزٌ على فاتورة: فرعُه وموعدُه يظهران في صفّ التحصيل حين لا فرعَ للفاتورة
DB::table('customer_invoice_preparations')->insert(['business_id' => 1, 'customer_invoice_id' => $open[2]->id, 'branch_id' => $second->id, 'fulfillment_type' => 'pickup', 'scheduled_for' => '2026-12-28 16:30:00', 'created_at' => $now0, 'updated_at' => $now0]);
// دفعُ طلبٍ إلكترونيّ أُرسل ردُّه إلى البوّابة: طلبٌ قائم وآخرُ ملغى
foreach ([['!=', 'a'], ['=', 'b']] as [$op, $k]) { if ($oid = DB::table('orders')->where('business_id', 1)->where('branch_id', $main->id)->where('status', $op, Order::CANCELLED)->max('id')) { DB::table('store_payment_intents')->insert(['business_id' => 1, 'order_id' => $oid, 'reference' => 'C2-R'.$k, 'payload' => '{}', 'refund_status' => App\Models\StorePaymentIntent::REFUND_SENT, 'created_at' => $now0, 'updated_at' => $now0]); } }

// ───── آخر اللمسات: عميلٌ حُذف، وآخر أُعيدت تسميته، وفرعٌ له تاريخ ثمّ حُذف، وفترةٌ مقفلة ─────
$at($now0);
$C['renamed']->update(['name' => 'اسم جديد']); $C['gone']->delete(); $C['stale']->delete(); $leaver->delete();
// محذوفاتٌ ناعمة: لا تُقرأ في القوائم ويبقى تاريخُها — مصروفٌ مدفوع (من بابه)، وحركةٌ ماليّة، وصنفٌ، وفرع، وموظّفٌ باع
$gone = $expense($owner, $now0->toDateString(), ['type' => 'إيجار', 'amount' => 777.777, 'method' => 'نقدي', 'branch_id' => $main->id]); $at($now0); if ($gone) { $call($owner, 'DELETE', '/admin/expenses/'.$gone->id, [], false); }
$loose = $expense($owner, '2024-11-15', ['type' => 'نوعٌ حُذف', 'amount' => 55.5, 'method' => 'نقدي', 'status' => 'غير مدفوع']); $at($now0); if ($loose) { $loose->delete(); }
App\Models\Transaction::create(['business_id' => 1, 'reference' => 'C2-DEL', 'description' => 'حركة حُذفت', 'method' => 'طريقة محذوفة', 'type' => 'دخل', 'amount' => 999.999, 'occurred_at' => $now0->copy()->subHours(3)])->delete();
// بائعٌ لم يُتحقَّق منه (وسمٌ يكتبه صندوقٌ انقطع عن الشبكة): اسمُه يُحجب عن غير صاحب النشاط
DB::table('orders')->where('business_id', 1)->whereIn('id', DB::table('orders')->where('business_id', 1)->where('status', '!=', Order::CANCELLED)->orderByDesc('id')->limit(12)->pluck('id')->filter(fn ($id, $k) => $k % 4 === 0))->update(['attribution' => App\Support\TillTicket::UNVERIFIED]);
$free->update(['cost' => '1.250']);
// محذوفان في سنتين لا شيء فيهما غيرُهما: لا تظهران في قائمة السنوات
$at($now0); App\Models\Expense::create(['business_id' => 1, 'reference' => 'C2-EXP-OLD', 'type' => 'قديم', 'amount' => 5, 'method' => 'نقدي', 'status' => 'غير مدفوع', 'spent_at' => '2019-05-05'])->delete(); // بالنموذج: بابُ الإضافة يكتب سطرًا في سجلّ النشاط بسنته
App\Models\Transaction::create(['business_id' => 1, 'reference' => 'C2-OLD', 'description' => 'حركة قديمة حُذفت', 'method' => 'نقدي', 'type' => 'دخل', 'amount' => 1, 'occurred_at' => '2018-05-05 10:00:00'])->delete();
$P['GHOST']->delete(); $ghostBranch->delete(); $plainBanks[0]->forceFill(['bank_name' => null, 'account_name' => 'حساب المحلّ'])->save(); $plainBanks[1]->forceFill(['bank_name' => null, 'account_name' => null])->save();
$P['NOCOST']->update(['cost' => '4.444']); DB::table('products')->where('id', $P['BAG']->id)->update(['cost' => '9.999']); // كلفةٌ كُتبت بعد البيع: ما بيع بلا لقطةٍ يُقرأ من البطاقة
$P['CANDLE']->update(['name' => 'شمعة أُعيدت تسميتها']); Product::create(['business_id' => 2, 'sku' => 'C2-B3', 'name' => 'شمعة معطّرة', 'price' => 1, 'cost' => 1, 'quantity' => 1, 'category_id' => $catB->id, 'active' => true]);
Currency::where('business_id', 2)->where('is_base', true)->update(['code' => 'AED', 'symbol' => 'د.إ']); $set(2, ['decimals' => '1']);
// قيدٌ لم يُرحَّل (posted=false) لكلّ مصدرٍ تقرؤه التقارير: لا يدخل رقمًا. نموذجُ القيد نفسُه بلا post()
$drafts = [['يدوي', 'cash', 'sales'], ['يدوي', 'other_expenses', 'cash'], [App\Support\InvoiceStock::COST, 'cogs', 'inventory'], [App\Support\BoutiqueInvoiceDues::PIECE_ACCRUAL, 'cogs', 'boutique_payable'], [App\Support\BoutiqueInvoiceDues::ACCRUAL, 'other_expenses', 'boutique_payable'], [CustomerInvoices::SOURCE, 'receivable', 'tax_payable']];
foreach ($drafts as $k => [$src, $dr, $cr]) { $e = App\Models\JournalEntry::create(['business_id' => 1, 'branch_id' => $main->id, 'number' => 'C2-DRAFT-'.$k, 'entry_date' => '2026-03-03', 'description' => 'مسودّة قيد', 'source' => $src, 'posted' => false]); foreach ([[$dr, 77.7, 0], [$cr, 0, 77.7]] as [$acc, $d, $c]) { App\Models\JournalLine::create(['journal_entry_id' => $e->id, 'account_id' => Ledger::account(1, $acc)->id, 'debit' => $d, 'credit' => $c]); } }
if ($bill = SupplierInvoice::where('business_id', 1)->where('approval_status', App\Support\SupplierInvoices::APPROVED)->where('tax', '>', 0)->orderBy('id')->first()) { $e = App\Models\JournalEntry::create(['business_id' => 1, 'branch_id' => $main->id, 'number' => 'C2-DRAFT-T', 'entry_date' => $bill->issued_at, 'description' => 'مسودّة ضريبة', 'source' => 'سند مورّد', 'posted' => false, 'sourceable_type' => SupplierInvoice::class, 'sourceable_id' => $bill->id]); $acc = DB::table('accounts')->where('business_id', 1)->whereIn('system_key', ['tax_input', 'tax_payable'])->orderByDesc('system_key')->value('id'); App\Models\JournalLine::create(['journal_entry_id' => $e->id, 'account_id' => $acc, 'debit' => 9.9, 'credit' => 0]); App\Models\JournalLine::create(['journal_entry_id' => $e->id, 'account_id' => Ledger::account(1, 'cash')->id, 'debit' => 0, 'credit' => 9.9]); }
$set(1, ['books_closed_through' => '2025-03-31']);
// ───── متجر السياسات: بوتيكٌ على حساب «حصص البوتيك» ومرتجعاتٌ بعد الورقة ─────
// السياساتُ المحاسبيّة موقوفةٌ في السجلّ على main؛ تُتاح هنا ببديل الاختبارات نفسِه (AccountingPolicies::fake) لتُقرأ فروعُ boutique_shares/consigned/BoutiqueReturns في التقارير.
Boutique::saving(function (Boutique $b) { if ($b->contract_ref !== null) { return; } $b->classificationEffectiveFrom = '2000-01-01'; $own = $b->presentation === Boutique::CLASS_PRINCIPAL; foreach (['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q6'] as $q) { $b->{$q} = Boutique::YES; } $b->accrual_q4 = $b->accrual_q5 = $own ? Boutique::NO : Boutique::YES; $b->contract_ref = 'ع 1'; $b->accrual_signoff_ref = $own ? 'اعتماد 1' : null; $b->refreshClassification(); });
$env0 = app()->environment(); app()['env'] = 'testing'; // عمليّةُ البذور عمليّةُ اختبارٍ على قاعدةٍ معزولة (boot.php يرفض غيرها)؛ البديلُ يعمل تحت هذه البيئة وحدها ثمّ تُعاد
AccountingPolicies::fake(array_map(fn (array $e) => ['available' => true] + $e, AccountingPolicies::REGISTRY));
$at('2026-02-10 10:00:00');
$X = Business::create(['name' => 'متجر C2 للسياسات', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true, 'plan_id' => $plan->id, 'starts_at' => '2026-01-01', 'ends_at' => $now0->copy()->addYear()->toDateString()]);
Currency::create(['business_id' => $X->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
Ledger::seedChart($X->id); $set($X->id, ['vat_enabled' => '0', 'pay_credit' => '1']);
$xGone = Branch::create(['business_id' => $X->id, 'name' => 'فرع س٠ (أوّلٌ حُذف)']);
$xb = [Branch::create(['business_id' => $X->id, 'name' => 'فرع س١']), Branch::create(['business_id' => $X->id, 'name' => 'فرع س٢'])]; $xGone->delete();
$xo = User::create(['business_id' => $X->id, 'name' => 'مالك السياسات', 'email' => 'c2-pol@poc.test', 'password' => 'x', 'role' => 'admin', 'status' => 'نشط']);
$xo->forceFill(['password' => $owner->password])->saveQuietly();
$xc = Customer::create(['business_id' => $X->id, 'name' => 'فندق السياسات', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true]);
$xl = Boutique::create(['business_id' => $X->id, 'name' => 'بوتيك س', 'commission_rate' => 10, 'active' => true]);
$xq = Boutique::create(['business_id' => $X->id, 'name' => 'بوتيك أصيل', 'commission_rate' => 15, 'active' => true, 'presentation' => Boutique::CLASS_PRINCIPAL]);
$xp = [];
foreach ([['own', 'قطعة أصيل', 40, 0, $xq->id], ['jas', 'ياسمين س', 10, 2.225, null], ['bag', 'حقيبة س', 50, 0, $xl->id], ['odd', 'قطعة فرديّة', 1.005, 0, $xl->id], ['rose', 'ورد س', 10, 3.5, null]] as [$k, $nm, $pr, $co, $bq]) {
    $xp[$k] = Product::create(['business_id' => $X->id, 'sku' => 'C2-X'.$k, 'name' => $nm, 'price' => $pr, 'cost' => $co, 'quantity' => 200, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $bq]);
    foreach ($xb as $b) { BranchStock::create(['business_id' => $X->id, 'branch_id' => $b->id, 'product_id' => $xp[$k]->id, 'quantity' => 100]); }
}
Product::create(['business_id' => $X->id, 'sku' => 'C2-Xnone', 'name' => 'بلا رفٍّ في أيّ فرع', 'price' => 2, 'cost' => 1, 'quantity' => 7, 'alert_qty' => 9, 'active' => true, 'published' => true]); // رصيدُه للفرع الأوّل القائم لا المحذوف
$call($xo, 'POST', '/admin/finance/banks', ['bank_name' => 'بنك س', 'opening_balance' => 1000, 'opening_date' => '2026-01-01']);
$policy = function (string $key, string $since) use ($X) { DB::table('settings')->insert(['business_id' => $X->id, 'key' => AccountingPolicies::PREFIX.$key, 'value' => Carbon::parse($since)->startOfDay()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now()]); };
$xsell = fn (string $d, int $b, array $l, array $e = []) => $sell($xo, $xb[$b], $d, $l, 'نقدي', $e, false);
$xsettle = function (string $period, string $when) use ($call, $at, $xo, $X, $xl) { $at($when); $call($xo, 'POST', '/admin/products/boutiques/'.$xl->id.'/settle', ['period' => $period], false); return BoutiqueSettlement::where('business_id', $X->id)->latest('id')->first(); };
// قبل السياسة: ورقةُ فبراير بمصروف
$xsell('2026-02-11 10:00:00', 0, [[$xp['bag'], 2], [$xp['rose'], 3]]); $xsell('2026-02-12 10:00:00', 1, [[$xp['bag'], 1], [$xp['odd'], 3]]);
$xsettle('2026-02', '2026-03-02 09:00:00');
foreach ([App\Support\InvoiceLoyalty::RETURN_RULES, App\Support\BoutiquePartialReturns::POLICY, App\Support\BoutiquePartialReturns::NETTING, App\Support\BoutiqueSwitches::LINE_ROUNDING, App\Support\BoutiqueSwitches::INVOICE_DUES, App\Support\BoutiqueSwitches::SALE_ACCRUAL, 'invoice_stock'] as $key) { $policy($key, '2026-03-05'); }
// وبعدها: الحصّةُ يومَ البيع، نقدًا وآجلًا بفاتورة، وإلغاءٌ قبل الورقة وبعدها
$o1 = $xsell('2026-03-10 10:00:00', 0, [[$xp['bag'], 3], [$xp['rose'], 1]]); $o2 = $xsell('2026-03-11 10:00:00', 1, [[$xp['bag'], 2], [$xp['odd'], 5]]); $xsell('2026-03-31 23:59:59', 1, [[$xp['odd'], 7]]);
$xInv = null; $at('2026-03-12 10:00:00'); Auth::guard('web')->setUser($xo->fresh());
try { $xInv = CustomerInvoices::issue(CustomerInvoices::create($X->id, $xc, ['branch_id' => $xb[0]->id], [['product_id' => $xp['bag']->id, 'description' => $xp['bag']->name, 'quantity' => 4, 'unit_price' => 50], ['product_id' => $xp['rose']->id, 'description' => $xp['rose']->name, 'quantity' => 2, 'unit_price' => 10]], $xo->id), $xo->id); $stats['policy invoice']['ok'] = 1; } catch (Throwable $e) { $refused[] = ['', 'policy invoice', 0, $e->getMessage(), '']; }
if ($xInv) { $at('2026-03-20 10:00:00'); $call($xo, 'POST', '/admin/customer-payments', ['request_key' => (string) Illuminate\Support\Str::uuid(), 'customer_id' => $xc->id, 'customer_invoice_id' => $xInv->id, 'amount' => 220, 'method' => 'نقدي'], false);
    // إشعارُ دائنٍ على سطر البوتيك قبل الورقة: يسمّي كم عاد من كلّ قطعة (`pieces` بمعرّف البند) وكم منه صالحٌ للرفّ
    $bagItem = App\Models\CustomerInvoiceItem::where('customer_invoice_id', $xInv->id)->where('product_id', $xp['bag']->id)->value('id');
    $xCredit = function (string $when, int $qty, int $sellable, string $token) use ($call, $at, $xo, $xInv, $bagItem) { $at($when); $call($xo, 'POST', '/admin/customer-invoices/'.$xInv->id.'/credit-note', ['amount' => 50 * $qty, 'tax_amount' => 0, 'reason' => 'أعاد الفندق', 'basis' => App\Models\CustomerCreditNote::RETURN, 'token' => $token, 'pieces' => [$bagItem => ['quantity' => $qty, 'sellable' => $sellable]]], false); };
    $xCredit('2026-03-21 10:00:00', 1, 1, 'c2-x1'); }
$at('2026-03-15 10:00:00'); $call($xo, 'DELETE', '/admin/orders/'.$o2->number, ['reason' => 'اختبار'], false);
// قطعةٌ رُدّت من بيعةٍ يومَها قبل الورقة: تُقاصّ من الورقة (`boutique_return_nettings`)
$o3 = $xsell('2026-03-16 10:00:00', 0, [[$xp['bag'], 3], [$xp['odd'], 2]]); foreach ([['bag', 2, 1], ['odd', 1, 0]] as [$k, $left, $ok]) { $it = OrderItem::where('order_id', $o3->id)->where('product_id', $xp[$k]->id)->first(); $at('2026-03-16 11:00:00'); $call($xo, 'PUT', '/admin/orders/'.$o3->number.'/items/'.$it->id, ['quantity' => $left, 'reason' => 'رُدّت قطعة', 'settle' => 'refunded', 'payment_method' => 'نقدي', 'pieces' => ['sellable' => $ok]], false); }
// طلبٌ آجل صار فاتورةً ثمّ رُدّت منه قطعتان قبل ورقته (سليمةٌ وتالفة): تُخصمان من الورقة (`boutique_return_nettings`)
$o5 = $xsell('2026-03-17 10:00:00', 1, [[$xp['bag'], 4], [$xp['rose'], 1]], ['customer_id' => $xc->id, 'payment_method' => 'آجل']);
if ($o5) { $at('2026-03-18 10:00:00'); Auth::guard('web')->setUser($xo->fresh()); try { $x5 = CustomerInvoices::issue(CustomerInvoices::fromOrder($o5, [], $xo->id), $xo->id); $k5 = collect(App\Support\CustomerInvoiceEdits::state($x5->fresh())['lines'])->first(fn ($l) => str_contains($l['description'], 'حقيبة'));
    $at('2026-03-19 10:00:00'); $call($xo, 'POST', '/admin/customer-invoices/'.$x5->id.'/credit-note', ['reason' => 'رُدّت قبل الورقة', 'basis' => App\Models\CustomerCreditNote::RETURN, 'token' => 'c2-x5', 'lines' => [['key' => $k5['key'], 'quantity' => 2, 'pieces' => [['due' => null, 'back' => 1, 'damaged' => 1, 'lost' => 0]]]]], false); } catch (Throwable $e) { $refused[] = ['', 'policy order invoice', 0, $e->getMessage(), '']; } } else { $refused[] = ['', 'policy credit order', 0, 'لا طلب', '']; }
$xsettle('2026-03', '2026-04-02 09:00:00');
if ($xInv) { $xCredit('2026-04-08 10:00:00', 1, 0, 'c2-x2'); } // وبعد الورقة: قطعةٌ تالفة
$at('2026-04-10 10:00:00'); $call($xo, 'DELETE', '/admin/orders/'.$o1->number, ['reason' => 'أُعيدت بعد الورقة'], false);
// وما عاد بعد الورقة: يُسأل عن حاله ثمّ يُحسم من يتحمّله — سليمٌ وتالفٌ ومعلَّق
$note = fn (string $status) => App\Models\BoutiqueReturn::where('business_id', $X->id)->where('status', $status)->orderBy('id')->first();
$at('2026-04-11 10:00:00'); if ($r1 = $note(App\Models\BoutiqueReturn::AWAITING)) { $call($xo, 'POST', '/admin/orders/'.$o1->number.'/boutique-returns', ['note' => $r1->id, 'sellable' => 1, 'damaged' => 1], false); }
foreach (['shop', 'boutique'] as $k => $bearer) { $at('2026-04-1'.(2 + $k).' 10:00:00'); if ($r2 = $note(App\Models\BoutiqueReturn::REVIEW)) { $call($xo, 'POST', '/admin/products/boutiques/'.$r2->boutique_id.'/returns/review', ['note' => $r2->id, 'bearer' => $bearer, 'why' => 'فُحصت'], false); } }
// وورقةُ مارس تُدفع: ما استُحقّ يومَ البيع عليها لا يُحسب مرّتين في «غير الموزّع»
$sheet3 = BoutiqueSettlement::where('business_id', $X->id)->where('period', '2026-03')->first(); if ($sheet3?->expense_id) { $at('2026-04-20 10:00:00'); $call($xo, 'POST', '/admin/expenses/'.$sheet3->expense_id.'/paid', ['method' => 'نقدي'], false); }
// بوتيكٌ أصيل (تكلفةُ أمانة)، وصنفان متعادلان في الإيراد، وفاتورةٌ على قطعة بوتيك لم تُحصَّل، وبيعٌ بعمولةٍ قبل الضريبة
$xsell('2026-05-04 10:00:00', 0, [[$xp['own'], 2], [$xp['rose'], 2], [$xp['jas'], 2]]); $xsell('2026-05-05 10:00:00', 1, [[$xp['own'], 1]]);
$xsettle('2026-04', '2026-05-02 09:00:00');
foreach ([['2026-05-06', 0, [['bag', 2], ['rose', 3]]], ['2026-05-20', 1, [['jas', 4], ['own', 1]]]] as [$day, $b, $ls]) { $at($day.' 10:00:00'); Auth::guard('web')->setUser($xo->fresh()); try { CustomerInvoices::issue(CustomerInvoices::create($X->id, $xc, ['branch_id' => $xb[$b]->id], array_map(fn ($x) => ['product_id' => $xp[$x[0]]->id, 'description' => $xp[$x[0]]->name, 'quantity' => $x[1], 'unit_price' => (float) $xp[$x[0]]->price], $ls), $xo->id), $xo->id); $stats['policy invoice']['ok']++; } catch (Throwable $e) { $refused[] = ['', 'policy invoice 2', 0, $e->getMessage(), '']; } }
// وفاتورةٌ بلا فرعٍ على قطعة بوتيك، وأخرى على باقةٍ في وصفتها قطعةُ بوتيك (`PIECE_ACCRUAL`)
$policy(App\Support\BoutiqueSwitches::INVOICE_PIECES, '2026-05-20'); $mix = Product::create(['business_id' => $X->id, 'sku' => 'C2-Xmix', 'name' => 'باقة بحقيبة', 'price' => 70, 'cost' => 0, 'quantity' => 0, 'alert_qty' => 0, 'active' => true, 'published' => true]);
foreach ([[$xp['bag'], 1], [$xp['rose'], 2]] as [$part, $q]) { DB::table('recipe_items')->insert(['business_id' => $X->id, 'product_id' => $mix->id, 'component_product_id' => $part->id, 'quantity' => $q, 'created_at' => now(), 'updated_at' => now()]); }
foreach ([[null, $xp['bag'], 1], [$xb[0]->id, $mix, 2]] as $k => [$branch, $what, $q]) { $at('2026-05-2'.(5 + $k).' 10:00:00'); Auth::guard('web')->setUser($xo->fresh()); try { CustomerInvoices::issue(CustomerInvoices::create($X->id, $xc, ['branch_id' => $branch], [['product_id' => $what->id, 'description' => $what->name, 'quantity' => $q, 'unit_price' => (float) $what->price]], $xo->id), $xo->id); $stats['policy invoice']['ok']++; } catch (Throwable $e) { $refused[] = ['', 'policy invoice 3', 0, $e->getMessage(), '']; } }
$at('2026-06-01 00:00:00'); $set($X->id, ['vat_enabled' => '1', 'vat_rate' => '10', 'vat_number' => 'OM6', 'tax_mode' => 'inclusive', 'decimals' => '9', 'symbol_pos' => 'before', 'accounting_policy_kill.boutique_line_rounding' => '0']); $policy(App\Support\BoutiqueSwitches::COMMISSION_BEFORE_VAT, '2026-06-01');
$xsell('2026-06-10 10:00:00', 0, [[$xp['bag'], 1], [$xp['odd'], 3]]); $xsell('2026-06-11 10:00:00', 1, [[$xp['odd'], 7]]);
$xsell($now0->copy()->startOfMonth()->addHours(9)->toDateTimeString(), 0, [[$xp['bag'], 1], [$xp['odd'], 1]]);
// إشعارُ مدينٍ على فاتورةٍ يدويّة (يصدره في الشاشة تعديلُ الفاتورة) — خدمةُ Laravel نفسُها
foreach ([[$inv[1] ?? null, $owner], [$inv[8] ?? null, $owner]] as $k => [$v, $u]) { if (! $v || $v->fresh()->status !== CustomerInvoice::ISSUED) { continue; } $at(Carbon::parse($v->issued_at)->addDays(60)->min($now0)); Auth::guard('web')->setUser($u->fresh()); try { CustomerInvoices::debitNote($v->fresh(), 21, 1, 'زيادة توريد', [], null, null, $u->id); $stats['debit note']['ok'] = ($stats['debit note']['ok'] ?? 0) + 1; } catch (Throwable $e) { $refused[] = ['', 'debitNote', 0, $e->getMessage(), '']; } }
AccountingPolicies::fake(null); app()['env'] = $env0;
// متجرٌ آخر (3) عنده رابطُ دفعٍ حيّ واسترداد Paymob وبوّابةٌ مهيّأة بقيمٍ وهميّة: وجودُها لا يغيّر شيئًا على غيره (عزل). إعداداتٌ لا قيودَ لها
// سطورٌ في سجلّ النشاط (بخدمته) تُحجب أو تُختصر لمن ليس صاحبَ النشاط: مراجعةُ الصندوق، ومبالغُ البوتيك
$at($now0); Auth::guard('web')->setUser($owner->fresh()); App\Support\Activity::log('updated', 'بيعةٌ تحتاج مراجعة بائعها', ['subject_type' => App\Support\TillTicket::REVIEW_SUBJECT, 'subject_id' => 1]);
foreach (App\Support\BoutiqueAccess::ACTIVITY_SUBJECTS as $subject) { App\Support\Activity::log('updated', 'سوّى بوتيك لمى بمبلغ 437.500 ر.ع', ['subject_type' => $subject, 'subject_id' => 1]); App\Support\Activity::log('updated', 'شرط مرتجع البوتيك لمى: 45 ر.ع', ['subject_type' => $subject, 'subject_id' => 1]); }
$pc = Customer::create(['business_id' => 3, 'name' => 'عميل رابط', 'phone' => '92444444']);
DB::table('customer_payment_links')->insert(['business_id' => 3, 'customer_id' => $pc->id, 'reference' => 'C2-LINK', 'amount' => 5, 'currency' => 'OMR', 'is_live' => true, 'created_at' => $now0, 'updated_at' => $now0]);
DB::table('store_payment_intents')->insert(['business_id' => 3, 'reference' => 'C2-INTENT', 'payload' => '{}', 'refund_status' => App\Models\StorePaymentIntent::REFUND_SENT, 'created_at' => $now0, 'updated_at' => $now0]);
DB::table('payment_gateways')->insert(['business_id' => 3, 'provider' => 'paymob', 'public_key' => 'synthetic', 'secret_key' => encrypt('synthetic', false), 'hmac_secret' => encrypt('synthetic', false), 'card_integration_id' => '1', 'api_key' => encrypt('synthetic', false), 'mode' => 'test', 'active' => true, 'created_at' => $now0, 'updated_at' => $now0]);


Carbon::setTestNow();
if (in_array('--big', $argv, true)) { $big = DemoStore::create('متجر C2 الكبير', 'متوسط', 'ورود', 'c2-big@poc.test', trim(file_get_contents(dirname(__DIR__).'/secrets/test-user-password.txt'))); $stats['big shop'] = $big->id; }

// متجرُ الفرع الواحد (وفرعٌ حُذف): لا يُقال «غير منسوب لفرع» على فاتورةٍ وتحصيلٍ بلا فرع
$at('2026-02-01 09:00:00'); $Z = Business::create(['name' => 'متجر C2 بفرع واحد', 'type' => 'محل ورد', 'status' => 'نشط', 'plan_id' => $plan->id, 'starts_at' => '2026-01-01', 'ends_at' => $now0->copy()->addYear()->toDateString()]);
Currency::create(['business_id' => $Z->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]); Ledger::seedChart($Z->id);
Branch::create(['business_id' => $Z->id, 'name' => 'فرع حُذف'])->delete(); Branch::create(['business_id' => $Z->id, 'name' => 'الفرع الوحيد']);
$zo = User::create(['business_id' => $Z->id, 'name' => 'مالك الفرع الواحد', 'email' => 'c2-one@poc.test', 'password' => 'x', 'role' => 'admin', 'status' => 'نشط']); $zo->forceFill(['password' => $owner->password])->saveQuietly();
$zc = Customer::create(['business_id' => $Z->id, 'name' => 'عميل الفرع الواحد', 'phone' => '92333333', 'allow_credit_sales' => true]);
foreach ([['2026-03-05', 30.5, 12], ['2026-03-06', 18.25, 0]] as [$day, $sum, $paid]) { $at($day.' 10:00:00'); Auth::guard('web')->setUser($zo->fresh()); try { $zi = CustomerInvoices::issue(CustomerInvoices::create($Z->id, $zc, [], [['description' => 'خدمة', 'quantity' => 1, 'unit_price' => $sum]], $zo->id), $zo->id); if ($paid) { $call($zo, 'POST', '/admin/customer-payments', ['request_key' => (string) Illuminate\Support\Str::uuid(), 'customer_id' => $zc->id, 'customer_invoice_id' => $zi->id, 'amount' => $paid, 'method' => 'نقدي'], false); } } catch (Throwable $e) { $refused[] = ['', 'one-branch invoice', 0, $e->getMessage(), '']; } }
require __DIR__.'/seed_saud.php'; // المتجر 5: سنداتُ الموردين، والسياسةُ المتاحة، وفواتيرُ النقاط
require __DIR__.'/seed_plans.php'; // متاجرُ أنواع الاشتراك: بعد كلّ ما سبق فلا يتغيّر رقمُ متجر
Carbon::setTestNow();

$tb = [1 => Ledger::trialBalance(1)['balanced'], 2 => Ledger::trialBalance(2)['balanced']];
$out = ['at' => $now0->toDateTimeString(), 'stats' => $stats, 'refused' => $refused, 'trial_balance' => $tb,
    'rows' => collect(['orders', 'order_items', 'order_item_addons', 'transactions', 'journal_entries', 'expenses', 'expense_branch_allocations', 'customer_invoices', 'customer_payments', 'customer_credit_notes', 'purchase_orders', 'supplier_invoices', 'stock_adjustments', 'branch_transfers', 'branch_transfer_lines', 'branch_supply_requests', 'boutique_settlements', 'boutique_invoice_lines', 'boutique_returns', 'customer_debit_notes', 'boutique_invoice_returns', 'boutique_return_nettings', 'fixed_assets', 'payroll_runs', 'inventory_movements', 'activity_logs', 'bank_statement_lines'])->mapWithKeys(fn ($t) => [$t => DB::table($t)->count()])->all()];
file_put_contents(dirname(__DIR__).'/results/c2-seed.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
foreach ($stats as $k => $v) { echo str_pad($k, 70).' '.json_encode($v)."\n"; }
echo json_encode($out['rows'])."\n".'balanced '.json_encode($tb)."\n";
foreach (collect($refused)->groupBy(fn ($r) => $r[1].' | '.$r[2].' | '.mb_substr(preg_replace('/\s+/u', ' ', $r[3]), 0, 260).' | '.mb_substr($r[4], 0, 200)) as $k => $g) { echo count($g).'× '.$k."\n"; }
