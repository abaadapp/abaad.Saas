<?php
// C5 — كتالوجُ الصندوق وأجهزتُه وموظّفوه في القاعدة المعزولة، بنماذج Laravel وخدماته. البيعُ والتعليقُ والقيودُ تأتي بعده من مسارات Laravel نفسها (world.mjs).
//   php c5/seed.php   يطبع JSON: المعرّفات وكعكاتُ الأجهزة
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Addon, BankAccount, Branch, Boutique, Business, Category, Coupon, Customer, CustomerInvoice, CustomerInvoicePreparation, CustomOrderTemplate, Expense, ExpenseType, PayrollLine, PayrollRun, PosDevice, PosPeripheral, PrintJob, Product, ProductVariant, RecipeItem, Season, Setting, SubscriptionAgreement, User};
use App\Support\{Ledger, PosTerminal};
use Illuminate\Cookie\CookieValuePrefix;
use Illuminate\Support\Facades\DB;
app()->setLocale('ar');
$id = [];
$pw = DB::table('users')->where('email', 'admin_a@poc.test')->value('password');
$user = function (string $key, ?int $bid, string $role, array $extra = []) use (&$id, $pw) {
    $u = User::create(['business_id' => $bid, 'name' => "موظف {$key}", 'email' => "{$key}@poc.test", 'role' => $role, 'status' => 'نشط', 'password' => 'x', 'permissions_known' => '2027-01', 'job_title' => 'كاشير'] + $extra);
    DB::table('users')->where('id', $u->id)->update(['password' => $pw, 'created_at' => '2026-02-03 04:05:06']);
    $id[$key] = $u->id;
};
foreach (User::whereNotNull('email')->withTrashed()->pluck('id', 'email') as $e => $i) { $id[strstr($e, '@', true)] = $i; }

// ── متاجر: و = فرعٌ واحد بلا جهاز، ز = صندوقٌ مغلق في الاتّفاق بلا سجلّ، ح = مغلقٌ وله سجلّ
$plan = Business::find(1)->plan_id;
foreach (['f' => 'متجر و', 'g' => 'متجر ز', 'h' => 'متجر ح'] as $k => $name) {
    $b = Business::create(['name' => $name, 'owner_name' => 'مالك', 'plan_id' => $plan, 'status' => 'نشط', 'starts_at' => now()->subYear()->toDateString(), 'ends_at' => now()->addYear()->toDateString()]);
    $id["shop_$k"] = $b->id;
    $id["b_$k"] = Branch::create(['business_id' => $b->id, 'name' => "فرع $k"])->id;
    $user("admin_$k", $b->id, 'admin');
    $user("cashier_$k", $b->id, 'cashier');
    if ($k !== 'f') { SubscriptionAgreement::create(['business_id' => $b->id, 'features' => ['pos' => false], 'limits' => [], 'cycle' => 'شهري', 'terms' => []]); }
}
$user('c5_fin', 1, 'cashier', ['permissions' => ['pos', 'finance', 'order.edit', 'pos.movement', 'customer.block_override'], 'job_title' => null]);
$user('c5_edit', 1, 'cashier', ['permissions' => ['pos', 'order.edit']]);
$user('c5_nopos', 1, 'cashier', ['permissions' => ['products']]);
$user('c5_set', 1, 'cashier', ['permissions' => ['pos', 'settings'], 'locale' => 'en']);
$user('c5_other', 1, 'cashier', ['name' => 'زميلٌ على الصندوق']);
$user('c5_off', 1, 'cashier', ['status' => 'معطل']);
$user('c5_b2', 1, 'cashier');
$user('c5_b2m', 1, 'manager');
foreach (['c5_b2', 'c5_b2m'] as $k) { User::find($id[$k])->branches()->sync([2]); }

