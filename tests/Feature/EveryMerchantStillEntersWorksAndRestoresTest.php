<?php

namespace Tests\Feature;

use App\Mail\PasswordResetMail;
use App\Mail\RecoveryOtpMail;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\SelfSignupOpens;
use Tests\TestCase;

/**
 * التاجرُ القائمُ والجديد كما كانا: يدخلان، وموظّفوهما بصلاحياتهم، والنسخةُ تعود، ثمّ يدخلون ثانيةً بكلماتهم.
 *
 * حارسُ إصلاحات الاستعادة وقائمة الصلاحيات (`RecoveryDoor`، `PermissionList`): ما سُدّ لا يقفل بابًا على صاحبه.
 */
class EveryMerchantStillEntersWorksAndRestoresTest extends TestCase
{
    use RefreshDatabase;
    use SelfSignupOpens;

    private const SECRET = 'abaad2026';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.test']);
        Mail::fake();
    }

    /** @return array<string, array{0: string}> */
    public static function merchants(): array
    {
        return [
            'قائمٌ باسم دخولٍ داخليّ وبريدِ استعادةٍ موثّق' => ['verified'],
            'قائمٌ بلا بريد استعادة' => ['bare'],
            'قائمٌ يدخل ببريده' => ['own-mail'],
            'جديدٌ سجّل بنفسه' => ['signed-up'],
        ];
    }

    private function owner(string $kind): User
    {
        if ($kind === 'signed-up') {
            RateLimiter::clear('signup:127.0.0.1');
            Plan::create(['name' => 'الباقة الأساسية', 'code' => Plan::CODE_BASIC, 'monthly_price' => 9.9, 'yearly_price' => 99]);
            $this->openSelfSignup();
            $this->post(route('register.store'), [
                'name' => 'تاجر جديد', 'phone' => '+96891112222', 'type' => 'محل ورود', 'shop' => 'New Flowers',
                'email' => 'new@shop.example', 'password' => self::SECRET,
            ])->assertRedirect(route('admin.setup.index'));
            $this->leave();

            return User::where('email', 'new@shop.example')->sole();
        }

        $shop = Business::create(['name' => 'متجر قائم', 'type' => 'محل ورود', 'status' => 'نشط', 'email' => 'shop@example.test', 'ends_at' => now()->addYear()]);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'role' => 'admin', 'status' => 'نشط', 'password' => self::SECRET,
            'email' => $kind === 'own-mail' ? 'owner@example.test' : 'ward@abaadapp.om',
        ]);
        if ($kind === 'verified') {
            $owner->forceFill(['recovery_email' => 'owner@example.test', 'recovery_email_verified_at' => now()])->save();
        }

        return $owner;
    }

    private function staff(User $owner, string $email, string $role, ?array $list): User
    {
        $user = User::create(['business_id' => $owner->business_id, 'name' => $email, 'email' => $email, 'role' => $role, 'status' => 'نشط', 'password' => self::SECRET]);
        $user->forceFill(['permissions' => $list, 'permissions_known' => $list === null ? null : Permissions::ACTIONS_VERSION])->save();

        return $user;
    }

    private function leave(): void
    {
        auth()->logout();
        $this->flushSession();
    }

    private function enters(string $email, string $password = self::SECRET): bool
    {
        $this->leave();
        $this->post('/login', ['email' => $email, 'password' => $password]);
        $in = auth()->check() && auth()->user()->email === $email;
        $this->leave();

        return $in;
    }

    /** ما يُفتح لكلّ موظّف: أقسامُه وأفعالُه كلُّها */
    private function powers(User $owner): array
    {
        return User::where('business_id', $owner->business_id)->orderBy('id')->get()->mapWithKeys(fn (User $u) => [$u->email => [
            'list' => $u->permissions,
            'sections' => array_values(array_filter(array_keys(Permissions::ROUTES), fn ($s) => $u->allows($s))),
            'actions' => array_values(array_filter(array_keys(Permissions::ACTIONS), fn ($a) => $u->may($a))),
        ]])->all();
    }

    #[DataProvider('merchants')]
    public function test_he_and_his_staff_enter_with_the_same_powers_before_and_after_a_restore(string $kind): void
    {
        $owner = $this->owner($kind);
        $this->staff($owner, 'narrow@example.test', 'manager', ['products', Permissions::STOCK_ADJUST]);
        $this->staff($owner, 'none@example.test', 'manager', []);
        $this->staff($owner, 'by-role@example.test', 'accountant', null);
        $everyone = [$owner->email, 'narrow@example.test', 'none@example.test', 'by-role@example.test'];
        $before = $this->powers($owner);
        $this->assertNotSame($before['by-role@example.test']['sections'], $before['narrow@example.test']['sections']);
        $this->assertSame([], $before['none@example.test']['sections']);
        $this->assertSame([Permissions::STOCK_ADJUST], $before['narrow@example.test']['actions']);
        $this->assertGreaterThan(5, count($before[$owner->email]['actions']));

        foreach ($everyone as $email) {
            $this->assertTrue($this->enters($email), "لا يدخل: {$email}");
            $this->assertFalse($this->enters($email, 'wrong-pass-1'), "دخل بكلمةٍ خاطئة: {$email}");
        }

        $this->actingAs($owner)->post(route('admin.backup.create'))->assertSessionHasNoErrors();
        // وبعد النسخة يُوسَّع موظّفٌ ويُحذف آخر: والاستعادةُ تُعيدهما كما كانا
        User::where('email', 'narrow@example.test')->first()->forceFill(['permissions' => null])->save();
        User::where('email', 'none@example.test')->first()->delete();
        $this->actingAs($owner->fresh())->post(route('admin.backup.latest.restore'), ['confirm' => '1'])->assertSessionHasNoErrors();

        $this->assertSame($before, $this->powers($owner));
        foreach ($everyone as $email) {
            $this->assertTrue($this->enters($email), "لا يدخل بعد الاستعادة: {$email}");
        }
    }

    /** ومن نسي كلمتَه يستعيدها من البابين كما كان — ومن لا بريدَ له يُقال له الجوابُ العامّ ولا يصله شيء */
    #[DataProvider('merchants')]
    public function test_he_recovers_his_password_as_before(string $kind): void
    {
        // البابُ مقفلٌ بقرار المالك (`PasswordPolicy`)؛ وهنا يُفحص الكودُ خلفه
        config(['auth.recovery_by_mail' => true]);
        $owner = $this->owner($kind);
        $token = basename((string) $this->post(route('recovery.start'), ['email' => $owner->email])->headers->get('Location'));

        if ($kind === 'verified') {
            $code = Mail::sent(RecoveryOtpMail::class, fn ($m) => $m->hasTo('owner@example.test'))->sole()->code;
            $this->post(route('recovery.check'), ['challenge' => $token, 'code' => $code])->assertSessionHasNoErrors();
            $this->post(route('recovery.password.store'), ['challenge' => $token, 'password' => 'new-secret-9', 'password_confirmation' => 'new-secret-9'])->assertSessionHasNoErrors();
            $this->assertTrue($this->enters($owner->email, 'new-secret-9'));
            $this->assertFalse($this->enters($owner->email));
        } else {
            Mail::assertNotSent(RecoveryOtpMail::class);
            $this->assertTrue($this->enters($owner->email));
        }

        // والرابطُ إلى بريد المتجر أو بريده
        $this->post(route('password.email'), ['email' => $owner->email])->assertSessionHasNoErrors();
        $link = Mail::sent(PasswordResetMail::class)->sole()->url;
        parse_str((string) parse_url($link, PHP_URL_QUERY), $query);
        $this->post(route('password.update'), [
            'token' => basename((string) parse_url($link, PHP_URL_PATH)), 'email' => $query['email'],
            'password' => 'by-link-2026', 'password_confirmation' => 'by-link-2026',
        ])->assertRedirect(route('login'));
        $this->assertTrue($this->enters($owner->email, 'by-link-2026'));
    }
}
