<?php

namespace App\Support;

/**
 * أسماءُ سياسات الرواتب في سجلّ السياسات المحاسبيّة — لا مخزنَ هنا ولا باب.
 *
 * كلُّ سياسةٍ مفتاحٌ في `AccountingPolicies::REGISTRY`: مطفأٌ لكلّ متجرٍ قائمٍ وقادم، وغيرُ متاحٍ
 * في الكود حتى يعتمده المحاسبُ ويأذن المالك، وبابُ تشغيله لصاحب النشاط وحده بتحذيرٍ وتأكيدٍ
 * وسجلّ، ولها إيقافُ منصّة. كانت صفوفًا خامًا في `settings` خارج السجلّ (لم تُشحن قطّ).
 *
 * - `DEDUCTION_TREATMENT` (قرار 3): خصمُ الغياب والتأخير يخفّض مصروف الرواتب بدل أن يُعدَّ إيرادًا آخر.
 * - `ADVANCES` : صرفُ سلف الموظفين (مدين 1450) — يعتمد على `DEDUCTION_TREATMENT`.
 * - `AUTO_DRAFT`: مسودّةُ مسيرة الشهر تُفتح وحدها أوّلَ الشهر.
 * - `PRORATION`: الشهرُ الجزئيّ بأيام التقويم من تاريخَي التعيين والمغادرة.
 * - `PART_PAYMENT`: صرفُ راتب السطر على دفعات.
 * - `EOSB`: استحقاقُ مكافأة نهاية الخدمة (م61) لمن عُلِّم «مشمولًا» فقط.
 * - `SOCIAL_PROTECTION`: اشتراكاتُ الحماية الاجتماعية من جدول نسبٍ يكتبه المحاسب.
 * - `PENALTY_LIABILITY`: الجزاءُ الإداريّ التزامٌ مؤقّت في 2230 لا إيرادٌ آخر.
 */
final class PayrollSwitches
{
    public const DEDUCTION_TREATMENT = 'payroll_deduction_treatment';

    public const ADVANCES = 'employee_advances_enabled';

    public const AUTO_DRAFT = 'payroll_auto_draft';

    public const PRORATION = 'payroll_proration';

    public const PART_PAYMENT = 'payroll_part_payment';

    public const EOSB = 'payroll_eosb';

    public const SOCIAL_PROTECTION = 'payroll_social_protection';

    public const PENALTY_LIABILITY = 'payroll_penalty_liability';

    /** أمشغّلةٌ لهذا المتجر الآن؟ — والغائبُ وغيرُ المتاح والموقوفُ من المنصّة مطفأ */
    public static function on(int $businessId, string $key): bool
    {
        return AccountingPolicies::on($businessId, $key);
    }
}
