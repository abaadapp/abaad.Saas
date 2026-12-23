<?php
// C10 — ما يلزم أبوابَ الدخول من بيانات، بأدوات Laravel نفسها: إطلاقُ سياسة الإضافات (شرطُ التسجيل)، وبريدُ الاستعادة بأحواله، وجهازُ صندوقٍ مفعَّل.
// يعيد JSON بالمعرّفات. تُنادى داخل لقطةٍ تُستعاد بعد الاختبار.
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, Business, Plan, PosDevice, Setting, SubscriptionAddon, User};
use App\Support\Addons\{Catalog, PricingPolicy};
use App\Support\{MerchantAccount, PlanFeatures, UserSessions};

$basic = Plan::firstOrCreate(['code' => Plan::CODE_BASIC], ['name' => 'الأساسية', 'name_en' => 'Basic', 'monthly_price' => 9.9, 'yearly_price' => 99, 'max_branches' => 1, 'max_employees' => 3, 'max_products' => 0]);
$basic->forceFill(['capabilities' => array_slice(PlanFeatures::keys(), 0, 3)])->save();
PricingPolicy::setPlanPrice($basic, PricingPolicy::ADDONS, 9.9, 99);
SubscriptionAddon::where('capability', Catalog::POS)->first()->plans()->syncWithoutDetaching([$basic->id => ['mode' => Catalog::ELIGIBLE]]);
SubscriptionAddon::where('capability', 'loyalty')->first()->plans()->syncWithoutDetaching([$basic->id => ['mode' => Catalog::INCLUDED]]);
PricingPolicy::setEnabled(true);

$user = fn (string $key) => User::withTrashed()->where('email', "$key@poc.test")->first();
$user('sales_a')->forceFill(['recovery_email' => 'sales.recovery@example.test', 'recovery_email_verified_at' => now()->subDay()])->save();
$user('inventory_a')->forceFill(['recovery_email' => ' Pending.Mail@Example.test '])->save();
$user('accountant_a')->forceFill(['recovery_email' => 'inside@abaadapp.om', 'recovery_email_verified_at' => now()->subDay()])->save();
$user('suspended_a')->forceFill(['recovery_email' => 'suspended@example.test', 'recovery_email_verified_at' => now()->subDay()])->save();
// حسابٌ على نطاق أبعاد: رابطُه يذهب إلى بريد متجره (متجر أ له بريد، وب بلا بريد)
Business::whereKey(1)->update(['email' => 'owner.a@example.test']);
$hash = $user('admin_a')->password;
foreach ([[1, 'shop_a'], [2, 'shop_b']] as [$biz, $name]) {
    $u = User::create(['business_id' => $biz, 'name' => "حساب $name", 'email' => MerchantAccount::email($name), 'role' => 'admin', 'status' => 'نشط', 'password' => 'placeholder-1']);
    $u->forceFill(['password' => $hash])->saveQuietly();
}

foreach (['company' => 'أبعاد', 'official_email' => 'hello@example.test', 'phone' => '70000000', 'website' => 'https://example.test'] as $k => $v) Setting::updateOrCreate(['business_id' => null, 'key' => $k], ['value' => $v]);
// تذاكرُ صندوقٍ حيّةٌ لأصحابها: يلغيها الخروجُ وتبديلُ الكلمة
$branch = Branch::where('business_id', 1)->orderBy('id')->first();
$device = PosDevice::create(['business_id' => 1, 'branch_id' => $branch->id, 'name' => 'صندوق المدخل', 'token_hash' => hash('sha256', str_repeat('d', 64)), 'status' => PosDevice::ACTIVE, 'activated_at' => now(), 'last_seen_at' => now()]);
$dead = PosDevice::create(['business_id' => 1, 'branch_id' => $branch->id, 'name' => 'ملغى', 'token_hash' => hash('sha256', str_repeat('e', 64)), 'status' => PosDevice::REVOKED]);
foreach (['sales_a', 'cashier_a', 'admin_a'] as $i => $key) DB::table('pos_till_tickets')->insert(['business_id' => 1, 'user_id' => $user($key)->id, 'cashier_id' => $user('cashier_a')->id, 'session_hash' => "seed-$i", 'nonce' => "seed-$i", 'issued_at' => now(), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now()]);
echo json_encode(['weak' => password_hash(trim(file_get_contents(dirname(__DIR__).'/secrets/test-user-password.txt')), PASSWORD_BCRYPT, ['cost' => 10]), 'code' => password_hash('123456', PASSWORD_BCRYPT, ['cost' => 12]),
    'prefix' => config('cache.prefix'), 'basic' => $basic->id, 'branch' => $branch->id, 'device' => $device->id, 'dead' => $dead->id,
    'users' => User::withTrashed()->pluck('id', 'email')]), "\n";