// ── الأجهزة وكعكاتُها
$cookies = [];
$device = function (string $key, int $bid, int $branch, string $name, array $extra = []) use (&$id, &$cookies) {
    $raw = str_pad($key, 64, 'k');
    $d = PosDevice::create($extra + ['business_id' => $bid, 'branch_id' => $branch, 'name' => $name, 'token_hash' => hash('sha256', $raw), 'status' => PosDevice::ACTIVE, 'activated_by' => 1, 'activated_at' => '2026-11-01 10:00:00', 'last_seen_at' => now()]);
    $id[$key] = $d->id;
    $cookies[$key] = urlencode(app('encrypter')->encrypt(CookieValuePrefix::create(PosTerminal::COOKIE, app('encrypter')->getKey()).$d->id.'|'.$raw, false));
    return $d;
};
$printer = fn (PosDevice $d, array $x = []) => PosPeripheral::create($x + ['business_id' => $d->business_id, 'pos_device_id' => $d->id, 'name' => 'طابعة', 'type' => PosPeripheral::PRINTER, 'connection' => 'network', 'address' => '10.0.0.5', 'port' => 9100, 'paper_width' => 80, 'auto_print' => true, 'active' => true]);
$t1 = $device('till1', 1, 1, 'صندوق الأوّل'); $printer($t1, ['auto_print_customer_invoices' => true]);
$t1b = $device('till1b', 1, 1, 'صندوق ثانٍ في الفرع'); $printer($t1b, ['auto_print_customer_invoices' => true]);
$t1c = $device('till1c', 1, 1, 'صندوق بلا طابعة', ['last_seen_at' => null]);
$t2 = $device('till2', 1, 2, 'صندوق الفرع الثاني', ['last_seen_at' => '2026-12-01 09:00:00']);
$device('tillb', 2, 3, 'صندوق الجار');
$device('tilloff', 1, 1, 'صندوق ملغًى', ['status' => PosDevice::REVOKED]);
$device('tilloff2', 1, 2, 'ملغًى في الثاني', ['status' => PosDevice::REVOKED]);
$cookies['bad'] = urlencode(app('encrypter')->encrypt(CookieValuePrefix::create(PosTerminal::COOKIE, app('encrypter')->getKey()).$t1->id.'|wrong', false));
$cookies['huge'] = urlencode(app('encrypter')->encrypt(CookieValuePrefix::create(PosTerminal::COOKIE, app('encrypter')->getKey()).'99999999999999999999|x', false));
$cookies['power'] = urlencode(app('encrypter')->encrypt(CookieValuePrefix::create(PosTerminal::COOKIE, app('encrypter')->getKey()).'1e0|'.str_pad('till1', 64, 'k'), false));
$cookies['word'] = urlencode(app('encrypter')->encrypt(CookieValuePrefix::create(PosTerminal::COOKIE, app('encrypter')->getKey()).'abc|x', false));
// «تذكّرني» بلا جلسة: كعكةُ الحارس كما يكتبها SessionGuard
$recall = App\Models\User::withoutGlobalScopes()->findOrFail($id['cashier_a']); DB::table('users')->where('id', $recall->id)->update(['remember_token' => str_repeat('r', 60)]);
$cookies['remember'] = ($name = auth()->guard('web')->getRecallerName()).'='.urlencode(app('encrypter')->encrypt(CookieValuePrefix::create($name, app('encrypter')->getKey()).$recall->id.'|'.str_repeat('r', 60).'|'.$recall->password, false));
$cookies['nopipe'] = urlencode(app('encrypter')->encrypt(CookieValuePrefix::create(PosTerminal::COOKIE, app('encrypter')->getKey()).'12', false));

