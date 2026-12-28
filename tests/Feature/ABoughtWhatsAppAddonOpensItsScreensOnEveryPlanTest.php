<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Agreements\NewCompanyAgreement;
use App\Support\ChannelAutomationsSwitch;
use App\Support\Integrations;
use App\Support\PlanFeatures;
use App\Support\WhatsAppCampaignsSwitch;
use App\Support\WhatsAppMerchantLink;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * من اشترى «واتساب بزنس» أو «واتساب API» يبلغ إعداداتِه ومحادثاتِه على أيّ باقة.
 *
 * كان المُرسِلُ يكتفي بالإضافة والشاشاتُ تُردّ بالباقة: يدفع التاجر ثمّ 403. وما يُحرس معها: لا يفتح نوعٌ نوعًا،
 * ولا يتبدّل شيءٌ لمتجرٍ قبل الاتفاقات، ولا يبلغ موظّفٌ ما لم يُمنح.
 */
class ABoughtWhatsAppAddonOpensItsScreensOnEveryPlanTest extends TestCase
{
    use RefreshDatabase;

    private const SCREENS = ['admin.integrations.whatsapp', 'admin.integrations.whatsapp.automations', 'admin.whatsappInbox.index',
        'admin.marketing.whatsapp', 'admin.marketing.whatsapp.log', 'admin.marketing.whatsapp.campaigns'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        config(['whatsapp.app_id' => '123456789012345', 'whatsapp.app_secret' => 'test-secret-not-a-real-one', 'whatsapp.config_id' => '2177821789438050',
            'whatsapp.api_version' => 'v26.0', 'whatsapp.coexistence_enabled' => true]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        // ‏‏مفاتيحُ إطلاق المنصّة مفتوحة — وما يُقاس هنا الباقةُ والإضافةُ وحدَهما
        $super = User::create(['name' => 'مدير المنصّة', 'email' => 'root@wa.test', 'password' => bcrypt('password12345'), 'role' => 'super_admin', 'status' => 'نشط']);
        $this->actingAs($super)->post(route('super-admin.whatsapp.billing-lock.launch'), ['reason' => 'إطلاقٌ في قاعدة اختبار', 'acknowledge' => true])->assertSessionHasNoErrors();
        $this->assertTrue(WhatsAppMerchantLink::set(WhatsAppMerchantLink::ABAAD_APP)['ok']);
        Setting::updateOrCreate(['business_id' => null, 'key' => WhatsAppMerchantLink::COEXISTENCE_KEY], ['value' => '1']);
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL);
        WhatsAppCampaignsSwitch::set(WhatsAppCampaignsSwitch::ALL);
        Http::preventStrayRequests();
        Http::fake();
    }

    /** @param  ?list<string>  $capabilities */
    private function shop(?array $capabilities, bool $strict = true): Business
    {
        static $n = 0;
        $n++;
        $plan = Plan::create(['name' => 'باقة '.$n, 'monthly_price' => 1, 'yearly_price' => 10, 'capabilities' => $capabilities]);
        $shop = Business::create(['name' => 'محل '.$n, 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id]);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        if ($strict) {
            NewCompanyAgreement::seal($shop, NewCompanyAgreement::PLATFORM_FORM);
        }

        return $shop->fresh();
    }

    private function user(Business $shop, string $role = 'admin', array $over = []): User
    {
        static $n = 0;
        $user = User::create(['business_id' => $shop->id, 'name' => 'مستخدم', 'email' => 'u'.(++$n).'@wa.test', 'password' => bcrypt('password12345'), 'role' => $role, 'status' => 'نشط']);
        $user->forceFill($over)->save();

        return $user->fresh();
    }

    private function buys(Business $shop, string $code, string $until = '+1 month'): void
    {
        IntegrationAddons::seed();
        BusinessAddon::create(['business_id' => $shop->id, 'subscription_addon_id' => SubscriptionAddon::where('code', $code)->value('id'),
            'quantity' => 1, 'source' => BusinessAddon::GRANT, 'unit_price' => 0, 'starts_at' => now()->subMonths(2)->toDateString(),
            'ends_at' => now()->modify($until)->toDateString(), 'renews' => false]);
        Entitlements::flush();
    }

    /** @return array<string, int> */
    private function statuses(User $user): array
    {
        return collect(self::SCREENS)->mapWithKeys(fn ($r) => [$r => $this->actingAs($user->fresh())->get(route($r))->status()])->all();
    }

    /** @return array<string, array{string}> */
    public static function addons(): array
    {
        return ['واتساب API' => ['whatsapp_api'], 'واتساب بزنس' => ['whatsapp_business_app']];
    }

    #[DataProvider('addons')]
    public function test_the_addon_opens_its_screens_on_a_plan_without_whatsapp(string $code): void
    {
        $shop = $this->shop([]);
        $owner = $this->user($shop);
        $this->assertSame([403], array_values(array_unique($this->statuses($owner))), 'قبل الشراء');

        $this->buys($shop, $code);

        $this->assertSame([200], array_values(array_unique($this->statuses($owner))));
        $this->actingAs($owner->fresh())->get(route('admin.whatsappInbox.index'))->assertInertia(fn ($p) => $p->where('auth.planFeatures.whatsapp', true));
        $this->actingAs($owner->fresh())->post(route('admin.integrations.connect', 'whatsapp'))->assertRedirect(route('admin.integrations.whatsapp'));

        // ‏‏ولا يفتح غيرَ واتساب
        $this->actingAs($owner->fresh())->get(route('admin.integrations.index'))->assertForbidden();
        $this->assertFalse(PlanFeatures::allows($shop->fresh(), 'integrations'));
    }

