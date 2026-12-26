<?php

// C2 — متاجرُ أنواع الاشتراك: كلُّ طريقٍ تُفتح به ميزةٌ للتاجر أو تُغلق (باقة، إضافة، اتفاقٌ موقَّع، سياسة addons_v1)، للقائم والجديد.
// يُستدعى من آخر c2/seed.php (يستعمل دوالَّه: $call و$sell و$at و$expense). البيعُ من مسار الصندوق، والاشتراكُ من خدمات Laravel نفسها:
// AddonOrders::grant/end وAgreementEditor::apply وNewCompanyAgreement::seal وPricingPolicy::migrate. ومتجرٌ واحدٌ حُرِّف اتفاقُه بيده (صفٌّ كتبته نسخةٌ أقدم).
use App\Models\{Branch, BranchStock, Business, Category, Currency, Plan, Product, SubscriptionAddon, SubscriptionAgreement, User};
use App\Support\{Ledger, PlanFeatures};
use App\Support\Addons\{AddonOrders, PricingPolicy};
use App\Support\Agreements\{AgreementEditor, NewCompanyAgreement};
use Illuminate\Support\Facades\{Auth, DB};

$super = User::where('email', 'super@poc.test')->firstOrFail();
$all = array_keys(PlanFeatures::CAPABILITIES);
$mkPlan = fn (string $code, string $name, ?array $caps) => Plan::create(['code' => $code, 'name' => $name, 'monthly_price' => 9.9, 'yearly_price' => 99, 'max_branches' => 3, 'max_employees' => 5, 'max_products' => 100, 'features' => [], 'capabilities' => $caps, 'color' => 'info', 'is_popular' => false]);
$plans = ['ent' => $plan, 'cut' => $basic, 'open' => $mkPlan('c2-open', 'باقة C2 بلا تحديد', null), 'shut' => $mkPlan('c2-shut', 'باقة C2 «المغلقة» & الصغرى', []), 'basic' => $mkPlan('c2-p-basic', 'الأساسيّة', ['reports_advanced'])]; // رموزُ C2 وحدها: ‎basic‎ يصنعه C10 وC12 وC15 في بذورهم؛ وفحصُ PL يعيره لها لحظةً ثمّ يعيده
// ما تشمله باقةُ المؤسّسات وحدها في السياسة الجديدة: نقطةُ البيع والموقعُ مشمولان، والولاءُ معروضٌ للشراء
foreach ([['pos', 'included'], ['website', 'included'], ['loyalty', 'eligible']] as [$code, $mode]) { DB::table('subscription_addon_plans')->updateOrInsert(['subscription_addon_id' => SubscriptionAddon::where('code', $code)->value('id'), 'plan_id' => $plan->id], ['mode' => $mode, 'created_at' => $now0, 'updated_at' => $now0]); }

$addon = fn (string $code) => SubscriptionAddon::where('code', $code)->firstOrFail();
$grant = function (Business $b, string $code, string $from, ?string $ends = null, int $n = 1) use ($at, $addon, $super, $now0) { $at($from); $row = AddonOrders::grant($b->fresh(), $addon($code), $n, $ends ?? $now0->copy()->addMonths(6)->toDateString(), 'منحةٌ اصطناعيّة', $super); $at($now0); return $row; };
$agree = function (Business $b, array $features, array $limits = []) use ($super, $at, $now0) { $at($now0); Auth::guard('web')->setUser($super); return AgreementEditor::apply($b->fresh(), ['features' => $features, 'limits' => $limits], 'اتفاقٌ اصطناعيّ للاختبار', $super); };
$to = fn (Business $b, string $k) => $b->forceFill(['plan_id' => $k === '' ? null : $plans[$k]->id])->save();
$modern = fn (Business $b) => PricingPolicy::migrate($b->fresh(), PricingPolicy::ADDONS, 'نقلٌ اصطناعيّ');