// ── الزبائن
$cust = function (string $k, array $a, int $bid = 1) use (&$id) { $id[$k] = Customer::create($a + ['business_id' => $bid, 'language' => 'ar'])->id; };
$today = now();
$cust('cu_plain', ['name' => 'سالم العبري', 'phone' => '91234567', 'points' => 350, 'email' => 'salim@example.test', 'birth_day' => $today->day, 'birth_month' => $today->month, 'birth_year' => 1990]);
$cust('cu_en', ['name' => 'مريم', 'name_en' => 'Maryam', 'phone' => '+968 9222 3333', 'language' => 'en', 'notes' => "تحبّ الورد/الأبيض", 'birth_day' => 29, 'birth_month' => 2]);
$cust('cu_warn', ['name' => 'زبونٌ منبَّه', 'phone' => '٩٣٣٣٤٤٤٤', 'alert_type' => 'warning', 'alert_reason' => 'يتأخّر في السداد', 'points' => 20]);
$cust('cu_block', ['name' => 'زبونٌ محظور', 'phone' => '94445555', 'alert_type' => 'block']);
$cust('cu_nolang', ['name' => 'بلا لغة', 'phone' => '95556666', 'language' => null, 'birth_day' => $today->copy()->addDays(5)->day, 'birth_month' => $today->copy()->addDays(5)->month]);
$cust('cu_twin1', ['name' => 'متشابهان']); $cust('cu_twin2', ['name' => 'متشابهان', 'contact_phone' => '96667777']);
$cust('cu_credit', ['name' => 'شركة الآجل', 'phone' => '97778888', 'allow_credit_sales' => true, 'credit_limit' => 100, 'points' => 1000]);
$cust('cu_month', ['name' => 'شركة الشهريّة', 'phone' => '97779999', 'allow_credit_sales' => true, 'monthly_billing' => true]);
$cust('cu_nophone', ['name' => 'بلا هاتف']);
$cust('cu_gone', ['name' => 'محذوف', 'phone' => '90000001']); Customer::find($id['cu_gone'])->delete();
$cust('cu_other', ['name' => 'زبون الجار', 'phone' => '91234567'], 2);

