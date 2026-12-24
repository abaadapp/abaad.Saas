<?php
// C12 — بيانات القسم الاصطناعيّة، تُبنى بخدمات Laravel نفسها (Billing وAddonOrders وUnifiedAgreement…) لا بصفوفٍ ماليّة مكتوبة بيد. تطبع خريطة المعرّفات JSON.
// يشغّلها c12/world.mjs داخل لقطةٍ تعود بعدها القاعدة كما كانت.
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Business, Plan, Sector, User, Branch, SubscriptionAddon, BusinessAddon, AddonOrder, Invoice, Subscription, SubscriptionAgreement, PlatformDocument, PlatformDocumentTemplate, PlanPolicyPrice, Setting, WhatsAppMessagePack};
use App\Support\{Billing, PlatformDocuments, WhatsAppPacks};
use App\Support\Addons\{AddonOrders, Catalog, PricingPolicy};
use App\Support\Agreements\{NewCompanyAgreement, UnifiedAgreement};
use Illuminate\Support\Facades\DB;
app()->setLocale('ar');
$super = User::where('email', 'super@poc.test')->firstOrFail();
auth()->setUser($super);
$id = new ArrayObject; // كائنٌ لا مصفوفة: الدوالّ السهميّة تأخذ نسخةً من المصفوفة
$set = fn (string $k, $v) => Setting::updateOrCreate(['business_id' => null, 'key' => $k], ['value' => $v]);
foreach (['app_name' => 'أبعاد التجريبيّ', 'legal_name' => 'شركة أبعاد الاصطناعيّة', 'legal_trade_name' => 'أبعاد', 'legal_cr' => '1234567', 'legal_address' => 'مسقط / الخوير', 'official_email' => 'team@poc.test', 'phone' => '90000000', 'website' => 'https://poc.test',
    'billing_bank_name' => 'بنك تجريبيّ', 'billing_bank_iban' => 'OM00TEST', 'invoice_payment_methods' => "تحويل بنكيّ\nنقدًا", 'platform_invoice_primary' => '#ABC', 'platform_invoice_footer' => 'شكرًا', 'billing_vat_number' => 'OM1100'] as $k => $v) { $set($k, $v); }

