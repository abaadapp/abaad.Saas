<?php

namespace App\Support;

use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use Illuminate\Support\Facades\DB;

/**
 * ما تلا فاتورةً صدرت من مستنداتٍ — لعرضه على ورقتها دون أن تُمسّ الفاتورةُ نفسها.
 *
 * ═══ لمَ ═══
 *
 * فاتورةٌ مولودةٌ من طلبٍ ثم أُلغي طلبُها (وربما سبق إلغاءَه خصمٌ سُمّي عنه) كانت تُطبع «الإجمالي 120 — المسدَّد 50 — الباقي 0»
 * بلا ذكر الإشعارين: فلا يتّفق المسدَّد والباقي مع الإجمالي، ولا يُرى رصيدُ العميل الدائن.
 *
 * ═══ ومتى ═══
 *
 * حين تحمل الفاتورةُ إشعارَ **إلغاء طلب**، أو إشعارَ خصمٍ أو تصحيحٍ **سُمّي عن طلب** (ما تُنشئه الحالةُ ٣). وما سواهما — فاتورةٌ بلا إشعار،
 * أو بإشعارٍ يدويٍّ بلا طلب — يبقى ورقةَ main حرفًا (`AnInvoiceWithAManualCreditNoteLooksAsOnMainWhileCorrectionsAreOffTest`):
 * هذا العرضُ لا يُشغَّل بسياسة، ولا يمسّ ما كان يُطبع قبله.
 *
 * وقراءةٌ فقط: لا يكتب ولا يُعدّل فاتورةً ولا إشعارًا ولا قيدًا.
 */
final class InvoiceAfterDocuments
{
    public const ISSUED = 'صادرة';

    public const PARTLY_CANCELLED = 'ملغاة جزئيًّا';

    public const CANCELLED = 'ملغاة';

    /** @return array{customer_credit_total: float, owed_elsewhere: float, as_of: string, state: string, notes: list<array<string, mixed>>, total: float, credited: float, net: float, paid: float, refunded: float, outstanding: float, customer_credit: float}|null */
    public static function for(CustomerInvoice $invoice): ?array
    {
        if ($invoice->status !== CustomerInvoice::ISSUED || ! $invoice->exists) {
            return null;
        }

        $notes = CustomerCreditNote::where('customer_invoice_id', $invoice->id)->orderBy('id')->get();
        $named = DB::table('customer_credit_note_orders')->whereIn('customer_credit_note_id', $notes->pluck('id'))->pluck('customer_credit_note_id')->all();
        $cancelled = $notes->contains(fn ($n) => $n->source === CustomerInvoices::NOTE_ORDER_CANCELLED);
        $scoped = $notes->contains(fn ($n) => $n->source === CustomerInvoices::NOTE_MANUAL && $n->basis !== CustomerCreditNote::RETURN && in_array($n->id, $named, true));

        if (! $cancelled && ! $scoped) {
            return null;
        }

        $net = round($invoice->effectiveTotal(), 3);
        // ولا مسارَ استردادٍ نقديّ بعدُ: ما قُبض يبقى رصيدًا للعميل لا يُردّ
        $refunded = 0.0;
        $paid = round($invoice->paidTotal(), 3);

        return [
            'state' => $cancelled ? ($net <= 0.0005 ? self::CANCELLED : self::PARTLY_CANCELLED) : self::ISSUED,
            'notes' => $notes->map(fn ($n) => [
                'number' => $n->number,
                'date' => optional($n->issued_at)->format('Y-m-d'),
                'amount' => round((float) $n->amount, 3),
                'kind' => $n->source === CustomerInvoices::NOTE_ORDER_CANCELLED ? __('إلغاء طلب') : __(CustomerCreditNote::BASIS_LABELS[$n->basis] ?? (string) $n->basis),
                'reason' => (string) $n->reason,
            ])->all(),
            'total' => round((float) $invoice->total, 3),
            'credited' => round((float) $notes->sum('amount'), 3),
            'net' => $net,
            'paid' => $paid,
            'refunded' => $refunded,
            'outstanding' => round($invoice->outstanding(), 3),
            /*
             * رصيدٌ نشأ عن هذه الفاتورة وحدها: المسدَّد − صافيها − المردود نقدًا. ثابتٌ بثبات مستنداتها.
             * وهو غيرُ «رصيد العميل الكلّي»: ذاك مجموعُ ما له عند المتجر من كلّ فواتيره ودفعاته، **يتغيّر مع الزمن**
             * (دفعةٌ جديدة، إلغاءُ فاتورةٍ أخرى) — فيُطبع «حتى تاريخ الطباعة» ولا يُقرأ على ورقةٍ قديمة حالَ يومها.
             */
            'customer_credit' => round(max(0.0, $paid - $net - $refunded), 3),
            'customer_credit_total' => $invoice->customer_id ? round(Receivables::customerCredit((int) $invoice->business_id, (int) $invoice->customer_id), 3) : 0.0,
            // وما عليه في غير هذه الفاتورة (فواتير مفتوحة وطلبات لم تُفوتَر) — لا يُسقطه رصيدُها ولا يُطرح منه
            'owed_elsewhere' => $invoice->customer_id ? round(max(0.0, Receivables::customerOutstanding((int) $invoice->business_id, (int) $invoice->customer_id) - $invoice->outstanding()), 3) : 0.0,
            'as_of' => now()->format('Y-m-d'),
        ];
    }
}
