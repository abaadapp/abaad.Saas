<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\User;
use App\Support\Billing;
use App\Support\Tenancy;
use App\Support\UserSessions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

/**
 * أمان: الممنوعُ لا يبدّل مفتاحَ دخوله من جلسةٍ بقيت حيّة.
 *
 * كان `/profile` خلف `auth` وحدها: موقوفٌ أو محذوفٌ أو مَن عُطّل متجرُه يُردّ من كلّ شاشة، وبابُ ملفّه
 * مفتوح — فيبدّل بريدَ دخوله وكلمةَ مروره، ويعود بهما حين يُرفع الإيقاف. صار يسأل `tenant:hard`.
 *
 * ولا يتأثّر: النشطُ، ومنتهي الاشتراك (محجوزٌ لا مطرود)، والصيانة، وجلسةُ الدعم السليمة.
 */
class ABlockedAccountCannotRewriteItsOwnLoginTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'secret-pass-1';

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->withoutVite();
    }

    private function user(?Business $shop, string $role = 'admin'): User
    {
        $mail = 'b'.(++$this->seq);

        return User::create(['business_id' => $shop?->id, 'name' => $mail, 'email' => $mail.'@abaad.om', 'password' => self::PASSWORD, 'role' => $role, 'status' => 'نشط', 'job_title' => 'x']);
    }

    private function shop(array $more = []): Business
    {
        return Business::create($more + ['name' => 'متجر '.(++$this->seq), 'type' => 'عام', 'status' => 'نشط']);
    }

    private function moved(string $email): array
    {
        return ['name' => 'اسم جديد', 'email' => $email, 'phone' => '91112222', 'current_password' => self::PASSWORD, 'password' => 'another-pass-2', 'password_confirmation' => 'another-pass-2'];
    }

    private function assertUntouched(User $user): void
    {
        $now = User::withTrashed()->findOrFail($user->id);
        $this->assertSame([$user->name, $user->email, $user->phone], [$now->name, $now->email, $now->phone]);
        $this->assertTrue(Hash::check(self::PASSWORD, $now->password));
    }

    /** @return array<string, array{0: callable(self): User, 1: string}> */
    public static function blocked(): array
    {
        $as = fn (string $role, callable $block) => function (self $t) use ($role, $block): User {
            $user = $t->user($role === 'super_admin' ? null : $t->shop(), $role);
            $block($user);

            return $user;
        };
        $suspend = fn (string $word) => fn (User $u) => $u->forceFill(['status' => $word])->save();

        return [
            'صاحبُ نشاطٍ موقوف' => [$as('admin', $suspend('موقوف')), Tenancy::USER_SUSPENDED],
            'موظّفٌ معطَّل' => [$as('manager', $suspend('معطل')), Tenancy::USER_SUSPENDED],
            'كاشيرٌ معطَّل' => [$as('cashier', $suspend('معطّل')), Tenancy::USER_SUSPENDED],
            'مديرُ منصّةٍ موقوف' => [$as('super_admin', $suspend('موقوف')), Tenancy::USER_SUSPENDED],
            'محذوف' => [$as('admin', fn (User $u) => $u->delete()), Tenancy::USER_REMOVED],
            'متجرُه معطَّل' => [$as('admin', fn (User $u) => $u->business->update(['status' => 'معطل'])), Tenancy::BUSINESS_DISABLED],
            'متجرُه بانتظار السداد' => [$as('admin', fn (User $u) => $u->business->update(['status' => Business::AWAITING_PAYMENT])), Tenancy::AWAITING_PAYMENT],
        ];
    }

    #[DataProvider('blocked')]
    public function test_a_blocked_account_is_put_out_and_nothing_is_written(callable $make, string $reason): void
    {
        $user = $make($this);
        $message = Tenancy::message($reason);

        $this->actingAs(User::withTrashed()->find($user->id))
            ->put(route('profile.update'), $this->moved('mine@abaad.om'))
            ->assertRedirect(route('login'))->assertSessionHasErrors(['email' => $message]);
        $this->assertGuest();
        $this->assertUntouched($user);

        $this->actingAs(User::withTrashed()->find($user->id))
            ->putJson(route('profile.update'), $this->moved('mine@abaad.om'))
            ->assertForbidden()->assertJson(['ok' => false, 'blocked' => $reason, 'message' => $message]);
        $this->assertGuest();
        $this->assertUntouched($user);

        $this->actingAs(User::withTrashed()->find($user->id))
            ->get(route('profile.edit'))->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_an_active_account_still_edits_its_profile(): void
    {
        $user = $this->user($this->shop());

        $this->actingAs($user)->get(route('profile.edit'))->assertOk();
        $this->actingAs($user)->put(route('profile.update'), $this->moved('mine@abaad.om'))->assertSessionHasNoErrors();
        $this->assertSame('mine@abaad.om', $user->fresh()->email);
        $this->assertTrue(Hash::check('another-pass-2', $user->fresh()->password));
        $this->assertAuthenticated();
    }

    /** محجوزٌ لا مطرود: من انتهى اشتراكُه يحفظ كلمةَ مروره، وأبوابُ العمل وحدها تُحيله إلى صفحة التجديد */
    public function test_an_expired_subscription_keeps_its_profile(): void
    {
        $user = $this->user($this->shop(['ends_at' => now()->subDays(60)]));
        $this->assertSame(Tenancy::SUBSCRIPTION_EXPIRED, Tenancy::blockReason($user));

        $this->actingAs($user)->get(route('admin.dashboard'))->assertRedirect(route('subscription.expired'));
        $this->actingAs($user)->get(route('profile.edit'))->assertOk();
        $this->actingAs($user)->put(route('profile.update'), $this->moved('mine@abaad.om'))->assertSessionHasNoErrors();
        $this->assertSame('mine@abaad.om', $user->fresh()->email);
    }

    /**
     * والتجديدُ لا يتعطّل: المنصّةُ تصدر الفاتورة وتسجّل سدادها والمتجرُ ممنوع، فيعود صاحبُه إلى عمله وملفّه.
     * المنتهي يبقى داخلًا وصفحةُ التجديد مفتوحةٌ له؛ والمنتظرُ سدادَه يدخل من جديد بكلمته نفسِها.
     */
    #[TestWith([['ends_at' => '2020-01-01'], false])]
    #[TestWith([['status' => Business::AWAITING_PAYMENT], true])]
    public function test_renewing_the_subscription_opens_the_shop_again(array $held, bool $putOut): void
    {
        $plan = Plan::create(['name' => 'باقة', 'monthly_price' => 10, 'yearly_price' => 100]);
        $user = $this->user($this->shop($held + ['plan_id' => $plan->id]));
        $login = fn () => $this->post(route('login.attempt'), ['email' => $user->email, 'password' => self::PASSWORD]);

        if ($putOut) {
            $this->actingAs($user)->get(route('profile.edit'))->assertRedirect(route('login'));
            $login()->assertSessionHasErrors('email');
            $this->assertGuest();
        } else {
            $login()->assertSessionHasNoErrors();
            $this->get(route('admin.dashboard'))->assertRedirect(route('subscription.expired'));
            $this->get(route('subscription.expired'))->assertOk();
        }

        Billing::markPaid(Billing::renew($user->business->fresh(), 'monthly')['invoice']);
        $this->assertNull(Tenancy::blockReason($user->fresh()));

        if ($putOut) {
            $login()->assertSessionHasNoErrors();
        }
        auth()->forgetGuards();
        $this->get(route('admin.dashboard'))->assertOk();
        $this->get(route('profile.edit'))->assertOk();
        $this->put(route('profile.update'), $this->moved('mine@abaad.om'))->assertSessionHasNoErrors();
        $this->assertSame('mine@abaad.om', $user->fresh()->email);
    }

    public function test_maintenance_does_not_close_the_profile(): void
    {
        Setting::create(['business_id' => null, 'key' => 'maintenance_mode', 'value' => '1']);

        $this->actingAs($this->user($this->shop()))->get(route('profile.edit'))->assertOk();
    }

    /** جلسةُ دعمٍ سليمة، في حسابٍ نشطٍ أو موقوف: تُقرأ ولا تُعدَّل، وسطرُها في السجلّ واحدٌ من المتحكّم كما كان */
    #[TestWith(['نشط'])]
    #[TestWith(['موقوف'])]
    public function test_a_sound_support_session_reads_the_profile_and_changes_nothing(string $status): void
    {
        $admin = $this->user(null, 'super_admin');
        $user = $this->user($this->shop());
        $user->forceFill(['status' => $status])->save();
        $support = ['impersonator_id' => $admin->id, 'impersonator_name' => $admin->name, 'impersonator_fp' => UserSessions::supportFingerprint($admin)];

        $this->actingAs($user)->withSession($support)->get(route('profile.edit'))->assertOk();
        $this->actingAs($user)->withSession($support)->from('/profile')->put(route('profile.update'), $this->moved('mine@abaad.om'))->assertRedirect('/profile');
        $this->assertAuthenticated();
        $this->assertUntouched($user);
        $this->assertSame(['طلب عبر الدعم: PUT profile.update → مرفوض (الملف الشخصي لصاحبه)'], ActivityLog::pluck('description')->all());
    }

    /** ومن أُوقف وهو داخلٌ باسم غيره يخرج من هذا الباب أيضًا */
    public function test_a_support_session_of_a_suspended_admin_ends_here_too(): void
    {
        $admin = $this->user(null, 'super_admin');
        $support = ['impersonator_id' => $admin->id, 'impersonator_name' => $admin->name, 'impersonator_fp' => UserSessions::supportFingerprint($admin)];
        $admin->forceFill(['status' => 'موقوف'])->save();
        $user = $this->user($this->shop());

        $this->actingAs($user)->withSession($support)->get(route('profile.edit'))->assertRedirect(route('login'));
        $this->assertGuest();
    }
}
