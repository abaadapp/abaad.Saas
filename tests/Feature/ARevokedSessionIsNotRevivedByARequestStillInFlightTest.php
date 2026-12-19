<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Session\OwnerCheckedDatabaseSessionHandler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Session\DatabaseSessionHandler;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use SessionHandlerInterface;
use Tests\TestCase;

/**
 * جلسةٌ أُلغيت لا يُعيدها طلبٌ كان جاريًا لحظةَ إلغائها — ومن لم يُلغَ لا يخرج.
 *
 * ═══ الخلل ═══
 *
 * للموظّف طلبٌ جارٍ (تقريرٌ يُحسب، صفحةٌ تُحمَّل). في أثنائه تُحذف جلساتُه: كلمةُ مرورٍ جديدة،
 * تعطيل، أو خروج. ثمّ يصل طلبٌ بالكعكة القديمة فيُنشئ Laravel صفَّ زائرٍ بالمعرّف نفسه. ثمّ
 * ينتهي الطلبُ الجاري ويكتب جلستَه التي في ذاكرته على ذلك الصفّ — فتعود الكعكةُ القديمة داخلةً.
 *
 * ═══ كيف يُحاكى هنا ═══
 *
 * «الطلبُ الجاري» هو مشغّلُ الجلسات نفسُه كما يبنيه التطبيق: يقرأ الصفَّ (بدايةُ الطلب)، ثمّ
 * يكتب ما قرأه (نهايتُه) وصاحبُ الطلب هو الداخل — وهذا ما يفعله `StartSession` حرفًا. وما
 * بينهما طلباتٌ حقيقيّة عبر المسارات. والتزامنُ الحقيقيّ بين عمليّتين مُثبَتٌ خارج هذا الملفّ
 * (انظر وصف الطلب).
 *
 * ═══ ما يثبته ═══
 *   1. كلمةُ مرورٍ جديدة، وتعطيل (ثمّ تفعيل)، وخروج: لا تعود الكعكةُ القديمة، ولا «تذكّرني».
 *   2. الصفُّ المحذوف الذي لم يعد لا يُنشأ من جديد.
 *   3. لا أحدَ يخرج بلا سبب: طلبان متزامنان على جلسةٍ حيّة يُكتبان كلاهما، وجلسةُ غيرِ المُلغى
 *      تُكتب وتبقى، والزائرُ والدخولُ والخروجُ وانتهاءُ المدّة كما كانت.
 *   4. القراءةُ كقراءة مشغّل Laravel الأصليّ حرفًا، والمشغّلُ مسجَّلٌ باسم `database` وحده.
 */
