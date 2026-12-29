<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Sector;
use App\Models\SignupRequest;
use App\Models\Subscription;
use App\Models\SubscriptionAgreement;
use App\Support\Addons\Catalog;
use App\Support\Addons\IntegrationAddons;
use App\Support\Addons\IntegrationApps;
use App\Support\Addons\PricingPolicy;
use App\Support\EcommerceOffer;
use App\Support\PlanFeatures;
use App\Support\Sectors;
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
 * القطاعان وباقاتُهما: التجزئةُ بباقاتها الثلاث، والتجارةُ الإلكترونيّة بباقةٍ واحدةٍ قابلةٍ للتخصيص،
 * والقطاعان معًا باشتراكٍ **واحد** — لا ميزةَ تُحسب مرّتين.
 */
class ThePlatformSellsBySectorAndOneSubscriptionCoversTwoTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    private Sector $retail;

    private Sector $online;

    private Plan $shopPlan;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        Http::preventStrayRequests();
        $this->seedPlans();
        IntegrationAddons::seed();
        $this->launch();
        $this->assertTrue(EcommerceOffer::provision());
        $this->retail = Sector::where('code', 'retail')->sole();
        $this->online = Sector::where('code', EcommerceOffer::SECTOR)->sole();
        $this->shopPlan = Plan::where('code', Plan::CODE_ECOMMERCE)->sole();
    }

    private function open(array $over, string $user): Business
    {
        return SignupRequests::create($this->ready($over)->fresh(), $user, 'Pa55word!x', $this->platform)['business']->fresh();
    }

    private function onlineOnly(array $over = []): array
    {
        return array_replace_recursive([
            'business' => ['sector_id' => $this->online->id, 'sector_ids' => [$this->online->id]],
            'subscription' => ['plan_id' => $this->shopPlan->id],
        ], $over);
    }

    private function both(array $over = []): array
    {
        return array_replace_recursive([
            'business' => ['sector_id' => $this->online->id, 'sector_ids' => [$this->retail->id, $this->online->id]],
            'subscription' => ['plan_id' => $this->shopPlan->id],
        ], $over);
    }

    public function test_provisioning_twice_changes_nothing_and_the_offer_starts_at_the_basic_price(): void
    {
        $this->assertSame(['monthly' => 4.9, 'semiannual' => 29.4, 'yearly' => 49.0], PricingPolicy::catalogPrices($this->shopPlan, PricingPolicy::ADDONS));
        $this->shopPlan->update(['name' => 'اسمٌ كتبه المدير', 'max_products' => 900]);
        $before = [Plan::count(), Sector::count(), DB::table('subscription_addon_plans')->count(), DB::table('subscription_addons')->count()];

        EcommerceOffer::provision();

        $this->assertSame($before, [Plan::count(), Sector::count(), DB::table('subscription_addon_plans')->count(), DB::table('subscription_addons')->count()]);
        $this->assertSame('اسمٌ كتبه المدير', $this->shopPlan->fresh()->name);
    }

    public function test_retail_offers_its_three_plans_ecommerce_one_and_both_together_one(): void
    {
        $names = fn (array $ids) => Sectors::plansFor($ids)->pluck('id')->sort()->values()->all();

        $this->assertSame(collect($this->plans)->pluck('id')->sort()->values()->all(), $names([$this->retail->id]));
        $this->assertSame([$this->shopPlan->id], $names([$this->online->id]));
        $this->assertSame([$this->shopPlan->id], $names([$this->retail->id, $this->online->id]));
    }

    public function test_a_retail_company_opens_on_each_of_the_three_plans(): void
    {
        foreach (['basic', 'professional', 'enterprise'] as $i => $key) {
            $shop = $this->open(['business' => ['name' => 'تجزئة '.$key, 'sector_ids' => [$this->retail->id]], 'owner' => ['phone' => '9200 000'.$i],
                'subscription' => ['plan_id' => $this->plans[$key]->id]], 'retail'.$i);

            $this->assertSame($this->plans[$key]->id, $shop->plan_id);
            $this->assertSame([$this->retail->id], Sectors::of($shop));
            $this->assertSame($key !== 'basic', PlanFeatures::allows($shop, Catalog::POS), $key);
            $this->assertSame(1, Invoice::where('business_id', $shop->id)->count());
        }
    }

    public function test_an_ecommerce_company_has_its_store_open_and_the_till_closed_until_bought(): void
    {
        $shop = $this->open($this->onlineOnly(), 'online');

        $this->assertTrue(PlanFeatures::allows($shop, 'website'));
        $this->assertFalse(PlanFeatures::allows($shop, Catalog::POS));
        $this->assertSame($this->online->id, $shop->sector_id);

        $this->assertEquals(4.9, (float) Invoice::where('business_id', $shop->id)->sole()->amount);
    }

    public function test_the_retail_plans_are_refused_for_ecommerce_and_for_both(): void
    {
        foreach ([[$this->online->id], [$this->retail->id, $this->online->id]] as $sectors) {
            try {
                SignupQuote::build($this->payload(['business' => ['sector_ids' => $sectors, 'sector_id' => $this->online->id], 'subscription' => ['plan_id' => $this->plans['professional']->id]]));
                $this->fail('a retail plan was sold outside its sector');
            } catch (DomainException) {
                $this->addToAssertionCount(1);
            }
        }
    }

    public function test_two_sectors_are_one_company_one_subscription_and_the_till_is_charged_once(): void
    {
        $pos = $this->addon('pos');
        $shop = $this->open($this->both(['addons' => [['addon_id' => $pos->id]]]), 'both');

        $this->assertEqualsCanonicalizing([$this->retail->id, $this->online->id], Sectors::of($shop));
        $this->assertSame($this->online->id, $shop->sector_id, 'the row stays in its plan\'s sector');
        $this->assertSame(1, Subscription::where('business_id', $shop->id)->count());
        $this->assertTrue(PlanFeatures::allows($shop, 'website'));
        $this->assertTrue(PlanFeatures::allows($shop, Catalog::POS));
        $this->assertEquals(round(4.9 + (float) $pos->monthly_price, 3), (float) Invoice::where('business_id', $shop->id)->sole()->amount);
    }

    public function test_what_the_plan_includes_cannot_be_sold_again(): void
    {
        $this->expectException(DomainException::class);
        $this->expectExceptionMessage('مشمولةٌ في الباقة');
        SignupQuote::build($this->payload($this->both(['addons' => [['addon_id' => $this->addon('website')->id]]])));
    }

    public function test_the_ecommerce_plan_is_customised_for_one_company_and_removing_the_till_restores_the_price(): void
    {
        $r = $this->draft($this->onlineOnly(['addons' => [['addon_id' => $this->addon('pos')->id], ['addon_id' => $this->addon('loyalty')->id]],
            'agreement' => ['custom' => true, 'reason' => 'اتفاق', 'features' => ['reports_advanced' => true], 'limits' => ['products' => ['mode' => 'custom', 'value' => 1200]]]]));
        $this->assertEquals(round(4.9 + 9.9 + 3.9, 3), (float) $r->total);

        $payload = (array) $r->payload;
        $payload['addons'] = [['addon_id' => $this->addon('loyalty')->id]];
        $r = SignupRequests::save($payload, $this->platform, $r);
        $this->assertEquals(round(4.9 + 3.9, 3), (float) $r->total);

        $other = $this->open($this->onlineOnly(['business' => ['name' => 'غيرُها'], 'owner' => ['phone' => '9300 0001']]), 'other');
        $this->assertFalse(PlanFeatures::allows($other, 'reports_advanced'), 'one company\'s customisation is its own');
    }

    public function test_three_cycles_have_three_independent_prices(): void
    {
        PricingPolicy::setPlanPrice($this->shopPlan, PricingPolicy::ADDONS, 5, 45, 25);
        $this->addon('pos')->update(['semiannual_price' => 50]);

        foreach (['monthly' => 5 + 9.9, 'semiannual' => 25 + 50, 'yearly' => 45 + 99] as $cycle => $total) {
            $q = SignupQuote::build($this->payload($this->onlineOnly(['subscription' => ['cycle' => $cycle], 'addons' => [['addon_id' => $this->addon('pos')->id]]])));
            $this->assertEquals(round($total, 3), $q['total'], $cycle);
            $this->assertEquals(round($total, 3), $q['renewal'], $cycle);
        }
    }

    public function test_setup_fees_are_charged_once_and_discounts_never_go_below_zero(): void
    {
        $over = $this->onlineOnly(['addons' => [['addon_id' => $this->addon('pos')->id, 'setup_fee' => 10]], 'pricing' => ['setup_fee' => 20, 'discount' => ['type' => 'percent', 'value' => 100]]]);
        $q = SignupQuote::build($this->payload($over));
        $this->assertEquals(0.0, $q['total']);
        $this->assertEquals(14.8, $q['renewal'], 'neither setup fee renews, nor does the first cycle\'s discount');

        $this->expectException(DomainException::class);
        SignupQuote::build($this->payload(array_replace_recursive($over, ['pricing' => ['discount' => ['type' => 'fixed', 'value' => 5000]]])));
    }

    public function test_changing_one_sector_leaves_the_other_and_who_subscribed_as_they_were(): void
    {
        $retail = $this->open(['business' => ['sector_ids' => [$this->retail->id]]], 'retail1');
        $online = $this->open($this->onlineOnly(['owner' => ['phone' => '9300 0009']]), 'online1');
        $read = fn (Business $b) => [collect(PlanFeatures::map($b->fresh()))->sortKeys()->all(), SubscriptionAgreement::where('business_id', $b->id)->value('limits')];
        [$a, $b] = [$read($retail), $read($online)];

        $this->actingAs($this->platform)->put(route('super-admin.plans.update', $this->shopPlan->id), [
            'name' => $this->shopPlan->name, 'monthly_price' => 50, 'yearly_price' => 500, 'capabilities' => [], 'max_products' => 10,
        ])->assertSessionHasNoErrors();

        $this->assertSame([$a, $b], [$read($retail), $read($online)]);
        $this->assertEquals(4.9, PricingPolicy::catalogPrices($this->plans['basic']->fresh(), PricingPolicy::ADDONS)['monthly']);
    }

    public function test_a_plan_taken_off_sale_keeps_its_companies_and_takes_no_new_one(): void
    {
        $shop = $this->open(['business' => ['sector_ids' => [$this->retail->id]], 'subscription' => ['plan_id' => $this->plans['professional']->id]], 'pro');
        $this->plans['professional']->update(['for_new_subscriptions' => false]);

        $this->assertNotContains($this->plans['professional']->id, Sectors::plansFor([$this->retail->id])->pluck('id')->all());
        $this->assertTrue(PlanFeatures::allows($shop->fresh(), 'loyalty'));
        $this->actingAs($this->platform)->post(route('super-admin.businesses.renew', $shop->id), ['cycle' => 'monthly']);
        $this->assertSame(2, Invoice::where('business_id', $shop->id)->count(), 'its subscriber still renews');

        $this->expectException(DomainException::class);
        SignupQuote::build($this->payload(['subscription' => ['plan_id' => $this->plans['professional']->id]]));
    }

    public function test_a_feature_is_not_sold_without_what_it_stands_on(): void
    {
        try {
            SignupQuote::build($this->payload($this->onlineOnly(['agreement' => ['custom' => true, 'features' => ['module_preparation' => false]]])));
            $this->fail('a store without its preparation board');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('agreement.features.module_preparation', $e->errors());
        }

        // وإغلاقُ ما لا يعتمد عليه شيءٌ جائز
        $q = SignupQuote::build($this->payload($this->onlineOnly(['agreement' => ['custom' => true, 'features' => ['module_payroll' => false]]])));
        $this->assertSame(['module_payroll'], array_column($q['closed_modules'], 'key'));
    }

    public function test_the_paper_and_the_request_carry_the_english_name_the_currency_and_the_logo(): void
    {
        Storage::fake('public');
        $r = $this->draft($this->onlineOnly(['business' => ['name_en' => 'Nada Flowers', 'currency' => 'SAR', 'cr' => '1234567']]));
        $this->actingAs($this->platform)->post(route('super-admin.signup-requests.logo', $r->id), ['file' => \Illuminate\Http\UploadedFile::fake()->image('l.png', 60, 60)])->assertOk();
        \App\Support\Signup\SignupDocuments::issue($r->fresh(), $this->platform);
        $r = SignupRequests::approve($r->fresh(), $this->platform);
        SignupRequests::recordPayment($r, (float) $r->total, 'تحويل', 'X', $this->platform);
        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business']->fresh();

        $this->assertSame('Nada Flowers', $shop->name_en);
        $this->assertDatabaseHas('currencies', ['business_id' => $shop->id, 'code' => 'SAR', 'is_base' => true]);
        Storage::disk('public')->assertExists($shop->getRawOriginal('logo'));
        $this->assertSame('1234567', $r->currentDocument()->snapshot['customer']['cr']);
        $this->assertSame('OMR', $r->currentDocument()->snapshot['quote']['currency'], 'Abaad bills in rials whatever the shop sells in');
    }

    public function test_a_company_is_reclassified_without_touching_its_plan_or_leaving_its_plans_sector(): void
    {
        $shop = $this->open(['business' => ['sector_ids' => [$this->retail->id]]], 'cls');
        $before = [$shop->plan_id, PlanFeatures::map($shop), Invoice::count()];
        $url = route('super-admin.businesses.classify', $shop->id);

        $this->actingAs($this->platform)->put($url, ['type' => 'عطور وبخور', 'sector_ids' => [$this->online->id]])->assertSessionHasErrors('sector_ids');
        $this->put($url, ['type' => 'عطور وبخور', 'sector_ids' => [$this->retail->id, $this->online->id]])->assertSessionHasNoErrors();

        $shop = $shop->fresh();
        $this->assertSame('عطور وبخور', $shop->type);
        $this->assertCount(2, Sectors::of($shop));
        $this->assertSame($before, [$shop->plan_id, PlanFeatures::map($shop), Invoice::count()]);
    }

    public function test_an_old_draft_without_the_new_fields_still_matches_its_document(): void
    {
        $r = $this->issued();
        $this->assertSame(1, SignupRequest::count());
        // بصمةُ ما صدر قبل الحقول الجديدة: المفاتيحُ القديمةُ وحدَها
        $keys = array_keys(SignupRequests::inputs((array) $r->payload)['business']);
        $this->assertSame(['name', 'type', 'city', 'address'], $keys);
        $this->assertTrue(SignupRequests::documentMatches($r));
        $this->assertSame(IntegrationApps::AVAILABLE, $this->addon('pos')->app_status);
    }

    public function test_live_pricing_does_not_use_up_the_limit_of_the_last_step(): void
    {
        $r = $this->ready($this->onlineOnly());
        $this->actingAs($this->platform);
        for ($i = 0; $i < 15; $i++) {
            $this->postJson(route('super-admin.signup-requests.quote'), ['payload' => $this->payload($this->onlineOnly())])->assertOk();
        }
        $this->postJson(route('super-admin.signup-requests.account', $r->id), ['login_username' => 'lastone', 'login_password' => 'Pa55word!x'])->assertOk();
    }
}
