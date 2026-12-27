<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppChatMessage;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppMessage;
use App\Support\ConversationChannels;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ‏‏«المحادثات» — صفحةٌ واحدة بقنوات المتجر المربوطة، وضغطةٌ تُبدّل بين «واتساب API» و«واتساب بزنس».
 *
 * كلُّ محادثةٍ في قناةٍ واحدةٍ لا في اثنتين ولا في لا شيء: رقمٌ سبق أو رقمُ أبعاد المشترك لا يختفي حين يظهر المبدّل.
 * ومتجرٌ بقناةٍ واحدة لا مبدّلَ له ولا ترشيح. والردُّ من رقم المحادثة مهما كُتب في الرابط أو الطلب.
 */
class TheConversationsPageSwitchesBetweenTheShopsNumbersTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        [$this->shop, $this->owner] = $this->shop('محل برقمين', 'owner@chat.om');
    }

    /** @return array{Business, User} */
    private function shop(string $name, string $email, string $mode = WhatsAppMode::BUSINESS_OWN): array
    {
        $plan = Plan::firstOrCreate(['name' => 'الاحترافية'], ['monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp', 'integrations']]);
        $b = Business::create([
            'name' => $name, 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id, 'whatsapp_enabled' => true,
            'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => $mode === WhatsAppMode::ABAAD_SHARED, 'whatsapp_mode' => $mode,
        ])->fresh();
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);

        return [$b, User::create(['business_id' => $b->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط'])];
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

    /** محادثةٌ فيها رسالةٌ لم تُقرأ */
    private function chat(string $phone, string $pn, ?int $connection, string $source = WhatsAppMode::BUSINESS_OWN): WhatsAppChat
    {
        $at = now()->subMinutes(100 - ++$this->n);
        $chat = WhatsAppChat::create([
            'business_id' => $this->shop->id, 'whatsapp_connection_id' => $connection, 'phone_number_id' => $pn, 'source_mode' => $source,
            'customer_phone' => $phone, 'last_inbound_at' => $at, 'last_message_at' => $at, 'last_preview' => 'مرحبا', 'last_direction' => 'in',
        ]);
        WhatsAppChatMessage::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat->id, 'direction' => WhatsAppChatMessage::IN, 'body' => 'مرحبا',
            'wamid' => 'wamid.'.$this->n, 'phone_number_id' => $pn, 'status' => 'received',
        ]);

        return $chat;
    }

    /** إشعارٌ خرج إلى من لم يكتب */
    private function notice(string $phone, string $pn, ?int $connection): WhatsAppMessage
    {
        return WhatsAppMessage::create([
            'business_id' => $this->shop->id, 'direction' => 'outbound', 'event_type' => 'order_ready', 'recipient_phone' => $phone,
            'sender_phone_number_id' => $pn, 'whatsapp_connection_id' => $connection, 'source_mode' => WhatsAppMode::BUSINESS_OWN,
            'status' => WhatsAppStatus::SENT, 'dedupe_key' => 'k'.++$this->n,
        ]);
    }

    /** @return list<string> أرقامُ الزبائن في القائمة */
    private function phones(array $query = []): array
    {
        $out = [];
        $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index', $query))->assertOk()
            ->assertInertia(function (AssertableInertia $p) use (&$out) {
                $out = collect($p->toArray()['props']['chats'])->pluck('phone')->sort()->values()->all();
            });

        return $out;
    }

    /** المشهدُ كاملًا: رقمان، ومحادثاتٌ على كلٍّ، وعلى رقمٍ سبق لكلٍّ، وعلى رقم أبعاد، وإشعاراتٌ بلا محادثة */
    private function scene(): array
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);

        return [
            'api' => [
                $this->chat('96890000001', '111', $api->id)->customer_phone,
                $this->chat('96890000002', 'OLD-API', $api->id)->customer_phone,
                $this->chat('96890000003', 'SHARED', null, WhatsAppMode::ABAAD_SHARED)->customer_phone,
                $this->notice('96890000004', '111', $api->id)->recipient_phone,
                $this->notice('96890000005', 'GONE', null)->recipient_phone,
            ],
            'business' => [
                $this->chat('96890000006', '222', $app->id)->customer_phone,
                $this->chat('96890000007', 'OLD-APP', $app->id)->customer_phone,
                $this->notice('96890000008', '222', $app->id)->recipient_phone,
                // رقمٌ كان API وصار تطبيقَ أعمال: محادثتُه حيث رقمُه الآن
                $this->chat('96890000009', '222', $api->id)->customer_phone,
            ],
        ];
    }

    public function test_every_chat_is_in_one_channel_and_none_is_lost(): void
    {
        $s = $this->scene();
        $api = $this->phones(['ch' => 'whatsapp_api']);
        $business = $this->phones(['ch' => 'whatsapp_business']);

        $this->assertSame($s['api'], $api);
        $this->assertSame($s['business'], $business);
        $this->assertSame([], array_intersect($api, $business));

        $all = WhatsAppInbox::page($this->shop, $this->owner, null)->getCollection()->pluck('phone')->sort()->values()->all();
        $this->assertSame($all, collect([...$api, ...$business])->sort()->values()->all());
    }

    public function test_the_same_customer_on_both_numbers_is_two_chats_each_in_its_channel(): void
    {
        $api = $this->number('111', false);
        $app = $this->number('222', true);
        $a = $this->chat('96890000001', '111', $api->id);
        $b = $this->chat('96890000001', '222', $app->id);

        foreach (['whatsapp_api' => $a->id, 'whatsapp_business' => $b->id] as $ch => $id) {
            $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index', ['ch' => $ch]))
                ->assertInertia(fn (AssertableInertia $p) => $p->has('chats', 1)->where('chats.0.id', $id));
        }
    }

    public function test_the_channels_say_number_state_and_unread_and_no_secret(): void
    {
        $this->number('111', false);
        $this->number('222', true, ['status' => WhatsAppConnection::ERROR]);
        $this->chat('96890000001', '111', null);
        $this->chat('96890000002', '222', null);
        $this->chat('96890000003', '222', null);

        $res = $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index'))
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->has('channels', 2)
                ->where('channels.0.key', 'whatsapp_api')->where('channels.0.label', 'واتساب API')
                ->where('channels.0.number', '+968 7000 0001')->where('channels.0.sends', true)->where('channels.0.unread', 1)
                ->where('channels.1.key', 'whatsapp_business')->where('channels.1.label', 'واتساب بزنس')
                ->where('channels.1.number', '+968 7000 0002')->where('channels.1.sends', false)->where('channels.1.unread', 2)
                ->where('channels.1.settings_url', route('admin.integrations.whatsapp.business'))
                ->where('params.ch', 'whatsapp_api')
                ->where('unreadChats', 1)
                // وشارةُ القائمة الجانبيّة تبقى للمتجر كلِّه
                ->where('unread', 3));

        $this->assertStringNotContainsString('shop-token-value', $res->getContent());
        $this->assertStringNotContainsString('WABA-', $res->getContent());
    }

    public function test_unread_only_stays_inside_the_channel(): void
    {
        $this->scene();

        $this->assertSame(['96890000006', '96890000007', '96890000009'], $this->phones(['ch' => 'whatsapp_business', 'f' => 'unread']));
        $this->assertSame(['96890000006'], $this->phones(['ch' => 'whatsapp_business', 'q' => '0000006']));
        $this->assertSame([], $this->phones(['ch' => 'whatsapp_api', 'q' => '0000006']));
    }

    /** @return array<string, array{list<array{string, bool, string}>}> */
    public static function lone(): array
    {
        return [
            'API وحده (كـRIBBON)' => [[['111', false, 'active']]],
            'بزنس وحده' => [[['222', true, 'active']]],
            'الثاني مفصول' => [[['111', false, 'active'], ['222', true, 'inactive']]],
        ];
    }

    #[DataProvider('lone')]
    public function test_one_channel_has_no_filter_even_if_the_url_asks_for_one(array $lines): void
    {
        foreach ($lines as [$pn, $onApp, $status]) {
            $this->number($pn, $onApp, ['status' => $status]);
        }
        $this->chat('96890000001', $lines[0][0], null);
        $this->chat('96890000002', 'OLD', null);
        $this->chat('96890000003', 'SHARED', null, WhatsAppMode::ABAAD_SHARED);

        foreach ([[], ['ch' => 'whatsapp_api'], ['ch' => 'whatsapp_business'], ['ch' => 'x']] as $query) {
            $this->assertCount(3, $this->phones($query));
        }
        $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index'))
            ->assertInertia(fn (AssertableInertia $p) => $p->has('channels', 1)->where('params.ch', null));
    }

    public function test_a_shop_on_abaads_number_has_no_channels_of_its_own(): void
    {
        [$b, $u] = $this->shop('على رقم أبعاد', 'shared@chat.om', WhatsAppMode::ABAAD_SHARED);

        $this->assertSame([], ConversationChannels::of($b, $u));
    }

    public function test_an_expired_number_still_shows_with_its_state(): void
    {
        $this->number('111', false);
        $this->number('222', true, ['token_expires_at' => now()->subDay()]);

        $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index'))
            ->assertInertia(fn (AssertableInertia $p) => $p->has('channels', 2)->where('channels.1.state', 'expired')->where('channels.1.sends', false));
    }

    public function test_an_opened_chat_brings_its_own_channel_whatever_the_url_says(): void
    {
        $this->number('111', false);
        $app = $this->number('222', true);
        $chat = $this->chat('96890000001', '222', $app->id);

        foreach ([['c' => $chat->id], ['c' => $chat->id, 'ch' => 'whatsapp_api']] as $query) {
            $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index', $query))
                ->assertInertia(fn (AssertableInertia $p) => $p->where('params.ch', 'whatsapp_business')->where('thread.id', $chat->id)->has('chats', 1));
        }
    }

    public function test_the_reply_leaves_from_the_chats_number_whatever_the_request_says(): void
    {
        $this->number('111', false);
        $app = $this->number('222', true);
        $chat = $this->chat('96890000001', '222', $app->id);
        $chat->update(['last_inbound_at' => now()]);
        Http::fake(['*' => Http::response(['messages' => [['id' => 'wamid.OUT']]], 200)]);

        $this->actingAs($this->owner)->post(route('admin.whatsappInbox.reply', ['chat' => $chat->id, 'ch' => 'whatsapp_api']), [
            'body' => 'أهلًا', 'client_key' => 'k1', 'ch' => 'whatsapp_api', 'phone_number_id' => '111',
        ])->assertSessionHasNoErrors();

        Http::assertSentCount(1);
        Http::assertSent(fn ($r) => str_contains($r->url(), '/222/messages') && $r->hasHeader('Authorization', 'Bearer shop-token-value-222'));
    }

    public function test_another_shops_numbers_and_chats_never_show(): void
    {
        $s = $this->scene();
        [$other, $stranger] = $this->shop('الجار', 'neighbour@chat.om');
        $mine = $this->shop;
        $this->shop = $other;
        $this->number('333', false);
        $this->number('444', true);
        $this->shop = $mine;

        foreach (['whatsapp_api', 'whatsapp_business'] as $ch) {
            $this->actingAs($stranger)->get(route('admin.whatsappInbox.index', ['ch' => $ch]))
                ->assertInertia(fn (AssertableInertia $p) => $p->has('chats', 0)->has('channels', 2)
                    ->where('channels.0.number', '+968 7000 0003')->where('channels.0.unread', 0)->where('channels.1.unread', 0));
        }
        $this->assertNotEmpty($s);
    }

    public function test_the_page_links_keep_the_channel(): void
    {
        $api = $this->number('111', false);
        $this->number('222', true);
        for ($i = 0; $i < 60; $i++) {
            $this->chat('9689100'.str_pad((string) $i, 4, '0', STR_PAD_LEFT), '111', $api->id);
        }

        $this->actingAs($this->owner)->get(route('admin.whatsappInbox.index', ['ch' => 'whatsapp_api']))
            ->assertInertia(fn (AssertableInertia $p) => $p->where('pagination.next_page_url', fn ($u) => str_contains((string) $u, 'ch=whatsapp_api')));
    }
}
