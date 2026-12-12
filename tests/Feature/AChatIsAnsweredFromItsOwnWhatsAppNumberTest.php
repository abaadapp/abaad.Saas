<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppConnection;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ‏‏محلٌّ برقمين (تطبيق الأعمال وAPI): يُردّ على كلّ محادثةٍ من رقمها هي — لا من الرقم الافتراضيّ.
 *
 * (WA-DUAL-B) قبلها كانت `WhatsAppInbox::check` تقيس كلَّ محادثةٍ بالوصلة الافتراضيّة، فمحادثةُ الرقم الآخر
 * تُرفض بـ«رقمٍ لم يعد مربوطًا». ورقمٌ لا يصلح لا يُردّ منه بالرقم الآخر: يقرأ الزبونُ رقمًا فيردّ عليه.
 */
class AChatIsAnsweredFromItsOwnWhatsAppNumberTest extends TestCase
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

    private function chatOn(WhatsAppConnection $c, string $phone): WhatsAppChat
    {
        return WhatsAppChat::create([
            'business_id' => $this->shop->id, 'whatsapp_connection_id' => $c->id, 'phone_number_id' => $c->phone_number_id,
            'source_mode' => WhatsAppMode::BUSINESS_OWN, 'customer_phone' => $phone, 'last_inbound_at' => now(),
        ]);
    }

    public function test_each_chat_is_answered_from_its_own_number(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        $onApi = WhatsAppInbox::check($this->chatOn($api, '96871111111'));
        $onApp = WhatsAppInbox::check($this->chatOn($app, '96872222222'));

        $this->assertNull($onApi['reason']);
        $this->assertNull($onApp['reason']);
        $this->assertSame($api->id, $onApi['line']->id);
        $this->assertSame($app->id, $onApp['line']->id);
    }

    public function test_a_number_that_cannot_send_never_lends_its_chat_to_the_other_number(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true, ['status' => WhatsAppConnection::INACTIVE]);

        $check = WhatsAppInbox::check($this->chatOn($app, '96872222222'));

        $this->assertNull($check['line']);
        $this->assertNotNull($check['reason']);
        // والرقمُ الآخر يعمل لمحادثته
        $this->assertSame($api->id, WhatsAppInbox::check($this->chatOn($api, '96871111111'))['line']->id);
    }

    public function test_a_shop_with_one_number_answers_exactly_as_before(): void
    {
        $only = $this->number('111', false);

        $this->assertSame($only->id, WhatsAppInbox::check($this->chatOn($only, '96871111111'))['line']->id);

        // ومحادثةٌ قديمةٌ بلا `whatsapp_connection_id` تردّ من الافتراضيّ كما كانت
        $legacy = WhatsAppChat::create([
            'business_id' => $this->shop->id, 'phone_number_id' => '111', 'source_mode' => WhatsAppMode::BUSINESS_OWN,
            'customer_phone' => '96873333333', 'last_inbound_at' => now(),
        ]);
        $this->assertSame($only->id, WhatsAppInbox::check($legacy)['line']->id);
    }

    public function test_a_connection_of_another_shop_never_answers_this_shops_chat(): void
    {
        $this->number('111', false);
        $plan = Plan::first();
        $other = Business::create([
            'name' => 'محل آخر', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ]);
        $foreign = WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $other->id,
            'phone_number_id' => '999', 'display_phone_number' => '+968 7000 0009', 'waba_id' => 'WABA-999',
            'access_token' => 'other-token-value', 'coexistence' => true,
            'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(),
        ]);

        $this->assertNull(WhatsAppConnections::resolveConnection($this->shop, $foreign));

        // ومحادثةٌ تدّعي وصلةَ محلٍّ آخر لا تُردّ منها
        $chat = WhatsAppChat::create([
            'business_id' => $this->shop->id, 'whatsapp_connection_id' => $foreign->id, 'phone_number_id' => '999',
            'source_mode' => WhatsAppMode::BUSINESS_OWN, 'customer_phone' => '96874444444', 'last_inbound_at' => now(),
        ]);
        $check = WhatsAppInbox::check($chat);
        $this->assertNull($check['line']);
        $this->assertNotNull($check['reason']);
    }

    public function test_the_chat_list_says_which_number_each_chat_came_on(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);
        $a = $this->chatOn($api, '96871111111');
        $b = $this->chatOn($app, '96872222222');
        $owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@two.om',
            'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        $kinds = collect(WhatsAppInbox::page($this->shop, $owner, null)->items())->pluck('line_kind', 'id')->all();

        $this->assertSame('api', $kinds[$a->id]);
        $this->assertSame('business_app', $kinds[$b->id]);
    }
}
