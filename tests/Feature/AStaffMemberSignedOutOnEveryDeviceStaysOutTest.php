<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * #300 · بدخولٍ حقيقيّ على أجهزةٍ عدّة: من عُطّل أو غُيّرت كلمتُه يخرج من كلّها ولا يعود —
 * ومن لم يُمسّ يبقى. وجلسةُ «الدخول كمستخدم» تنتهي معه، ومديرُ المنصّة لا يبقى داخلًا باسمه.
 *
 * كلُّ «جهاز» هنا متصفّحٌ مستقلّ: دخل بكلمة مروره عبر `/login` (بـ«تذكّرني» أو بدونها)،
 * فكتب مشغّلُ الجلسات `database` — مشغّلُ الإنتاج — صفَّه. ثمّ يعود الجهازُ بكعكاته وحدها.
 *
 * ═══ ما يثبته ═══
 *   1. هاتفٌ وآيباد ولابتوب لا يحمل إلّا «تذكّرني»: التعطيلُ يُخرجها كلَّها، ولا يعود أيٌّ منها بعد التفعيل.
 *   2. كلمةُ مرورٍ جديدة (من النموذج أو بإعادة التعيين) تُخرجها كلَّها، والكلمةُ الجديدة تُدخل.
 *   3. حفظُ اسمٍ أو هاتف، والكلمةُ الفارغة، وإعادةُ التفعيل: لا يخرج جهاز.
 *   4. جلسةُ «الدخول كمستخدم» مكتوبةٌ برقم المستخدَم: تعطيلُه (من صاحب النشاط أو من اللوحة) يُنهيها.
 *      وبعدها لا يبقى المتصفّحُ داخلًا باسمه: يعود مديرُ المنصّة بـ«تذكّرني» الخاصّة به إن كانت،
 *      وإلّا فإلى صفحة الدخول. وجلساتُ المدير الأخرى لا تُمسّ.
 *   5. لا شيءَ يُخرج أحدًا عند النشر: الإصلاحُ لا يُنادى إلّا من الأبواب الخمسة، والهجرةُ وإقلاعُ
 *      التطبيق لا يمسّان جلسةً ولا رمزًا.
 *   6. لا صلاحيّةَ تتغيّر: كلُّ ما يُقرأ من صلاحيّات كلِّ حسابٍ كما كان، وكذلك كلُّ عمودٍ غيرُ الحالة والكلمة والرمز.
 */
