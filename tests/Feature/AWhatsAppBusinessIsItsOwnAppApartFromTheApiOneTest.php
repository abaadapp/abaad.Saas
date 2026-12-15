<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\ChannelAutomationsSwitch;
use App\Support\Integrations;
use App\Support\WhatsAppBusinessApp;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * ‏‏«واتساب بزنس» (رقم تطبيق الأعمال) تطبيقٌ مستقلّ عن «واتساب API» في التطبيقات التكاملية (WA-LAUNCH).
 *
 * لكلٍّ بطاقتُه وصفحتُه، ولا يختلط رقماهما: صفحةُ API تقرأ وصلةَ API وحدها، وصفحةُ بزنس وصلةَ تطبيق الأعمال وحدها.
 * وبطاقةُ بزنس لمن يُفتح له الطريقُ أو لمن له رقمٌ مربوطٌ فعلًا — لا بطاقةَ لبابٍ مغلق.
 */
class AWhatsAppBusinessIsItsOwnAppApartFromTheApiOneTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        config([
            'whatsapp.merchant_link' => 'abaad_app',
            'whatsapp.app_id' => '1082481610822941',
            'whatsapp.app_secret' => 'test-secret-not-a-real-one',
            'whatsapp.config_id' => '2177821789438050',
            'whatsapp.api_version' => 'v26.0',
            'whatsapp.coexistence_enabled' => true,
        ]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        $plan = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp', 'integrations']]);
        $this->shop = Business::create([
            'name' => 'محل برقمين', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => false,
            'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ]);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->shop = $this->shop->fresh();
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@two.om',
            'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    private function number(string $pn, bool $onApp, array $over = []): WhatsAppConnection
    {
        return WhatsAppConnection::create($over + [
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $this->shop->id,
            'phone_number_id' => $pn, 'display_phone_number' => '+968 7000 000'.substr($pn, -1),
            'waba_id' => 'WABA-'.$pn, 'access_token' => 'shop-token-value-'.$pn, 'coexistence' => $onApp,
            'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(), 'billing_exempt' => true,
        ]);
    }

    private function tiles(): array
    {
        return collect(Integrations::cards($this->shop))->keyBy('key')->all();
    }

    public function test_the_api_tile_shows_only_for_a_shop_with_an_api_number_and_the_business_tile_hides_where_the_path_is_closed(): void
    {
        // ‏‏قرارُ المالك 2026-12-12: «واتساب API» لمن رقمُه مربوطٌ به وحده — فمتجرٌ بلا رقم API لا يراها
        $tiles = $this->tiles();
        $this->assertArrayNotHasKey('whatsapp', $tiles);
        $this->assertArrayNotHasKey('whatsapp_business', $tiles, 'قبل الإطلاق ولمتجرٍ ليس متجرَ تجربة: طريقُ تطبيق أبعاد مقفل');

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))->assertNotFound();

        // ومن ربط API (كـRIBBON) تبقى بطاقتُه باسمها الجديد
        $this->number('111', false);
        $this->assertSame('واتساب API', $this->tiles()['whatsapp']['name']);
    }

    public function test_the_business_tile_shows_once_the_path_is_open_for_everyone(): void
    {
        $this->launchWhatsAppForAll();

        $tiles = $this->tiles();

        $this->assertArrayHasKey('whatsapp_business', $tiles);
        $this->assertSame('واتساب بزنس', $tiles['whatsapp_business']['name']);
        $this->assertSame('off', $tiles['whatsapp_business']['status']['state']);
        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))->assertOk();
    }

    public function test_a_shop_with_a_linked_business_number_always_sees_its_tile_even_if_the_path_closes(): void
    {
        $this->number('222', true);

        $this->assertArrayHasKey('whatsapp_business', $this->tiles());
        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))->assertOk();
    }

    public function test_each_page_reads_only_its_own_number(): void
    {
        $this->launchWhatsAppForAll();
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Admin/Integrations/WhatsappBusiness')
                ->where('business_app.link.display_phone_number', $app->display_phone_number)
                ->where('business_app.link.coexistence', true)
                ->where('business_app.may_manage', true));

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('automation.link.display_phone_number', $api->display_phone_number)
                ->where('automation.link.coexistence', false));
    }

    public function test_the_api_page_says_not_linked_when_only_the_business_number_exists(): void
    {
        $this->number('222', true);

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('automation.link.state', 'disconnected'));
    }

    public function test_the_business_page_carries_the_shared_tabs_when_the_platform_opened_them(): void
    {
        $this->launchWhatsAppForAll();
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL);
        $this->number('222', true);

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('business_app.automations', true));

        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::OFF);
        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('business_app.automations', false));
    }

    public function test_the_shared_automations_page_returns_each_merchant_to_his_own_app(): void
    {
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL);

        // رقمُ تطبيق أعمال وحده: بيتُه «واتساب بزنس»
        $app = $this->number('222', true);
        $this->assertSame('business', WhatsAppBusinessApp::home($this->shop));
        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.automations'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('home', 'business'));

        // ومن له رقم API (ولو معه رقمُ تطبيق الأعمال): بيتُه «واتساب API»
        $this->number('111', false);
        $this->assertSame('api', WhatsAppBusinessApp::home($this->shop->fresh()));
        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.automations'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('home', 'api'));

        // وفصلُ رقم API يعيده إلى بزنس
        WhatsAppConnection::where('phone_number_id', '111')->update(['status' => WhatsAppConnection::INACTIVE]);
        $this->assertSame('business', WhatsAppBusinessApp::home($this->shop->fresh()));
        $this->assertNotNull($app);
    }

    public function test_another_shop_never_sees_this_shops_business_number(): void
    {
        $this->launchWhatsAppForAll();
        $this->number('222', true);
        $other = Business::create([
            'name' => 'محل آخر', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => Plan::first()->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ]);
        $stranger = User::create(['business_id' => $other->id, 'name' => 'آخر', 'email' => 'o@other.om', 'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط']);

        $this->actingAs($stranger)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('business_app.link.state', 'disconnected')->where('business_app.link.display_phone_number', null));
    }
}
