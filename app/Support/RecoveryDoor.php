<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

/**
 * بابُ الاستعادة كما يراه الطالب — واحدٌ لكلّ من طرقه، أوُجد الحسابُ أم لم يوجد.
 *
 * ═══ ولمَ يُحفظ البابُ وحدَه ═══
 *
 * المحاولةُ (`PasswordRecoveryChallenge`) لا تُكتب إلّا لحسابٍ موجودٍ له بريد. فلو سُئلت الشاشاتُ عنها
 * لَدلّ وجودُها على وجوده. فيُحفظ هنا ما تحتاجه الشاشةُ وحدها — أمفتوحٌ هذا الرمزُ، ومتى يُطلب غيرُه —
 * لكلّ طالبٍ بالسواء، ولا يُكتب فيه أللرمز حسابٌ أم لا.
 */
final class RecoveryDoor
{
    /** يفتح بابًا جديدًا لهذا الاسم ويُغلق ما قبله — كما تُبطل المحاولةُ الثانيةُ الأولى */
    public static function open(string $identifier): string
    {
        $token = RecoveryOtp::challengeToken();
        $ttl = (int) config('recovery.challenge_ttl', 1800);
        $mine = 'recovery:last:'.hash('sha256', $identifier);

        if (is_string($previous = Cache::get($mine))) {
            self::close($previous);
        }

        Cache::put($mine, RecoveryOtp::fingerprint($token), $ttl); // بصمتُه: الذاكرةُ جدولٌ في القاعدة
        Cache::put(self::key($token), true, $ttl);
        self::takeTurn($token);

        return $token;
    }

    public static function isOpen(string $token): bool
    {
        return Cache::has(self::key($token));
    }

    /** ببصمة رمزه — لا يحفظ الخادمُ الرمزَ نفسَه في موضع */
    public static function close(string $fingerprint): void
    {
        Cache::forget('recovery:door:'.$fingerprint);
    }

    /**
     * دورُ إرسالٍ واحد كلَّ مهلة — يأخذه طلبٌ واحدٌ ولو وصلت معًا (`Cache::add`).
     *
     * @return int ما بقي من الثواني، أو 0 إن أُخذ الدور الآن
     */
    public static function takeTurn(string $token): int
    {
        $seconds = (int) config('recovery.resend_cooldown', 60);
        $key = self::key($token).':turn';

        if ($seconds <= 0 || Cache::add($key, now()->getTimestamp() + $seconds, $seconds)) {
            return 0;
        }

        return max(1, (int) Cache::get($key) - now()->getTimestamp());
    }

    private static function key(string $token): string
    {
        return 'recovery:door:'.RecoveryOtp::fingerprint($token);
    }
}
