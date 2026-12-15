<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\CrmLead;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Support\Signup\SignupQuoteWhatsApp;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * وثيقةُ طلب التسجيل من ملفّ العميل المحتمل — عرضٌ وإرسالٌ لفريق المبيعات.
 *
 * الوثيقةُ تُقرأ من **ملفّ صاحبها وحدَه**: رقمُ وثيقةٍ لعميلٍ آخر 404. والتعديلُ والاعتمادُ والسدادُ
 * وإنشاءُ الشركة تبقى لمدير المنصّة في شاشة الطلب.
 */
class CrmSignupDocumentController extends Controller
{
    private function doc(Request $request, int $lead, int $doc): SignupRequestDocument
    {
        abort_unless($request->user()?->usesCrm(), 404);
        $lead = CrmLead::findOrFail($lead);

        return SignupRequestDocument::whereKey($doc)
            ->whereIn('signup_request_id', SignupRequest::where('crm_lead_id', $lead->id)->select('id'))
            ->firstOrFail();
    }

    /** مساراتُ الوثيقة لموظّف المبيعات */
    public static function routes(CrmLead $lead, bool $admin): callable
    {
        return fn (SignupRequestDocument $d) => [
            'pdf' => route('super-admin.crm.leads.signup-documents.pdf', [$lead->id, $d->id]),
            'send' => route('super-admin.crm.leads.signup-documents.send', [$lead->id, $d->id]),
            'archive' => null,
            'edit' => $admin ? route('super-admin.signup-requests.edit', $d->signup_request_id) : null,
        ];
    }

    public function pdf(Request $request, int $lead, int $doc)
    {
        return SignupRequestController::servePdf($this->doc($request, $lead, $doc), $request->boolean('download'));
    }

    public function send(Request $request, int $lead, int $doc): RedirectResponse
    {
        $document = $this->doc($request, $lead, $doc);
        $out = SignupQuoteWhatsApp::send($document, $request->user(), (string) $request->input('language', 'ar'), (string) $request->input('kind', SignupQuoteWhatsApp::LINK));

        return back()->with('toast', [
            'msg' => match ($out['state']) {
                'queued', 'sent', 'delivered', 'read' => $out['message'] ?: __('وُضعت الرسالة في طابور الإرسال — تُحدَّث حالتُها حين يردّ واتساب.'),
                default => $out['message'] ?: __('تعذّر الإرسال.'),
            },
            'type' => in_array($out['state'], ['queued', 'sent', 'delivered', 'read'], true) ? 'success' : 'error',
        ])->with('manualShare', $out['manual_url']);
    }
}
