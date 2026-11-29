<?php

namespace App\Support;

/**
 * أسماءُ سياسات البوتيكات في سجلّ السياسات المحاسبيّة — لا مخزنَ هنا ولا باب.
 *
 * كلُّ سياسةٍ من سياسات السلسلة مفتاحٌ في `AccountingPolicies::REGISTRY`: مطفأٌ لكلّ متجرٍ قائمٍ
 * وقادم، وغيرُ متاحٍ في الكود حتى يعتمده المحاسبُ ويأذن المالك، وبابُ تشغيله لصاحب النشاط وحده
 * بتحذيرٍ وتأكيدٍ وسجلّ. وهذا الصنفُ أسماءٌ وقراءةٌ تمرّ بذلك السجلّ لا غير.
 *
 * - `CASH_ROWS` (#276، القرار 15): سدادُ القطع واستردادُ الرصيد وقبضُ المطالبة صفوفٌ في «الحركات».
 *
 * وما صدر وهو مُشعَل يبقى بما حُفظ له يومَها: القراءةُ تتبع المحفوظ لا المفتاحَ الساعة.
 */
final class BoutiqueSwitches
{
    public const CASH_ROWS = 'boutique_cash_rows';

    /** أمشغّلةٌ لهذا المتجر الآن؟ — والغائبُ وغيرُ المتاح والموقوفُ من المنصّة مطفأ */
    public static function on(int $businessId, string $key): bool
    {
        return AccountingPolicies::on($businessId, $key);
    }

    /**
     * لحظةُ تشغيل كلّ مفتاحٍ لهذا المتجر — أو `null` — لتُحفظ على العمليّة ساعةَ إنشائها.
     *
     * @param  list<string>  $keys
     * @return array<string, ?string>
     */
    public static function snapshot(int $businessId, array $keys): array
    {
        return AccountingPolicies::snapshot($businessId, $keys);
    }
}
