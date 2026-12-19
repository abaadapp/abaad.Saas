<?php
// T4 — بيانات اصطناعيّة بالكامل. لا متجر حقيقيّ ولا بريد حقيقيّ.
require __DIR__.'/boot.php';
use App\Models\{Business, Branch, Plan, User};
use Illuminate\Support\Facades\{DB, Hash};

if (User::count() > 0) { echo "already seeded\n"; exit(0); }
$pw = Hash::make(trim(file_get_contents(dirname(__DIR__).'/secrets/test-user-password.txt')));
$plan = Plan::create(['name' => 'باقة تجريبيّة', 'code' => 'poc', 'monthly_price' => 0, 'yearly_price' => 0, 'max_branches' => 5, 'max_employees' => 50, 'max_products' => 1000, 'features' => [], 'capabilities' => null, 'color' => 'primary', 'is_popular' => false]);

$shop = function (string $name, array $extra = []) use ($plan) {
    return Business::create(array_merge(['name' => $name, 'owner_name' => 'مالك تجريبي', 'plan_id' => $plan->id, 'status' => 'نشط', 'starts_at' => now()->subYear()->toDateString(), 'ends_at' => now()->addYear()->toDateString(), 'city' => 'مسقط'], $extra));
};
$A = $shop('متجر أ (تجريبي)');
$B = $shop('متجر ب (تجريبي)');
$C = $shop('متجر ج — اشتراك منتهٍ', ['ends_at' => now()->subDays(60)->toDateString()]);
$D = $shop('متجر د — معطّل', ['status' => 'معطل']);
$E = $shop('متجر هـ — ضمن المهلة', ['ends_at' => now()->subDays(3)->toDateString()]);

$branches = [];
foreach ([$A, $B, $C, $D, $E] as $s) {
    foreach (['الرئيسي', 'الثاني'] as $i => $n) {
        $branches[$s->id][] = Branch::create(['business_id' => $s->id, 'name' => "فرع {$n} — {$s->name}", 'phone' => '9000'.$s->id.'00'.$i, 'address' => 'عنوان اصطناعي'])->id;
    }
}
$u = function (string $key, ?Business $b, string $role, array $extra = []) use ($pw) {
    return User::create(array_merge(['business_id' => $b?->id, 'name' => "مستخدم {$key}", 'email' => "{$key}@poc.test", 'role' => $role, 'status' => 'نشط', 'password' => 'x'], $extra))->forceFill(['password' => $pw])->saveQuietly();
};
// القيمة تُكتب مهشَّرة مرّةً واحدة: forceFill يتجاوز cast الـhashed لأنّها مهشَّرة أصلًا
$u('super', null, 'super_admin');
$u('psales', null, 'platform_sales');
foreach (['admin', 'manager', 'accountant', 'inventory', 'sales', 'delivery', 'cashier'] as $role) { $u("{$role}_a", $A, $role); }
$u('suspended_a', $A, 'sales', ['status' => 'موقوف']);
$u('manual_a', $A, 'cashier', ['permissions' => ['settings', 'products', 'pos']]);
$u('manualempty_a', $A, 'sales', ['permissions' => []]);
$u('bound_a', $A, 'manager');
DB::table('branch_user')->insert(['user_id' => User::where('email', 'bound_a@poc.test')->value('id'), 'branch_id' => $branches[$A->id][1], 'created_at' => now(), 'updated_at' => now()]);
$u('removed_a', $A, 'sales');
User::where('email', 'removed_a@poc.test')->first()->delete();
$u('admin_b', $B, 'admin');
$u('cashier_b', $B, 'cashier');
$u('admin_c', $C, 'admin');
$u('admin_d', $D, 'admin');
$u('admin_e', $E, 'admin');
echo 'users='.User::withTrashed()->count().' businesses='.Business::count().' branches='.Branch::count()."\n";
