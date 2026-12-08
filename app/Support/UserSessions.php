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

        $token = Str::random(60);
        DB::table($user->getTable())->where('id', $user->id)->update(['remember_token' => $token]);
        $user->setRememberToken($token);
    }
}
