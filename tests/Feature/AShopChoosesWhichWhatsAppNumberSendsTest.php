<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppBillingTrial;
use App\Models\WhatsAppConnection;
use App\Support\WhatsAppCampaignTemplates;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppNumberChoice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ‏‏محلٌّ برقمين: صاحبُ النشاط يختار من أيّ رقمٍ تخرج الإشعاراتُ والحملات، ويفصل أحدَ الرقمين دون الآخر.
 *
 * (WA-DUAL-C1) الافتراضيُّ كما كان بلا اختيار. والرقمُ المختارُ الذي لا يصلح لا يُبدَّل بالآخر بصمت:
 * يقف الإرسالُ ويُقال سببُه، لأنّ الزبون يقرأ رقمًا ويردّ عليه.
 */
class AShopChoosesWhichWhatsAppNumberSendsTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        $plan = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp']]);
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
            'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(),
        ]);
    }

    public function test_with_no_choice_everything_is_as_it_was(): void
    {
        $api = $this->number('111', false);
        $this->number('222', true);

        $this->assertNull(WhatsAppNumberChoice::kind($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS));
        // الافتراضيّ: الأحدثُ الصالحة (القاعدة نفسها قبل الاختيار)
        $this->assertSame(WhatsAppConnections::forBusiness($this->shop->id)->id, WhatsAppConnections::resolve($this->shop)->id);
        $this->assertNotNull($api);
    }

    public function test_the_chosen_number_sends_the_notifications(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, WhatsAppConnection::KIND_API);
        $this->assertSame($api->id, WhatsAppConnections::resolve($this->shop)->id);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, WhatsAppConnection::KIND_BUSINESS_APP);
        $this->assertSame($app->id, WhatsAppConnections::resolve($this->shop)->id);

        // ومحوُ الاختيار يعيد الافتراضيّ
        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, null);
        $this->assertNull(WhatsAppNumberChoice::kind($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS));
    }

    /* ═══════════ رقمُ تجربة الفوترة (WA-LAUNCH) ═══════════ */

    private function openTrialOn(WhatsAppConnection $c, \DateTimeInterface $until): WhatsAppBillingTrial
    {
        return WhatsAppBillingTrial::create([
            'business_id' => $this->shop->id, 'waba_id' => $c->waba_id, 'phone_number_id' => $c->phone_number_id, 'state' => WhatsAppBillingTrial::OPEN,
            'message_limit' => 15, 'messages_used' => 0, 'opened_at' => now(), 'expires_at' => $until, 'opened_by_name' => 'مدير المنصة',
        ]);
    }

    public function test_a_number_under_an_open_billing_trial_is_never_the_default_while_the_other_can_send(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);   // الأحدث: كان الافتراضيّ

        $this->assertSame($app->id, WhatsAppConnections::forBusiness($this->shop->id)->id, 'قبل التجربة: الأحدثُ الصالحة');

        $this->openTrialOn($app, now()->addHours(72));

        $this->assertSame($api->id, WhatsAppConnections::forBusiness($this->shop->id)->id, 'وفي التجربة: الرقمُ الآخر');
        $this->assertSame($api->id, WhatsAppConnections::resolve($this->shop)->id);
    }

    public function test_an_expired_trial_gives_the_default_back_to_the_newest_number(): void
    {
        $this->number('111', false);
        $app = $this->number('222', true);
        $this->openTrialOn($app, now()->subMinute());

        $this->assertSame($app->id, WhatsAppConnections::forBusiness($this->shop->id)->id);
    }

    public function test_a_shop_whose_only_sendable_number_is_the_trial_one_still_gets_it(): void
    {
        $api = $this->number('111', false, ['token_expires_at' => now()->subDay()]);
        $app = $this->number('222', true);
        $this->openTrialOn($app, now()->addHours(72));

        $this->assertSame($app->id, WhatsAppConnections::forBusiness($this->shop->id)->id);
        $this->assertNotNull($api);
    }

    public function test_an_explicit_choice_of_the_trial_number_is_respected_not_swapped(): void
    {
        $this->number('111', false);
        $app = $this->number('222', true);
        $this->openTrialOn($app, now()->addHours(72));
        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, WhatsAppConnection::KIND_BUSINESS_APP);

        $this->assertSame($app->id, WhatsAppConnections::forBusiness($this->shop->id)->id);
    }

    public function test_a_chosen_number_that_cannot_send_is_never_swapped_for_the_other_in_silence(): void
    {
        $this->number('111', false);
        // رقمٌ مربوطٌ انتهى رمزُه — يصلح اختيارُه لكنّه لا يُرسل
        $this->number('222', true, ['token_expires_at' => now()->subDay()]);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, WhatsAppConnection::KIND_BUSINESS_APP);

        $this->assertNull(WhatsAppConnections::resolve($this->shop), 'لا بدلَ بالرقم الآخر');
    }

    public function test_a_disconnected_number_choice_is_ignored_and_the_default_returns(): void
    {
        $api = $this->number('111', false);
        $this->number('222', true, ['status' => WhatsAppConnection::INACTIVE]);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, WhatsAppConnection::KIND_BUSINESS_APP);

        $this->assertSame($api->id, WhatsAppConnections::resolve($this->shop)->id);
    }

    public function test_campaigns_leave_from_the_number_chosen_for_them(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::CAMPAIGNS, WhatsAppConnection::KIND_API);
        $this->assertSame($api->id, WhatsAppCampaignTemplates::connection($this->shop)?->id);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::CAMPAIGNS, WhatsAppConnection::KIND_BUSINESS_APP);
        $this->assertSame($app->id, WhatsAppCampaignTemplates::connection($this->shop)?->id);

        // ومختارٌ لا يصلح = لا حملة، لا بدل
        $app->update(['token_expires_at' => now()->subDay()]);
        $this->assertNull(WhatsAppCampaignTemplates::connection($this->shop->fresh()));
    }

    public function test_the_owner_saves_a_choice_only_for_a_number_that_is_linked(): void
    {
        $this->number('111', false);

        $this->actingAs($this->owner)->post(route('admin.integrations.whatsapp.numbers'), ['notifications' => 'business_app'])
            ->assertSessionHasErrors('notifications');
        $this->assertNull(WhatsAppNumberChoice::kind($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS));

        $this->actingAs($this->owner)->post(route('admin.integrations.whatsapp.numbers'), ['notifications' => 'api', 'campaigns' => 'api'])
            ->assertSessionHasNoErrors();
        $this->assertSame('api', WhatsAppNumberChoice::kind($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS));
        $this->assertSame('api', WhatsAppNumberChoice::kind($this->shop->id, WhatsAppNumberChoice::CAMPAIGNS));

        $this->actingAs($this->owner)->post(route('admin.integrations.whatsapp.numbers'), ['notifications' => 'nonsense'])
            ->assertSessionHasErrors('notifications');
    }

    public function test_one_choice_never_leaks_to_another_shop(): void
    {
        $this->number('111', false);
        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::NOTIFICATIONS, WhatsAppConnection::KIND_API);

        $other = Business::create([
            'name' => 'محل آخر', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => Plan::first()->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ]);

        $this->assertNull(WhatsAppNumberChoice::kind($other->id, WhatsAppNumberChoice::NOTIFICATIONS));
    }

    public function test_disconnecting_one_number_leaves_the_other_untouched(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        $this->actingAs($this->owner)->delete(route('admin.integrations.whatsapp.disconnect'), ['kind' => 'business_app'])
            ->assertSessionHasNoErrors();

        $this->assertSame(WhatsAppConnection::INACTIVE, $app->fresh()->status);
        $this->assertSame(WhatsAppConnection::ACTIVE, $api->fresh()->status);
    }
}