/** متجرٌ صغيرٌ له بيعٌ ومصروفٌ وضريبة: فرعان وصنفان ومالكٌ ومحاسب. يبدأ بباقةٍ مفتوحة ليبيع ثمّ يُوضع على اشتراكه */
$shops = [];
$small = function (string $key, array $more = [], bool $sells = true) use (&$shops, $at, $set, $plan, $owner, $sell, $expense, $call, $now0) {
    $at('2026-03-01 09:00:00'); $i = count($shops) + 1;
    $b = Business::create($more + ['name' => 'متجر باقات '.$key, 'type' => 'محل ورد', 'status' => 'نشط', 'plan_id' => $plan->id, 'starts_at' => '2026-03-01', 'ends_at' => $now0->copy()->addYear()->toDateString()]);
    Currency::create(['business_id' => $b->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]); Ledger::seedChart($b->id);
    $set($b->id, ['vat_enabled' => $i % 2 ? '1' : '0', 'vat_rate' => '5', 'vat_number' => 'OM11'.$i, 'pay_card' => '1']);
    [$b1, $b2] = [Branch::create(['business_id' => $b->id, 'name' => 'الرئيسيّ '.$key]), Branch::create(['business_id' => $b->id, 'name' => 'الثاني '.$key])];
    $people = [];
    foreach (['' => 'admin', '-acc' => 'accountant'] as $s => $role) { $u = User::create(['business_id' => $b->id, 'name' => 'موظّف '.$key.$s, 'email' => 'c2-p-'.$key.$s.'@poc.test', 'password' => 'x', 'role' => $role, 'status' => 'نشط']); $u->forceFill(['password' => $owner->password])->saveQuietly(); $people[$s] = $u; }
    $c = Category::create(['business_id' => $b->id, 'name' => 'ورد']);
    $items = array_map(function ($r) use ($b, $c, $b1, $b2) { [$n, $p, $cost] = $r; $x = Product::create(['business_id' => $b->id, 'sku' => 'P-'.$n, 'name' => $n, 'price' => $p, 'cost' => $cost, 'quantity' => 200, 'alert_qty' => 5, 'category_id' => $c->id, 'active' => true, 'published' => true, 'pos_enabled' => true]); foreach ([$b1, $b2] as $y) { BranchStock::create(['business_id' => $b->id, 'branch_id' => $y->id, 'product_id' => $x->id, 'quantity' => 100]); } return $x; }, [['باقة '.$i, 12.345 + $i / 1000, 4.111], ['شريط '.$i, 0.335, 0.115]]);
    if ($sells) {
        // نصفُ البيسة يردّه الصندوقُ بالإجماليّ الصحيح فيُعاد به (انظر ‎$sell‎)؛ وبيعٌ لم يتمّ يوقف البذر
        $must = function (...$a) use ($sell, $key) { $sell(...[...$a, [], false]) ?? throw new RuntimeException('بيعٌ لم يتمّ: '.$key); };
        $must($people[''], $b1, '2026-04-0'.($i % 9 + 1).' 11:00:00', [[$items[0], 1 + $i % 3], [$items[1], 3]], 'نقدي');
        $must($people[''], $b2, $now0->copy()->subDays(1 + $i % 5)->format('Y-m-d 13:30:00'), [[$items[0], 1]], 'بطاقة');
        $must($people[''], $b1, $now0->copy()->subMinutes(20)->toDateTimeString(), [[$items[1], 7]], 'نقدي');
        $expense($people[''], '2026-04-10', ['type' => 'إيجار', 'amount' => 3.333 + $i, 'method' => 'نقدي', 'branch_id' => $b1->id]);
    }
    $at($now0);

    return $shops[$key] = $b;
};

