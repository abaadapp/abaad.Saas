<?php

namespace App\Support;

use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use Illuminate\Support\Collection;

/**
 * صفوفُ سندات الموردين المشتقّة في «المصروفات الشهرية» لمتجرٍ اختار طريقته — مصدرٌ واحدٌ للشاشة والتصدير وPDF.
 *
 * ═══ ما هي ═══
 *
 * مرآةٌ للسند المعتمَد: لا `Expense` ولا قيدٌ ثانٍ. الصفُّ يُقرأ من السند ومن قيود سداده كلَّ مرّة، فلا يفترق عنه.
 * وهي توسّعُ ما يقرؤه متجرُ سعود القائم (`SaudPurchases::forExpenses`) بطبيعة الشراء وحالته وفرعه وحسابه، وتفصل مجاميعَها
 * بالطبيعة: ما **يدخل الربح** (تشغيليّة ومباشرة غير مخزونيّة — تُقيَّد مصروفًا عند الاعتماد) وما **لا يدخله حتى البيع**
 * (المخزونيّة وغير المصنَّف — تُقيَّد مخزونًا ويخرج تكلفةً للمباع مرّة). فلا يقرأ التاجر «مصروفات الشهر» رقمًا يخالف الربح.
 *
 * ولمن اختار طريقتَه وحده (`SupplierBillMode::chosen`). ومن لم يختر — ومنه سعودُ القائمة — يبقى على ما كان حرفًا.
 */
final class SupplierBillRows
{
    /** سندٌ لا طبيعةَ له: يُقيَّد مخزونًا (كما كان) فلا يدخل الربح */
    public const UNCLASSIFIED = 'unclassified';

    /** الطبائعُ التي تصل الربح عند الاعتماد */
    public const PROFIT_NATURES = [SupplierBillNature::OPERATING, SupplierBillNature::DIRECT_NONSTOCK];

    public static function active(int $businessId): bool
    {
        return SupplierBillMode::chosen($businessId) !== null;
    }

    public static function entersProfit(?string $nature): bool
    {
        return in_array($nature, self::PROFIT_NATURES, true);
    }

    public static function natureLabel(?string $nature): string
    {
        return match ($nature) {
            SupplierBillNature::STOCK => __('مشتريات مخزونية'),
            SupplierBillNature::OPERATING => __('مصروفات تشغيلية'),
            SupplierBillNature::DIRECT_NONSTOCK => __('مشتريات مباشرة غير مخزونية'),
            default => __('غير مصنَّف (مخزون)'),
        };
    }

    /**
     * مجاميعُ الفترة مفصولةً بالطبيعة — من كلّ السندات المعتمَدة (لا من الصفوف المعروضة).
     *
     * وكلُّ مجموعٍ مجموعُ ما دونه بالبيسة: الكلُّ = ما يدخل الربح + ما لا يدخله، وكلٌّ منهما مجموعُ طبائعه.
     *
     * @return array{count: int, total: float, paid: float, outstanding: float, profit: array, stock: array, by_nature: array<string, array>}
     */
    public static function totals(int $businessId, ReportingPeriod $period): array
    {
        $groups = $period->bound(
            SupplierInvoice::where('business_id', $businessId)
                ->where('approval_status', SupplierInvoices::APPROVED)
                ->whereNotNull('approved_at'),
            'issued_at', date: true,
        )->selectRaw('purchase_nature as n, COUNT(*) as c, COALESCE(SUM(total), 0) as t, COALESCE(SUM(paid), 0) as p, '
            .'COALESCE(SUM(CASE WHEN total > paid THEN total - paid ELSE 0 END), 0) as o')
            ->groupBy('purchase_nature')->get();

        $zero = fn () => ['count' => 0, 'total' => 0.0, 'paid' => 0.0, 'outstanding' => 0.0];
        $byNature = [];

        foreach ($groups as $g) {
            $key = in_array($g->n, SupplierBillNature::SUPPORTED, true) ? $g->n : self::UNCLASSIFIED;
            $byNature[$key] ??= $zero();
            $byNature[$key]['count'] += (int) $g->c;
            $byNature[$key]['total'] = round($byNature[$key]['total'] + (float) $g->t, 3);
            $byNature[$key]['paid'] = round($byNature[$key]['paid'] + (float) $g->p, 3);
            $byNature[$key]['outstanding'] = round($byNature[$key]['outstanding'] + (float) $g->o, 3);
        }

        $sum = function (array $keys) use ($byNature, $zero) {
            $out = $zero();
            foreach ($keys as $k) {
                foreach (($byNature[$k] ?? $zero()) as $field => $v) {
                    $out[$field] = $field === 'count' ? $out[$field] + $v : round($out[$field] + $v, 3);
                }
            }

            return $out;
        };

        $profit = $sum(self::PROFIT_NATURES);
        $stock = $sum([SupplierBillNature::STOCK, self::UNCLASSIFIED]);

        return [
            'count' => $profit['count'] + $stock['count'],
            'total' => round($profit['total'] + $stock['total'], 3),
            'paid' => round($profit['paid'] + $stock['paid'], 3),
            'outstanding' => round($profit['outstanding'] + $stock['outstanding'], 3),
            'profit' => $profit,
            'stock' => $stock,
            'by_nature' => $byNature,
        ];
    }

