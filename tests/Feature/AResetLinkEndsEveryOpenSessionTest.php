<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\UserSessions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

/**
 * من غيّر كلمتَه برابط الاستعادة أُخرج كلُّ من كان داخلًا بها.
 *
 * الشيفرةُ كانت تقول ذلك في تعليقها ولا تفعله: يتبدّل رمزُ «تذكّرني» وتبقى الجلسةُ المفتوحة على جهازٍ
 * ضاع أو أخذه غيرُه — بخلاف الاستعادة برمز التحقّق. فصار البابان بدالّةٍ واحدة (`UserSessions::end`).
 */
class AResetLinkEndsEveryOpenSessionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // البابُ مقفلٌ بقرار المالك (`PasswordPolicy`)؛ وهنا يُفحص الكودُ خلفه
        config(['auth.recovery_by_mail' => true, 'mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.test']);
        config(['session.driver' => 'database']);
    }

    private function user(string $email, string $role = 'admin', ?int $shop = null): User
    {
        return User::create(['business_id' => $shop, 'name' => $email, 'email' => $email, 'password' => 'old-password', 'role' => $role, 'status' => 'نشط']);
    }

    private function opened(string $id, ?int $user, array $data = []): void
    {
        $payload = config('session.serialization') === 'json' ? json_encode($data) : serialize($data);
        DB::table('sessions')->insert(['id' => $id, 'user_id' => $user, 'ip_address' => '1.1.1.1', 'user_agent' => 'x', 'payload' => base64_encode($payload), 'last_activity' => time()]);
    }

    private function open(): array
    {
        return DB::table('sessions')->whereIn('id', ['phone', 'laptop', 'colleague', 'visitor', 'support'])->orderBy('id')->pluck('id')->all();
    }

    private function reset(User $user, string $token)
    {
        return $this->post(route('password.update'), ['token' => $token, 'email' => $user->email, 'password' => 'new-password-9', 'password_confirmation' => 'new-password-9']);
    }

    public function test_the_link_ends_the_owners_sessions_and_nobody_elses(): void
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'محل ورود', 'status' => 'نشط']);
        [$owner, $colleague] = [$this->user('owner@example.test', shop: $shop->id), $this->user('colleague@example.test', 'cashier', $shop->id)];
        $owner->forceFill(['remember_token' => 'old-remember'])->save();
        $this->opened('phone', $owner->id);
        $this->opened('laptop', $owner->id);
        $this->opened('colleague', $colleague->id);
        $this->opened('visitor', null);

        $this->reset($owner, Password::broker()->createToken($owner))->assertRedirect(route('login'));

        $this->assertSame(['colleague', 'visitor'], $this->open());
        $this->assertNotSame('old-remember', $owner->fresh()->remember_token);
    }

    /** ورابطٌ مزوَّرٌ لا يُخرج أحدًا */
    public function test_a_refused_link_ends_nothing(): void
    {
        $owner = $this->user('owner@example.test');
        $this->opened('phone', $owner->id);

        $this->reset($owner, 'forged')->assertSessionHasErrors('email');

        $this->assertSame(['phone'], $this->open());
    }

    /** ومديرُ المنصّة تسقط معه جلساتُ الدعم التي فتحها باسم غيره — وصفوفُها برقمهم لا برقمه */
    public function test_a_platform_admins_support_sessions_end_too(): void
    {
        $admin = $this->user('admin@example.test', 'super_admin');
        $merchant = $this->user('merchant@example.test');
        $before = UserSessions::supportFingerprint($admin->fresh());
        $this->opened('support', $merchant->id, ['impersonator_id' => $admin->id, 'impersonator_fp' => $before]);
        $this->opened('laptop', $merchant->id);

        $this->reset($admin, Password::broker()->createToken($admin));

        $this->assertSame(['laptop'], $this->open());
        $this->assertFalse(UserSessions::supportStillValid($before, $admin->fresh()));
    }
}
