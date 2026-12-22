<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\Tenancy;
use App\Support\UserSessions;
use Illuminate\Contracts\Routing\UrlRoutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Tests\TestCase;

/**
 * أمان: مديرُ منصّةٍ أُوقف لا تبقى جلستُه القائمة تدخل `/super-admin/*`.
 *
 * كان المستثنى الوحيدَ من `Tenancy::blockReason` ومجموعتُه بلا `tenant`: الإيقافُ يمنع
 * الدخولَ الجديدَ ولا يلمس الجلسةَ الحيّة — فيقرأ ويكتب في المنصّة كلّها.
 *
 * طبقتان لازمتان معًا، ولكلٍّ حارسٌ هنا يسقط إن أُزيلت:
 *   ١) عند الإيقاف: تُحذف جلساتُه ويُبدَّل رمز «تذكّرني» (`UserSessions::end`) — من كلّ جهاز.
 *   ٢) في كلّ طلبٍ محميّ: `tenant` على مجموعة المنصّة يسأل `Tenancy::blockReason` عن الحساب.
 *
 * ولا يتأثّر: مديرٌ آخر، موظّفُ مبيعات المنصّة، تجّارٌ وموظّفوهم، انتحالُ مديرٍ نشط.
 */
class ASuspendedPlatformAdminLosesEverySessionTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'secret-pass-1';

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        config(['session.lottery' => [0, 100], 'session.driver' => 'database']);
        $this->app->setLocale('ar');
        $this->withoutVite();
    }

    private function user(?Business $shop, string $role, string $status = 'نشط'): User
    {
        $mail = 'p'.(++$this->seq);

        return User::create(['business_id' => $shop?->id, 'name' => $mail, 'email' => $mail.'@abaad.om', 'password' => bcrypt(self::PASSWORD), 'role' => $role, 'status' => $status, 'job_title' => 'x']);
    }

    private function shop(string $name): Business
    {
        return Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
    }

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
    private function signIn(User $user, bool $remember = true): array
    {
        $this->freshBrowser();
        $this->post(route('login.attempt'), ['email' => $user->email, 'password' => self::PASSWORD, 'remember' => $remember ? '1' : '0'])
            ->assertSessionHasNoErrors();
        $sid = $this->app['session']->driver()->getId();
        $this->assertSame((int) $user->id, (int) DB::table('sessions')->where('id', $sid)->value('user_id'));
        $u = $user->fresh();

        return ['sid' => $sid, 'remember' => $remember ? [Auth::guard('web')->getRecallerName(), $u->id.'|'.$u->getRememberToken().'|'.$u->getAuthPassword()] : null];
    }

    /** يعود الجهازُ بكعكاته وحدها إلى بابٍ محميٍّ للمنصّة: رقمُ من يدخل به، أو null */
    private function whoIsIn(array $device): ?int
    {
        $this->freshBrowser();
        $this->withCookie((string) config('session.cookie'), $device['sid']);
        if ($device['remember'] !== null) {
            $this->withCookie($device['remember'][0], $device['remember'][1]);
        }
        $this->get(route('super-admin.users.index'));
        $id = Auth::guard('web')->id();
        $this->freshBrowser();

        return $id === null ? null : (int) $id;
    }

    private function suspendedByAnother(User $victim, User $by): void
    {
        $this->freshBrowser();
        $this->actingAs($by)->post(route('super-admin.users.toggle', $victim->id))->assertSessionHasNoErrors();
        $this->assertSame('موقوف', $victim->fresh()->status);
    }

    /* ═══ ١ · الاستنساخ: جلسةٌ حيّةٌ لمديرٍ موقوف (الطبقة ٢ وحدها) ═══ */

    public function test_a_suspended_admin_with_a_live_session_is_refused_on_every_kind_of_request(): void
    {
        $admin = $this->user(null, 'super_admin', 'موقوف');

        // HTML: خروجٌ وإحالةٌ إلى الدخول برسالة السبب
        $this->actingAs($admin)->get(route('super-admin.users.index'))
            ->assertRedirect(route('login'));
        $this->assertGuest();

        // Inertia XHR: الإحالةُ نفسُها (الاتفاقُ القائم لموقوف التاجر)
        $this->actingAs($admin)->get(route('super-admin.users.index'), ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) Inertia::getVersion(), 'X-Requested-With' => 'XMLHttpRequest'])
            ->assertRedirect(route('login'));

        // JSON: ٤٠٣ بالشكل نفسه
        $this->actingAs($admin)->getJson(route('super-admin.users.index'))
            ->assertForbidden()
            ->assertJson(['ok' => false, 'blocked' => Tenancy::USER_SUSPENDED])
            ->assertJsonStructure(['message']);
    }

    public function test_a_deleted_admin_with_a_live_session_is_refused_too(): void
    {
        $admin = $this->user(null, 'super_admin');
        $admin->delete();
        $this->actingAs($admin)->getJson(route('super-admin.dashboard'))
            ->assertForbidden()->assertJson(['blocked' => Tenancy::USER_REMOVED]);
    }

    /* ═══ ٢ · كلّ أبواب المنصّة (تُقرأ من جدول المسارات فيدخل الجديدُ تلقائيًّا) ═══ */

    public function test_every_super_admin_route_refuses_a_suspended_admin(): void
    {
        $admin = $this->user(null, 'super_admin', 'موقوف');
        $checked = 0;
        $bound = 0;
        // العدّادُ مشتركٌ بين المسارات (حسب المستخدم) — لا نقيس هنا الخنق بل الباب
        $this->withoutMiddleware(ThrottleRequests::class);
        $skipped = [];   // لا استثناء: كلُّ مسارٍ في المجموعة يُفحص. أضف هنا [اسم => السبب] إن وُجد ما لا يُفحص

        foreach (Route::getRoutes() as $route) {
            $name = (string) $route->getName();
            if (! str_starts_with($route->uri(), 'super-admin/') || in_array($name, array_keys($skipped), true)) {
                continue;
            }
            // مسارُ CRM لموظّف المبيعات وفيه `tenant` أصلًا — يُفحص كذلك أدناه
            $uri = preg_replace('/\{[^}]+\}/', '1', $route->uri());
            foreach (array_diff($route->methods(), ['HEAD', 'OPTIONS']) as $method) {
                $this->freshBrowser();
                $res = $this->actingAs($admin)->call($method, '/'.$uri, [], [], [], ['HTTP_ACCEPT' => 'application/json']);
                // ربطُ النموذج الضمنيّ يسبق `tenant` في ترتيب الأولويّة: معرّفٌ مجهول يُجاب بـ٤٠٤ قبل أن يصل الحارس —
                // لا بيانَ يخرج. وما سوى ذلك ٤٠٣ بسببه
                if ($route->signatureParameters(['subClass' => UrlRoutable::class]) !== [] && $res->getStatusCode() === 404) {
                    $bound++;

                    continue;
                }
                $this->assertSame(403, $res->getStatusCode(), "$method /$uri ($name) لم يُرفض: ".$res->getStatusCode());
                $this->assertSame(Tenancy::USER_SUSPENDED, $res->json('blocked'), "$method /$uri ($name)");
                $checked++;
            }
        }

        $this->assertGreaterThan(100, $checked, 'جدولُ المسارات لم يُقرأ');
        $this->assertLessThan(10, $bound, 'مساراتٌ كثيرة تُجاب بـ٤٠٤ قبل الحارس');
    }

    public function test_the_control_an_active_admin_is_not_refused_by_the_tenant_guard(): void
    {
        $admin = $this->user(null, 'super_admin');
        $this->actingAs($admin)->get(route('super-admin.users.index'))->assertOk();
        $this->actingAs($admin)->getJson(route('super-admin.dashboard.stats'))->assertOk();
    }

    /* ═══ ٣ · الطبقة ١: إيقافُه يُنهي كلَّ أجهزته، ورمزُ «تذكّرني» لا يُحييها ═══ */

    public function test_suspending_an_admin_ends_every_device_and_remember_me_and_unsuspending_does_not_revive_them(): void
    {
        $victim = $this->user(null, 'super_admin');
        $other = $this->user(null, 'super_admin');
        $phone = $this->signIn($victim, true);
        $laptop = $this->signIn($victim, false);
        $otherDevice = $this->signIn($other, true);
        $this->assertSame((int) $victim->id, $this->whoIsIn($phone));
        $this->assertSame((int) $victim->id, $this->whoIsIn($laptop));
        $tokenBefore = $victim->fresh()->remember_token;

        $this->suspendedByAnother($victim, $other);

        // الطبقةُ ١ وحدها: الصفوفُ زالت والرمزُ تبدّل
        $this->assertSame(0, DB::table('sessions')->where('user_id', $victim->id)->count());
        $this->assertNotSame($tokenBefore, $victim->fresh()->remember_token);
        $this->assertSame(1, DB::table('sessions')->where('id', $otherDevice['sid'])->count(), 'مسّ جلسةَ مديرٍ آخر');

        $this->assertNull($this->whoIsIn($phone));
        $this->assertNull($this->whoIsIn($laptop));
        $this->assertSame((int) $other->id, $this->whoIsIn($otherDevice));

        // الدخولُ الجديدُ مرفوض ما دام موقوفًا
        $this->freshBrowser();
        $this->post(route('login.attempt'), ['email' => $victim->email, 'password' => self::PASSWORD])->assertRedirect();
        $this->assertGuest();
        $this->assertSame(0, DB::table('sessions')->where('user_id', $victim->id)->count());

        // رفعُ الإيقاف: يدخل بكلمته، ولا تعود جلساتُه القديمة
        $this->freshBrowser();
        $this->actingAs($other)->post(route('super-admin.users.toggle', $victim->id));
        $this->assertSame('نشط', $victim->fresh()->status);
        $this->assertNull($this->whoIsIn($phone), 'عادت جلسةٌ قديمة');
        $this->assertNull($this->whoIsIn($laptop));
        $this->assertSame((int) $victim->id, $this->whoIsIn($this->signIn($victim, true)));
    }

    /* ═══ ٤ · من لا يتأثّر ═══ */

    public function test_platform_sales_and_merchant_users_of_several_shops_are_unaffected_and_a_suspended_one_stays_out(): void
    {
        $admin = $this->user(null, 'super_admin');
        $victim = $this->user(null, 'super_admin');
        $sales = $this->user(null, 'platform_sales');
        $shopA = $this->shop('أ');
        $shopB = $this->shop('ب');
        $merchants = [
            $this->user($shopA, 'admin'), $this->user($shopA, 'manager'), $this->user($shopA, 'sales'),
            $this->user($shopB, 'admin'), $this->user($shopB, 'cashier'),
        ];
        $devices = [];
        foreach (array_merge([$sales], $merchants) as $u) {
            $devices[$u->id] = $this->signIn($u, true);
        }
        $this->signIn($victim, true);

        $this->suspendedByAnother($victim, $admin);

        foreach (array_merge([$sales], $merchants) as $u) {
            $this->assertSame(1, DB::table('sessions')->where('user_id', $u->id)->count(), "جلسةُ {$u->role} مُسّت");
            $this->assertNotNull($u->fresh()->remember_token);
            $this->assertSame($devices[$u->id]['remember'][1], $u->id.'|'.$u->fresh()->getRememberToken().'|'.$u->fresh()->getAuthPassword(), "رمزُ {$u->role} تبدّل");
        }
        $this->actingAs($sales)->get(route('super-admin.crm.dashboard'))->assertSuccessful();

        // وموظّفُ المبيعات الموقوف يبقى ممنوعًا كما كان
        $sales->update(['status' => 'موقوف']);
        $this->actingAs($sales)->getJson(route('super-admin.crm.dashboard'))->assertForbidden();
        // وموظّفُ المبيعات لا يبلغ لوحة المدير أصلًا
        $sales->update(['status' => 'نشط']);
        $this->actingAs($sales)->get(route('super-admin.users.index'))->assertForbidden();
    }

    public function test_an_active_admin_can_still_impersonate_and_return(): void
    {
        $admin = $this->user(null, 'super_admin');
        $shop = $this->shop('متجر');
        $owner = $this->user($shop, 'admin');

        $this->actingAs($admin)->post(route('super-admin.businesses.impersonate', $shop->id));
        $this->assertSame((int) $owner->id, (int) Auth::id());
        $this->get(route('admin.dashboard'))->assertSuccessful();
        $this->post(route('impersonate.stop'));
        $this->assertSame((int) $admin->id, (int) Auth::id());
    }

    /* ═══ ٥ · الانتحال: من أُوقف وهو داخلٌ باسم غيره ═══ */

    public function test_an_admin_suspended_while_impersonating_loses_that_session_too(): void
    {
        $admin = $this->user(null, 'super_admin');
        $other = $this->user(null, 'super_admin');
        $shop = $this->shop('متجر');
        $owner = $this->user($shop, 'admin');
        $this->user($shop, 'admin');   // ثانٍ لا يمسّه شيء

        $this->signIn($admin, true);
        $this->post(route('super-admin.businesses.impersonate', $shop->id));
        $sid = $this->app['session']->driver()->getId();
        $this->assertSame((int) $owner->id, (int) DB::table('sessions')->where('id', $sid)->value('user_id'));
        $this->assertSame((int) $owner->id, (int) Auth::id());

        // يوقفه مديرٌ آخر من متصفّحٍ آخر: صفُّ الجلسة برقم التاجر فلا تلمسه الطبقةُ ١
        $admin->update(['status' => 'موقوف']);
        UserSessions::end($admin);
        $this->assertSame(1, DB::table('sessions')->where('id', $sid)->count());

        // الطبقةُ ٢ تقطعها في الطلب التالي، وبابُ العودة لا يُدخل الموقوف
        $this->getJson(route('admin.dashboard'))->assertForbidden();
        $this->assertGuest();
    }

    public function test_stop_impersonating_refuses_a_suspended_admin(): void
    {
        $admin = $this->user(null, 'super_admin', 'موقوف');
        $shop = $this->shop('متجر');
        $owner = $this->user($shop, 'admin');
        $this->actingAs($owner)->withSession(['impersonator_id' => $admin->id])->post(route('impersonate.stop'))
            ->assertRedirect(route('login'));
        $this->assertGuest();
    }

    /* ═══ ٦ · حارسُ البنية: الطبقة ٢ على المجموعة نفسِها ═══ */

    public function test_the_super_admin_group_carries_the_tenant_guard(): void
    {
        $n = 0;
        foreach (Route::getRoutes() as $route) {
            if (str_starts_with((string) $route->getName(), 'super-admin.') && ! str_starts_with($route->uri(), 'super-admin/crm')) {
                $this->assertContains('tenant', $route->gatherMiddleware(), $route->getName());
                $n++;
            }
        }
        $this->assertGreaterThan(100, $n);
    }
}
