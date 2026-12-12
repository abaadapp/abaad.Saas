<?php

namespace App\Support;

use App\Exceptions\SettlementRefused;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * البوتيكات — نسبةُ المحلّ ممّا يُباع تحت سقفه.
 *
 * وهي طبقةٌ فوق الأصناف لا نظامٌ إلى جانبها: البيعُ يقع في الصندوق أو في
 * الموقع كما يقع اليوم، والمخزونُ يُخصم كما يُخصم، والتقاريرُ تقرأ ما تقرأ.
 * وما يُضاف أنّ البندَ يذكر صاحبَه ونسبتَه ساعةَ بيعه.
 */
final class Boutiques
{
    /** نوعُ المصروف الذي تُولده التسوية — به تُرشَّح في شاشة المصروفات */
    public const EXPENSE_TYPE = 'تسوية بوتيكات';

    /** مصدرُ قيد الورقة يومَ صدورها — انظر `write` و`accrual` */
    public const ACCRUAL = 'استحقاق بوتيك';

    /**
     * ═══ بضاعةُ البوتيك أمانة ═══
     *
     * هو يملكها حتّى تُباع. فلا يُكتب لها قيدُ تكلفةِ بضاعةٍ مباعة، ولا
     * تدخل قيمةَ مخزون المحلّ — وإلّا حُسب الثمنُ مرّتين: مرّةً تكلفةً يومَ
     * البيع، ومرّةً مصروفًا يومَ التسوية. والربحُ يُقرأ أقلَّ ممّا هو بكلّ
     * قطعةٍ تُباع.
     *
     * فلقطةُ التكلفة على بند البوتيك صفرٌ مهما كُتب في بطاقة الصنف.
     */
    public const CONSIGNED_COST = 0.0;

