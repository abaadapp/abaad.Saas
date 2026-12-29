<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\WhatsAppConnection;
use App\Support\WhatsAppCampaigns;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppNumberChoice;
use App\Support\WhatsAppSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ‏‏محلٌّ برقمين: حالُ الإرسال تعرضه بنوعَيه، وشاشةُ الحملات تقول من أيّ رقمٍ تخرج الحملة (WA-DUAL-E).
 * ولمحلٍّ برقمٍ واحد (كلُّ المحلّات اليوم) لا مفتاحَ جديد: الشاشتان كما كانتا.
 */
class ATwoNumberShopShowsBothNumbersOnItsScreensTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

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

    public function test_a_shop_with_one_number_gets_no_new_keys(): void
    {
        $this->number('111', false);

        $this->assertSame([], WhatsAppSender::view($this->shop)['lines']);
        // ورقمٌ واحدٌ يُقال نوعُه أيضًا: صفحةُ الحملات تُفتح من بطاقة «واتساب بزنس» وهي تخرج من رقم API
        $this->assertSame('api', WhatsAppCampaigns::view($this->shop, true)['number_kind']);
    }

    public function test_the_sender_view_lists_both_numbers_with_their_kind(): void
    {
        $this->number('111', false);
        $this->number('222', true, ['token_expires_at' => now()->subDay()]);

        $lines = collect(WhatsAppSender::view($this->shop)['lines'])->keyBy('kind');

        $this->assertCount(2, $lines);
        $this->assertTrue($lines['api']['sends']);
        $this->assertFalse($lines['business_app']['sends']);
        $this->assertSame('+968 7000 0002', $lines['business_app']['phone']);
    }

    public function test_a_disconnected_number_is_not_listed(): void
    {
        $this->number('111', false);
        $this->number('222', true, ['status' => WhatsAppConnection::INACTIVE]);

        $this->assertSame([], WhatsAppSender::view($this->shop)['lines']);
    }

    public function test_the_campaigns_screen_says_which_number_the_campaign_leaves_from(): void
    {
        $this->number('111', false);
        $this->number('222', true);

        WhatsAppNumberChoice::set($this->shop->id, WhatsAppNumberChoice::CAMPAIGNS, WhatsAppConnection::KIND_BUSINESS_APP);
        $view = WhatsAppCampaigns::view($this->shop, true);

        $this->assertSame('business_app', $view['number_kind']);
        $this->assertSame('+968 7000 0002', $view['number']);
    }
}
