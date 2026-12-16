<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Invoice;
use App\Models\SubscriptionAgreement;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\AddonViews;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;
use App\Support\InstagramLink;
use App\Support\SelfSignupPolicyNotReady;
use App\Support\Signup;
use App\Support\Signup\SignupRequests;
use App\Support\Store\GiftOrders;
use App\Support\WhatsAppFeature;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * سياسةٌ واحدةٌ لكلّ شركةٍ جديدة — لا تختلف بحسب الباب الذي أُنشئت منه (قرار المالك 2026-12-16).
 *
 * كان معالجُ «إضافة شركة» وحدَه يكتب اتفاقًا يفصل التكاملات المدفوعة؛ والتسجيلُ الذاتيّ والنموذجُ السابق
 * لا يكتبان، فالشركةُ على «الاحترافيّة» من النموذج السابق يُفتح لها ربطُ واتساب وإنستقرام بلا شراء.
 * هذا الملفُّ يحرس أنّ الأبوابَ الثلاثة تُخرج الاستحقاقَ نفسَه، وأنّ الشركاتِ القائمة لم تُمسّ.
 */
class EveryNewCompanyGetsTheSameEntitlementsWhateverDoorMadeItTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        IntegrationAddons::seed();
        // الهجرةُ جرت قبل زرع الباقات في الاختبار — تُعاد كما تجري على قاعدةٍ فيها باقات (وهي لا تكرّر)
        (require database_path('migrations/2027_01_07_090000_a_new_company_asks_for_its_paid_integrations.php'))->up();
        Entitlements::flush();
        $this->launch();
    }

    private function selfSignup(string $email = 'self@example.om'): Business
    {
        return Signup::register([
            'name' => 'زائر', 'phone' => '+96891234567', 'type' => 'محل ورود', 'shop' => 'متجر '.$email,
            'email' => $email, 'password' => 'abaad2026',
        ])->business->fresh();
    }

    private function oldForm(string $name, array $subscription): Business
    {
        $this->actingAs($this->platform)->post(route('super-admin.businesses.store'), $subscription + [
            'name' => $name, 'type' => 'عام', 'status' => 'نشط', 'phone' => '+96891234567',
            'login_username' => 'u'.substr(md5($name), 0, 10), 'login_password' => 'secret12345',
        ])->assertSessionHasNoErrors();
        auth()->forgetGuards();

        return Business::where('name', $name)->firstOrFail();
    }

    private function wizard(string $plan, string $user): Business
    {
        $r = $this->ready([
            'business' => ['name' => 'معالج '.$user],
            'owner' => ['phone' => '9'.random_int(1000000, 9999999), 'email' => $user.'@example.om'],
            'subscription' => ['plan_id' => $this->plans[$plan]->id],
        ]);

        return SignupRequests::create($r->fresh(), $user, 'Pa55word!x', $this->platform)['business']->fresh();
    }

    /** التكاملاتُ المدفوعة وما يُباع منفردًا — كما يحكم بها الحارسُ لهذه الشركة */
    private function paidDoors(Business $shop): array
    {
        $shop = $shop->fresh();

        return [
            'strict' => Agreement::strictIntegrations($shop),
            'wa_own_number' => WhatsAppFeature::canUseOwnNumber($shop),
            'wa_business' => WhatsAppFeature::businessAppPurchased($shop),
            'wa_api' => WhatsAppFeature::apiPurchased($shop),
            'instagram' => InstagramLink::entitled($shop),
            'gifts' => GiftOrders::on($shop->id),
        ];
    }

    private const CLOSED = ['strict' => true, 'wa_own_number' => false, 'wa_business' => false, 'wa_api' => false, 'instagram' => false, 'gifts' => false];

    private function agreementOf(Business $shop): array
    {
        $row = SubscriptionAgreement::where('business_id', $shop->id)->firstOrFail();

        return [
            'features' => $row->features, 'limits' => $row->limits, 'strict' => (bool) $row->strict_integrations,
            'sources' => $row->terms['sources'], 'limit_sources' => $row->terms['limit_sources'], 'policy' => $row->terms['policy'],
        ];
    }

    /* ═══════ ١ — الأبوابُ الثلاثة: الباقةُ نفسُها تُخرج الاتفاقَ نفسَه ═══════ */

    public function test_the_three_doors_write_the_same_agreement_for_the_same_plan(): void
    {
        foreach (['professional', 'enterprise'] as $plan) {
            $form = $this->oldForm('نموذج '.$plan, ['subscription_mode' => 'paid', 'plan_id' => $this->plans[$plan]->id, 'cycle' => 'monthly']);
            $wizard = $this->wizard($plan, 'wiz'.$plan);

            $this->assertSame($this->agreementOf($wizard), $this->agreementOf($form), $plan);
            $this->assertSame(self::CLOSED, $this->paidDoors($form), 'النموذج السابق — '.$plan);
            $this->assertSame(self::CLOSED, $this->paidDoors($wizard), 'المعالج — '.$plan);
        }

        // والأساسيّة: التسجيلُ الذاتيّ وتجربةُ النموذج السابق اتفاقٌ واحد
        $self = $this->selfSignup();
        $trial = $this->oldForm('تجربة النموذج', ['subscription_mode' => 'trial']);
        $this->assertSame($this->agreementOf($self), $this->agreementOf($trial));
        $this->assertSame(self::CLOSED, $this->paidDoors($self));
        $this->assertSame(self::CLOSED, $this->paidDoors($trial));
    }

    /* ═══════ ٢ — الأساسيّة: نقطةُ البيع والموقعُ إضافتان مستقلّتان ═══════ */

    public function test_on_basic_the_till_and_the_website_are_bought_each_alone_from_every_door(): void
    {
        foreach ([$this->selfSignup(), $this->oldForm('أساسيّة النموذج', ['subscription_mode' => 'trial'])] as $shop) {
            $this->assertFalse($this->allows($shop, Catalog::POS), $shop->name);
            $this->assertFalse($this->allows($shop, 'website'), $shop->name);

            AddonOrders::grant($shop, $this->addon('pos'), 1, now()->addMonth()->toDateString(), 'منحةُ اختبار للصندوق', $this->platform);
            Entitlements::flush();
            $this->assertTrue($this->allows($shop->fresh(), Catalog::POS), 'الإضافةُ تفتح فوق الاتفاق');
            $this->assertFalse($this->allows($shop->fresh(), 'website'), 'الصندوقُ لا يفتح الموقع');
        }
    }

    /* ═══════ ٣ — المؤسّسات لا تفتح تكاملًا مدفوعًا، وكلُّ إضافةٍ تفتح بابَها وحدَه ═══════ */

    public function test_enterprise_from_the_old_form_opens_no_paid_integration_and_each_addon_opens_only_itself(): void
    {
        $shop = $this->oldForm('مؤسّسات', ['subscription_mode' => 'grant', 'plan_id' => $this->plans['enterprise']->id, 'grant_until' => now()->addMonths(3)->toDateString(), 'grant_reason' => 'شريكُ تجربةٍ للاختبار']);
        $this->assertSame(self::CLOSED, $this->paidDoors($shop));
        // وما في الباقة يبقى فيها: إشعاراتُ واتساب مشمولة — ولا تفتح ربطَ رقمٍ ولا إنستقرام
        $this->assertTrue($this->allows($shop, 'whatsapp'));

        AddonOrders::grant($shop, $this->addon('whatsapp_business_app'), 1, now()->addMonth()->toDateString(), 'اتُّفق عليها مع مدير المنصّة', $this->platform);
        Entitlements::flush();
        $this->assertSame(['wa_business' => true, 'wa_api' => false, 'instagram' => false, 'gifts' => false],
            array_intersect_key($this->paidDoors($shop), ['wa_business' => 1, 'wa_api' => 1, 'instagram' => 1, 'gifts' => 1]));
    }

    /* ═══════ ٤ — الشركاتُ القائمة: لا اتفاقَ كُتب لها ولا شيءَ سُحب منها ═══════ */

    public function test_an_existing_company_keeps_what_it_had_and_is_not_offered_what_it_already_owns(): void
    {
        [$old] = $this->shop('professional', 'old@shop.om');
        $before = $this->paidDoors($old);
        $this->assertSame(['strict' => false, 'wa_own_number' => true, 'instagram' => true],
            array_intersect_key($before, ['strict' => 1, 'wa_own_number' => 1, 'instagram' => 1]));

        // شركاتٌ جديدةٌ من كلّ باب بعدها
        $this->selfSignup();
        $this->oldForm('جديدة', ['subscription_mode' => 'paid', 'plan_id' => $this->plans['professional']->id, 'cycle' => 'monthly']);
        $this->wizard('professional', 'wiznew');

        $this->assertSame($before, $this->paidDoors($old));
        $this->assertSame(0, SubscriptionAgreement::where('business_id', $old->id)->count());

        // ولا يُعرض عليها شراءُ ما تملكه — لا في متجر الإضافات ولا بطلبٍ مباشر
        $available = array_column(AddonViews::forMerchant($old->fresh())['available'], 'code');
        foreach (array_keys(IntegrationAddons::ROWS) as $code) {
            $this->assertNotContains($code, $available);
            try {
                AddonOrders::request($old->fresh(), $this->addon($code), 'monthly');
                $this->fail("عُرض «{$code}» على شركةٍ تملك ربطَه");
            } catch (DomainException) {
            }
        }
        $this->assertContains('whatsapp_own_number', $available, 'الإضافةُ القديمة تبقى لمن قبل الفصل');
    }

    /* ═══════ ٥ — عرضُ السعر: يُطلب ولا يُفعَّل مجّانًا ═══════ */

    public function test_a_new_company_asks_for_a_quote_and_nothing_opens_before_it_is_priced_and_paid(): void
    {
        $shop = $this->oldForm('تطلب عرضًا', ['subscription_mode' => 'grant', 'plan_id' => $this->plans['professional']->id, 'grant_until' => now()->addMonths(3)->toDateString(), 'grant_reason' => 'شريكُ تجربةٍ للاختبار']);

        $view = AddonViews::forMerchant($shop->fresh());
        $available = collect($view['available'])->keyBy('code');
        foreach (array_keys(IntegrationAddons::ROWS) as $code) {
            $this->assertSame('quote', $available[$code]['pricing'], $code);
            $this->assertNull($available[$code]['monthly_price'], 'لا سعرَ يُعتمد هنا');
            $this->assertStringContainsString('اشتراكٍ مستقلّ', $available[$code]['note']);
        }
        $this->assertStringContainsString('Meta', $available['whatsapp_api']['note']);
        $this->assertArrayNotHasKey('whatsapp_own_number', $available->all(), 'ما يفتح التطبيقين معًا لا يُعرض على من فُصلا له');

        ['order' => $order] = AddonOrders::request($shop->fresh(), $this->addon('instagram'), 'monthly');
        $this->assertNull($order->unit_price);
        $this->assertNull($order->invoice_id);
        $this->assertFalse(InstagramLink::entitled($shop->fresh()), 'الطلبُ لا يفتح');

        // اعتمادٌ بلا سعرٍ لا يمرّ: «حسب الطلب» لا تُفعَّل مجّانًا
        try {
            AddonOrders::approve($order);
            $this->fail('اعتُمدت إضافةٌ حسب الطلب بلا سعر');
        } catch (DomainException) {
        }
        $this->assertFalse(InstagramLink::entitled($shop->fresh()));

        $order = AddonOrders::approve($order, 7.5, 'عرضٌ متَّفقٌ عليه');
        Entitlements::flush();
        $this->assertFalse(InstagramLink::entitled($shop->fresh()), 'الفاتورةُ غيرُ المسدَّدة لا تفتح');

        $this->pay($order->fresh());
        Entitlements::flush();
        $this->assertTrue(InstagramLink::entitled($shop->fresh()));
        $this->assertFalse(WhatsAppFeature::canUseOwnNumber($shop->fresh()), 'إنستقرام لا يفتح واتساب');

        // والإضافةُ القديمة لا تُطلب لمن فُصل له التطبيقان
        $this->expectException(DomainException::class);
        AddonOrders::request($shop->fresh(), $this->addon('whatsapp_own_number'), 'monthly');
    }

    /* ═══════ ٦ — مفتاحُ الإطلاق ومفتاحُ الإيقاف ═══════ */

    public function test_with_the_launch_shut_self_signup_writes_nothing_and_the_old_form_still_seals(): void
    {
        $this->shutLaunch();

        try {
            $this->selfSignup('shut@example.om');
            $this->fail('سُجّل متجرٌ والإطلاقُ مطفأ');
        } catch (SelfSignupPolicyNotReady) {
            $this->assertSame(0, Business::count());
            $this->assertSame(0, SubscriptionAgreement::count());
        }

        // النموذجُ السابق يختم على السياسة السابقة — والقراراتُ نفسُها: الصندوقُ ليس في الأساسيّة، والتكاملاتُ تُشترى
        $basic = $this->oldForm('سابقة أساسيّة', ['subscription_mode' => 'trial']);
        $pro = $this->oldForm('سابقة احترافيّة', ['subscription_mode' => 'grant', 'plan_id' => $this->plans['professional']->id, 'grant_until' => now()->addMonths(3)->toDateString(), 'grant_reason' => 'شريكُ تجربةٍ للاختبار']);
        $this->assertSame([PricingPolicy::LEGACY, PricingPolicy::LEGACY], [$basic->pricing_policy, $pro->pricing_policy]);
        $this->assertFalse($this->allows($basic, Catalog::POS));
        $this->assertTrue($this->allows($pro, Catalog::POS));
        foreach ([$basic, $pro] as $shop) {
            $doors = $this->paidDoors($shop);
            $this->assertSame([true, false, false, false, false], [$doors['strict'], $doors['wa_own_number'], $doors['wa_business'], $doors['wa_api'], $doors['instagram']], $shop->name);
        }

        // وإعادةُ الفتح تُعيد التسجيلَ الذاتيّ وتجربتَه كما كانا
        $this->launch();
        $self = $this->selfSignup('again@example.om');
        $this->assertSame(PricingPolicy::ADDONS, $self->pricing_policy);
        $this->assertSame(now()->addDays(Signup::TRIAL_DAYS)->toDateString(), $self->ends_at->toDateString());
        $this->assertSame($this->plans['basic']->id, (int) $self->plan_id);
    }

    /* ═══════ ٦ب — ما أُغلق لا يُمنع طلبُه: السياسةُ السابقة والتجربةُ تطلبان عرضَ السعر ═══════ */

    public function test_a_company_sealed_on_the_old_policy_still_asks_for_its_integrations_and_nothing_else(): void
    {
        $this->shutLaunch();
        $shop = $this->oldForm('سابقة تطلب', ['subscription_mode' => 'grant', 'plan_id' => $this->plans['professional']->id, 'grant_until' => now()->addMonths(3)->toDateString(), 'grant_reason' => 'شريكُ تجربةٍ للاختبار']);
        $owner = User::where('business_id', $shop->id)->firstOrFail();
        $this->assertSame(PricingPolicy::LEGACY, $shop->pricing_policy);

        // متجرُ الإضافات يعرض له تكاملاتِه الثلاث وحدَها — ولا يعرض ما تبيعه السياسةُ الجديدة
        $view = AddonViews::forMerchant($shop->fresh());
        $this->assertSame(array_keys(IntegrationAddons::ROWS), array_column($view['available'], 'code'));
        $this->assertSame([true, true, true], array_column($view['available'], 'requestable'));

        // يطلب عرضًا من بابه — ولا يُفتح شيء
        $this->actingAs($owner)->post(route('admin.subscription.addons.request'), ['code' => 'whatsapp_api', 'cycle' => 'monthly'])->assertSessionHasNoErrors();
        $order = \App\Models\AddonOrder::where('business_id', $shop->id)->firstOrFail();
        $this->assertNull($order->unit_price);
        $this->assertFalse(WhatsAppFeature::apiPurchased($shop->fresh()));

        // وغيرُ التكاملات يبقى مردودًا للسياسة السابقة كما كان — لم تتغيّر سياسةُ التسعير
        $this->actingAs($owner)->post(route('admin.subscription.addons.request'), ['code' => 'gift_orders', 'cycle' => 'monthly'])->assertSessionHasErrors('code');
        auth()->forgetGuards();

        // والعرضُ يُسعَّر ويُسدَّد فيُفتح بابُه وحدَه
        $this->pay(AddonOrders::approve($order, 9.0, 'عرضٌ متَّفقٌ عليه'));
        Entitlements::flush();
        $this->assertTrue(WhatsAppFeature::apiPurchased($shop->fresh()));
        $this->assertFalse(WhatsAppFeature::businessAppPurchased($shop->fresh()));
        $this->assertFalse(InstagramLink::entitled($shop->fresh()));
    }

    public function test_a_free_trial_asks_for_a_quote_for_an_integration_and_still_cannot_ask_for_activation(): void
    {
        $shop = $this->selfSignup();
        $owner = User::where('business_id', $shop->id)->firstOrFail();

        $available = collect(AddonViews::forMerchant($shop->fresh())['available'])->keyBy('code');
        $this->assertTrue($available['instagram']['requestable']);
        $this->assertFalse($available['pos']['requestable'], 'التجربةُ لا تطلب تفعيلًا');

        $this->actingAs($owner)->post(route('admin.subscription.addons.request'), ['code' => 'instagram', 'cycle' => 'monthly'])->assertSessionHasNoErrors();
        $this->assertSame(1, \App\Models\AddonOrder::where('business_id', $shop->id)->count());
        $this->assertFalse(InstagramLink::entitled($shop->fresh()));

        $this->actingAs($owner)->post(route('admin.subscription.addons.request'), ['code' => 'pos', 'cycle' => 'monthly'])->assertForbidden();
        $this->assertSame(1, \App\Models\AddonOrder::where('business_id', $shop->id)->count());
    }

    /* ═══════ ٦ج — صفحاتُ الربط تقول «إضافةٌ مدفوعةٌ مستقلّة» ولا تعرض ربطًا يُردّ ═══════ */

    public function test_the_integration_pages_offer_the_paid_addon_instead_of_a_door_that_refuses(): void
    {
        $shop = $this->oldForm('صفحاتُ الربط', ['subscription_mode' => 'grant', 'plan_id' => $this->plans['professional']->id, 'grant_until' => now()->addMonths(3)->toDateString(), 'grant_reason' => 'شريكُ تجربةٍ للاختبار']);
        $owner = User::where('business_id', $shop->id)->firstOrFail();

        $this->actingAs($owner)->get(route('admin.integrations.index'))->assertOk()
            ->assertInertia(fn ($page) => $page->component('Admin/Integrations/Index')
                ->where('paid', fn ($paid) => collect($paid)->pluck('code')->all() === array_keys(IntegrationAddons::ROWS)
                    && collect($paid)->every(fn ($o) => $o['requestable'] && ! $o['pending'] && filled($o['note']))));

        // صفحةُ واتساب API: لا بطاقةَ ربطٍ، وعرضُ الإضافة مكانَها
        $this->actingAs($owner)->get(route('admin.integrations.whatsapp'))->assertOk()
            ->assertInertia(fn ($page) => $page->where('automation.own_allowed', false)->where('offer.code', 'whatsapp_api'));

        // اشترى «واتساب بزنس» وحدَه: صفحةُ API ما زالت لا تعرض ربطَ API
        AddonOrders::grant($shop, $this->addon('whatsapp_business_app'), 1, now()->addMonth()->toDateString(), 'اتُّفق عليها مع مدير المنصّة', $this->platform);
        Entitlements::flush();
        $this->actingAs($owner)->get(route('admin.integrations.whatsapp'))->assertOk()
            ->assertInertia(fn ($page) => $page->where('automation.own_allowed', false)->where('offer.code', 'whatsapp_api'));
        $this->actingAs($owner)->get(route('admin.integrations.index'))
            ->assertInertia(fn ($page) => $page->where('paid', fn ($paid) => collect($paid)->pluck('code')->all() === ['whatsapp_api', 'instagram']));

        // والخادمُ يحرس الربطَ نفسَه لا الواجهة: بابُ إنستقرام مردود، وربطُ رقم API مردود
        $this->actingAs($owner)->get(route('admin.integrations.instagram'))->assertNotFound();
        $this->actingAs($owner)->post(route('admin.integrations.whatsapp.connect'), ['phone_number_id' => '1', 'waba_id' => '2', 'access_token' => 'x'])->assertSessionHasErrors();
        auth()->forgetGuards();

        // والشركةُ القائمة لا يُعرض عليها شيء من هذا
        [, $oldOwner] = $this->shop('professional', 'old2@shop.om');
        $this->actingAs($oldOwner)->get(route('admin.integrations.index'))->assertInertia(fn ($page) => $page->where('paid', []));
        $this->actingAs($oldOwner)->get(route('admin.integrations.whatsapp'))->assertInertia(fn ($page) => $page->where('offer', null));
    }

    /* ═══════ ٧ — التجربةُ والترقية: ما جُمِّد من الباقة يتبع الباقةَ الجديدة ═══════ */

    public function test_a_self_signup_keeps_its_trial_and_follows_the_plan_it_moves_to_without_opening_paid_integrations(): void
    {
        $shop = $this->selfSignup();
        $owner = User::where('business_id', $shop->id)->firstOrFail();

        $this->assertSame('نشط', $shop->status);
        $this->assertSame(0, Invoice::where('business_id', $shop->id)->count(), 'التجربةُ بلا فاتورة');
        $this->actingAs($owner)->get(route('admin.dashboard'))->assertOk();
        auth()->forgetGuards();
        $this->assertFalse($this->allows($shop, Catalog::POS));

        $shop->update(['plan_id' => $this->plans['professional']->id]);
        Agreement::flush();
        Entitlements::flush();
        $shop = $shop->fresh();

        $this->assertTrue($this->allows($shop, Catalog::POS), 'الاحترافيّة تشمل الصندوق');
        $this->assertTrue($this->allows($shop, 'website'));
        $this->assertSame(self::CLOSED, $this->paidDoors($shop), 'الترقيةُ لا تفتح تكاملًا مدفوعًا');
    }

    /* ═══════ ٨ — لا بابَ إنشاءٍ خارج السياسة ═══════ */

    public function test_every_place_that_creates_a_company_is_known_and_sealed(): void
    {
        $sealed = [
            'app/Support/Signup.php' => 'NewCompanyAgreement::seal(',
            'app/Http/Controllers/SuperAdmin/BusinessController.php' => 'NewCompanyAgreement::seal(',
            // يكتب اتفاقَه من الوثيقة المعتمدة — صارمًا
            'app/Support/Signup/SignupRequests.php' => "'strict_integrations' => true",
        ];
        // ليست شركاتِ عملاء: متجرٌ تجريبيٌّ موسوم، ومجسّاتٌ في الذاكرة لا تُحفظ
        $notCustomers = ['app/Support/DemoStore.php', 'app/Support/NewMerchantSubscription.php', 'app/Support/Signup/SignupQuote.php'];

        $found = [];
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(app_path()));
        foreach ($files as $file) {
            if ($file->isFile() && $file->getExtension() === 'php'
                && preg_match('/Business::(create|firstOrCreate|updateOrCreate|forceCreate)\(|new Business\(/', (string) file_get_contents($file->getPathname()))) {
                $found[] = 'app/'.ltrim(str_replace(app_path(), '', $file->getPathname()), '/');
            }
        }
        sort($found);
        $known = [...array_keys($sealed), ...$notCustomers];
        sort($known);

        $this->assertSame($known, $found, 'بابٌ جديدٌ يُنشئ شركة: اختمه بـNewCompanyAgreement::seal أو سمِّه هنا بسببه');
        foreach ($sealed as $path => $needle) {
            $this->assertStringContainsString($needle, (string) file_get_contents(base_path($path)), $path);
        }
    }
}
