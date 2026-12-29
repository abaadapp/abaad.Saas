<?php

namespace App\Support\Signup;

use App\Models\ActivityLog as ActivityRow;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\PlatformAttachment;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\Subscription;
use App\Support\Billing;

/**
 * ما يُعرض من طلب التسجيل ووثائقه — صيغةٌ واحدةٌ للمعالج ولملفّ العميل المحتمل ولملفّ الشركة.
 *
 * لا رمزَ خامًا ولا مسارَ ملفٍّ على القرص ولا كلمةَ مرور: الرابطُ الآمنُ يُبنى من الرمز المشفَّر حين يكون
 * مفتوحًا، والملفُّ يُطلب من متحكّمه. وكلُّ مسارٍ يُمرَّر من المتحكّم (`$routes`) — فالشاشةُ التي يراها
 * موظّفُ المبيعات تحمل مساراتِ مجموعته لا مساراتِ مدير المنصّة.
 */
final class SignupFile
{
    /**
     * @param  callable(SignupRequestDocument): array<string, ?string>  $routes
     * @return array<string, mixed>
     */
    public static function document(SignupRequestDocument $d, SignupRequest $r, callable $routes): array
    {
        $invoice = $d->invoice_id ? Invoice::find($d->invoice_id, ['id', 'number', 'status', 'amount']) : null;

        return [
            'id' => $d->id, 'number' => $d->number, 'revision' => $d->revision, 'status' => $d->status,
            'is_current' => (bool) $d->is_current, 'total' => (float) $d->total, 'reason' => $d->change_reason,
            'issued_at' => $d->issued_at?->toIso8601String(), 'valid_until' => $d->valid_until?->toDateString(),
            'url' => SignupDocuments::url($d), 'link_open' => SignupDocuments::open($d),
            'pdf_status' => $d->pdf_status, 'pdf_error' => $d->pdf_error, 'pdf_archived_at' => $d->pdf_archived_at?->toIso8601String(),
            'matches' => $d->is_current ? SignupRequests::documentMatches($r, $d) : null,
            'approved' => (int) $r->approved_document_id === (int) $d->id,
            'invoice' => $invoice ? ['id' => $invoice->id, 'number' => $invoice->number, 'status' => $invoice->status, 'amount' => (float) $invoice->amount] : null,
            'lines' => array_map(fn ($l) => ['type' => $l['type'], 'name' => $l['name'], 'quantity' => $l['quantity'] ?? 1, 'unit' => $l['unit'], 'total' => $l['total']], (array) ($d->snapshot['quote']['lines'] ?? [])),
            'sends' => SignupRequestSend::where('document_id', $d->id)->latest('id')->limit(10)->get()
                ->map(fn (SignupRequestSend $s) => [
                    'id' => $s->id, 'kind' => $s->kind, 'status' => $s->status, 'phone' => $s->phone, 'error' => $s->error,
                    'at' => $s->created_at?->toIso8601String(), 'sent_at' => $s->sent_at?->toIso8601String(),
                    'delivered_at' => $s->delivered_at?->toIso8601String(), 'read_at' => $s->read_at?->toIso8601String(),
                ])->all(),
        ] + $routes($d);
    }

    /**
     * @param  callable(SignupRequestDocument): array<string, ?string>  $routes
     * @return array<string, mixed>
     */
    public static function request(SignupRequest $r, callable $routes): array
    {
        return [
            'id' => $r->id, 'ref' => $r->ref, 'company_name' => $r->company_name, 'owner_name' => $r->owner_name, 'phone' => $r->phone,
            'status' => $r->status, 'approval_status' => $r->approval_status, 'payment_status' => $r->payment_status,
            'document_status' => $r->document_status, 'send_status' => $r->send_status,
            'total' => $r->total !== null ? (float) $r->total : null,
            'business_id' => $r->business_id ?? ($r->status === SignupRequests::COMPLETED ? $r->converts_business_id : null),
            'converts_business_id' => $r->converts_business_id, 'source' => $r->source, 'crm_lead_id' => $r->crm_lead_id, 'cancel_reason' => $r->cancel_reason,
            'payment' => $r->paid_at ? [
                'amount' => (float) $r->paid_amount, 'method' => $r->payment_method, 'reference' => $r->payment_reference,
                'at' => $r->paid_at?->toIso8601String(), 'overpaid' => $r->overpaid_amount !== null ? (float) $r->overpaid_amount : null,
            ] : null,
            'settlement' => $r->settlement_status !== 'none' ? [
                'status' => $r->settlement_status, 'amount' => (float) $r->settlement_amount, 'method' => $r->settlement_method,
                'reference' => $r->settlement_reference, 'note' => $r->settlement_note, 'at' => $r->settled_at?->toIso8601String(),
            ] : null,
            'documents' => $r->documents()->orderByDesc('revision')->get()->map(fn (SignupRequestDocument $d) => self::document($d, $r, $routes))->all(),
        ];
    }

    /**
     * طلباتُ صاحب هذا الرقم — كلٌّ باسم شركته، فلا تُخلط شركتان لمالكٍ واحد.
     *
     * @return list<array<string, mixed>>
     */
    public static function forLead(CrmLead $lead, callable $routes): array
    {
        return SignupRequest::where('crm_lead_id', $lead->id)->orderByDesc('id')->limit(20)->get()
            ->map(fn (SignupRequest $r) => self::request($r, $routes))->all();
    }