class ARevokedSessionIsNotRevivedByARequestStillInFlightTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'secret-pass-1';

    private Business $shop;

    private User $owner;

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        config(['session.lottery' => [0, 100], 'session.driver' => 'database']);
        $this->app->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر الورد', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = $this->user('admin', null);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function user(string $role, ?array $permissions): User
    {
        $mail = 'r'.(++$this->seq);

        return User::create(['business_id' => $this->shop->id, 'name' => $mail, 'email' => $mail.'@abaad.om', 'password' => bcrypt(self::PASSWORD), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions, 'job_title' => 'بائع']);
    }

    private function staff(): User
    {
        return $this->user('sales', ['products', 'orders']);
    }

    /** متصفّحٌ جديدٌ لا يحمل شيئًا من الطلب السابق — على الخادم كلُّ طلبٍ تطبيقٌ جديد */
    private function freshBrowser(): void
    {
        Auth::forgetGuards();
        $this->app->forgetInstance('auth.driver');
        $this->app['session']->forgetDrivers();
        $this->app->forgetInstance('session.store');
        $this->defaultCookies = [];
        $this->unencryptedCookies = [];
        $this->flushHeaders();
    }

    /** @return array{sid: string, remember: ?array{0: string, 1: string}} */
    private function signIn(User $user, bool $remember = false, string $password = self::PASSWORD): array
    {
        $this->freshBrowser();
        $this->post(route('login.attempt'), ['email' => $user->email, 'password' => $password, 'remember' => $remember ? '1' : '0'])
            ->assertSessionHasNoErrors();
        $sid = $this->app['session']->driver()->getId();
        $this->assertSame((int) $user->id, (int) DB::table('sessions')->where('id', $sid)->value('user_id'), 'الدخولُ لم يكتب صفَّ جلسته');
        $fresh = $user->fresh();

        return ['sid' => $sid, 'remember' => $remember ? [Auth::guard('web')->getRecallerName(), $fresh->id.'|'.$fresh->getRememberToken().'|'.$fresh->getAuthPassword()] : null];
    }

    /** يعود الجهازُ بكعكاته وحدها: من يدخل به الآن؟ */
    private function whoIsIn(array $device): ?int
    {
        $this->freshBrowser();
        $this->withCookie((string) config('session.cookie'), $device['sid']);
        if ($device['remember'] !== null) {
            $this->withCookie($device['remember'][0], $device['remember'][1]);
        }
        $this->get(route('admin.employees.index'));
        $id = Auth::guard('web')->id();
        $this->freshBrowser();

        return $id === null ? null : (int) $id;
    }

    private function asOwner(): self
    {
        $this->freshBrowser();

        return $this->actingAs($this->owner);
    }

    /** مشغّلُ الجلسات كما يبنيه التطبيق لطلبٍ جديد */
    private function handler(): SessionHandlerInterface
    {
        $this->freshBrowser();
        $handler = $this->app['session']->driver()->getHandler();
        $this->freshBrowser();

        return $handler;
    }

    /**
     * طلبٌ بدأ ولم ينتهِ: قرأ جلستَه وهي الآن في ذاكرته.
     *
     * @return array{0: SessionHandlerInterface, 1: string, 2: string}
     */
    private function requestInFlight(string $sid, ?string $probe = null): array
    {
        $handler = $this->handler();
        $data = (string) $handler->read($sid);
        if ($probe !== null) {
            $data = json_encode(['_probe' => $probe] + (array) json_decode($data, true));
        }

        return [$handler, $sid, $data];
    }

    /** ينتهي الطلبُ الجاري ويكتب جلستَه — وصاحبُه هو الداخل في ذلك الطلب */
    private function finish(array $inFlight, ?User $as): void
    {
        [$handler, $sid, $data] = $inFlight;
        $this->freshBrowser();
        if ($as !== null) {
            Auth::guard('web')->setUser($as);
        }
        $handler->write($sid, $data);
        $this->freshBrowser();
    }

    /** @return array<string, mixed>|null ما في صفّ الجلسة */
    private function stored(string $sid): ?array
    {
        $payload = DB::table('sessions')->where('id', $sid)->value('payload');

        return $payload === null ? null : (array) json_decode(base64_decode($payload), true);
    }

    private function holdsALogin(string $sid): bool
    {
        foreach (array_keys($this->stored($sid) ?? []) as $key) {
            if (str_starts_with((string) $key, 'login_web_')) {
                return true;
            }
        }

        return false;
    }

    /** بعد الإلغاء: الكعكةُ القديمة تأتي فيُنشأ لها صفُّ زائر، ثمّ ينتهي الطلبُ الجاري — ولا يدخل أحد */
    private function assertStaysOut(array $device, array $inFlight, User $staff, string $when): void
    {
        $sid = $device['sid'];
        $this->assertNull($this->whoIsIn($device), "$when: ضابط — الكعكةُ القديمة تدخل قبل انتهاء الطلب الجاري");
        $this->assertTrue(DB::table('sessions')->where('id', $sid)->whereNull('user_id')->exists(), "$when: ضابط — لم يُنشأ صفُّ زائرٍ بالمعرّف القديم، فلا يُختبر الخلل");

        $this->finish($inFlight, $staff);

        $this->assertFalse($this->holdsALogin($sid), "$when: الطلبُ الجاري كتب الدخولَ القديم على صفّ الزائر");
        $this->assertNull(DB::table('sessions')->where('id', $sid)->value('user_id'), "$when: صفُّ الزائر صار باسم الموظّف");
        $this->assertSame(0, DB::table('sessions')->where('user_id', $staff->id)->count(), "$when: عاد للموظّف صفُّ جلسة");
        $this->assertNull($this->whoIsIn($device), "$when: الجلسةُ المُلغاة عادت — الكعكةُ القديمة تدخل");
    }

    /* ═══ 1 · الإلغاءُ يبقى إلغاءً ولو كان للموظّف طلبٌ جارٍ ═══ */

    public function test_a_password_reset_is_not_undone_by_a_request_in_flight(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff, true);
        $inFlight = $this->requestInFlight($phone['sid']);

        $this->asOwner()->post(route('admin.employees.resetPassword', $staff->id))->assertSessionHasNoErrors();
        $this->assertSame(0, DB::table('sessions')->where('user_id', $staff->id)->count());

        $this->assertStaysOut($phone, $inFlight, $staff, 'بعد إعادة تعيين كلمة المرور');
    }

    public function test_a_new_password_from_the_form_is_not_undone_and_the_new_one_signs_in(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff, true);
        $inFlight = $this->requestInFlight($phone['sid']);

        $this->asOwner()->put(route('admin.employees.update', $staff->id), ['name' => $staff->name, 'job_title' => 'بائع', 'password' => 'brand-new-pass-7'])
            ->assertSessionHasNoErrors();

        $this->assertStaysOut($phone, $inFlight, $staff, 'بعد كلمةٍ جديدة');
        $this->assertSame((int) $staff->id, $this->whoIsIn($this->signIn($staff, false, 'brand-new-pass-7')), 'الكلمةُ الجديدة لا تُدخل');
    }

    public function test_a_disable_is_not_undone_even_after_re_enabling(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff, true);
        $inFlight = $this->requestInFlight($phone['sid']);

        $this->asOwner()->post(route('admin.employees.toggle', $staff->id))->assertSessionHasNoErrors();
        $this->assertSame('معطل', $staff->fresh()->status);
        $this->asOwner()->post(route('admin.employees.toggle', $staff->id))->assertSessionHasNoErrors();
        $this->assertSame('نشط', $staff->fresh()->status);

        $this->assertStaysOut($phone, $inFlight, $staff->fresh(), 'بعد التعطيل ثمّ التفعيل');
        $this->assertSame((int) $staff->id, $this->whoIsIn($this->signIn($staff)), 'لا يدخل بكلمة مروره بعد التفعيل');
    }

    public function test_a_logout_is_not_undone_by_a_request_in_flight(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff);
        $inFlight = $this->requestInFlight($phone['sid']);

        $this->freshBrowser();
        $this->withCookie((string) config('session.cookie'), $phone['sid'])->post(route('logout'));
        $this->assertFalse(DB::table('sessions')->where('id', $phone['sid'])->exists(), 'ضابط: الخروجُ لم يحذف صفَّ الجلسة');

        $this->assertStaysOut($phone, $inFlight, $staff, 'بعد الخروج');
    }

    public function test_a_revoked_row_that_never_came_back_is_not_recreated(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff);
        $inFlight = $this->requestInFlight($phone['sid']);

        $this->asOwner()->post(route('admin.employees.resetPassword', $staff->id))->assertSessionHasNoErrors();
        $this->finish($inFlight, $staff);

        $this->assertFalse(DB::table('sessions')->where('id', $phone['sid'])->exists());
        $this->assertNull($this->whoIsIn($phone));
    }

    /* ═══ 2 · ولا أحدَ يخرج بلا سبب ═══ */

    public function test_two_requests_at_once_on_a_live_session_both_write_and_the_user_stays_in(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff, true);
        $first = $this->requestInFlight($phone['sid'], 'الأوّل');
        $second = $this->requestInFlight($phone['sid'], 'الثاني');

        Carbon::setTestNow('2027-02-10 10:05:00');
        $this->finish($first, $staff);
        $this->assertSame('الأوّل', $this->stored($phone['sid'])['_probe'] ?? null, 'كتابةُ الطلب الأوّل لم تقع');
        $this->finish($second, $staff);
        $this->assertSame('الثاني', $this->stored($phone['sid'])['_probe'] ?? null, 'كتابةُ الطلب الثاني لم تقع');

        $row = DB::table('sessions')->where('id', $phone['sid'])->first();
        $this->assertSame((int) $staff->id, (int) $row->user_id);
        $this->assertSame(Carbon::now()->getTimestamp(), (int) $row->last_activity, 'آخرُ نشاطٍ لم يتحرّك');
        $this->assertSame((int) $staff->id, $this->whoIsIn($phone), 'خرج بلا سبب');
    }

    public function test_revoking_one_member_leaves_everyone_else_in_and_their_requests_written(): void
    {
        $staff = $this->staff();
        $bystander = $this->staff();
        $staffPhone = $this->signIn($staff, true);
        $bystanderPhone = $this->signIn($bystander, true);
        $ownerLaptop = $this->signIn($this->owner);
        $staffInFlight = $this->requestInFlight($staffPhone['sid']);
        $bystanderInFlight = $this->requestInFlight($bystanderPhone['sid'], 'باقٍ');
        $ownerInFlight = $this->requestInFlight($ownerLaptop['sid'], 'المالك');

        $this->asOwner()->post(route('admin.employees.resetPassword', $staff->id))->assertSessionHasNoErrors();

        $this->finish($bystanderInFlight, $bystander);
        $this->finish($ownerInFlight, $this->owner);
        $this->assertSame('باقٍ', $this->stored($bystanderPhone['sid'])['_probe'] ?? null);
        $this->assertSame('المالك', $this->stored($ownerLaptop['sid'])['_probe'] ?? null);
        $this->assertSame((int) $bystander->id, $this->whoIsIn($bystanderPhone), 'خرج موظّفٌ لم يُمسّ');
        $this->assertSame((int) $this->owner->id, $this->whoIsIn($ownerLaptop), 'خرج صاحبُ النشاط');
        $this->assertStaysOut($staffPhone, $staffInFlight, $staff, 'والمُلغى');
        // وبعد أن ثبت خروجُ المُلغى: الباقيان ما زالا داخلَين
        $this->assertSame((int) $bystander->id, $this->whoIsIn($bystanderPhone));
        $this->assertSame((int) $this->owner->id, $this->whoIsIn($ownerLaptop));
    }

    public function test_sign_in_use_expiry_and_sign_in_again_are_as_before(): void
    {
        $staff = $this->staff();
        $phone = $this->signIn($staff);
        foreach (['10:10:00', '10:50:00', '12:40:00'] as $at) {   // كلُّ طلبٍ داخل المدّة (١٢٠ دقيقة) يمدّها
            Carbon::setTestNow('2027-02-10 '.$at);
            $this->assertSame((int) $staff->id, $this->whoIsIn($phone), "خرج عند $at");
            $this->assertSame(Carbon::now()->getTimestamp(), (int) DB::table('sessions')->where('id', $phone['sid'])->value('last_activity'));
        }

        Carbon::setTestNow('2027-02-10 14:41:00');   // ١٢١ دقيقة بلا نشاط
        $this->assertNull($this->whoIsIn($phone), 'جلسةٌ انتهت مدّتُها ما زالت تدخل');
        $this->assertSame(1, DB::table('sessions')->where('id', $phone['sid'])->count());
        $this->assertFalse($this->holdsALogin($phone['sid']));

        $again = $this->signIn($staff);
        $this->assertNotSame($phone['sid'], $again['sid']);
        $this->assertSame((int) $staff->id, $this->whoIsIn($again));
    }

    public function test_a_visitor_with_no_row_yet_gets_one_and_keeps_writing_to_it(): void
    {
        $sid = str_repeat('a', 40);
        $first = $this->requestInFlight($sid, 'زائر ١');
        $this->finish($first, null);
        $this->assertSame('زائر ١', $this->stored($sid)['_probe'] ?? null);

        $second = $this->requestInFlight($sid, 'زائر ٢');
        $this->finish($second, null);
        $this->assertSame('زائر ٢', $this->stored($sid)['_probe'] ?? null);
        $this->assertSame(1, DB::table('sessions')->where('id', $sid)->count());
        $this->assertNull(DB::table('sessions')->where('id', $sid)->value('user_id'));
    }

    public function test_two_first_visits_at_once_with_one_id_end_in_one_row(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            // في PostgreSQL يُسقط الإدراجُ المكرَّر معاملةَ الاختبار المحيطة — فيُثبَت هناك باتّصالٍ ثانٍ خارجها (الاختبار التالي)
            $this->markTestSkipped('يُثبَت على PostgreSQL خارج معاملة الاختبار');
        }
        $sid = str_repeat('b', 40);
        $first = $this->requestInFlight($sid, 'زائر ١');
        $second = $this->requestInFlight($sid, 'زائر ٢');   // كلاهما قرأ قبل أن يُدرج الآخر

        $this->finish($first, null);
        $this->finish($second, null);

        $this->assertSame(1, DB::table('sessions')->where('id', $sid)->count());
        $this->assertSame('زائر ٢', $this->stored($sid)['_probe'] ?? null, 'كتابةُ الزائر الثاني ضاعت');
    }

    /**
     * الحالةُ نفسُها على PostgreSQL كما تقع على الخادم: كلُّ جملةٍ تُثبَّت وحدها، بلا معاملةٍ محيطة.
     * اتّصالٌ ثانٍ خارج معاملة الاختبار، ويُحذف صفُّه في النهاية.
     */
    public function test_on_postgres_two_first_visits_at_once_end_in_one_row_outside_any_transaction(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('PostgreSQL وحده — وعلى SQLite يثبته الاختبارُ السابق');
        }
        config(['database.connections.outside_the_test' => config('database.connections.pgsql')]);
        $outside = DB::connection('outside_the_test');
        $sid = 'outside-'.bin2hex(random_bytes(16));
        $visitor = fn (): OwnerCheckedDatabaseSessionHandler => new OwnerCheckedDatabaseSessionHandler($outside, 'sessions', (int) config('session.lifetime'), $this->app);
        $payload = fn (string $probe): string => (string) json_encode(['_probe' => $probe]);

        try {
            $this->assertSame(0, $outside->transactionLevel(), 'ضابط: الاتّصالُ الثاني داخل معاملة');
            [$first, $second] = [$visitor(), $visitor()];
            $this->assertSame('', $first->read($sid));
            $this->assertSame('', $second->read($sid));   // كلاهما قرأ قبل أن يُدرج الآخر

            $this->assertTrue($first->write($sid, $payload('زائر ١')));
            $this->assertTrue($second->write($sid, $payload('زائر ٢')));   // إدراجٌ مكرَّر ثمّ تحديث

            $rows = $outside->table('sessions')->where('id', $sid)->get();
            $this->assertCount(1, $rows);
            $this->assertNull($rows[0]->user_id);
            $this->assertSame('زائر ٢', json_decode(base64_decode($rows[0]->payload), true)['_probe'] ?? null, 'كتابةُ الزائر الثاني ضاعت');
            // والاتّصالُ ما زال صالحًا بعد الإدراج المرفوض
            $this->assertTrue($visitor()->write($sid, $payload('زائر ٣')));
            $this->assertSame(1, $outside->table('sessions')->where('id', $sid)->count());
        } finally {
            $outside->table('sessions')->where('id', $sid)->delete();
            DB::purge('outside_the_test');
        }
    }

    /* ═══ 3 · المشغّلُ نفسُه ═══ */

    public function test_it_reads_exactly_as_the_stock_handler_does(): void
    {
        $staff = $this->staff();
        $live = $this->signIn($staff)['sid'];
        $expired = $this->signIn($staff)['sid'];
        DB::table('sessions')->where('id', $expired)->update(['last_activity' => Carbon::now()->subMinutes(121)->getTimestamp()]);
        $stock = new DatabaseSessionHandler(DB::connection(), 'sessions', (int) config('session.lifetime'), $this->app);

        foreach (['حيّة' => $live, 'منتهية' => $expired, 'لا صفَّ لها' => str_repeat('c', 40)] as $name => $sid) {
            $this->assertSame($stock->read($sid), $this->handler()->read($sid), "قراءةُ جلسةٍ $name تخالف الأصل");
        }
        $this->assertNotSame('', $this->handler()->read($live));
        $this->assertSame('', $this->handler()->read($expired));
    }

    public function test_it_is_the_database_driver_and_only_that(): void
    {
        $this->assertSame('database', config('session.driver'), 'الاسمُ تغيّر: `UserSessions` لن يحذف الصفوف');
        $this->assertInstanceOf(OwnerCheckedDatabaseSessionHandler::class, $this->handler());

        config(['session.driver' => 'array']);
        $this->assertNotInstanceOf(DatabaseSessionHandler::class, $this->handler());
    }
}
