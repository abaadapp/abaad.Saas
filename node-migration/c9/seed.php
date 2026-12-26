<?php
// C9 — بياناتُ القسم الاصطناعيّة، تُكتب بنماذج Laravel وخدماته (تُنادى من c9/world.mjs والقاعدةُ ملتقطة، ثمّ تعود كما كانت). يطبع المعرّفات JSON.
if (! getenv('C9_WORLD')) { fwrite(STDERR, "يُنادى من c9/world.mjs وحده: القاعدةُ تُلتقط قبله وتعود بعده\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, BranchGooglePlace, Coupon, Customer, GoogleBusinessAccount, GoogleBusinessReview, Order, OrderItem, PointTransaction, Product, Review, Setting, User};
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\{Crypt, DB};
DB::beginTransaction();
$id = [];
$at = fn (string $s) => Carbon::parse($s);
$user = fn (string $e) => User::where('email', "$e@poc.test")->first();
$pw = $user('admin_a')->password;
$people = [
    ['c9_market', 1, 'sales', ['permissions' => ['marketing', 'dashboard']]],
    ['c9_web', 1, 'cashier', ['permissions' => ['website', 'marketing']]],
    ['c9_conf', 1, 'cashier', ['permissions' => ['website', 'marketing', 'website.configure']]],
    ['c9_integ', 1, 'cashier', ['permissions' => ['integrations', 'marketing']]],
    ['c9_bound', 1, 'manager', []],
    ['c9_ribbon', 5, 'cashier', ['permissions' => ['website', 'marketing', 'website.configure']]],
];
foreach ($people as [$key, $biz, $role, $extra]) {
    $u = User::create(['business_id' => $biz, 'name' => "موظف $key", 'email' => "$key@poc.test", 'role' => $role, 'status' => 'نشط', 'password' => 'x', 'permissions_known' => '2027-01'] + $extra);
    DB::table('users')->where('id', $u->id)->update(['password' => $pw]);
    $id[$key] = $u->id;
}
$b = Branch::where('business_id', 1)->orderBy('id')->pluck('id')->all();
[$id['b1'], $id['b2']] = $b;
$id['b3'] = Branch::create(['business_id' => 1, 'name' => 'فرع ثالث & "خاص"', 'phone' => '99'])->id;
$gone = Branch::create(['business_id' => 1, 'name' => 'فرع محذوف']); $gone->delete(); $id['bdead'] = $gone->id;
$id['bother'] = Branch::where('business_id', 2)->orderBy('id')->value('id');
DB::table('branch_user')->insert(['user_id' => $id['c9_bound'], 'branch_id' => $b[1], 'created_at' => now(), 'updated_at' => now()]);

// العملاء والنقاط
$cust = [];
foreach ([['سالم التجربة', 120], ['زبون بلا نقاط', 0], ['Fatima Test', 45], ['عميل % خاص', 7], ['محذوف', 30]] as [$n, $p]) $cust[] = Customer::create(['business_id' => 1, 'name' => $n, 'phone' => '9'.random_int(1000000, 9999999), 'points' => $p]);
Customer::whereKey($cust[4]->id)->first()->delete();
$id['customer'] = $cust[0]->id; $id['customer_other'] = Customer::create(['business_id' => 2, 'name' => 'زبون الجار', 'points' => 9])->id;
foreach ([['earn', 50, '2 years ago'], ['earn', 70, '40 days ago'], ['redeem', 20, '10 days ago'], ['earn', 5, 'now'], ['adjust', 3, 'yesterday']] as $i => [$type, $pts, $when]) {
    $t = PointTransaction::record($cust[$i % 5], $type, $pts, 100 + $i, null, $i % 2 ? null : 'ملاحظة '.$i);
    DB::table('point_transactions')->where('id', $t->id)->update(['created_at' => $at($when)]);
}

// الكوبونات
foreach ([
    ['C9A', 'نسبة', 10, ['max_uses' => 5, 'used_count' => 5]], ['C9B', 'نسبة', 12.5, ['expires_at' => now()->toDateString(), 'per_customer_limit' => 1, 'per_customer_since' => now()->subDays(3)]],
    ['C9C', 'مبلغ', 1.505, ['expires_at' => now()->subDay()->toDateString(), 'used_count' => 2]], ['C9D', 'مبلغ', 1234.5, ['active' => false, 'min_order' => 10]], ['C9E', 'مبلغ', 3, ['max_uses' => 3, 'used_count' => 1, 'expires_at' => now()->addMonth()->toDateString()]],
] as [$code, $type, $value, $extra]) $id[$code] = Coupon::create(['business_id' => 1, 'code' => $code, 'type' => $type, 'value' => $value, 'active' => true] + $extra)->id;

// طلبٌ وبندُه لتقييم المنتج
$product = Product::where('business_id', 1)->orderBy('id')->first();
$id['product'] = $product?->id; $id['product_other'] = Product::where('business_id', 2)->value('id');
$order = Order::withoutEvents(fn () => Order::create(['business_id' => 1, 'branch_id' => $b[0], 'number' => 'C9-1', 'total' => 5, 'subtotal' => 5, 'status' => 'مكتمل', 'customer_id' => $cust[0]->id, 'ordered_at' => now()]));
$item = OrderItem::create(['order_id' => $order->id, 'product_id' => $product?->id, 'name' => 'وردة', 'variant_name' => 'كبير', 'quantity' => 1, 'price' => 5, 'total' => 5]);
$plain = OrderItem::create(['order_id' => $order->id, 'product_id' => $product?->id, 'name' => 'وردة صغيرة', 'quantity' => 1, 'price' => 5, 'total' => 5]);
DB::table('coupon_redemptions')->insert(['business_id' => 1, 'coupon_id' => $id['C9E'], 'order_id' => $order->id, 'customer_id' => $cust[0]->id, 'customer_key' => 'c:'.$cust[0]->id, 'redeemed_at' => now(), 'created_at' => now(), 'updated_at' => now()]);

// التقييمات
$rv = [
    [5, 'خدمة ممتازة', 'معلّق', ['customer_id' => $cust[0]->id]], [4, null, 'منشور', ['author_name' => 'زائرة']], [1, 'سيئ جدًا 100%', 'مرفوض', ['author_name' => null]],
    [3, '', 'منشور', ['customer_id' => $cust[4]->id, 'author_name' => 'اسم محفوظ']], [5, 'منتج رائع', 'منشور', ['type' => 'product', 'product_id' => $product?->id, 'order_id' => $order->id, 'order_item_id' => $item->id, 'customer_id' => $cust[2]->id]],
    [2, 'منتج صغير', 'معلّق', ['type' => 'product', 'product_id' => $product?->id, 'order_id' => $order->id, 'order_item_id' => $plain->id, 'author_name' => '0']], [4, 'قديم', 'منشور', ['order_id' => $order->id, 'reply' => 'شكرا', 'replied_at' => $at('2026-11-02 23:59:59')]],
];
foreach ($rv as $i => [$stars, $text, $status, $extra]) {
    $r = Review::create(['business_id' => 1, 'rating' => $stars, 'comment' => $text, 'status' => $status] + $extra);
    DB::table('reviews')->where('id', $r->id)->update(['created_at' => $at(['now', '1 day ago', '9 days ago', '35 days ago', '70 days ago', '400 days ago', '2 years ago'][$i])]);
    $id['r'.($i + 1)] = $r->id;
}
for ($i = 0; $i < 23; $i++) Review::create(['business_id' => 1, 'rating' => 1 + $i % 5, 'comment' => "تعليق $i", 'status' => 'منشور', 'author_name' => "كاتب $i"]);
$id['rother'] = Review::create(['business_id' => 2, 'rating' => 5, 'comment' => 'للجار', 'status' => 'معلّق'])->id;

// Google: مفتاحُ متجرٍ ومكانان، وحسابُ ملفّ أعمال بتقييماته
$key = 'AIzaC9LocalOnlyKey-0123456789';
Setting::create(['business_id' => 1, 'key' => 'google_api_key', 'value' => Crypt::encryptString($key)]);
$places = ['b1' => 'ChIJc9placeAAAAAAAAAAAA1', 'b2' => 'ChIJc9placeAAAAAAAAAAAA2'];
foreach ($places as $k => $pid) BranchGooglePlace::create(['branch_id' => $id[$k], 'place_id' => $pid, 'place_name' => "مكان $k", 'maps_url' => $k === 'b1' ? 'https://maps.google.com/?cid=1' : null, 'rating' => 4.5, 'review_count' => 12, 'synced_at' => $k === 'b1' ? now() : now()->subDay(), 'linked_at' => now()->subMonth()]
    + ($k === 'b1' ? ['gbp_location' => 'locations/11', 'gbp_account' => 'accounts/1', 'gbp_synced_at' => now()->subDay()] : []));
GoogleBusinessAccount::create(['business_id' => 1, 'access_token' => 'c9-access', 'refresh_token' => 'c9-refresh', 'token_expires_at' => now()->addDay(), 'account_email' => 'shop@example.test', 'account_name' => 'accounts/1', 'linked_at' => now()->subMonth(), 'synced_at' => now()->subDay()]);
foreach ([['g1', 'b1', 5, 'رائع', null, null], ['g2', 'b1', 1, null, 'نعتذر', null], ['g3', 'b2', 3, 'عادي', null, null], ['g4', 'b1', 2, 'اختفى', null, now()], ['g5', 'bother', 4, 'للجار', null, null]] as $i => [$rid, $br, $stars, $text, $reply, $goneAt])
    $id[$rid] = GoogleBusinessReview::create(['branch_id' => $id[$br], 'review_id' => "rev-$rid", 'rating' => $stars, 'comment' => $text, 'author' => "كاتب $rid", 'reviewed_at' => $at('2026-12-0'.($i + 1).' 10:00:00'), 'reply' => $reply, 'replied_at' => $reply ? now() : null, 'first_seen_at' => now(), 'gone_at' => $goneAt])->id;
for ($i = 0; $i < 27; $i++) GoogleBusinessReview::create(['branch_id' => $id['b1'], 'review_id' => "many-$i", 'rating' => 1 + $i % 5, 'comment' => "كثير $i", 'reviewed_at' => $at('2026-10-01')->addHours($i), 'first_seen_at' => now()]);
foreach (glob(__DIR__.'/seed.d/*.php') as $f) require $f; // بذورُ بقيّة القسم
foreach (User::where('email', 'like', '%@poc.test')->withTrashed()->get(['id', 'email']) as $u) $id[str_replace('@poc.test', '', $u->email)] ??= $u->id;
getenv('C9_DRY') ? DB::rollBack() : DB::commit();
echo json_encode($id, JSON_UNESCAPED_UNICODE)."\n";
