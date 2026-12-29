<?php

namespace App\Support;

use App\Exceptions\OverlapRefused;
use App\Models\Expense;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * الثمنُ الواحد لا يُكتب مرّتين: مصروفٌ يدويٌّ وسندُ مورّدٍ يغطّي أحدُهما الآخر.
 *
 * ═══ لمَ ═══
 *
 * السندُ المعتمَدُ يُقيَّد تكلفتُه (مصروفًا أو مخزونًا) وسدادُه يخرج من البنك. ومصروفٌ يدويٌّ بمجموع سندات الشهر
 * يُخرج الثمنَ من البنك ثانيةً ويسجّل تكلفتَه ثانيةً — وهو ما جرى فعلًا: مصروفاتٌ شهريّةٌ مجموعةٌ مساويةٌ لسندات
 * الشهر بالبيسة، فقُرئ البنكُ سالبًا.
 *
 * ═══ في الاتّجاهين، ومن كلّ باب ═══
 *
 *   - المصروفُ بعد السند (`suspects`): شاشةُ المصروفات، والحركةُ الماليّة، ودرجُ الصندوق، وسدادُ مصروفٍ آجل، والاستعادة.
 *   - والسندُ بعد المصروف (`coveredBy`): اعتمادُ السند، وسدادُه، وسدادُ التسوية الشهريّة.
 * ويُسأل تحت قفل المتجر داخل المعاملة: يدان معًا، واحدةٌ تكتب المصروفَ وأخرى تسدّد السند، لا تمرّان كلتاهما.
 *
 * ═══ قاعدةُ الاشتباه (شهرُ `spent_at`، متجرُه، سنداتٌ معتمَدةٌ غيرُ ملغاة) — بالبيسة صحيحةً لا بالفاصلة ═══
 *
 *   ١) نوعُ المصروف «مشتريات» ومبلغُه = إجماليُّ سندٍ بعينه. والمشترياتُ ما حسابُه `direct_purchases`، أو ما لم يُربط
 *      بحسابٍ (`other_expenses`) واسمُه يقولها («مشتريات»، «بضاعة»، «فواتير الموردين»…) — للفحص وحده، ولا يتغيّر قيدُه.
 *   ٢) أيُّ نوعٍ، ومبلغُه = إجماليُّ سندٍ **تشغيليٍّ من النوع نفسه** (كهرباء بكهرباء).
 *   ٣) أيُّ نوعٍ، ومبلغُه = **مجموعُ** سندين فأكثر: سندات الشهر كلِّها، أو مورّدٍ واحد، أو طبيعةٍ واحدة، أو
 *      إجماليُّ/مدفوعُ/متبقّي تسويةِ الشهر.
 *   ٤) نوعُ المصروف «مشتريات» ومبلغُه لا يتجاوز مجموعَ سندات الشهر.
 *   ٥) نوعٌ لم يُربط بحسابٍ ولا يُعرف من اسمه، ومبلغُه = إجماليُّ سندٍ بعينه (`unsorted`): يُنبَّه ولا يُمنع.
 * ويُسأل عن سندات الشهر الذي قبله أيضًا — تُدفع مشترياتُ ديسمبر في يناير — بالمطابقة التامّة وحدها ولنوع المشتريات (أو
 * التشغيليّ بنوعه): المجموعُ طوالَ الشهر، والسندُ المفرد في أيّامه الأولى (`GRACE_DAYS`) — فمبلغٌ مفردٌ يتكرّر كلَّ شهرٍ مشروعًا.
 * ويُقابَل المبلغُ بالإجماليّ وبما قبل الضريبة: من يكتب المصروفَ صافيًا كتب الثمنَ نفسَه.
 *
 * وما لا يُمسك هنا — مبلغٌ أكبرُ من السندات، أو سدادٌ جزئيّ، أو شهران في مصروف، أو قيدٌ يدويّ — تُظهره المطابقةُ البنكيّة.
 *
 * وتطابقُ المبلغ وحده لمصروفٍ نوعُه غيرُ مشتريات (إيجارٌ بقدر سندٍ مفرد) **لا يُنبَّه** — معاملةٌ مستقلّة مشروعة.
 *
 * ═══ التنبيهُ والمنع ═══
 *
 * التنبيهُ لكلّ متجر: يُردّ الطلبُ ولا يُكتب شيء، ويُعاد بالإقرار. و**المطابقةُ التامّة** (`exact`: ١ أو ٢، أو ٣ لنوع
 * المشتريات) لمتجرٍ اختار طريقتَه ولسعودَ القائمة تُمنع (`strict`): لا يمضي بها إلّا من يملك «تجاوز عدم المطابقة»
 * وبسببٍ مكتوب. ومن لم يختر طريقةً يُنبَّه ولا يُمنع (قرارُ المالك 2026-12-29).
 *
 * والإقرارُ يُحفظ على المصروف (`expenses.overlap_ack`) بالسندات التي أُقرّ عنها، وفي سجلّ النشاط. وما أُقرّ عنه لا يُسأل
 * عنه ثانيةً: سنداتُ الشهر الثلاثون تُسدَّد بإقرارٍ واحد.
 */