// ── السياسةُ السابقة: الباقةُ وحدها
$to($small('open'), 'open'); $to($small('noplan'), ''); $to($small('shut'), 'shut'); $to($small('basic'), 'basic');
// ── السياسةُ السابقة وإضافةٌ على باقةٍ مغلقة: ساريةٌ (وفرعٌ زائد)، ثمّ منتهيةٌ وملغاةٌ ومستقبلةٌ لا تفتح
$b = $small('addon'); $to($b, 'shut'); $grant($b, 'whatsapp', '2026-11-01'); $grant($b, 'extra_branch', '2026-11-01', null, 2); $grant($b, 'loyalty', $now0->toDateTimeString(), $now0->toDateString()); // تنتهي اليوم: سارية
$b = $small('ended'); $to($b, 'shut'); $grant($b, 'website', '2026-05-01', '2026-06-01'); $grant($b, 'marketing', $now0->copy()->subDays(9)->toDateTimeString(), $now0->copy()->subDay()->toDateString()); $x = $grant($b, 'whatsapp', '2026-11-01'); AddonOrders::end($x, 'أُنهيت للاختبار');
$x = $grant($b, 'loyalty', '2026-11-01'); $x->update(['starts_at' => $now0->copy()->addDays(3)->toDateString()]);
// موظّفان في متجر «addon» يدخلان بما يتبدّل مع الاشتراك: صندوقُ واتساب وحده (يدخل ما دام واتساب مشترًى)، واللوحةُ مع المنتجات (تُحجب حين يمسك المتجرُ بوتيكًا)
$inboxOnly = User::create(['business_id' => $shops['addon']->id, 'name' => 'موظّف صندوق', 'email' => 'c2-p-addon-inbox@poc.test', 'password' => 'x', 'role' => 'cashier', 'status' => 'نشط']); $inboxOnly->forceFill(['password' => $owner->password, 'permissions' => [], 'whatsapp_inbox' => App\Support\WhatsAppInbox::VIEW, 'permissions_known' => '2027-01'])->saveQuietly();
$shelf = User::create(['business_id' => $shops['addon']->id, 'name' => 'موظّف رفوف', 'email' => 'c2-p-addon-shelf@poc.test', 'password' => 'x', 'role' => 'cashier', 'status' => 'نشط']); $shelf->forceFill(['password' => $owner->password, 'permissions' => ['dashboard', 'products'], 'permissions_known' => '2027-01'])->saveQuietly();
// ── الاتفاقُ الموقَّع على شركةٍ قائمة: يفتح ما أغلقته الباقة، ويغلق ما فتحته
$b = $small('opened'); $to($b, 'shut'); $agree($b, ['reports_advanced' => 'on', 'enterprise_transfers' => 'on', 'enterprise_branch_analytics' => 'on', 'enterprise_weekly_report' => 'on', 'whatsapp' => 'on'], ['branches' => ['mode' => 'custom', 'value' => 7]]);
$b = $small('closed'); $agree($b, ['reports_advanced' => 'off', 'enterprise_transfers' => 'off', 'enterprise_branch_analytics' => 'off', 'enterprise_weekly_report' => 'off', 'whatsapp' => 'off', 'pos' => 'off'], ['employees' => ['mode' => 'unlimited']]); $grant($b, 'whatsapp', '2026-11-01'); // المشترى لا يسحبه الاتفاق
// ── الشركةُ الجديدة: اتفاقُها يُختم يومَ إنشائها، ثمّ بقيت على باقتها، أو رُقّيت، أو نزلت
$b = $small('new', ['starts_at' => $now0->toDateString(), 'registration_source' => Business::SOURCE_PLATFORM_MANUAL], false); NewCompanyAgreement::seal($b->fresh(), 'manual', null, $super);
$b = $small('upgraded'); $to($b, 'shut'); NewCompanyAgreement::seal($b->fresh(), 'manual', null, $super); $to($b, 'ent');
$b = $small('downgraded'); NewCompanyAgreement::seal($b->fresh(), 'manual', null, $super); $agree($b, ['enterprise_branch_analytics' => 'on']); $agree($b, ['loyalty' => 'off']); $to($b, 'cut');
$b = $small('tobasic'); NewCompanyAgreement::seal($b->fresh(), 'manual', null, $super); $to($b, 'basic');
// ── السياسةُ الجديدة: باقةٌ تشمل، وباقةٌ لا تشمل ومعها مشترى، وجديدةٌ مختومة على الأساسيّة بلا نقطة بيع، ومعها اتفاق
$modern($small('v1ent')); $b = $small('v1shut'); $to($b, 'shut'); $modern($b); $grant($b, 'pos', '2026-11-01'); $grant($b, 'whatsapp_own_number', '2026-11-01'); $b->forceFill(['whatsapp_own_allowed' => true])->save();
$b = $small('v1new', ['starts_at' => $now0->toDateString()], false); $to($b, 'basic'); $modern($b); NewCompanyAgreement::seal($b->fresh(), 'manual', null, $super);
$b = $small('v1agreed'); $to($b, 'cut'); $modern($b); $agree($b, ['reports_advanced' => 'on', 'enterprise_transfers' => 'off', 'pos' => 'on']);
// ── في مهلة الانتهاء وعليه اتفاقٌ وإضافة: يُفتح ما دام في المهلة
$b = $small('grace', ['ends_at' => $now0->copy()->subDays(2)->toDateString()]); NewCompanyAgreement::seal($b->fresh(), 'manual', null, $super); $grant($b, 'extra_branch', '2026-11-01');
// ── صفٌّ قديمُ الشكل: قيمٌ غيرُ منطقيّة لا يُؤخذ بها، ومصادرُ مجهولة، وسياسةٌ غير معروفة
$b = $small('odd'); $to($b, 'cut'); SubscriptionAgreement::create(['business_id' => $b->id, 'reference_plan_id' => null, 'features' => ['reports_advanced' => 1, 'enterprise_transfers' => 'false', 'enterprise_branch_analytics' => false, 'nothing' => true], 'limits' => [], 'terms' => ['sources' => ['enterprise_branch_analytics' => 'plan', 'enterprise_weekly_report' => 'plan']]]); DB::table('businesses')->where('id', $b->id)->update(['pricing_policy' => 'addons_v9']);
// ── دفاترُ المنصّة: فواتيرُ واشتراكاتٌ بكلّ حال، على أشهرٍ وسنتين، وبباقةٍ وبلا باقة، وبمبالغَ بيساتُها فرديّة — تقرؤها تقاريرُ المنصّة وملفُّ الفواتير
$year = $now0->year;
foreach ([['open', 'مدفوعة', "$year-01-15", 9.9], ['basic', 'مدفوعة', "$year-01-31", 25.555], ['addon', 'غير مدفوعة', "$year-02-10", 60.125], ['opened', 'مدفوعة', "$year-06-30", 0.005], ['closed', 'ملغاة', "$year-07-01", 77.7], ['v1ent', 'مدفوعة', $now0->toDateString(), 600.125], ['v1ent', 'غير مدفوعة', $now0->toDateString(), 33.333], ['grace', 'مدفوعة', $now0->copy()->endOfMonth()->toDateString(), 12.345], ['shut', 'مدفوعة', ($year - 1).'-12-31', 99], ['noplan', 'مدفوعة', "$year-03-05", 5.5]] as $k => [$shop, $status, $day, $sum]) {
    App\Models\Invoice::create(['number' => sprintf('AB-C2-%04d', $k + 1), 'business_id' => $shops[$shop]->id, 'plan_id' => $shop === 'noplan' ? null : $shops[$shop]->fresh()->plan_id, 'amount' => $sum, 'status' => $status, 'issued_at' => $day, 'note' => $shop === 'noplan' ? '=خدمةٌ بلا باقة' : null]);
}
foreach ([['open', 'نشط', 9.9], ['basic', 'نشط', 25.555], ['basic', 'منتهي', 11.1], ['v1ent', 'نشط', 60.125], ['upgraded', 'نشط', 60.125], ['closed', 'ملغى', 60], ['noplan', 'نشط', 3.335], ['addon', 'نشط', 0.115]] as $k => [$shop, $status, $sum]) { // نهايةٌ لكلٍّ في يومها: الجرسُ يرتّب بها وحدها
    App\Models\Subscription::create(['business_id' => $shops[$shop]->id, 'plan_id' => $shop === 'noplan' ? null : $shops[$shop]->fresh()->plan_id, 'status' => $status, 'amount' => $sum, 'starts_at' => "$year-01-01", 'ends_at' => $now0->copy()->addDays(5 + 4 * $k)->toDateString()]);
}
$at($now0); $stats['plan shops'] = array_map(fn ($b) => $b->id, $shops);