    /**
     * ═══ وبضاعةُ البوتيك لا تُربط بإضافةٍ ولا بوصفةٍ جديدة — بعد ═══
     *
     * الإضافةُ المرتبطةُ بصنفٍ تُحسب تكلفتُها من بطاقته على المحلّ
     * (`SaleLines::pickAddons`)، ومكوّنُ الوصفة كذلك (`Recipe::unitCost`).
     * وكلاهما لا يقرأ صاحبَ الصنف: فتُكتب قطعةُ البوتيك تكلفةً على المحلّ وهو
     * لم يشترها، ولا يدخل كشفَ البوتيك عنها شيء، ولا يُستحقّ له قرش. ومن ربطها
     * يظنّ أنّ البوتيك سيُحاسَب عنها.
     *
     * فيُردّ الربطُ **الجديد** ما لم يُفتح للمتجر سجلُّ مستحقّات المكوّنات. وما رُبط قبل
     * اليوم (`$kept`) يبقى كما هو: إضافةٌ تُحفظ بربطها القائم، ومكوّنٌ تُزاد
     * كمّيّتُه، لا يُردّان — ولا تُمسّ فاتورةٌ مضت.
     *
     * ═══ ومتجرٌ فُتح له السجلّ ═══
     *
     * يُربط فيه صنفُ البوتيك ويُستحقّ له ثمنُه عند البيع (`BoutiqueDues`). إلّا
     * ما لا يُحسب مستحقُّه بدقّة: صنفٌ له مقاسات، أو بلا سعر — يُردّ بسببه.
     */
    public static function refuseNewLink(int $businessId, ?int $kept = null): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) use ($businessId, $kept): void {
            if ($value === null || $value === '' || ($kept !== null && (int) $value === $kept)) {
                return;
            }

            $owned = Product::where('business_id', $businessId)->whereKey((int) $value)
                ->whereNotNull('boutique_id')->withCount('variants')->first();
            if (! $owned) {
                return;
            }

            if (! BoutiqueDues::active($businessId) || Vat::enabled($businessId)) {
                $fail(__('هذا الصنف ملكُ بوتيك — ربطُه هنا لا يُنشئ للبوتيك مستحقًّا بعد. اختر صنفًا يملكه المتجر.'));
            } elseif ($owned->variants_count > 0) {
                $fail(__('«:name» له مقاسات — لا يدخل باقةً ولا إضافةً حتى يُحفظ سعرُ مقاسه.', ['name' => $owned->name]));
            } elseif ((float) $owned->price <= 0) {
                $fail(__('«:name» بلا سعر — لا يُعرف مستحقُّه.', ['name' => $owned->name]));
            }
        };
    }

    /* ═══════════ البابُ مفتوحٌ لمن فُتح له ═══════════ */

    /**
     * أيُؤوي هذا المحلُّ بوتيكات؟
     *
     * ومن لا، لا يرى تبويبًا ولا حقلًا ولا يُكتب على بنوده شيء — فالميزةُ
     * لا تُثقل شاشةَ من لا يستعملها، ولا تُغيّر عليه بيعةً واحدة.
     */
    public static function hosts(?Business $business): bool
    {
        return (bool) ($business?->boutiques_enabled ?? false);
    }

    /**
     * أخلف البابِ شيءٌ لهذا المحلّ؟ — مفتاحُه، أو بوتيكٌ قائمٌ عنده.
     *
     * والصفُّ يفتح البابَ ولو أُطفئ المفتاح. فالمفتاحُ أُطفئ مرّةً بلا أن
     * يطلبه أحد — كلُّ حفظةِ اسمٍ أو هاتفٍ في شاشة الشركات كانت تُطفئه
     * (أُصلح) — والبيعُ لا يتوقّف بإطفائه: `attribute` تقرأ البوتيك من
     * بطاقة الصنف، فتبقى بنودُه تُكتب بنسبته وتكلفتُها صفر.
     *
     * فكان التاجرُ يُحرم شاشةَ مالٍ ما زال يُحسب: بضاعةُ أمانةٍ تُباع، ودَينٌ
     * لصاحبها يكبر، وكشفُه ٤٠٤ — فلا يراه ولا يُسوّيه ولا يعرف كم عليه.
     *
     * ومن لا بوتيكَ عنده أصلًا يبقى على حاله: لا تبويبَ ولا شاشة.
     */
    public static function holds(?Business $business): bool
    {
        if ($business === null) {
            return false;
        }

        return self::hosts($business)
            || Boutique::where('business_id', $business->id)->exists();
    }

    /** يقطع الطلبَ عمّن لا شيءَ خلف بابه — 404 لا 403: لا وجودَ للشاشة عنده */
    public static function enforce(?Business $business): void
    {
        abort_unless(self::holds($business), 404);
    }

    /* ═══════════ مُرشِّحُ «لمن هذا الصنف؟» ═══════════ */

    /** قيمةُ المُرشِّح لأصناف المحلّ نفسِه — ما لا بوتيكَ عليه */
    public const OWN = 'own';

    /**
     * بوتيكاتُ هذا المحلّ خياراتٍ لقائمة — أو لا شيء لمن لا شيءَ خلف بابه.
     *
     * وبـ`holds` لا بـ`hosts`: مفتاحٌ أُطفئ لا يُخفي بوتيكًا ما زال على
     * رفّه صنفٌ يُباع — انظر `holds`.
     *
     * @return list<array{value: int, label: string, active: bool}>
     */
    public static function options(?Business $business): array
    {
        if (! self::holds($business)) {
            return [];
        }

        return Boutique::where('business_id', $business->id)->orderBy('name')->orderBy('id')
            ->get(['id', 'name', 'name_en', 'active'])
            ->map(fn (Boutique $b) => ['value' => (int) $b->id, 'label' => $b->label(), 'active' => (bool) $b->active])
            ->values()->all();
    }

    /**
     * ما يطلبه الرابطُ مُرشِّحًا: `null` للكلّ، و`OWN` لأصناف المحلّ، أو بوتيكٌ بعينه.
     *
     * وموضعٌ واحد يُقرأ منه — قائمةُ المنتجات والتقريرُ وملفّاتُه — فلا
     * يقبل أحدُها قيمةً يردّها الآخر.
     *
     * ═══ وما لا يصحّ يُقرأ «الكلّ» ═══
     *
     * بوتيكٌ من متجرٍ آخر لا يُرشَّح به ولا يُسمّى: يُردّ `null` كأنّه لم
     * يُطلب، فلا يُعرف من الردّ أهو موجودٌ عند غيرك أم لا. ومن لا بوتيكَ
     * عنده يُردّ كذلك — فلا يتغيّر عليه شيء ولو كتب المُرشِّحَ بيده.
     */
    public static function scope(?Business $business, mixed $raw): string|Boutique|null
    {
        if (! is_string($raw) && ! is_int($raw)) {
            return null;
        }

        $raw = trim((string) $raw);

        if ($raw === '' || ! self::holds($business)) {
            return null;
        }

        if ($raw === self::OWN) {
            return self::OWN;
        }

        if (! ctype_digit($raw)) {
            return null;
        }

        return Boutique::where('business_id', $business->id)->find((int) $raw);
    }

    /** اسمُ المُرشِّح كما يُطبع فوق ورقة — انظر `scope` */
    public static function scopeLabel(string|Boutique|null $scope): string
    {
        return match (true) {
            $scope === null => __('كل المبيعات'),
            $scope === self::OWN => __('منتجات المتجر'),
            default => __('بوتيك: :name', ['name' => $scope->label()]),
        };
    }

    /**
     * بنودُ ما بِيع في نطاقٍ — لبوتيكٍ، أو لأصناف المحلّ.
     *
     * ═══ والبندُ هو الوحدة لا الطلب ═══
     *
     * فاتورةٌ واحدة قد تجمع صنفَ المحلّ وصنفَ بوتيكين. فلو قيس البوتيكُ
     * بمجموع الطلب لَنُسب إليه ما باعه غيرُه. فيُجمع من بنوده وحدها.
     *
     * ═══ والنسبةُ من لقطة البند ═══
     *
     * `order_items.boutique_id` و`boutique_rate` كُتبا ساعةَ البيع — لا
     * `products.boutique_id` اليوم ولا `commission_rate` اليوم. فصنفٌ يُنقل
     * أو نسبةٌ تُرفع لا يُغيّران رقمًا من الماضي.
     *
     * و«ما بِيع» هو `Order::scopeSold` كما في النظام كلّه، والقناةُ من
     * `SalesChannel::scope` — لا قاعدةَ ثانيةً تُكتب هنا.
     */
    public static function soldLines(
        int $businessId,
        string|Boutique $scope,
        ?Carbon $start = null,
        ?Carbon $end = null,
        ?int $branchId = null,
        ?string $channel = null,
    ) {
        $orders = SalesChannel::scope(
            Order::where('business_id', $businessId)->sold()
                ->when($start, fn ($q) => $q->where('ordered_at', '>=', $start))
                ->when($end, fn ($q) => $q->where('ordered_at', '<=', $end))
                ->when($branchId, fn ($q) => $q->where('branch_id', $branchId)),
            $channel,
        )->select('id');

        return OrderItem::query()
            ->whereIn('order_items.order_id', $orders)
            ->when(
                $scope === self::OWN,
                fn ($q) => $q->whereNull('order_items.boutique_id'),
                fn ($q) => $q->where('order_items.boutique_id', $scope->id),
            );
    }

    /**
     * أرقامُ النطاق من بنوده — إجماليٌّ وعمولةٌ وصافٍ وكميّة.
     *
     * والعمولةُ والصافي لكلّ بندٍ بنسبته ساعةَ بيعه ثمّ الجمع — `BoutiqueMoney::sql`، كما
     * في الكشف والورقة. ولأصناف المحلّ لا عمولةَ ولا مستحقّ — فهما صفر.
     *
     * وللبوتيك معها بنودُه في فواتير العملاء بلا طلب — بلقطتها، وبيوم الفاتورة
     * (`BoutiqueInvoiceDues::sold`). وهي بلا قناة: تُقرأ حين لا تُختار قناة.
     * و`awaiting_net` منها ما لم يكتمل تحصيلُه: بِيع ولم يصر مستحقَّ الدفع.
     *
     * @return array{gross: float, commission: float, net: float, quantity: float, orders: int, lines: int, invoices: int, awaiting_net: float}
     */
    public static function soldTotals(
        int $businessId,
        string|Boutique $scope,
        ?Carbon $start = null,
        ?int $branchId = null,
        ?string $channel = null,
        // آخرُ لحظةٍ داخل الفترة — `soldLines` تقرؤها شاملة
        ?Carbon $end = null,
    ): array {
        // القرار 2: التقريبُ على البند لمتجرٍ شغّله وحده — وإلّا فقاعدةُ main حرفًا (`BoutiqueSwitches::LINE_ROUNDING`)
        return $scope !== self::OWN && BoutiqueSwitches::on($businessId, BoutiqueSwitches::LINE_ROUNDING)
            ? self::soldTotalsByLine($businessId, $scope, $start, $branchId, $channel, $end)
            : self::soldTotalsAsMain($businessId, $scope, $start, $branchId, $channel, $end);
    }

    /**
     * قاعدةُ main: المجموعُ مرّةً ثمّ التقريب — وفواتيرُ العملاء بلقطتها.
     *
     * وما رُدّ من بندٍ بإشعارٍ قبل ورقته يُطرح منه قبل الجمع — إجماليًّا وكمّيّةً وعمولةً بنسبة البند
     * (`BoutiqueMoney::joinNetted`). وجدولُه فارغٌ ما دام الخصمُ مطفأً: يُطرح صفرٌ، فالأرقامُ أرقامُ main.
     */
    private static function soldTotalsAsMain(
        int $businessId,
        string|Boutique $scope,
        ?Carbon $start = null,
        ?int $branchId = null,
        ?string $channel = null,
        // آخرُ لحظةٍ داخل الفترة — `soldLines` تقرؤها شاملة
        ?Carbon $end = null,
    ): array {
        // وبندٌ يحمل قاعدتَه بنفسه يُحسب بها بندًا بندًا (`BoutiqueMoney::carriesItsRule`) — والعاديُّ كما في main
        $ruled = BoutiqueMoney::carriesItsRuleSql();
        $sql = BoutiqueMoney::sql('order_items', true);
        $n = BoutiqueMoney::nettedAlias('order_items');
        $row = BoutiqueMoney::joinNetted(self::soldLines($businessId, $scope, $start, $end, $branchId, $channel), $businessId)
            ->selectRaw('COALESCE(SUM(order_items.total), 0) as gross')
            ->selectRaw("COALESCE(SUM(COALESCE({$n}.netted_gross_b, 0)), 0) as netted_gross_b")
            /*
             * و`100.0` لا `100`: SQLite تقسم العددين الصحيحين قسمةً صحيحة — بندٌ
             * باثني عشر بنسبة عشرين كانت عمولتُه ٢ لا ٢٫٤. وPostgreSQL تقسم
             * عشريًّا في الحالين، فالإنتاجُ لم يتأثّر؛ والصحيحُ واحدٌ على المحرّكين.
             */
            ->selectRaw("COALESCE(SUM(CASE WHEN {$ruled} THEN 0 ELSE (order_items.total - COALESCE({$n}.netted_gross_b, 0) / 1000.0) * COALESCE(order_items.boutique_rate, 0) / 100.0 END), 0) as commission")
            ->selectRaw("COALESCE(SUM(CASE WHEN {$ruled} THEN {$sql['commission']} ELSE 0 END), 0) as ruled_commission_b")
            ->selectRaw("COALESCE(SUM(CASE WHEN {$ruled} THEN {$sql['vat']} ELSE 0 END), 0) as ruled_vat_b")
            ->selectRaw("COALESCE(SUM(CASE WHEN {$ruled} THEN {$sql['gross']} - {$sql['agreed']} ELSE 0 END), 0) as ruled_adjustment_b")
            ->selectRaw('COALESCE(SUM('.$sql['quantity'].'), 0) as quantity')
            ->selectRaw('COUNT(DISTINCT order_items.order_id) as order_count')
            ->selectRaw('COUNT(*) as line_count')
            ->toBase()->first();

        $gross = round((float) $row->gross - Baisa::toMoney((int) $row->netted_gross_b), 3);
        $commission = $scope === self::OWN ? 0.0 : round(round((float) $row->commission, 3) + Baisa::toMoney((int) $row->ruled_commission_b), 3);
        // ضريبةٌ أُخرجت قبل العمولة من بنودٍ حملت قاعدتَها — صفرٌ والسياساتُ مطفأة
        $ruledVat = $scope === self::OWN ? 0.0 : round(Baisa::toMoney((int) $row->ruled_vat_b) + Baisa::toMoney((int) $row->ruled_adjustment_b), 3);

        // وفواتيرُ العملاء لمتجرٍ يقرؤها وحده (`BoutiqueInvoiceDues::used`) — ومن لم يُشعلها يرى ما في main حرفًا
        $invoicesRead = $scope !== self::OWN && BoutiqueInvoiceDues::used($businessId);
        $sold = ! $invoicesRead || ($channel !== null && $channel !== '') ? null
            : BoutiqueInvoiceDues::sold($businessId, (int) $scope->id, $start, $end, $branchId);
        $invoiced = $sold === null ? null : BoutiqueInvoiceDues::totals($sold);
        $awaiting = $sold === null ? 0.0 : BoutiqueInvoiceDues::totals($sold
            ->whereNull('boutique_invoice_lines.boutique_settlement_id')->whereNull('boutique_invoice_lines.collected_at'))['net'];

        $gross = round($gross + ($invoiced['gross'] ?? 0.0), 3);
        $commission = round($commission + ($invoiced['commission'] ?? 0.0), 3);

        return [
            'gross' => $gross,
            'commission' => $commission,
            'net' => $scope === self::OWN ? 0.0 : round($gross - $commission - $ruledVat, 3),
            'quantity' => round((float) $row->quantity + ($invoiced['quantity'] ?? 0.0), 3),
            'orders' => (int) $row->order_count,
            'lines' => (int) $row->line_count + ($invoiced['lines'] ?? 0),
        ] + ($invoicesRead ? ['invoices' => $invoiced['invoices'] ?? 0, 'awaiting_net' => $awaiting] : []);
    }

    /** القرار 2 (ب): كلُّ بندٍ إلى أقرب بيسة ثمّ الجمع (`BoutiqueMoney::sql`) — وما رُدّ قبل الورقة مطروحٌ من بنده */
    private static function soldTotalsByLine(
        int $businessId,
        string|Boutique $scope,
        ?Carbon $start = null,
        ?int $branchId = null,
        ?string $channel = null,
        // آخرُ لحظةٍ داخل الفترة — `soldLines` تقرؤها شاملة
        ?Carbon $end = null,
    ): array {
        $sql = BoutiqueMoney::sql('order_items', true);
        $row = BoutiqueMoney::joinNetted(self::soldLines($businessId, $scope, $start, $end, $branchId, $channel), $businessId)
            ->selectRaw('COALESCE(SUM('.$sql['gross'].'), 0) as gross_b')
            // بيساتٌ صحيحة لكلّ بند: لا تقسم SQLite عددين صحيحين فتُسقط الكسر، ولا يُقرَّب المجموعُ مرّةً فيخالف الورقة
            ->selectRaw('COALESCE(SUM('.$sql['commission'].'), 0) as commission_b')
            ->selectRaw('COALESCE(SUM('.$sql['net'].'), 0) as net_b')
            ->selectRaw('COALESCE(SUM('.$sql['quantity'].'), 0) as quantity')
            ->selectRaw('COUNT(DISTINCT order_items.order_id) as order_count')
            ->selectRaw('COUNT(*) as line_count')
            ->toBase()->first();

        $gross = Baisa::toMoney((int) $row->gross_b);
        $commission = $scope === self::OWN ? 0.0 : Baisa::toMoney((int) $row->commission_b);
        $net = $scope === self::OWN ? 0.0 : Baisa::toMoney((int) $row->net_b);

        // وفواتيرُ العملاء لمتجرٍ يقرؤها وحده (`BoutiqueInvoiceDues::used`) — ومن لم يُشعلها يرى ما في main حرفًا
        $invoicesRead = $scope !== self::OWN && BoutiqueInvoiceDues::used($businessId);
        $sold = ! $invoicesRead || ($channel !== null && $channel !== '') ? null
            : BoutiqueInvoiceDues::sold($businessId, (int) $scope->id, $start, $end, $branchId);
        $invoiced = $sold === null ? null : BoutiqueInvoiceDues::totals($sold);
        $awaiting = $sold === null ? 0.0 : BoutiqueInvoiceDues::totals($sold
            ->whereNull('boutique_invoice_lines.boutique_settlement_id')->whereNull('boutique_invoice_lines.collected_at'))['net'];

        $gross = round($gross + ($invoiced['gross'] ?? 0.0), 3);
        $commission = round($commission + ($invoiced['commission'] ?? 0.0), 3);

        return [
            'gross' => $gross,
            'commission' => $commission,
            'net' => round($net + ($invoiced['net'] ?? 0.0), 3),
            'quantity' => round((float) $row->quantity + ($invoiced['quantity'] ?? 0.0), 3),
            'orders' => (int) $row->order_count,
            'lines' => (int) $row->line_count + ($invoiced['lines'] ?? 0),
        ] + ($invoicesRead ? ['invoices' => $invoiced['invoices'] ?? 0, 'awaiting_net' => $awaiting] : []);
    }

    /* ═══════════ النسبةُ ساعةَ البيع ═══════════ */

    /**
     * لكلّ سطرٍ في السلّة: صاحبُه ونسبتُه — أو `null` إن كان صنفَ المحلّ.
     *
     * ويُقرأ من الصنف لا ممّا أرسلته الشاشة: البوتيكُ ليس خيارًا يختاره
     * الكاشير، هو صفةُ الصنف. ولو قُرئ من الطلب لَأمكن أن يُنسب بيعٌ إلى
     * بوتيكٍ لا صنفَ له فيه.
     *
     * @param  array<int, array{product?: \App\Models\Product|null}>  $lines
     * @return array<int, array{id: int, name: string, rate: float, vat: ?float}|null>
     */
    public static function attribute(int $businessId, array $lines): array
    {
        $ids = collect($lines)
            ->map(fn ($l) => (int) (($l['product'] ?? null)?->boutique_id ?? 0))
            ->filter(fn ($id) => $id > 0)->unique()->values();

        if ($ids->isEmpty()) {
            return array_fill(0, count($lines), null);
        }

        $boutiques = Boutique::where('business_id', $businessId)
            ->whereIn('id', $ids->all())->get()->keyBy('id');
        $rule = BoutiqueMoney::rule($businessId);
        // والسياسةُ المقترحة مطفأةٌ لكلّ متجرٍ حتّى يُكتب يومُها (`BoutiquePolicy`)
        $policy = BoutiquePolicy::on($businessId);

        $out = [];
        foreach (array_values($lines) as $i => $l) {
            $b = $boutiques->get((int) (($l['product'] ?? null)?->boutique_id ?? 0));
            $variant = $l['variant'] ?? null;
            // الاتّفاقُ يُحلّ مرّةً واحدة: سعرُه وهويّتُه من السطر نفسِه — فلا يفترق المرجعُ عن السعر
            $agreement = $policy && $b !== null
                ? BoutiquePolicy::applying($businessId, $l['product'] ?? null, is_object($variant) ? (int) $variant->id : (is_numeric($variant) ? (int) $variant : null))
                : null;

            $out[$i] = $b === null ? null : [
                'id' => (int) $b->id,
                // الاسمُ لقطةٌ كذلك: بوتيكٌ يُغادر ويُحذف لا يُفقد كشفًا صدر معناه
                'name' => (string) $b->name,
                'rate' => round((float) $b->commission_rate, 2),
                // وما يُخرَج من سعره قبل العمولة — `null` في القاعدة القائمة (`BoutiqueMoney`)
                'vat' => BoutiqueMoney::vatInside($businessId, $l['product'] ?? null, $rule),
                // وبالسياسة: سعرُ الاتّفاق ساعةَ البيع، وحصّتُه تنتظر تحصيلَ بيعها
                'agreed' => $agreement === null ? null : round((float) $agreement->price, 3),
                'agreement' => $agreement?->id === null ? null : (int) $agreement->id,
                'policy' => $policy ? BoutiquePolicy::COLLECTED : null,
            ];
        }

        return $out;
    }

    /**
     * أعمدةُ البند التي يكتبها البائعان — الصندوق والموقع.
     *
     * وموضعٌ واحد يكتبها: ثلاثةُ أعمدةٍ تُنسخ في ثلاثة مواضع تفترق يومًا،
     * فيُكتب المعرّفُ بلا نسبة — وبندٌ بلا نسبةٍ لا يدخل كشفَ حساب.
     *
     * وتكلفتُه صفرٌ: الأمانةُ لا تُكلّف المحلَّ شيئًا — انظر `CONSIGNED_COST`.
     *
     * @param  array{id: int, name: string, rate: float, vat?: ?float}|null  $at
     * @return array<string, mixed>
     */
    public static function itemColumns(?array $at, float $cost): array
    {
        if ($at === null) {
            return ['boutique_id' => null, 'boutique_name' => null, 'boutique_rate' => null, 'boutique_vat_rate' => null, 'boutique_agreed_price' => null, 'boutique_price_agreement_id' => null, 'boutique_policy' => null, 'cost' => $cost];
        }

        return [
            'boutique_id' => $at['id'],
            'boutique_name' => $at['name'],
            'boutique_rate' => $at['rate'],
            'boutique_vat_rate' => $at['vat'] ?? null,
            'boutique_agreed_price' => $at['agreed'] ?? null,
            // أيُّ اتّفاقٍ سعّره — مرجعٌ للتدقيق لا يقرؤه حساب
            'boutique_price_agreement_id' => $at['agreement'] ?? null,
            'boutique_policy' => $at['policy'] ?? null,
            'cost' => self::CONSIGNED_COST,
        ];
    }

    /* ═══════════ كشفُ الحساب ═══════════ */

    /** من أين سطرُ الكشف: بنودُ الطلبات، أو فواتيرُ العملاء بلا طلب */
    public const FROM_ORDERS = 'orders';

    public const FROM_INVOICES = 'invoices';

    /** الشهرُ كما يُكتب: «2027-02» — ومن أرسل غيرَه رُدّ إلى شهر اليوم */
    public static function period(?string $raw): string
    {
        return is_string($raw) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $raw)
            ? $raw
            : now()->format('Y-m');
    }

    /**
     * أانتهى هذا الشهر؟ — خبرٌ للشاشة لا شرطٌ للتسوية.
     *
     * ═══ وكان شرطًا فصار خبرًا ═══
     *
     * كانت الوحدةُ شهرًا، فمن سوّى في العاشر أغلق البابَ على عشرين يومًا:
     * ما يُباع في بقيّتها لا يجد تسويةً تحمله، ولا تصرخ شاشةٌ ولا يختلّ
     * ميزان — يضيع مالُ البوتيك صامتًا. فكان الجاري لا يُسوَّى أصلًا.
     *
     * وصارت الوحدةُ مدّةً (انظر `coverFrom`)، فزال سببُ المنع: يُسوّي متى
     * شاء، وما بعد تسويته تحمله التي تليها.
     *
     * ويبقى الخبرُ نافعًا: شهرٌ ما زال يبيع تسويتُه **جزئيّة**، وتُقال له
     * ذلك قبل أن يُصدرها فلا يظنّها ختامَ الشهر.
     */
    public static function isClosed(string $period): bool
    {
        return $period < now()->format('Y-m');
    }

    /* ═══════════ ما لم يُسوَّ بعد ═══════════ */

    /**
     * بنودُ البوتيك في هذا الشهر التي لم تحملها ورقةٌ بعد.
     *
     * ═══ والختمُ هو القاعدة لا الوقت ═══
     *
     * قسمةُ الشهر بين وقتين تبدو أبسط، وفيها ثغرةٌ لا تُسدّ: `ordered_at`
     * دقّتُها **ثانية**. فبيعةٌ تقع في الثانية التي أُصدرت فيها الورقة لا
     * يفصلها عن أختها حدّ — إن شملها الحدُّ حُسبت مرّتين، وإن جاوزها لم
     * تُحسب أبدًا. ولا ثالثَ لهما، وكلاهما مالٌ يضيع أو يُدفع مرّتين.
     *
     * والختمُ يقطع السؤال: ما لا رقمَ ورقةٍ عليه لم يُسوَّ. ولا يتعلّق
     * بساعةٍ ولا بدقّةِ عمود.
     */
    private static function unsettled(int $businessId, int $boutiqueId, string $period)
    {
        $from = Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfMonth();

        return OrderItem::query()
            ->where('order_items.boutique_id', $boutiqueId)
            ->whereNull('order_items.boutique_settlement_id')
            ->whereIn('order_items.order_id', Order::where('business_id', $businessId)->sold()
                ->whereBetween('ordered_at', [$from, (clone $from)->endOfMonth()])->select('id'))
            // وما بيع بالسياسة لا تحمله ورقةٌ قبل اكتمال تحصيل طلبه (`BoutiquePolicy`)
            ->where(fn ($q) => $q->whereNull('order_items.boutique_policy')
                ->orWhereIn('order_items.order_id', Order::where('business_id', $businessId)->whereRaw(BoutiquePolicy::orderCollectedSql())->select('id')));
    }

    /**
     * ما بِيع لبوتيكٍ في شهر — صنفًا صنفًا، ثمّ مجموعًا.
     *
     * ═══ والحسبةُ من لقطة البند لا من بطاقة البوتيك ═══
     *
     * النسبةُ تُقرأ من `boutique_rate` المكتوبة ساعةَ البيع. فبوتيكٌ تُرفع
     * نسبتُه اليوم لا تُعاد به حسبةُ ما بِيع أمس — وهو المال الذي اتُّفق
     * عليه، لا الذي يُتّفق عليه غدًا.
     *
     * والملغى يخرج: `Order::scopeSold` هي قاعدةُ «ما بِيع» في النظام كلِّه.
     *
     * @return array{
     *     period: string, from: string, to: string, from_at: string, to_at: string, partial: bool,
     *     lines: list<array<string, mixed>>,
     *     gross: float, commission: float, net: float, quantity: float, lines_count: int
     * }
     */
    public static function statement(int $businessId, int $boutiqueId, string $period, ?bool $byLine = null): array
    {
        // القرار 2: ورقةٌ تُقرّب بندًا بندًا لمتجرٍ شغّله وحده — وإلّا فقاعدةُ main حرفًا. والإصدارُ يقرؤه تحت قفل المتجر ويمرّره
        $byLine ??= BoutiqueSwitches::on($businessId, BoutiqueSwitches::LINE_ROUNDING);

        return $byLine ? self::statementByLine($businessId, $boutiqueId, $period) : self::statementAsMain($businessId, $boutiqueId, $period);
    }

    /** قاعدةُ main: كلُّ صنفٍ بنسبته يُجمع ثمّ تُقرَّب عمولتُه على السطر — وبنودُ الفواتير بلقطتها */
    private static function statementAsMain(int $businessId, int $boutiqueId, string $period): array
    {
        $month = Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfMonth();

        /*
         * وما حملته ورقةٌ لا يُعاد في كشف.
         *
         * كشفٌ يُعيد ما سُوِّي ودُفع يُطالَب به مرّتين، وصاحبُ المحلّ لا
         * يميّز الجديدَ من القديم — فيدفع أو يجادل، وكلاهما خسارة.
         */
        $rows = self::unsettled($businessId, $boutiqueId, $period)
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->orderBy('orders.ordered_at')
            // صفوفٌ لا نماذج: شهرُ بوتيكٍ بآلاف البنود يُجمع ولا يُعدَّل
            ->toBase()->get([
                'order_items.id', 'order_items.product_id', 'order_items.name', 'order_items.variant_name',
                'order_items.quantity', 'order_items.total', 'order_items.boutique_rate', 'order_items.boutique_vat_rate', 'order_items.boutique_agreed_price',
                'orders.ordered_at',
            ]);
        // وما رُدّ منها بإشعارٍ قبل الورقة يُطرح من بنده قبل الجمع — قراءةٌ واحدة لكلّ الصفوف (`BoutiqueMoney::preloadNetted`).
        // وجدولُه فارغٌ ما دام الخصمُ مطفأً: يُطرح صفرٌ، فالورقةُ ورقةُ main حرفًا
        BoutiqueMoney::preloadNetted($rows, $businessId);

        // وبنودُ فواتير العملاء التي اكتمل تحصيلُها في الشهر — بلقطتها ساعةَ الإصدار (`BoutiqueInvoiceDues`)
        $invoiced = BoutiqueInvoiceDues::ready($businessId, $boutiqueId, $period)
            ->orderBy('boutique_invoice_lines.collected_at')->orderBy('boutique_invoice_lines.id')->toBase()->get();

        // وحدّا الورقة ما شملته فعلًا — لا أوّلُ الشهر وآخرُه على الإطلاق
        // والصفوفُ مرتّبةٌ بوقتها: طرفاها يكفيان، ولا يُقرأ وقتُ كلّ بند
        $moments = collect([$rows->first()?->ordered_at, $rows->last()?->ordered_at, $invoiced->first()?->collected_at, $invoiced->last()?->collected_at])
            ->filter()->map(fn ($at) => Carbon::parse($at))->sort()->values();
        $from = $moments->first() ?? $month;
        $to = $moments->last() ?? $month;

        $lines = [];
        // وما حمل قاعدتَه بنفسه ساعةَ بيعه يُحسب بها بندًا بندًا بالبيسة (`BoutiqueMoney::carriesItsRule`)
        $ruled = [];
        foreach ($rows as $r) {
            if (BoutiqueMoney::carriesItsRule($r)) {
                $rate = round((float) ($r->boutique_rate ?? 0), 2);
                $key = 'r|'.((int) $r->product_id).'|'.$r->name.'|'.($r->variant_name ?? '').'|'.$rate.'|'.round((float) $r->boutique_vat_rate, 2).'|'.($r->boutique_agreed_price === null ? '' : round((float) $r->boutique_agreed_price, 3));
                $ruled[$key] ??= [
                    'product_id' => $r->product_id ? (int) $r->product_id : null, 'name' => (string) $r->name, 'variant' => $r->variant_name,
                    'rate' => $rate, 'source' => self::FROM_ORDERS, 'quantity' => 0.0, 'gross' => 0, 'adjustment' => 0, 'vat' => 0, 'commission' => 0, 'net' => 0,
                ];
                $part = BoutiqueMoney::item($r);
                $ruled[$key]['quantity'] += (float) $r->quantity - $r->netted_quantity;
                foreach (['gross', 'adjustment', 'vat', 'commission', 'net'] as $k) {
                    $ruled[$key][$k] += $part[$k];
                }

                continue;
            }
            /*
             * والمفتاحُ الصنفُ ونسبتُه معًا.
             *
             * صنفٌ بِيع قبل تغيير النسبة وبعده سطران لا سطر: جمعُهما في سطرٍ
             * واحد يُجبر على كتابة نسبةٍ واحدةٍ لا تصدق على نصفه.
             */
            $rate = round((float) ($r->boutique_rate ?? 0), 2);
            $key = ((int) $r->product_id).'|'.$r->name.'|'.($r->variant_name ?? '').'|'.$rate;

            $lines[$key] ??= [
                'product_id' => $r->product_id ? (int) $r->product_id : null,
                'name' => (string) $r->name,
                'variant' => $r->variant_name,
                'rate' => $rate,
                'source' => self::FROM_ORDERS,
                'quantity' => 0.0,
                'gross' => 0.0,
                'commission' => 0.0,
                'net' => 0.0,
            ];

            $lines[$key]['quantity'] += (float) $r->quantity - $r->netted_quantity;
            $lines[$key]['gross'] += (float) $r->total - Baisa::toMoney((int) $r->netted_gross_b);
        }

        $gross = 0.0;
        $commission = 0.0;
        $quantity = 0.0;

        foreach ($lines as $k => $l) {
            // والتقريبُ على السطر لا على المجموع: السطرُ هو ما يُراجَع ويُجمَع بيدٍ
            $lineGross = round($l['gross'], 3);
            $lineCommission = BoutiqueMoney::groupCommission($lineGross, $l['rate']);

            $lines[$k]['gross'] = $lineGross;
            $lines[$k]['commission'] = $lineCommission;
            $lines[$k]['net'] = round($lineGross - $lineCommission, 3);
            $lines[$k]['quantity'] = round($l['quantity'], 3);

            $gross += $lineGross;
            $commission += $lineCommission;
            $quantity += $lines[$k]['quantity'];
        }

        // والبنودُ التي حملت قاعدتَها: مجموعُ بيساتها كما هي — وضريبتُها المُخرَجة قبل العمولة خارجُ الصافي
        $vat = 0.0;
        $adjustment = 0.0;
        $invoiceRule = false;
        foreach ($ruled as $k => $l) {
            $l['quantity'] = round($l['quantity'], 3);
            foreach (['gross', 'adjustment', 'vat', 'commission', 'net'] as $sum) {
                $l[$sum] = Baisa::toMoney($l[$sum]);
            }
            $lines[$k] = $l;
            $gross += $l['gross'];
            $commission += $l['commission'];
            $vat += $l['vat'];
            // وما بين ما دفعه العميلُ والمتّفقِ عليه — للمتجر أو عليه (#278)
            $adjustment += $l['adjustment'];
            $quantity += $l['quantity'];
        }

        /*
         * ═══ وبنودُ الفواتير بلقطتها — لا تُعاد حسبتُها هنا ═══
         *
         * عمولةُ كلّ بندٍ وصافيه كُتبا ساعةَ الإصدار بالبيسة، فيُجمعان كما هما ناقصًا
         * ما رُدّ. وسطرُها غيرُ سطر الطلبات ولو تشابه الصنفُ والنسبة: ذاك يُقرَّب على
         * المجموع، وهذا مجموعُ ما قُرِّب.
         */
        foreach ($invoiced as $l) {
            $rate = round((float) $l->rate, 2);
            // والقطعةُ داخل باقةٍ سطرٌ غيرُ سطر بيعها منفردة: ثمنُها كاملًا، وباقتُها معها (#277)
            $piece = $l->kind === BoutiqueInvoiceLine::PIECE;
            $key = 'i|'.$l->kind.'|'.((int) $l->product_id).'|'.$l->name.'|'.$rate.'|'.($piece ? $l->parent_name : '');
            $lines[$key] ??= [
                'product_id' => $l->product_id ? (int) $l->product_id : null,
                'name' => (string) $l->name,
                'variant' => null,
                'rate' => $rate,
                'piece' => $piece,
                'parent' => $piece ? $l->parent_name : null,
                'source' => self::FROM_INVOICES,
                'quantity' => 0.0,
                'gross' => 0.0,
                'commission' => 0.0,
                'net' => 0.0,
            ];
            $part = [
                'quantity' => round((float) $l->quantity - (float) $l->returned_quantity, 3),
                'gross' => round((float) $l->gross - (float) $l->returned_gross, 3),
                'commission' => round((float) $l->commission - (float) $l->returned_commission, 3),
                'net' => round((float) $l->net - (float) $l->returned_net, 3),
            ];
            foreach ($part as $k => $v) {
                $lines[$key][$k] = round($lines[$key][$k] + $v, 3);
            }
            /*
             * وبندُ الفاتورة لقطتُه كما حُفظت: صافيه المحفوظ هو ما يُستحقّ. فما بين إجماليّه وعمولته
             * وصافيه سعرٌ متّفقٌ عليه (#278) أو ضريبةٌ أُخرجت قبل العمولة (#272) — يُقرأ كما حُفظ، صفرٌ لغيرهما.
             */
            $adjust = $l->agreed_price === null ? 0.0 : round($part['gross'] - Baisa::toMoney(BoutiqueMoney::gross($part['quantity'], (float) $l->agreed_price)), 3);
            $lineVat = round($part['gross'] - $adjust - $part['commission'] - $part['net'], 3);
            $adjustment += $adjust;
            $vat += $lineVat;
            $invoiceRule = $invoiceRule || $adjust != 0.0 || $lineVat != 0.0;
            $gross += $part['gross'];
            $commission += $part['commission'];
            $quantity += $part['quantity'];
        }

        $lines = array_values($lines);
        usort($lines, fn ($a, $b) => $b['gross'] <=> $a['gross']);

        /*
         * ═══ ومستحقّاتُ المكوّنات في الكشف نفسِه — بطريقتها ═══
         *
         * المنفردُ أعلاه إجماليٌّ وعمولةٌ وصافٍ كما كان. والمكوّناتُ ثمنُ قطعٍ
         * دخلت باقاتٍ، لا عمولةَ عليها، تُجمع من دفترها — انظر
         * `BoutiqueDues::statement`. والمطلوبُ سدادُه مجموعُ الصافيين.
         */
        $components = BoutiqueDues::statement($businessId, $boutiqueId, $period);
        if ($components['count'] > 0) {
            $starts = array_filter([$moments->isEmpty() ? null : $from, Carbon::parse($components['from_at'])]);
            $ends = array_filter([$moments->isEmpty() ? null : $to, Carbon::parse($components['to_at'])]);
            $from = min($starts);
            $to = max($ends);
        }

        return [
            'period' => $period,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            // وبالوقت كذلك: يومان متجاوران في مدّتين لا يُفرَّقان بالتاريخ وحده
            'from_at' => $from->toDateTimeString(),
            'to_at' => $to->toDateTimeString(),
            'partial' => ! self::isClosed($period),
            'lines' => $lines,
            'quantity' => round($quantity, 3),
            'gross' => round($gross, 3),
            'commission' => round($commission, 3),
            'net' => round($gross - $adjustment - $commission - $vat, 3),
            'lines_count' => count($lines),
            'components' => $components,
            'payable' => round($gross - $adjustment - $commission - $vat + $components['net'], 3),
        ] + (BoutiqueInvoiceDues::used($businessId) ? [
            // وما صدرت فواتيرُه ولم يكتمل تحصيلُها — خبرٌ لا يُجمع: لا تحمله ورقةٌ بعد
            'awaiting' => BoutiqueInvoiceDues::totals(BoutiqueInvoiceDues::awaiting($businessId, $boutiqueId)),
            // وما حملته ورقةٌ ثمّ أُلغي تحصيلُ فاتورته — يُراجَع بيد
            'reopened' => BoutiqueInvoiceDues::totals(BoutiqueInvoiceDues::reopened($businessId, $boutiqueId)),
        ] : []) + ($ruled === [] && ! $invoiceRule ? [] : ['vat' => round($vat, 3), 'adjustment' => round($adjustment, 3)]);  // ولمتجرٍ لم يقرأ مستحقَّ الفواتير قطّ: كشفُ main حرفًا
    }

    /** القرار 2 (ب): كلُّ بندٍ إلى أقرب بيسة ثمّ جمعُ بيساتٍ صحيحة (`BoutiqueMoney`) */
    private static function statementByLine(int $businessId, int $boutiqueId, string $period): array
    {
        $month = Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfMonth();

        /*
         * وما حملته ورقةٌ لا يُعاد في كشف.
         *
         * كشفٌ يُعيد ما سُوِّي ودُفع يُطالَب به مرّتين، وصاحبُ المحلّ لا
         * يميّز الجديدَ من القديم — فيدفع أو يجادل، وكلاهما خسارة.
         */
        $rows = self::unsettled($businessId, $boutiqueId, $period)
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->orderBy('orders.ordered_at')
            // صفوفٌ لا نماذج: شهرُ بوتيكٍ بآلاف البنود يُجمع ولا يُعدَّل
            ->toBase()->get([
                'order_items.id', 'order_items.product_id', 'order_items.name', 'order_items.variant_name',
                'order_items.quantity', 'order_items.total', 'order_items.boutique_rate', 'order_items.boutique_vat_rate',
                'order_items.boutique_agreed_price', 'orders.ordered_at',
            ]);
        // وما رُدّ منها بإشعارٍ قبل الورقة — قراءةٌ واحدة لكلّ الصفوف، تطرحه القسمةُ (`BoutiqueMoney::item`)
        BoutiqueMoney::preloadNetted($rows, $businessId);

        // وبنودُ فواتير العملاء التي اكتمل تحصيلُها في الشهر — بلقطتها ساعةَ الإصدار (`BoutiqueInvoiceDues`)
        $invoiced = BoutiqueInvoiceDues::ready($businessId, $boutiqueId, $period)
            ->orderBy('boutique_invoice_lines.collected_at')->orderBy('boutique_invoice_lines.id')->toBase()->get();

        // وحدّا الورقة ما شملته فعلًا — لا أوّلُ الشهر وآخرُه على الإطلاق
        // والصفوفُ مرتّبةٌ بوقتها: طرفاها يكفيان، ولا يُقرأ وقتُ كلّ بند
        $moments = collect([$rows->first()?->ordered_at, $rows->last()?->ordered_at, $invoiced->first()?->collected_at, $invoiced->last()?->collected_at])
            ->filter()->map(fn ($at) => Carbon::parse($at))->sort()->values();
        $from = $moments->first() ?? $month;
        $to = $moments->last() ?? $month;

        $lines = [];
        foreach ($rows as $r) {
            /*
             * والمفتاحُ الصنفُ ونسبتُه معًا.
             *
             * صنفٌ بِيع قبل تغيير النسبة وبعده سطران لا سطر: جمعُهما في سطرٍ
             * واحد يُجبر على كتابة نسبةٍ واحدةٍ لا تصدق على نصفه.
             */
            $rate = round((float) ($r->boutique_rate ?? 0), 2);
            $key = ((int) $r->product_id).'|'.$r->name.'|'.($r->variant_name ?? '').'|'.$rate;

            $lines[$key] ??= [
                'product_id' => $r->product_id ? (int) $r->product_id : null,
                'name' => (string) $r->name,
                'variant' => $r->variant_name,
                'rate' => $rate,
                'source' => self::FROM_ORDERS,
                'quantity' => 0.0,
                // بالبيسات حتّى تكتمل، ثمّ ريالات
                'gross' => 0,
                'adjustment' => 0,
                'vat' => 0,
                'commission' => 0,
                'net' => 0,
            ];

            /*
             * والتقريبُ على البند — ثمّ جمعُ بيساتٍ صحيحة (`BoutiqueMoney`).
             *
             * كان الصنفُ يُجمع ثمّ يُقرَّب بالكسر العائم: ورقةٌ لا يجمعها من يجمع بنودَها،
             * وتقريرٌ يقرّب المجموعَ كلَّه فيقول غيرَهما. وصارت الثلاثةُ رقمًا واحدًا.
             */
            $part = BoutiqueMoney::item($r);
            $lines[$key]['quantity'] += (float) $r->quantity - $r->netted_quantity;
            foreach (['gross', 'adjustment', 'vat', 'commission', 'net'] as $k) {
                $lines[$key][$k] += $part[$k];
            }
        }

        $totals = ['gross' => 0, 'adjustment' => 0, 'vat' => 0, 'commission' => 0, 'net' => 0];
        $quantity = 0.0;

        foreach ($lines as $k => $l) {
            $lines[$k]['quantity'] = round($l['quantity'], 3);
            $quantity += $lines[$k]['quantity'];
            foreach (array_keys($totals) as $sum) {
                $totals[$sum] += $l[$sum];
                $lines[$k][$sum] = Baisa::toMoney($l[$sum]);
            }
        }

        /*
         * ═══ وبنودُ الفواتير بلقطتها — لا تُعاد حسبتُها هنا ═══
         *
         * عمولةُ كلّ بندٍ وصافيه كُتبا ساعةَ الإصدار بالقاعدة نفسِها، فيُجمعان كما هما
         * ناقصًا ما رُدّ. وسطرُها غيرُ سطر الطلبات: مصدرُه غيرُ مصدره.
         */
        foreach ($invoiced as $l) {
            $rate = round((float) $l->rate, 2);
            // والقطعةُ داخل باقةٍ سطرٌ غيرُ سطر بيعها منفردة: ثمنُها كاملًا، وباقتُها معها
            $piece = $l->kind === BoutiqueInvoiceLine::PIECE;
            $key = 'i|'.$l->kind.'|'.((int) $l->product_id).'|'.$l->name.'|'.$rate.'|'.($piece ? $l->parent_name : '');
            $lines[$key] ??= [
                'product_id' => $l->product_id ? (int) $l->product_id : null,
                'name' => (string) $l->name,
                'variant' => null,
                'rate' => $rate,
                'piece' => $piece,
                'parent' => $piece ? $l->parent_name : null,
                'source' => self::FROM_INVOICES,
                'quantity' => 0.0,
                'gross' => 0.0,
                'adjustment' => 0.0,
                'vat' => 0.0,
                'commission' => 0.0,
                'net' => 0.0,
            ];
            $left = round((float) $l->quantity - (float) $l->returned_quantity, 3);
            $lines[$key]['quantity'] = round($lines[$key]['quantity'] + $left, 3);
            $quantity += $left;
            $part = [];
            foreach (['gross', 'commission', 'net'] as $k) {
                $part[$k] = BoutiqueMoney::baisa($l->{$k}) - BoutiqueMoney::baisa($l->{'returned_'.$k});
            }
            // وبالسعر المتّفق عليه: ما بين ما دفعه العميل والمتّفق عليه للمتجر أو عليه — لا ضريبة
            $part['adjustment'] = $l->agreed_price === null ? 0 : $part['gross'] - BoutiqueMoney::gross($left, (float) $l->agreed_price);
            $part['vat'] = $part['gross'] - $part['adjustment'] - $part['commission'] - $part['net'];
            foreach ($part as $k => $v) {
                $totals[$k] += $v;
                $lines[$key][$k] = Baisa::toMoney(BoutiqueMoney::baisa($lines[$key][$k]) + $v);
            }
        }

        $lines = array_values($lines);
        usort($lines, fn ($a, $b) => $b['gross'] <=> $a['gross']);

        /*
         * ═══ ومستحقّاتُ المكوّنات في الكشف نفسِه — بطريقتها ═══
         *
         * المنفردُ أعلاه إجماليٌّ وعمولةٌ وصافٍ كما كان. والمكوّناتُ ثمنُ قطعٍ
         * دخلت باقاتٍ، لا عمولةَ عليها، تُجمع من دفترها — انظر
         * `BoutiqueDues::statement`. والمطلوبُ سدادُه مجموعُ الصافيين.
         */
        $components = BoutiqueDues::statement($businessId, $boutiqueId, $period);
        if ($components['count'] > 0) {
            $starts = array_filter([$moments->isEmpty() ? null : $from, Carbon::parse($components['from_at'])]);
            $ends = array_filter([$moments->isEmpty() ? null : $to, Carbon::parse($components['to_at'])]);
            $from = min($starts);
            $to = max($ends);
        }

        return [
            'period' => $period,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            // وبالوقت كذلك: يومان متجاوران في مدّتين لا يُفرَّقان بالتاريخ وحده
            'from_at' => $from->toDateTimeString(),
            'to_at' => $to->toDateTimeString(),
            'partial' => ! self::isClosed($period),
            'lines' => $lines,
            'quantity' => round($quantity, 3),
            'gross' => Baisa::toMoney($totals['gross']),
            // ما بين إجماليّ البنود والمتّفق عليه — صفرٌ في القاعدة القائمة (`BoutiqueMoney`)
            'adjustment' => Baisa::toMoney($totals['adjustment']),
            // ضريبةٌ داخل الأسعار أُخرجت قبل العمولة — صفرٌ في القاعدة القائمة
            'vat' => Baisa::toMoney($totals['vat']),
            'commission' => Baisa::toMoney($totals['commission']),
            'net' => Baisa::toMoney($totals['net']),
            'lines_count' => count($lines),
            'components' => $components,
            'payable' => round(Baisa::toMoney($totals['net']) + $components['net'], 3),
            // وما صدرت فواتيرُه ولم يكتمل تحصيلُها — خبرٌ لا يُجمع: لا تحمله ورقةٌ بعد
            'awaiting' => BoutiqueInvoiceDues::totals(BoutiqueInvoiceDues::awaiting($businessId, $boutiqueId)),
            // وما حملته ورقةٌ ثمّ أُلغي تحصيلُ فاتورته — يُراجَع بيد
            'reopened' => BoutiqueInvoiceDues::totals(BoutiqueInvoiceDues::reopened($businessId, $boutiqueId)),
        ];
    }

    /* ═══════════ التسوية ═══════════ */

    /**
     * يُصدر تسويةَ الشهر — مستندًا مجمَّدًا ومصروفًا يُسدَّد.
     *
     * ولا مسارَ مالٍ ثانٍ يُبنى: ما على المحلّ للبوتيك مستحقٌّ كسائر ما عليه،
     * فيدخل «المبالغ المستحقة» ويُسدَّد من بابه ويكتب قيدَه.
     *
     * والتفرّدُ يحرسه فهرسُ القاعدة لا فحصٌ هنا وحده: ضغطتان متقاربتان
     * تمرّان من الفحص معًا ثمّ تصطدمان بالفهرس — فيُقرأ الاصطدام كلمةً
     * يفهمها صاحبُه لا خطأَ قاعدة.
     *
     * @throws SettlementRefused
     */
    public static function settle(Business $business, Boutique $boutique, string $period, ?string $employee = null): BoutiqueSettlement
    {
        /*
         * ولا شرطَ على الشهر بعد اليوم — انظر `isClosed`.
         *
         * كان الجاري يُردّ لأنّ الورقةَ تُغلق شهرَها. وصارت تأخذ ما لم
         * يُؤخَذ، فما بعدها تحمله التي تليها — ويبقى الحارسُ الحقيقيّ
         * وحدَه: لا ورقةَ بلا بيعٍ تحمله.
         */
        $statement = self::statement((int) $business->id, (int) $boutique->id, $period);

        if ($statement['lines_count'] === 0 && $statement['components']['count'] === 0) {
            throw new SettlementRefused(
                BoutiqueSettlement::where('business_id', $business->id)
                    ->where('boutique_id', $boutique->id)->where('period', $period)->exists()
                    ? __('لا بيعَ جديدًا بعد تسويته الأخيرة — لا تسوية بلا بيع.')
                    : __('لا مبيعات لهذا البوتيك في هذا الشهر — لا تسوية بلا بيع.'),
            );
        }

        return self::write($business, $boutique, $period, $statement, $employee);
    }

    /** كتابةُ المستند ومصروفه — في معاملةٍ واحدة */
    private static function write(Business $business, Boutique $boutique, string $period, array $statement, ?string $employee): BoutiqueSettlement
    {
        return DB::transaction(function () use ($business, $boutique, $period, $statement, $employee) {
            /*
             * ═══ والبنودُ تُحجَز أوّلًا ═══
             *
             * `update … whereNull` تجعل القاعدةَ هي الحَكَم: ضغطتان
             * متقاربتان تقرآن البنودَ نفسَها، فتظفر الأولى بها وتجد
             * الثانيةُ صفرًا — فتُردّ ويُلغى ما كتبته بالمعاملة.
             *
             * وكان هذا دورَ الفهرس الفريد على الشهر. وقد سقط الفهرسُ لأنّ
             * الشهرَ لم يعد وحدة، فانتقل الحارسُ ولم يزُل — ولا فحصَ ثانٍ
             * يقرأ حالًا تتبدّل بين قراءته وكتابته.
             */
            /*
             * ═══ والفواتيرُ تُقفل قبل أن تُختم بنودُها ═══
             *
             * إلغاءُ البيعة يقفل فاتورتَها ثمّ يسأل: أدخل بندُها ورقة؟
             * (`OrderCorrection::assertNotOnBoutiqueSheet`). فلو ختمت الورقةُ
             * بندًا والإلغاءُ بين سؤاله وكتابته، لَحملت بيعةً أُلغيت — وللبوتيك
             * ثمنُ قطعةٍ عادت. فتقفل الورقةُ فواتيرَها أوّلًا بترتيبٍ واحد،
             * فيقع أحدُهما بعد الآخر كاملًا.
             *
             * ثمّ يُقرأ الكشفُ ثانيةً تحت القفل: ما صُدِّق في الشاشة هو ما يُصدَر،
             * أو يُردّ ليُراجَع — لا ورقةٌ برقمٍ قُرئ قبل أن يتغيّر.
             */
            $orders = self::unsettled((int) $business->id, (int) $boutique->id, $period)
                ->distinct()->orderBy('order_items.order_id')->pluck('order_items.order_id')->all();
            Order::whereIn('id', $orders)->orderBy('id')->lockForUpdate()->pluck('id');

            /*
             * ثمّ المتجر: التحصيلُ وإلغاؤه وإشعارُ الدائن وصرفُ الشيك تمسكه قبل أن
             * تُقيم بنودَ فاتورتها (`BoutiqueInvoiceDues::sync`). فلا يُلغى تحصيلٌ بين
             * قراءة الكشف وختم بنوده، ولا يُقرأ بندٌ نصفُه رُدّ.
             */
            Business::whereKey($business->id)->lockForUpdate()->first();

            // وقاعدةُ التقريب تُقرأ تحت قفل المتجر مرّةً: بها الكشفُ والورقةُ وفروعُها — وتبديلٌ قبلها يُردّ بالمقارنة
            $byLine = BoutiqueSwitches::on((int) $business->id, BoutiqueSwitches::LINE_ROUNDING);
            $now = self::statement((int) $business->id, (int) $boutique->id, $period, $byLine);
            $same = fn (array $s) => [$s['lines_count'], $s['gross'], $s['net'], $s['components']['count'], $s['components']['net']];

            if ($same($now) !== $same($statement)) {
                throw new SettlementRefused(__('تغيّرت مبيعات البوتيك في هذا الشهر قبل لحظة — افتح الكشف من جديد وراجعه قبل الإصدار.'));
            }

            $ids = self::unsettled((int) $business->id, (int) $boutique->id, $period)
                ->pluck('order_items.id')->all();
            $invoiceLines = BoutiqueInvoiceDues::ready((int) $business->id, (int) $boutique->id, $period)
                ->orderBy('boutique_invoice_lines.id')->lockForUpdate()->pluck('boutique_invoice_lines.id')->all();

            $number = self::nextNumber((int) $business->id, $period);
            $due = Carbon::createFromFormat('Y-m-d', $statement['to'])->endOfDay();
            $partial = ! self::isClosed($period);

            /*
             * ويومُ المصروف يومُ قيده — آخرُ بيعةٍ في الورقة، أو أوّلُ يومٍ مفتوح
             * إن كان شهرُها مقفلًا. فلا يُقرأ في تقرير الفروع مصروفًا في شهرٍ
             * مقفل لم يُرحَّل فيه شيء. وأيّامُ البيع نفسُها تبقى في الورقة
             * (`covered_from` و`covered_to`) وفي `due_date`.
             */
            $postedAt = BooksPeriod::openOr((int) $business->id, $due->copy());

            /*
             * والمصروفُ بصافي ما للبوتيك — لا بالإجماليّ.
             *
             * البيعةُ دخلت إيرادًا بكاملها ساعةَ وقوعها (وهي طريقةُ الإجمالي
             * التي اختارها صاحبُ المحلّ)، فما يخرج الآن هو حصّةُ البوتيك
             * وحدها. وربحُ المحلّ ما بينهما — وهو العمولة.
             */
            // وجزءُ المكوّنات يُعاد حسابُه هنا ويُحجز بما حُسب — لا بما قُرئ قبل القفل
            $components = BoutiqueDues::statement((int) $business->id, (int) $boutique->id, $period);

            // ولا مصروفَ لورقةٍ بلا منفرد: المكوّناتُ تُسدَّد من 2160 لا من مصروف
            $expense = $statement['lines_count'] === 0 ? null : Expense::create([
                'business_id' => $business->id,
                'type' => self::EXPENSE_TYPE,
                /*
                 * والجزئيّةُ تقول إنّها جزئيّة في وصفها.
                 *
                 * «تسوية ورد الخوير عن 2027-02» على ثلاث ورقاتٍ لشهرٍ واحد
                 * لا تُميَّز إحداها من أختها في شاشة المستحقّات — ومن يسدّد
                 * يسدّد ورقةً لا يعرف أيَّ مدّةٍ تحمل.
                 */
                'description' => $partial
                    ? __('تسوية :name حتى :to', ['name' => $boutique->name, 'to' => $statement['to']])
                    : __('تسوية :name عن :period', ['name' => $boutique->name, 'period' => $period]),
                'amount' => $statement['net'],
                'reference' => $number,
                'due_date' => $due->toDateString(),
                'spent_at' => $postedAt->toDateString(),
                'status' => Expense::UNPAID,
                'employee_name' => $employee,
            ]);

            // ما قُيّد من صافيها مع فواتيره قبل اليوم — فلا تقيّده الورقةُ ثانيةً (`BoutiqueInvoiceDues::accrue`)
            $accruedAtSale = $invoiceLines === [] ? 0.0 : BoutiqueInvoiceDues::totals(
                BoutiqueInvoiceLine::query()->whereIn('boutique_invoice_lines.id', $invoiceLines)->whereNotNull('accrued_on'))['net'];

            $settlement = BoutiqueSettlement::create([
                'business_id' => $business->id,
                'boutique_id' => $boutique->id,
                'number' => $number,
                'period' => $period,
                /*
                 * والمدّةُ تُحفظ في المستند لا تُحسب منه.
                 *
                 * `covered_from` هي التي يحرسها الفهرسُ الفريد: ضغطتان
                 * متقاربتان تقرآن نهايةَ السابقة نفسَها فتبدآن من الوقت
                 * نفسِه — فتُردّ الثانية كما كانت تُردّ على الشهر.
                 */
                'covered_from' => $statement['from_at'],
                'covered_to' => $statement['to_at'],
                'gross' => $statement['gross'],
                // ما بين إجماليّ البنود والمتّفق عليه، والضريبةُ المُخرَجة قبل العمولة — صفرٌ بقاعدة main (كشفُها لا يحملهما)
                'adjustment' => $statement['adjustment'] ?? 0,
                'vat' => $statement['vat'] ?? 0,
                // وهي تقرأ التحصيل: بها وحدها يُحمل بندُ سياسةٍ وقطعتُه (القادحان في هجرة السياسة)
                'reads_collection' => BoutiquePolicy::used((int) $business->id),
                'commission' => $statement['commission'],
                'net' => $statement['net'],
                'lines_count' => $statement['lines_count'],
                'kind' => BoutiqueSettlement::SETTLEMENT,
                // ومرتجعُها بعدها يُحسب بقاعدتها (`BoutiqueReturns::share`) — والفراغُ قاعدةُ main
                'rounding' => $byLine ? BoutiqueMoney::LINE : null,
                'components_due' => $components['due'],
                'components_credit' => $components['credit'],
                'components_net' => $components['net'],
                'expense_id' => $expense?->id,
                'accrued_at_sale' => $accruedAtSale,
                'issued_at' => now(),
            ]);

            $claimed = OrderItem::whereIn('id', $ids)
                ->whereNull('boutique_settlement_id')
                ->update(['boutique_settlement_id' => $settlement->id]);

            if ($claimed !== count($ids) || BoutiqueInvoiceDues::claim($invoiceLines, $settlement) !== count($invoiceLines)) {
                throw new SettlementRefused(__('صدرت ورقةٌ لهذه البيعات قبل لحظة — افتح الشاشة من جديد.'));
            }

            /*
             * ═══ وما رُدّ من بنودها بإشعارٍ قبلها يُختم بها — مرّةً ═══
             *
             * خصمته الحاسبةُ من صافيها أعلاه (`BoutiqueMoney::netted`)، فيُكتب أنّ هذه الورقة هي
             * التي خصمته. ويُقرأ تحت قفل المتجر الذي يأخذه الإشعارُ قبل أن يكتبه، فلا يولد صفٌّ بين
             * القراءة والختم. والختمُ يشترط الفراغ: صفٌّ خُتم لا يُختم ثانيةً، وما لم يُختم كلُّه تُردّ
             * الورقةُ كلُّها. ولا قفلَ آخر يُؤخذ هنا ولا ترتيبَ أقفالٍ جديد.
             */
            $nettings = BoutiqueReturnNetting::where('business_id', $business->id)->whereIntegerInRaw('order_item_id', $ids)
                ->where('status', BoutiqueReturnNetting::NETTING)->whereNull('boutique_settlement_id')->orderBy('id')->pluck('id')->all();
            if ($nettings !== [] && BoutiqueReturnNetting::whereIntegerInRaw('id', $nettings)->whereNull('boutique_settlement_id')
                ->update(['boutique_settlement_id' => $settlement->id, 'status' => BoutiqueReturnNetting::NETTED, 'updated_at' => now()]) !== count($nettings)) {
                throw new SettlementRefused(__('صدرت ورقةٌ لهذه البيعات قبل لحظة — افتح الشاشة من جديد.'));
            }

            BoutiqueDues::claim((int) $settlement->id, $components);

            /*
             * وما قُيّد من حصص بنودها يومَ بيعها (`BoutiqueSaleAccrual`) — يُقرأ بعد أن حملتها الورقة لا قبلها:
             * قيدٌ يلحق بندًا قبل لحظةٍ من حملها يُرى هنا، وما لحقه بعدها لم يُقيَّد أصلًا (شرطُه أنّ الورقة لم تحمله).
             * وهو من «ما قُيّد قبل الورقة» مع فواتيرها: لا تقيّده الورقةُ ثانيةً، وسدادُها يُطفئ دَينَها (`accrued`).
             */
            $itemsAccrued = BoutiqueSaleAccrual::accruedOn($ids);
            if ($itemsAccrued > 0) {
                $settlement->update(['accrued_at_sale' => round($accruedAtSale + $itemsAccrued / 1000, 3)]);
            }

            /*
             * ═══ والورقةُ تُقيَّد يومَ صدورها — لا يومَ سدادها ═══
             *
             * كان مصروفُها لا يدخل الدفترَ حتّى يُسدَّد، فيُقيَّد بيوم السداد:
             * ورقةُ أكتوبر تُدفع في نوفمبر، فيُقرأ ربحُ أكتوبر أعلى بحصّة
             * البوتيك كلِّها وربحُ نوفمبر أقلّ بها — والميزانيةُ لا تعرف أنّ
             * على المحلّ شيئًا. ولا يصحّ الشهرُ إلّا بأن يُكتب «مدفوع» على
             * مالٍ لم يخرج.
             *
             * فحصّةُ البوتيك مصروفٌ في شهر بيعها، ودَينٌ في 2160 حتّى يُدفع
             * (`Books::recordExpense` يُطفئه). وشهرٌ مقفل لا يُكتب فيه: تُقيَّد
             * في أوّل يومٍ مفتوح كسائر ما يُكتب بعد الإقفال.
             *
             * والمكوّناتُ لا تمرّ من هنا: ثمنُها قُيّد في 2160 يومَ البيع.
             */
            /*
             * وورقةٌ صافيها صفر (رُدّ كلُّ بنودها بإشعارٍ قبلها) وفيها بندٌ قُيّد يومَ بيعه: لا مصروفَ لها، لكنّ قيدَ البيع
             * يبقى معلّقًا (2160 دائنٌ و4190 مدين) إن لم تُسوَّ — فتعكسه الورقةُ هنا كما تعدّله حين يكون لها صافٍ.
             */
            $accruedOnly = $expense !== null && (float) $expense->amount <= 0 && BoutiqueSaleAccrual::accruedOn($ids) > 0;
            if ($expense !== null && ((float) $expense->amount > 0 || $accruedOnly)) {
                // وفرعُه من فروع بنوده، قبل القيد: القيدُ يحمل فرعَ المصروف المباشر
                $scope = $accruedOnly ? null : self::branchScope($ids, $invoiceLines, (float) $expense->amount, $byLine);
                if ($scope !== null) {
                    ExpenseScope::apply($expense, $scope);
                }

                // والباقي منها بعد ما قُيّد مع فواتيره وبيوم بيع بنودها — وورقةٌ كلُّها قُيّدت قبلها لا قيدَ لصدورها
                $rest = round((float) $expense->amount - $accruedAtSale - $itemsAccrued / 1000, 3);

                if ($itemsAccrued > 0) {
                    self::settleAccruedSheet($business, $boutique, $settlement, $expense, $ids, $invoiceLines, $itemsAccrued, $accruedAtSale, $number, $postedAt);
                } elseif ($rest > 0) {
                    Ledger::post(
                        (int) $business->id,
                        __('استحقاق تسوية بوتيك — ورقة ').$number,
                        [
                            ['account' => Books::expenseAccount(self::EXPENSE_TYPE, (int) $business->id), 'debit' => $rest, 'memo' => $expense->description],
                            ['account' => 'boutique_payable', 'credit' => $rest],
                        ],
                        $postedAt,
                        self::ACCRUAL,
                        ExpenseScope::journalBranch($expense),
                        auth()->id(),
                        $settlement,
                    );
                }
            }

            Activity::log('created', 'تسوية بوتيك '.$boutique->name.' عن '.$period.' بمبلغ '.$statement['net'], [
                'business_id' => $business->id, 'subject_id' => $settlement->id, 'subject_type' => 'boutique_settlement',
            ]);

            return $settlement;
        });
    }

    /**
     * قيدُ ورقةٍ حملت بنودًا قُيّدت يومَ بيعها — ما بقي ممّا لم يُقيَّد فقط، وبفرق التقريب في حساب عرضها.
     *
     * صافي الورقة = ما قُيّد يومَ البيع + ما قُيّد مع فواتيرها + الباقي. والباقي: بنودٌ لم تُقيَّد (طريقُها القديم، مصروفُها
     * في حساب نوعه) وفرقُ تقريبٍ بين قاعدة الورقة وقاعدة البند (بيساتٌ، وهو صفرٌ بتقريب البند). فالمصروفُ القديم يُقيَّد
     * بما بقي من بنوده وحدها، والفرقُ في حساب العرض (مدينًا أو دائنًا)، ودائنُ 2160 هو الباقي كلُّه بإشارته — فيبلغ 2160
     * صافيَ الورقة بالبيسة، ويُسدَّد بلا بقيّة.
     *
     * @param  list<int>  $ids
     * @param  list<int>  $invoiceLines
     */
    private static function settleAccruedSheet(
        Business $business, Boutique $boutique, BoutiqueSettlement $settlement, Expense $expense, array $ids, array $invoiceLines,
        int $itemsAccruedB, float $accruedAtSale, string $number, Carbon $postedAt,
    ): void {
        $oldB = OrderItem::query()->whereIn('id', $ids)->whereNull('boutique_accrued')
            ->get(['total', 'quantity', 'boutique_rate', 'boutique_vat_rate', 'boutique_agreed_price'])
            ->sum(fn ($i) => BoutiqueMoney::item($i)['net']);
        $oldB += $invoiceLines === [] ? 0 : BoutiqueMoney::baisa(BoutiqueInvoiceDues::totals(
            BoutiqueInvoiceLine::query()->whereIn('boutique_invoice_lines.id', $invoiceLines)->whereNull('accrued_on'))['net']);

        $restB = BoutiqueMoney::baisa($expense->amount) - BoutiqueMoney::baisa($accruedAtSale) - $itemsAccruedB;
        $driftB = $restB - $oldB;
        $shares = BoutiqueSaleAccrual::accountFor((int) $business->id, (int) $boutique->id, $ids);

        // لا 4190 افتراضًا: بندٌ حملته الورقةُ مقيَّدًا ثمّ فُقد حسابُ قيده (تلفُ بيانات) والبوتيكُ غيرُ مصنَّف — فلا يُكتب فرقٌ على حسابٍ مُخمَّن، وتُرفض الورقة
        if ($driftB !== 0 && $shares === null) {
            throw new \RuntimeException(__('تعذّر تحديد حساب فرق التقريب لهذه الورقة: بنودها قُيّدت يوم البيع ولا يُعرف حسابُ قيدها. راجع تصنيف البوتيك قبل إصدارها.'));
        }

        $lines = array_values(array_filter([
            $oldB > 0 ? ['account' => Books::expenseAccount(self::EXPENSE_TYPE, (int) $business->id), 'debit' => $oldB / 1000, 'memo' => $expense->description] : null,
            $driftB > 0 ? ['account' => $shares, 'debit' => $driftB / 1000, 'memo' => __('فرق تقريب')] : null,
            $driftB < 0 ? ['account' => $shares, 'credit' => -$driftB / 1000, 'memo' => __('فرق تقريب')] : null,
            $restB > 0 ? ['account' => 'boutique_payable', 'credit' => $restB / 1000] : null,
            $restB < 0 ? ['account' => 'boutique_payable', 'debit' => -$restB / 1000] : null,
        ]));

        if (count($lines) < 2) {
            return;
        }

        Ledger::post(
            (int) $business->id,
            __('استحقاق تسوية بوتيك — ورقة ').$number,
            $lines,
            $postedAt,
            self::ACCRUAL,
            ExpenseScope::journalBranch($expense),
            auth()->id(),
            $settlement,
        );
    }

    /**
     * فرعُ مصروف الورقة من فروع البنود التي حملتها — لا يُخمَّن.
     *
     * بنودٌ كلُّها من فرعٍ واحد ← المصروفُ على ذلك الفرع. ومن فروعٍ ← موزَّعٌ
     * بصافي كلّ فرعٍ من بنوده. وبندٌ طلبُه بلا فرع ← `null`: يبقى المصروفُ
     * للنشاط كلِّه ويُقال في تقرير الفروع «عامٌّ غير موزّع» — لا يُنسب إلى
     * فرعٍ لم يبعه.
     *
     * وصافي الفرع جمعُ صافي بنوده بالبيسة (`BoutiqueMoney`)، فيساوي مجموعُ الفروع صافيَ
     * الورقة بالبناء.
     *
     * وبندُ فاتورة العميل بفرع فاتورته وصافيه كما كُتب.
     *
     * @param  list<int>  $ids
     * @param  list<int>  $invoiceLines
     * @param  bool  $byLine  قاعدةُ الورقة نفسُها (`statement`)
     * @return array{scope: string, branch_id: ?int, allocations: list<array{branch_id: int, amount: float}>}|null
     */
    private static function branchScope(array $ids, array $invoiceLines, float $net, bool $byLine): ?array
    {
        return $byLine ? self::branchScopeByLine($ids, $invoiceLines, $net) : self::branchScopeAsMain($ids, $invoiceLines, $net);
    }

    /** قاعدةُ main: الصنفُ ونسبتُه مقرّبًا على السطر، وما بقي من التقريب لأكبر الفروع */
    private static function branchScopeAsMain(array $ids, array $invoiceLines, float $net): ?array
    {
        $groups = [];
        $rows = OrderItem::query()->whereIn('order_items.id', $ids)
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->get(['order_items.id', 'orders.business_id', 'orders.branch_id', 'order_items.product_id', 'order_items.name', 'order_items.variant_name', 'order_items.total', 'order_items.boutique_rate', 'order_items.boutique_vat_rate']);
        // وما رُدّ من البند قبل الورقة يُطرح منه قبل الجمع — كما في الكشف (`statementAsMain`)
        BoutiqueMoney::preloadNetted($rows, (int) ($rows->first()?->business_id ?? 0));

        // وما حمل قاعدتَه بنفسه: صافيه بندًا بندًا بالبيسة (`BoutiqueMoney::carriesItsRule`)
        $ruledB = [];
        foreach ($rows as $r) {
            if (BoutiqueMoney::carriesItsRule($r)) {
                $ruledB[(int) ($r->branch_id ?? 0)] = ($ruledB[(int) ($r->branch_id ?? 0)] ?? 0) + BoutiqueMoney::item($r)['net'];

                continue;
            }
            $rate = round((float) ($r->boutique_rate ?? 0), 2);
            $key = ((int) $r->product_id).'|'.$r->name.'|'.($r->variant_name ?? '').'|'.$rate;
            $branch = (int) ($r->branch_id ?? 0);

            $groups[$branch][$key] ??= ['gross' => 0.0, 'rate' => $rate];
            $groups[$branch][$key]['gross'] += (float) $r->total - Baisa::toMoney((int) $r->netted_gross_b);
        }

        $invoiced = $invoiceLines === [] ? collect() : BoutiqueInvoiceLine::whereIn('id', $invoiceLines)
            ->groupBy('branch_id')->selectRaw('branch_id, SUM(settled_net) as net')->get();

        if (($groups === [] && $ruledB === [] && $invoiced->isEmpty()) || isset($groups[0]) || isset($ruledB[0]) || $invoiced->contains(fn ($l) => $l->branch_id === null)) {
            return null;
        }

        $mils = $ruledB;
        foreach ($invoiced as $l) {
            $mils[(int) $l->branch_id] = Baisa::of((float) $l->net);
        }
        foreach ($groups as $branch => $lines) {
            $mils[$branch] ??= 0;
            foreach ($lines as $l) {
                $gross = round($l['gross'], 3);
                $mils[$branch] += (int) round(BoutiqueMoney::groupNet($gross, $l['rate']) * 1000);
            }
        }

        if (count($mils) === 1) {
            return ['scope' => ExpenseScope::BRANCH, 'branch_id' => (int) array_key_first($mils), 'allocations' => []];
        }

        arsort($mils);
        $mils[array_key_first($mils)] += (int) round($net * 1000) - array_sum($mils);

        return ['scope' => ExpenseScope::SPLIT, 'branch_id' => null, 'allocations' => collect($mils)
            ->filter(fn (int $m) => $m > 0)
            ->map(fn (int $m, int $branch) => ['branch_id' => $branch, 'amount' => $m / 1000])
            ->values()->all()];
    }

    /** القرار 2 (ب): صافي الفرع جمعُ صافي بنوده بالبيسة */
    private static function branchScopeByLine(array $ids, array $invoiceLines, float $net): ?array
    {
        $mils = [];
        $rows = OrderItem::query()->whereIn('order_items.id', $ids)
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->get(['order_items.id', 'orders.business_id', 'orders.branch_id', 'order_items.total', 'order_items.quantity', 'order_items.boutique_rate', 'order_items.boutique_vat_rate', 'order_items.boutique_agreed_price']);
        // وصافي كلّ بندٍ بعد ما رُدّ منه قبل الورقة — كما حملته (`BoutiqueMoney::preloadNetted`)
        BoutiqueMoney::preloadNetted($rows, (int) ($rows->first()?->business_id ?? 0));
        $invoiced = $invoiceLines === [] ? collect() : BoutiqueInvoiceLine::whereIn('id', $invoiceLines)
            ->groupBy('branch_id')->selectRaw('branch_id, SUM(settled_net) as net')->get();

        foreach ($rows as $r) {
            $branch = (int) ($r->branch_id ?? 0);
            $mils[$branch] = ($mils[$branch] ?? 0) + BoutiqueMoney::item($r)['net'];
        }
        foreach ($invoiced as $l) {
            $branch = (int) ($l->branch_id ?? 0);
            $mils[$branch] = ($mils[$branch] ?? 0) + BoutiqueMoney::baisa($l->net);
        }

        if ($mils === [] || isset($mils[0])) {
            return null;
        }

        if (count($mils) === 1) {
            return ['scope' => ExpenseScope::BRANCH, 'branch_id' => (int) array_key_first($mils), 'allocations' => []];
        }

        arsort($mils);
        $mils[array_key_first($mils)] += (int) round($net * 1000) - array_sum($mils);

        return ['scope' => ExpenseScope::SPLIT, 'branch_id' => null, 'allocations' => collect($mils)
            ->filter(fn (int $m) => $m > 0)
            ->map(fn (int $m, int $branch) => ['branch_id' => $branch, 'amount' => $m / 1000])
            ->values()->all()];
    }

    /**
     * مصروفاتُ الأوراق التي قُيّدت يومَ صدورها في هذا المتجر — استعلامٌ فرعيّ.
     *
     * يقرؤه تقريرُ الفروع (`Profitability::expenses`): مصروفٌ قُيّد في الدفتر
     * يُعدّ في فترة قيده ولو لم يُسدَّد بعد، كما يعدّه ربحُ المتجر من الدفتر.
     */
    public static function accruedExpenseIds(int $businessId)
    {
        return BoutiqueSettlement::query()
            ->join('journal_entries as je', function ($j) {
                $j->on('je.sourceable_id', '=', 'boutique_settlements.id')
                    ->where('je.sourceable_type', '=', BoutiqueSettlement::class);
            })
            ->where('boutique_settlements.business_id', $businessId)
            ->where('je.business_id', $businessId)
            ->whereNotNull('boutique_settlements.expense_id')
            ->where('je.source', self::ACCRUAL)->where('je.posted', true)
            ->whereNull('je.reverses_id')->whereNull('je.reversed_at')
            ->select('boutique_settlements.expense_id');
    }

    /**
     * أدَينُ هذه الورقة في 2160 قبل سدادها؟ — قُيّد يومَ صدورها، أو مع فواتيره قبلها، أو بعضُه هنا وبعضُه هناك.
     *
     * به يُعرف كيف تُسدَّد (يُطفأ الدَّين، أو مصروفٌ يومَ السداد لورقةٍ أقدم) وكيف يُخفَّض مرتجعُها.
     */
    public static function accrued(Expense $expense): bool
    {
        return self::accrual($expense) !== null || BoutiqueSettlement::where('business_id', $expense->business_id)
            ->where('expense_id', $expense->id)->where('accrued_at_sale', '>', 0)->exists();
    }

    /**
     * قيدُ الورقة يومَ صدورها لمصروفها هذا — أو `null`.
     *
     * و`null` لمصروفٍ ليس ورقةَ بوتيك، ولورقةٍ صدرت قبل أن تُقيَّد يومَ
     * صدورها: تلك تُسدَّد على طريقتها الأولى (مصروفٌ يومَ السداد)، فلا
     * يُطفأ عنها دَينٌ لم يُكتب. ولورقةٍ قُيّد صافيها كلُّه مع فواتيره — و«أدَينُها في
     * 2160؟» يُسأل من `accrued` لا من هنا.
     */
    public static function accrual(Expense $expense): ?JournalEntry
    {
        $settlement = BoutiqueSettlement::where('business_id', $expense->business_id)
            ->where('expense_id', $expense->id)->value('id');

        if ($settlement === null) {
            return null;
        }

        return JournalEntry::where('business_id', $expense->business_id)
            ->where('sourceable_type', BoutiqueSettlement::class)->where('sourceable_id', $settlement)
            ->where('source', self::ACCRUAL)->where('posted', true)
            ->whereNull('reverses_id')->whereNull('reversed_at')
            ->first();
    }

    /** رقمُ التسوية — «BQ-2027-02-3» : الشهرُ فيه ليُقرأ بلا فتحه */
    private static function nextNumber(int $businessId, string $period): string
    {
        $n = BoutiqueSettlement::where('business_id', $businessId)->where('period', $period)->count() + 1;

        return 'BQ-'.$period.'-'.$n;
    }
}