// ── الباقات والقطاعات ──
$caps = array_keys(App\Support\PlanFeatures::CAPABILITIES);
$mk = fn (string $key, array $a) => $id["plan_$key"] = Plan::create($a + ['features' => ['ميزة أولى', 'ميزة/ثانية'], 'color' => 'info', 'is_popular' => false])->id;
$sector2 = Sector::create(['code' => 'c12_food', 'name' => 'قطاع المطاعم', 'name_en' => 'Food', 'icon' => 'store', 'sort' => 5, 'active' => false, 'system' => 'abaad'])->id; $id['sector2'] = $sector2;
$mk('basic', ['name' => 'الأساسيّة', 'name_en' => 'Basic', 'code' => 'basic', 'monthly_price' => 9.9, 'yearly_price' => 99, 'max_branches' => 1, 'max_employees' => 3, 'max_products' => 100, 'capabilities' => ['reports_advanced']]);
$mk('pro', ['name' => 'المتقدّمة', 'name_en' => 'Pro', 'code' => 'pro', 'monthly_price' => 25.555, 'yearly_price' => 255.5, 'max_branches' => 3, 'max_employees' => 10, 'max_products' => null, 'capabilities' => ['reports_advanced', 'website', 'loyalty', 'custom_permissions']]);
$mk('enterprise', ['name' => 'المؤسّسات', 'name_en' => null, 'code' => 'enterprise', 'monthly_price' => 60, 'yearly_price' => 600.125, 'max_branches' => null, 'max_employees' => null, 'max_products' => null, 'capabilities' => $caps, 'is_popular' => true]);
$mk('food', ['name' => 'مطاعم', 'code' => 'c12_food', 'monthly_price' => 15, 'yearly_price' => 150, 'max_branches' => 1, 'max_employees' => 1, 'max_products' => 1, 'capabilities' => [], 'sector_id' => $sector2]);
$mk('free', ['name' => 'مجّانيّة', 'code' => null, 'monthly_price' => 0, 'yearly_price' => 0, 'max_branches' => null, 'max_employees' => null, 'max_products' => null, 'capabilities' => null]);
PlanPolicyPrice::create(['plan_id' => $id['plan_pro'], 'policy' => PricingPolicy::ADDONS, 'monthly_price' => 19.995, 'yearly_price' => 199.9]);
foreach (SubscriptionAddon::all() as $a) { $id['addon_'.$a->code] = $a->id; }
$free = SubscriptionAddon::create(['name' => 'إضافة مجّانيّة', 'name_en' => 'Free add-on', 'pricing' => 'free', 'unit' => 'store', 'for_sale' => true, 'for_new_merchants' => true, 'sort' => 90]); $id['addon_free'] = $free->id;
$usage = SubscriptionAddon::create(['name' => 'رسائل بالاستعمال', 'pricing' => 'paid', 'unit' => 'usage', 'monthly_price' => 1.111, 'yearly_price' => 11.1, 'for_sale' => true, 'for_new_merchants' => true, 'sort' => 91, 'description' => 'وصفٌ خاصّ', 'description_en' => 'Own words']); $id['addon_usage'] = $usage->id;
$off = SubscriptionAddon::create(['name' => 'موقوفة البيع', 'pricing' => 'paid', 'unit' => 'store', 'monthly_price' => 3, 'yearly_price' => 30, 'for_sale' => false, 'for_new_merchants' => true, 'sort' => 92]); $id['addon_off'] = $off->id;
DB::table('subscription_addons')->whereIn('code', ['whatsapp_business_app', 'whatsapp_api', 'instagram', 'whatsapp_own_number'])->update(['for_sale' => true, 'for_new_merchants' => true]);
DB::table('subscription_addon_plans')->delete();
foreach ([['pos', 'basic', 'eligible'], ['pos', 'pro', 'included'], ['website', 'basic', 'eligible'], ['website', 'pro', 'eligible'], ['loyalty', 'pro', 'included'], ['loyalty', 'basic', 'eligible'], ['whatsapp', 'pro', 'eligible'], ['whatsapp', 'enterprise', 'included'], ['extra_branch', 'pro', 'eligible'],
    ['gift_orders', 'pro', 'eligible'], ['whatsapp_own_number', 'pro', 'eligible'], ['whatsapp_api', 'pro', 'eligible'], ['instagram', 'pro', 'eligible'], ['instagram', 'basic', 'eligible'], ['whatsapp_business_app', 'pro', 'eligible']] as [$c, $p, $m]) {
    DB::table('subscription_addon_plans')->insert(['subscription_addon_id' => $id["addon_$c"], 'plan_id' => $id["plan_$p"], 'mode' => $m, 'created_at' => now(), 'updated_at' => now()]);
}
foreach ([$free->id, $usage->id, $off->id] as $aid) { foreach (['pro', 'basic'] as $p) { DB::table('subscription_addon_plans')->insert(['subscription_addon_id' => $aid, 'plan_id' => $id["plan_$p"], 'mode' => 'eligible', 'created_at' => now(), 'updated_at' => now()]); } }

