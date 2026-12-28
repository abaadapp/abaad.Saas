<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\ChannelAutomation;
use App\Models\InstagramConnection;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\ChannelAutomations;
use App\Support\ChannelAutomationsSwitch;
use App\Support\InstagramAutomations;
use App\Support\InstagramLink;
use App\Support\InstagramPlatform;
use App\Support\KeywordMatch;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ‏‏الأتمتةُ للحساب الذي كُتبت له: يُبدَّل الحسابُ فلا تردّ باسم غيره ولا تُعرض، ويعود فتعود كما كانت.
 *
 * في إنستقرام وواتساب معًا. وMeta كلُّها مُحاكاة: لا رسالةَ تخرج.
 */
class AnAutomationBelongsToTheAccountItWasWrittenForTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'not-a-real-secret';

    private const MIGRATION = 'migrations/2027_01_17_090000_an_automation_belongs_to_the_account_it_was_written_for.php';

    private static int $seq = 0;

    /** ‏‏ما قُرئ من المرسَل */
    private int $read = 0;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');

        config([
            'services.instagram.unified_graph_url' => 'https://graph.meta.test', 'services.instagram.api_version' => 'v27.0',
            'whatsapp.app_id' => '1234567890', 'whatsapp.app_secret' => self::SECRET,
            'whatsapp.graph_url' => 'https://graph.example.test', 'whatsapp.api_version' => 'v21.0',
        ]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        Http::fake(fn () => Http::response(['recipient_id' => 'R', 'message_id' => 'MID-'.(++self::$seq), 'messages' => [['id' => 'wamid.OUT-'.self::$seq]]]));

        $this->assertTrue(InstagramPlatform::setConfigId('555000111')['ok']);
        $this->assertTrue(InstagramPlatform::setMode(InstagramPlatform::ALL)['ok']);
        $this->assertTrue(ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL)['ok']);

        $this->shop = $this->shop('محل الورد');
        $this->owner = $this->owner($this->shop);
    }

    /* ═══════════ أدوات ═══════════ */

    private function shop(string $name): Business
    {
        $plan = Plan::firstOrCreate(['name' => 'الاحترافية'], ['monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp', 'integrations']]);

        return Business::create([
            'name' => $name, 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id, 'whatsapp_enabled' => true,
            'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => false, 'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ])->fresh();
    }

    private function owner(Business $b): User
    {
        return User::create([
            'business_id' => $b->id, 'name' => 'المالك', 'email' => 'admin-'.$b->id.'@shop.om',
            'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    /** ‏‏حسابٌ على صفّ المتجر — كما يكتبه الربط: صفٌّ واحدٌ يُكتب فوقه */
    private function instagram(string $id, ?Business $b = null): void
    {
        InstagramConnection::updateOrCreate(['business_id' => ($b ?? $this->shop)->id], [
            'ig_user_id' => $id, 'ig_scoped_id' => $id, 'username' => 'u'.$id, 'access_token' => 'TOKEN-'.$id,
            'permissions' => InstagramLink::SCOPES, 'subscribed_fields' => InstagramLink::FIELDS,
            'status' => InstagramConnection::ACTIVE, 'connected_at' => now()->subDay(), 'revoked_at' => null,
        ]);
    }

    private function whatsapp(string $pn, string $display, bool $app = false, ?Business $b = null): WhatsAppConnection
    {
        $b ??= $this->shop;
        $row = WhatsAppConnection::query()->forBusiness($b->id)->ofKind($app ? 'business_app' : 'api')->first() ?? new WhatsAppConnection;
        $row->forceFill([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $b->id, 'phone_number_id' => $pn, 'display_phone_number' => $display,
            'waba_id' => 'WABA-'.$pn, 'access_token' => 'TOKEN-'.$pn, 'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(),
            'coexistence' => $app, 'billing_exempt' => true, 'disconnected_at' => null,
        ])->save();

        return $row;
    }

    /** ‏‏أتمتةٌ تُحفظ من الشاشة نفسِها — لا صفٌّ يُكتب باليد */
    private function write(string $channel, string $word, string $reply, string $status = 'published'): ChannelAutomation
    {
        $this->actingAs($this->owner)->post(route("admin.integrations.$channel.automations.store"), [
            'name' => $word, 'match' => KeywordMatch::CONTAINS, 'keywords' => [$word], 'reply_ar' => $reply, 'status' => $status, 'cooldown_minutes' => 1,
            'trigger' => $channel === ChannelAutomations::INSTAGRAM ? InstagramAutomations::MESSAGE : ChannelAutomations::TRIGGER_KEYWORD,
        ])->assertSessionHasNoErrors();

        return ChannelAutomation::orderByDesc('id')->firstOrFail();
    }

    private function say(string $channel, string $account, string $text): void
    {
        $id = 'IN-'.(++self::$seq);
        // ‏‏زبونٌ جديدٌ كلَّ مرّة: لا تمنعه مهلةُ ردٍّ سابق
        $from = '9689'.str_pad((string) self::$seq, 7, '0', STR_PAD_LEFT);
        $body = json_encode($channel === ChannelAutomations::INSTAGRAM
            ? ['object' => 'instagram', 'entry' => [['id' => $account, 'time' => time(), 'messaging' => [['sender' => ['id' => $from], 'recipient' => ['id' => $account], 'timestamp' => time(), 'message' => ['mid' => $id, 'text' => $text]]]]]]
            : ['object' => 'whatsapp_business_account', 'entry' => [['id' => 'W', 'changes' => [['field' => 'messages', 'value' => [
                'metadata' => ['phone_number_id' => $account],
                'messages' => [['id' => $id, 'from' => $from, 'type' => 'text', 'timestamp' => (string) time(), 'text' => ['body' => $text]]],
            ]]]]]]);

        $this->call('POST', '/webhooks/'.$channel, [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => 'sha256='.hash_hmac('sha256', $body, self::SECRET),
        ], $body)->assertOk();
    }

    /** @return list<string> ما ردّت به الأتمتةُ منذ آخر سؤال — والترحيبُ العامّ في واتساب ليس منها، ويبقى لما لم يطابق كلمة */
    private function sent(): array
    {
        $all = collect(Http::recorded())->map(fn ($pair) => $pair[0])->filter(fn (HttpRequest $r) => str_ends_with($r->url(), '/messages'))
            ->map(fn (HttpRequest $r) => (string) ($r['message']['text'] ?? $r['text']['body'] ?? ''))->values();
        $new = $all->slice($this->read)->reject(fn (string $text) => str_contains($text, 'شكرًا لتواصلك معنا'))->values()->all();
        $this->read = $all->count();

        return $new;
    }

    /** @return array{0: list<string>, 1: int} ما تعرضه الشاشة، وكم حُفظ لحسابٍ سابق */
    private function screen(string $channel): array
    {
        $view = $this->actingAs($this->owner)->get(route("admin.integrations.$channel.automations"))->assertOk()->viewData('page')['props']['view'];

        return [array_column($view['automations'], 'name'), $view['parked']];
    }

    /* ═══════════ يُبدَّل الحساب ثمّ يعود ═══════════ */

    /** @return array<string, array{0: string, 1: callable, 2: string, 3: string}> */
    public static function channels(): array
    {
        return [
            'إنستقرام' => ['instagram', fn (self $t, string $id) => $t->instagram($id), '17841400000000001', '17841400000000002'],
            'واتساب' => ['whatsapp', fn (self $t, string $id) => $t->whatsapp($id, '+968 '.substr($id, -8)), '100000090000001', '100000090000002'],
        ];
    }

    #[DataProvider('channels')]
    public function test_another_account_hides_and_silences_them_and_the_same_account_brings_them_back(string $channel, callable $link, string $a, string $b): void
    {
        $link($this, $a);
        $live = $this->write($channel, 'الدوام', 'ساعات الأول');
        $paused = $this->write($channel, 'التوصيل', 'توصيل الأول');
        $this->patchStatus($channel, $paused, 'paused')->assertSessionHasNoErrors();

        $this->say($channel, $a, 'الدوام');
        $this->assertSame(['ساعات الأول'], $this->sent());

        // ‏‏حسابٌ ثانٍ على المتجر نفسِه
        $link($this, $b);
        $this->assertSame([[], 2], $this->screen($channel));
        $this->say($channel, $b, 'الدوام');
        $this->assertSame([], $this->sent(), 'أتمتةُ الأوّل لا تردّ باسم الثاني');
        $this->patchStatus($channel, $live, 'paused')->assertNotFound();
        $this->actingAs($this->owner)->delete(route("admin.integrations.$channel.automations.destroy", $live->id))->assertNotFound();

        $this->write($channel, 'الدوام', 'ساعات الثاني');
        $this->say($channel, $b, 'الدوام');
        $this->assertSame(['ساعات الثاني'], $this->sent());
        $this->assertSame([['الدوام'], 2], $this->screen($channel));

        // ‏‏وعاد الأوّل: أتمتتُه كما كانت، والموقوفةُ موقوفة
        $link($this, $a);
        $this->assertSame([['الدوام', 'التوصيل'], 1], $this->screen($channel));
        $this->say($channel, $a, 'الدوام');
        $this->say($channel, $a, 'التوصيل');
        $this->assertSame(['ساعات الأول'], $this->sent());
        $this->assertSame(['published', 'paused'], [$live->fresh()->status, $paused->fresh()->status]);
    }

    private function patchStatus(string $channel, ChannelAutomation $a, string $status)
    {
        return $this->actingAs($this->owner)->post(route("admin.integrations.$channel.automations.status", $a->id), ['status' => $status]);
    }

    public function test_an_unlinked_account_keeps_its_automations_until_another_is_linked(): void
    {
        $this->instagram('17841400000000001');
        $line = $this->whatsapp('100000090000001', '+968 9000 0001');
        $this->write('instagram', 'الدوام', 'س');
        $this->write('whatsapp', 'الدوام', 'س');

        InstagramLink::disconnect(InstagramLink::forBusiness($this->shop->id));
        $line->update(['status' => WhatsAppConnection::INACTIVE, 'disconnected_at' => now()]);

        $this->assertSame([['الدوام'], 0], $this->screen('instagram'));
        $this->assertSame([['الدوام'], 0], $this->screen('whatsapp'));
    }

    public function test_the_same_account_in_another_shop_does_not_carry_them_there(): void
    {
        $this->instagram('17841400000000001');
        $this->write('instagram', 'الدوام', 'سرُّ المتجر الأول');
        $this->instagram('17841400000000009');

        $other = $this->shop('محل آخر');
        $this->owner = $this->owner($other);
        $this->instagram('17841400000000001', $other);

        $this->assertSame([[], 0], $this->screen('instagram'));
        $this->say('instagram', '17841400000000001', 'الدوام');
        $this->assertSame([], $this->sent());
    }

    /* ═══════════ رقما واتساب ═══════════ */

    public function test_a_shop_with_two_numbers_answers_on_both_while_one_of_its_numbers_is_linked(): void
    {
        $api = $this->whatsapp('100000090000001', '+968 9000 0001');
        $this->write('whatsapp', 'الدوام', 'س');
        $this->whatsapp('100000090000002', '+968 9000 0002', app: true);

        $this->say('whatsapp', '100000090000001', 'الدوام');
        $this->say('whatsapp', '100000090000002', 'الدوام');
        $this->assertSame(['س', 'س'], $this->sent(), 'رقمٌ ثانٍ بجانب الأوّل يردّ كما كان');

        // ‏‏وفُصل الذي كُتبت له وبقي الآخر: صارت لحسابٍ سابق
        $api->update(['status' => WhatsAppConnection::INACTIVE]);
        $this->assertSame([[], 1], $this->screen('whatsapp'));
        $this->say('whatsapp', '100000090000002', 'الدوام');
        $this->assertSame([], $this->sent());
    }

    public function test_the_same_phone_moved_from_the_business_app_to_the_api_is_the_same_account(): void
    {
        $app = $this->whatsapp('100000090000001', '+968 9000 0001', app: true);
        $this->write('whatsapp', 'الدوام', 'س');
        $app->update(['status' => WhatsAppConnection::INACTIVE]);
        $this->whatsapp('200000090000001', '96890000001');

        $this->assertSame([['الدوام'], 0], $this->screen('whatsapp'));
    }

    /* ═══════════ ما كُتب قبل ذلك ═══════════ */

    public function test_one_written_before_any_link_belongs_to_the_first_account_that_receives(): void
    {
        $row = $this->write('instagram', 'الدوام', 'س');
        $this->assertNull($row->accounts);

        $this->instagram('17841400000000001');
        $this->say('instagram', '17841400000000001', 'الدوام');
        $this->assertSame(['س'], $this->sent());
        $this->assertCount(1, $row->fresh()->accounts);

        $this->instagram('17841400000000002');
        $this->assertSame([[], 1], $this->screen('instagram'));
    }

    public function test_the_migration_gives_what_exists_to_the_shops_own_accounts_and_changes_nothing_that_works(): void
    {
        $this->instagram('17841400000000001');
        $this->whatsapp('100000090000001', '+968 9000 0001')->update(['status' => WhatsAppConnection::INACTIVE]);
        $this->whatsapp('100000090000002', '+968 9000 0002', app: true);
        $fresh = [];
        foreach (['instagram', 'whatsapp'] as $channel) {
            $fresh[$channel] = $this->write($channel, 'الدوام', 'س');
        }
        $unlinked = $this->shop('بلا ربط');
        $free = ChannelAutomation::create(['business_id' => $unlinked->id, 'channel' => 'instagram', 'name' => 'x', 'keywords' => ['x'], 'status' => 'published']);

        $migration = require database_path(self::MIGRATION);
        $stamped = $fresh['instagram']->fresh()->accounts;
        $migration->down();
        $this->assertFalse(DB::getSchemaBuilder()->hasColumn('channel_automations', 'accounts'));
        $migration->up();

        $this->assertSame($stamped, $fresh['instagram']->fresh()->accounts, 'بصمةُ الترحيل هي بصمةُ الكود');
        $this->assertCount(4, $fresh['whatsapp']->fresh()->accounts, 'رقماه معًا، والمفصولُ منهما');
        $this->assertNull($free->fresh()->accounts);
        $this->assertSame([['الدوام'], 0], $this->screen('instagram'));
        $this->assertSame([['الدوام'], 0], $this->screen('whatsapp'));
        $this->assertStringNotContainsString('17841400000000001', (string) DB::table('channel_automations')->pluck('accounts')->implode('|'), 'بصمةٌ لا معرّفُ الحساب');
    }
}
