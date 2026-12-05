<?php

namespace App\Support;

use App\Models\Product;
use Brick\Math\BigInteger;
use Illuminate\Support\Carbon;

/**
 * قسمةُ بندٍ بين البوتيك والمتجر — قاعدةٌ واحدة لكلّ قناة، بالبيسات الصحيحة.
 *
 * يقرؤها الكشفُ والورقةُ والتقريرُ وقسمُ المبيعات ونافذةُ الفاتورة والمرتجعُ وفاتورةُ
 * العميل: لا حسابَ ثانٍ في موضعٍ آخر. فما يقوله البندُ تقوله الورقةُ والدفترُ بالبناء.
 *
 * ═══ والتقريبُ مرّةً، على البند ═══
 *
 *   عمولةُ البند (حصّةُ المتجر) = أساسُه × نسبتُه ساعةَ البيع، إلى أقرب بيسة والنصفُ
 *   إلى أعلى. وصافيه (حصّةُ البوتيك) = أساسُه − عمولتُه. والمجاميعُ جمعُ بيساتٍ لا تُقرَّب
 *   ثانية. وبأعدادٍ صحيحة: ١٫٠٠٥ × ١٠٪ = ٠٫١٠٠٥ ← ٠٫١٠١ — والكسرُ العائم يقول ٠٫١٠٠.
 *
 * ═══ والأساس ═══
 *
 *   `AS_RECORDED` — القائمةُ لكلّ متجر: مبلغُ البند كما سُجّل (شاملًا الضريبة إن كانت
 *     الأسعارُ شاملة).
 *   `BEFORE_VAT` — معروضةٌ لم تُعتمد: مبلغُه قبل ضريبته. لا تسري إلّا لمتجرٍ كُتب له
 *     يومُها (`BoutiqueSwitches::COMMISSION_BEFORE_VAT` في سجلّ السياسات، غيرُ متاحةٍ ولا بابَ لها قبل المحاسب)،
 *     ولا تسري على ما بيع قبله: البندُ يحمل نسبةَ ما يُخرَج منه لقطةً ساعةَ بيعه.
 *
 * ولا خصمَ يُطرح هنا: الخصمُ على المتجر وحده، أيًّا كانت القناة.
 *
 * ═══ والسعرُ المتّفق عليه (السياسة المقترحة، مطفأة: `BoutiquePolicy`) ═══
 *
 *   بندٌ بيع بعد يومها ولصنفه اتّفاقٌ سارٍ يحمل سعرَه (`boutique_agreed_price`): الأساسُ
 *   المتّفقُ عليه × الكمّيّة، لا مبلغُ البند. والفرقُ بينهما (`adjustment`) للمتجر أو عليه:
 *   سالبٌ خصمٌ تحمّله، وموجبٌ زيادةٌ له. والإجماليُّ يبقى ما دفعه العميل.
 */
final class BoutiqueMoney
{
    public const AS_RECORDED = 'as_recorded';

    public const BEFORE_VAT = 'before_vat';

    /** علامةُ الورقة التي قُرّبت بندًا بندًا — `boutique_settlements.rounding` */
    public const LINE = 'line';

    /** النسبةُ بأجزاءٍ من مئةٍ من المئة — العمودُ بمنزلتين (١٢٫٥٪ ← ١٢٥٠) */
    public static function rate(float|int|string|null $rate): int
    {
        return (int) round((float) $rate * 100);
    }

    /** مبلغٌ محفوظٌ بثلاث منازل بالبيسات — موجبًا كان أو سالبًا */
    public static function baisa(float|int|string|null $x): int
    {
        return (int) round((float) $x * 1000);
    }

    /** عمولةُ مبلغٍ بالبيسات — نصفٌ إلى أعلى (وبعيدًا عن الصفر للسالب)، بلا كسرٍ عائم */
    public static function commission(int $amountB, int $rateH): int
    {
        $x = $amountB * $rateH;

        return $x >= 0 ? intdiv($x + 5000, 10000) : -intdiv(-$x + 5000, 10000);
    }

    /**
     * عمولةُ مجموعِ صنفٍ ريالاتٍ — نصفٌ إلى أعلى بالبيسات الصحيحة (قاعدةُ main: الصنفُ يُجمع ثمّ يُقرَّب).
     *
     * لا ضربَ عائمًا للمبلغ في النسبة: ٧٫٠٣٥ × ١٠ ÷ ١٠٠ = ٠٫٧٠٣٤٩٩٩… بالعائم فتقع ٠٫٧٠٣ بدل ٠٫٧٠٤.
     */
    public static function groupCommission(float|int|string $gross, float|int|string|null $rate): float
    {
        return Baisa::toMoney(self::commission(self::baisa($gross), self::rate($rate)));
    }

    /** صافي مجموعِ صنفٍ ريالاتٍ — بالطرح من الإجماليّ، لا تقريبَ ثالث */
    public static function groupNet(float|int|string $gross, float|int|string|null $rate): float
    {
        $g = self::baisa($gross);

        return Baisa::toMoney($g - self::commission($g, self::rate($rate)));
    }

    /** الكمّيّةُ × السعر بالبيسات، نصفٌ إلى أعلى — كما يحسبهما بندُ الفاتورة (`CustomerInvoices::compute`) */
    public static function gross(float|string $quantity, float|string $unitPrice): int
    {
        return Baisa::halfUp(BigInteger::of(Baisa::of((float) $quantity))->multipliedBy(Baisa::of((float) $unitPrice)), BigInteger::of(1000))->toInt();
    }

