<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Sector;
use App\Models\SignupRequest;
use App\Models\Subscription;
use App\Models\SubscriptionAgreementVersion;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\IntegrationAddons;
use App\Support\Billing;
use App\Support\EcommerceOffer;
use App\Support\PlanFeatures;
use App\Support\Signup;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * التجربةُ المجّانيّة: بلا فاتورةٍ ولا إضافةٍ تُفتح، والاهتمامُ يُكتب ولا يُفعَّل — ثمّ تُرقّى في الحساب نفسِه
 * بوثيقةٍ واتفاقيةٍ وسداد، ولا شيءَ من بياناتها يُمسّ.
 */
class ATrialBecomesASubscriptionInItsOwnAccountTest extends TestCase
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
        $this->launch();
        EcommerceOffer::provision();
    }

    private function trial(array $over = [], string $user = 'trial'): Business
    {
        $r = $this->draft(array_replace_recursive(['subscription' => ['mode' => 'trial', 'plan_id' => null]], $over));
        SignupRequests::approve($r, $this->platform);

        return SignupRequests::create($r->fresh(), $user, 'Pa55word!x', $this->platform)['business']->fresh();
    }

    /** يسير بطلب الترقية إلى آخره كما يسير به المديرُ من المعالج */
    private function convertable(Business $shop, array $over = []): SignupRequest
    {
        $r = SignupRequests::startConversion($shop, $this->platform);
        $r = SignupRequests::save(array_replace_recursive((array) $r->payload, $over), $this->platform, $r);
        SignupDocuments::issue($r, $this->platform);
        $r = SignupRequests::approve($r->fresh(), $this->platform);
        if ((float) $r->total > 0) {
            SignupRequests::recordPayment($r, (float) $r->total, 'تحويل بنكي', 'REF', $this->platform);
        }

        return $r->fresh();
    }

    public function test_a_trial_runs_fourteen_days_without_an_invoice_and_its_interests_open_nothing(): void
    {
        $shop = $this->trial(['interests' => ['addons' => [$this->addon('pos')->id, $this->addon(Catalog::INSTAGRAM)->id], 'note' => 'يريد الكاشير']]);

        $this->assertSame(now()->addDays(14)->toDateString(), $shop->ends_at->toDateString());
        $this->assertSame($this->plans['basic']->id, $shop->plan_id);
        $this->assertSame(0, Invoice::count());
        $this->assertSame(0, BusinessAddon::count());
        $this->assertSame(0, DB::table('addon_orders')->count());
        $this->assertFalse(PlanFeatures::allows($shop, Catalog::POS));
        $this->assertSame([$this->addon('pos')->id, $this->addon(Catalog::INSTAGRAM)->id], SignupRequest::sole()->payload['interests']['addons']);

        $this->actingAs($this->platform)->get(route('super-admin.trials.index'))->assertOk()
            ->assertInertia(fn ($p) => $p->component('Platform/Trials/Index')->where('rows.0.id', $shop->id)->where('rows.0.interests', [$this->addon('pos')->name, $this->addon(Catalog::INSTAGRAM)->name]));
    }

    public function test_an_ecommerce_trial_runs_on_its_own_sectors_basic_plan(): void
    {
        $online = Sector::where('code', EcommerceOffer::SECTOR)->value('id');
        $shop = $this->trial(['business' => ['sector_id' => $online, 'sector_ids' => [$online]]]);

        $this->assertSame(Plan::where('code', Plan::CODE_ECOMMERCE)->value('id'), $shop->plan_id);
        $this->assertTrue(PlanFeatures::allows($shop, 'website'));
        $this->assertFalse(PlanFeatures::allows($shop, Catalog::POS));
    }

    public function test_a_paid_app_is_not_sold_to_a_trial_nor_to_a_lapsed_company(): void
    {
        $shop = $this->trial();
        foreach ([fn () => null, fn () => $shop->forceFill(['ends_at' => now()->subDays(3)])->save()] as $step) {
            $step();
            try {
                $this->addon(Catalog::INSTAGRAM)->update(['for_sale' => true, 'for_new_merchants' => true]);
                AddonOrders::orderFor($shop->fresh(), $this->addon(Catalog::INSTAGRAM), 'monthly', 1, $this->platform, 5.0);
                $this->fail('an app was sold without a live subscription');
            } catch (DomainException $e) {
                $this->assertStringContainsString('اشتراكًا فعّالًا', $e->getMessage());
            }
        }
        $this->assertSame(0, Invoice::count());
        $this->assertSame(0, DB::table('addon_orders')->count(), 'the refusal rolled the order back');
    }

    public function test_the_trial_is_upgraded_in_place_and_keeps_every_row_it_had(): void
    {
        $shop = $this->trial();
        $category = Category::create(['business_id' => $shop->id, 'name' => 'ورد']);
        $product = Product::create(['business_id' => $shop->id, 'category_id' => $category->id, 'name' => 'باقة ورد', 'price' => 5, 'quantity' => 3]);
        $customer = Customer::create(['business_id' => $shop->id, 'name' => 'سعاد', 'phone' => '91112222']);
        $owner = User::where('business_id', $shop->id)->sole();
        $password = $owner->password;

        $r = $this->convertable($shop, ['subscription' => ['plan_id' => $this->plans['basic']->id, 'cycle' => 'semiannual'], 'addons' => [['addon_id' => $this->addon('pos')->id]], 'pricing' => ['setup_fee' => 10]]);
        $this->assertSame($shop->id, $r->converts_business_id);
        $out = SignupRequests::convert($r, $this->platform);

        $this->assertSame(1, Business::count(), 'no second company');
        $this->assertSame(1, User::where('business_id', $shop->id)->count());
        $this->assertSame($password, $owner->fresh()->password);
        $this->assertSame([$product->id, $customer->id], [Product::where('business_id', $shop->id)->value('id'), Customer::where('business_id', $shop->id)->value('id')]);

        $shop = $shop->fresh();
        $this->assertSame(now()->addMonthsNoOverflow(6)->toDateString(), $shop->ends_at->toDateString(), 'the term starts on the day of the upgrade');
        $this->assertTrue(PlanFeatures::allows($shop, Catalog::POS));
        $invoice = Invoice::sole();
        $this->assertSame(Billing::PAID, $invoice->status);
        $this->assertEquals(round(29.4 + 59.4 + 10, 3), (float) $invoice->amount);
        $this->assertSame($invoice->id, $out['invoice']->id);
        $this->assertSame(1, Subscription::count());
        $this->assertSame(['signup', 'conversion'], SubscriptionAgreementVersion::orderBy('version')->pluck('source')->all());
        $this->assertEquals(29.4, Billing::price($shop, 'semiannual'), 'the setup fee does not renew');

        $this->actingAs($this->platform)->get(route('super-admin.businesses.show', $shop->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('file.request.id', $r->id)->where('file.invoices.0.number', $invoice->number)->where('trial.on', false));
    }

    public function test_repeating_the_upgrade_makes_nothing_twice(): void
    {
        $shop = $this->trial();
        $this->assertSame(SignupRequests::startConversion($shop, $this->platform)->id, SignupRequests::startConversion($shop, $this->platform)->id);
        $r = $this->convertable($shop, ['subscription' => ['plan_id' => $this->plans['basic']->id]]);
        $url = route('super-admin.signup-requests.convert', $r->id);

        $this->actingAs($this->platform)->postJson($url)->assertOk()->assertJsonPath('business_id', $shop->id);
        $this->postJson($url)->assertStatus(422);
        $this->postJson(route('super-admin.signup-requests.account', $r->id), ['login_username' => 'second', 'login_password' => 'Pa55word!x'])->assertStatus(422);

        $this->assertSame([1, 1, 1], [Business::count(), Invoice::count(), Subscription::count()]);
        $this->assertNotNull(SignupRequests::conversionBlocker($shop->fresh()), 'a paying company renews, it is not converted again');
    }

    public function test_a_self_signup_is_upgraded_the_same_way_and_the_public_form_asks_nothing_new(): void
    {
        $user = Signup::register(['shop' => 'متجر ذاتي', 'type' => 'عطور', 'name' => 'منى', 'phone' => '92223333', 'email' => 'mona@example.om', 'password' => 'Pa55word!x']);
        $shop = $user->business;
        $this->assertSame(Business::SOURCE_SELF_SIGNUP, $shop->registration_source);

        $this->actingAs($this->platform)->get(route('super-admin.signup-requests.index', ['tab' => 'self']))->assertOk()
            ->assertInertia(fn ($p) => $p->where('selfSignups.rows.0.id', $shop->id)->where('selfSignups.rows.0.missing', ['city'])->where('counts.self', 1));

        SignupRequests::convert($this->convertable($shop, ['subscription' => ['plan_id' => $this->plans['professional']->id]]), $this->platform);
        $this->assertSame($this->plans['professional']->id, $shop->fresh()->plan_id);
        $this->assertSame(1, Business::count());
    }

    public function test_a_shop_already_larger_than_the_agreed_limit_is_told_before_not_after(): void
    {
        $shop = $this->trial();
        $category = Category::create(['business_id' => $shop->id, 'name' => 'ورد']);
        foreach ([1, 2, 3] as $n) {
            Product::create(['business_id' => $shop->id, 'category_id' => $category->id, 'name' => 'صنف '.$n, 'price' => 1, 'quantity' => 1]);
        }
        $r = $this->convertable($shop, ['subscription' => ['plan_id' => $this->plans['basic']->id], 'agreement' => ['custom' => true, 'limits' => ['products' => ['mode' => 'custom', 'value' => 2]]]]);

        $this->expectException(DomainException::class);
        $this->expectExceptionMessage('ارفع الحدّ');
        SignupRequests::convert($r, $this->platform);
    }

    public function test_a_trial_is_extended_with_a_reason_and_a_subscriber_is_not(): void
    {
        $shop = $this->trial();
        $url = route('super-admin.trials.extend', $shop->id);
        $this->actingAs($this->platform)->post($url, ['days' => 7])->assertSessionHasErrors('reason');
        $this->post($url, ['days' => 7, 'reason' => 'طلب وقتًا إضافيًّا'])->assertSessionHasNoErrors();
        $this->assertSame(now()->addDays(21)->toDateString(), $shop->fresh()->ends_at->toDateString());
        $this->assertDatabaseHas('activity_logs', ['subject_id' => $shop->id, 'action' => 'updated']);

        SignupRequests::convert($this->convertable($shop, ['subscription' => ['plan_id' => $this->plans['basic']->id]]), $this->platform);
        $ends = $shop->fresh()->ends_at->toDateString();
        $this->post($url, ['days' => 7, 'reason' => 'محاولة ثانية']);
        $this->assertSame($ends, $shop->fresh()->ends_at->toDateString(), 'a paid term is not extended without an invoice');
    }

    public function test_only_the_platform_reaches_these_doors(): void
    {
        $shop = $this->trial();
        $owner = User::where('business_id', $shop->id)->sole();
        foreach ([['get', 'super-admin.trials.index', []], ['post', 'super-admin.trials.extend', [$shop->id]], ['post', 'super-admin.trials.convert', [$shop->id]],
            ['get', 'super-admin.integrations.index', []], ['put', 'super-admin.businesses.classify', [$shop->id]]] as [$verb, $name, $args]) {
            $this->assertNotSame(200, $this->actingAs($owner)->{$verb}(route($name, $args))->status(), $name);
        }
        $this->assertSame(now()->addDays(14)->toDateString(), $shop->fresh()->ends_at->toDateString());
    }
}
