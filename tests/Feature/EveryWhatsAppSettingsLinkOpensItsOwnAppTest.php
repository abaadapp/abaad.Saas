<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppSenderAdoption;
use App\Models\WhatsAppTemplateMapping;
use App\Support\ChannelAutomationsSwitch;
use App\Support\Demo;
use App\Support\Integrations;
use App\Support\WhatsAppBusinessApp;
use App\Support\WhatsAppFeature;
use App\Support\WhatsAppLinkCheck;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppSender;
use App\Support\WhatsAppTemplates;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\FakesMetaLinking;
use Tests\TestCase;

/**
 * ‏‏كلُّ بابٍ إلى إعدادات واتساب يفتح تطبيقَه: «واتساب بزنس» لا يُلقي بصاحبه في صفحة «واتساب API».
 *
 * الصفحاتُ المشتركة (الأتمتة والحملات) تحمل من أيّ تطبيقٍ فُتحت (`?app=business`)، ورسالةُ الترحيب تُعدَّل من صفحة
 * التطبيق نفسه، وأفعالُ كلّ صفحة (الفحص والربط والفصل) تقع على رقمها وحده. ومتجرُ API وحده (كـRIBBON) كما كان.
 */
class EveryWhatsAppSettingsLinkOpensItsOwnAppTest extends TestCase
{
    use FakesMetaLinking;
    use RefreshDatabase;

