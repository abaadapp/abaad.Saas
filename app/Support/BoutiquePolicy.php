<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiquePriceAgreementEnding;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * سياسةُ البوتيك المقترحة — مكتوبةٌ ومطفأةٌ حتّى يُكتب لمتجرٍ يومُها.
 *
 * ═══ ما تغيّره، لما يُباع بعد يومها وحده ═══
 *
 *   ١. **السعرُ المتّفق عليه** (`boutique_price_agreements`): حصّةُ البوتيك منه — لا ممّا كُتب
 *      في الفاتورة. فالخصمُ والكوبونُ والنقاطُ وتخفيضُ السعر على المتجر، وما زاد عليه للمتجر.
 *      ويُحفظ على البند ساعةَ البيع (`boutique_agreed_price`). وصنفٌ بلا اتّفاقٍ سارٍ يُحسب
 *      بالقاعدة القائمة — لا يُخمَّن له سعر — ويُعلَّم (`boutiques:policy`).
 *   ٢. **انتظارُ التحصيل في كلّ باب**: بندُ الصندوق والموقع (`boutique_policy`) وقطعُه
 *      (`waits`) لا تحملها ورقةٌ قبل أن يكتمل تحصيلُ طلبها — كفاتورة العميل. وفاتورةُ الشهر
 *      تنتظر اكتمالها كلِّها، لا يُطفئ المدفوعُ منها أقدمَ الطلبات.
 *   ٣. **تحصيلٌ أُلغي بعد الورقة** يوقف سدادَ ما تأثّر وحده (`BoutiqueHolds`).
 *
 * ═══ ولا يكتب يومَها بابٌ في النظام ═══
 *
 * مفتاحُها في سجلّ السياسات المحاسبيّة (`BoutiqueSwitches::AGREED_PRICE`): مطفأٌ لكلّ متجرٍ، وغيرُ متاحٍ في
 * الكود حتّى يعتمده المحاسبُ ويأذن المالك، وبابُه لصاحب النشاط وحده. ومعه أسعارُ الاتّفاق لكلّ صنف.
 * ولا يُعاد به حسابُ ما مضى: البندُ يحفظ سعرَه وسياستَه ساعةَ البيع.
 */
final class BoutiquePolicy
{
    /** بندٌ بيع بالسياسة: تنتظر حصّتُه تحصيلَ بيعه */
    public const COLLECTED = 'collected';

    /**
     * أقرأ هذا المتجرُ السياسةَ قطّ؟ — مشغّلةٌ الآن، أو بيع بها بندٌ أو قطعةٌ ما زالا في دفتره.
     *
     * وورقةٌ تصدر لمتجرٍ لم يقرأها قطّ تُكتب كما في main حرفًا (`Boutiques::write`). وما بيع بها
     * وهي مشغّلة تحمله ورقتُه ولو أُطفئت بعده: البندُ يحفظ سياستَه.
     */
    public static function used(int $businessId): bool
    {
        return self::on($businessId)
            || DB::table('order_items')->whereNotNull('boutique_policy')
                ->whereIn('order_id', Order::where('business_id', $businessId)->select('id'))->exists()
            || DB::table('boutique_component_dues')->where('business_id', $businessId)->where('waits', true)->exists();
    }

    /** أتسري السياسةُ على هذا المتجر في هذا الوقت؟ */
    public static function on(int $businessId, ?Carbon $at = null): bool
    {
        // سياسةٌ في سجلّ السياسات المحاسبيّة (`BoutiqueSwitches::AGREED_PRICE`) — مطفأةٌ وغيرُ متاحةٍ لكلّ متجر
        $since = AccountingPolicies::since($businessId, BoutiqueSwitches::AGREED_PRICE);

        return $since !== null && $since->lte($at ?? now());
    }

    /**
     * السعرُ المتّفق عليه لصنفٍ (أو مقاسه) يومَ البيع — أو `null`: لا اتّفاقَ سارٍ فيُحسب بالقاعدة القائمة.
     *
     * بابٌ واحدٌ للحلّ (`applying`): الصندوقُ والموقعُ وفاتورةُ العميل وأمرُ الفحص كلُّها تسأله.
     */
    public static function agreed(int $businessId, ?Product $product, ?int $variantId, ?Carbon $at = null): ?float
    {
        $row = self::applying($businessId, $product, $variantId, $at);

        return $row === null ? null : round((float) $row->price, 3);
    }