final class SupplierBillOverlap
{
    private const LIMIT = 20;

    /** أيّامُ أوّل الشهر التي قد يُدفع فيها سندٌ مفردٌ من الشهر الذي قبله */
    public const GRACE_DAYS = 7;

    /** أسبابُ المطابقة التامّة — وما سواها (`purchases_type`) اشتباهٌ */
    private const EXACT = ['single', 'sum', 'settlement', 'unsorted'];

    /** أسماءُ أنواعٍ تقول «مشتريات» وإن لم تُربط بحسابها — يكتبها التاجرُ بيده */
    private const PURCHASE_WORDS = '/مشتريات|مشترى|بضاع|مور[ّ]?د|purchase|supplier/iu';

    /** أتُمنع المطابقةُ التامّة في هذا المتجر أم يُنبَّه فقط؟ */
    public static function blocks(int $businessId): bool
    {
        return SupplierBillMode::of($businessId) !== SupplierBillMode::LEGACY;
    }

    private static function baisa(float|string|null $v): int
    {
        return (int) round(((float) $v) * 1000);
    }

    /* ─────────────────────────────── المصروفُ بعد السند ─────────────────────────────── */

    /**
     * سنداتٌ قد يغطّيها هذا المصروف — أو لا شيء.
     *
     * `ids` كلُّ السندات (تُحفظ في الإقرار)، و`invoices` ما يُعرض منها.
     *
     * @return array{reason: string, strict: bool, ids: list<int>, invoices: list<array<string, mixed>>}|null
     */
    public static function suspects(int $businessId, string $type, float $amount, Carbon $spentAt): ?array
    {
        $a = self::baisa($amount);

        if ($a <= 0) {
            return null;
        }

        $purchases = self::isPurchases($type, $businessId);
        $month = $spentAt->copy()->startOfMonth();
        $before = $month->copy()->subMonth();
        $bills = self::bills($businessId, $month);

        // المطابقةُ التامّة في الشهرين قبل الاشتباه: وإلّا حجب «لا يتجاوز سندات الشهر» مجموعًا تامًّا من الشهر الذي قبله
        $hit = self::exact($businessId, $a, $type, $purchases, $month, $bills);

        if ($hit === null) {
            $previous = self::exact($businessId, $a, $type, $purchases, $before, self::bills($businessId, $before));
            $hit = $previous !== null && self::reaches($previous[0], $purchases, $spentAt) ? $previous : null;
        }

        // ٤) نوعُ مشتريات لا يتجاوز ما سُجّل من سندات الشهر
        if ($hit === null && $purchases && $bills->isNotEmpty() && $a <= self::total($bills)) {
            $hit = ['purchases_type', $bills];
        }

        if ($hit === null) {
            return null;
        }

        [$reason, $bills] = $hit;

        return [
            'reason' => $reason,
            'strict' => ($purchases || $reason === 'single') && in_array($reason, self::EXACT, true) && self::blocks($businessId),
            'ids' => $bills->map(fn (SupplierInvoice $i) => (int) $i->id)->values()->all(),
            'invoices' => $bills->take(self::LIMIT)->map(fn (SupplierInvoice $i) => [
                'id' => (int) $i->id,
                'reference' => (string) $i->supplier_ref,
                'supplier' => $i->supplier?->name,
                'issued_at' => $i->issued_at?->format('Y-m-d'),
                'nature' => $i->purchase_nature,
                'total' => (float) $i->total,
                'remaining' => $i->outstanding(),
                'url' => route('admin.purchases.invoices.show', $i->id),
            ])->values()->all(),
        ];
    }

