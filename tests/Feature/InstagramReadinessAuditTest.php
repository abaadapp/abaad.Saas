<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\ChannelAutomation;
use App\Models\ChannelAutomationRun;
use App\Models\InstagramConnection;
use App\Models\InstagramEvent;
use App\Models\Plan;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\NewCompanyAgreement;
use App\Support\ChannelAutomations;
use App\Support\ChannelAutomationsSwitch;
use App\Support\InstagramAutomations;
use App\Support\InstagramLink;
use App\Support\InstagramPlatform;
use App\Support\InstagramWebhooks;
use App\Support\KeywordMatch;
use App\Support\PlanFeatures;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * تدقيقُ جاهزيّة إنستقرام — ما لم تُثبته اختباراتُ الربط والأتمتة القائمة وحدَه.
 *
 * كلُّ اختبارٍ يؤكّد ما يقوله توثيقُ الكود أنّه يفعله؛ فما سقط منها فهو ملاحظةُ تدقيقٍ مكتوبٌ فوقها.
 * وMeta كلُّها مُحاكاة.
 */
class InstagramReadinessAuditTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'audit-secret-not-a-real-one';

    private const X = '17841400000000001';

    private const Y = '17841400000000002';

    private const TOKEN = 'AUDIT-BISU-TOKEN';

    private Business $shop;

    private User $owner;

    /** @var array<string, mixed> جوابُ Meta لكلّ باب — يُبدَّل في الاختبار */
    private array $meta = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');

        config([
            'services.instagram.unified_graph_url' => 'https://graph.meta.test',
            'services.instagram.api_version' => 'v27.0',
            'whatsapp.app_id' => '1234567890',
            'whatsapp.app_secret' => self::SECRET,
        ]);

        $this->meta = [
            'token' => ['access_token' => self::TOKEN],
            'debug' => ['data' => ['is_valid' => true, 'app_id' => '1234567890', 'expires_at' => 0, 'scopes' => InstagramLink::SCOPES]],
            'accounts' => ['data' => [['id' => self::X, 'username' => 'rose.shop']]],
            'details' => ['username' => 'rose.shop', 'name' => 'محل الورد'],
            'subscribe' => ['success' => true],
            'media' => ['data' => []],
            'send' => ['message_id' => 'MID-OUT'],
            'reply' => ['id' => 'REPLY-1'],
        ];

        Http::fake(function (HttpRequest $r) {
            $url = $r->url();
            $door = match (true) {
                str_contains($url, '/oauth/access_token') => 'token',
                str_contains($url, '/debug_token') => 'debug',
                str_contains($url, '/me/assigned_instagram_accounts') => 'accounts',
                str_contains($url, '/subscribed_apps') => 'subscribe',
                str_ends_with($url, '/messages') => 'send',
                str_ends_with($url, '/replies') => 'reply',
                str_contains($url, '/media') => 'media',
                default => 'details',
            };
            $answer = $this->meta[$door];

            return is_callable($answer) ? $answer($r) : Http::response($answer);
        });

        $this->shop = $this->shop('محل الورد');
        $this->owner = $this->user($this->shop, 'admin');
    }

    /* ═══════════ أدوات ═══════════ */

    private function shop(string $name, array $over = []): Business
    {
        $b = Business::create($over + ['name' => $name, 'type' => 'محل ورود', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);

        return $b;
    }

    private function user(Business $b, string $role, array $over = []): User
    {
        static $n = 0;

        return User::create($over + [
            'business_id' => $b->id, 'name' => 'مستخدم '.$role, 'email' => $role.'-'.(++$n).'@audit.test',
            'password' => bcrypt('password12345'), 'role' => $role, 'status' => 'نشط',
        ]);
    }

    private function open(): void
    {
        $this->assertTrue(InstagramPlatform::setConfigId('555000111')['ok']);
        $this->assertTrue(InstagramPlatform::setMode(InstagramPlatform::ALL)['ok']);
        $this->assertTrue(ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL)['ok']);
    }

    private function start(User $as): string
    {
        $res = $this->actingAs($as)->post(route('admin.integrations.instagram.connect'));
        parse_str((string) parse_url((string) $res->headers->get('Location'), PHP_URL_QUERY), $q);

        return (string) ($q['state'] ?? '');
    }

    private function comeBack(User $as, ?string $state = null): TestResponse
    {
        $state ??= $this->start($as);

        return $this->actingAs($as)->get(route('admin.integrations.instagram.callback', ['state' => $state, 'code' => 'AUTH-CODE']));
    }

    private function linked(Business $b, string $id = self::X, array $over = []): InstagramConnection
    {
        return InstagramConnection::create($over + [
            'business_id' => $b->id, 'ig_user_id' => $id, 'ig_scoped_id' => $id, 'username' => 'u'.$b->id,
            'access_token' => 'LIVE-TOKEN-'.$b->id, 'permissions' => InstagramLink::SCOPES,
            'subscribed_fields' => InstagramLink::FIELDS, 'status' => InstagramConnection::ACTIVE, 'connected_at' => now()->subDay(),
        ]);
    }

    private function automation(Business $b, array $over = []): ChannelAutomation
    {
        return ChannelAutomation::create($over + [
            'business_id' => $b->id, 'channel' => ChannelAutomations::INSTAGRAM, 'name' => 'السعر-'.$b->id,
            'trigger' => InstagramAutomations::COMMENT, 'match' => KeywordMatch::CONTAINS, 'keywords' => ['بكم'],
            'reply_ar' => 'السعر 12', 'status' => ChannelAutomation::PUBLISHED, 'cooldown_minutes' => 1,
        ]);
    }

    private function deliver(array $entries, ?string $secret = self::SECRET): TestResponse
    {
        $body = json_encode(['object' => 'instagram', 'entry' => $entries]);

        return $this->call('POST', '/webhooks/instagram', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => 'sha256='.hash_hmac('sha256', $body, (string) $secret),
        ], $body);
    }

    private function change(string $id, string $text = 'بكم؟', string $from = 'IGSID-9'): array
    {
        return ['field' => 'comments', 'value' => ['id' => $id, 'text' => $text, 'from' => ['id' => $from, 'username' => 'c'.$from], 'media' => ['id' => '1']]];
    }

    private function comment(string $id, string $account = self::X, string $from = 'IGSID-9'): TestResponse
    {
        return $this->deliver([['id' => $account, 'time' => time(), 'changes' => [$this->change($id, 'بكم؟', $from)]]])->assertOk();
    }

    private function signedRequest(string $userId): string
    {
        $enc = rtrim(strtr(base64_encode(json_encode(['user_id' => $userId, 'algorithm' => 'HMAC-SHA256'])), '+/', '-_'), '=');

        return rtrim(strtr(base64_encode(hash_hmac('sha256', $enc, self::SECRET, true)), '+/', '-_'), '=').'.'.$enc;
    }

    private function sends(): int
    {
        return collect(Http::recorded())->filter(fn ($p) => str_ends_with($p[0]->url(), '/messages'))->count();
    }

    private function calls(string $needle): int
    {
        return collect(Http::recorded())->filter(fn ($p) => str_contains($p[0]->url(), $needle))->count();
    }

    private function strict(Business $b): void
    {
        NewCompanyAgreement::seal($b, NewCompanyAgreement::PLATFORM_FORM);
        $this->assertTrue(Agreement::strictIntegrations($b->fresh()));
    }

    private function entitle(Business $b, string $code): BusinessAddon
    {
        IntegrationAddons::seed();
        $row = BusinessAddon::create([
            'business_id' => $b->id, 'subscription_addon_id' => SubscriptionAddon::where('code', $code)->value('id'),
            'quantity' => 1, 'source' => BusinessAddon::GRANT, 'unit_price' => 0, 'starts_at' => now()->subDay()->toDateString(),
            'ends_at' => now()->addMonth()->toDateString(), 'renews' => false,
        ]);
        Entitlements::flush();

        return $row;
    }

    private function plan(array $capabilities): Plan
    {
        return Plan::create(['name' => 'باقة '.count($capabilities), 'monthly_price' => 1, 'yearly_price' => 10, 'capabilities' => $capabilities]);
    }

    /* ═══════════ أ) الربطُ والفصل ═══════════ */

    public function test_a01_a02_link_disconnect_and_relink_the_same_account(): void
    {
        $this->open();

        $this->comeBack($this->owner)->assertSessionHasNoErrors();
        $this->actingAs($this->owner)->post(route('admin.integrations.instagram.disconnect'));
        $c = InstagramConnection::sole();
        $this->assertSame([InstagramConnection::REVOKED, null], [$c->status, $c->access_token]);
        Http::assertSent(fn (HttpRequest $r) => $r->method() === 'DELETE' && str_ends_with($r->url(), '/'.self::X.'/subscribed_apps'));

        $this->comeBack($this->owner)->assertSessionHasNoErrors();
        $this->assertSame(1, InstagramConnection::count());
        $this->assertTrue(InstagramConnection::sole()->usable());
        $this->assertNull(InstagramConnection::sole()->revoked_at);
    }

    /**
     * عيبٌ (أ-٣): `InstagramLink::revoke` يُبقي الصفَّ و`ig_user_id`، و`connect` يرفض أيَّ صفٍّ لمتجرٍ آخر
     * بهذا المعرّف — ولو كان ملغيًّا. فلا يُربط الحسابُ بمتجرٍ آخر أبدًا بعد فصله.
     */
    public function test_a03_another_shop_links_the_account_after_the_first_disconnected_it(): void
    {
        $this->open();
        $b = $this->shop('متجر ب');
        $ownerB = $this->user($b, 'admin');

        $this->comeBack($this->owner)->assertSessionHasNoErrors();
        $this->actingAs($this->owner)->post(route('admin.integrations.instagram.disconnect'));

        $this->comeBack($ownerB)->assertSessionHasNoErrors();
        $this->assertSame((int) $b->id, (int) InstagramConnection::where('ig_user_id', self::X)->value('business_id'));
    }

    public function test_a04_two_shops_can_never_both_hold_one_account(): void
    {
        $this->open();
        $b = $this->shop('متجر ب');
        $ownerB = $this->user($b, 'admin');
        $a = $this->linked($this->shop, self::X, ['status' => InstagramConnection::NEEDS_RELINK]);

        $this->comeBack($ownerB)->assertSessionHasErrors('instagram');
        $this->assertSame([(int) $this->shop->id], InstagramConnection::pluck('business_id')->map(fn ($i) => (int) $i)->all());
        $this->assertSame(0, $this->calls('/subscribed_apps'));
        $this->assertSame(InstagramConnection::NEEDS_RELINK, $a->fresh()->status);

        $this->expectException(UniqueConstraintViolationException::class);
        $this->linked($b, self::X);
    }

    public function test_a05_an_expired_state_or_another_users_state_reads_no_code(): void
    {
        $this->open();
        $second = $this->user($this->shop, 'admin');

        $state = $this->start($this->owner);
        $this->travel(11)->minutes();
        $this->comeBack($this->owner, $state)->assertSessionHasErrors('instagram');

        $state = $this->start($this->owner);
        $this->comeBack($second, $state)->assertSessionHasErrors('instagram');

        $this->assertCount(0, Http::recorded());
        $this->assertSame(0, InstagramConnection::count());
    }

    /** @return array<string, array{string, string}> */
    public static function failures(): array
    {
        $cases = [];
        foreach (['token', 'debug', 'accounts'] as $door) {
            foreach (['network', 'http500', 'metaError'] as $how) {
                $cases["$door $how"] = [$door, $how];
            }
        }

        return $cases;
    }

    #[DataProvider('failures')]
    public function test_a06_a_failure_before_saving_saves_nothing_and_leaks_nothing(string $door, string $how): void
    {
        $this->open();
        $logged = '';
        Event::listen(MessageLogged::class, function (MessageLogged $e) use (&$logged) {
            $logged .= $e->message.json_encode($e->context);
        });
        $this->meta[$door] = match ($how) {
            'network' => fn () => throw new ConnectionException('cURL error for https://graph.meta.test/?client_secret='.self::SECRET.'&access_token='.self::TOKEN),
            'http500' => fn () => Http::response('<html>SQLSTATE boom</html>', 500),
            default => fn () => Http::response(['error' => ['message' => 'Invalid verification code', 'code' => 100]], 400),
        };

        $this->comeBack($this->owner)->assertSessionHasErrors('instagram');

        $seen = json_encode(session()->all(), JSON_UNESCAPED_UNICODE).$logged.ActivityLog::all()->toJson(JSON_UNESCAPED_UNICODE);
        foreach ([self::TOKEN, self::SECRET, 'SQLSTATE', 'cURL'] as $needle) {
            $this->assertStringNotContainsString($needle, $seen);
        }
        $this->assertSame(0, InstagramConnection::count());
        $this->assertSame(0, $this->calls('/subscribed_apps'));
    }

    /** بتصميم الكود: فشلُ الاسم والصورة لا يُسقط الربط، وفشلُ الاشتراك يُحفظ معه سببُه */
    public function test_a06_documents_that_details_or_subscription_failures_still_link(): void
    {
        $this->open();
        $this->meta['details'] = fn () => throw new ConnectionException('cut');
        $this->meta['subscribe'] = fn () => Http::response(['error' => ['message' => 'no', 'code' => 200]], 400);

        $this->comeBack($this->owner)->assertSessionHasNoErrors();

        $c = InstagramConnection::sole();
        $this->assertSame(['rose.shop', []], [$c->username, $c->subscribed_fields]);
        $this->assertStringContainsString('لم يُشترك في الإشعارات', (string) $c->last_error);
        $this->assertFalse(InstagramLink::view($c)['subscribed']);
    }

    /* ═══════════ ب) الأدوارُ والعزل ═══════════ */

    public function test_b07_staff_with_the_permission_read_but_never_change(): void
    {
        $this->open();
        $link = $this->linked($this->shop);
        $a = $this->automation($this->shop, ['status' => ChannelAutomation::DRAFT]);
        $staff = $this->user($this->shop, 'manager', ['permissions' => ['integrations']]);

        $this->actingAs($staff)->get(route('admin.integrations.instagram'))->assertOk()
            ->assertInertia(fn ($p) => $p->where('instagram.may_manage', false));
        $this->actingAs($staff)->get(route('admin.integrations.instagram.automations'))->assertOk();
        $this->post(route('admin.integrations.instagram.connect'))->assertSessionHasErrors('instagram');
        $this->get(route('admin.integrations.instagram.callback', ['state' => 'x', 'code' => 'c']))->assertSessionHasErrors('instagram');
        $this->post(route('admin.integrations.instagram.disconnect'))->assertSessionHasErrors('instagram');
        $this->post(route('admin.integrations.instagram.automations.store'), ['name' => 'x'])->assertSessionHasErrors('name');
        $this->put(route('admin.integrations.instagram.automations.update', $a->id), ['name' => 'x'])->assertSessionHasErrors('name');
        $this->post(route('admin.integrations.instagram.automations.status', $a->id), ['status' => 'published'])->assertSessionHasErrors('status');
        $this->delete(route('admin.integrations.instagram.automations.destroy', $a->id))->assertSessionHasErrors('status');
        $this->get(route('admin.integrations.instagram.automations.posts'))->assertJson(['ok' => false]);

        $this->assertTrue($link->fresh()->usable());
        $this->assertSame([1, ChannelAutomation::DRAFT, 'السعر-'.$this->shop->id], [ChannelAutomation::count(), $a->fresh()->status, $a->fresh()->name]);
        $this->assertCount(0, Http::recorded());

        $without = $this->user($this->shop, 'manager', ['permissions' => ['dashboard']]);
        $this->actingAs($without)->get(route('admin.integrations.instagram'))->assertForbidden();
        $this->actingAs($without)->get(route('admin.integrations.instagram.automations'))->assertForbidden();
        $this->actingAs($this->user($this->shop, 'cashier'))->get(route('admin.integrations.instagram'))->assertForbidden();
    }

    public function test_b08_another_shops_owner_sees_and_touches_nothing(): void
    {
        $this->open();
        $this->linked($this->shop, self::X, ['username' => 'secret.of.a']);
        $a = $this->automation($this->shop, ['name' => 'أتمتة-أ-الخاصة']);
        $b = $this->shop('متجر ب');
        $ownerB = $this->user($b, 'admin');

        $this->actingAs($ownerB)->put(route('admin.integrations.instagram.automations.update', $a->id), ['name' => 'x'])->assertNotFound();
        $this->post(route('admin.integrations.instagram.automations.status', $a->id), ['status' => 'paused'])->assertNotFound();
        $this->delete(route('admin.integrations.instagram.automations.destroy', $a->id))->assertNotFound();

        foreach (['admin.integrations.instagram', 'admin.integrations.instagram.automations'] as $route) {
            $props = json_encode($this->get(route($route))->assertOk()->viewData('page'), JSON_UNESCAPED_UNICODE);
            $this->assertStringNotContainsString('secret.of.a', $props);
            $this->assertStringNotContainsString('أتمتة-أ-الخاصة', $props);
        }

        $this->get(route('admin.integrations.instagram.automations.posts'))->assertJson(['ok' => false, 'posts' => []]);
        $this->post(route('admin.integrations.instagram.disconnect'));
        $this->assertCount(0, Http::recorded());
        $this->assertSame([ChannelAutomation::PUBLISHED, 'أتمتة-أ-الخاصة'], [$a->fresh()->status, $a->fresh()->name]);
        $this->assertTrue(InstagramConnection::sole()->usable());
    }

    public function test_b09_an_event_for_shop_a_leaves_nothing_in_shop_b(): void
    {
        $this->open();
        $this->linked($this->shop);
        $b = $this->shop('متجر ب');
        $this->linked($b, self::Y);
        $this->automation($this->shop);
        $this->automation($b);

        $this->comment('C-1');

        $this->assertSame(0, InstagramEvent::where('business_id', $b->id)->count());
        $this->assertSame(0, ChannelAutomationRun::where('business_id', $b->id)->count());
        $this->assertSame([(int) $this->shop->id], ChannelAutomationRun::pluck('business_id')->map(fn ($i) => (int) $i)->all());
        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/'.self::X.'/messages'));
        Http::assertNotSent(fn (HttpRequest $r) => str_contains($r->url(), self::Y));
    }

    public function test_b10_the_token_reaches_no_screen_reply_activity_or_log(): void
    {
        $this->open();
        $logged = '';
        Event::listen(MessageLogged::class, function (MessageLogged $e) use (&$logged) {
            $logged .= $e->message.json_encode($e->context);
        });

        $this->comeBack($this->owner)->assertSessionHasNoErrors();
        $raw = (string) DB::table('instagram_connections')->value('access_token');
        $this->automation($this->shop);
        $this->meta['send'] = fn () => Http::response(['error' => ['message' => 'Cannot message', 'code' => 10]], 400);
        $this->comment('C-1');

        $seen = '';
        foreach (['admin.integrations.instagram', 'admin.integrations.instagram.automations', 'admin.integrations.index'] as $route) {
            $seen .= json_encode($this->actingAs($this->owner)->get(route($route))->assertOk()->viewData('page'));
        }
        $seen .= $this->get(route('admin.integrations.instagram.automations.posts'))->getContent();
        $this->post(route('admin.integrations.instagram.disconnect'));
        $seen .= ActivityLog::all()->toJson().$logged.json_encode(session()->all()).InstagramConnection::all()->toJson();

        $this->assertStringContainsString('instagram.automation_failed', $logged);
        $this->assertStringNotContainsString(self::TOKEN, $seen);
        $this->assertStringNotContainsString(self::SECRET, $seen);
        $this->assertStringNotContainsString($raw, $seen);
        $this->assertNotSame(self::TOKEN, $raw);
    }

    /* ═══════════ ج) الإضافةُ المدفوعة ═══════════ */

    public function test_c11_a_strict_shop_needs_the_addon_and_loses_it_when_it_lapses(): void
    {
        $this->open();
        $this->shop->update(['plan_id' => $this->plan(['integrations'])->id]);
        $this->strict($this->shop);
        $link = $this->linked($this->shop);
        $this->automation($this->shop);

        $this->actingAs($this->owner)->get(route('admin.integrations.instagram'))->assertNotFound();
        $this->post(route('admin.integrations.instagram.connect'))->assertNotFound();
        $this->get(route('admin.integrations.instagram.callback', ['state' => 's', 'code' => 'c']))->assertNotFound();
        $this->get(route('admin.integrations.instagram.automations'))->assertNotFound();
        $this->comment('C-1');
        $this->assertSame([0, 0], [InstagramEvent::count(), $this->sends()]);

        $addon = $this->entitle($this->shop, 'instagram');
        $this->actingAs($this->owner->fresh())->get(route('admin.integrations.instagram'))->assertOk();
        $this->comment('C-2');
        $this->assertSame([1, 1], [InstagramEvent::count(), $this->sends()]);

        // حدثٌ في الطابور ثمّ انقضت الإضافة قبل أن يُردّ عليه
        Queue::fake();
        $this->comment('C-3', self::X, 'IGSID-3');
        $addon->update(['ends_at' => now()->subDay()->toDateString()]);
        Entitlements::flush();
        $this->assertSame(InstagramAutomations::OFF, InstagramAutomations::answer(InstagramEvent::where('event_key', 'c:comments:C-3')->sole()));
        $this->comment('C-4', self::X, 'IGSID-4');
        $this->assertSame([2, 1], [InstagramEvent::count(), $this->sends()]);

        // ملاحظة: بعد الانقضاء يُغلق الفصلُ أيضًا (404) ويبقى الرمزُ محفوظًا — موثّقٌ في التقرير
        $this->actingAs($this->owner->fresh())->post(route('admin.integrations.instagram.disconnect'))->assertNotFound();
        $this->assertTrue($link->fresh()->usable());
    }

    /**
     * ملاحظة (ج-١١ب): قرارُ المالك «إنستقرام إضافةٌ مدفوعةٌ مستقلّة في كلّ الباقات» (`NewCompanyAgreement`)،
     * لكنّ مساراته والردَّ الآليّ تشترط أيضًا ميزةَ الباقة `integrations` (`CheckPlanFeature`، `InstagramAutomations::open`).
     * فمن اشترى الإضافةَ على باقةٍ بلا `integrations` لا يبلغ الشاشة. لا يُصلح هنا: يمسّ الاشتراكات.
     */
    public function test_c11b_the_bought_addon_works_on_a_plan_without_the_integrations_feature(): void
    {
        $this->open();
        $this->shop->update(['plan_id' => $this->plan([])->id]);
        $this->strict($this->shop);
        $this->entitle($this->shop, 'instagram');
        $this->assertTrue(InstagramLink::available($this->shop->fresh()));
        $this->assertFalse(PlanFeatures::allows($this->shop->fresh(), 'integrations'));

        $this->actingAs($this->owner)->get(route('admin.integrations.instagram'))->assertOk();
    }

    public function test_c12_documents_that_a_shop_without_a_strict_agreement_gets_instagram_without_any_addon(): void
    {
        $this->open();
        $this->assertFalse(Agreement::strictIntegrations($this->shop));
        $this->assertFalse(Entitlements::active($this->shop, Catalog::INSTAGRAM));

        $this->assertTrue(InstagramLink::available($this->shop));
        $this->actingAs($this->owner)->get(route('admin.integrations.instagram'))->assertOk();
        $this->comeBack($this->owner)->assertSessionHasNoErrors();
    }

    public function test_c13_off_shuts_everything_and_every_existing_plan_gets_a_quote_row(): void
    {
        $this->open();
        $this->linked($this->shop);
        InstagramPlatform::setMode(InstagramPlatform::OFF);
        $this->actingAs($this->owner)->get(route('admin.integrations.instagram'))->assertNotFound();
        $this->get(route('admin.integrations.instagram.automations'))->assertNotFound();
        $this->comment('C-1');
        $this->assertSame(0, InstagramEvent::count());

        InstagramPlatform::setMode(InstagramPlatform::PILOT, (string) ($this->shop->id + 999));
        $this->comment('C-2');
        $this->assertSame(0, InstagramEvent::count());

        $plans = [$this->plan([])->id, $this->plan(['integrations'])->id];
        IntegrationAddons::seed();
        $addon = SubscriptionAddon::where('code', 'instagram')->sole();
        $this->assertSame(['quote', Catalog::INSTAGRAM, null, null], [$addon->pricing, $addon->capability, $addon->monthly_price, $addon->yearly_price]);
        $this->assertEqualsCanonicalizing(Plan::pluck('id')->all(), DB::table('subscription_addon_plans')->where('subscription_addon_id', $addon->id)->pluck('plan_id')->all());
        $this->assertNotEmpty($plans);
    }

    public function test_c14_the_instagram_addon_opens_no_whatsapp_and_the_reverse(): void
    {
        $this->shop->update(['plan_id' => $this->plan(['integrations'])->id]);
        $this->strict($this->shop);
        $this->entitle($this->shop, 'instagram');
        $shop = $this->shop->fresh();
        $this->assertTrue(InstagramLink::entitled($shop));
        foreach ([Catalog::WA_API, Catalog::WA_BUSINESS_APP] as $cap) {
            $this->assertFalse(Entitlements::active($shop, $cap));
        }

        $b = $this->shop('متجر ب', ['plan_id' => $shop->plan_id]);
        $this->strict($b);
        $this->entitle($b, 'whatsapp_api');
        $this->entitle($b, 'whatsapp_business_app');
        $this->assertFalse(InstagramLink::entitled($b->fresh()));
    }

    /* ═══════════ د) الإشعاراتُ والردّ ═══════════ */

    public function test_d16_both_shapes_and_three_deliveries_make_one_event_and_one_reply(): void
    {
        $this->open();
        $this->linked($this->shop);
        $this->automation($this->shop);
        $change = $this->change('C-1');
        $entry = ['id' => self::X, 'time' => time(), 'changes' => [$change]] + $change;

        $this->deliver([$entry])->assertOk();
        $this->deliver([['id' => self::X, 'time' => time()] + $change])->assertOk();
        $this->deliver([['id' => self::X, 'time' => time() + 5, 'changes' => [$change]]])->assertOk();

        $this->assertSame([1, 1, 1], [InstagramEvent::count(), ChannelAutomationRun::count(), $this->sends()]);
    }

    public function test_d17_a_draft_or_paused_automation_never_answers(): void
    {
        $this->open();
        $this->linked($this->shop);
        $this->automation($this->shop, ['status' => ChannelAutomation::DRAFT]);
        $this->automation($this->shop, ['status' => ChannelAutomation::PAUSED, 'name' => 'موقوفة']);

        $this->comment('C-1');

        $this->assertSame([0, 0], [$this->sends(), ChannelAutomationRun::count()]);
    }

    public function test_d18_an_expired_token_stores_nothing_and_asks_to_relink(): void
    {
        $this->open();
        $c = $this->linked($this->shop, self::X, ['token_expires_at' => now()->subMinute()]);
        $this->automation($this->shop);

        $this->comment('C-1');

        $this->assertSame([0, 0], [InstagramEvent::count(), $this->sends()]);
        $this->assertSame('needs_relink', InstagramLink::view($c)['state']);
    }

    public function test_d18_code_190_on_send_fails_the_run_and_silences_what_follows(): void
    {
        $this->open();
        $c = $this->linked($this->shop);
        $this->automation($this->shop);
        $this->meta['send'] = fn () => Http::response(['error' => ['message' => 'token', 'code' => 190]], 400);

        Queue::fake();
        $this->comment('C-1');
        $this->comment('C-2', self::X, 'IGSID-2');
        foreach (InstagramEvent::orderBy('id')->get() as $event) {
            InstagramAutomations::answer($event);
        }

        $this->assertSame(1, $this->sends());
        $this->assertSame([['failed', 'meta_190']], ChannelAutomationRun::get()->map(fn ($r) => [$r->status, $r->reason])->all());
        $this->assertSame(InstagramConnection::NEEDS_RELINK, $c->fresh()->status);
    }

    /**
     * عيبٌ (د-١٨ب): توثيقُ `InstagramMessenger` يقول «رمزٌ رفضته Meta يجعل الوصلة «أعد الربط» هنا»،
     * لكنّ `publicReply` لا يستدعي `dead()` — فرفضُ 190 على الردّ العلنيّ يُبقي الوصلة «مربوطة».
     */
    public function test_d18b_code_190_on_the_public_reply_also_asks_to_relink(): void
    {
        $this->open();
        $c = $this->linked($this->shop);
        $this->automation($this->shop, ['public_replies' => ['أرسلنا لك']]);
        $this->meta['reply'] = fn () => Http::response(['error' => ['message' => 'token', 'code' => 190]], 400);

        $this->comment('C-1');
        $this->assertSame('public_meta_190', ChannelAutomationRun::sole()->reason);

        $this->assertSame(InstagramConnection::NEEDS_RELINK, $c->fresh()->status);
    }

    public function test_d19_http_429_is_deferred_and_a_server_error_is_not_resent(): void
    {
        $this->open();
        $this->linked($this->shop);
        $this->automation($this->shop);
        $this->meta['send'] = fn () => Http::response('', 429);

        $this->comment('C-1');
        $this->assertSame([0, 1], [ChannelAutomationRun::count(), (int) InstagramEvent::sole()->attempts]);
        for ($i = 0; $i < 7; $i++) {
            $this->travel(5)->minutes();
            Artisan::call('instagram:answer-pending');
        }
        $this->assertSame(InstagramAutomations::MAX_ATTEMPTS, $this->sends());
        $this->assertSame(['failed', 'http_429'], [ChannelAutomationRun::sole()->status, ChannelAutomationRun::sole()->reason]);

        $this->meta['send'] = fn () => Http::response('', 500);
        $this->comment('C-2', self::X, 'IGSID-2');
        $this->travel(5)->minutes();
        Artisan::call('instagram:answer-pending');
        $this->assertSame(InstagramAutomations::MAX_ATTEMPTS + 1, $this->sends());
    }

    public function test_d20_meta_still_gets_200_when_our_handler_throws(): void
    {
        $this->open();
        $this->linked($this->shop);
        InstagramEvent::creating(fn () => throw new RuntimeException('boom'));

        $this->comment('C-1')->assertOk()->assertContent('');

        $this->assertSame(0, InstagramEvent::count());
    }

    public function test_d21_data_deletion_leaves_whatsapp_runs_and_automations_alone(): void
    {
        $this->open();
        $this->linked($this->shop);
        $this->automation($this->shop);
        $wa = $this->automation($this->shop, ['channel' => ChannelAutomations::WHATSAPP, 'trigger' => ChannelAutomations::TRIGGERS[ChannelAutomations::WHATSAPP][0], 'name' => 'واتساب']);
        ChannelAutomationRun::insert([
            'business_id' => $this->shop->id, 'automation_id' => $wa->id, 'channel' => ChannelAutomations::WHATSAPP,
            'source_key' => 'wa:1', 'recipient' => '96890000000', 'status' => 'sent', 'created_at' => now(),
        ]);
        $this->comment('C-1');

        $this->post('/webhooks/instagram/deletion', ['signed_request' => $this->signedRequest(self::X)])->assertOk();

        $this->assertSame([0, 0], [InstagramConnection::count(), InstagramEvent::count()]);
        $this->assertSame([ChannelAutomations::WHATSAPP], ChannelAutomationRun::pluck('channel')->all());
        $this->assertSame(2, ChannelAutomation::count());
    }

    /**
     * عيبٌ (د-٢١ب، خصوصيّة): متجرٌ ربط X فوصلته إشعارات، ثمّ فصل وربط Y — الصفُّ نفسُه يُعاد. فطلبُ حذف X
     * لا يجد وصلةً، ويُجاب «اكتمل الحذف» ورسائلُ X ومعرّفاتُ أصحابها باقيةٌ حتى التنظيف بعد ثلاثين يومًا.
     */
    public function test_d21b_deleting_an_account_the_shop_has_since_replaced_still_removes_its_events(): void
    {
        $this->open();
        $this->comeBack($this->owner)->assertSessionHasNoErrors();
        $this->comment('C-X');
        $this->actingAs($this->owner)->post(route('admin.integrations.instagram.disconnect'));

        $this->meta['accounts'] = ['data' => [['id' => self::Y, 'username' => 'second.shop']]];
        $this->meta['details'] = ['username' => 'second.shop'];
        $this->comeBack($this->owner)->assertSessionHasNoErrors();
        $this->assertSame(1, InstagramEvent::count());

        InstagramWebhooks::delete(self::X);

        $this->assertSame(0, InstagramEvent::count());
    }

    /** يوثّق السلوك: الموقوفُ والمنتهي المقفل يُحفظ إشعارُهما ولا يُردّ عليه */
    public function test_d22_documents_that_a_suspended_or_locked_shop_stores_but_never_answers(): void
    {
        $this->open();
        $this->linked($this->shop);
        $this->automation($this->shop);

        $this->shop->update(['status' => 'معطل']);
        $this->comment('C-1');
        $this->shop->update(['status' => 'نشط', 'ends_at' => now()->subYear()]);
        $this->comment('C-2', self::X, 'IGSID-2');

        $this->assertSame([2, 0], [InstagramEvent::count(), $this->sends()]);
        $this->assertSame(0, InstagramEvent::whereNull('processed_at')->count());
    }
}
