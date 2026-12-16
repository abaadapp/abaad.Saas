<?php

namespace App\Support;

use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\Project;
use App\Models\Quotation;
use Illuminate\Support\Carbon;
use RuntimeException;

/**
 * المشاريع — وعاءٌ عامّ يجمع أوراقَ جهةٍ تحت اسمٍ واحد.
 *
 * ولا مالَ يُكتب في صفّ المشروع: ما عُرض وفُوتر وحُصّل يُقرأ من أوراقه في كلّ
 * مرّة (`summary`)، فلا رقمَ مخزَّنٌ يتأخّر عن فاتورةٍ أُلغيت أو دفعةٍ ارتدّت.
 */
final class Projects
{
    public const PREFIX = 'PRJ-';

    /** أنواعٌ مقترَحة — والنوعُ نصٌّ حرّ */
    public const KINDS = ['توريد', 'تركيب', 'صيانة', 'عقد سنوي', 'خدمات'];

    public static function nextNumber(int $businessId): string
    {
        return DocumentSequence::next($businessId, Project::class, self::PREFIX, 4);
    }

    /** @param  array<string, mixed>  $data */
    public static function save(int $businessId, ?Project $project, array $data, ?int $userId = null): Project
    {
        $customerId = blank($data['customer_id'] ?? null) ? null : (int) $data['customer_id'];
        if ($customerId !== null && ! Customer::where('business_id', $businessId)->whereKey($customerId)->exists()) {
            throw new RuntimeException(__('هذا العميل ليس من عملاء متجرك.'));
        }

        $status = (string) ($data['status'] ?? Project::ACTIVE);
        if (! in_array($status, Project::STATUSES, true)) {
            $status = Project::ACTIVE;
        }

        $attributes = [
            'customer_id' => $customerId,
            'name' => trim((string) $data['name']),
            'kind' => filled($data['kind'] ?? null) ? mb_substr(trim((string) $data['kind']), 0, 60) : null,
            'status' => $status,
            'location' => $data['location'] ?? null,
            'starts_at' => filled($data['starts_at'] ?? null) ? Carbon::parse($data['starts_at'])->toDateString() : null,
            'ends_at' => filled($data['ends_at'] ?? null) ? Carbon::parse($data['ends_at'])->toDateString() : null,
            'budget' => filled($data['budget'] ?? null) ? round((float) $data['budget'], 3) : null,
            'notes' => $data['notes'] ?? null,
        ];

        if ($project === null) {
            $project = Project::create($attributes + [
                'business_id' => $businessId,
                'number' => self::nextNumber($businessId),
                'created_by' => $userId,
            ]);
            Activity::log('created', 'أنشأ مشروع '.$project->number.' — '.$project->name, [
                'subject_id' => $project->id, 'subject_type' => 'project', 'business_id' => $businessId,
            ]);

            return $project;
        }

        if ((int) $project->business_id !== $businessId) {
            throw new RuntimeException(__('هذا المشروع ليس من مشاريع متجرك.'));
        }

        $project->update($attributes);
        Activity::log('updated', 'عدّل المشروع '.$project->number, [
            'subject_id' => $project->id, 'subject_type' => 'project', 'business_id' => $businessId,
        ]);

        return $project;
    }

    /**
     * يربط فاتورةً بمشروع أو يفكّها — والمشروعُ وعميلُه من متجرها.
     *
     * لا يمسّ مالَ الفاتورة ولا قيدَها: المشروعُ تصنيفٌ يُقرأ به، لا طرفٌ في الدفتر.
     */
    public static function attachInvoice(CustomerInvoice $invoice, ?Project $project): void
    {
        if ($project !== null && (int) $project->business_id !== (int) $invoice->business_id) {
            throw new RuntimeException(__('هذا المشروع ليس من مشاريع متجرك.'));
        }
        if ($project !== null && $project->customer_id !== null && $invoice->customer_id !== null
            && (int) $project->customer_id !== (int) $invoice->customer_id) {
            throw new RuntimeException(__('المشروع لعميلٍ آخر غير عميل هذه الفاتورة.'));
        }

        $invoice->update(['project_id' => $project?->id]);
    }

    /** المشروعُ بلا أوراقٍ وحده يُحذف — ومن له أوراقٌ يُغلق أو يُلغى */
    public static function delete(Project $project): void
    {
        if ($project->quotations()->exists() || $project->invoices()->exists() || $project->deliveryNotes()->exists()) {
            throw new RuntimeException(__('للمشروع أوراقٌ مكتوبة تحته — غيّر حالته إلى «ملغى» بدل حذفه.'));
        }

        Activity::log('deleted', 'حذف المشروع '.$project->number, [
            'subject_id' => $project->id, 'subject_type' => 'project', 'business_id' => (int) $project->business_id,
        ]);

        $project->delete();
    }

    /**
     * أرقامُ المشروع من أوراقه.
     *
     *   - المعروض: عروضٌ لم تُرفض (المفتوحةُ والمقبولةُ والمُفوترة).
     *   - المفوتر: الفواتيرُ الصادرة بعد إشعاراتها (`effectiveTotal`) — المسودّةُ والملغاةُ ليستا ذمّة.
     *   - المحصّل والمتبقّي: من الفواتير الصادرة نفسها.
     *
     * @return array<string, float|int|null>
     */
    public static function summary(Project $project): array
    {
        $quoted = (float) Quotation::where('project_id', $project->id)
            ->where('status', '!=', Quotation::REJECTED)->sum('total');

        $invoices = CustomerInvoice::where('project_id', $project->id)
            ->where('status', CustomerInvoice::ISSUED)->get();

        $invoiced = round($invoices->sum(fn (CustomerInvoice $i) => $i->effectiveTotal()), 3);
        $collected = round($invoices->sum(fn (CustomerInvoice $i) => $i->paidTotal()), 3);
        $outstanding = round($invoices->sum(fn (CustomerInvoice $i) => $i->outstanding()), 3);
        $budget = $project->budget !== null ? (float) $project->budget : null;

        return [
            'quoted' => round($quoted, 3),
            'invoiced' => $invoiced,
            'collected' => $collected,
            'outstanding' => $outstanding,
            'drafts' => CustomerInvoice::where('project_id', $project->id)->where('status', CustomerInvoice::DRAFT)->count(),
            'deliveries' => DeliveryNote::where('project_id', $project->id)->where('status', '!=', InvoiceDeliveries::CANCELLED)->count(),
            'budget' => $budget,
            // ونسبةُ ما فُوتر من الميزانية — لا معنى لها بلا ميزانية
            'budget_used' => $budget !== null && $budget > 0 ? round($invoiced / $budget * 100, 1) : null,
        ];
    }
}
