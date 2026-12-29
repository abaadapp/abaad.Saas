<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\IntegrationAddons;
use App\Support\Addons\IntegrationApps;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\AgreementEditor;
use App\Support\Billing;
use App\Support\EcommerceOffer;
use App\Support\InstagramLink;
use App\Support\PlanFeatures;
use App\Support\Platform\PlatformInsights;
use App\Support\Signup\SignupQuote;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * ما يديره مديرُ المنصّة بلا كود: الأسعارُ والتطبيقاتُ وأقسامُ النظام — ومن اشترك قبلُ لا يتحرّك تحته شيء.
 */
class ThePlatformRunsItsPricesAppsAndModulesWithoutMovingAnySubscriberTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        Http::preventStrayRequests();
        $this->seedPlans();
        IntegrationAddons::seed();
    }

    private function open(array $over = [], string $user = 'shopone'): Business
    {
        return SignupRequests::create($this->ready($over)->fresh(), $user, 'Pa55word!x', $this->platform)['business']->fresh();
    }

    private function app(string $code): SubscriptionAddon
    {
        return SubscriptionAddon::where('code', $code)->firstOrFail();
    }

    private function appForm(SubscriptionAddon $a, array $over = []): array
    {
        return array_replace([
            'name' => $a->name, 'name_en' => $a->name_en, 'pricing' => $a->pricing, 'app_status' => $a->app_status, 'for_sale' => $a->for_sale,
            'plans' => $a->plans->mapWithKeys(fn ($p) => [$p->id => $p->pivot->mode])->all(), 'sectors' => [],
        ], $over);
    }

    /* ═══════ الأسعار ═══════ */

    public function test_the_migration_and_the_offer_move_no_existing_shop(): void
    {
        [$old] = $this->shop('professional', 'saud@ribbon.om');
        $old->forceFill(['tier' => 'gold', 'storefront_theme' => 'ribbon', 'boutiques_enabled' => true])->save();
        $row = fn () => (array) DB::table('businesses')->find($old->id);
        $state = fn () => [PlanFeatures::map($old->fresh()), Billing::price($old->fresh(), 'monthly'), Billing::price($old->fresh(), 'semiannual'), Billing::price($old->fresh(), 'yearly')];
        [$before, $was] = [$row(), $state()];

        EcommerceOffer::provision();
        $this->plans['professional']->fresh()->update(['for_new_subscriptions' => false]);

        $this->assertSame($before, $row());
        $this->assertSame($was, $state());
        $this->assertSame(PricingPolicy::LEGACY, PricingPolicy::of($old->fresh()));
        $this->assertFalse(PlanFeatures::map($old->fresh())['pos'] === false, 'an old shop keeps its till');
    }

    public function test_a_new_price_is_for_new_subscriptions_unless_it_is_said_otherwise(): void
    {
        [$old] = $this->shop('professional', 'old@x.om');
        $form = ['name' => 'الباقة الاحترافية', 'monthly_price' => 40, 'semiannual_price' => 200, 'yearly_price' => 400];
        $url = route('super-admin.plans.update', $this->plans['professional']->id);

        $this->actingAs($this->platform)->put($url, $form)->assertSessionHasNoErrors();
        [$new] = $this->shop('professional', 'new@x.om');
        $this->assertEquals([29.9, 179.4, 299.0], array_map(fn ($c) => Billing::price($old->fresh(), $c), Billing::CYCLES));
        $this->assertEquals([40.0, 200.0, 400.0], array_map(fn ($c) => Billing::price($new->fresh(), $c), Billing::CYCLES));

        // تعديلٌ ثانٍ لا يزحزح القفلَ الأوّل
        $this->put($url, ['monthly_price' => 60] + $form)->assertSessionHasNoErrors();
        $this->assertEquals([29.9, 40.0], [Billing::price($old->fresh(), 'monthly'), Billing::price($new->fresh(), 'monthly')]);

        // وبقرارٍ صريحٍ يتبع الجميع
        $this->put($url, ['monthly_price' => 70, 'apply_price_to_existing' => true] + $form)->assertSessionHasNoErrors();
        $this->assertEquals([70.0, 70.0], [Billing::price($old->fresh(), 'monthly'), Billing::price($new->fresh(), 'monthly')]);
    }

    public function test_saving_a_plan_without_changing_its_price_locks_nothing(): void
    {
        $this->shop('professional', 'a@x.om');
        $this->actingAs($this->platform)->put(route('super-admin.plans.update', $this->plans['professional']->id), ['name' => 'اسمٌ آخر', 'monthly_price' => 29.9, 'yearly_price' => 299])->assertSessionHasNoErrors();
        $this->assertSame(0, DB::table('plan_price_locks')->count());
    }

    public function test_a_plan_is_not_narrowed_under_unprotected_shops_in_silence(): void
    {
        [$old] = $this->shop('professional', 'b@x.om');
        $form = ['name' => 'الباقة الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['website']];
        $url = route('super-admin.plans.update', $this->plans['professional']->id);

        $this->actingAs($this->platform)->put($url, $form)->assertSessionHasErrors('confirm_existing');
        $this->assertTrue(PlanFeatures::allows($old->fresh(), 'loyalty'));
        $this->put($url, $form + ['confirm_existing' => true])->assertSessionHasNoErrors();
        $this->assertFalse(PlanFeatures::allows($old->fresh(), 'loyalty'));
    }

    public function test_an_issued_invoice_keeps_its_figures_and_its_paper_after_prices_change(): void
    {
        $this->launch();
        $shop = $this->open(['addons' => [['addon_id' => $this->addon('pos')->id]]]);
        $invoice = Invoice::sole();
        $paper = fn () => $this->actingAs($this->platform)->get(route('super-admin.invoices.paper', $invoice->number))->assertOk()->getContent();
        [$amount, $before] = [$invoice->amount, $paper()];

        PricingPolicy::setPlanPrice($this->plans['basic'], PricingPolicy::ADDONS, 90, 900, 500);
        $this->addon('pos')->update(['monthly_price' => 77, 'name' => 'اسمٌ جديد']);

        $this->assertSame($amount, $invoice->fresh()->amount);
        $this->assertSame($before, $paper());
        $this->assertStringContainsString($invoice->number, $before);
        $this->assertSame(0, CustomerInvoice::count(), 'Abaad\'s money never enters a shop\'s books');
        $this->assertSame(0, DB::table('journal_entries')->where('business_id', $shop->id)->count());
    }

    /* ═══════ التطبيقاتُ التكامليّة ═══════ */

    public function test_an_app_not_built_yet_is_neither_shown_working_nor_sold(): void
    {
        EcommerceOffer::provision();
        $this->launch();
        $ship = $this->app(IntegrationApps::SHIPPING);
        $url = route('super-admin.integrations.update', $ship->id);

        $this->actingAs($this->platform)->put($url, $this->appForm($ship, ['app_status' => 'available']))->assertSessionHasErrors('app_status');
        $this->put($url, $this->appForm($ship, ['for_sale' => true]))->assertSessionHasErrors('app_status');
        $this->put($url, $this->appForm($ship, ['name' => 'شركات التوصيل']))->assertSessionHasNoErrors();
        $this->assertSame('شركات التوصيل', $ship->fresh()->name);

        $this->expectException(DomainException::class);
        SignupQuote::build($this->payload(['addons' => [['addon_id' => $ship->id, 'unit_price' => 5]], 'agreement' => ['custom' => true]]));
    }

    public function test_whatsapp_and_instagram_are_paid_in_every_plan_and_priced_from_the_section(): void
    {
        $this->launch();
        $insta = $this->app(Catalog::INSTAGRAM);
        $url = route('super-admin.integrations.update', $insta->id);
        $included = $this->appForm($insta, ['plans' => [$this->plans['enterprise']->id => 'included']]);
        $this->actingAs($this->platform)->put($url, $included)->assertSessionHasErrors('plans');

        $this->put($url, $this->appForm($insta, ['pricing' => 'paid', 'monthly_price' => 5, 'semiannual_price' => 27, 'yearly_price' => 50, 'setup_fee' => 15, 'for_sale' => true, 'renewal_terms' => 'يتجدّد مع الباقة']))->assertSessionHasNoErrors();
        $this->assertEquals(['monthly' => 5.0, 'semiannual' => 27.0, 'yearly' => 50.0], Catalog::prices($insta->fresh()));

        $shop = $this->open(['subscription' => ['plan_id' => $this->plans['enterprise']->id, 'cycle' => 'semiannual'], 'addons' => [['addon_id' => $insta->id, 'setup_fee' => 15]]]);
        $this->assertTrue(InstagramLink::entitled($shop));
        $this->assertEquals(round(69.9 * 6 + 27 + 15, 3), (float) Invoice::where('business_id', $shop->id)->sole()->amount);
        $this->assertSame(0, DB::table('instagram_connections')->count(), 'choosing an app links nothing');
        $this->assertSame(0, DB::table('whatsapp_connections')->count());

        $this->get(route('super-admin.integrations.index'))->assertOk()->assertInertia(fn ($p) => $p->component('Platform/Integrations/Index')
            ->where('apps', fn ($apps) => collect($apps)->firstWhere('code', Catalog::INSTAGRAM)['companies'][0]['business']['id'] === $shop->id));
    }

    public function test_an_app_is_sold_only_in_its_sectors(): void
    {
        EcommerceOffer::provision();
        $this->launch();
        $app = $this->app(Catalog::WA_API);
        $app->sectors()->sync([DB::table('sectors')->where('code', EcommerceOffer::SECTOR)->value('id')]);

        $this->expectException(DomainException::class);
        $this->expectExceptionMessage('قطاع الشركة');
        SignupQuote::build($this->payload(['addons' => [['addon_id' => $app->id, 'unit_price' => 5]]]));
    }

    public function test_pausing_an_app_keeps_who_has_it(): void
    {
        $this->launch();
        $insta = $this->app(Catalog::INSTAGRAM);
        $shop = $this->open(['addons' => [['addon_id' => $insta->id, 'unit_price' => 5]]]);
        $this->actingAs($this->platform)->put(route('super-admin.integrations.update', $insta->id), $this->appForm($insta, ['app_status' => 'paused']))->assertSessionHasNoErrors();

        $this->assertTrue(InstagramLink::entitled($shop->fresh()));
        $this->expectException(DomainException::class);
        AddonOrders::orderFor($this->open(['owner' => ['phone' => '9400 0001']], 'shoptwo'), $insta->fresh(), 'monthly', 1, $this->platform, 5.0);
    }

    public function test_the_gateway_stays_open_to_every_plan_and_no_merchant_sees_the_new_rows(): void
    {
        $this->launch();
        [, $owner] = $this->shop('basic', 'm@x.om');
        $read = fn () => $this->actingAs($owner->fresh())->get(route('admin.subscription.addons'))->assertOk()->viewData('page')['props'];
        $before = array_intersect_key($read(), array_flip(['included', 'available', 'showcase', 'addons']));
        EcommerceOffer::provision();
        $this->assertSame(json_encode($before), json_encode(array_intersect_key($read(), array_flip(['included', 'available', 'showcase', 'addons']))));

        $gateway = $this->app(IntegrationApps::GATEWAYS);
        $this->assertSame(IntegrationApps::OPEN, IntegrationApps::technical($gateway));
        $this->assertSame(Plan::count(), $gateway->plans()->wherePivot('mode', 'included')->count());
    }

    /* ═══════ أقسامُ النظام لشركةٍ وحدَها ═══════ */

    public function test_a_section_closed_for_one_shop_is_closed_on_its_doors_and_open_for_the_rest(): void
    {
        $this->launch();
        $shop = $this->open();
        $other = $this->open(['owner' => ['phone' => '9400 0002']], 'shoptwo');
        $owner = fn (Business $b) => User::where('business_id', $b->id)->firstOrFail();
        $this->assertTrue($owner($shop)->allows('purchases'));

        AgreementEditor::apply($shop, ['features' => ['module_purchases' => 'off']], 'لا يشتري من موردين', $this->platform);

        $this->assertFalse($owner($shop)->allows('purchases'));
        $this->assertFalse($owner($shop)->allows('suppliers'));
        $this->assertTrue($owner($shop)->allows('orders'));
        $this->actingAs($owner($shop))->get(route('admin.purchases.index'))->assertForbidden();
        $this->actingAs($owner($other))->get(route('admin.purchases.index'))->assertOk();

        AgreementEditor::apply($shop->fresh(), ['features' => ['module_purchases' => 'on']], 'عاد يشتري', $this->platform);
        $this->assertTrue($owner($shop)->allows('purchases'));
    }

    public function test_the_store_and_its_preparation_board_are_closed_in_the_right_order(): void
    {
        $this->launch();
        $shop = $this->open(['subscription' => ['plan_id' => $this->plans['professional']->id]]);

        try {
            AgreementEditor::apply($shop, ['features' => ['module_preparation' => 'off']], 'تجربة إغلاق', $this->platform);
            $this->fail('the board closed under an open store');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('features.module_preparation', $e->errors());
        }
        AgreementEditor::apply($shop->fresh(), ['features' => ['website' => 'off', 'module_preparation' => 'off']], 'محلٌّ بلا متجر', $this->platform);
        $this->assertFalse(User::where('business_id', $shop->id)->firstOrFail()->allows('preparation'));

        $state = AgreementEditor::state($shop->fresh());
        $this->assertFalse(collect($state['modules'])->firstWhere('key', 'module_preparation')['open']);
        $this->assertSame(['plan'], collect($state['features'])->firstWhere('key', 'loyalty')['sources']);
    }

    /* ═══════ الأرقام ═══════ */

    public function test_the_dashboard_counts_the_platforms_money_and_companies_in_the_chosen_period(): void
    {
        $this->launch();
        $paid = $this->open(['owner' => ['phone' => '9500 0001']], 'payer');
        $trial = $this->draft(['subscription' => ['mode' => 'trial', 'plan_id' => null], 'owner' => ['phone' => '9500 0002']]);
        SignupRequests::approve($trial, $this->platform);
        SignupRequests::create($trial->fresh(), 'trialer', 'Pa55word!x', $this->platform);
        Billing::renew($paid, 'monthly');
        [$demo] = $this->shop('basic', 'demo@x.om');
        $demo->forceFill(['is_demo' => true])->save();
        DB::table('orders')->insert(['business_id' => $paid->id, 'number' => 'S-1', 'total' => 999, 'status' => 'مكتمل', 'ordered_at' => now(), 'created_at' => now(), 'updated_at' => now()]);

        $d = PlatformInsights::build(PlatformInsights::period('month'));
        $this->assertSame([2, 1, 1], [$d['now']['companies'], $d['now']['active'], $d['now']['trials']]);
        $this->assertEquals(4.9, $d['during']['collected'], 'a shop\'s sales are not Abaad\'s revenue');
        $this->assertSame([1, 4.9], [$d['now']['unpaid_count'], $d['now']['unpaid_amount']]);
        $this->assertSame([1, 0, 0.0], [$d['during']['trials_started'], $d['during']['trials_converted'], $d['during']['conversion_rate']]);

        $past = PlatformInsights::build(PlatformInsights::period('custom', '2020-01-01', '2020-12-31'));
        $this->assertSame([0.0, 0, null], [$past['during']['collected'], $past['during']['new_companies'], $past['during']['conversion_rate']]);
        $this->assertSame(2, $past['now']['companies'], 'what is true now does not follow the period');
        $this->assertSame('month', PlatformInsights::period('custom', '2020-13-01', 'x')['key']);

        $this->actingAs($this->platform)->get(route('super-admin.dashboard', ['period' => 'year']))->assertOk()
            ->assertInertia(fn ($p) => $p->where('insights.period.key', 'year')->where('insights.during.collected', 4.9));
        $this->assertSame(0, Setting::where('key', 'like', 'insight%')->count());
    }
}