// ── الكتالوج
Ledger::ensureSystemAccounts(1); Ledger::ensureSystemAccounts(2);
$cat = fn (string $n, ?string $en = null, array $x = []) => Category::create($x + ['business_id' => 1, 'name' => $n, 'name_en' => $en, 'color' => 'success'])->id;
$flowers = $cat('ورد', 'Flowers', ['color' => '#112233']); $gifts = $cat('هدايا'); $cat('باقات', 'باقات');
$prod = function (string $k, array $a, int $bid = 1) use (&$id) { $id[$k] = Product::create($a + ['business_id' => $bid, 'price' => 1, 'cost' => 0.4, 'quantity' => 100, 'alert_qty' => 5, 'active' => true, 'sku' => strtoupper($k)])->id; };
$prod('p_rose', ['name' => 'وردة جوريّة', 'name_en' => 'Rose', 'price' => 2.5, 'cost' => 1.1, 'category_id' => $flowers, 'barcode' => '6281001', 'description' => 'وردةٌ حمراء', 'description_en' => 'Red rose', 'description_pos_enabled' => true]);
$prod('p_disc', ['name' => 'باقة مخفّضة', 'price' => 12.345, 'cost' => 6.789, 'discount' => 15, 'category_id' => $flowers]);
$prod('p_exempt', ['name' => 'معفى', 'price' => 3, 'tax' => 0]); $prod('p_ten', ['name' => 'بعشرة', 'price' => 7.777, 'cost' => 3.333, 'tax' => 10]);
$prod('p_service', ['name' => 'خدمة', 'tracks_stock' => false, 'price' => 3, 'cost' => 0]);
$prod('p_low', ['name' => 'قليل', 'quantity' => 2, 'price' => 4]); $prod('p_out', ['name' => 'نافد', 'quantity' => 0]);
$prod('p_off', ['name' => 'موقوف', 'active' => false]); $prod('p_web', ['name' => 'للموقع', 'pos_enabled' => false]);
$prod('p_vase', ['name' => 'مزهريّة', 'price' => 6, 'cost' => 2.25, 'category_id' => $gifts]);
$prod('p_card', ['name' => 'بطاقة إهداء', 'price' => 0.5, 'is_gift_card' => true]);
$prod('p_box', ['name' => 'صندوق ورد', 'name_en' => 'Flower box', 'price' => 9, 'cost' => 3, 'category_id' => $flowers]);
$prod('p_ribbon', ['name' => 'شريط', 'price' => 0.335, 'cost' => 0.111, 'quantity' => 5000]);
$prod('p_other', ['name' => 'صنف الجار'], 2);
$variant = function (string $k, int $p, array $a) use (&$id) { $id[$k] = ProductVariant::create($a + ['business_id' => 1, 'product_id' => $p, 'active' => true])->id; };
$variant('v_s', $id['p_box'], ['name' => 'صغير', 'name_en' => 'Small', 'price' => 9, 'sku' => 'BOX-S', 'sort_order' => 1]);
$variant('v_l', $id['p_box'], ['name' => 'كبير', 'price' => 15.5, 'sku' => 'BOX-L', 'sort_order' => 2]);
$variant('v_off', $id['p_box'], ['name' => 'مقاس موقوف', 'price' => 1, 'active' => false, 'sort_order' => 3]);
$recipe = fn (int $p, ?int $v, int $c, $q, $w = 0) => RecipeItem::create(['business_id' => 1, 'product_id' => $p, 'variant_id' => $v, 'component_product_id' => $c, 'quantity' => $q, 'wastage_percent' => $w]);
$recipe($id['p_box'], $id['v_s'], $id['p_rose'], 3, 5); $recipe($id['p_box'], $id['v_l'], $id['p_rose'], 7.5); $recipe($id['p_box'], null, $id['p_ribbon'], 1.25);
$addon = function (string $k, array $a) use (&$id) { $id[$k] = Addon::create($a + ['business_id' => 1, 'price' => 0.75, 'active' => true])->id; };
$addon('a_wrap', ['name' => 'تغليف', 'name_en' => 'Wrapping']);
$addon('a_vase', ['name' => 'مزهريّة مع الباقة', 'price' => 6, 'inventory_product_id' => $id['p_vase'], 'inventory_quantity' => 1]);
$addon('a_off', ['name' => 'إضافة موقوفة', 'active' => false]); $addon('a_web', ['name' => 'للموقع وحده', 'pos_enabled' => false]);
$addon('a_link', ['name' => 'خاصّة بالمزهريّة', 'price' => 1.25]);
DB::table('product_addons')->insert(['business_id' => 1, 'product_id' => $id['p_vase'], 'addon_id' => $id['a_link'], 'sort_order' => 1, 'created_at' => now(), 'updated_at' => now()]);
foreach ([['C5PCT', 'نسبة', 10, 0], ['C5FIX', 'مبلغ', 1.505, 0], ['C5MIN', 'نسبة', 10, 50], ['C5ONCE', 'نسبة', 20, 0]] as [$code, $type, $v, $min]) {
    $id[$code] = Coupon::create(['business_id' => 1, 'code' => $code, 'type' => $type, 'value' => $v, 'min_order' => $min, 'active' => true] + ($code === 'C5ONCE' ? ['per_customer_limit' => 1] : []))->id;
}
foreach ([['C5OFF', ['active' => false]], ['C5OLD', ['expires_at' => now()->subDays(2)]], ['C5TODAY', ['expires_at' => now()->startOfDay()]], ['C5USED', ['max_uses' => 2, 'used_count' => 2]]] as [$code, $x]) { $id[$code] = Coupon::create($x + ['business_id' => 1, 'code' => $code, 'type' => 'نسبة', 'value' => 12.5, 'min_order' => 0, 'active' => true])->id; }
$season = function (string $k, string $from, string $to, array $products, array $x = []) use (&$id) { $s = Season::create($x + ['business_id' => 1, 'name' => "موسم $k", 'starts_at' => $from, 'ends_at' => $to, 'active' => true, 'show_in_pos' => true]); $s->products()->sync($products); $id["s_$k"] = $s->id; };
$season('now', now()->subDays(3)->toDateString(), now()->addDays(10)->toDateString(), [$id['p_rose'], $id['p_box']], ['name_en' => 'Season now']);
$season('yearly', now()->subYears(2)->subDays(1)->toDateString(), now()->subYears(2)->addDays(4)->toDateString(), [$id['p_vase']], ['repeats' => true]);
$season('past', now()->subDays(30)->toDateString(), now()->subDays(20)->toDateString(), [$id['p_rose']]);
$season('empty', now()->subDays(3)->toDateString(), now()->addDays(10)->toDateString(), []);

