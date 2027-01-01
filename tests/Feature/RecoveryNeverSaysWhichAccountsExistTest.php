<?php

namespace Tests\Feature;

use App\Mail\RecoveryOtpMail;
use App\Models\Branch;
use App\Models\Business;
use App\Models\PasswordRecoveryChallenge;
use App\Models\User;
use App\Support\RecoveryOtp;
use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * ═══ شاشةٌ عامّة لا تقول أيُّ الحسابات موجود ═══
 *
 * نصُّ الجواب كان واحدًا، وما حوله يفرّق: الحسابُ القابل للاستعادة يُحوَّل إلى شاشة الرمز وفيها بريدُه
 * مُقنَّعًا، وغيرُه يعود إلى مكانه؛ والبريدُ يُرسَل داخل الطلب، فالحسابُ الموجود أبطأ — وعطلُ البريد
 * يردّ 500 للموجود وحده. فيُقارَن هنا كلُّ ما يراه الطالب في كلّ خطوة، لا النصُّ وحده.
 */
class RecoveryNeverSaysWhichAccountsExistTest extends TestCase
{
    use RefreshDatabase;

    private const REAL = 'ward@abaadapp.om';

    private const NOBODY = 'nobody@abaadapp.om';

    protected function setUp(): void
    {
        parent::setUp();

        config(['auth.recovery_by_mail' => true]); // البابُ مقفلٌ بقرار المالك (`PasswordPolicy`)؛ وهنا يُفحص الكودُ خلفه
        config(['mail.default' => 'smtp', 'mail.mailers.smtp' => ['transport' => 'array', 'host' => 'smtp.example.test']]);
        $this->account(self::REAL, ['recovery_email' => 'owner@example.test', 'recovery_email_verified_at' => now()]);
        $this->account('pending@abaadapp.om', ['recovery_email' => 'pending@example.test']);
        $this->account('bare@abaadapp.om');
        $this->account('suspended@abaadapp.om', ['status' => 'موقوف', 'recovery_email' => 's@example.test', 'recovery_email_verified_at' => now()]);
    }

    private function account(string $login, array $more = []): User
    {
        $shop = Business::create(['name' => $login, 'type' => 'محل ورود', 'status' => 'نشط', 'email' => 'shop@example.test']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $user = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $login, 'password' => 'old-password', 'role' => 'admin', 'status' => 'نشط']);
        $user->forceFill($more)->save();

