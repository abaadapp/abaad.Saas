<?php
// C10 — ما يلزم أبوابَ الدخول من بيانات، بأدوات Laravel نفسها: إطلاقُ سياسة الإضافات (شرطُ التسجيل)، وبريدُ الاستعادة بأحواله، وجهازُ صندوقٍ مفعَّل.
// يعيد JSON بالمعرّفات. تُنادى داخل لقطةٍ تُستعاد بعد الاختبار.
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, Business, Plan, PosDevice, Setting, SubscriptionAddon, User};
use App\Support\Addons\{Catalog, PricingPolicy};
use Illuminate\Support\Facades\DB;
use App\Support\{MerchantAccount, PlanFeatures, UserSessions};

$basic = Plan::firstOrCreate(['code' => Plan::CODE_BASIC], ['name' => 'الأساسية', 'name_en' => 'Basic', 'monthly_price' => 9.9, 'yearly_price' => 99, 'max_branches' => 1, 'max_employees' => 3, 'max_products' => 0]);
$basic->forceFill(['capabilities' => array_slice(PlanFeatures::keys(), 0, 3)])->save();
PricingPolicy::setPlanPrice($basic, PricingPolicy::ADDONS, 9.9, 99);
SubscriptionAddon::where('capability', Catalog::POS)->first()->plans()->syncWithoutDetaching([$basic->id => ['mode' => Catalog::ELIGIBLE]]);
SubscriptionAddon::where('capability', 'loyalty')->first()->plans()->syncWithoutDetaching([$basic->id => ['mode' => Catalog::INCLUDED]]);
PricingPolicy::setEnabled(true);

// متجرٌ على سياسة الإضافات (هـ) له إضافةٌ مشتراةٌ وأخرى منتهية وثالثةٌ ممنوحة، وطلبٌ قائم؛ وعقدٌ يفصل واتساب لمتجر ب
App\Models\Business::whereKey(5)->update(['pricing_policy' => PricingPolicy::ADDONS, 'plan_id' => $basic->id, 'ends_at' => now()->addMonths(2)->toDateString()]);
foreach (SubscriptionAddon::orderBy('id')->get() as $i => $a) if (! $a->plans()->whereKey($basic->id)->exists()) $a->plans()->attach($basic->id, ['mode' => $a->capability === null ? Catalog::INCLUDED : Catalog::ELIGIBLE]);
SubscriptionAddon::where('capability', Catalog::WA_API)->first()->plans()->syncWithoutDetaching([1 => ['mode' => Catalog::ELIGIBLE]]);
$addon = fn (string $c) => SubscriptionAddon::where('capability', $c)->first();
$held = fn (int $b, string $c, array $o) => App\Models\BusinessAddon::create($o + ['business_id' => $b, 'subscription_addon_id' => $addon($c)->id, 'quantity' => 1, 'source' => 'purchase', 'cycle' => 'monthly', 'unit_price' => 2.9, 'starts_at' => now()->subDays(3)->toDateString(), 'ends_at' => now()->addDays(27)->toDateString(), 'renews' => true])->id;
$ent = [$held(5, 'marketing_tools', []), $held(5, 'branches', ['quantity' => 3, 'unit_price' => 9.9, 'cycle' => 'yearly']), $held(5, 'website', ['ends_at' => now()->subDay()->toDateString()]), $held(5, 'gift_orders', ['source' => 'grant', 'cycle' => null, 'unit_price' => 0, 'ends_at' => null]), $held(1, 'loyalty', []), $held(5, 'whatsapp', ['cancelled_at' => now()])];
DB::table('subscription_agreements')->insert(['business_id' => 2, 'reference_plan_id' => 1, 'features' => '{}', 'limits' => '{}', 'strict_integrations' => true, 'version' => 1, 'terms' => '{}', 'created_at' => now(), 'updated_at' => now()]);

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
    'prefix' => config('cache.prefix'), 'basic' => $basic->id, 'branch' => $branch->id, 'device' => $device->id, 'ent' => $ent, 'dead' => $dead->id,
    'users' => User::withTrashed()->pluck('id', 'email')]), "\n";