// ── الشركات ──
$shop = function (string $key, string $plan, array $a = []) use (&$id) {
    $b = Business::create($a + ['name' => "متجر C12 $key", 'type' => 'محل ورود', 'owner_name' => "مالك $key", 'phone' => '9'.str_pad((string) (crc32($key) % 10000000), 7, '0', STR_PAD_LEFT), 'email' => "c12-$key@poc.test", 'city' => 'مسقط', 'address' => 'شارع/1',
        'plan_id' => $id["plan_$plan"] ?? null, 'status' => 'نشط', 'starts_at' => now()->subMonths(3)->toDateString(), 'ends_at' => now()->addDays(20)->toDateString(), 'pricing_policy' => 'legacy']);
    return $id["shop_$key"] = tap($b)->refresh()->id;
};
$shop('legacy', 'basic');
$shop('expired', 'pro', ['ends_at' => now()->subDays(9)->toDateString()]);
$shop('addons', 'pro', ['pricing_policy' => 'addons_v1', 'name_en' => 'C12 Addons']);
$shop('addons2', 'pro', ['pricing_policy' => 'addons_v1', 'ends_at' => null]);
$shop('unpriced', 'basic', ['pricing_policy' => 'addons_v1']);
$shop('strict', 'pro'); NewCompanyAgreement::seal(Business::find($id['shop_strict']), NewCompanyAgreement::PLATFORM_FORM, 'paid', $super);
$shop('awaiting', 'pro', ['status' => Business::AWAITING_PAYMENT, 'ends_at' => null, 'starts_at' => null]);
$shop('noplan', 'none');
$shop('agreed', 'pro'); SubscriptionAgreement::create(['business_id' => $id['shop_agreed'], 'reference_plan_id' => $id['plan_pro'], 'cycle' => 'yearly', 'renewal_price' => 111.111, 'features' => ['website' => false], 'limits' => ['branches' => ['mode' => 'custom', 'value' => 5]]]);
$shop('big', 'enterprise'); foreach (range(1, 5) as $i) { Branch::create(['business_id' => $id['shop_big'], 'name' => "فرع $i"]); }
$shop('food', 'food', ['sector_id' => $sector2]);
$shop('grace', 'free', ['ends_at' => now()->toDateString()]);
$shop('self', 'basic', ['registration_source' => 'self_signup', 'ends_at' => now()->addDays(4)->toDateString()]);
$shop('leap', 'basic', ['ends_at' => '2028-01-31']);
$b = fn (string $k) => Business::findOrFail($id["shop_$k"]);
$addon = fn (string $k) => SubscriptionAddon::findOrFail($id["addon_$k"]);

// ── شروطُ الخدمات المعتمدة (العامّة ونقطة البيع والموقع) والباقي مسوّدة ──
foreach (PlatformDocumentTemplate::serviceTerms()->whereIn('service_code', ['general', 'website', 'gift_orders', 'pos'])->get() as $t) {
    $t->forceFill(['legal_status' => 'approved', 'legal_approved_version' => $t->version, 'legal_approved_hash' => $t->contentHash(), 'legal_approved_at' => now(), 'legal_approved_by' => $super->id])->save();
}
// اتفاقيةٌ أصليّة موقّعة لمتجر «addons»
$png = (function () { $im = imagecreatetruecolor(200, 80); imagefill($im, 0, 0, imagecolorallocate($im, 255, 255, 255)); imageline($im, 5, 5, 190, 70, imagecolorallocate($im, 0, 0, 0)); imageline($im, 5, 70, 190, 5, imagecolorallocate($im, 0, 0, 0)); ob_start(); imagepng($im); return 'data:image/png;base64,'.base64_encode(ob_get_clean()); })();
// كلُّ توقيعٍ في دقيقته: الجرسُ يرتّب بوقت التوقيع، والمتعادلُ لا ترتيبَ له
$minute = 90; $apart = function (callable $do) use (&$minute) { Illuminate\Support\Carbon::setTestNow(now()->subMinutes($minute--)); try { return $do(); } finally { Illuminate\Support\Carbon::setTestNow(); } };
$sign = fn (PlatformDocument $d) => $apart(fn () => PlatformDocuments::sign($d->fresh(), ['name' => 'موقّع تجريبيّ'], $png, '10.0.0.9', 'agent/1.0', null, [], 'المالك'));
[$parent] = PlatformDocuments::issueComposed($super, ['kind' => 'agreement', 'title' => 'اتفاقية اشتراك وخدمات', 'title_en' => 'Agreement', 'language' => 'ar', 'composed' => [['key' => 'x', 'type' => 'text', 'title' => 'ع', 'text' => 'نصّ']], 'terms' => [], 'terms_versions' => [], 'source_hash' => null,
    'provider' => PlatformDocuments::provider(), 'client' => ['name' => 'مالك أصليّ', 'biz' => 'متجر C12 addons', 'phone' => '91234567', 'addr' => 'عنوان'], 'client_business_id' => $id['shop_addons'], 'amount' => 25.5, 'amount_label' => 'الإجمالي']);
