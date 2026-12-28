<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * موظفٌ يعطّله صاحبُ النشاط، أو يغيّر كلمةَ مروره، يُخرَج من كلّ أجهزته (`UserSessions`).
 *
 * ═══ ما كان ═══
 *
 * التعطيلُ يُطرد في الطلب التالي، لكنّ «تذكّرني» تبقى: يُعاد التفعيلُ فيعود كلُّ جهازٍ قديمٍ
 * بلا كلمة مرور. وكلمةُ مرورٍ جديدة لا تُخرج من عرف القديمة: جلستُه وكعكتُه تبقيان.
 *
 * ═══ وما لا يتغيّر ═══
 *
 * حفظُ اسمٍ أو هاتفٍ أو إعادةُ التفعيل لا تُخرج أحدًا. وحسابُ المحرِّر وحساباتُ الآخرين لا تُمسّ.
 * ولا صلاحيّةٌ تتغيّر. ويسري على كلّ متجر، وعلى الإيقاف من لوحة المنصّة.
 */
class ADisabledOrRepasswordedStaffIsSignedOutEverywhereTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        // كنسُ الجلسات بالقرعة يحذف بساعة الاختبار ما قدُم منها — فيُطفأ، فلا ينجح اختبارٌ لغير سببه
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
        $mail = 'u'.(++$this->seq);

        return User::create(['business_id' => $shop?->id, 'name' => $mail, 'email' => $mail.'@abaad.om', 'password' => bcrypt('secret-pass-1'), 'role' => $role, 'status' => $status, 'permissions' => $permissions, 'job_title' => 'بائع']);
    }

    /** جلسةٌ مفتوحةٌ على جهاز — صفٌّ في جدول الجلسات كما يكتبه مشغّلُ الإنتاج */
    private function openSession(User $user, string $id): void
    {
        DB::table('sessions')->insert(['id' => $id, 'user_id' => $user->id, 'ip_address' => '127.0.0.1', 'user_agent' => 'test', 'payload' => base64_encode('a:0:{}'), 'last_activity' => now()->getTimestamp()]);
    }

    private function sessionsOf(User $user): int
    {
        return DB::table('sessions')->where('user_id', $user->id)->count();
    }

    private function rememberOf(User $user): ?string
    {
        return DB::table('users')->where('id', $user->id)->value('remember_token');
    }

    private function save(User $employee, array $extra = [])
    {
        return $this->actingAs($this->owner)->put(route('admin.employees.update', $employee->id), ['name' => $employee->name, 'job_title' => 'بائع'] + $extra);
    }

    /** كعكةُ «تذكّرني» كما يكتبها الدخول: رقمُ الحساب ورمزُه وتجزئةُ كلمة مروره */
    private function recaller(User $user): array
    {
        $user = $user->fresh();

        return [Auth::guard('web')->getRecallerName(), $user->id.'|'.$user->getRememberToken().'|'.$user->getAuthPassword()];
    }

    /** جهازٌ قديمٌ لا يحمل إلّا كعكة «تذكّرني»: أيدخل؟ */
    private function deviceComesBack(array $cookie): bool
    {
        Auth::forgetGuards();
        $this->app['session']->flush();
        $this->withCookie($cookie[0], $cookie[1])->get(route('admin.employees.index'));
        $back = Auth::guard('web')->check();
        Auth::forgetGuards();

        return $back;
    }

    /* ═══ ١ · كلُّ بابٍ يعطّل أو يغيّر الكلمة يحذف الجلسات ويبدّل «تذكّرني» ═══ */

    public function test_every_door_that_disables_or_repasswords_ends_every_session_and_the_remember_token(): void
    {
        $bystander = $this->user($this->shop, 'sales', ['products', 'orders']);
        $this->openSession($bystander, 'bystander-phone');
        $this->openSession($this->owner, 'owner-laptop');
        $super = $this->user(null, 'super_admin', null);

        foreach ([
            'تعطيلٌ من الزرّ' => fn (User $u) => $this->actingAs($this->owner)->post(route('admin.employees.toggle', $u->id)),
            'تعطيلٌ من النموذج' => fn (User $u) => $this->save($u, ['status' => '0']),
            'كلمةُ مرورٍ جديدة من النموذج' => fn (User $u) => $this->save($u, ['password' => 'new-pass-word-9']),
            'إعادةُ تعيين كلمة المرور' => fn (User $u) => $this->actingAs($this->owner)->post(route('admin.employees.resetPassword', $u->id)),
            'إيقافٌ من لوحة المنصّة' => fn (User $u) => $this->actingAs($super)->post(route('super-admin.users.toggle', $u->id)),
        ] as $how => $change) {
            $account = $this->user($this->shop, 'sales', ['products', 'orders']);
            DB::table('users')->where('id', $account->id)->update(['remember_token' => 'old-token-'.$account->id]);
            $this->openSession($account, 'phone-'.$account->id);
            $this->openSession($account, 'tablet-'.$account->id);

            $change($account)->assertSessionHasNoErrors();

            $this->assertSame(0, $this->sessionsOf($account), $how.': بقيت له جلسةٌ مفتوحة');
            $this->assertNotSame('old-token-'.$account->id, $this->rememberOf($account), $how.': بقي رمزُ «تذكّرني» القديم صالحًا');
        }

        // طلباتُ الاختبار تفتح للمحرِّر جلسةً أخرى — فيُسأل عن جهازه بعينه لا عن العدد
        $this->assertTrue(DB::table('sessions')->where('id', 'bystander-phone')->exists(), 'حسابٌ آخرُ في المتجر أُخرج');
        $this->assertTrue(DB::table('sessions')->where('id', 'owner-laptop')->exists(), 'صاحبُ النشاط أُخرج وهو يعدّل غيره');
    }

    /* ═══ ٢ · وما ليس تعطيلًا ولا كلمةً جديدة لا يُخرج أحدًا ═══ */

    public function test_saving_a_name_a_phone_or_re_enabling_signs_nobody_out(): void
    {
        $account = $this->user($this->shop, 'sales', ['products']);
        DB::table('users')->where('id', $account->id)->update(['remember_token' => 'kept']);
        $this->openSession($account, 'phone');

        $this->save($account, ['phone' => '91234567'])->assertSessionHasNoErrors();
        $this->save($account, ['password' => ''])->assertSessionHasNoErrors();
        $this->assertSame(1, $this->sessionsOf($account), 'حفظُ هاتفٍ أو كلمةٍ فارغة («أبقِها») أخرجه');
        $this->assertSame('kept', $this->rememberOf($account));

        $disabled = $this->user($this->shop, 'sales', ['products'], 'معطل');
        DB::table('users')->where('id', $disabled->id)->update(['remember_token' => 'kept-too']);
        $this->actingAs($this->owner)->post(route('admin.employees.toggle', $disabled->id))->assertSessionHasNoErrors();
        $this->assertSame('نشط', $disabled->fresh()->status);
        $this->assertSame('kept-too', $this->rememberOf($disabled), 'إعادةُ التفعيل بدّلت الرمز — لا يلزم');
    }

    /* ═══ ٣ · الجهازُ القديم بـ«تذكّرني» وحدها: كان يعود بعد التفعيل، ولم يعد ═══ */

    public function test_an_old_device_holding_only_its_remember_cookie_does_not_come_back_after_a_disable(): void
    {
        $account = $this->user($this->shop, 'sales', ['products', 'orders']);
        DB::table('users')->where('id', $account->id)->update(['remember_token' => 'device-token']);

        // ضابط: الكعكةُ كما بنيناها تُدخل فعلًا — وإلّا فالاختبارُ أعمى
        $this->assertTrue($this->deviceComesBack($this->recaller($account)), 'كعكةُ «تذكّرني» المبنيّة لا تُدخل — الاختبار لا يرى');

        $cookie = $this->recaller($account);
        $this->actingAs($this->owner)->post(route('admin.employees.toggle', $account->id));
        $this->actingAs($this->owner)->post(route('admin.employees.toggle', $account->id));
        $this->assertSame('نشط', $account->fresh()->status);

        $this->assertFalse($this->deviceComesBack($cookie), 'الجهازُ القديم عاد بعد التعطيل والتفعيل بلا كلمة مرور');
    }

    public function test_an_old_device_does_not_come_back_after_the_owner_resets_the_password(): void
    {
        $account = $this->user($this->shop, 'sales', ['products', 'orders']);
        DB::table('users')->where('id', $account->id)->update(['remember_token' => 'device-token']);
        $cookie = $this->recaller($account);

        $this->actingAs($this->owner)->post(route('admin.employees.resetPassword', $account->id));

        $this->assertFalse($this->deviceComesBack($cookie), 'من عرف الكلمةَ القديمة بقي داخلًا بـ«تذكّرني»');
    }

    /* ═══ ٤ · متجرٌ آخر لا يُخرج موظفي غيره، والمحرِّرُ لا يُخرج نفسه ═══ */

    public function test_another_shop_cannot_sign_out_our_staff_and_an_editor_never_signs_out_himself(): void
    {
        $account = $this->user($this->shop, 'sales', ['products']);
        DB::table('users')->where('id', $account->id)->update(['remember_token' => 'ours']);
        $this->openSession($account, 'ours-phone');

        $other = $this->business('متجر آخر');
        $intruder = $this->user($other, 'admin', null);
        $this->actingAs($intruder)->post(route('admin.employees.toggle', $account->id));
        $this->actingAs($intruder)->post(route('admin.employees.resetPassword', $account->id));

        $this->assertSame('نشط', $account->fresh()->status);
        $this->assertSame(1, $this->sessionsOf($account), 'متجرٌ آخر أخرج موظفنا');
        $this->assertSame('ours', $this->rememberOf($account));

        // يغيّر كلمةَ مروره من شاشة الموظف: لا يُخرج نفسه من الجهاز الذي يعمل عليه، وتُغلق أجهزتُه الأخرى (`PasswordPolicy`)
        $this->openSession($this->owner, 'owner-desk');
        DB::table('users')->where('id', $this->owner->id)->update(['remember_token' => 'mine']);
        $this->save($this->owner, ['password' => 'new-pass-word-9']);
        $this->assertAuthenticatedAs($this->owner);
        $this->get(route('admin.employees.show', $this->owner->id))->assertOk();
        $this->assertFalse(DB::table('sessions')->where('id', 'owner-desk')->exists(), 'جهازٌ آخر بقي داخلًا بالكلمة القديمة');
        $this->assertNotSame('mine', $this->rememberOf($this->owner));
    }
}