    /**
     * صفوفُ الشاشة: صفوفُ سعود القائمة (`SaudPurchases::forExpenses`) وفوقها الطبيعةُ والحالةُ والفرعُ والحساب والتسوية.
     *
     * والصفوفُ تقتصر على ٥٠٠ سند (الأحدث)، والمجاميعُ على كلّها — فمجموعُ الصفوف يساوي المجموعَ ما دامت دون الحدّ.
     *
     * @return array<string, mixed>
     */
    public static function forExpenses(int $businessId, ReportingPeriod $period): array
    {
        $limit = max(1, (int) config('storefront.supplier_bill_expense_rows', 500));
        $base = SaudPurchases::forExpenses($businessId, $period, $limit);
        // الصفوف مقتطعةٌ بالحدّ والمجاميعُ لكلّ السندات: تقول الشاشةُ ذلك صراحةً فلا يبدو المجموعُ غيرَ مطابق
        $all = $period->bound(
            SupplierInvoice::where('business_id', $businessId)
                ->whereIn('approval_status', [SupplierInvoices::APPROVED, SupplierInvoices::CANCELLED])
                ->whereNotNull('approved_at'),
            'issued_at', date: true,
        )->count();
        $ids = array_column($base['rows'], 'id');
        $invoices = $ids === [] ? collect() : SupplierInvoice::where('business_id', $businessId)->whereIn('id', $ids)->get()->keyBy('id');
        $view = SupplierBillView::rows($businessId, $invoices);

        $rows = array_map(function (array $r) use ($view, $invoices) {
            $v = $view[$r['id']] ?? null;
            $nature = $invoices[$r['id']]->purchase_nature ?? null;

            return $r + [
                'state' => $v['state'] ?? null,
                'nature' => $nature,
                'nature_label' => self::natureLabel($nature),
                'enters_profit' => self::entersProfit($nature),
                'branch' => $v['branch'] ?? null,
                'account' => $v['account'] ?? null,
                'remaining' => $v['remaining'] ?? 0.0,
                'settlement' => $v['settlement'] ?? null,
            ];
        }, $base['rows']);

        $settlementIds = array_values(array_unique(array_filter(array_map(fn ($r) => $r['settlement']['id'] ?? null, $rows))));
        $settlements = $settlementIds === [] ? [] : SupplierSettlement::where('business_id', $businessId)->whereIn('id', $settlementIds)
            ->orderByDesc('month')->orderByDesc('sequence')->get()
            ->map(fn (SupplierSettlement $s) => SupplierSettlements::row($s) + ['url' => route('admin.purchases.settlements.show', $s->id)])->all();

        $banner = SupplierBillView::banner($businessId);

        return [
            'category' => $base['category'],
            'mode' => SupplierBillMode::chosen($businessId),
            'rows' => $rows,
            'totals' => self::totals($businessId, $period),
            'truncated' => $all > count($rows) ? ['shown' => count($rows), 'total' => $all] : null,
            'settlements' => $settlements,
            'banner' => $banner ? $banner + ['url' => route('admin.purchases.settlements.show', $banner['id'])] : null,
        ];
    }

    /**
     * صفوفُ ملفّ التصدير وPDF — الصفوفُ نفسُها التي تعرضها الشاشة، بلا حدّ الـ٥٠٠.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public static function exportRows(int $businessId, ReportingPeriod $period): Collection
    {
        $invoices = $period->bound(
            SupplierInvoice::where('business_id', $businessId)
                ->whereIn('approval_status', [SupplierInvoices::APPROVED, SupplierInvoices::CANCELLED])
                ->whereNotNull('approved_at'),
            'issued_at', date: true,
        )->with(['supplier:id,name'])->orderByDesc('issued_at')->orderByDesc('id')->get()->keyBy('id');

        $view = SupplierBillView::rows($businessId, $invoices);

        return $invoices->map(fn (SupplierInvoice $i) => [
            'reference' => (string) $i->supplier_ref,
            'issued_at' => $i->issued_at?->format('Y-m-d'),
            'due_at' => $i->due_at?->format('Y-m-d'),
            'supplier' => $i->supplier?->name,
            'total' => (float) $i->total,
            'nature' => self::natureLabel($i->purchase_nature),
            'state' => $view[$i->id]['state'] ?? null,
            'branch' => $view[$i->id]['branch'] ?? null,
            'account' => $view[$i->id]['account'] ?? null,
            'paid' => (float) $i->paid,
            'remaining' => (float) ($view[$i->id]['remaining'] ?? 0.0),
        ])->values();
    }
}
