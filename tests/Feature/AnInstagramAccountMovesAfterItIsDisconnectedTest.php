<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\InstagramConnection;
use App\Models\InstagramEvent;
use App\Models\User;
use App\Support\InstagramLink;
use App\Support\InstagramPlatform;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * ‏‏حسابٌ فصله متجرٌ يُربط بغيره — وما دام مربوطًا عند الأوّل (ولو «أعد الربط») يُرفض.
 */
class AnInstagramAccountMovesAfterItIsDisconnectedTest extends TestCase
{
    use RefreshDatabase;

    private const X = '17841400000000001';

    private Business $a;

    private Business $b;

    private User $ownerB;

    /** @var callable|null ما يقع أثناء نداء الاشتراك */
    private $onSubscribe = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        config([
            'services.instagram.unified_graph_url' => 'https://graph.meta.test',
            'whatsapp.app_id' => '1234567890',
            'whatsapp.app_secret' => 'not-a-real-one',
        ]);

        Http::fake(function (HttpRequest $r) {
            if (str_contains($r->url(), '/subscribed_apps') && $this->onSubscribe !== null) {
                ($this->onSubscribe)();
            }

            return Http::response(match (true) {
                str_contains($r->url(), '/oauth/access_token') => ['access_token' => 'B-TOKEN'],
                str_contains($r->url(), '/debug_token') => ['data' => ['is_valid' => true, 'app_id' => '1234567890', 'scopes' => InstagramLink::SCOPES]],
                str_contains($r->url(), '/me/assigned_instagram_accounts') => ['data' => [['id' => self::X, 'username' => 'rose.shop']]],
                str_contains($r->url(), '/subscribed_apps') => ['success' => true],
                default => ['username' => 'rose.shop'],
            });
        });

        $this->a = $this->shop('متجر أ');
        $this->b = $this->shop('متجر ب');
        $this->ownerB = User::create([
            'business_id' => $this->b->id, 'name' => 'مالك ب', 'email' => 'b@move.test',
            'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        InstagramPlatform::setConfigId('555000111');
        InstagramPlatform::setMode(InstagramPlatform::ALL);
    }

    private function shop(string $name): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'محل ورود', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);

        return $b;
    }

    private function held(string $status): InstagramConnection
    {
        return InstagramConnection::create([
            'business_id' => $this->a->id, 'ig_user_id' => self::X, 'ig_scoped_id' => self::X, 'username' => 'rose.shop',
            'access_token' => $status === InstagramConnection::REVOKED ? null : 'A-TOKEN', 'status' => $status,
        ]);
    }

    private function linkAsB(): TestResponse
    {
        $res = $this->actingAs($this->ownerB)->post(route('admin.integrations.instagram.connect'));
        parse_str((string) parse_url((string) $res->headers->get('Location'), PHP_URL_QUERY), $q);

        return $this->get(route('admin.integrations.instagram.callback', ['state' => $q['state'], 'code' => 'C']));
    }

    public function test_the_second_shop_links_what_the_first_disconnected_and_the_firsts_events_stay(): void
    {
        $stub = $this->held(InstagramConnection::REVOKED);
        $event = InstagramEvent::create(['business_id' => $this->a->id, 'instagram_connection_id' => $stub->id, 'event_key' => 'k', 'field' => 'comments', 'payload' => [], 'received_at' => now()]);

        $this->linkAsB()->assertSessionHasNoErrors();

        $c = InstagramConnection::sole();
        $this->assertSame([(int) $this->b->id, self::X, 'B-TOKEN'], [(int) $c->business_id, $c->ig_user_id, $c->access_token]);
        $this->assertSame([(int) $this->a->id, null], [(int) $event->fresh()->business_id, $event->fresh()->instagram_connection_id]);

        $log = ActivityLog::where('business_id', $this->a->id)->sole();
        $this->assertStringContainsString('rose.shop', $log->description);
        $this->assertSame([null, 'النظام'], [$log->user_id, $log->user_name], 'سطرُ المتجر الأوّل لا يحمل اسمَ صاحب المتجر الآخر');
        $this->assertStringNotContainsString($this->b->name, $log->description);
    }

    public function test_an_active_link_still_refuses_the_second_shop(): void
    {
        $this->assertRefused($this->held(InstagramConnection::ACTIVE));
    }

    public function test_a_link_waiting_to_be_renewed_still_refuses_the_second_shop(): void
    {
        $this->assertRefused($this->held(InstagramConnection::NEEDS_RELINK));
    }

    /** ‏‏ربطه الأوّلُ من جديد بين الفحص والحفظ (أثناء الاشتراك) — يُرفض تحت القفل ولا يُحذف صفُّه */
    public function test_the_first_shop_taking_it_back_mid_link_refuses_under_the_lock(): void
    {
        $this->held(InstagramConnection::REVOKED);
        $this->onSubscribe = fn () => InstagramConnection::query()->update(['status' => InstagramConnection::ACTIVE]);

        $this->linkAsB()->assertSessionHasErrors(['instagram' => __('حساب إنستقرام هذا مربوط بمتجر آخر في أبعاد — افصله من هناك أولًا.')]);

        $this->assertSame([(int) $this->a->id, InstagramConnection::ACTIVE], [(int) InstagramConnection::sole()->business_id, InstagramConnection::sole()->status]);
        $this->assertSame(0, ActivityLog::where('business_id', $this->a->id)->count());
    }

    private function assertRefused(InstagramConnection $held): void
    {
        $this->linkAsB()->assertSessionHasErrors(['instagram' => __('حساب إنستقرام هذا مربوط بمتجر آخر في أبعاد — افصله من هناك أولًا.')]);

        $this->assertSame([(int) $this->a->id, $held->status], [(int) InstagramConnection::sole()->business_id, InstagramConnection::sole()->status]);
        Http::assertNotSent(fn (HttpRequest $r) => str_contains($r->url(), '/subscribed_apps'));
    }
}