    #[DataProvider('addons')]
    public function test_a_lapsed_addon_closes_them_again(string $code): void
    {
        $shop = $this->shop([]);
        $this->buys($shop, $code, '-1 day');

        $this->assertSame([403], array_values(array_unique($this->statuses($this->user($shop)))));
    }

    public function test_one_kind_never_opens_the_other(): void
    {
        $api = $this->shop([]);
        $this->buys($api, 'whatsapp_api');
        $owner = $this->user($api);
        $this->actingAs($owner)->get(route('admin.integrations.whatsapp.business'))->assertNotFound();
        $this->actingAs($owner)->post(route('admin.integrations.whatsapp.embedded.callback'), ['code' => 'code-0123456789', 'type' => 'coexistence'])
            ->assertSessionHasErrors('code');

        $app = $this->shop([]);
        $this->buys($app, 'whatsapp_business_app');
        $owner = $this->user($app);
        $this->actingAs($owner)->get(route('admin.integrations.whatsapp.business'))->assertOk();
        $this->actingAs($owner)->get(route('admin.integrations.whatsapp'))->assertInertia(fn ($p) => $p->where('automation.own_allowed', false));
        $this->actingAs($owner)->post(route('admin.integrations.whatsapp.connect'), ['waba_id' => 'W', 'phone_number_id' => 'P', 'access_token' => 'pasted-token-value-0123456789'])
            ->assertSessionHasErrors('access_token');
        $this->assertSame(0, WhatsAppConnection::where('business_id', $app->id)->count());
    }

    public function test_a_shop_before_the_agreements_does_not_move(): void
    {
        IntegrationAddons::seed();
        $closed = $this->shop([], strict: false);
        $open = $this->shop(['whatsapp'], strict: false);

        $this->assertSame([403], array_values(array_unique($this->statuses($this->user($closed)))));
        $this->assertSame([200], array_values(array_unique($this->statuses($this->user($open)))));
        $this->assertFalse(PlanFeatures::map($closed)['whatsapp']);

        // ‏‏ولو كُتبت له الإضافةُ صفًّا: ليست ممّا يُباع له، فلا تفتح بابًا
        $this->buys($closed, 'whatsapp_api');
        $this->assertSame([403], array_values(array_unique($this->statuses($this->user($closed)))));
        $this->assertNotContains('whatsapp', array_column(Integrations::cards($open), 'key'), 'بطاقةُ API لمن ربط وحدَه كما كانت');
    }

    public function test_staff_still_need_their_own_permission_and_a_neighbour_gets_nothing(): void
    {
        $shop = $this->shop([]);
        $this->buys($shop, 'whatsapp_api');
        $cashier = fn (?string $level) => $this->user($shop, 'cashier', ['whatsapp_inbox' => $level]);

        $this->actingAs($cashier(null))->get(route('admin.whatsappInbox.index'))->assertForbidden();
        $this->actingAs($cashier('view'))->get(route('admin.whatsappInbox.index'))->assertOk();
        $this->actingAs($cashier('reply'))->get(route('admin.integrations.whatsapp'))->assertForbidden();

        $this->assertSame([403], array_values(array_unique($this->statuses($this->user($this->shop([]))))), 'متجرٌ آخر لم يشترِ');
    }

    public function test_the_settings_are_reached_from_the_addons_page_or_from_the_integrations_page(): void
    {
        $links = fn (User $u) => array_column($this->actingAs($u->fresh())->get(route('admin.subscription.addons'))->assertOk()->inertiaProps('whatsapp_links'), 'url');

        $shop = $this->shop([]);
        $owner = $this->user($shop);
        $this->assertSame([], $links($owner));
        $this->buys($shop, 'whatsapp_api');
        $this->assertSame([route('admin.integrations.whatsapp')], $links($owner));
        $this->buys($shop, 'whatsapp_business_app');
        $this->assertSame([route('admin.integrations.whatsapp.business'), route('admin.integrations.whatsapp')], $links($owner));
        $this->assertSame([], $links($this->user($shop, 'admin', ['permissions' => ['settings']])), 'موظّفٌ بلا قسم التكاملات');

        // ‏‏ومن له صفحةُ التكاملات يجد بطاقتَه فيها قبل أن يربط
        $wide = $this->shop(['integrations']);
        $this->assertNotContains('whatsapp', array_column(Integrations::cards($wide), 'key'));
        $this->buys($wide, 'whatsapp_api');
        $card = collect(Integrations::cards($wide->fresh()))->firstWhere('key', 'whatsapp');
        $this->assertTrue($card['licensed'] ?? null);
        $this->assertSame([], $links($this->user($wide)));
    }

    /** ‏‏سعود: رقمُ API مربوطٌ قبل الاتفاقات وباقتُه تشمل واتساب — لا شيءَ عنده يتبدّل */
    public function test_a_linked_shop_before_the_agreements_keeps_its_number_and_mode(): void
    {
        $shop = $this->shop(['whatsapp', 'integrations'], strict: false);
        $shop->forceFill(['whatsapp_mode' => WhatsAppMode::BUSINESS_OWN])->save();
        $line = WhatsAppConnection::create(['business_id' => $shop->id, 'owner_type' => 'business', 'phone_number_id' => 'PN-1', 'waba_id' => 'WA-1',
            'access_token' => 'token-not-real', 'status' => WhatsAppConnection::ACTIVE, 'coexistence' => false]);
        $before = $line->fresh()->getAttributes();

        $this->assertSame([200], array_values(array_unique($this->statuses($this->user($shop)))));
        $this->assertContains('whatsapp', array_column(Integrations::cards($shop->fresh()), 'key'));
        $this->assertSame($before, $line->fresh()->getAttributes());
        $this->assertSame(WhatsAppMode::BUSINESS_OWN, $shop->fresh()->whatsapp_mode);
    }
}