// ── الإعدادات والمصروفات والرواتب
foreach (['vat_enabled' => '1', 'vat_rate' => '5', 'custom_occasions' => json_encode(['افتتاح', ' افتتاح ', 'يوم المعلّم'], JSON_UNESCAPED_UNICODE), 'staff_sees_performance' => '1', 'inv_prefix' => 'C5-'] as $k => $v) { Setting::updateOrCreate(['business_id' => 1, 'key' => $k], ['value' => $v]); }
foreach ([['إيجار', null], ['ضيافة', 'marketing'], ['قرطاسيّة', null]] as [$n, $k]) { ExpenseType::create(['business_id' => 1, 'name' => $n, 'account_key' => $k]); }
User::where('id', $id['cashier_a'])->update(['basic_salary' => 250.5, 'allowances' => 30, 'job_title' => null, 'phone' => '99887766']);
foreach ([['2026-10-01', 'مدفوع', true], ['2026-11-01', 'معتمد', false], ['2026-12-01', 'مسودة', false]] as $i => [$period, $status, $paid]) {
    $run = PayrollRun::create(['business_id' => 1, 'number' => 'PR-'.($i + 1), 'period' => $period, 'status' => $status]);
    PayrollLine::create(['payroll_run_id' => $run->id, 'user_id' => $id['cashier_a'], 'employee_name' => 'كاشير', 'basic' => 250.5, 'allowances' => 30, 'overtime' => 5.125, 'deductions' => 1.005, 'net' => 284.62, 'paid' => $paid, 'paid_at' => $paid ? '2026-11-02 08:00:00' : null]);
}

// ── ورقُ التجهيز في طابور الصندوق
Business::whereKey(1)->update(['customer_invoice_preparation_enabled' => true]);
foreach (['wait' => [1, null, PrintJob::PENDING], 'mine' => [1, $t1->id, PrintJob::PENDING], 'other' => [1, $t1b->id, PrintJob::PENDING], 'stray' => [1, $t1c->id, PrintJob::PENDING], 'claimed' => [1, $t1->id, PrintJob::CLAIMED], 'late' => [1, $t1->id, PrintJob::CLAIMED], 'asked' => [1, $t1->id, PrintJob::REQUESTED], 'old' => [1, null, PrintJob::PENDING], 'b2' => [2, null, PrintJob::PENDING], 'done' => [1, $t1->id, PrintJob::PRINTED]] as $k => [$branch, $dev, $status]) {
    $n = count(array_filter(array_keys($id), fn ($x) => str_starts_with((string) $x, 'j_'))) + 1;
    $inv = CustomerInvoice::create(['business_id' => 1, 'customer_id' => $id['cu_plain'], 'branch_id' => $branch, 'number' => sprintf('CINV-%06d', $n), 'status' => 'صادرة', 'issued_at' => '2026-12-0'.min(9, $n), 'due_at' => '2026-12-20', 'total' => 10.5 * $n, 'subtotal' => 10.5 * $n, 'customer_name' => 'سالم']);
    $prep = CustomerInvoicePreparation::create(['business_id' => 1, 'customer_invoice_id' => $inv->id, 'branch_id' => $branch, 'fulfillment_type' => 'pickup', 'scheduled_for' => '2026-12-30 10:00:00']);
    $claimed = $status !== PrintJob::PENDING;
    $j = PrintJob::create(['business_id' => 1, 'branch_id' => $branch, 'pos_device_id' => $dev, 'kind' => PrintJob::KIND_INVOICE_INTERNAL, 'subject_type' => 'customer_invoice_preparation', 'subject_id' => $prep->id, 'dedupe_key' => "k:$k", 'status' => $status, 'attempts' => $claimed ? 1 : 0,
        'claimed_by_device_id' => $claimed ? $dev : null, 'claimed_at' => $claimed ? now() : null, 'claim_expires_at' => $status === PrintJob::CLAIMED ? ($k === 'late' ? now()->subMinutes(5) : now()->addDay()) : null, 'requested_at' => $status === PrintJob::REQUESTED ? now() : null]);
    if ($k === 'old') { DB::table('print_jobs')->where('id', $j->id)->update(['updated_at' => now()->subHours(30)]); }
    $id["j_$k"] = $j->id;
}
$id['cipher'] = Illuminate\Support\Facades\Crypt::encryptString('synthetic-token'); // رمزُ وصلةٍ اصطناعيّ (‎cast: encrypted‎)
echo json_encode(['id' => $id, 'cookies' => $cookies]);
