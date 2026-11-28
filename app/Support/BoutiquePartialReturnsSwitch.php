<?php

namespace App\Support;

use App\Models\Setting;

/**
 * ═══ مفتاحُ إرجاع قطعة بوتيكٍ من طلبٍ مفوتَر — مطفأٌ حتى تُعتمد سياستُه ═══
 *
 * قرارُ المالك (الموجز الخامس، 2026-11-28): مسارُ الإرجاع الجزئيّ لقطع البوتيك يُجهَّز
 * كاملًا ويُختبر، ولا تُفعَّل معالجتُه الماليّة قبل اعتماد السياسة المحاسبيّة. فهو مطفأٌ
 * لكلّ التجّار، وحمايةُ #292 (`CustomerInvoices::returnLineRefusal`) قائمةٌ كما هي ما دام
 * مطفأ.
 *
 *   - **لا صفّ** = مطفأ. عكسُ `InvoiceCorrectionsSwitch`: هذه ميزةٌ لم تُعتمد بعد، لا ميزةٌ
 *     منشورةٌ يُوقفها مفتاحُ طوارئ.
 *   - **صفٌّ قيمتُه `1`** في إعدادات المنصّة (`settings` بلا متجر) = مشغَّل.
 *   - **صفٌّ لا يُقرأ** (خطأٌ في القاعدة): مطفأ.
 *
 * ولا شاشةَ تُشغّله: تشغيلُه قرارُ المالك بعد اعتماد المحاسب، ويُضاف بابُه حينها.
 */
final class BoutiquePartialReturnsSwitch
{
    public const KEY = 'boutique_partial_returns';

    public static function on(): bool
    {
        try {
            return Setting::whereNull('business_id')->where('key', self::KEY)->orderByDesc('id')->value('value') === '1';
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }
}
