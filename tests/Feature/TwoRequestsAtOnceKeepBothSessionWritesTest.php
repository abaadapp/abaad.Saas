<?php

namespace Tests\Feature;

use App\Http\Middleware\RejectUnknownSessionId;
use App\Models\User;
use App\Support\Session\MergingDatabaseSessionHandler;
use App\Support\Session\OwnerCheckedDatabaseSessionHandler;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use SessionHandlerInterface;

/**
 * `session.merge`: مطفأٌ لا يتغيّر شيء، ومشغَّلٌ لا يمحو طلبٌ ما كتبه طلبٌ معه.
 *
 * ويرث كلَّ ما في `ARevokedSessionIsNotRevivedByARequestStillInFlightTest` فيعيده والدمجُ مشغَّل: ما أُلغي لا يعود،
 * ولا يخرج أحدٌ بلا سبب. ولا يُستعان هناك بـ`RejectUnknownSessionId`: المشغّلُ وحده يكفي للحماية، والوسيطُ فوقه.
 */
class TwoRequestsAtOnceKeepBothSessionWritesTest extends ARevokedSessionIsNotRevivedByARequestStillInFlightTest
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['session.merge' => true]);
        $this->withoutMiddleware(RejectUnknownSessionId::class);
    }

    private function newHandler(bool $merge = true): SessionHandlerInterface
    {
        config(['session.merge' => $merge]);
        $this->newBrowser();

        return $this->app['session']->driver()->getHandler();
    }

    private function newBrowser(): void
    {
        Auth::forgetGuards();
        $this->app->forgetInstance('auth.driver');
        $this->app['session']->forgetDrivers();
        $this->app->forgetInstance('session.store');
        $this->defaultCookies = [];
    }

    /** صفٌّ في الجدول بهذا الحِمل */
    private function row(array $data, string $sid = 'row'): string
    {
        $sid = str_pad($sid, 40, 'x');
        DB::table('sessions')->insert(['id' => $sid, 'user_id' => null, 'payload' => base64_encode(json_encode($data)), 'last_activity' => now()->getTimestamp()]);

        return $sid;
    }

    private function data(string $sid): ?array
    {
        $payload = DB::table('sessions')->where('id', $sid)->value('payload');

        return $payload === null ? null : json_decode(base64_decode($payload), true);
    }

    /** طلبان قرآ معًا، ثمّ انتهى الأوّلُ فالثاني؛ وكلٌّ يكتب ما صار عنده */
    private function overlap(array $start, array $first, array $second, bool $merge = true): array
    {
        $sid = $this->row($start, 'o'.bin2hex(random_bytes(8)));
        [$a, $b] = [$this->newHandler($merge), $this->newHandler($merge)];
        $a->read($sid);
        $b->read($sid);
        $a->write($sid, json_encode($first));
        $b->write($sid, json_encode($second));

        return $this->data($sid);
    }

    /** يفتح الرابطَ متصفّحٌ يحمل هذه الكعكة، والوسيطُ عاملٌ كما في التطبيق */
    private function visit(string $url, string $sid): string
    {
        $this->newBrowser();
        $this->withMiddleware(RejectUnknownSessionId::class);
        $this->withCookie((string) config('session.cookie'), $sid)->get($url);

        return $this->app['session']->driver()->getId();
    }

    /* ═══ مطفأ ═══ */

    public function test_it_is_off_unless_it_is_asked_for(): void
    {
        $this->assertFalse((require config_path('session.php'))['merge']);
        $this->assertSame(OwnerCheckedDatabaseSessionHandler::class, get_class($this->newHandler(false)));
        $this->assertSame(MergingDatabaseSessionHandler::class, get_class($this->newHandler(true)));
    }

    public function test_off_a_write_is_the_one_statement_it_was(): void
    {
        $sid = $this->row(['a' => 1]);
        $statements = function (bool $merge) use ($sid): array {
            $handler = $this->newHandler($merge);
            DB::flushQueryLog();
            DB::enableQueryLog();
            $handler->read($sid);
            $handler->write($sid, '{"a":2}');
            DB::disableQueryLog();

            return array_map(fn ($q) => strtok($q['query'], ' '), DB::getQueryLog());
        };

        $this->assertSame(['select', 'update'], $statements(false));
        $this->assertSame(['select', 'select', 'update'], $statements(true));
    }

    public function test_off_an_unknown_id_is_kept_as_it_was(): void
    {
        config(['session.merge' => false]);
        $sid = str_repeat('u', 40);

        $this->assertSame($sid, $this->visit(route('login'), $sid));
        $this->assertNotNull($this->data($sid));
    }

    /** ضابط: بلا الدمج تضيع كتابةُ الأوّل — فالاختباراتُ التالية تقيس ما أُصلح */
    public function test_off_the_first_write_is_lost(): void
    {
        $this->assertArrayNotHasKey('mine', $this->overlap(['a' => 1], ['a' => 1, 'mine' => 1], ['a' => 1, 'yours' => 2], false));
    }

    /* ═══ مشغَّل ═══ */

    public function test_on_both_writes_stay(): void
    {
        $end = $this->overlap(
            ['a' => 1, 'gone' => 'x', 'both' => 0],
            ['a' => 1, 'gone' => 'x', 'both' => 1, 'mine' => ['k' => 1]],
            ['a' => 1, 'both' => 2, 'yours' => 2],
        );

        unset($end['_flash']);
        $this->assertEquals(['a' => 1, 'both' => 2, 'mine' => ['k' => 1], 'yours' => 2], $end);
    }

    public function test_on_a_message_written_meanwhile_is_shown_once(): void
    {
        $flash = fn (array $old, array $new) => ['old' => $old, 'new' => $new];
        // الثاني قرأ رسالةً قديمةً بالاسم نفسه وعمّرها، والأوّلُ كتب بعد قراءته رسالةً جديدة
        $end = $this->overlap(
            ['toast' => 'قديمة', '_flash' => $flash(['toast'], [])],
            ['toast' => 'جديدة', '_flash' => $flash(['toast'], [])],
            ['_flash' => $flash([], [])],
        );
        $this->assertSame('جديدة', $end['toast']);
        $this->assertSame(['toast'], $end['_flash']['old'], 'الرسالةُ بلا علامةٍ لا تزول أبدًا');

        // ورسالةٌ عُرضت ولم يكتبها غيره تزول
        $end = $this->overlap(['toast' => 'قديمة', '_flash' => $flash(['toast'], [])], ['toast' => 'قديمة', 'z' => 1, '_flash' => $flash(['toast'], [])], ['_flash' => $flash([], [])]);
        $this->assertArrayNotHasKey('toast', $end);
        $this->assertSame(1, $end['z']);
    }

    public function test_on_a_request_alone_writes_exactly_what_it_would_write_off(): void
    {
        $start = ['a' => 1, 'b' => ['x' => null], 'toast' => 'م', '_flash' => ['old' => ['toast'], 'new' => []]];
        foreach ([$start, ['a' => 2, 'c' => 1.5, '_flash' => ['old' => [], 'new' => []]], ['b' => [], 'toast' => 'ث', '_flash' => ['old' => ['toast', 'errors'], 'new' => ['n']], 'errors' => ['x']]] as $mine) {
            $this->assertEquals($mine, json_decode(MergingDatabaseSessionHandler::merge(json_encode($start), json_encode($mine), json_encode($start)), true));
        }
    }

    public function test_on_two_writes_in_one_request_and_a_new_id_are_written(): void
    {
        $handler = $this->newHandler();
        $sid = str_repeat('n', 40);
        $handler->read($sid);
        $handler->write($sid, '{"a":1}');
        $handler->write($sid, '{"b":2}');
        $this->assertSame(['b' => 2], array_diff_key($this->data($sid), ['_flash' => 1]));

        $handler->destroy($sid);
        $handler->write($sid, '{"c":3}');
        $this->assertNull($this->data($sid), 'ما هُدم في الطلب عاد');
    }

    public function test_on_an_expired_session_is_replaced_not_merged(): void
    {
        $sid = $this->row(['login_web_x' => 7]);
        DB::table('sessions')->where('id', $sid)->update(['last_activity' => now()->subDays(2)->getTimestamp()]);
        $handler = $this->newHandler();
        $this->assertSame('', $handler->read($sid));
        $handler->write($sid, '{"fresh":1}');

        $this->assertSame(['fresh' => 1], $this->data($sid));
    }

    public function test_on_a_payload_it_cannot_read_is_written_whole(): void
    {
        $sid = $this->row(['a' => 1]);
        DB::table('sessions')->where('id', $sid)->update(['payload' => base64_encode('مشفَّر-١')]);
        $handler = $this->newHandler();
        $handler->read($sid);
        $handler->write($sid, 'مشفَّر-٢');

        $this->assertSame('مشفَّر-٢', base64_decode(DB::table('sessions')->where('id', $sid)->value('payload')));
    }

    public function test_on_an_unknown_id_is_not_adopted_and_a_known_one_is_kept(): void
    {
        $unknown = str_repeat('u', 40);
        $new = $this->visit(route('login'), $unknown);
        $this->assertNotSame($unknown, $new);
        $this->assertNull($this->data($unknown), 'كعكةٌ بلا صفٍّ أعادت صفَّها');
        $this->assertNotNull($this->data($new));

        $this->assertSame($new, $this->visit(route('login'), $new));
    }

    /** والوسيطُ بعد الجلسة وقبل `auth`: بغير ذلك يدخل «تذكّرني» على المعرّف القديم */
    public function test_the_unknown_id_is_dropped_before_anyone_signs_in(): void
    {
        app(Kernel::class); // هو من يسجّل المجموعات وترتيبَها
        $route = app('router')->getRoutes()->getByName('admin.dashboard');
        $order = array_map(fn ($m) => explode(':', is_string($m) ? $m : '')[0], app('router')->gatherRouteMiddleware($route));
        $at = fn (string $class) => array_search($class, $order, true);

        $this->assertNotFalse($at(RejectUnknownSessionId::class));
        $this->assertSame($at(StartSession::class) + 1, $at(RejectUnknownSessionId::class));
        $this->assertLessThan($at(Authenticate::class), $at(RejectUnknownSessionId::class));
    }

    /* ═══ التشغيلُ والإطفاءُ والجلساتُ مفتوحة ═══ */

    public function test_turning_it_on_and_off_signs_nobody_out(): void
    {
        config(['session.merge' => false]);
        $this->newBrowser();
        $user = User::where('role', 'admin')->firstOrFail();
        $this->post(route('login.attempt'), ['email' => $user->email, 'password' => 'secret-pass-1'])->assertSessionHasNoErrors();
        $sid = $this->app['session']->driver()->getId();

        foreach ([false, true, false, true] as $merge) {
            config(['session.merge' => $merge]);
            $this->assertSame($sid, $this->visit(route('admin.employees.index'), $sid));
            $this->assertSame((int) $user->id, (int) Auth::guard('web')->id(), 'خرج بتبديل الإعداد إلى '.json_encode($merge));
            $this->assertSame((int) $user->id, (int) DB::table('sessions')->where('id', $sid)->value('user_id'));
        }
    }
}
