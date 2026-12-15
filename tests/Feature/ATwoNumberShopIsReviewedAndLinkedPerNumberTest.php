<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppBilling;
use App\Models\WhatsAppClientLink;
use App\Models\WhatsAppConnection;
use App\Support\WhatsAppBillingLock;
use App\Support\WhatsAppClientLinks;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ‏‏محلٌّ برقمين: فوترةُ كلٍّ منهما تُراجَع وتُرى على حدة، ورابطُ الربط لا يُرفض لأنّ النوعَ الآخر مربوط.
 *
 * (WA-DUAL-D1) قبلها كانت مراجعةُ الفريق وشاشةُ التاجر وفحصُ الرابط تقرأ الوصلةَ الافتراضيّة وحدها: رقمٌ ثانٍ
 * ينتظر المراجعة لا يصل إليه زرّ الفريق، ورابطُ API يُرفض لمن رقمُ تطبيق الأعمال عنده يعمل، وشاشةُ رمز التفعيل
 * لا تظهر إن لم تكن وصلةُ الرابط هي الافتراضيّة. ولمحلٍّ برقمٍ واحد كلُّ شيء كما كان.
 */
class ATwoNumberShopIsReviewedAndLinkedPerNumberTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        // ‏‏مسارُ تطبيق أبعاد (ما بعد الإطلاق) — كما في AbaadSendsAClientAWhatsAppLinkTest
        config([
            'whatsapp.merchant_link' => 'abaad_app',
            'whatsapp.app_id' => '1082481610822941',
            'whatsapp.app_secret' => 'test-secret-not-a-real-one',
            'whatsapp.config_id' => '2177821789438050',
            'whatsapp.api_version' => 'v26.0',
        ]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        $plan = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp']]);
        $this->shop = Business::create([
            'name' => 'محل برقمين', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => false,
            'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ]);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->shop = $this->shop->fresh();
        // ‏‏وما بعد الإطلاق: نجحت تجربةُ الفوترة فيسري «تطبيق أبعاد» (`TestCase::launchWhatsAppForAll`)
        $this->launchWhatsAppForAll();
        $this->admin = User::create([
            'name' => 'مدير المنصّة', 'email' => 'platform@abaad.om', 'password' => bcrypt('password12345'),
            'role' => 'super_admin', 'status' => 'نشط',
        ]);
    }

    /** وصلةٌ عبر تطبيق أبعاد مقفلةُ الفوترة، ولها سجلُّ فوترتها */
    private function number(string $pn, bool $onApp, string $state = WhatsAppBillingLock::PROVEN): WhatsAppConnection
    {
        $c = WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $this->shop->id,
            'phone_number_id' => $pn, 'display_phone_number' => '+968 7000 000'.substr($pn, -1),
            'waba_id' => 'WABA-'.$pn, 'access_token' => 'shop-token-value-'.$pn, 'coexistence' => $onApp,
            'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(), 'billing_exempt' => false,
        ]);
        WhatsAppBilling::create(['business_id' => $this->shop->id, 'waba_id' => 'WABA-'.$pn, 'state' => $state]);

        return $c;
    }

    public function test_a_shop_with_one_number_sees_its_billing_exactly_as_before(): void
    {
        $this->number('111', false);

        $view = WhatsAppBillingLock::merchantView($this->shop);

        $this->assertNotNull($view);
        $this->assertArrayNotHasKey('lines', $view);
    }

    public function test_a_shop_with_two_numbers_sees_each_numbers_billing_apart(): void
    {
        $this->number('111', false, WhatsAppBillingLock::PROVEN);
        $this->number('222', true, WhatsAppBillingLock::UNVERIFIED);

        $view = WhatsAppBillingLock::merchantView($this->shop);
        $byKind = collect($view['lines'])->keyBy('kind');

        $this->assertSame(WhatsAppBillingLock::PROVEN, $byKind['api']['state']);
        $this->assertSame(WhatsAppBillingLock::UNVERIFIED, $byKind['business_app']['state']);
    }

    public function test_the_team_reopens_one_numbers_billing_and_never_the_others(): void
    {
        $api = $this->number('111', false, WhatsAppBillingLock::PROVEN);
        $app = $this->number('222', true, WhatsAppBillingLock::PROVEN);

        $this->actingAs($this->admin)
            ->post(route('super-admin.businesses.whatsapp.billing.reopen', $this->shop->id), ['reason' => 'اشتباه', 'kind' => 'business_app'])
            ->assertSessionHasNoErrors();

        $this->assertSame(WhatsAppBillingLock::PROVEN, WhatsAppBilling::where('waba_id', $api->waba_id)->value('state'), 'رقم API لم يُمسّ');
        $this->assertNotSame(WhatsAppBillingLock::PROVEN, WhatsAppBilling::where('waba_id', $app->waba_id)->value('state'), 'رقم تطبيق الأعمال أُعيد فتحه');
    }

    public function test_a_link_is_not_refused_because_the_other_kind_is_linked_and_working(): void
    {
        config(['whatsapp.coexistence_enabled' => true]);
        $this->number('222', true);

        // رقمُ تطبيق الأعمال يعمل — ويبقى رابطُ رقم API ممكنًا
        $this->assertNull(WhatsAppClientLinks::refusal($this->shop));
    }

    public function test_a_link_is_refused_when_every_open_kind_is_linked_and_working(): void
    {
        config(['whatsapp.coexistence_enabled' => true]);
        $this->number('111', false);
        $this->number('222', true);

        $this->assertNotNull(WhatsAppClientLinks::refusal($this->shop));
    }

    public function test_the_pin_screen_follows_the_links_own_connection_not_the_default(): void
    {
        $api = $this->number('111', false);
        // وصلةُ API تنتظر رمز التفعيل، ووصلةُ تطبيق الأعمال العاملةُ هي الأحدثُ فالافتراضيّة
        $api->update(['status' => WhatsAppConnection::PENDING, 'last_error_code' => 'needs_registration']);
        $this->number('222', true);

        $link = new WhatsAppClientLink(['business_id' => $this->shop->id, 'whatsapp_connection_id' => $api->id]);
        $link->connected_at = now();

        $this->assertTrue(WhatsAppClientLinks::awaitsPin($link));
    }
}
