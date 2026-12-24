<?php

namespace Tests\Feature;

use App\Models\PasswordRecoveryChallenge;
use App\Models\PasswordRecoveryOtp;
use App\Models\User;
use App\Support\RecoveryOtp;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * خمسُ محاولاتٍ لا خمسون: السؤالُ «أبقي محاولة؟» وعدُّها جملةٌ واحدة في القاعدة.
 *
 * كان الحدُّ يُقرأ من صفٍّ حُمّل قبل العدّ، فطلباتٌ تصل معًا تقرأ كلُّها العددَ القديم وتمرّ جميعًا.
 */
class ARecoveryCodeIsTriedFiveTimesWhateverArrivesTogetherTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private PasswordRecoveryChallenge $challenge;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        $user = User::create(['name' => 'المالك', 'email' => 'owner@example.test', 'password' => 'old-password', 'role' => 'admin', 'status' => 'نشط']);
        $this->challenge = RecoveryOtp::openChallenge($user);
        RecoveryOtp::issue($this->challenge, PasswordRecoveryOtp::PURPOSE_PASSWORD_RESET, 'owner@example.test');
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    private function row(): PasswordRecoveryOtp
    {
        return PasswordRecoveryOtp::where('challenge_id', $this->challenge->id)->firstOrFail();
    }

    /** وبعمليّاتٍ حقيقيّة: اثنتا عشرة محاولةً معًا، يُقارَن منها خمس */
    public function test_twelve_guesses_at_once_count_as_five(): void
    {
        $guess = '$otp = App\Models\PasswordRecoveryOtp::find($ids["otp"]); usleep(300000);'."\n"
            .'$n = 0; Illuminate\Support\Facades\Hash::shouldReceive("check")->andReturnUsing(function () use (&$n) { $n++; return false; });'."\n"
            .'Illuminate\Support\Facades\Hash::shouldReceive("make")->andReturn("x");'."\n"
            .'App\Support\RecoveryOtp::check($otp, "111111"); return "compared:".$n;';
        $outs = $this->raceInProcesses(array_fill(0, 12, $guess), ['otp' => $this->row()->id], [], []);

        $this->assertSame(5, count(array_filter($outs, fn ($o) => $o === 'compared:1')), implode(' ', $outs));
        $this->assertSame(5, $this->row()->attempts);
    }
}
