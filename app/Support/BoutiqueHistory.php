<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Support\Facades\DB;

/**
 * بوتيكٌ له سجلٌّ ماليّ لا يُحذف نهائيًّا — ولو سُدِّد كلُّ ما له. يُؤرشَف بدلًا منه.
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
 *   - بندُ بيعٍ باسمه في أيّ طلبٍ وقع — مكتملٍ أو ملغًى (السلّةُ المعلَّقة ليست بيعًا:
 *     تُنسب عند إتمامها من الصنف يومها). ويُذكر منها ما لم تحمله ورقةٌ بعد.
 *   - ورقةٌ أيًّا كانت: مسدَّدةٌ أو لا، وجزءُ قطعها، وسندُ الاسترداد (`BoutiqueSettlement`).
 *   - مستحقُّ قطعٍ في باقةٍ أو إضافة، أو رصيدٌ له أو عليه (`BoutiqueComponentDue` بأنواعها).
 *   - مرتجعٌ بعد الورقة أو مطالبةٌ عليه في 1370 (`BoutiqueReturn` بحالاتها).
 *   - قيدٌ في الدفتر مصدرُه البوتيكُ نفسُه.
 *
 * وكلُّ ما يُكتب في 2160 أو 1370 لبوتيكٍ يمرّ بإحدى هذه. والبوتيكُ بلا شيءٍ منها
 * يُحذف كما كان، وتبقى أصنافُه على الرفّ للمتجر (`nullOnDelete`).
 *
 * ═══ والأرشفة ═══
 *
 * «نشط» القائمُ في بطاقته (`boutiques.active`) — بلا هجرة. ولا يُخفي شيئًا ولا يمنعه:
 * لا يقرأه كشفٌ ولا ورقةٌ ولا سدادٌ ولا مرتجعٌ ولا سجلّ. ويمنع ربطًا جديدًا وحده —
 * صنفٌ يُسنَد إليه من شاشته أو من بطاقة الصنف (`newLinkRefusal`). وما رُبط به قبلُ
 * يبقى ويُباع ويُنسب إليه كما كان، حتى يقرّر المالك.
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

        $lines = OrderItem::where('boutique_id', $id)
            ->whereIn('order_id', Order::where('business_id', $businessId)->where('is_held', false)->select('id'))
            ->count();
        if ($lines > 0) {
            $why[] = __(':n بند بيع باسمه', ['n' => $lines]);
        }

        $unsettled = OrderItem::where('boutique_id', $id)->whereNull('boutique_settlement_id')
            ->whereIn('order_id', Order::where('business_id', $businessId)->sold()->select('id'))
            ->count();
        if ($unsettled > 0) {
            $why[] = __('منها :n لم تحمله ورقة تسوية بعد', ['n' => $unsettled]);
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

        $entries = JournalEntry::where('business_id', $businessId)
            ->where('sourceable_type', Boutique::class)->where('sourceable_id', $id)->count();
        if ($entries > 0) {
            $why[] = __(':n قيدًا في الدفتر', ['n' => $entries]);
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

    /**
     * يُحذف إن لم يكن له سجلّ — وإلّا تُعاد رسالةُ الرفض ولا يتحرّك شيء.
     *
     * ويُسأل تحت قفل أصنافه ثمّ صفِّه — بترتيب البيع نفسه، فلا تتقاطع الأقفال (لا جمود).
     *
     *   - بيعٌ يقفل أصنافَه وقطعَ باقاته وإضافاته قبل أن يقرأ بوتيكها (`SaleLines::priceItems`
     *     و`BoutiqueDues::owned`). فإن سبقنا انتظرناه ورأينا بندَه أو قيدَ قطعته فرفضنا؛
     *     وإن سبقناه انتظرنا، ثمّ قرأ صنفَه بعد الحذف للمتجر — فلا يُكتب بندٌ ولا قيدُ
     *     قطعٍ باسم بوتيكٍ لم يعد.
     *   - وورقةٌ تُكتب تمسك صفَّ البوتيك بمفتاحها (`boutique_settlements.boutique_id`):
     *     فلا تُكتب بين السؤال والحذف فيمحوها المفتاح.
     */
    public static function destroy(Boutique $boutique): ?string
    {
        return DB::transaction(function () use ($boutique): ?string {
            Product::withTrashed()->where('business_id', $boutique->business_id)->where('boutique_id', $boutique->id)
                ->orderBy('id')->lockForUpdate()->get(['id']);
            $locked = Boutique::where('business_id', $boutique->business_id)->lockForUpdate()->findOrFail($boutique->id);

            if ($why = self::refusal($locked)) {
                return $why;
            }

            $locked->delete();

            return null;
        });
    }

    /**
     * ربطٌ جديدٌ بصنفٍ لبوتيكٍ مؤرشَف يُرفض — وما كان مربوطًا به يبقى.
     *
     * `$keep` بوتيكُ الصنف اليوم: حفظُ بطاقته بلا تغييرٍ ليس ربطًا جديدًا.
     */
    public static function newLinkRefusal(int $businessId, mixed $boutiqueId, ?int $keep = null): ?string
    {
        if ($boutiqueId === null || $boutiqueId === '' || (int) $boutiqueId === $keep) {
            return null;
        }

        $archived = Boutique::where('business_id', $businessId)->whereKey((int) $boutiqueId)->where('active', false)->first();

        return $archived === null ? null : __('«:name» موقوف — لا تُربط به أصنافٌ جديدة، وما رُبط به قبلُ يبقى. فعِّله من «تعديل» إن أردت ربطه.', ['name' => $archived->name]);
    }
}