$sign($parent); $id['doc_parent'] = $parent->id;

// ── الفواتير والدورات ──
$pay = fn ($r) => Billing::markPaid($r instanceof Invoice ? $r : Invoice::findOrFail($r));
$x = Billing::renew($b('legacy'), 'monthly'); $id['inv_renewal'] = $x['invoice']->id; $id['sub_pending'] = $x['subscription']->id;
$x = Billing::renew($b('expired'), 'yearly'); $pay($x['invoice']); $id['inv_paid'] = $x['invoice']->id; $id['sub_paid'] = $x['subscription']->id;
$x = Billing::renew($b('expired'), 'semiannual'); $id['inv_second'] = $x['invoice']->id;
$x = Billing::renew($b('agreed'), 'yearly'); Billing::cancelRenewal($x['invoice']); $id['inv_cancelled'] = $x['invoice']->id; $id['sub_cancelled'] = $x['subscription']->id;
$x = Billing::upgrade($b('self'), Plan::find($id['plan_pro']), 'monthly'); $id['inv_upgrade'] = $x['invoice']->id;
$x = Billing::renew($b('leap'), 'monthly'); $id['inv_leap'] = $x['invoice']->id;
$x = Billing::renew($b('food'), 'monthly'); $id['inv_moved'] = $x['invoice']->id; DB::table('businesses')->where('id', $id['shop_food'])->update(['plan_id' => null]);
$x = Billing::upgrade($b('addons'), Plan::find($id['plan_enterprise']), 'yearly'); $id['inv_upgrade_agreed'] = $x['invoice']->id;
// دورتان ممنوحتان لمتجر big (الأقدم والأحدث) وفاتورةٌ قديمةٌ بلا دورةٍ مرتبطة
$id['sub_old'] = Subscription::create(['business_id' => $id['shop_big'], 'plan_id' => $id['plan_enterprise'], 'starts_at' => now()->subYear(), 'ends_at' => now()->subDays(40), 'amount' => 60, 'payment_status' => 'مدفوع', 'status' => 'منتهي'])->id;
$id['sub_new'] = Subscription::create(['business_id' => $id['shop_big'], 'plan_id' => $id['plan_enterprise'], 'starts_at' => now()->subDays(40), 'ends_at' => now()->addDays(20), 'amount' => 60, 'payment_status' => 'غير مدفوع', 'status' => 'نشط'])->id;
$id['inv_legacy'] = Billing::issue($b('big'), 60)->id;
$id['sub_addons'] = Subscription::create(['business_id' => $id['shop_addons'], 'plan_id' => $id['plan_pro'], 'starts_at' => now()->subDays(10), 'ends_at' => now()->addDays(20), 'amount' => 19.995, 'payment_status' => 'مدفوع', 'status' => 'نشط', 'cycle' => 'monthly'])->id;
$id['sub_awaiting'] = Subscription::create(['business_id' => $id['shop_awaiting'], 'plan_id' => $id['plan_pro'], 'starts_at' => now(), 'ends_at' => now()->addMonth(), 'amount' => 25.555, 'payment_status' => 'غير مدفوع', 'status' => 'نشط', 'cycle' => 'monthly'])->id;