    /**
     * ملفُّ الشركة الماليّ عند المنصّة: طلبُها ووثائقُه، فواتيرُها الرسميّة، ومدفوعاتُها.
     *
     * يُقرأ الطلبُ من `signup_requests.business_id` — لا من رقم المالك: شركتان لمالكٍ واحدٍ لا تتبادلان الوثائق.
     *
     * @return array<string, mixed>
     */
    public static function forBusiness(Business $business, callable $routes): array
    {
        // طلبُ ترقية تجربتها يغلب طلبَ إنشائها: عليه وثيقةُ الاشتراك وسدادُه
        $request = SignupRequest::where('converts_business_id', $business->id)->where('status', SignupRequests::COMPLETED)->latest('id')->first()
            ?? SignupRequest::where('business_id', $business->id)->first();
        $subs = Subscription::where('business_id', $business->id)->whereNotNull('invoice_id')->get()->keyBy('invoice_id');

        $invoices = Invoice::where('business_id', $business->id)->orderByDesc('id')->limit(200)->get()
            ->map(function (Invoice $i) use ($subs) {
                $doc = $i->signup_document_id ? SignupRequestDocument::find($i->signup_document_id, ['id', 'number', 'revision', 'signup_request_id']) : null;
                $sub = $subs->get($i->id);

                return [
                    'id' => $i->id, 'number' => $i->number, 'amount' => (float) $i->amount, 'status' => $i->status, 'kind' => $i->kind,
                    'note' => $i->note, 'date' => $i->issued_at?->format('Y-m-d'),
                    'paid_at' => $i->status === Billing::PAID ? $i->updated_at?->format('Y-m-d') : null,
                    'cycle' => $sub?->cycle, 'period' => $sub && $sub->starts_at ? $sub->starts_at->format('Y-m-d').' → '.$sub->ends_at?->format('Y-m-d') : null,
                    'free' => $sub?->payment_status === 'بلا مقابل',
                    'document' => $doc ? ['id' => $doc->id, 'number' => $doc->number, 'revision' => $doc->revision] : null,
                    'pdf' => route('super-admin.invoices.pdf', $i->number),
                ];
            })->all();

        // المدفوعات: ما حُصِّل فعلًا — سدادُ طلب التسجيل بطريقته ومرجعه، ثمّ كلُّ فاتورةٍ سُدِّدت. وما صدر بصفرٍ ليس مدفوعًا
        $payments = [];
        if ($request?->paid_at) {
            $payments[] = [
                'date' => $request->paid_at->format('Y-m-d'), 'amount' => (float) $request->paid_amount, 'method' => $request->payment_method,
                'reference' => $request->payment_reference, 'for' => __('طلب التسجيل').' '.($request->currentDocument()?->number ?? ''),
                'overpaid' => $request->overpaid_amount !== null ? (float) $request->overpaid_amount : null,
                'settlement' => $request->settlement_status !== 'none' ? $request->settlement_status : null,
            ];
        }
        foreach ($invoices as $i) {
            if ($i['status'] === Billing::PAID && $i['amount'] > 0 && ! ($i['document'] && $request?->paid_at)) {
                $payments[] = ['date' => $i['paid_at'], 'amount' => $i['amount'], 'method' => null, 'reference' => null, 'for' => $i['number'], 'overpaid' => null, 'settlement' => null];
            }
        }

        return [
            'request' => $request ? self::request($request, $routes) : null,
            'invoices' => $invoices,
            'payments' => $payments,
            'attachments' => self::attachments(PlatformAttachment::where('business_id', $business->id)),
            'activity' => ActivityRow::query()
                ->where(fn ($q) => $q->where('business_id', $business->id)
                    ->orWhere(fn ($s) => $s->whereNull('business_id')->where('subject_id', $business->id)->where(fn ($t) => $t->whereNull('subject_type')->orWhere('subject_type', 'business')))
                    ->when($request, fn ($s) => $s->orWhere(fn ($t) => $t->where('subject_type', 'signup_request')->where('subject_id', $request->id))))
                ->orderByDesc('id')->limit(100)->get()
                ->map(fn ($a) => ['id' => $a->id, 'action' => $a->action, 'text' => $a->description, 'by' => $a->user_name ?? null, 'at' => $a->created_at?->format('Y-m-d H:i')])->all(),
        ];
    }

    /** @return list<array<string, mixed>> */
    public static function attachments($query): array
    {
        // ما رفعه المديرُ بيده وحدَه: ما يحفظه النظامُ نفسُه (الفاتورةُ النهائيّة، الملفُّ الكامل) له بطاقتُه في «ملفّ الاشتراك» ولا يُحذف من هنا
        return $query->whereNull('kind')->orderByDesc('id')->limit(100)->get()->map(fn (PlatformAttachment $a) => [
            'id' => $a->id, 'name' => $a->name, 'size' => $a->size, 'mime' => $a->mime, 'note' => $a->note,
            'by' => $a->uploaded_by_name, 'at' => $a->created_at?->format('Y-m-d H:i'),
            'url' => route('super-admin.platform-attachments.show', $a->id),
        ])->all();
    }
}