    /**
     * يُسأل قبل كتابة المصروف (تحت قفل المتجر): لا اشتباهَ ← `null`، واشتباهٌ أُقرّ عنه ← الإقرارُ ليُحفظ، وغيرُه يُردّ.
     *
     * @return array<string, mixed>|null
     *
     * @throws OverlapRefused
     */
    public static function clearExpense(int $businessId, string $type, float $amount, Carbon $spentAt, ?User $by, ?OverlapAck $ack = null): ?array
    {
        $hit = self::suspects($businessId, $type, $amount, $spentAt);

        if ($hit === null) {
            return null;
        }

        self::settle($hit['strict'], self::expenseMessage($hit), $by, $ack);

        return self::acknowledgement($hit['ids'], $hit['reason'], $by, $ack);
    }

    /** @param  array{strict: bool, invoices: list<array<string, mixed>>}  $hit */
    public static function expenseMessage(array $hit): string
    {
        return $hit['strict']
            ? __('هذا المبلغ يطابق سندات موردين سُجّلت — تسجيله يخصم الثمن ويحتسبه مرتين.')
            : __('يبدو أن هذا المصروف يغطي سندات موردين سُجّلت وظهرت في المصروفات الشهرية — تسجيله قد يحتسب الثمن مرتين.');
    }

    /* ─────────────────────────────── السندُ بعد المصروف ─────────────────────────────── */

    /**
     * مصروفٌ يدويٌّ سُجّل ويغطّي هذا السند — وحدَه أو مع سندات شهره — ولم يُقرَّ عنه. بالمطابقة التامّة وحدها.
     *
     * @return array{expense: Expense, reason: string, strict: bool, ids: list<int>}|null
     */
    public static function coveredBy(SupplierInvoice $bill): ?array
    {
        $businessId = (int) $bill->business_id;
        $start = Carbon::parse($bill->issued_at)->startOfMonth();
        $next = $start->copy()->addMonth();
        $until = $next->copy()->addMonth();

        // ومصروفٌ آجلٌ سُدّد ينتقل `spent_at` إلى يوم سداده: يُسأل عنه بشهر كتابته أيضًا
        $expenses = Expense::where('business_id', $businessId)->notPayroll()
            ->where(fn ($q) => $q
                ->where(fn ($w) => $w->where('spent_at', '>=', $start->toDateString())->where('spent_at', '<', $until->toDateString()))
                ->orWhere(fn ($w) => $w->where('spent_at', '>=', $until->toDateString())->where('created_at', '>=', $start)->where('created_at', '<', $until)))
            ->orderBy('id')->get()
            // وإقرارٌ عن اشتباهٍ لا يُغني عن مطابقةٍ تامّة: ما أُقرّ عنه مطابقًا وحده لا يُسأل عنه ثانيةً
            ->reject(fn (Expense $e) => in_array($e->overlap_ack['reason'] ?? null, self::EXACT, true)
                && in_array((int) $bill->id, $e->overlap_ack['invoices'] ?? [], true));

        if ($expenses->isEmpty()) {
            return null;
        }

        // والسندُ يُعتمد الآن: يُعدّ مع سندات شهره قبل أن يُكتب اعتمادُه
        $bills = self::bills($businessId, $start);
        if (! $bills->contains('id', $bill->id)) {
            $bills->push($bill);
        }

        foreach ($expenses as $expense) {
            $type = (string) $expense->type;
            $purchases = self::isPurchases($type, $businessId);
            $hit = self::exact($businessId, self::baisa($expense->amount), $type, $purchases, $start, $bills);

            if ($hit === null || ! $hit[1]->contains('id', $bill->id)) {
                continue;
            }

            $on = Carbon::parse($expense->spent_at);
            if ($on->gte($until)) {
                $on = Carbon::parse($expense->created_at);
            }
            if ($on->gte($next) && ! self::reaches($hit[0], $purchases, $on)) {
                continue;
            }

            return [
                'expense' => $expense, 'reason' => $hit[0], 'strict' => ($purchases || $hit[0] === 'single') && self::blocks($businessId),
                'ids' => $hit[1]->map(fn (SupplierInvoice $i) => (int) $i->id)->values()->all(),
            ];
        }

        return null;
    }