        return $user;
    }

    /** ما يراه الطالب من ردٍّ: حالتُه ووجهتُه ورسالتُه وأخطاؤه — والرمزُ المبهم يُطوى لأنّه عشوائيٌّ في كلّ حال */
    private function seen(TestResponse $r): array
    {
        if ($r->getStatusCode() >= 500) {
            return [$r->getStatusCode()];
        }

        $session = $r->getSession();
        $errors = $session?->get('errors');

        return [
            $r->getStatusCode(),
            preg_replace('#[A-Za-z0-9]{48}#', '{token}', (string) $r->headers->get('Location')),
            $session?->get('status'),
            json_encode(is_array($errors) ? $errors : $errors?->getMessages(), JSON_UNESCAPED_UNICODE),
        ];
    }

    private function tokenOf(TestResponse $r): string
    {
        $this->assertMatchesRegularExpression('#/recovery/verify/[A-Za-z0-9]{48}$#', (string) $r->headers->get('Location'), 'كلُّ طلبٍ يُحوَّل إلى شاشة الرمز');

        return basename((string) $r->headers->get('Location'));
    }

    private function screen(string $token): array
    {
        $r = $this->get(route('recovery.verify', ['challenge' => $token]));
        $props = $r->getStatusCode() === 200 ? $r->viewData('page')['props'] : [];

        return [$r->getStatusCode(), collect($props)->only(['masked', 'cooldown', 'year'])->all(), array_key_exists('challenge', $props)];
    }

    /** كلُّ حالٍ تُجيب كالعدم: البدايةُ، والشاشةُ، والرمزُ الخاطئ حتى بعد إبطاله، وإعادةُ الإرسال */
    public function test_every_step_looks_the_same_whoever_is_asked_for(): void
    {
        // تمشي الساعةُ هنا نحو ساعتين ونصف، والشاشةُ تقول السنة: في آخر ليلةٍ منها كان يقارن سنةً بالتي بعدها
        $this->travelTo('2026-06-15 12:00:00');
        $walk = function (string $login): array {
            $start = $this->post(route('recovery.start'), ['email' => $login]);
            $out = ['start' => $this->seen($start)];
            $token = $this->tokenOf($start);
            $out['screen'] = $this->screen($token);
            for ($i = 1; $i <= 6; $i++) {
                $out["wrong $i"] = $this->seen($this->post(route('recovery.check'), ['challenge' => $token, 'code' => '000000']));
            }
            $soon = $this->seen($this->post(route('recovery.resend'), ['challenge' => $token]));
            $soon[3] = preg_replace('/\d+/', '{n}', (string) $soon[3]);
            $out['resend too soon'] = $soon;
            $this->travel(61)->seconds();
            $out['resend'] = $this->seen($this->post(route('recovery.resend'), ['challenge' => $token]));
            $out['screen again'] = $this->screen($token);
            $this->travel(31)->minutes();
            $out['expired screen'] = $this->screen($token);
            $out['expired check'] = $this->seen($this->post(route('recovery.check'), ['challenge' => $token, 'code' => '000000']));
            $out['expired resend'] = $this->seen($this->post(route('recovery.resend'), ['challenge' => $token]));

            return $out;
        };

        $nobody = $walk(self::NOBODY);
        foreach ([self::REAL, 'pending@abaadapp.om', 'bare@abaadapp.om', 'suspended@abaadapp.om'] as $login) {
            $this->assertSame($nobody, $walk($login), 'فرقٌ يدلّ على الحساب: '.$login);
        }
    }

    /** البدءُ ثانيةً يُنهي الأوّل — للموجود ولغيره، وإلّا دلّ موتُ الأوّل على الوجود */
    public function test_a_second_start_ends_the_first_for_everyone(): void
    {
        foreach ([self::REAL, self::NOBODY] as $login) {
            $first = $this->tokenOf($this->post(route('recovery.start'), ['email' => $login]));
            $second = $this->tokenOf($this->post(route('recovery.start'), ['email' => $login]));

            $this->assertSame(302, $this->screen($first)[0], $login);
            $this->assertSame(200, $this->screen($second)[0], $login);
        }
    }

    /** البريدُ والبصمةُ البطيئة بعد أن يُردّ الجواب: فلا يُقاس وجودُ الحساب بزمنه */
    public function test_nothing_is_sent_before_the_answer_is_ready(): void
    {
        $answered = false;
        $sent = [];
        Event::listen(RequestHandled::class, function () use (&$answered) {
            $answered = true;
        });
        Event::listen(MessageSending::class, function () use (&$answered, &$sent) {
            $sent[] = $answered;
        });

        $token = $this->tokenOf($this->post(route('recovery.start'), ['email' => self::REAL]));
        $answered = false;
        $this->travel(61)->seconds();
        $this->post(route('recovery.resend'), ['challenge' => $token]);
        $answered = false;
        $this->post(route('password.email'), ['email' => self::REAL]);

        $this->assertSame([true, true, true], $sent, 'رسالةٌ خرجت داخل الطلب: زمنُه يقول إنّ الحساب موجود');
    }

    /** وعطلُ البريد لا يردّ 500 للموجود وحده */
    public function test_a_broken_mailer_answers_alike(): void
    {
        config(['mail.mailers.smtp' => ['transport' => 'smtp', 'host' => '127.0.0.1', 'port' => 1, 'timeout' => 1]]);
        Mail::purge('smtp');

        foreach (['password.email', 'recovery.start'] as $door) {
            $this->assertSame(
                $this->seen($this->post(route($door), ['email' => self::NOBODY])),
                $this->seen($this->post(route($door), ['email' => self::REAL])),
                $door,
            );
        }
    }

    /** وصاحبُ الحساب ما زال يستعيده: رمزُه يصله ويُقبل، ثمّ لا يعود بابُه مفتوحًا */
    public function test_the_owner_still_gets_in(): void
    {
        Mail::fake();
        $token = $this->tokenOf($this->post(route('recovery.start'), ['email' => ' WARD@abaadapp.om ']));
        $code = null;
        Mail::assertSent(RecoveryOtpMail::class, function ($mail) use (&$code) {
            $code = $mail->code;

            return $mail->hasTo('owner@example.test');
        });

        $this->post(route('recovery.check'), ['challenge' => $token, 'code' => $code])->assertRedirect(route('recovery.password', ['challenge' => $token]));
        $this->post(route('recovery.password.store'), ['challenge' => $token, 'password' => 'new-password-9', 'password_confirmation' => 'new-password-9'])
            ->assertRedirect(route('login'));
        $this->post('/login', ['email' => self::REAL, 'password' => 'new-password-9']);
        $this->assertAuthenticated();
        $this->assertNotNull(PasswordRecoveryChallenge::where('token', RecoveryOtp::fingerprint($token))->value('used_at'));
        auth()->logout();
        $this->assertSame(302, $this->screen($token)[0]);
    }
}
