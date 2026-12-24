<?php

namespace Tests\Feature;

use App\Models\PasswordRecoveryChallenge;
use App\Models\PasswordRecoveryOtp;
use App\Models\User;
use App\Support\RecoveryOtp;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * خمسُ محاولاتٍ لا خمسون: السؤالُ «أبقي محاولة؟» وعدُّها جملةٌ واحدة في القاعدة.
 *
 * كان الحدُّ يُقرأ من صفٍّ حُمّل قبل العدّ، فطلباتٌ تصل معًا تقرأ كلُّها العددَ القديم وتمرّ جميعًا.
 * والسباقُ بعمليّاتٍ حقيقيّة في `ARecoveryCodeIsTriedFiveTimesWhateverArrivesTogetherTest`.
 */
class ARecoveryCodeIsTriedFiveTimesTest extends TestCase
{
    use RefreshDatabase;

    private PasswordRecoveryChallenge $challenge;

    private string $code;

    protected function setUp(): void
    {
        parent::setUp();
        $user = User::create(['name' => 'المالك', 'email' => 'owner@example.test', 'password' => 'old-password', 'role' => 'admin', 'status' => 'نشط']);
        $this->challenge = RecoveryOtp::openChallenge($user);
        $this->code = RecoveryOtp::issue($this->challenge, PasswordRecoveryOtp::PURPOSE_PASSWORD_RESET, 'owner@example.test');
    }

    private function row(): PasswordRecoveryOtp
    {
        return PasswordRecoveryOtp::where('challenge_id', $this->challenge->id)->firstOrFail();
    }

    private function wrong(): string
    {
        return $this->code === '111111' ? '222222' : '111111';
    }

    /** ثمانيةُ طلباتٍ قرأت الصفَّ قبل أن يعدّ أيٌّ منها: خمسةٌ تُقارَن، والسادسُ مرفوضٌ ولو صحّ رمزُه */
    public function test_a_code_read_before_the_limit_does_not_pass_after_it(): void
    {
        $together = array_map(fn () => $this->row(), range(1, 8));

        foreach (array_slice($together, 0, 5) as $otp) {
            $this->assertFalse(RecoveryOtp::check($otp, $this->wrong()));
        }

        $this->assertFalse(RecoveryOtp::check($together[5], $this->code), 'محاولةٌ سادسةٌ قُبلت');
        $this->assertSame(5, $this->row()->attempts);
        $this->assertNotNull($this->row()->used_at);
        $this->assertNull($this->row()->verified_at);
    }

    /** والرمزُ الصحيح مرّتين معًا يُقبل مرّة */
    public function test_a_right_code_sent_twice_together_opens_once(): void
    {
        [$a, $b] = [$this->row(), $this->row()];

        $this->assertTrue(RecoveryOtp::check($a, $this->code));
        $this->assertFalse(RecoveryOtp::check($b, $this->code));
    }

    /** والمحاولةُ الخامسة الصحيحة ما زالت تُقبل: الحدُّ خمسٌ لا أربع */
    public function test_the_fifth_try_may_still_be_the_right_one(): void
    {
        foreach (range(1, 4) as $i) {
            RecoveryOtp::check($this->row(), $this->wrong());
        }

        $this->assertTrue(RecoveryOtp::check($this->row(), $this->code));
    }
}
