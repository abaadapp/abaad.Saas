<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Throwable;

/**
 * يُخرِج موظفًا من كلّ أجهزته — حين يعطّله صاحبُ النشاط أو يغيّر كلمةَ مروره.
 *
 * ═══ ما كان ═══
 *
 * التعطيلُ يُطرد في الطلب التالي (`CheckTenantStatus`)، لكنّ كعكة «تذكّرني» تبقى صالحة:
 * يُعاد تفعيلُ الحساب فيعود كلُّ جهازٍ قديمٍ كأنّ شيئًا لم يكن — ولو كان التعطيلُ لجهازٍ ضاع.
 * وإعادةُ تعيين كلمة المرور لا تمسّ جلسةً مفتوحة: مَن غُيّرت كلمتُه لأنّ غيرَه عرفها يبقى
 * ذلك الغيرُ داخلًا على الهاتف الذي فتحه.
 *
 * ═══ ما صار ═══
 *
 * تُحذف جلساتُه من جدول الجلسات (مشغّلُ الإنتاج `database`)، ويُبدَّل رمزُ «تذكّرني» —
 * وهذا يكفي وحده مع أيّ مشغّل: الكعكةُ القديمة لا تطابق الرمز الجديد. فيدخل من جديد
 * بكلمة مروره من كلّ جهاز. ولا تتغيّر صلاحيّةٌ ولا بيانٌ آخر.
 */
final class UserSessions
{
    public static function end(User $user): void
    {
        try {
            $table = (string) config('session.table', 'sessions');
            if (config('session.driver') === 'database' && Schema::hasTable($table)) {
                DB::table($table)->where('user_id', $user->id)->delete();
            }
        } catch (Throwable) {
            // جدولُ الجلسات لا يُقرأ: يبقى تبديلُ الرمز، وهو يُبطل «تذكّرني» على كلّ حال
        }

        // وجلساتُ الدعم التي دخل بها باسم غيره: صفُّها برقم المنتحَل لا برقمه
        if ($user->isSuperAdmin()) {
            self::endSupportSessions($user);
        }

        $token = Str::random(60);
        DB::table($user->getTable())->where('id', $user->id)->update(['remember_token' => $token]);
        $user->setRememberToken($token);
    }

    /**
     * من غيّر كلمتَه بنفسه: تُغلق أجهزتُه الأخرى، ويبقى الجهازُ الذي غيّرها منه.
     *
     * و«تذكّرني» تُبدَّل على الجميع: جلستُه هنا تمضي إلى آخرها، ثمّ يدخل بكلمته الجديدة.
     */
    public static function endOthers(User $user): void
    {
        try {
            $table = (string) config('session.table', 'sessions');
            if (config('session.driver') === 'database' && Schema::hasTable($table)) {
                DB::table($table)->where('user_id', $user->id)->where('id', '!=', session()->getId())->delete();
            }
        } catch (Throwable) {
            // كما في `end`: تبديلُ الرمز يُبطل «تذكّرني» على كلّ حال
        }

        if ($user->isSuperAdmin()) {
            self::endSupportSessions($user);
        }

        $token = Str::random(60);
        DB::table($user->getTable())->where('id', $user->id)->update(['remember_token' => $token]);
        $user->setRememberToken($token);
    }

    /**
     * بصمةُ حالة المدير لحظةَ دخوله باسم غيره — تُخزَّن في جلسة الدعم وتُقارَن في كلّ طلب.
     *
     * هي رمزُ «تذكّرني» مشتقًّا (لا الرمزُ نفسه): الإيقافُ يبدّله (`end`) فتسقط كلُّ جلسة دعمٍ
     * بدأت قبله — ولو لم يصل طلبٌ أثناء الإيقاف، ولو أُعيد التفعيل بعده، وأيًّا كان مشغّلُ الجلسات.
     * وثمنُها المقبول: ما يبدّل رمزَ المدير (خروجُه من جهازٍ آخر، أو دخولُه بـ«تذكّرني» أوّلَ مرّة)
     * يُنهي جلسةَ دعمٍ مفتوحة — يُغلق على الأمان ويدخل الدعمُ ثانيةً بضغطة.
     */
    public static function supportFingerprint(User $admin): string
    {
        return hash_hmac('sha256', $admin->id.'|'.(string) $admin->getRememberToken(), (string) config('app.key'));
    }

    /** أجلسةُ الدعم هذه ما زالت من حالة المدير التي بدأت بها؟ (لا بصمةَ = بدأت قبل هذا الإصلاح = تُرفض) */
    public static function supportStillValid(?string $fingerprint, User $admin): bool
    {
        return $fingerprint !== null && hash_equals(self::supportFingerprint($admin), $fingerprint);
    }

    /**
     * يحذف صفوفَ الجلسات التي يحمل حِملُها `impersonator_id` = هذا المدير (مشغّل `database`).
     *
     * الحِملُ base64 لنصٍّ json (أو php حسب الإعداد)، ومشفَّرٌ إن كان `session.encrypt` — فيُقرأ كما يقرؤه
     * مشغّلُ لارافل نفسُه. ويُمسح الجدولُ على دفعاتٍ ولا يُحمَّل كلّه، وللجلسات الحيّة وحدها (ضمن العمر).
     * ما لا يُقرأ حِملُه يُترك — والبصمةُ تقطعه في أوّل طلب.
     */
    private static function endSupportSessions(User $admin): void
    {
        try {
            $table = (string) config('session.table', 'sessions');
            if (config('session.driver') !== 'database' || ! Schema::hasTable($table)) {
                return;
            }

            $alive = time() - ((int) config('session.lifetime', 120) * 60);
            $dead = [];
            DB::table($table)->where('last_activity', '>=', $alive)->whereNotNull('user_id')->orderBy('id')
                ->chunk(200, function ($rows) use ($admin, &$dead) {
                    foreach ($rows as $row) {
                        if (self::carries((string) $row->payload, (int) $admin->id)) {
                            $dead[] = $row->id;
                        }
                    }
                });

            foreach (array_chunk($dead, 200) as $ids) {
                DB::table($table)->whereIn('id', $ids)->delete();
            }
        } catch (Throwable) {
            // البصمةُ تقطع ما فات، على أيّ مشغّل
        }
    }

    private static function carries(string $payload, int $adminId): bool
    {
        $data = base64_decode($payload, true);
        if ($data === false) {
            return false;
        }

        try {
            if (config('session.encrypt')) {
                $data = app('encrypter')->decrypt($data);
            }
            $attributes = config('session.serialization') === 'json'
                ? json_decode($data, true)
                : @unserialize($data, ['allowed_classes' => false]);
        } catch (Throwable) {
            return false;
        }

        return is_array($attributes) && (int) ($attributes['impersonator_id'] ?? 0) === $adminId;
    }
}
