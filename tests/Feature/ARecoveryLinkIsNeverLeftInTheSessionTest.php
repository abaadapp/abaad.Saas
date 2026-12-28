<?php

namespace Tests\Feature;

use App\Http\Middleware\KeepSecretsOutOfTheSession;
use App\Mail\RecoveryOtpMail;
use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/**
 * رمزُ استعادة الحساب لا يُكتب في جدول `sessions` — لا عنوانَ صفحةٍ سابقة ولا مدخلَ نموذجٍ رُدّ ولا وميضًا.
 *
 * وتُقرأ الجلسةُ من صفّها في القاعدة كما هي مخزَّنة، لا من `session()` وحدها.
 */
class ARecoveryLinkIsNeverLeftInTheSessionTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        config(['auth.recovery_by_mail' => true]); // البابُ مقفلٌ بقرار المالك (`PasswordPolicy`)؛ وهنا يُفحص الكودُ خلفه
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.test', 'session.driver' => 'database']);
        Mail::fake();
        // الجلسةُ في القاعدة كالإنتاج — ومن بُني قبل هذا السطر يُعاد بناؤه عليها
        $this->app->make('session')->forgetDrivers();
        foreach (['session.store', 'redirect', 'auth'] as $made) {
            $this->app->forgetInstance($made);
        }

        $shop = Business::create(['name' => 'محل ورد', 'type' => 'محل ورود', 'status' => 'نشط']);
        $this->owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => 'ward@abaadapp.om', 'password' => bcrypt('old-password'),
            'role' => 'admin', 'status' => 'نشط', 'recovery_email' => 'owner@example.test', 'recovery_email_verified_at' => now(),
        ]);
    }

    private function assertNowhere(string ...$secrets): void
    {
        $rows = DB::table('sessions')->pluck('payload');
        $this->assertNotEmpty($rows, 'لم تُكتب جلسةٌ في القاعدة — الاختبارُ لا يقيس شيئًا');
        foreach ($secrets as $secret) {
            foreach ($rows as $payload) {
                $this->assertStringNotContainsString($secret, (string) base64_decode($payload), 'رمزٌ صالحٌ مكتوبٌ نصًّا في صفّ الجلسة');
            }
            $this->assertStringNotContainsString($secret, (string) json_encode(session()->all(), JSON_UNESCAPED_SLASHES));
        }
    }

    private function challenge(): string
    {
        $to = (string) $this->post(route('recovery.start'), ['email' => $this->owner->email])->headers->get('Location');

        return basename(parse_url($to, PHP_URL_PATH));
    }

    private function code(): string
    {
        return (string) Mail::sent(RecoveryOtpMail::class)->last()->code;
    }

    // ───── رابطُ الرسالة ─────

    public function test_opening_a_reset_link_leaves_neither_its_token_nor_its_email(): void
    {
        $token = Password::broker()->createToken($this->owner);
        $this->get(route('password.reset', ['token' => $token, 'email' => $this->owner->email]))->assertOk();

        $this->assertNowhere($token, 'ward@abaadapp.om', rawurlencode('ward@abaadapp.om'));
    }

    public function test_a_refused_new_password_returns_to_its_form_and_leaves_no_token(): void
    {
        $token = Password::broker()->createToken($this->owner);
        $page = route('password.reset', ['token' => $token, 'email' => $this->owner->email]);
        $this->get($page);
        $short = ['token' => $token, 'email' => $this->owner->email, 'password' => 'abc', 'password_confirmation' => 'abc'];

        $this->post(route('password.update'), $short, ['Referer' => $page])->assertRedirect($page)->assertSessionHasErrors('password');
        $this->assertNowhere($token);

        // وبلا `Referer`: بابٌ يبدأ منه، لا الصفحةُ الرئيسيّة
        $this->get($page);
        $this->post(route('password.update'), $short)->assertRedirect(route('login'))->assertSessionHasErrors('password');
        $this->assertNowhere($token);

        // والرابطُ ما زال يعمل
        $this->post(route('password.update'), ['password' => 'new-password-9', 'password_confirmation' => 'new-password-9'] + $short)->assertRedirect(route('login'));
        $this->assertTrue(Hash::check('new-password-9', $this->owner->fresh()->password));
    }

    // ───── رمزُ التحقّق ─────

    public function test_the_whole_recovery_leaves_no_challenge_at_any_step(): void
    {
        $challenge = $this->challenge();
        $this->assertNowhere($challenge);

        $verify = route('recovery.verify', ['challenge' => $challenge]);
        $this->get($verify)->assertOk();
        $this->assertNowhere($challenge);

        $this->post(route('recovery.check'), ['challenge' => $challenge, 'code' => '000000'], ['Referer' => $verify])->assertRedirect($verify)->assertSessionHasErrors('code');
        $this->assertNowhere($challenge);
        $this->assertSame('000000', session()->getOldInput('code'), 'وما ليس سرًّا يعود');

        $this->post(route('recovery.resend'), ['challenge' => $challenge], ['Referer' => $verify])->assertRedirect($verify);
        $this->assertNowhere($challenge);

        $password = route('recovery.password', ['challenge' => $challenge]);
        $this->post(route('recovery.check'), ['challenge' => $challenge, 'code' => $this->code()])->assertRedirect($password);
        $this->get($password)->assertOk();
        $this->assertNowhere($challenge);

        $this->post(route('recovery.password.store'), ['challenge' => $challenge, 'password' => 'abc', 'password_confirmation' => 'abc'], ['Referer' => $password])
            ->assertRedirect($password)->assertSessionHasErrors('password');
        $this->assertNowhere($challenge);

        $this->post(route('recovery.password.store'), ['challenge' => $challenge, 'password' => 'new-password-9', 'password_confirmation' => 'new-password-9'])
            ->assertRedirect(route('login'));
        $this->assertTrue(Hash::check('new-password-9', $this->owner->fresh()->password));
        $this->assertNowhere($challenge);
    }

    public function test_a_recovery_email_set_in_settings_leaves_no_challenge(): void
    {
        $this->actingAs($this->owner)->post(route('admin.settings.recovery.start'), ['recovery_email' => 'new@example.test', 'current_password' => 'old-password'])
            ->assertSessionHasNoErrors();
        $token = (string) DB::table('password_recovery_challenges')->latest('id')->value('token');
        $this->assertNotSame('', $token);
        $this->assertNowhere($token);
        $this->assertNull(session('recovery_challenge'));

        $this->post(route('admin.settings.recovery.confirm'), ['code' => $this->code()])->assertSessionHasNoErrors();
        $this->assertSame('new@example.test', $this->owner->fresh()->recovery_email);
    }

    // ───── وما سواها كما كان ─────

    public function test_every_other_page_is_still_remembered(): void
    {
        $this->get(route('password.request'))->assertOk();
        $this->assertSame(route('password.request'), session()->previousUrl());

        $this->get(route('password.reset', ['token' => str_repeat('a', 64)]))->assertOk();
        $this->assertSame(route('login'), session()->previousUrl());
        $this->assertSame('login', session()->previousRoute());

        $this->get(route('password.request').'?x=1')->assertOk();
        $this->assertSame(route('password.request').'?x=1', session()->previousUrl());
    }

    /** الحارس: صفحةُ استعادةٍ جديدةٌ رمزُها في مسارها تُضاف إلى القائمة */
    public function test_every_recovery_page_with_a_secret_in_its_address_is_listed(): void
    {
        $found = collect(Route::getRoutes()->getRoutes())
            ->filter(fn ($r) => in_array('GET', $r->methods(), true) && preg_match('/^(password|recovery)\./', (string) $r->getName()) && $r->parameterNames() !== [])
            ->map->getName()->sort()->values()->all();

        $this->assertSame(collect(KeepSecretsOutOfTheSession::ROUTES)->sort()->values()->all(), $found);
    }
}