    /**
     * ═══ الحلّ — وهو الوحيد ═══
     *
     * يسري اتّفاقٌ في يومٍ إذا: بدأ فيه أو قبله، وآخرُ يومٍ له (`lastDays`) فيه أو بعده أو لا آخرَ له.
     * وآخرُ يومٍ له أقدمُ ما يلي: نهايتُه المكتوبة معه، واليومُ السابق لإنهائه، واليومُ السابق لبدء
     * دائمٍ أحدثَ منه في نطاقه نفسِه (دائمٌ يبدأ فيحلّ محلّ الدائم قبله من يوم بدايته؛ والأقدمُ يسري
     * حتّى ذلك اليوم). وبعد آخرِ يومٍ لا يعود الاتّفاقُ ولو أُنهي الأحدثُ: لا يُستعاد سعرٌ قديم.
     *
     * فإن سرى أكثرُ من اتّفاقٍ: المقاسُ قبل الصنف، ثمّ المؤقّتُ (له نهاية) قبل الدائم — فالمؤقّتُ يغلب
     * داخلَ نافذته ويعود الدائمُ بعدها — ثمّ الأحدثُ بدايةً، ثمّ الأحدثُ سطرًا.
     * ولا يسري شيءٌ: `null` — القطعةُ بسعرها وعمولتها العاديّين، لا يُخمَّن سعرٌ ولا يُعاد قديم.
     */
    public static function applying(int $businessId, ?Product $product, ?int $variantId, ?Carbon $at = null): ?BoutiquePriceAgreement
    {
        if ($product === null || $product->boutique_id === null || ! self::on($businessId, $at)) {
            return null;
        }

        $rows = self::linesOf($businessId, (int) $product->boutique_id, (int) $product->id);

        return self::resolve($rows, ($at ?? now())->toDateString(), $variantId);
    }

    /**
     * الحلُّ على سطورٍ معطاة ويومٍ — دالّةٌ خالصةٌ يعدّدها الاختبارُ يومًا يومًا.
     *
     * @param  Collection<int, BoutiquePriceAgreement>  $rows  سطورُ صنفٍ واحدٍ وبوتيكٍ واحد ومعها إنهاؤها (`ending`)
     */
    public static function resolve(Collection $rows, string $day, ?int $variantId = null): ?BoutiquePriceAgreement
    {
        $last = self::lastDays($rows);

        return $rows
            ->filter(fn (BoutiquePriceAgreement $r) => ($r->variant_id === null || ($variantId !== null && (int) $r->variant_id === $variantId))
                && $r->starts_on->toDateString() <= $day
                && ($last[$r->id] === null || $last[$r->id] >= $day))
            ->sort(fn (BoutiquePriceAgreement $x, BoutiquePriceAgreement $y) => [$x->variant_id === null ? 1 : 0, $x->ends_on === null ? 1 : 0, $y->starts_on->toDateString(), $y->id]
                <=> [$y->variant_id === null ? 1 : 0, $y->ends_on === null ? 1 : 0, $x->starts_on->toDateString(), $x->id])
            ->first();
    }

    /**
     * آخرُ يومٍ يسري فيه كلُّ سطر (`null` = بلا آخر) — لسطورِ صنفٍ واحد.
     *
     * @param  Collection<int, BoutiquePriceAgreement>  $rows
     * @return array<int, ?string>
     */
    public static function lastDays(Collection $rows): array
    {
        $out = [];
        foreach ($rows as $r) {
            $days = [];
            if ($r->ends_on !== null) {
                $days[] = $r->ends_on->toDateString();
            }
            if ($r->ending !== null) {
                $days[] = $r->ending->effective_on->copy()->subDay()->toDateString();
            }
            if ($r->ends_on === null) {
                // دائمٌ: يحلّ محلَّه دائمٌ أحدثُ منه في نطاقه (المقاسُ أو الصنفُ كلُّه) من يوم بدايته
                $next = $rows->filter(fn (BoutiquePriceAgreement $o) => $o->ends_on === null && ($o->variant_id === null ? null : (int) $o->variant_id) === ($r->variant_id === null ? null : (int) $r->variant_id)
                    && $o->starts_on->toDateString() > $r->starts_on->toDateString())->map(fn ($o) => $o->starts_on->toDateString())->min();
                if ($next !== null) {
                    $days[] = Carbon::parse($next)->subDay()->toDateString();
                }
            }
            $out[$r->id] = $days === [] ? null : min($days);
        }

        return $out;
    }

