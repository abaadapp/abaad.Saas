<?php

namespace App\Support;

use App\Models\BoutiqueReturnNetting;
use App\Models\Business;
use App\Models\Product;
use Brick\Math\BigInteger;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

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
 *
 * ═══ وما رُدّ قبل الورقة (`boutique_return_nettings`) ═══
 *
 *   قطعةٌ منفردة رُدّت بإشعار إرجاعٍ قبل أن تحملها ورقة والبندُ كما بِيع: يُطرح ما رُدّ منها
 *   من البند هنا — في موضعٍ واحدٍ تقرؤه القاعدةُ (`sql`) والصفوفُ المحمّلة (`item`):
 *
 *     الإجماليُّ = بيساتُ البند − بيساتُ ما رُدّ منه (كلُّ صفٍّ مقرَّبٌ وحده، كما كُتب)
 *     والمتّفقُ عليه = سعرُه × (الكمّيّة − ما رُدّ منها)
 *
 *   وما بعدهما (الضريبةُ والأساسُ والعمولةُ والصافي) منهما — فتُقرَّب العمولةُ مرّةً على البند
 *   كما كانت. ويُطرح قبل الورقة وبعدها (`COUNTED`)، أيًّا كان المفتاح: المفتاحُ يحكم الكتابةَ
 *   لا القراءة، فلا تقول الورقةُ رقمًا والكشفُ بعد إطفائه غيرَه. وبلا صفٍّ لا يتغيّر رقم.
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

    /**
     * قسمةُ بندِ طلبٍ كما كُتب — `total` و`boutique_rate` و`boutique_vat_rate`، والمتّفقُ عليه إن حُفظ.
     *
     * وما رُدّ منه قبل ورقته يُقرأ من صفّه نفسِه (`netted_gross_b` و`netted_quantity`) — يكتبهما
     * `preloadNetted` بقراءةٍ واحدةٍ للصفوف كلِّها، لا قراءةً لكلّ بند. وصفٌّ لم يُحمَّل له شيءٌ يُقرأ
     * بلا خصم: كذلك كان قبل هذا الجدول.
     */
    public static function item(object $item): array
    {
        $agreed = $item->boutique_agreed_price ?? null;
        $nettedB = (int) ($item->netted_gross_b ?? 0);
        $nettedQ = (int) ($item->netted_quantity ?? 0);

        return self::split(self::baisa($item->total) - $nettedB, self::rate($item->boutique_rate ?? 0), self::rate($item->boutique_vat_rate ?? 0),
            $agreed === null ? null : self::gross((float) ($item->quantity ?? 0) - $nettedQ, (float) $agreed));
    }

    /**
     * القسمةُ نفسُها بلغة القاعدة — بالبيسات الصحيحة، لكلّ صفّ.
     *
     * و`$netted` تقرأ ما رُدّ من البند قبل ورقته من الجدول المضموم إليه (`joinNetted` أو
     * `joinNettedSql`): استعلامٌ لم يضمّه يسقط باسم العمود — لا يُقرأ صامتًا بلا خصم. وكلُّ قارئٍ في
     * النظام يمرّرها (يحرسه `APieceReturnedBeforeItsSheetIsNettedFromItTest`). وبلاها القسمةُ على
     * البند وحده كما كُتبت حرفًا — كما يقارنها `OneCalculationForEveryBoutiqueBaisaTest` بالكود.
     *
     * @return array{gross: string, agreed: string, vat: string, base: string, commission: string, net: string, quantity: string}
     */
    public static function sql(string $alias = 'order_items', bool $netted = false): array
    {
        $gross = "CAST(ROUND({$alias}.total * 1000) AS BIGINT)";
        $quantity = "CAST({$alias}.quantity AS BIGINT)";
        if ($netted) {
            $n = self::nettedAlias($alias);
            $gross = "({$gross} - COALESCE({$n}.netted_gross_b, 0))";
            $quantity = "({$quantity} - COALESCE({$n}.netted_quantity, 0))";
        }
        // والمتّفقُ عليه × الكمّيّة إن حُفظ — وكمّيّةُ بند الطلب عددٌ صحيح، فالضربُ بالبيسات لا يقرّب
        $agreed = "(CASE WHEN {$alias}.boutique_agreed_price IS NULL THEN {$gross} ELSE CAST(ROUND({$alias}.boutique_agreed_price * 1000) AS BIGINT) * {$quantity} END)";
        $rate = "CAST(ROUND(COALESCE({$alias}.boutique_rate, 0) * 100) AS BIGINT)";
        $vatRate = "CAST(ROUND(COALESCE({$alias}.boutique_vat_rate, 0) * 100) AS BIGINT)";
        // نصفٌ إلى أعلى بقسمةٍ صحيحة: (2أ + ب) ÷ 2ب
        $vat = "((2 * {$agreed} * {$vatRate} + (10000 + {$vatRate})) / (2 * (10000 + {$vatRate})))";
        $base = "({$agreed} - {$vat})";
        $commission = "(({$base} * {$rate} + 5000) / 10000)";

        return ['gross' => $gross, 'agreed' => $agreed, 'vat' => $vat, 'base' => $base, 'commission' => $commission, 'net' => "({$base} - {$commission})", 'quantity' => $quantity];
    }

    /* ═══════════ ما رُدّ قبل الورقة ═══════════ */

    /**
     * تعريفُ ما رُدّ من البنود قبل ورقتها — مجموعًا لكلّ بند، لمتجرٍ واحد. موضعٌ واحد.
     *
     * يقرؤه الثلاثة: ضمُّ القاعدة (`joinNetted`)، والقراءةُ لصفوفٍ محمّلة (`netted` ثمّ
     * `preloadNetted`) — فلا يفترق ما تقوله الورقةُ عمّا يقوله الكشفُ أو السجلّ. وكلُّ صفٍّ
     * مقرَّبٌ بيساتٍ وحده ثمّ الجمع. والمجموعُ عددٌ صحيح بلغة القاعدتين: في PostgreSQL مجموعُ
     * BIGINT رقمٌ عشريّ، والقسمةُ الصحيحة بعده تصير كسرًا — فيُردّ إلى BIGINT.
     */
    private static function nettedSql(int $businessId): string
    {
        $counted = "'".implode("', '", BoutiqueReturnNetting::COUNTED)."'";

        return 'SELECT n.order_item_id AS netted_item,'
            .' CAST(SUM(CAST(ROUND(n.gross * 1000) AS BIGINT)) AS BIGINT) AS netted_gross_b,'
            .' CAST(SUM(n.quantity) AS BIGINT) AS netted_quantity'
            .' FROM boutique_return_nettings n'
            .' WHERE n.business_id = '.(int) $businessId." AND n.status IN ({$counted})"
            .' GROUP BY n.order_item_id';
    }

    public static function nettedAlias(string $alias): string
    {
        return $alias.'_netted';
    }

    /**
     * ما رُدّ قبل الورقة من هذه البنود — `[رقمُ البند => ['quantity' => قطع, 'gross_b' => بيسات]]`.
     *
     * قراءةٌ واحدة مهما كثرت البنود، وما لم يُردّ منه شيءٌ لا يُذكر. ولا يُسأل المفتاح.
     *
     * @param  list<int>  $orderItemIds
     * @return array<int, array{quantity: int, gross_b: int}>
     */
    public static function netted(int $businessId, array $orderItemIds): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $orderItemIds))));
        if ($ids === []) {
            return [];
        }

        return DB::query()->fromRaw('('.self::nettedSql($businessId).') netted')
            ->whereIntegerInRaw('netted.netted_item', $ids)->get()
            ->mapWithKeys(fn ($r) => [(int) $r->netted_item => ['quantity' => (int) $r->netted_quantity, 'gross_b' => (int) $r->netted_gross_b]])
            ->all();
    }

    /**
     * يكتب على كلّ صفٍّ محمَّل ما رُدّ منه قبل ورقته — فيقرؤه `item` بلا قراءةٍ لكلّ بند.
     *
     * والصفُّ نموذجٌ أو صفٌّ خام، وفيه `id` البند. وعلى النموذج يُكتبان أصلًا لا تغييرًا:
     * لا يحفظهما `save()` في جدول البنود.
     *
     * @param  iterable<object>  $rows
     */
    public static function preloadNetted(iterable $rows, int $businessId): void
    {
        $rows = collect($rows);
        $netted = self::netted($businessId, $rows->map(fn ($r) => (int) ($r->id ?? 0))->all());

        foreach ($rows as $row) {
            $n = $netted[(int) ($row->id ?? 0)] ?? ['quantity' => 0, 'gross_b' => 0];
            if ($row instanceof Model) {
                $row->setAttribute('netted_gross_b', $n['gross_b']);
                $row->setAttribute('netted_quantity', $n['quantity']);
                $row->syncOriginalAttributes(['netted_gross_b', 'netted_quantity']);
            } else {
                $row->netted_gross_b = $n['gross_b'];
                $row->netted_quantity = $n['quantity'];
            }
        }
    }

    /** يضمّ إلى استعلامٍ على بنود الطلبات (`$alias`) ما رُدّ منها قبل ورقتها — تقرؤه `sql($alias)` */
    public static function joinNetted(Builder|\Illuminate\Database\Eloquent\Builder $query, int $businessId, string $alias = 'order_items'): Builder|\Illuminate\Database\Eloquent\Builder
    {
        $n = self::nettedAlias($alias);

        return $query->leftJoin(DB::raw('('.self::nettedSql($businessId).') '.$n), $n.'.netted_item', '=', $alias.'.id');
    }

    /** والضمُّ نفسُه نصًّا — لاستعلامٍ فرعيٍّ يُكتب بيد (`BoutiqueMovements::sheets`) */
    public static function joinNettedSql(int $businessId, string $alias): string
    {
        $n = self::nettedAlias($alias);

        return ' LEFT JOIN ('.self::nettedSql($businessId).') '.$n.' ON '.$n.'.netted_item = '.$alias.'.id';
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
