<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\ChannelAutomation;
use App\Models\ChannelAutomationRun;
use App\Models\InstagramConnection;
use App\Models\InstagramEvent;
use App\Models\User;
use App\Support\ChannelAutomations;
use App\Support\ChannelAutomationsSwitch;
use App\Support\InstagramAutomations;
use App\Support\InstagramLink;
use App\Support\InstagramPlatform;
use App\Support\InstagramWebhooks;
use App\Support\KeywordMatch;
use Illuminate\Contracts\Bus\Dispatcher;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use PDOException;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * ‏‏إشعارُ إنستقرام لا يضيع إن تعطّل حفظُه، ولا يُردّ عليه مرّتين إن فُصل الحسابُ ثمّ رُبط.
 *
 * وMeta كلُّها مُحاكاة.
 */
class AnInstagramEventIsNeitherLostNorAnsweredTwiceTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'not-lost-secret-not-a-real-one';

    private const X = '17841400000000001';

    private Business $shop;

    private User $owner;

    private ChannelAutomation $automation;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        config(['services.instagram.unified_graph_url' => 'https://graph.meta.test', 'whatsapp.app_id' => '1234567890', 'whatsapp.app_secret' => self::SECRET]);
        Http::preventStrayRequests();
        Http::fake(['*' => Http::response(['success' => true, 'message_id' => 'MID-OUT'])]);

        $this->shop = Business::create(['name' => 'محل الورد', 'type' => 'محل ورود', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@ig.test', 'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط']);

        $this->assertTrue(InstagramPlatform::setConfigId('555000111')['ok']);
        $this->assertTrue(InstagramPlatform::setMode(InstagramPlatform::ALL)['ok']);
        $this->assertTrue(ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL)['ok']);

        $this->link(now()->subDays(3));
        $this->automation = ChannelAutomation::create([
            'business_id' => $this->shop->id, 'channel' => ChannelAutomations::INSTAGRAM, 'name' => 'السعر',
            'trigger' => InstagramAutomations::COMMENT, 'match' => KeywordMatch::CONTAINS, 'keywords' => ['بكم'],
            'reply_ar' => 'السعر 12', 'status' => ChannelAutomation::PUBLISHED, 'cooldown_minutes' => 60,
        ]);
    }

    protected function tearDown(): void
    {
        InstagramEvent::flushEventListeners();
        ChannelAutomationRun::flushEventListeners();
        parent::tearDown();
    }

    /** ‏‏يربط الحسابَ — أو يعيد ربطَه على صفّه بعد أن فُصل */
    private function link(?\DateTimeInterface $at = null): InstagramConnection
    {
        return InstagramConnection::updateOrCreate(['business_id' => $this->shop->id], [
            'ig_user_id' => self::X, 'ig_scoped_id' => self::X, 'username' => 'rose.shop', 'access_token' => 'LIVE-TOKEN',
            'permissions' => InstagramLink::SCOPES, 'subscribed_fields' => InstagramLink::FIELDS,
            'status' => InstagramConnection::ACTIVE, 'connected_at' => $at ?? now(), 'revoked_at' => null,
        ]);
    }

    private function unlink(): void
    {
        $this->actingAs($this->owner)->post(route('admin.integrations.instagram.disconnect'))->assertSessionHasNoErrors();
        $this->assertSame(InstagramConnection::REVOKED, InstagramConnection::sole()->status);
    }

    /** @param list<array<string, mixed>> $changes */
    private function deliver(array $changes, ?int $time = null): TestResponse
    {
        $body = json_encode(['object' => 'instagram', 'entry' => [['id' => self::X, 'time' => $time ?? now()->timestamp, 'changes' => $changes]]]);

        return $this->call('POST', '/webhooks/instagram', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => 'sha256='.hash_hmac('sha256', $body, self::SECRET),
        ], $body);
    }

    /** @return array<string, mixed> */
    private function comment(string $id, string $from = 'IGSID-9'): array
    {
        return ['field' => 'comments', 'value' => ['id' => $id, 'text' => 'بكم؟', 'from' => ['id' => $from, 'username' => 'u'.$from], 'media' => ['id' => '1']]];
    }

    private function sends(): int
    {
        return collect(Http::recorded())->filter(fn ($p) => str_ends_with($p[0]->url(), '/messages'))->count();
    }

    private function fault(string $state): QueryException
    {
        $pdo = new class($state) extends PDOException
        {
            public function __construct(string $state)
            {
                parent::__construct('SQLSTATE['.$state.']');
                $this->code = $state;
            }
        };

        return new QueryException('pgsql', 'insert into instagram_events', [], $pdo);
    }

    /* ═══════════ ١ · لا يضيع ═══════════ */

    /** @return array<string, array{string}> */
    public static function passing(): array
    {
        return ['انقطع الاتصال' => ['08006'], 'قفلٌ متبادل' => ['40P01'], 'اتصالاتٌ ممتلئة' => ['53300'], 'أُوقف الخادم' => ['57P01']];
    }

    #[DataProvider('passing')]
    public function test_a_passing_fault_asks_meta_to_send_it_again_and_nothing_is_written_twice(string $state): void
    {
        $down = true;
        InstagramEvent::creating(function (InstagramEvent $e) use (&$down, $state) {
            if ($down && str_ends_with($e->event_key, 'C-2')) {
                throw $this->fault($state);
            }
        });
        $batch = [$this->comment('C-1', 'P-1'), $this->comment('C-2', 'P-2'), $this->comment('C-3', 'P-3')];
        $at = now()->timestamp;

        $this->deliver($batch, $at)->assertStatus(503);
        $this->assertSame(['c:comments:C-1', 'c:comments:C-3'], InstagramEvent::orderBy('id')->pluck('event_key')->all(), 'ما بعد المعطّل يُحفظ');
        $this->assertSame(2, $this->sends());

        $down = false;
        $this->deliver($batch, $at)->assertOk();
        $this->assertSame(3, InstagramEvent::count());
        $this->assertSame(3, $this->sends(), 'وما رُدّ عليه لا يُردّ عليه بالإعادة');
        $this->deliver($batch, $at)->assertOk();
        $this->assertSame([3, 3], [InstagramEvent::count(), $this->sends()]);
    }

    /** ‏‏ما لا تُصلحه الإعادةُ لا يُطلب — وإلّا دار الإشعارُ ستًّا وثلاثين ساعة */
    public function test_a_fault_that_never_passes_is_reported_and_not_asked_again(): void
    {
        foreach ([$this->fault('22021'), $this->fault('23502'), new RuntimeException('شيفرة')] as $i => $fault) {
            InstagramEvent::flushEventListeners();
            InstagramEvent::creating(function (InstagramEvent $e) use ($fault) {
                if (str_contains($e->event_key, 'BAD')) {
                    throw $fault;
                }
            });
            $this->deliver([$this->comment("BAD-{$i}", "B-{$i}"), $this->comment("OK-{$i}", "P-{$i}")])->assertOk();
        }

        $this->assertSame(['c:comments:OK-0', 'c:comments:OK-1', 'c:comments:OK-2'], InstagramEvent::orderBy('id')->pluck('event_key')->all());
    }

    public function test_a_fault_before_the_account_is_read_asks_again_too(): void
    {
        InstagramConnection::retrieved(fn () => throw $this->fault('08006'));

        try {
            $this->deliver([$this->comment('C-1')])->assertStatus(503);
        } finally {
            InstagramConnection::flushEventListeners();
        }
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->assertSame([1, 1], [InstagramEvent::count(), $this->sends()]);
    }

    public function test_a_bad_signature_is_still_refused_and_never_retried_as_a_fault(): void
    {
        $this->call('POST', '/webhooks/instagram', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => 'sha256=0'], '{}')->assertForbidden();
    }

    public function test_a_queue_that_refuses_the_job_leaves_the_event_for_the_sweep(): void
    {
        $real = $this->app->make(Dispatcher::class);
        $this->mock(Dispatcher::class)->shouldReceive('dispatch')->andThrow(new RuntimeException('queue down'));
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->assertSame(0, $this->sends());
        $this->assertNull(InstagramEvent::sole()->processed_at);

        $this->app->instance(Dispatcher::class, $real);
        $this->travel(5)->minutes();
        Artisan::call('instagram:answer-pending');
        $this->assertSame(1, $this->sends());
    }

    public function test_a_fault_while_answering_returns_it_to_the_sweep_unless_a_reply_may_have_left(): void
    {
        $down = true;
        ChannelAutomationRun::creating(function () use (&$down) {
            if ($down) {
                throw $this->fault('40P01');
            }
        });
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->assertSame([0, null, 1], [$this->sends(), InstagramEvent::sole()->processed_at, (int) InstagramEvent::sole()->attempts]);

        $down = false;
        $this->travel(5)->minutes();
        Artisan::call('instagram:answer-pending');
        Artisan::call('instagram:answer-pending');
        $this->assertSame(1, $this->sends());

        // ‏‏وعطبٌ بعد أن حُجز السطرُ وخرجت الرسالة: لا يُعاد
        ChannelAutomationRun::flushEventListeners();
        ChannelAutomationRun::updating(fn () => throw $this->fault('08006'));
        $this->deliver([$this->comment('C-2', 'P-2')])->assertOk();
        $this->assertSame(2, $this->sends());
        ChannelAutomationRun::flushEventListeners();
        $this->travel(5)->minutes();
        Artisan::call('instagram:answer-pending');
        $this->assertSame(2, $this->sends(), 'قد تكون وصلت');
    }

    public function test_an_event_nobody_listens_for_is_closed_as_it_is_written(): void
    {
        $this->automation->update(['status' => 'paused']);
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->assertNotNull(InstagramEvent::sole()->processed_at);

        $this->automation->update(['status' => ChannelAutomation::PUBLISHED]);
        $this->travel(5)->minutes();
        Artisan::call('instagram:answer-pending');
        $this->assertSame(0, $this->sends(), 'ما وصل قبل النشر لا يُردّ عليه يومَ يُنشر');
    }

    public function test_an_event_meta_brought_a_day_late_is_kept_and_not_answered(): void
    {
        $this->deliver([$this->comment('C-OLD')], now()->subHours(30)->timestamp)->assertOk();

        $this->assertSame([1, 0], [InstagramEvent::count(), $this->sends()]);
        $this->assertSame(InstagramAutomations::SKIP_WINDOW, ChannelAutomationRun::sole()->reason);
    }

    /* ═══════════ ٢ · لا يتكرّر ═══════════ */

    public function test_a_comment_answered_before_the_unlink_is_not_answered_after_the_relink(): void
    {
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->assertSame(1, $this->sends());

        $this->unlink();
        $this->link();
        // ‏‏بوقتٍ جديد كما قد تكتبه Meta عند الإعادة — فالختمُ وحدَه يعرفه
        $this->deliver([$this->comment('C-1')])->assertOk();

        $this->assertSame(1, $this->sends());
        // ‏‏وبعد فصلٍ وربطٍ ثانيين كذلك
        $this->unlink();
        $this->link();
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->assertSame(1, $this->sends());
    }

    public function test_the_same_person_still_waits_after_the_relink_and_others_do_not(): void
    {
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->unlink();
        $this->link();

        $this->deliver([$this->comment('C-2')])->assertOk();
        $this->assertSame(1, $this->sends(), 'في مدّة انتظاره');
        $this->deliver([$this->comment('C-3', 'IGSID-10')])->assertOk();
        $this->assertSame(2, $this->sends(), 'شخصٌ آخر يُجاب');

        $this->travel(61)->minutes();
        $this->deliver([$this->comment('C-4')])->assertOk();
        $this->assertSame(3, $this->sends(), 'وانقضت مدّتُه');
    }

    public function test_an_old_event_that_arrives_after_the_relink_is_not_answered(): void
    {
        $this->unlink();
        $this->link();

        $this->deliver([$this->comment('C-BEFORE')], now()->subMinutes(20)->timestamp)->assertOk();
        $this->assertSame(0, $this->sends());
        $this->deliver([$this->comment('C-AFTER')])->assertOk();
        $this->assertSame(1, $this->sends());
    }

    /** ‏‏«أعد الربط» للحساب نفسِه بلا فصل: ما كان ينتظر يُردّ عليه */
    public function test_a_relink_without_an_unlink_does_not_drop_what_was_waiting(): void
    {
        $c = InstagramConnection::sole();
        InstagramEvent::create(['business_id' => $this->shop->id, 'instagram_connection_id' => $c->id, 'event_key' => 'c:comments:W', 'field' => 'comments',
            'counterpart' => 'IGSID-9', 'payload' => ['account' => self::X, 'time' => now()->subMinutes(30)->timestamp] + $this->comment('W'), 'received_at' => now()->subMinutes(30)]);
        $this->link();

        Artisan::call('instagram:answer-pending');
        $this->assertSame(1, $this->sends());
    }

    /* ═══════════ ٣ · والخصوصيّةُ كما كانت ═══════════ */

    public function test_the_seal_names_nobody_is_the_shops_alone_and_expires(): void
    {
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->unlink();

        $run = ChannelAutomationRun::sole();
        $row = json_encode($run->getAttributes());
        $this->assertStringNotContainsString('IGSID-9', $row);
        $this->assertStringNotContainsString('C-1', $row);
        $this->assertStringNotContainsString(hash('sha256', 'IGSID-9'), $row, 'لا بصمةَ تُعاد بلا سرّ الخادم');
        $this->assertNull($run->message_id);
        $this->assertStringStartsWith('ig:c:', $run->source_key);
        $this->assertTrue(InstagramLink::answeredBefore($this->shop->id, 'ig:c:C-1'));
        $this->assertFalse(InstagramLink::answeredBefore($this->shop->id + 1, 'ig:c:C-1'));

        $this->travel(InstagramLink::SEALED_DAYS)->days();
        $this->travel(1)->hours();
        Artisan::call('instagram:refresh-tokens');
        $this->assertSame([InstagramLink::FORGOTTEN, 'ig:c:forgotten:'.$run->id], [$run->fresh()->recipient, $run->fresh()->source_key]);
        $this->assertSame(1, ChannelAutomationRun::count(), 'والعدّادُ يبقى');
    }

    public function test_a_data_deletion_request_takes_the_seal_too(): void
    {
        $this->deliver([$this->comment('C-1')])->assertOk();
        $this->unlink();

        InstagramWebhooks::delete(self::X);

        $this->assertSame(0, ChannelAutomationRun::count());
        $this->assertFalse(InstagramLink::answeredBefore($this->shop->id, 'ig:c:C-1'));
    }

    public function test_more_runs_than_one_write_holds_are_all_sealed(): void
    {
        ChannelAutomationRun::insert(array_map(fn (int $i) => [
            'business_id' => $this->shop->id, 'automation_id' => $this->automation->id, 'channel' => ChannelAutomations::INSTAGRAM,
            'source_key' => 'ig:c:N-'.$i, 'recipient' => 'P-'.$i, 'status' => ChannelAutomationRun::SENT, 'created_at' => now(),
        ], range(1, 1201)));
        $whatsapp = ChannelAutomationRun::create(['business_id' => $this->shop->id, 'channel' => ChannelAutomations::WHATSAPP, 'source_key' => 'wa:1',
            'recipient' => '96890000000', 'status' => ChannelAutomationRun::SENT, 'message_id' => 'WM', 'created_at' => now()]);

        $this->unlink();

        $this->assertSame(1201, ChannelAutomationRun::where('recipient', 'like', 'sealed:%')->where('source_key', 'like', 'ig:c:sealed:%')->count());
        foreach ([1, 500, 501, 1201] as $i) {
            $this->assertTrue(InstagramLink::answeredBefore($this->shop->id, 'ig:c:N-'.$i));
        }
        $this->assertSame(['96890000000', 'wa:1', 'WM'], [$whatsapp->fresh()->recipient, $whatsapp->fresh()->source_key, $whatsapp->fresh()->message_id]);
    }
}