    /** @return Collection<int, BoutiquePriceAgreement> سطورُ الصنف ببوتيكه، ومعها إنهاؤها */
    public static function linesOf(int $businessId, int $boutiqueId, int $productId): Collection
    {
        return BoutiquePriceAgreement::where('business_id', $businessId)->where('boutique_id', $boutiqueId)->where('product_id', $productId)
            ->with('ending')->get();
    }

    /**
     * يُسجَّل سعرٌ متّفقٌ عليه — سطرٌ جديد بتاريخه ومرجعه، لا تعديلٌ لما قبله ولا لسعر البطاقة.
     *
     * قواعدُ التعارض (للصنف والمقاس نفسِه):
     *   (أ) مؤقّتان تتقاطع نافذتاهما: يُردّ. (ب) اتّفاقان من النوع نفسِه ببداية واحدة: يُردّ (غامض).
     *   (ج) بداية قبل اليوم: تُردّ حين `$future` (بابُ الشاشة) — وما بيع قبلُ لا يتأثّر على أيّ حال.
     *   (د) دائمٌ يبدأ والدائمُ القديم ساري: يحلّ محلَّه من بدايته (انظر `applying`).
     *
     * @param  array{product_id: int, variant_id?: ?int, price: float|string, starts_on: string, ends_on?: ?string, reference: string}  $data
     */
    public static function record(int $businessId, Boutique $boutique, array $data, ?int $userId = null, bool $future = false): BoutiquePriceAgreement
    {
        $product = Product::where('business_id', $businessId)->where('boutique_id', $boutique->id)->find((int) $data['product_id']);
        if ($product === null) {
            throw ValidationException::withMessages(['product_id' => __('هذا الصنف ليس لهذا البوتيك.')]);
        }
        if ((float) $data['price'] <= 0) {
            throw ValidationException::withMessages(['price' => __('السعر المتفق عليه أكبر من صفر.')]);
        }
        if (! empty($data['ends_on']) && $data['ends_on'] < $data['starts_on']) {
            throw ValidationException::withMessages(['ends_on' => __('نهاية العرض بعد بدايته.')]);
        }
        if ($future && $data['starts_on'] < now()->toDateString()) {
            throw ValidationException::withMessages(['starts_on' => __('لا يبدأ الاتفاق قبل اليوم. اختر اليوم أو تاريخًا لاحقًا.')]);
        }

        /*
         * ═══ والسعرُ نفسُه يُرسل مرّتين فيُكتب مرّةً ═══
         *
         * ضغطتان، أو إعادةُ الطلب، أو ثلاثُ أيدٍ في اللحظة نفسها: تقفل كلٌّ صفَّ المتجر ثمّ صفَّ
         * البوتيك (ترتيبُ الأقفال: المتجرُ أوّلًا)، فتنتظر الثانيةُ الأولى ثمّ تجد سطرَها — الصنفُ
         * والمقاسُ والتاريخان والسعرُ نفسُها — فتردّه ولا تكتب سطرًا ولا سجلًّا. ولا فهرسَ فريد: النهايةُ
         * والمقاسُ يفرغان، والفراغُ لا يتكرّر في فهرسٍ فريد. والقفلُ نفسُه يُسلسل الإضافةَ والإنهاء،
         * فلا يرى طلبٌ حالةً سبقه طلبٌ لم يكتمل.
         */
        return DB::transaction(function () use ($businessId, $boutique, $product, $data, $userId) {
            Business::whereKey($businessId)->lockForUpdate()->first();
            Boutique::whereKey($boutique->id)->where('business_id', $businessId)->lockForUpdate()->first();

            $price = round((float) $data['price'], 3);
            $endsOn = ($data['ends_on'] ?? null) ?: null;
            $variant = ($data['variant_id'] ?? null) === null ? null : (int) $data['variant_id'];
            $lines = self::linesOf($businessId, (int) $boutique->id, (int) $product->id)->filter(fn (BoutiquePriceAgreement $r) => ($r->variant_id === null ? null : (int) $r->variant_id) === $variant);
            $same = $lines->first(fn (BoutiquePriceAgreement $r) => $r->starts_on->toDateString() === $data['starts_on']
                && ($r->ends_on?->toDateString()) === $endsOn && round((float) $r->price, 3) === $price);
            if ($same !== null) {
                return $same;
            }

            // (ب) البدايةُ الواحدة من النوع نفسِه
            if ($lines->contains(fn (BoutiquePriceAgreement $r) => $r->starts_on->toDateString() === $data['starts_on'] && ($r->ends_on === null) === ($endsOn === null))) {
                throw ValidationException::withMessages(['starts_on' => __('يوجد اتفاق من النوع نفسه يبدأ في هذا اليوم لهذا الصنف: غيّر التاريخ أو أنهِ الاتفاق القائم أولًا.')]);
            }
            // (أ) مؤقّتان متقاطعان — بآخر يومٍ فعليّ لكلٍّ منهما (الإنهاءُ المبكّر يُحرّر ما بعده)
            if ($endsOn !== null) {
                $last = self::lastDays($lines);
                $clash = $lines->first(fn (BoutiquePriceAgreement $r) => $r->ends_on !== null
                    && $r->starts_on->toDateString() <= $endsOn && ($last[$r->id] === null || $last[$r->id] >= $data['starts_on']));
                if ($clash !== null) {
                    throw ValidationException::withMessages(['starts_on' => __('يتقاطع هذا العرض المؤقت مع عرضٍ مؤقتٍ آخر لهذا الصنف (من :from إلى :to). اختر مدةً لا تتقاطع معه أو أنهِه أولًا.', [
                        'from' => $clash->starts_on->toDateString(), 'to' => $last[$clash->id] ?? $clash->ends_on->toDateString(),
                    ])]);
                }
            }

            $row = BoutiquePriceAgreement::create([
                'business_id' => $businessId,
                'boutique_id' => $boutique->id,
                'product_id' => $product->id,
                'variant_id' => $variant,
                'price' => $price,
                'starts_on' => $data['starts_on'],
                'ends_on' => $endsOn,
                'reference' => mb_substr(trim((string) $data['reference']), 0, 255),
                'created_by' => $userId,
            ]);

            Activity::log('created', 'سعر متفق عليه لـ«'.$product->name.'» من '.$row->starts_on->toDateString().' بمبلغ '.$row->price.' — '.$row->reference, [
                'business_id' => $businessId, 'subject_id' => $boutique->id, 'subject_type' => 'boutique',
            ]);

            return $row;
        });
    }

