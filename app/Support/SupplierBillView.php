<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\ExpenseType;
use App\Models\JournalEntry;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use Illuminate\Support\Collection;

/**
 * ما تقرؤه شاشاتُ سندات الموردين من طريقة المتجر المختارة — يُرسَل لمتجرٍ اختار طريقتَه وحده.
 *
 * ولا يُستعمل لسعودَ القائمة ولا لمن لم يختر: صفحاتُهم كما كانت حرفًا (`SupplierBillMode::chosen() === null`).
 */
final class SupplierBillView
{
    /**
     * الحقولُ الجديدةُ لكلّ سند — باستعلامٍ واحدٍ للدفعات لا استعلامٍ لكلّ صفّ.
     *
     * @param  Collection<int, SupplierInvoice>  $invoices
     * @return array<int, array<string, mixed>>
     */
    public static function rows(int $businessId, Collection $invoices): array
    {
        (new \Illuminate\Database\Eloquent\Collection($invoices->all()))->load(['branch', 'settlement']);
        $payments = self::payments($businessId, $invoices->pluck('id')->all());
        $banks = SupplierPayments::banksByLeaf($businessId);
        $bankNames = \App\Models\BankAccount::where('business_id', $businessId)->get()->mapWithKeys(fn ($b) => [$b->id => $b->displayName()]);

        return $invoices->mapWithKeys(function (SupplierInvoice $i) use ($payments, $banks, $bankNames) {
            $live = ($payments[$i->id] ?? collect())->filter(fn (JournalEntry $e) => $e->reversed_at === null);
            $labels = $live->map(fn (JournalEntry $e) => SupplierPayments::fromLabel($e, $banks))->filter()->unique()->values()->all();

            // لم يُسدَّد بعدُ: الحسابُ الذي حُفظ على السند عند اعتماده (إن سُمّي)
            if ($labels === []) {
                if ($i->bank_account_id && isset($bankNames[$i->bank_account_id])) {
                    $labels = [$bankNames[$i->bank_account_id]];
                } elseif ($i->paid_from === 'cash') {
                    $labels = [__('الصندوق')];
                }
            }

            $s = $i->settlement;
            $owed = $i->approval_status === SupplierInvoices::APPROVED;

            return [$i->id => [
                'state' => SupplierBillState::of($i),
                'nature' => $i->purchase_nature,
                'branch' => $i->branch?->name,
                'branch_id' => $i->branch_id ? (int) $i->branch_id : null,
                'account' => $labels === [] ? null : implode(' + ', $labels),
                'paid' => (float) $i->paid,
                'remaining' => $owed ? $i->outstanding() : 0.0,
                'approved_at' => $i->approved_at?->format('Y-m-d'),
                'last_paid_at' => $live->max(fn (JournalEntry $e) => $e->entry_date?->format('Y-m-d')),
                'settlement' => $s ? [
                    'id' => (int) $s->id, 'month' => (string) $s->month, 'sequence' => (int) $s->sequence,
                    'supplementary' => (int) $s->sequence > 1,
                ] : null,
            ]];
        })->all();
    }

    /**
     * @param  list<int>  $ids
     * @return Collection<int, Collection<int, JournalEntry>>
     */
    private static function payments(int $businessId, array $ids): Collection
    {
        if ($ids === []) {
            return collect();
        }

        return JournalEntry::where('business_id', $businessId)
            ->where('sourceable_type', SupplierInvoice::class)->whereIn('sourceable_id', $ids)
            ->where('source', Settlements::SUPPLIER_SOURCE)->whereNull('reverses_id')
            ->with('lines.account')->orderBy('entry_date')->orderBy('id')->get()
            ->groupBy('sourceable_id');
    }

    /**
     * ما تحتاجه النماذجُ والمرشِّحاتُ والتنبيهُ — مرّةً لكلّ صفحة.
     *
     * @return array<string, mixed>
     */
    public static function page(int $businessId, bool $withForm): array
    {
        $out = [
            'mode' => SupplierBillMode::chosen($businessId),
            'since' => SupplierBillMode::since($businessId),
            'states' => SupplierBillState::ALL,
            'natures' => self::natures(),
            'branches' => Branch::where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'name_en'])
                ->map(fn ($b) => ['value' => (string) $b->id, 'label' => Demo::ln($b->name, $b->name_en)])->all(),
            'banner' => self::banner($businessId),
        ];

        if ($withForm) {
            $out += [
                'banks' => SupplierPayments::bankOptions($businessId),
                'expenseTypes' => self::expenseTypes($businessId),
                // نسبةُ ضريبة المتجر لمعاينة سند المشتريات المخزونية — والحسابُ على الخادم بقاعدة الأوامر نفسِها
                'taxRate' => PurchaseOrderTotals::taxRateFor($businessId),
            ];
        }

        return $out;
    }

    /** @return list<array{value: string, label: string, available: bool, note: ?string}> */
    public static function natures(): array
    {
        $label = [
            SupplierBillNature::STOCK => __('مشتريات مخزونية'),
            SupplierBillNature::OPERATING => __('مصروفات تشغيلية'),
            SupplierBillNature::DIRECT_NONSTOCK => __('مشتريات مباشرة غير مخزونية'),
            SupplierBillNature::BOUTIQUE => __('بضاعة بوتيك'),
            SupplierBillNature::FIXED_ASSET => __('أصول ثابتة'),
        ];
        $note = [
            SupplierBillNature::BOUTIQUE => __('بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.'),
            SupplierBillNature::FIXED_ASSET => __('الأصول الثابتة لا تُسجَّل بسند مورّد بعد — سجّلها من «الأصول الثابتة».'),
        ];

        return array_map(fn (string $n) => [
            'value' => $n, 'label' => $label[$n],
            'available' => in_array($n, SupplierBillNature::SUPPORTED, true),
            'note' => $note[$n] ?? null,
        ], SupplierBillNature::ALL);
    }

    /** @return list<string> */
    public static function expenseTypes(int $businessId): array
    {
        return ExpenseType::where('business_id', $businessId)->orderBy('name')->pluck('name')->values()->all();
    }

    /**
     * أحدثُ تسويةٍ تنتظر إجراءً: تُعتمد (بدأ الشهرُ التالي) أو معتمدةٌ عليها مستحقّ.
     *
     * @return array<string, mixed>|null
     */
    public static function banner(int $businessId): ?array
    {
        $recent = SupplierSettlement::where('business_id', $businessId)->orderByDesc('month')->orderByDesc('sequence')->limit(6)->get();

        foreach ($recent as $s) {
            $row = SupplierSettlements::row($s);

            if ($row['needs_approval'] || ($row['ready'] && $s->status === SupplierSettlements::APPROVED && $row['due'] > 0.0005)) {
                return ['id' => $row['id'], 'month' => $row['month'], 'supplementary' => $row['supplementary'],
                    'due' => $row['due'], 'count' => $row['count'], 'needs_approval' => $row['needs_approval']];
            }
        }

        return null;
    }
}
