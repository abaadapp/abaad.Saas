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
 * - `INVOICE_DUES` (#271، القرارات 6 و7 و8): فاتورةُ العميل بلا طلب تُستحقّ لبوتيكات أصنافها يومَ صدورها.
 * - `INVOICE_PIECES` (#277، القرارات 10 و11 و14): قطعُ البوتيك داخل باقات فاتورة العميل تُستحقّ يومَ صدورها وتكلفتُها في 5100 — مستقلٌّ عن `INVOICE_DUES`.
 * - `AGREED_PRICE` (#278، القرارات 4 و5 و6 و12): حصّةُ البوتيك من السعر المتّفق عليه، وتنتظر تحصيلَ بيعها في كلّ باب.
 * - `LINE_ROUNDING` (#272، القرار 2 «ب»): كلُّ بندٍ إلى أقرب بيسة ثمّ الجمع — والورقةُ تحفظ قاعدتَها.
 * - `SALE_ACCRUAL` (لجنة المحاسبة، و1/و2): حصّةُ البوتيك من بنود الطلبات تُقيَّد يومَ البيع (مدين 4190 أو 5110 / دائن 2160) لا يومَ الورقة — وبنودُ الفواتير تبقى على `INVOICE_DUES`.
 * - `COMMISSION_BEFORE_VAT` (#272، القرار 1 «ب»): العمولةُ من مبلغ البند قبل ضريبته المشمولة.
 *
 * وما صدر وهو مُشعَل يبقى بما حُفظ له يومَها: القراءةُ تتبع المحفوظ لا المفتاحَ الساعة.
 */
final class BoutiqueSwitches
{
    public const CASH_ROWS = 'boutique_cash_rows';

    public const INVOICE_DUES = 'boutique_invoice_dues';

    public const INVOICE_PIECES = 'boutique_invoice_pieces';

    public const AGREED_PRICE = 'boutique_agreed_price';

    public const LINE_ROUNDING = 'boutique_line_rounding';

    public const COMMISSION_BEFORE_VAT = 'boutique_commission_before_vat';

    public const SALE_ACCRUAL = 'boutique_sale_accrual';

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
