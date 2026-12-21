<?php

namespace App\Support;

use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * تنبيهُ «هذا المصروفُ اليدويّ قد يغطّي سنداتٍ سُجّلت» — استشاريٌّ لا مانع (المواصفة §7).
 *
 * ═══ لمَ ═══
 *
 * السندُ المعتمَدُ يُقيَّد تكلفتُه (مصروفًا أو مخزونًا) ويظهر في «المصروفات الشهرية» صفًّا مشتقًّا. ومصروفٌ يدويٌّ بمجموع
 * سنداتِ الشهر يسجّل الثمنَ ثانيةً — وهو ما جرى لسعود: ثلاثةُ مصروفاتٍ شهريّةٌ مجموعةٌ مساويةٌ لسندات الشهر.
 *
 * ═══ قاعدةُ الاشتباه (شهرُ `spent_at`، متجرُه، سنداتٌ معتمَدةٌ غيرُ ملغاة) — بالبيسة صحيحةً لا بالفاصلة ═══
 *
 *   ١) نوعُ المصروف «مشتريات» (حسابُه `direct_purchases`، لا اسمُه) ومبلغُه = إجماليُّ سندٍ بعينه.
 *   ٢) أيُّ نوعٍ، ومبلغُه = إجماليُّ سندٍ **تشغيليٍّ من النوع نفسه** (كهرباء بكهرباء).
 *   ٣) أيُّ نوعٍ، ومبلغُه = **مجموعُ** سندين فأكثر: سندات الشهر كلِّها، أو مورّدٍ واحد، أو طبيعةٍ واحدة، أو
 *      إجماليُّ/مدفوعُ/متبقّي تسويةِ الشهر.
 *   ٤) نوعُ المصروف «مشتريات» ومبلغُه لا يتجاوز مجموعَ سندات الشهر.
 *
 * وتطابقُ المبلغ وحده لمصروفٍ نوعُه غيرُ مشتريات (إيجارٌ بقدر سندٍ مفرد) **لا يُنبَّه** — معاملةٌ مستقلّة مشروعة.
 * ولا يمنع شيئًا أبدًا: الإقرارُ يُحفظ على المصروف (`expenses.overlap_ack`) وفي سجلّ النشاط.
 *
 * ولمن اختار طريقتَه ولسعودَ القائمة وحدَهما (`SupplierBillMode::of !== legacy`): من لم يختر لا يتغيّر عنده شيء.
 */
final class SupplierBillOverlap
{
    private const LIMIT = 20;

    public static function applies(int $businessId): bool
    {
        return SupplierBillMode::of($businessId) !== SupplierBillMode::LEGACY;
    }

    private static function baisa(float|string|null $v): int
    {
        return (int) round(((float) $v) * 1000);
    }

    /**
     * @return array{reason: string, invoices: list<array<string, mixed>>}|null
     */
    public static function suspects(int $businessId, string $type, float $amount, Carbon $spentAt): ?array
    {
        $a = self::baisa($amount);

        if ($a <= 0 || ! self::applies($businessId)) {
            return null;
        }

        $start = $spentAt->copy()->startOfMonth();
        /** @var Collection<int, SupplierInvoice> $bills */
        $bills = SupplierInvoice::where('business_id', $businessId)
            ->where('approval_status', SupplierInvoices::APPROVED)->whereNotNull('approved_at')
            ->where('issued_at', '>=', $start->toDateString())
            ->where('issued_at', '<', $start->copy()->addMonth()->toDateString())
            ->with('supplier:id,name')->orderBy('issued_at')->orderBy('id')->get();

        if ($bills->isEmpty()) {
            return null;
        }

        $purchasesType = Books::expenseAccount($type, $businessId) === 'direct_purchases';
        $total = fn (Collection $c) => $c->sum(fn (SupplierInvoice $i) => self::baisa($i->total));
        $hit = null;

        // ١) مشتريات بقدر سندٍ — ٢) تشغيليٌّ بنوعه
        $single = $bills->filter(fn (SupplierInvoice $i) => self::baisa($i->total) === $a
            && ($purchasesType || ($i->purchase_nature === SupplierBillNature::OPERATING && trim((string) $i->expense_type) === trim($type))));
        if ($single->isNotEmpty()) {
            $hit = ['single', $single];
        }

        // ٣) مجموعٌ لسندين فأكثر
        if ($hit === null) {
            $groups = collect([$bills])
                ->merge($bills->groupBy('supplier_id')->values())
                ->merge($bills->groupBy(fn (SupplierInvoice $i) => (string) $i->purchase_nature)->values());

            foreach ($groups as $g) {
                if ($g->count() >= 2 && $total($g) === $a) {
                    $hit = ['sum', $g];
                    break;
                }
            }
        }

        if ($hit === null) {
            foreach (SupplierSettlement::where('business_id', $businessId)->where('month', $start->format('Y-m'))->get() as $s) {
                $row = SupplierSettlements::row($s);
                $in = $bills->where('settlement_id', $s->id);

                if ($in->isNotEmpty() && in_array($a, [self::baisa($row['total']), self::baisa($row['paid']), self::baisa($row['due'])], true)) {
                    $hit = ['settlement', $in];
                    break;
                }
            }
        }

        // ٤) نوعُ مشتريات لا يتجاوز ما سُجّل من سندات الشهر
        if ($hit === null && $purchasesType && $a <= $total($bills)) {
            $hit = ['purchases_type', $bills];
        }

        if ($hit === null) {
            return null;
        }

        return [
            'reason' => $hit[0],
            'invoices' => $hit[1]->take(self::LIMIT)->map(fn (SupplierInvoice $i) => [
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
}