    /**
     * يُسأل قبل اعتماد السند وقبل كلّ سدادٍ عليه (تحت قفل المتجر) — والإقرارُ يُكتب على المصروف فلا يُسأل عن سنداته ثانيةً.
     *
     * @throws OverlapRefused
     */
    public static function clearBill(SupplierInvoice $bill, ?User $by, ?OverlapAck $ack = null): void
    {
        // وقد يغطّيه مصروفان: يُقرّ عن الاثنين بإقرارٍ واحد
        while (($hit = self::coveredBy($bill)) !== null) {
            $expense = $hit['expense'];

            self::settle($hit['strict'], __('المصروف :r بمبلغ :a سُجّل من قبل ويطابق سندات هذا الشهر — المتابعة تخصم الثمن وتحتسبه مرتين.', [
                'r' => $expense->reference ?? '#'.$expense->id, 'a' => number_format((float) $expense->amount, 3),
            ]), $by, $ack);

            $new = self::acknowledgement($hit['ids'], $hit['reason'], $by, $ack);
            // سنداتُ إقرارٍ مطابقٍ سابقٍ تبقى؛ وسنداتُ إقرارِ اشتباهٍ لا تُضمّ إلى المطابق فتُعفى بلا سؤال (وهي في سجلّ النشاط)
            if (in_array($expense->overlap_ack['reason'] ?? null, self::EXACT, true)) {
                $new['invoices'] = array_values(array_unique([...$expense->overlap_ack['invoices'], ...$new['invoices']]));
            }
            $expense->update(['overlap_ack' => $new]);
            self::log('سند المورّد '.$bill->supplier_ref.' مع المصروف '.$expense->reference, $new, $expense);
        }
    }

    /* ─────────────────────────────── ما يشتركان فيه ─────────────────────────────── */

    /** سطرُ النشاط — أرقامُ السندات ومرجعُ المصروف لا أسماءُ الموردين: السجلُّ لا يحمل ما تحمله شاشةُ المتجر وحدها */
    public static function log(string $what, array $ack, Expense $expense): void
    {
        Activity::log('created', 'سجّل '.$what.' رغم تنبيه أنه قد يغطي سندات موردين (معرّفات: '.implode('، ', array_slice($ack['invoices'], 0, self::LIMIT)).')', [
            'subject_id' => $expense->id, 'subject_type' => 'expense',
        ]);
    }

    /** @throws OverlapRefused */
    private static function settle(bool $strict, string $message, ?User $by, ?OverlapAck $ack): void
    {
        if ($strict && ! $by?->may(Permissions::INVOICE_OVERRIDE)) {
            throw new OverlapRefused($message.' '.__('إن كانا عمليتين مختلفتين فاطلب تسجيله ممن يملك صلاحية تجاوز عدم المطابقة.'));
        }

        if (! $ack?->given) {
            throw new OverlapRefused($message);
        }

        if ($strict && $ack->reason === null) {
            throw new OverlapRefused($message.' '.__('اكتب سبب المتابعة — يُحفظ في السجل.'));
        }
    }

    /**
     * @param  list<int>  $ids
     * @return array{invoices: list<int>, reason: string, by: ?int, at: string, note: ?string}
     */
    private static function acknowledgement(array $ids, string $reason, ?User $by, ?OverlapAck $ack): array
    {
        return ['invoices' => $ids, 'reason' => $reason, 'by' => $by?->id, 'at' => now()->toIso8601String(), 'note' => $ack?->reason];
    }

