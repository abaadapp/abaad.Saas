<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\ChannelAutomation;
use App\Models\ChannelAutomationRun;
use App\Models\InstagramConnection;
use App\Models\InstagramDataDeletion;
use App\Models\InstagramEvent;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\NewCompanyAgreement;
use App\Support\ChannelAutomations;
use App\Support\ChannelAutomationsSwitch;
use App\Support\InstagramAutomations;
use App\Support\InstagramAutomationsSwitch;
use App\Support\InstagramLink;
use App\Support\InstagramPlatform;
use App\Support\InstagramWebhooks;
use App\Support\Integrations;
use App\Support\KeywordMatch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ‏‏إنستقرام: يُفصل الحسابُ ولو أُغلق بابُه، وتُنسى بياناتُ من كتبوا إليه، ومفتاحُ أتمتته غيرُ مفتاح واتساب.
 *
 * وMeta كلُّها مُحاكاة.
 */
class InstagramIsReleasedForgottenAndSwitchedOnItsOwnTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'hardening-secret-not-a-real-one';

    private const X = '17841400000000001';

    private const Y = '17841400000000002';

    private Business $shop;

    private User $owner;

    /** @var array<string, mixed> جوابُ Meta لكلّ باب */
    private array $meta = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        config([
            'services.instagram.unified_graph_url' => 'https://graph.meta.test',
            'whatsapp.app_id' => '1234567890',
            'whatsapp.app_secret' => self::SECRET,
        ]);
        $this->meta = [
            'token' => ['access_token' => 'NEW-TOKEN'],
            'debug' => ['data' => ['is_valid' => true, 'app_id' => '1234567890', 'expires_at' => 0, 'scopes' => InstagramLink::SCOPES]],
            'accounts' => ['data' => [['id' => self::X, 'username' => 'rose.shop']]],
            'details' => ['username' => 'rose.shop'],
            'subscribe' => ['success' => true],
            'send' => ['message_id' => 'MID-OUT'],
        ];
        Http::preventStrayRequests();
        Http::fake(function (HttpRequest $r) {
            $url = $r->url();
            $answer = $this->meta[match (true) {
                str_contains($url, '/oauth/access_token') => 'token',
                str_contains($url, '/debug_token') => 'debug',
                str_contains($url, '/me/assigned_instagram_accounts') => 'accounts',
                str_contains($url, '/subscribed_apps') => 'subscribe',
                str_ends_with($url, '/messages') => 'send',
                default => 'details',
            }];

            return is_callable($answer) ? $answer($r) : Http::response($answer);
        });

        $this->shop = $this->shop('محل الورد');
        $this->owner = $this->user($this->shop, 'admin');
        $this->open();
    }

    /* ═══════════ أدوات ═══════════ */

    private function shop(string $name): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'محل ورود', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);

        return $b;
    }

    private function user(?Business $b, string $role): User
    {
        static $n = 0;

        return User::create([
            'business_id' => $b?->id, 'name' => 'مستخدم '.$role, 'email' => $role.'-'.(++$n).'@hard.test',
            'password' => bcrypt('password12345'), 'role' => $role, 'status' => 'نشط',
        ]);
    }

    private function open(): void
    {
        $this->assertTrue(InstagramPlatform::setConfigId('555000111')['ok']);
        $this->assertTrue(InstagramPlatform::setMode(InstagramPlatform::ALL)['ok']);
        $this->assertTrue(ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL)['ok']);
    }

    private function linked(?Business $b = null, string $id = self::X, array $over = []): InstagramConnection
    {
        $b ??= $this->shop;

        return InstagramConnection::create($over + [
            'business_id' => $b->id, 'ig_user_id' => $id, 'ig_scoped_id' => $id, 'username' => 'u'.$b->id,
            'access_token' => 'LIVE-TOKEN-'.$b->id, 'permissions' => InstagramLink::SCOPES,
            'subscribed_fields' => InstagramLink::FIELDS, 'status' => InstagramConnection::ACTIVE, 'connected_at' => now()->subDay(),
        ]);
    }

    private function automation(?Business $b = null): ChannelAutomation
    {
        $b ??= $this->shop;

        return ChannelAutomation::create([
            'business_id' => $b->id, 'channel' => ChannelAutomations::INSTAGRAM, 'name' => 'السعر',
            'trigger' => InstagramAutomations::COMMENT, 'match' => KeywordMatch::CONTAINS, 'keywords' => ['بكم'],
            'reply_ar' => 'السعر 12', 'status' => ChannelAutomation::PUBLISHED, 'cooldown_minutes' => 60,
        ]);
    }

    private function logged(string $channel, string $key, array $over = [], ?Business $b = null): ChannelAutomationRun
    {
        return ChannelAutomationRun::create($over + [
            'business_id' => ($b ?? $this->shop)->id, 'channel' => $channel, 'source_key' => $key,
            'recipient' => 'IGSID-9', 'status' => ChannelAutomationRun::SENT, 'message_id' => 'MID-1', 'created_at' => now(),
        ]);
    }

    /** @param list<array<string, mixed>> $changes */
    private function deliver(array $changes, string $account = self::X): TestResponse
    {
        $body = json_encode(['object' => 'instagram', 'entry' => [['id' => $account, 'time' => time(), 'changes' => $changes]]]);

        return $this->call('POST', '/webhooks/instagram', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => 'sha256='.hash_hmac('sha256', $body, self::SECRET),
        ], $body)->assertOk();
    }

    private function comment(string $id, string $from = 'IGSID-9'): array
    {
        return ['field' => 'comments', 'value' => ['id' => $id, 'text' => 'بكم؟', 'from' => ['id' => $from, 'username' => 'sara'], 'media' => ['id' => '1']]];
    }

    private function comeBack(?User $as = null): TestResponse
    {
        $as ??= $this->owner;
        $res = $this->actingAs($as->fresh())->post(route('admin.integrations.instagram.connect'));
        parse_str((string) parse_url((string) $res->headers->get('Location'), PHP_URL_QUERY), $q);

        return $this->actingAs($as->fresh())->get(route('admin.integrations.instagram.callback', ['state' => $q['state'] ?? '', 'code' => 'C']));
    }

    private function sends(): int
    {
        return collect(Http::recorded())->filter(fn ($p) => str_ends_with($p[0]->url(), '/messages'))->count();
    }

    private function onPlan(array $capabilities): void
    {
        $plan = Plan::create(['name' => 'باقة', 'monthly_price' => 1, 'yearly_price' => 10, 'capabilities' => $capabilities]);
        $this->shop->update(['plan_id' => $plan->id]);
    }

    private function strict(): void
    {
        NewCompanyAgreement::seal($this->shop, NewCompanyAgreement::PLATFORM_FORM);
        $this->assertTrue(Agreement::strictIntegrations($this->shop->fresh()));
    }

    private function buys(string $code = 'instagram', string $until = '+1 month'): void
    {
        IntegrationAddons::seed();
        BusinessAddon::create([
            'business_id' => $this->shop->id, 'subscription_addon_id' => SubscriptionAddon::where('code', $code)->value('id'),
            'quantity' => 1, 'source' => BusinessAddon::GRANT, 'unit_price' => 0, 'starts_at' => now()->subMonths(2)->toDateString(),
            'ends_at' => now()->modify($until)->toDateString(), 'renews' => false,
        ]);
        Entitlements::flush();
    }

    /* ═══════════ ١ · يُفصل ولو أُغلق البابُ ═══════════ */

    /** @return array<string, array{string}> */
    public static function closedDoors(): array
    {
        return ['انتهت الإضافة' => ['lapsed'], 'الباقةُ بلا التكاملات' => ['plan'], 'أقفلته المنصّة' => ['platform'], 'خرج من التجربة' => ['pilot']];
    }

    private function close(string $why): void
    {
        match ($why) {
            'lapsed' => [$this->onPlan(['integrations']), $this->strict(), $this->buys('instagram', '-1 day')],
            'plan' => $this->onPlan([]),
            'platform' => InstagramPlatform::setMode(InstagramPlatform::OFF),
            'pilot' => InstagramPlatform::setMode(InstagramPlatform::PILOT, (string) ($this->shop->id + 999)),
        };
    }

    #[DataProvider('closedDoors')]
    public function test_a_linked_account_is_seen_and_disconnected_after_the_door_closed_and_nothing_else_opens(string $why): void
    {
        $c = $this->linked();
        $a = $this->automation();
        $this->close($why);
        // ‏‏وMeta لا تردّ: الرمزُ يُمحى عندنا على كلّ حال
        $this->meta['subscribe'] = fn () => throw new ConnectionException('timeout');

        $as = fn () => $this->actingAs($this->owner->fresh());
        $as()->get(route('admin.integrations.instagram'))->assertOk()->assertInertia(fn ($p) => $p
            ->where('instagram.can_link', false)->where('instagram.automations', null)->where('instagram.link.state', 'connected'));
        $this->assertContains('instagram', array_column(Integrations::cards($this->shop->fresh()), 'key'));

        // ‏‏والربطُ والأتمتةُ مغلقان كما كانا
        foreach ([
            fn () => $as()->post(route('admin.integrations.instagram.connect')),
            fn () => $as()->get(route('admin.integrations.instagram.callback', ['state' => 'x', 'code' => 'y'])),
            fn () => $as()->get(route('admin.integrations.instagram.automations')),
            fn () => $as()->get(route('admin.integrations.instagram.automations.posts')),
            fn () => $as()->post(route('admin.integrations.instagram.automations.status', $a->id), ['status' => 'paused']),
        ] as $i => $hit) {
            $this->assertContains($hit()->status(), [403, 404], "بابٌ {$i}");
        }

        $away = $as()->from(route('admin.integrations.instagram'))->post(route('admin.integrations.instagram.disconnect'))->assertSessionHasNoErrors();

        $this->assertSame([InstagramConnection::REVOKED, null], [$c->fresh()->status, $c->fresh()->getRawOriginal('access_token')]);
        // ‏‏ولا يُعاد إلى صفحةٍ أُغلقت بفصله
        $as()->get($away->headers->get('Location'))->assertOk();
        if ($why !== 'plan') {
            $this->assertNotContains('instagram', array_column(Integrations::cards($this->shop->fresh()), 'key'));
        }
        $this->assertContains($as()->get(route('admin.integrations.instagram'))->status(), [403, 404]);
    }

    public function test_the_closed_door_still_asks_who_you_are(): void
    {
        $this->linked();
        $this->close('platform');
        $other = $this->shop('محل آخر');

        $this->actingAs($this->user($this->shop, 'cashier'))->post(route('admin.integrations.instagram.disconnect'))->assertForbidden();
        $this->actingAs($this->user($other, 'admin'))->get(route('admin.integrations.instagram'))->assertNotFound();
        $this->actingAs($this->user($other, 'admin'))->post(route('admin.integrations.instagram.disconnect'))->assertNotFound();
        $this->assertTrue(InstagramConnection::sole()->usable());
    }

    /* ═══════════ ٢ · إضافتُه تفتح بابَه وحده ═══════════ */

    public function test_the_bought_addon_opens_instagram_and_no_other_integration_on_a_plan_without_them(): void
    {
        $this->onPlan([]);
        $this->strict();
        $this->actingAs($this->owner->fresh())->get(route('admin.integrations.instagram'))->assertForbidden();

        $this->buys();
        $as = fn () => $this->actingAs($this->owner->fresh());
        $as()->get(route('admin.integrations.instagram'))->assertOk()->assertInertia(fn ($p) => $p->where('instagram.can_link', true));
        $as()->get(route('admin.integrations.instagram.automations'))->assertOk();
        $this->comeBack()->assertSessionHasNoErrors();

        $this->automation();
        $this->deliver([$this->comment('C-1')]);
        $this->assertSame(1, $this->sends(), 'ما فُتحت شاشتُه يردّ');

        $as()->get(route('admin.integrations.index'))->assertForbidden();
        $as()->get(route('admin.integrations.google'))->assertForbidden();
        $as()->post(route('admin.integrations.google.key'), ['google_api_key' => 'AIza-x'])->assertForbidden();
    }

    public function test_a_plan_without_the_integrations_page_reaches_instagram_from_the_addons_page(): void
    {
        $url = fn (User $as) => $this->actingAs($as->fresh())->get(route('admin.subscription.addons'))->assertOk()->inertiaProps('instagramUrl');

        $this->onPlan([]);
        $this->strict();
        $this->assertNull($url($this->owner), 'لم يشترِ');

        $this->buys();
        $this->assertSame(route('admin.integrations.instagram'), $url($this->owner));

        // ‏‏وانتهت إضافتُه وحسابُه مربوط: يصل إليه ليفصله، ثمّ لا بابَ بعد الفصل
        BusinessAddon::query()->update(['ends_at' => now()->subDay()->toDateString()]);
        Entitlements::flush();
        $this->assertNull($url($this->owner));
        $c = $this->linked();
        $this->assertSame(route('admin.integrations.instagram'), $url($this->owner));

        // ‏‏وموظّفٌ بلا قسم التكاملات لا يُدلّ على بابٍ يُردّ عنه
        $clerk = $this->user($this->shop, 'admin');
        $clerk->forceFill(['permissions' => ['settings']])->save();
        $this->assertFalse($clerk->fresh()->allows('integrations'));
        $this->assertNull($url($clerk));

        // ‏‏ومن له صفحةُ التكاملات لا يُكرَّر له الباب
        $this->onPlan(['integrations']);
        $this->assertNull($url($this->owner));
        $this->assertTrue($c->fresh()->usable());
    }

    public function test_another_addon_does_not_open_instagram(): void
    {
        $this->onPlan([]);
        $this->strict();
        $this->buys('whatsapp_api');

        $this->actingAs($this->owner->fresh())->get(route('admin.integrations.instagram'))->assertForbidden();
    }

    /* ═══════════ ٣ · يُنسى من كتب إلى الحساب ═══════════ */

    public function test_disconnecting_forgets_who_wrote_and_keeps_the_counts_and_whatsapps_runs(): void
    {
        $this->linked();
        $this->automation();
        $this->deliver([$this->comment('C-1')]);
        $wa = $this->logged(ChannelAutomations::WHATSAPP, 'wa:1', ['recipient' => '96890000000']);
        $other = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:OTHER', [], $this->shop('محل آخر'));

        $this->actingAs($this->owner)->post(route('admin.integrations.instagram.disconnect'))->assertSessionHasNoErrors();

        $this->assertSame(0, InstagramEvent::count());
        $run = ChannelAutomationRun::where('business_id', $this->shop->id)->where('channel', ChannelAutomations::INSTAGRAM)->sole();
        $this->assertSame([ChannelAutomationRun::SENT, null], [$run->status, $run->message_id]);
        $this->assertStringNotContainsString('IGSID-9', $run->recipient);
        $this->assertStringNotContainsString('C-1', $run->source_key);
        $this->assertStringStartsWith('ig:c:', $run->source_key, 'حدُّ الساعة يعدّ به');
        $this->assertSame('96890000000', $wa->fresh()->recipient);
        $this->assertSame('IGSID-9', $other->fresh()->recipient);
    }

    public function test_metas_deauthorize_forgets_them_too(): void
    {
        $this->linked();
        $this->logged(ChannelAutomations::INSTAGRAM, 'ig:m:1');
        $this->deliver([$this->comment('C-1')]);

        $this->assertTrue(InstagramWebhooks::deauthorize(self::X));

        $this->assertSame(0, InstagramEvent::count());
        $this->assertSame(0, ChannelAutomationRun::where('recipient', 'IGSID-9')->count());
    }

    /** ‏‏ربط حسابًا آخر على الصفّ نفسِه بلا فصل: ما للأوّل يذهب، فلا يُردّ على تعليقه برمز الثاني */
    public function test_linking_another_account_over_the_first_forgets_the_firsts(): void
    {
        $this->linked();
        $this->logged(ChannelAutomations::INSTAGRAM, 'ig:m:1');
        $this->deliver([$this->comment('C-X')]);
        InstagramEvent::query()->update(['processed_at' => null, 'received_at' => now()->subMinutes(10)]);
        $this->automation();

        $this->meta['accounts'] = ['data' => [['id' => self::Y, 'username' => 'second.shop']]];
        $this->meta['details'] = ['username' => 'second.shop'];
        $this->comeBack()->assertSessionHasNoErrors();

        $this->assertSame(self::Y, InstagramConnection::sole()->ig_user_id);
        $this->assertSame([0, 0], [InstagramEvent::count(), ChannelAutomationRun::where('recipient', 'IGSID-9')->count()]);
        Artisan::call('instagram:answer-pending');
        $this->assertSame(0, $this->sends());
    }

    public function test_relinking_the_same_account_keeps_its_events(): void
    {
        $this->linked(null, self::X, ['status' => InstagramConnection::NEEDS_RELINK]);
        InstagramEvent::create(['business_id' => $this->shop->id, 'instagram_connection_id' => InstagramConnection::sole()->id, 'event_key' => 'k', 'field' => 'comments', 'payload' => ['account' => self::X], 'received_at' => now()]);
        $this->logged(ChannelAutomations::INSTAGRAM, 'ig:m:1');

        $this->comeBack()->assertSessionHasNoErrors();

        $this->assertSame([1, 1], [InstagramEvent::count(), ChannelAutomationRun::where('recipient', 'IGSID-9')->count()]);
    }

    /** ‏‏ما بقي من قبل هذا الإصلاح: أحداثُ X عند متجرين، وصفُّ X صار Y أو ذهب — والطلبُ يجدها باسم الحساب */
    public function test_a_deletion_request_finds_the_account_wherever_its_events_were_left(): void
    {
        $b = $this->shop('متجر ب');
        $mine = $this->linked($this->shop, self::Y, ['connected_at' => now()->subHour()]);
        $event = fn (Business $s, ?int $c, string $account, string $key) => InstagramEvent::create([
            'business_id' => $s->id, 'instagram_connection_id' => $c, 'event_key' => $key, 'field' => 'comments',
            'payload' => ['account' => $account, 'value' => []], 'received_at' => now()->subDays(2),
        ]);
        $event($this->shop, $mine->id, self::X, 'x1');
        $keep = $event($this->shop, $mine->id, self::Y, 'y1');
        $event($b, null, self::X, 'x2');
        $old = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:OLD', ['created_at' => now()->subDays(2)]);
        $now = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:NOW');
        $theirs = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:B', [], $b);

        $row = InstagramWebhooks::delete(self::X);

        $this->assertSame([$keep->id], InstagramEvent::pluck('id')->all());
        $this->assertSame(InstagramDataDeletion::COMPLETED, $row->status);
        $this->assertNotNull($row->business_id);
        $this->assertTrue($mine->fresh()->usable(), 'حسابُ Y لا يُمسّ');
        $this->assertNotSame('IGSID-9', $old->fresh()->recipient);
        $this->assertNotSame('IGSID-9', $theirs->fresh()->recipient);
        $this->assertSame('IGSID-9', $now->fresh()->recipient, 'سجلُّ Y بعد ربطه يبقى');
    }

    public function test_an_account_that_moved_shops_leaves_no_recipient_behind(): void
    {
        $a = $this->shop('متجر أ');
        $this->linked($a, self::X, ['status' => InstagramConnection::REVOKED, 'access_token' => null]);
        $run = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:A', [], $a);

        $this->comeBack()->assertSessionHasNoErrors();

        $this->assertNotSame('IGSID-9', $run->fresh()->recipient);
    }

    /* ═══════════ ٤ · والقديمُ يُنسى مع الجدولة ═══════════ */

    public function test_the_daily_command_forgets_old_instagram_recipients_and_touches_no_whatsapp_run(): void
    {
        $old = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:OLD', ['created_at' => now()->subDays(31)]);
        $new = $this->logged(ChannelAutomations::INSTAGRAM, 'ig:c:NEW', ['created_at' => now()->subDays(20)]);
        $wa = $this->logged(ChannelAutomations::WHATSAPP, 'wa:OLD', ['recipient' => '96890000000', 'created_at' => now()->subDays(400)]);

        Artisan::call('instagram:refresh-tokens');
        $first = $old->fresh()->getAttributes();
        Artisan::call('instagram:refresh-tokens');

        $this->assertNotSame('IGSID-9', $first['recipient']);
        $this->assertSame($first, $old->fresh()->getAttributes(), 'مرّتين كمرّة');
        $this->assertSame(['IGSID-9', 'ig:c:NEW'], [$new->fresh()->recipient, $new->fresh()->source_key]);
        $this->assertSame(['96890000000', 'wa:OLD', 'MID-1'], [$wa->fresh()->recipient, $wa->fresh()->source_key, $wa->fresh()->message_id]);
        $this->assertSame(3, ChannelAutomationRun::count());
    }

    /* ═══════════ ٥ · مفتاحُ إنستقرام غيرُ مفتاح واتساب ═══════════ */

    public function test_until_it_is_set_instagram_follows_the_shared_switch(): void
    {
        $this->assertFalse(InstagramAutomationsSwitch::separate());
        $this->assertTrue(InstagramAutomationsSwitch::allows($this->shop->id));

        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::PILOT, '4242');
        $this->assertFalse(InstagramAutomationsSwitch::allows($this->shop->id));
        $this->assertTrue(InstagramAutomationsSwitch::allows(4242));
        $this->assertSame(0, Setting::where('key', InstagramAutomationsSwitch::KEY)->count(), 'القراءةُ لا تكتب');
    }

    public function test_setting_instagram_never_moves_whatsapp_and_the_webhook_obeys_it(): void
    {
        $admin = $this->user(null, 'super_admin');
        $this->linked();
        $this->automation();

        $this->actingAs($admin)->post(route('super-admin.instagram.automations'), ['mode' => 'off', 'pilot' => ''])->assertSessionHasNoErrors();

        $this->assertSame('all', ChannelAutomationsSwitch::mode());
        $this->assertTrue(ChannelAutomations::available($this->shop));
        $this->actingAs($this->owner)->get(route('admin.integrations.instagram.automations'))->assertNotFound();
        $this->deliver([$this->comment('C-1')]);
        $this->assertSame(0, $this->sends());

        // ‏‏وما ينتظر في الجولة كذلك
        InstagramEvent::query()->update(['processed_at' => null, 'received_at' => now()->subMinutes(10)]);
        Artisan::call('instagram:answer-pending');
        $this->assertSame(0, $this->sends());

        $this->actingAs($admin)->post(route('super-admin.instagram.automations'), ['mode' => 'pilot', 'pilot' => (string) $this->shop->id])->assertSessionHasNoErrors();
        $this->deliver([$this->comment('C-2', 'IGSID-2')]);
        $this->assertSame(1, $this->sends());
        $this->assertSame(['all', []], [ChannelAutomationsSwitch::mode(), ChannelAutomationsSwitch::pilot()]);
    }

    public function test_changing_whatsapp_from_its_screen_leaves_instagram_as_it_was(): void
    {
        $admin = $this->user(null, 'super_admin');
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::PILOT, (string) $this->shop->id);

        // ‏‏قيمةٌ مرفوضةٌ أو كما هي لا تفصل شيئًا
        $this->actingAs($admin)->post(route('super-admin.automations.switch'), ['mode' => 'pilot', 'pilot' => ''])->assertSessionHasErrors('pilot');
        $this->actingAs($admin)->post(route('super-admin.automations.switch'), ['mode' => 'pilot', 'pilot' => (string) $this->shop->id]);
        $this->assertFalse(InstagramAutomationsSwitch::separate());

        $this->actingAs($admin)->post(route('super-admin.automations.switch'), ['mode' => 'off', 'pilot' => ''])->assertSessionHasNoErrors();

        $this->assertFalse(ChannelAutomations::available($this->shop));
        $this->assertSame(['pilot', [$this->shop->id]], [InstagramAutomationsSwitch::mode(), InstagramAutomationsSwitch::pilot()]);

        $this->actingAs($admin)->post(route('super-admin.automations.switch'), ['mode' => 'all', 'pilot' => ''])->assertSessionHasNoErrors();
        $this->assertSame('pilot', InstagramAutomationsSwitch::mode());
    }

    public function test_saving_the_same_value_pins_instagram_and_only_the_platform_may(): void
    {
        $this->actingAs($this->owner)->post(route('super-admin.instagram.automations'), ['mode' => 'off'])->assertForbidden();
        $admin = $this->user(null, 'super_admin');
        $this->actingAs($admin)->post(route('super-admin.instagram.automations'), ['mode' => 'pilot', 'pilot' => ''])->assertSessionHasErrors('instagram_automations');
        $this->assertFalse(InstagramAutomationsSwitch::separate());

        $this->actingAs($admin)->post(route('super-admin.instagram.automations'), ['mode' => 'all'])->assertSessionHasNoErrors();
        $this->assertTrue(InstagramAutomationsSwitch::separate());
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::OFF);
        $this->assertSame('all', InstagramAutomationsSwitch::mode());

        $this->actingAs($admin)->get(route('super-admin.settings.index'))->assertInertia(fn ($p) => $p
            ->where('instagramAutomations.mode', 'all')->where('instagramAutomations.follows', false)->where('channelAutomations.mode', 'off'));
    }

    /* ═══════════ ٦ · وما بقي ═══════════ */

    public function test_one_broken_change_does_not_drop_the_rest_of_the_batch(): void
    {
        $this->linked();

        $this->deliver([['field' => 'comments', 'value' => ['id' => ['ليس', 'معرّفًا'], 'from' => ['id' => 'IGSID-1']]], 'نصّ', $this->comment('C-2')]);

        $this->assertContains('c:comments:C-2', InstagramEvent::pluck('event_key')->all());
    }

    public function test_a_link_that_could_not_subscribe_is_not_called_a_success_and_the_reason_is_readable(): void
    {
        $this->meta['subscribe'] = fn () => throw new ConnectionException('timeout');

        $this->comeBack()->assertSessionHasNoErrors()->assertSessionHas('toast', fn ($t) => $t['type'] === 'warning' && str_contains($t['msg'], 'الإشعارات'));

        $c = InstagramConnection::sole();
        $this->assertStringNotContainsString('network_error', (string) $c->last_error);
        $this->assertNotEmpty($c->last_error);
    }

    public function test_a_dropped_network_is_said_in_words(): void
    {
        $this->meta['token'] = fn () => throw new ConnectionException('timeout');

        $this->comeBack()->assertSessionHasErrors(['instagram' => __('رفض إنستقرام الربط: :why', ['why' => __('تعذّر الوصول إلى إنستقرام — حاول بعد قليل')])]);
    }

    public function test_a_refusal_that_arrives_after_the_disconnect_does_not_take_the_account_back(): void
    {
        $stale = $this->linked();
        $this->actingAs($this->owner)->post(route('admin.integrations.instagram.disconnect'));

        InstagramLink::needsRelink($stale, '190 · رمز ميت');

        $this->assertSame(InstagramConnection::REVOKED, InstagramConnection::sole()->status);
    }

    /** ‏‏الرفضُ للرمز الذي أُرسل به: وصل بعد ربطٍ جديد أو بعد تبديل الحساب فلا يُوقف السليم */
    public function test_a_late_refusal_of_an_old_token_does_not_stop_a_new_link(): void
    {
        $stale = $this->linked();
        $this->comeBack()->assertSessionHasNoErrors();
        InstagramLink::needsRelink($stale, '190 · رمز قديم');
        $this->assertSame([InstagramConnection::ACTIVE, 'NEW-TOKEN'], [InstagramConnection::sole()->status, InstagramConnection::sole()->access_token]);

        $stale = InstagramConnection::sole();
        $this->meta['accounts'] = ['data' => [['id' => self::Y, 'username' => 'second.shop']]];
        $this->meta['details'] = ['username' => 'second.shop'];
        $this->comeBack()->assertSessionHasNoErrors();
        InstagramLink::needsRelink($stale, '190 · رمز الحساب الأوّل');
        $this->assertSame([self::Y, InstagramConnection::ACTIVE], [InstagramConnection::sole()->ig_user_id, InstagramConnection::sole()->status]);

        // ‏‏ورمزُه هو يُوقفه كما كان
        InstagramLink::needsRelink(InstagramConnection::sole(), '190 · رمز ميت');
        $this->assertSame(InstagramConnection::NEEDS_RELINK, InstagramConnection::sole()->status);
    }

    public function test_a_message_that_leaves_while_the_account_is_unlinked_does_not_bring_its_id_back(): void
    {
        $c = $this->linked();
        $this->automation();
        $this->meta['send'] = function () use ($c) {
            InstagramLink::release($c->fresh(), 'فُصل من أبعاد');

            return Http::response(['message_id' => 'MID-LATE']);
        };

        $this->deliver([$this->comment('C-1')]);

        $run = ChannelAutomationRun::sole();
        $this->assertSame([ChannelAutomationRun::SENT, null], [$run->status, $run->message_id]);
        $this->assertStringNotContainsString('IGSID-9', $run->recipient);
    }

    /** ‏‏اصطدامٌ بفهرسٍ فريد أثناء الحفظ (ربطان في اللحظة نفسها) يُعاد تحت القفل — لا خطأَ خادم */
    public function test_a_link_that_collides_while_saving_is_tried_again(): void
    {
        $other = $this->shop('محل آخر');
        $once = true;
        InstagramConnection::creating(function (InstagramConnection $c) use (&$once, $other) {
            if ($once && (int) $c->business_id === (int) $this->shop->id) {
                $once = false;
                $this->linked($other);
            }
        });

        try {
            $this->comeBack()->assertRedirect(route('admin.integrations.instagram'))->assertSessionHasNoErrors();
        } finally {
            InstagramConnection::flushEventListeners();
        }
        $this->assertFalse($once);
        $this->assertSame((int) $this->shop->id, (int) InstagramConnection::sole()->business_id);
    }
}