    private const ABAAD_APP = '1082481610822941';

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        config([
            'whatsapp.merchant_link' => 'abaad_app',
            'whatsapp.app_id' => self::ABAAD_APP,
            'whatsapp.app_secret' => 'test-secret-not-a-real-one',
            'whatsapp.config_id' => '2177821789438050',
            'whatsapp.api_version' => 'v26.0',
            'whatsapp.coexistence_enabled' => true,
        ]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        $plan = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp', 'integrations', 'marketing_tools']]);
        $this->shop = Business::create([
            'name' => 'محل برقمين', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => false,
            'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ])->fresh();
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@links.om',
            'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL);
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

    /** @return array<string, array{list<bool>, ?string, string}> أرقامُ المتجر (تطبيق أعمال؟)، وما في الرابط، وإلى أين يعود */
    public static function origins(): array
    {
        return [
            'API وحده' => [[false], null, 'api'],
            'API وحده ورابطٌ يدّعي بزنس' => [[false], 'business', 'api'],
            'بزنس وحده' => [[true], null, 'business'],
            'بزنس وحده ورابطٌ يدّعي API' => [[true], 'api', 'business'],
            'رقمان بلا أصل' => [[false, true], null, 'api'],
            'رقمان من بزنس' => [[false, true], 'business', 'business'],
            'رقمان من API' => [[false, true], 'api', 'api'],
            'رقمان وقيمةٌ غريبة' => [[false, true], 'https://evil.test', 'api'],
        ];
    }

    #[DataProvider('origins')]
    public function test_the_shared_pages_return_to_the_app_they_were_opened_from(array $numbers, ?string $app, string $home): void
    {
        foreach ($numbers as $i => $onApp) {
            $this->number('11'.$i, $onApp);
        }

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.automations', array_filter(['app' => $app])))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('home', $home));
    }

    /** ومن أيّ رقمٍ يخرج الردّ — أرقامُ المتجر المربوطة وحدها، ولا رقمَ جارٍ ولا مفصول */
    public function test_the_automations_page_names_the_numbers_replies_leave_from(): void
    {
        $said = fn () => $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.automations', ['app' => 'business']))
            ->viewData('page')['props']['lines'];
        $this->assertSame([], $said());

        $this->number('110', false);
        $other = Business::create(['name' => 'الجار', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $this->shop->plan_id]);
        $this->number('119', false, ['business_id' => $other->id]);
        $this->assertSame([['kind' => 'api', 'number' => '+968 7000 0000']], $said());

        $app = $this->number('111', true);
        $this->assertEqualsCanonicalizing(['api', 'business_app'], array_column($said(), 'kind'));

        $app->update(['status' => WhatsAppConnection::INACTIVE]);
        $this->assertSame(['api'], array_column($said(), 'kind'));
    }

    public function test_every_tile_opens_the_page_of_its_own_tool(): void
    {
        $this->number('111', false);
        $this->number('222', true);
        $routes = collect(Integrations::cards($this->shop))->pluck('route', 'key');

        $this->assertSame('admin.integrations.whatsapp', $routes['whatsapp']);
        $this->assertSame('admin.integrations.whatsapp.business', $routes['whatsapp_business']);
        $this->assertSame('admin.integrations.paymob', $routes['paymob']);
        $this->assertSame($routes->count(), $routes->unique()->count(), 'بطاقتان تفتحان صفحةً واحدة');

        foreach ($routes as $route) {
            $this->actingAs($this->owner)->get(route($route))->assertOk();
        }
    }

    public function test_each_tile_says_the_state_of_its_own_number(): void
    {
        $this->number('111', false, ['status' => WhatsAppConnection::ERROR]);
        $this->number('222', true);
        // قوالبُ المتجر معتمَدة — فحالُ المتجر كلِّه «جاهز» برقم بزنس، وهو ما كانت بطاقةُ API تقوله عن رقمها المعطوب
        WhatsAppTemplates::seedBusinessDefaults($this->shop->id);
        WhatsAppTemplateMapping::where('business_id', $this->shop->id)->update(['meta_status' => WhatsAppTemplates::APPROVED, 'enabled' => true]);
        $this->assertTrue(WhatsAppFeature::readiness($this->shop)['ready']);
        $states = collect(Integrations::cards($this->shop))->pluck('status.state', 'key');

        $this->assertSame('partial', $states['whatsapp'], 'رقمُ بزنس يعمل — ورقمُ API معطوبٌ فلا يُقال «مربوط»');
        $this->assertSame('ready', $states['whatsapp_business']);
    }

    public function test_the_welcome_reply_is_edited_on_the_business_page_itself(): void
    {
        $this->number('222', true);

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->where('business_app.auto_reply.enabled', true)
                ->where('business_app.auto_reply_state.state', 'working')
                ->has('business_app.auto_reply_defaults.ar')
                ->has('business_app.branches', 1));

        $this->from(route('admin.integrations.whatsapp.business'))
            ->post(route('admin.integrations.whatsapp.autoReply'), ['enabled' => true, 'ar' => 'أهلًا من بزنس', 'en' => '', 'cooldown_hours' => 12])
            ->assertRedirect(route('admin.integrations.whatsapp.business'));

        $this->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('business_app.auto_reply.ar', 'أهلًا من بزنس'));
    }

    public function test_the_welcome_state_on_the_business_page_is_that_of_the_business_number(): void
    {
        $this->number('111', false);
        $this->number('222', true, ['status' => WhatsAppConnection::ERROR]);

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('business_app.auto_reply_state.state', 'waiting'));
        $this->get(route('admin.integrations.whatsapp'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('automation.auto_reply_state.state', 'working'));
    }

    public function test_the_welcome_editor_waits_for_a_linked_business_number(): void
    {
        $this->launchWhatsAppForAll();

        $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp.business'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('business_app.auto_reply', null));
    }

    public function test_the_notifications_and_log_pages_send_the_merchant_to_his_own_app(): void
    {
        $this->number('222', true);

        $this->actingAs($this->owner)->get(route('admin.marketing.whatsapp'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('automation.home', 'business'));
        $this->get(route('admin.marketing.whatsapp.log'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('home', 'business'));

        $this->number('111', false);
        $this->get(route('admin.marketing.whatsapp'))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('automation.home', 'api'));
    }

    public function test_an_alert_about_a_number_opens_that_numbers_page(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        $this->assertSame(route('admin.integrations.whatsapp'), WhatsAppBusinessApp::urlFor($api));
        $this->assertSame(route('admin.integrations.whatsapp.business'), WhatsAppBusinessApp::urlFor($app));
        $this->assertSame(route('admin.integrations.whatsapp'), WhatsAppBusinessApp::urlFor(null));

        WhatsAppSenderAdoption::create([
            'business_id' => $this->shop->id, 'whatsapp_connection_id' => $app->id, 'phone_number_id' => $app->phone_number_id, 'phone' => $app->display_phone_number,
            'via' => WhatsAppSender::VIA_MANUAL, 'state' => WhatsAppSenderAdoption::ADOPTED, 'adopted_at' => now(),
        ]);
        $this->actingAs($this->owner);
        $alert = collect(Demo::notificationFeed())->flatten(1)->first(fn ($a) => is_array($a) && str_contains((string) ($a['text'] ?? ''), 'تخرج الآن من رقمك'));

        $this->assertNotNull($alert);
        $this->assertSame(route('admin.integrations.whatsapp.business'), $alert['url']);
    }

    /** اللصقُ اليدويّ لرقم API لا يكتب فوق رقم تطبيق الأعمال */
    public function test_a_pasted_api_number_never_overwrites_the_business_app_number(): void
    {
        $this->launchWhatsAppForAll();
        $this->billedToTheShop((int) $this->shop->id, 'WABA-1');
        $app = $this->number('222', true, ['token_app_id' => self::ABAAD_APP, 'webhook_state' => WhatsAppLinkCheck::SUBSCRIBED]);
        Http::fake($this->abaadAppMeta());

        $this->actingAs($this->owner)->post(route('admin.integrations.whatsapp.connect'), [
            'waba_id' => 'WABA-1', 'phone_number_id' => 'PN-1', 'access_token' => 'pasted-token-value-0123456789',
        ])->assertSessionHasNoErrors();

        $kept = $app->fresh();
        $this->assertSame(['222', 'WABA-222', true, 'shop-token-value-222'], [$kept->phone_number_id, $kept->waba_id, (bool) $kept->coexistence, $kept->access_token]);
        $this->assertSame(2, WhatsAppConnection::where('business_id', $this->shop->id)->count());
    }

    public function test_checking_one_number_never_touches_the_other(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);
        Http::fake([
            '*/222?*' => Http::response(['error' => ['code' => 190, 'message' => 'dead']], 401),
            '*' => Http::response(['id' => '111', 'display_phone_number' => '+968 7000 0001', 'verified_name' => 'x'], 200),
        ]);

        $this->actingAs($this->owner)->post(route('admin.integrations.whatsapp.test'), ['kind' => 'business_app']);

        $this->assertSame(WhatsAppConnection::ERROR, $app->fresh()->status);
        $this->assertSame(WhatsAppConnection::ACTIVE, $api->fresh()->status);
    }
}