    /**
     * يُنهى اتّفاقٌ — سطرُ إنهاءٍ جديد، وسطرُ الاتّفاق لا يُمسّ.
     *
     * `effective_on` أوّلُ يومٍ لا يسري فيه الاتّفاق (وآخرُ يومٍ له اليومُ السابق). لا قبل اليوم، ولا في
     * أو قبل بدايته، ولا بعد نهايته المكتوبة (إنهاءٌ بلا أثر). وإنهاءٌ واحدٌ لكلّ اتّفاق: المكرَّرُ نفسُه
     * يُردّ سطرُه الأوّل، والمختلفُ يُرفض. وبعده لا يُستعاد سعرٌ قديم.
     */
    public static function end(int $businessId, Boutique $boutique, int $agreementId, string $effectiveOn, string $reference, ?int $userId = null): BoutiquePriceAgreementEnding
    {
        return DB::transaction(function () use ($businessId, $boutique, $agreementId, $effectiveOn, $reference, $userId) {
            Business::whereKey($businessId)->lockForUpdate()->first();
            Boutique::whereKey($boutique->id)->where('business_id', $businessId)->lockForUpdate()->first();

            $agreement = BoutiquePriceAgreement::where('business_id', $businessId)->where('boutique_id', $boutique->id)->with('ending')->find($agreementId);
            if ($agreement === null) {
                throw ValidationException::withMessages(['agreement' => __('هذا الاتفاق ليس لهذا البوتيك.')]);
            }
            $reference = mb_substr(trim($reference), 0, 255);
            if ($agreement->ending !== null) {
                if ($agreement->ending->effective_on->toDateString() === $effectiveOn && $agreement->ending->reference === $reference) {
                    return $agreement->ending;
                }

                throw ValidationException::withMessages(['effective_on' => __('هذا الاتفاق مُنهى من قبل ولا يُعدَّل إنهاؤه.')]);
            }
            if ($effectiveOn < now()->toDateString()) {
                throw ValidationException::withMessages(['effective_on' => __('لا يبدأ الإنهاء قبل اليوم.')]);
            }
            if ($effectiveOn <= $agreement->starts_on->toDateString()) {
                throw ValidationException::withMessages(['effective_on' => __('يبدأ الإنهاء بعد يوم بداية الاتفاق.')]);
            }
            if ($agreement->ends_on !== null && $effectiveOn > $agreement->ends_on->toDateString()) {
                throw ValidationException::withMessages(['effective_on' => __('ينتهي هذا الاتفاق بنفسه في :to: لا أثر لإنهاءٍ بعده.', ['to' => $agreement->ends_on->toDateString()])]);
            }

            $ending = BoutiquePriceAgreementEnding::create([
                'business_id' => $businessId, 'boutique_id' => $boutique->id, 'boutique_price_agreement_id' => $agreement->id,
                'effective_on' => $effectiveOn, 'reference' => $reference, 'created_by' => $userId,
            ]);

            $name = Product::withTrashed()->where('business_id', $businessId)->whereKey($agreement->product_id)->value('name');
            Activity::log('updated', 'إنهاء سعر متفق عليه لـ«'.$name.'» يسري من '.$effectiveOn.' — '.$reference, [
                'business_id' => $businessId, 'subject_id' => $boutique->id, 'subject_type' => 'boutique',
            ]);

            return $ending;
        });
    }