    private static function isPurchases(string $type, int $businessId): bool
    {
        $account = Books::expenseAccount($type, $businessId);

        return $account === 'direct_purchases'
            || ($account === 'other_expenses' && preg_match(self::PURCHASE_WORDS, $type) === 1);
    }

    /** @return Collection<int, SupplierInvoice> سنداتُ الشهر المعتمَدة */
    private static function bills(int $businessId, Carbon $start): Collection
    {
        return SupplierInvoice::where('business_id', $businessId)
            ->where('approval_status', SupplierInvoices::APPROVED)->whereNotNull('approved_at')
            ->where('issued_at', '>=', $start->toDateString())
            ->where('issued_at', '<', $start->copy()->addMonth()->toDateString())
            ->with('supplier:id,name')->orderBy('issued_at')->orderBy('id')->get();
    }

    /** أتبلغ مطابقةٌ في سندات شهرٍ مصروفًا من الشهر الذي يليه؟ — ما لا يخصّ المشترياتِ مصادفة، والمفردُ في أيّام الشهر الأولى */
    private static function reaches(string $reason, bool $purchases, Carbon $spentAt): bool
    {
        return in_array($reason, ['single', 'unsorted'], true) ? $spentAt->day <= self::GRACE_DAYS : $purchases;
    }

    /**
     * المطابقةُ التامّة بالبيسة: سندٌ بعينه، أو مجموعٌ لسندين فأكثر، أو رقمُ تسوية الشهر.
     *
     * @param  Collection<int, SupplierInvoice>  $bills
     * @return array{0: string, 1: Collection<int, SupplierInvoice>}|null
     */
    private static function exact(int $businessId, int $a, string $type, bool $purchases, Carbon $start, Collection $bills): ?array
    {
        // ١) مشتريات بقدر سندٍ — ٢) تشغيليٌّ بنوعه
        $single = $bills->filter(fn (SupplierInvoice $i) => in_array($a, [self::baisa($i->total), self::baisa($i->subtotal)], true)
            && ($purchases || ($i->purchase_nature === SupplierBillNature::OPERATING && trim((string) $i->expense_type) === trim($type))));
        if ($single->isNotEmpty()) {
            return ['single', $single];
        }

        // ٣) مجموعٌ لسندين فأكثر
        $groups = collect([$bills])
            ->merge($bills->groupBy('supplier_id')->values())
            ->merge($bills->groupBy(fn (SupplierInvoice $i) => (string) $i->purchase_nature)->values());

        foreach ($groups as $g) {
            if ($g->count() >= 2 && in_array($a, [self::total($g), self::total($g, 'subtotal')], true)) {
                return ['sum', $g];
            }
        }

        foreach (SupplierSettlement::where('business_id', $businessId)->where('month', $start->format('Y-m'))->orderBy('id')->get() as $s) {
            $row = SupplierSettlements::row($s);
            $in = $bills->where('settlement_id', $s->id);

            if ($in->isNotEmpty() && in_array($a, [self::baisa($row['total']), self::baisa($row['paid']), self::baisa($row['due'])], true)) {
                return ['settlement', $in];
            }
        }

        // ٥) ونوعٌ لا يُعرف ما هو («مصروف عام»، اسمٌ كتبه التاجر): مبلغُ سندٍ بعينه يُسأل عنه — تنبيهًا
        if (! $purchases && Books::expenseAccount($type, $businessId) === 'other_expenses') {
            $same = $bills->filter(fn (SupplierInvoice $i) => in_array($a, [self::baisa($i->total), self::baisa($i->subtotal)], true));

            if ($same->isNotEmpty()) {
                return ['unsorted', $same];
            }
        }

        return null;
    }

    /** @param  Collection<int, SupplierInvoice>  $bills */
    private static function total(Collection $bills, string $of = 'total'): int
    {
        return $bills->sum(fn (SupplierInvoice $i) => self::baisa($i->{$of}));
    }
}