// ── طلباتُ الإضافات واستحقاقاتُها (متجر addons2) ──
$o = AddonOrders::orderFor($b('addons2'), $addon('website'), 'monthly', 1, $super); $pay($o->invoice_id); $id['ent_website'] = $o->fresh()->business_addon_id; $id['inv_addon_paid'] = $o->invoice_id; $id['order_paid'] = $o->id;
$o = AddonOrders::orderFor($b('addons2'), $addon('extra_branch'), 'yearly', 2, $super); $id['order_invoiced'] = $o->id; $id['inv_addon'] = $o->invoice_id;
$x = AddonOrders::orderManyFor($b('addons2'), [['addon' => $addon('gift_orders'), 'cycle' => 'monthly'], ['addon' => $usage, 'cycle' => 'yearly', 'quantity' => 3]], $super); $id['inv_many'] = $x['invoice']->id; $id['order_many'] = $x['orders'][0]->id;
$id['order_requested'] = AddonOrders::request($b('addons2'), $addon('whatsapp'), 'semiannual', 1, $super)['order']->id;
$id['order_free'] = AddonOrders::request($b('addons2'), $free, 'monthly', 1, $super)['order']->id;
$id['order_quote'] = AddonOrders::request($b('strict'), $addon('instagram'), 'monthly', 1, $super)['order']->id;
$id['ent_grant'] = AddonOrders::grant($b('addons2'), $addon('instagram'), 1, now()->addMonth()->toDateString(), 'منحة تجريبيّة', $super)->id;
$id['ent_cancelled'] = AddonOrders::end(AddonOrders::grant($b('addons2'), $usage, 2, now()->addMonth()->toDateString(), 'منحة تُنهى', $super), 'انتهت التجربة')->id;
$o = AddonOrders::orderFor($b('addons'), $addon('website'), 'monthly', 1, $super); $id['inv_consent'] = $o->invoice_id; $id['order_consent'] = $o->id;
$id['doc_addendum'] = Invoice::find($o->invoice_id)->agreement_document_id;
// متجرٌ وقّع عميلُه ملحقَ إضافته: السدادُ بعد التوقيع
$shop('consent', 'pro', ['pricing_policy' => 'addons_v1']);
$o = AddonOrders::orderFor($b('consent'), $addon('gift_orders'), 'monthly', 1, $super); $id['inv_signed'] = $o->invoice_id; $id['order_signed'] = $o->id;
$a = UnifiedAgreement::invoiceAddendum(Invoice::find($o->invoice_id), $super); $sign($a); $id['doc_signed_addendum'] = $a->id;
// حزمةُ رسائل صدرت فاتورتُها
$pack = WhatsAppPacks::request($b('legacy'), 'مالك')['pack']; $id['inv_pack'] = WhatsAppPacks::approve($pack)->invoice_id;
// ── طلباتُ التسجيل في كلّ مرحلة ──
use App\Models\{SignupRequest, SignupRequestDocument};
use App\Support\Signup\{SignupRequests, SignupDocuments};
$payload = fn (string $k, array $a = []) => array_replace_recursive([
    'business' => ['name' => "شركة $k", 'type' => 'كافيه', 'sector_id' => 1, 'city' => 'مسقط', 'address' => 'شارع/2'],
    'owner' => ['name' => "صاحب $k", 'phone' => '9'.str_pad((string) (crc32('s'.$k) % 10000000), 7, '0', STR_PAD_LEFT), 'email' => "$k@example.com"],
    'subscription' => ['mode' => 'paid', 'plan_id' => $id['plan_pro'], 'cycle' => 'yearly'],
    'agreement' => ['custom' => true, 'reason' => 'اتفاقٌ خاصّ', 'internal_notes' => 'داخليّ', 'features' => ['website' => true, 'marketing_tools' => false], 'limits' => ['branches' => ['mode' => 'custom', 'value' => 4], 'products' => ['mode' => 'unlimited']]],
    'pricing' => ['setup_fee' => 10, 'discount' => ['type' => 'percent', 'value' => 7.5], 'custom_lines' => [['name' => 'تدريب', 'quantity' => 2, 'unit' => 12.345]]],
    'addons' => [['addon_id' => $id['addon_gift_orders'], 'setup_fee' => 3.5], ['addon_id' => $id['addon_extra_branch'], 'quantity' => 2, 'unit_price' => 4.25, 'usage_fee' => 0.05, 'usage_unit' => 'رسالة']],
    'document' => ['valid_days' => 15, 'public_notes' => 'ملاحظةٌ للعميل'],
], $a);
$make = function (string $k, string $stage, array $a = []) use (&$id, $payload, $super) {
    $r = SignupRequests::save($payload($k, $a), $super); $id["sr_$k"] = $r->id;
    if ($stage === 'draft') { return $r; }
    $d = SignupDocuments::issue($r, $super); $id["srd_$k"] = $d->id; $r = $r->fresh();
    if ($stage === 'issued') { return $r; }
    $r = SignupRequests::approve($r, $super);
    if ($stage === 'approved') { return $r; }
    $r = SignupRequests::recordPayment($r, (float) $d->total + ($stage === 'over' ? 5 : 0), 'تحويل', 'REF-1', $super, true);
    if ($stage !== 'done') { return $r; }
    SignupRequests::create($r, 'done.'.$k, 'password-1', $super);
    return $r->fresh();
};
$plain = ['agreement' => ['custom' => false], 'addons' => [], 'pricing' => ['custom_lines' => [], 'setup_fee' => null, 'discount' => null]];
$make('draft', 'draft'); $make('issued', 'issued'); $make('approved', 'approved'); $make('paid', 'paid'); $make('over', 'over'); $make('done', 'done'); $id['shop_signup'] = SignupRequest::find($id['sr_done'])->business_id;
$r = $make('sealed', 'paid'); UnifiedAgreement::issue(SignupRequestDocument::find($id['srd_sealed']), $super); $sign(PlatformDocument::where('signup_document_id', $id['srd_sealed'])->first()); $id['inv_signup'] = Invoice::where('business_id', $id['shop_signup'])->value('id');
$r = $make('outdated', 'approved'); SignupRequests::save($payload('outdated', ['pricing' => ['setup_fee' => 11]]), $super, $r);
$r = $make('revised', 'issued'); SignupRequests::save($payload('revised', ['pricing' => ['setup_fee' => 20]]), $super, $r); SignupDocuments::issue($r->fresh(), $super, 'تغيّر السعر');
$r = $make('cancelled', 'paid'); SignupRequests::cancel($r, 'عدل عن رأيه', $super);
$make('trial', 'draft', ['subscription' => ['mode' => 'trial', 'plan_id' => null, 'cycle' => null]]);
$make('grant', 'draft', ['subscription' => ['mode' => 'grant', 'grant_until' => now()->addMonths(2)->toDateString(), 'grant_reason' => 'شريكٌ تجريبيّ', 'grant_paid_cycle' => true]]);
$make('bare', 'draft', ['business' => ['type' => null, 'sector_id' => null], 'owner' => ['email' => null], 'subscription' => ['mode' => null, 'plan_id' => null, 'cycle' => null]]);
$r = $make('unified', 'issued'); $id['doc_unified'] = UnifiedAgreement::issue(SignupRequestDocument::find($id['srd_unified']), $super)->id;
$id['attachment'] = App\Models\PlatformAttachment::create(['signup_request_id' => $id['sr_paid'], 'name' => 'سجلّ.pdf', 'path' => 'c12/none.pdf', 'size' => 5, 'mime' => 'application/pdf', 'uploaded_by_name' => 'x'])->id;
// نموذجٌ يملؤه الفريق: كلُّ نوع خانةٍ وحدودُها
$t = PlatformDocumentTemplate::create(['name' => 'نموذجُ الفريق', 'title' => 'فريق', 'terms' => [], 'version' => 1, 'form' => ['intro' => null, 'highlights' => null, 'footer' => null, 'consent' => 'أقرّ', 'agree' => 'أوافق', 'sections' => [['title' => 'ف', 'after' => false, 'parts' => [
    ['kind' => 'table', 'by' => 'team', 'k' => 'tt', 'head' => ['a', 'b', 'c', 'd'], 'types' => ['check', 'pick', 'text'], 'ph' => ['', '', ''], 'rows' => ['r1', 'r2'], 'picks' => ['p1', 'p2']], ['kind' => 'field', 'by' => 'team', 'k' => 'long', 'label' => 'ل', 'req' => false, 'type' => 'textarea', 'dir' => 'rtl', 'ph' => ''], ['kind' => 'field', 'by' => 'team', 'k' => 'short', 'label' => 'ق', 'req' => false, 'dir' => 'rtl', 'ph' => ''],
    ['kind' => 'checks', 'by' => 'team', 'k' => 'cc', 'head' => '', 'items' => ['x', 'y', 'z']], ['kind' => 'yesno', 'by' => 'team', 'k' => 'yn', 'label' => 'س؟'], ['kind' => 'field', 'by' => 'client', 'k' => 'mine', 'label' => 'ع', 'req' => false, 'type' => 'text', 'dir' => 'rtl', 'ph' => '']]]]]])->refresh(); $id['tpl_team'] = $t->id; $id['hash_team'] = $t->contentHash();