    /**
     * «اكتمل تحصيلُ هذا الطلب» بلغة القاعدة — للطلب في `$alias`.
     *
     * مدفوعٌ ولا باقيَ عليه، أو آجلٌ اكتملت فاتورتُه (الشيكُ حين يُصرف، كفاتورة العميل:
     * `BoutiqueInvoiceDues::collectedSql`). وفاتورةُ الشهر تُسأل كلُّها: لا يكفي أن يُغطّي
     * المدفوعُ منها هذا الطلب.
     */
    public static function orderCollectedSql(string $alias = 'orders'): string
    {
        $cancelled = Order::CANCELLED;

        return "({$alias}.status <> '{$cancelled}' AND ("
            ."({$alias}.payment_status <> 'غير مدفوع' AND COALESCE({$alias}.balance_due, 0) <= 0.0005)"
            .' OR EXISTS (SELECT 1 FROM customer_invoice_orders cio JOIN customer_invoices ON customer_invoices.id = cio.customer_invoice_id'
            ." WHERE cio.order_id = {$alias}.id AND ".BoutiqueInvoiceDues::collectedSql().')))';
    }

    public static function orderCollected(int $orderId): bool
    {
        return Order::whereKey($orderId)->whereRaw(self::orderCollectedSql())->exists();
    }

    /** فاتورةُ العميل التي تغطّي هذا الطلب — بها يُعلَّق ما حملته ورقةٌ ثمّ أُلغي تحصيلُه */
    public static function invoiceOf(int $orderId): ?int
    {
        $id = DB::table('customer_invoice_orders as cio')->join('customer_invoices as ci', 'ci.id', '=', 'cio.customer_invoice_id')
            ->where('cio.order_id', $orderId)->where('ci.status', CustomerInvoice::ISSUED)->orderByDesc('ci.id')->value('ci.id');

        return $id === null ? null : (int) $id;
    }
}
