<?php

namespace App\Support;

use App\Models\User;

/**
 * من يغيّر كلمة مرور من — قرارُ المالك (28 ديسمبر 2026)، ولكلّ المتاجر.
 *
 * - مديرُ المنصّة: التجّارُ والموظفون، من لوحة المنصّة.
 * - صاحبُ النشاط: كلمتُه، وكلماتُ موظفي نشاطه وحدهم.
 * - سواهما — مديرٌ وكاشيرٌ وكلُّ موظّف: لا كلمتَه ولا كلمةَ غيره، ولو ملك قسمَ الموظفين.
 * - ولا استعادةَ ببريدٍ ولا هاتف (`recoveryOpen`): من نسي كلمتَه يعيدها له من فوقه.
 *
 * والكلمةُ الأولى مثلُها: من يملك إضافةَ الموظفين يكتب بياناتهم، ولا يدخل الحسابُ حتى يُصدر له صاحبُ النشاط
 * كلمتَه من صفحته. ولولا هذا لبقي من أضافه يعرف كلمتَه، ولا يقدر الموظفُ أن يغيّرها.
 */
final class PasswordPolicy
{
    /** أيغيّر هذا كلمةَ نفسِه؟ */
    public static function changesOwn(?User $user): bool
    {
        return $user !== null && ($user->isSuperAdmin() || Permissions::isOwner($user));
    }

    /** أيعيد هذا تعيينَ كلمةِ موظّفٍ من لوحة المتجر؟ صاحبُ النشاط وحده، ولا يمسّ شريكًا مثلَه */
    public static function resets(?User $actor, User $employee): bool
    {
        return Permissions::isOwner($actor)
            && $actor->business_id !== null
            && (int) $actor->business_id === (int) $employee->business_id
            && $actor->id !== $employee->id
            && ! Permissions::isOwner($employee);
    }

    /** أيُصدر هذا الكلمةَ الأولى لموظفٍ جديد؟ */
    public static function issuesFirst(?User $actor): bool
    {
        return Permissions::isOwner($actor);
    }

    /** وفي نموذج الموظف: صاحبُ النشاط لموظفيه، ولنفسه كما كان */
    public static function setsInForm(?User $actor, User $employee): bool
    {
        return self::resets($actor, $employee) || (Permissions::isOwner($actor) && $actor->id === $employee->id);
    }

    /** الاستعادةُ بالبريد مقفلةٌ في النظام كلِّه — ولو ضُبط البريد (`config/auth.php`) */
    public static function recoveryOpen(): bool
    {
        return config('auth.recovery_by_mail') === true && Mailer::configured();
    }

    public static function refusal(): string
    {
        return __('كلمةُ المرور يعيد تعيينها صاحبُ النشاط أو إدارة أبعاد وحدهما.');
    }
}