class AStaffMemberSignedOutOnEveryDeviceStaysOutTest extends TestCase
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
        $this->shop = $this->business('متجر الورد');
        $this->owner = $this->user($this->shop, 'admin', null);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function business(string $name): Business
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        return $shop;
    }

    private function user(?Business $shop, string $role, ?array $permissions, string $status = 'نشط'): User
    {
        $mail = 'd'.(++$this->seq);

        return User::create(['business_id' => $shop?->id, 'name' => $mail, 'email' => $mail.'@abaad.om', 'password' => bcrypt(self::PASSWORD), 'role' => $role, 'status' => $status, 'permissions' => $permissions, 'job_title' => 'بائع']);
    }

    /** متصفّحٌ جديدٌ لا يحمل شيئًا من الطلب السابق — لا حارسًا ولا جلسةً ولا كعكة */
    private function freshBrowser(): void
    {
        // و`auth.driver` و`session.store` نسختان واحدتان في الاختبار: من الأولى يقرأ مشغّلُ الجلسات رقمَ
        // صاحب الصفّ، ومن الثانية يقرأ الحارسُ من دخل. على الخادم كلُّ طلبٍ تطبيقٌ جديد — فتُنسيان هنا كما هناك
        Auth::forgetGuards();
        $this->app->forgetInstance('auth.driver');
        $this->app['session']->forgetDrivers();
        $this->app->forgetInstance('session.store');
        $this->defaultCookies = [];
        $this->unencryptedCookies = [];
        $this->flushHeaders();
    }

    /**
     * يدخل الحسابُ من جهازٍ جديد بكلمة مروره — كما يفعل على الهاتف.
     *
     * @return array{sid: string, remember: ?array{0: string, 1: string}}
     */
    private function signIn(User $user, bool $remember, string $password = self::PASSWORD): array
    {
        $this->freshBrowser();
        $this->post(route('login.attempt'), ['email' => $user->email, 'password' => $password, 'remember' => $remember ? '1' : '0'])
            ->assertSessionHasNoErrors();
        $sid = $this->app['session']->driver()->getId();
        $this->assertSame((int) $user->id, (int) DB::table('sessions')->where('id', $sid)->value('user_id'), 'الدخولُ لم يكتب صفَّ جلسته');

        return ['sid' => $sid, 'remember' => $remember ? $this->recaller($user) : null];
    }

    /** @return array{0: string, 1: string} كعكةُ «تذكّرني» كما يكتبها الدخول */
    private function recaller(User $user): array
    {
        $user = $user->fresh();

        return [Auth::guard('web')->getRecallerName(), $user->id.'|'.$user->getRememberToken().'|'.$user->getAuthPassword()];
    }

    /**
     * يعود الجهازُ بكعكاته وحدها: من يدخل به الآن؟ — رقمُه، أو null إن لم يدخل أحد.
     *
     * @param  array{sid: ?string, remember: ?array{0: string, 1: string}}  $device
     */
    private function whoIsIn(array $device): ?int
    {
        $this->freshBrowser();
        if ($device['sid'] !== null) {
            $this->withCookie((string) config('session.cookie'), $device['sid']);
        }
        if ($device['remember'] !== null) {
            $this->withCookie($device['remember'][0], $device['remember'][1]);
        }
        $this->get(route('admin.employees.index'));
        $id = Auth::guard('web')->id();
        $this->freshBrowser();

        return $id === null ? null : (int) $id;
    }

    /** يفعل صاحبُ النشاط ما يفعله من متصفّحه هو */
    private function asOwner(): self
    {
        $this->freshBrowser();

        return $this->actingAs($this->owner);
    }

    /** @return array<string, array{sid: ?string, remember: ?array}> هاتفٌ وآيباد بجلستيهما، ولابتوبٌ انتهت جلستُه فلا يحمل إلّا «تذكّرني» */
    private function threeDevices(User $user): array
    {
        $phone = $this->signIn($user, true);
        $ipad = $this->signIn($user, true);
        $laptop = $this->signIn($user, true);
        DB::table('sessions')->where('id', $laptop['sid'])->delete();   // انتهت جلستُه منذ أيام

        return ['هاتف' => $phone, 'آيباد' => $ipad, 'لابتوب بـ«تذكّرني» وحدها' => ['sid' => null, 'remember' => $laptop['remember']]];
    }

    private function assertAllIn(array $devices, User $user, string $when): void
    {
        foreach ($devices as $name => $device) {
            $this->assertSame((int) $user->id, $this->whoIsIn($device), "$when: $name لم يعد داخلًا");
        }
    }

    private function assertAllOut(array $devices, string $when): void
    {
        foreach ($devices as $name => $device) {
            $this->assertNull($this->whoIsIn($device), "$when: $name ما زال داخلًا");
        }
    }

    /* ═══ 1 · ثلاثةُ أجهزة: التعطيلُ يُخرجها كلَّها، ولا يعود أيٌّ منها بعد التفعيل ═══ */

    public function test_a_disable_signs_every_device_out_and_none_returns_after_re_enabling(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        $devices = $this->threeDevices($staff);
        $this->assertAllIn($devices, $staff, 'ضابط قبل التعطيل');

        $this->asOwner()->post(route('admin.employees.toggle', $staff->id))->assertSessionHasNoErrors();
        $this->assertSame('معطل', $staff->fresh()->status);
        $this->assertSame(0, DB::table('sessions')->where('user_id', $staff->id)->count());

        $this->asOwner()->post(route('admin.employees.toggle', $staff->id))->assertSessionHasNoErrors();
        $this->assertSame('نشط', $staff->fresh()->status);

        $this->assertAllOut($devices, 'بعد التعطيل ثمّ التفعيل');
        // ويدخل من جديد بكلمة مروره
        $again = $this->signIn($staff, true);
        $this->assertSame((int) $staff->id, $this->whoIsIn($again));
    }

    /* ═══ 2 · كلمةٌ جديدة: من النموذج أو بإعادة التعيين ═══ */

    public function test_a_new_password_from_the_form_signs_every_device_out_and_the_new_one_signs_in(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        $devices = $this->threeDevices($staff);

        $this->asOwner()->put(route('admin.employees.update', $staff->id), ['name' => $staff->name, 'job_title' => 'بائع', 'password' => 'brand-new-pass-7'])
            ->assertSessionHasNoErrors();

        $this->assertAllOut($devices, 'بعد كلمةٍ جديدة');
        $this->freshBrowser();
        // والكلمةُ القديمة لا تُدخل
        $this->post(route('login.attempt'), ['email' => $staff->email, 'password' => self::PASSWORD]);
        $this->assertNull(Auth::guard('web')->id(), 'الكلمةُ القديمة أدخلت');
        $this->assertSame(0, DB::table('sessions')->where('user_id', $staff->id)->count());
        $this->assertSame((int) $staff->id, $this->whoIsIn($this->signIn($staff, false, 'brand-new-pass-7')));
    }

    public function test_a_password_reset_signs_every_device_out(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        $devices = $this->threeDevices($staff);

        $this->asOwner()->post(route('admin.employees.resetPassword', $staff->id))->assertSessionHasNoErrors();

        $this->assertAllOut($devices, 'بعد إعادة التعيين');
    }

    /* ═══ 3 · وما ليس تعطيلًا ولا كلمةً جديدة لا يُخرج جهازًا — ولا يمسّ غيرَه ═══ */

    public function test_a_name_a_phone_an_empty_password_or_a_re_enable_signs_no_device_out(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        $devices = $this->threeDevices($staff);
        $bystander = $this->user($this->shop, 'sales', ['products']);
        $bystanderPhone = $this->signIn($bystander, true);
        $ownerLaptop = $this->signIn($this->owner, true);

        $this->asOwner()->put(route('admin.employees.update', $staff->id), ['name' => 'اسمٌ جديد', 'job_title' => 'بائع'])->assertSessionHasNoErrors();
        $this->asOwner()->put(route('admin.employees.update', $staff->id), ['name' => 'اسمٌ جديد', 'job_title' => 'بائع', 'phone' => '91234567'])->assertSessionHasNoErrors();
        $this->asOwner()->put(route('admin.employees.update', $staff->id), ['name' => 'اسمٌ جديد', 'job_title' => 'بائع', 'password' => ''])->assertSessionHasNoErrors();
        $this->assertAllIn($devices, $staff, 'بعد حفظ الاسم والهاتف والكلمة الفارغة');

        // ويُعطَّل موظفٌ آخر: لا يخرج هذا ولا صاحبُ النشاط
        $other = $this->user($this->shop, 'sales', ['products']);
        $this->asOwner()->post(route('admin.employees.toggle', $other->id));
        $this->assertAllIn($devices, $staff, 'بعد تعطيل غيره');
        $this->assertSame((int) $bystander->id, $this->whoIsIn($bystanderPhone));
        $this->assertSame((int) $this->owner->id, $this->whoIsIn($ownerLaptop));

        // وإعادةُ تفعيل حسابٍ معطَّل لا تُخرج أحدًا
        $this->asOwner()->post(route('admin.employees.toggle', $other->id));
        $this->assertSame('نشط', $other->fresh()->status);
        $this->assertAllIn($devices, $staff, 'بعد إعادة تفعيل غيره');
    }

    /* ═══ 4 · «الدخول كمستخدم» من لوحة المنصّة ═══ */

    /** @return array{admin: User, browser: array{sid: string, remember: ?array}} مديرُ منصّةٍ دخل باسم الموظف من متصفّحه */
    private function impersonating(User $staff, bool $adminRemembers): array
    {
        $admin = $this->user(null, 'super_admin', null);
        $browser = $this->signIn($admin, $adminRemembers);

        $this->freshBrowser();
        $this->withCookie((string) config('session.cookie'), $browser['sid']);
        if ($browser['remember'] !== null) {
            $this->withCookie($browser['remember'][0], $browser['remember'][1]);
        }
        $this->post(route('super-admin.users.impersonate', $staff->id))->assertSessionHasNoErrors();
        $sid = $this->app['session']->driver()->getId();

        $row = DB::table('sessions')->where('id', $sid)->first();
        $this->assertNotNull($row, 'لم يُكتب صفُّ جلسة الانتحال');
        $this->assertSame((int) $staff->id, (int) $row->user_id, 'صفُّ جلسة الانتحال برقم المستخدَم');
        $this->assertStringContainsString('impersonator_id', base64_decode((string) $row->payload), 'الجلسةُ لا تحمل من انتحل');

        return ['admin' => $admin, 'browser' => ['sid' => $sid, 'remember' => $browser['remember']]];
    }

    public function test_an_owner_disabling_a_staff_member_ends_a_platform_session_inside_that_account(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        ['admin' => $admin, 'browser' => $browser] = $this->impersonating($staff, true);
        $adminLaptop = $this->signIn($admin, false);
        $this->assertSame((int) $staff->id, $this->whoIsIn($browser), 'ضابط: المتصفّحُ داخلٌ باسم الموظف');

        $this->asOwner()->post(route('admin.employees.toggle', $staff->id))->assertSessionHasNoErrors();

        $this->assertFalse(DB::table('sessions')->where('id', $browser['sid'])->exists(), 'جلسةُ الانتحال بقيت');
        // المتصفّحُ لا يبقى باسم الموظف: يعود مديرُ المنصّة بـ«تذكّرني» الخاصّة به
        $this->assertSame((int) $admin->id, $this->whoIsIn($browser), 'المتصفّحُ ليس باسم مديره');
        $this->assertSame((int) $admin->id, $this->whoIsIn($adminLaptop), 'جلسةُ المدير الأخرى خرجت');
    }

    public function test_a_platform_suspension_ends_an_open_impersonation_and_without_his_own_cookie_the_admin_signs_in_again(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        ['admin' => $admin, 'browser' => $browser] = $this->impersonating($staff, false);
        $this->assertSame((int) $staff->id, $this->whoIsIn($browser));

        $other = $this->user(null, 'super_admin', null);
        $this->freshBrowser();
        $this->actingAs($other)->post(route('super-admin.users.toggle', $staff->id))->assertSessionHasNoErrors();
        $this->assertSame('موقوف', $staff->fresh()->status);

        $this->assertFalse(DB::table('sessions')->where('id', $browser['sid'])->exists());
        $this->assertNull($this->whoIsIn($browser), 'المتصفّحُ بقي داخلًا — باسم الموظف أو بغيره');

        // والدخولُ باسمه من جديد يُردّ: الموقوفُ لا يدخله صاحبُه فلا يُدخل باسمه (قاعدة main)
        $again = $this->signIn($admin, false);
        $this->freshBrowser();
        $this->withCookie((string) config('session.cookie'), $again['sid']);
        $this->post(route('super-admin.users.impersonate', $staff->id));
        $this->assertNotSame((int) $staff->id, (int) DB::table('sessions')->where('id', $this->app['session']->driver()->getId())->value('user_id'));
    }

    public function test_an_impersonation_of_the_owner_survives_when_the_owner_disables_someone_else(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        ['browser' => $browser] = $this->impersonating($this->owner, false);

        $this->asOwner()->post(route('admin.employees.toggle', $staff->id));

        $this->assertSame((int) $this->owner->id, $this->whoIsIn($browser), 'دخولُ الدعم باسم صاحب النشاط انتهى بتعطيل غيره');
    }

    /* ═══ 5 · النشرُ لا يُخرج أحدًا ═══ */

    public function test_only_these_doors_end_sessions_so_deploying_signs_nobody_out(): void
    {
        $callers = [];
        foreach (['app', 'bootstrap', 'config', 'routes', 'database'] as $dir) {
            $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path($dir), \FilesystemIterator::SKIP_DOTS));
            foreach ($it as $file) {
                if ($file->getExtension() !== 'php' || str_ends_with($file->getPathname(), 'app/Support/UserSessions.php')) {
                    continue;
                }
                $n = substr_count((string) file_get_contents($file->getPathname()), 'UserSessions::end(');
                if ($n) {
                    $callers[str_replace(base_path().'/', '', $file->getPathname())] = $n;
                }
            }
        }
        ksort($callers);

        $this->assertSame([
            'app/Http/Controllers/Admin/EmployeeController.php' => 3,   // التحديث (تعطيلٌ أو كلمة)، والزرّ، وإعادةُ التعيين
            'app/Http/Controllers/Auth/AccountRecoveryController.php' => 1, // استعادةُ صاحب الحساب نفسِه برمز التحقّق
            'app/Http/Controllers/Auth/PasswordResetController.php' => 1,   // وبالرابط
            'app/Http/Controllers/SuperAdmin/BusinessController.php' => 1,  // كلمةُ صاحب النشاط من صفحة الشركة
            'app/Http/Controllers/SuperAdmin/UserController.php' => 2,  // الإيقافُ من اللوحة، وكلمةٌ جديدةٌ منها
        ], $callers, 'بابٌ جديدٌ يُخرج المستخدمين — أو نداءٌ عند الإقلاع أو الهجرة');
    }

    public function test_migrating_and_booting_the_new_code_keeps_every_session_and_remember_token(): void
    {
        $staff = $this->user($this->shop, 'sales', ['products', 'orders']);
        $devices = $this->threeDevices($staff);
        $ownerLaptop = $this->signIn($this->owner, true);
        $sessions = DB::table('sessions')->orderBy('id')->get(['id', 'user_id', 'payload'])->toArray();
        $tokens = DB::table('users')->orderBy('id')->pluck('remember_token', 'id')->all();

        // ما يفعله النشرُ بالقاعدة والتطبيق: الهجرة، ومسحُ الذاكرة المؤقّتة — ثمّ طلباتٌ على الكود الجديد
        $this->freshBrowser();
        Artisan::call('migrate', ['--force' => true]);
        Artisan::call('optimize:clear');

        $this->assertEquals($sessions, DB::table('sessions')->orderBy('id')->get(['id', 'user_id', 'payload'])->toArray());
        $this->assertSame($tokens, DB::table('users')->orderBy('id')->pluck('remember_token', 'id')->all());
        $this->assertAllIn($devices, $staff, 'بعد النشر');
        $this->assertSame((int) $this->owner->id, $this->whoIsIn($ownerLaptop));
    }

    /* ═══ 6 · لا صلاحيّةَ تتغيّر ═══ */

    public function test_no_door_changes_any_permission_or_any_other_column(): void
    {
        $accounts = [
            $this->user($this->shop, 'sales', ['products', 'orders']),
            $this->user($this->shop, 'cashier', null),
            $this->user($this->shop, 'accountant', ['finance', 'reports']),
            $this->user($this->shop, 'sales', null),
        ];
        $snapshot = function () use ($accounts): array {
            $out = [];
            foreach ([$this->owner, ...$accounts] as $a) {
                $u = User::find($a->id);
                $row = (array) DB::table('users')->where('id', $a->id)->first();
                unset($row['password'], $row['remember_token'], $row['status'], $row['updated_at']);
                $out[$a->id] = [
                    'row' => $row,
                    'sections' => array_values(array_filter(array_keys(Permissions::sections()), fn ($s) => $u->allows($s))),
                    'actions' => array_values(array_filter(Permissions::actions(), fn ($act) => $u->may($act))),
                    'money' => Permissions::seesDashboardMoney($u),
                ];
            }

            return $out;
        };
        $before = $snapshot();

        [$a, $b, $c] = $accounts;
        $this->asOwner()->post(route('admin.employees.toggle', $a->id));
        $this->asOwner()->post(route('admin.employees.toggle', $a->id));
        $this->asOwner()->post(route('admin.employees.resetPassword', $b->id));
        $this->asOwner()->put(route('admin.employees.update', $c->id), ['name' => $c->name, 'job_title' => 'بائع', 'password' => 'brand-new-pass-7']);

        $this->assertSame($before, $snapshot());
    }
}
