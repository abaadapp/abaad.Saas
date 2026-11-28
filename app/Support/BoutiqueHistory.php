<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Order;
use App\Models\OrderItem;

/**
 * هل لهذا البوتيك سجلٌّ ماليّ؟ فإن كان، لا يُحذف.
 *
 * ═══ لمَ لا يُحذف ═══
 *
 * حذفُ صفّ البوتيك يمحو بالمفتاح أوراقَ تسويته (`boutique_settlements.boutique_id`
 * بـ`cascadeOnDelete`)، ومعها مرتجعاتُها (`boutique_returns.boutique_settlement_id`).
 * فيبقى المصروفُ والقيدُ بلا ورقة، وتشير بنودُ البيع إلى ورقةٍ لم تعد. ثمّ إنّ
 * ما لم تحمله ورقةٌ بعد يضيع بحذفه: لا كشفَ يُفتح لرقمه ولا ورقةَ تُصدر له، ولا
 * بابَ يسدّد جزءَ القطع الباقي في 2160.
 *
 * ═══ ما يُعدّ سجلًّا ═══
 *
 * كلُّ ما يكتب في 2160 أو 1370 لبوتيكٍ يمرّ بأحد هذه الأربعة، فيكفي السؤالُ عنها:
 *
 *   - بندٌ مَبيعٌ (`Order::sold`) لم تحمله ورقة بعد — الورقةُ القادمة تحمله إلى 2160.
 *   - ورقةٌ أيًّا كانت: مسدَّدةٌ أو لا، وجزءُ قطعها، وسندُ الاسترداد (`BoutiqueSettlement`).
 *   - مستحقُّ قطعٍ في باقةٍ أو إضافة، أو رصيدٌ له أو عليه (`BoutiqueComponentDue` بأنواعها).
 *   - مرتجعٌ بعد الورقة أو مطالبةٌ عليه في 1370 (`BoutiqueReturn` بحالاتها).
 *
 * وما أُلغي من البيع لا مالَ فيه: قيدُه عُكس ولم يبقَ له في 2160 شيء، فلا يمنع الحذف.
 * والبوتيكُ بلا سجلٍّ يُحذف كما كان، وتبقى أصنافُه على الرفّ للمتجر (`nullOnDelete`).
 *
 * والبديلُ إيقافُه: «نشط» القائمُ في بطاقته، فيبقى بسجلّه وأوراقه.
 */
final class BoutiqueHistory
{
    /**
     * أسبابُ المنع بلغة التاجر — فارغةٌ إن لم يكن له سجلّ.
     *
     * @return list<string>
     */
    public static function reasons(Boutique $boutique): array
    {
        $businessId = (int) $boutique->business_id;
        $id = (int) $boutique->id;
        $why = [];

        $unsettled = OrderItem::where('boutique_id', $id)->whereNull('boutique_settlement_id')
            ->whereIn('order_id', Order::where('business_id', $businessId)->sold()->select('id'))
            ->count();
        if ($unsettled > 0) {
            $why[] = __(':n بندًا مبيعًا لم تحمله ورقة تسوية', ['n' => $unsettled]);
        }

        $sheets = BoutiqueSettlement::where('business_id', $businessId)->where('boutique_id', $id)->count();
        if ($sheets > 0) {
            $why[] = __(':n ورقة تسوية، مسدَّدةً أو لا', ['n' => $sheets]);
        }

        $pieces = BoutiqueComponentDue::where('business_id', $businessId)->where('boutique_id', $id)->count();
        if ($pieces > 0) {
            $why[] = __(':n قيدًا لقطعه في باقاتٍ أو إضافات', ['n' => $pieces]);
        }

        $returns = BoutiqueReturn::where('business_id', $businessId)->where('boutique_id', $id)->count();
        if ($returns > 0) {
            $why[] = __(':n مرتجعًا أو مطالبة', ['n' => $returns]);
        }

        return $why;
    }

    /** رسالةُ الرفض كاملة — أو null إن جاز حذفُه */
    public static function refusal(Boutique $boutique): ?string
    {
        $why = self::reasons($boutique);

        return $why === [] ? null : __('لا يُحذف «:name» لأنّ له سجلًّا ماليًّا: :why. حذفُه يمحو أوراقه ويُضيّع ما له. أوقفه بدل الحذف: افتح «تعديل» وألغِ «نشط»، فيبقى سجلُّه كما هو.', [
            'name' => $boutique->name,
            'why' => implode(app()->getLocale() === 'en' ? ', ' : '، ', $why),
        ]);
    }
}