// ── مستنداتٌ من القوالب في كلّ حال ──
foreach (PlatformDocumentTemplate::orderBy('id')->get() as $t) { $k = $t->seed_key ?? ($t->includes_plan ? 'contract' : 'plain'); $id["tpl_$k"] = $t->id; $id["hash_$k"] = $t->contentHash(); }
$plainTpl = PlatformDocumentTemplate::create(['name' => 'إفادةٌ بسيطة', 'service' => null, 'title' => 'إفادة', 'title_en' => null, 'terms' => [['h' => 'أوّلًا', 'b' => 'نصّ <b>أوّل</b> & ثانٍ'], ['h' => '', 'b' => 'بلا عنوان']], 'includes_amount' => true, 'version' => 1]); $plainTpl->refresh()->recordVersion($super); $id['tpl_plain'] = $plainTpl->id; $id['hash_plain'] = $plainTpl->contentHash();
$bad = PlatformDocumentTemplate::create(['name' => 'ناقص', 'title' => 'ناقص', 'terms' => [['h' => 'عنوانٌ وحده', 'b' => ' ']], 'version' => 1])->refresh(); $id['tpl_bad'] = $bad->id; $id['hash_bad'] = $bad->contentHash();
$same = ['intro' => 'مقدّمة', 'agree' => 'أوافق', 'consent' => 'أقرّ', 'highlights' => [['text' => '{fee} ر.ع', 'label' => 'الرسوم']], 'footer' => null, 'sections' => [['title' => 'بيانات', 'after' => false, 'parts' => [['kind' => 'field', 'by' => 'client', 'k' => 'org', 'label' => 'المؤسسة', 'req' => true, 'type' => 'text', 'dir' => 'ltr', 'ph' => ''], ['kind' => 'p', 'text' => 'نصّ {fee_short}'], ['kind' => 'list', 'items' => ['أ', 'ب']], ['kind' => 'cols', 'cols' => [['head' => 'ر', 'items' => ['1']]]], ['kind' => 'amount', 'label' => 'المبلغ'], ['kind' => 'checks', 'by' => 'team', 'k' => 'c1', 'head' => '', 'items' => ['x']], ['kind' => 'table', 'by' => 'client', 'k' => 't1', 'head' => ['a', '', '', ''], 'types' => ['text', 'pick', 'check'], 'ph' => ['', '', ''], 'rows' => ['r1'], 'picks' => ['p1']], ['kind' => 'yesno', 'by' => 'client', 'k' => 'y1', 'label' => 'س؟'], ['kind' => 'note', 'text' => 'ملاحظة']]], ['parts' => [], 'after' => true, 'title' => 'بعد']]];
$t = PlatformDocumentTemplate::create(['name' => 'نموذجٌ خاصّ', 'title' => 'نموذج', 'terms' => [], 'form' => $same, 'default_amount' => 7.5, 'includes_amount' => true, 'version' => 1])->refresh(); $id['tpl_same'] = $t->id; $id['hash_same'] = $t->contentHash();
foreach (PlatformDocumentTemplate::serviceTerms()->get() as $t) { $id['terms_'.$t->service_code] = $t->id; }
$doc = function (string $k, string $tpl, array $a) use (&$id, $super) { $d = PlatformDocuments::issue($super, ['template_id' => $id["tpl_$tpl"], 'template_hash' => $id["hash_$tpl"]] + $a); $id["pd_$k"] = $d->id; return $d; };
$full = ['name' => 'منى سالم', 'biz' => 'ورد منى', 'cr' => '1234567', 'civil' => '99887766', 'phone' => '91112223', 'email' => 'mona@example.com', 'addr' => 'مسقط'];
$ink = fn (PlatformDocument $d, array $client = [], array $answers = []) => $apart(fn () => PlatformDocuments::sign($d->fresh(), $client, $png, '10.0.0.8', 'agent/2.0', null, $answers));
$answers = function (PlatformDocument $d) { $o = []; foreach (App\Support\DocumentForms::inputs($d->form, 'client') as $p) { $o[$p['k']] = match ($p['kind']) { 'field' => ($p['type'] ?? '') === 'email' ? 'a@example.com' : 'قيمة', 'checks' => [0], 'yesno' => 'yes', default => [['1', 'x', 'y']] }; } return $o; };
$ink($doc('signed', 'contract', ['client' => $full, 'plan_id' => $id['plan_pro'], 'cycle' => 'yearly', 'business_id' => $id['shop_expired'], 'term_starts_on' => '2027-01-31', 'notes' => 'ملاحظة']), $full);
$ink($doc('renewed', 'contract', ['client' => $full, 'plan_id' => $id['plan_basic']]), $full); $doc('renewal', 'contract', ['renews_document_id' => $id['pd_renewed']]);
$d = $doc('form', 'store-setup', ['client' => $full, 'team' => ['extra' => ' 5 '], 'business_id' => $id['shop_legacy']]); $ink($d, [], $answers($d));
$doc('sent', 'plain', ['client' => ['name' => 'خالد', 'phone' => '92223334'], 'amount' => 1234.5, 'amount_label' => ' رسوم ', 'days' => 30, 'business_id' => $id['shop_expired']]);
$doc('website', 'website-customization', ['client' => ['biz' => 'متجر', 'phone' => '92223335'], 'amount' => 75.25]); PlatformDocuments::share(PlatformDocument::find($id['pd_website']), 'whatsapp');
$doc('expired', 'plain', ['client' => ['name' => 'قديم', 'phone' => '92223336'], 'amount' => 0]); DB::table('platform_documents')->where('id', $id['pd_expired'])->update(['expires_at' => '2026-11-01 23:59:59', 'viewed_at' => '2026-10-20 10:00:00']);
$doc('cancelled', 'plain', ['client' => ['name' => 'ملغى', 'phone' => '92223337'], 'amount' => 3]); DB::table('platform_documents')->where('id', $id['pd_cancelled'])->update(['status' => 'cancelled', 'cancelled_at' => '2026-11-02 10:00:00', 'cancel_reason' => 'سبب']);
foreach (User::withTrashed()->where('email', 'like', '%@poc.test')->pluck('id', 'email') as $e => $u) { $id['user_'.strtok($e, '@')] = $u; }
foreach (['approved', 'issued', 'draft', 'trial'] as $k) { $id['payload_'.$k] = App\Models\SignupRequest::find($id['sr_'.$k])->payload; }
$sql = []; foreach (PlatformDocumentTemplate::withoutGlobalScopes()->get() as $t) { $t->terms_en = []; $sql[] = "update platform_document_templates set terms_en = '[]', legal_approved_hash = case when legal_approved_hash is null then null else '".$t->contentHash()."' end where id = {$t->id}"; } $id['no_english'] = $sql; // نصٌّ إنجليزيٌّ أُفرغ والاعتمادُ قائم
$id['enc_blank'] = Illuminate\Support\Facades\Crypt::encryptString(' '); $id['enc_token'] = Illuminate\Support\Facades\Crypt::encryptString('c12-synthetic-token'); // رمزٌ اصطناعيّ لخطّ المنصّة الموصول في السيناريوهات
echo "\n@@".json_encode($id->getArrayCopy())."\n";
