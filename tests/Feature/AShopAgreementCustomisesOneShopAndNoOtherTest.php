<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Setting;
use App\Models\SubscriptionAddon;
use App\Models\SubscriptionAgreement;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Agreements\Agreement;
use App\Support\InstagramLink;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\WhatsAppFeature;
use App\Support\WhatsAppOnboarding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Tests\Support\SubscriptionAddons;
use Tests\TestCase;

/**
 * اتفاقُ الاشتراك يخصّ شركةً واحدة — وفصلُ التكاملات المدفوعة للاتفاقات الجديدة وحدها.
 */
class AShopAgreementCustomisesOneShopAndNoOtherTest extends TestCase
{
    use RefreshDatabase;
    use SubscriptionAddons;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->seedPlans();
        $this->launch();
    }

    private function agree(Business $b, array $features = [], array $limits = [], bool $strict = false): SubscriptionAgreement
    {
        Agreement::validate($features, $limits);

        return SubscriptionAgreement::create([
            'business_id' => $b->id, 'reference_plan_id' => $b->plan_id,
            'features' => $features, 'limits' => $limits, 'strict_integrations' => $strict,
        ]);
    }

    private function sell(string $capability): SubscriptionAddon
    {
        return SubscriptionAddon::create([
            'code' => Catalog::newCode(), 'name' => 'x '.$capability, 'capability' => $capability,
            'pricing' => Catalog::PAID, 'unit' => Catalog::UNIT_STORE, 'monthly_price' => 1, 'yearly_price' => 10, 'for_sale' => true,
        ]);
    }

    public function test_website_without_pos_and_pos_without_website(): void
    {
        [$a] = $this->shop('basic', 'a@x.om');
        [$b] = $this->shop('basic', 'b@x.om');
        $this->agree($a, ['website' => true]);
        $this->agree($b, ['pos' => true]);

        $this->assertTrue($this->allows($a, 'website'));
        $this->assertFalse($this->allows($a, 'pos'));
        $this->assertTrue($this->allows($b, 'pos'));
        $this->assertFalse($this->allows($b, 'website'));
    }

    public function test_one_agreement_does_not_touch_another_shop_or_the_public_plan(): void
    {
        [$a] = $this->shop('basic', 'a@x.om');
        [$other] = $this->shop('basic', 'o@x.om');
        $this->agree($a, ['website' => true], ['branches' => ['mode' => 'custom', 'value' => 7]]);

        $this->assertFalse($this->allows($other, 'website'));
        $this->assertSame(PlanLimits::cap($other->fresh(), 'branches'), $this->plans['basic']->max_branches ? (int) $this->plans['basic']->max_branches : null);
        $this->assertSame(7, PlanLimits::cap($a->fresh(), 'branches'));
        $this->assertNotSame(7, (int) $this->plans['basic']->fresh()->max_branches);
    }

    public function test_zero_is_zero_and_unlimited_is_explicit(): void
    {
        [$a] = $this->shop('basic', 'a@x.om');
        $this->agree($a, [], ['branches' => ['mode' => 'custom', 'value' => 0], 'employees' => ['mode' => 'unlimited'], 'products' => ['mode' => 'plan']]);
        $a = $a->fresh();

        $this->assertSame(0, PlanLimits::cap($a, 'branches'));
        $this->assertTrue(PlanLimits::reached($a, 'branches'));
        $this->assertNull(PlanLimits::cap($a, 'employees'));
        $this->assertFalse(PlanLimits::reached($a, 'employees'));
        $this->assertSame($this->plans['basic']->max_products ? (int) $this->plans['basic']->max_products : null, PlanLimits::cap($a, 'products'));
    }

    public function test_removing_a_plan_feature_never_removes_a_purchased_addon(): void
    {
        [$a] = $this->shop('professional', 'a@x.om');
        $this->agree($a, ['loyalty' => false]);
        $this->assertFalse($this->allows($a, 'loyalty'));

        AddonOrders::grant($a, $this->addon('loyalty'), 1, now()->addMonth()->toDateString(), 'اختبار', $this->platform);

        $this->assertTrue($this->allows($a, 'loyalty'));
    }

    public function test_unknown_keys_and_bad_limits_are_refused(): void
    {
        foreach ([
            [['whatsapp_api' => true], []],
            [['website' => 'yes'], []],
            [[], ['branches' => ['mode' => 'custom', 'value' => -1]]],
            [[], ['branches' => ['mode' => 'custom']]],
            [[], ['seats' => ['mode' => 'unlimited']]],
            [['enterprise_transfers' => true], ['branches' => ['mode' => 'custom', 'value' => 1]]],
        ] as [$features, $limits]) {
            try {
                Agreement::validate($features, $limits);
                $this->fail('accepted '.json_encode([$features, $limits]));
            } catch (ValidationException) {
                $this->addToAssertionCount(1);
            }
        }
    }

    public function test_without_agreement_nothing_changes(): void
    {
        [$a] = $this->shop('professional', 'a@x.om');

        $this->assertNull(Agreement::of($a));
        $this->assertTrue($this->allows($a, 'loyalty'));
        $this->assertFalse(Agreement::strictIntegrations($a));
    }

    public function test_new_agreement_separates_whatsapp_business_api_and_notifications(): void
    {
        [$a] = $this->shop('enterprise', 'a@x.om');
        $a->forceFill(['whatsapp_own_allowed' => true])->save();
        $this->agree($a, [], [], true);
        $a = $a->fresh();

        // الإشعاراتُ في الباقة — ولا واتساب بزنس ولا API
        $this->assertTrue(PlanFeatures::allows($a, 'whatsapp'));
        $this->assertFalse(WhatsAppFeature::businessAppPurchased($a));
        $this->assertFalse(WhatsAppFeature::apiPurchased($a));
        $this->assertFalse(WhatsAppFeature::canUseOwnNumber($a));

        // شراءُ API وحده لا يفتح تطبيق الأعمال
        AddonOrders::grant($a, $this->sell(Catalog::WA_API), 1, now()->addMonth()->toDateString(), 'اختبار', $this->platform);
        $a = $a->fresh();
        $this->assertTrue(WhatsAppFeature::apiPurchased($a));
        $this->assertFalse(WhatsAppFeature::businessAppPurchased($a));

        // وشراءُ تطبيق الأعمال يفتحه
        AddonOrders::grant($a, $this->sell(Catalog::WA_BUSINESS_APP), 1, now()->addMonth()->toDateString(), 'اختبار', $this->platform);
        $this->assertTrue(WhatsAppFeature::businessAppPurchased($a->fresh()));
    }

    public function test_legacy_own_number_holder_keeps_both(): void
    {
        [$a] = $this->shop('professional', 'a@x.om');
        $a->forceFill(['whatsapp_own_allowed' => true])->save();
        $this->agree($a, [], [], true);
        AddonOrders::grant($a, $this->addon('whatsapp_own_number'), 1, now()->addMonth()->toDateString(), 'منحة اختبار قديمة', $this->platform);
        $a = $a->fresh();

        $this->assertTrue(WhatsAppFeature::apiPurchased($a));
        $this->assertTrue(WhatsAppFeature::businessAppPurchased($a));
    }

    public function test_existing_shops_without_agreement_keep_their_behaviour(): void
    {
        [$a] = $this->shop('professional', 'a@x.om');
        $a->forceFill(['whatsapp_own_allowed' => true])->save();
        $a = $a->fresh();

        $this->assertSame(WhatsAppFeature::canUseOwnNumber($a), WhatsAppFeature::apiPurchased($a));
        $this->assertSame(WhatsAppFeature::canUseOwnNumber($a), WhatsAppFeature::businessAppPurchased($a));
    }

    public function test_instagram_entitlement_is_independent_of_whatsapp_notifications(): void
    {
        [$a] = $this->shop('enterprise', 'a@x.om');
        $this->agree($a, [], [], true);
        $this->assertFalse(InstagramLink::entitled($a->fresh()));

        AddonOrders::grant($a, $this->sell(Catalog::INSTAGRAM), 1, now()->addMonth()->toDateString(), 'اختبار', $this->platform);
        $this->assertTrue(InstagramLink::entitled($a->fresh()));

        [$old] = $this->shop('enterprise', 'old@x.om');
        $this->assertTrue(InstagramLink::entitled($old));
    }

    public function test_the_link_routes_refuse_each_whatsapp_kind_without_its_own_entitlement(): void
    {
        [$a, $owner] = $this->shop('enterprise', 'a@x.om');
        $a->forceFill(['whatsapp_own_allowed' => true])->save();
        $this->agree($a, [], [], true);
        AddonOrders::grant($a, $this->sell(Catalog::WA_API), 1, now()->addMonth()->toDateString(), 'اختبار الفصل', $this->platform);

        // اشترى API وحده: التعايشُ (واتساب بزنس) يُردّ في الخادم قبل أيّ نداءٍ إلى Meta
        config(['whatsapp.app_id' => '123456789012345', 'whatsapp.app_secret' => 'test-secret-not-a-real-one', 'whatsapp.config_id' => '2177821789438050', 'whatsapp.api_version' => 'v26.0', 'whatsapp.coexistence_enabled' => true]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        Http::fake();
        $this->actingAs($owner)->post(route('admin.integrations.whatsapp.embedded.callback'), [
            'code' => 'code-0123456789', 'type' => WhatsAppOnboarding::COEXISTENCE,
        ])->assertSessionHasErrors(['code' => __('هذا النوع من ربط واتساب ليس ضمن اشتراكك — راجع أبعاد.')]);
        Http::assertNothingSent();

        // ومن لم يشترِ شيئًا (المؤسسات بإشعاراتها) يُردّ عن اللصق اليدويّ لـAPI كذلك
        [$b, $ownerB] = $this->shop('enterprise', 'b@x.om');
        $b->forceFill(['whatsapp_own_allowed' => true])->save();
        $this->agree($b, [], [], true);
        $this->actingAs($ownerB)->post(route('admin.integrations.whatsapp.connect'), [
            'waba_id' => 'W', 'phone_number_id' => 'P', 'access_token' => 'pasted-token-value-0123456789',
        ])->assertSessionHasErrors('access_token');
        Http::assertNothingSent();
    }
}