    /**
     * قسمةُ مبلغ بند.
     *
     * @param  int  $vatH  نسبةُ الضريبة التي تُخرَج من المبلغ قبل العمولة — صفرٌ: كما سُجّل
     * @param  int|null  $agreedB  المتّفقُ عليه × الكمّيّة — `null`: من مبلغ البند كما كان
     * @return array{gross: int, agreed: int, adjustment: int, vat: int, base: int, commission: int, net: int}
     */
    public static function split(int $grossB, int $rateH, int $vatH = 0, ?int $agreedB = null): array
    {
        $from = $agreedB ?? $grossB;
        $vat = $vatH > 0 ? VatLines::lineTax($from, $vatH / 100, true) : 0;
        $base = $from - $vat;
        $commission = self::commission($base, $rateH);

        return ['gross' => $grossB, 'agreed' => $from, 'adjustment' => $grossB - $from, 'vat' => $vat, 'base' => $base, 'commission' => $commission, 'net' => $base - $commission];
    }

    /**
     * أيحمل البندُ قاعدتَه بنفسه ساعةَ بيعه؟ — ضريبةٌ تُخرَج قبل العمولة (#272)، أو سعرٌ متّفقٌ عليه (#278).
     *
     * سياسةٌ حُفظت على البند تُقرأ به في كلّ قاعدة تقريب: يُحسب بندًا بندًا بالبيسة كما حُفظ، ولا
     * يُجمع مع البنود العاديّة في قاعدة main (جمعُ الصنف ثمّ تقريبُه) فتسقطَ سياستُه. والبندُ
     * العاديّ — وهو كلُّ بندٍ والسياساتُ مطفأة — لا يحملها، فيبقى كما في main حرفًا.
     */
    public static function carriesItsRule(object $item): bool
    {
        return ($item->boutique_vat_rate ?? null) !== null || ($item->boutique_agreed_price ?? null) !== null;
    }

    /** الشرطُ نفسُه بلغة القاعدة (`carriesItsRule`) */
    public static function carriesItsRuleSql(string $alias = 'order_items'): string
    {
        return "({$alias}.boutique_vat_rate IS NOT NULL OR {$alias}.boutique_agreed_price IS NOT NULL)";
    }

    /** قسمةُ بندِ طلبٍ كما كُتب — `total` و`boutique_rate` و`boutique_vat_rate`، والمتّفقُ عليه إن حُفظ */
    public static function item(object $item): array
    {
        $agreed = $item->boutique_agreed_price ?? null;

        return self::split(self::baisa($item->total), self::rate($item->boutique_rate ?? 0), self::rate($item->boutique_vat_rate ?? 0),
            $agreed === null ? null : self::gross((float) ($item->quantity ?? 0), (float) $agreed));
    }

    /**
     * القسمةُ نفسُها بلغة القاعدة — بالبيسات الصحيحة، لكلّ صفّ.
     *
     * @return array{gross: string, agreed: string, vat: string, base: string, commission: string, net: string}
     */
    public static function sql(string $alias = 'order_items'): array
    {
        $gross = "CAST(ROUND({$alias}.total * 1000) AS BIGINT)";
        // والمتّفقُ عليه × الكمّيّة إن حُفظ — وكمّيّةُ بند الطلب عددٌ صحيح، فالضربُ بالبيسات لا يقرّب
        $agreed = "(CASE WHEN {$alias}.boutique_agreed_price IS NULL THEN {$gross} ELSE CAST(ROUND({$alias}.boutique_agreed_price * 1000) AS BIGINT) * CAST({$alias}.quantity AS BIGINT) END)";
        $rate = "CAST(ROUND(COALESCE({$alias}.boutique_rate, 0) * 100) AS BIGINT)";
        $vatRate = "CAST(ROUND(COALESCE({$alias}.boutique_vat_rate, 0) * 100) AS BIGINT)";
        // نصفٌ إلى أعلى بقسمةٍ صحيحة: (2أ + ب) ÷ 2ب
        $vat = "((2 * {$agreed} * {$vatRate} + (10000 + {$vatRate})) / (2 * (10000 + {$vatRate})))";
        $base = "({$agreed} - {$vat})";
        $commission = "(({$base} * {$rate} + 5000) / 10000)";

        return ['gross' => $gross, 'agreed' => $agreed, 'vat' => $vat, 'base' => $base, 'commission' => $commission, 'net' => "({$base} - {$commission})"];
    }

    /* ═══════════ أيُّ أساس؟ ═══════════ */

    /** قاعدةُ هذا المتجر في هذا الوقت — القائمةُ ما لم يُكتب له يومُ غيرها */
    public static function rule(int $businessId, ?Carbon $at = null): string
    {
        // سياسةٌ في سجلّ السياسات المحاسبيّة (`BoutiqueSwitches::COMMISSION_BEFORE_VAT`) — مطفأةٌ وغيرُ متاحةٍ لكلّ متجر
        $since = AccountingPolicies::since($businessId, BoutiqueSwitches::COMMISSION_BEFORE_VAT);

        return $since !== null && $since->lte($at ?? now()) ? self::BEFORE_VAT : self::AS_RECORDED;
    }

    /**
     * نسبةُ الضريبة التي تُخرَج من مبلغ بندٍ يُباع الآن — أو `null`: كما سُجّل.
     *
     * تُخرَج من سعرٍ يشملها وحده: المضافةُ فوقه ليست فيه أصلًا.
     */
    public static function vatInside(int $businessId, ?Product $product, string $rule): ?float
    {
        if ($rule !== self::BEFORE_VAT || ! Vat::inclusive($businessId)) {
            return null;
        }

        $rate = Vat::rateFor($product, $businessId);

        return $rate > 0 ? round($rate, 2) : null;
    }
}
