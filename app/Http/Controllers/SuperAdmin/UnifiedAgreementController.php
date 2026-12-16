<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\PlatformDocument;
use App\Models\SignupRequest;
use App\Support\Agreements\UnifiedAgreement;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * اتفاقيةُ الاشتراك والخدمات الموحّدة لطلب تسجيل، وملحقُ إضافات شركةٍ قائمة.
 *
 * طبقةٌ رقيقةٌ فوق `UnifiedAgreement`: لا تركّب ولا توقّع. والرابطُ الصريحُ يُعاد **مرّةً** عند الإصدار أو تجديد
 * الرابط (`sign_url`) — بعدها لا يُخزَّن (الرمزُ مبصوم)، ومن فقد رابطَه يجدّده فيموت القديم.
 */
class UnifiedAgreementController extends Controller
{
    /** حالةُ الاتفاقية وما يمنع إصدارَها ومعاينتُها مركَّبةً من الوثيقة الحاليّة */
    public function show(int $id): JsonResponse
    {
        $request = SignupRequest::findOrFail($id);
        $doc = $request->currentDocument();

        return response()->json([
            'agreement' => UnifiedAgreement::forRequest($request),
            'blockers' => $doc ? UnifiedAgreement::blockers($doc) : [__('لم تصدر وثيقةٌ مبدئيّةٌ لهذا الطلب بعد.')],
            'services' => $doc ? UnifiedAgreement::services((array) $doc->snapshot) : [],
            'preview_html' => $doc ? view('agreements.sections', ['sections' => UnifiedAgreement::compose($doc)])->render() : null,
        ]);
    }

    public function issue(Request $request, int $id): JsonResponse|RedirectResponse
    {
        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:190'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'string', 'max:190'],
        ]);
        $signup = SignupRequest::findOrFail($id);
        $doc = $signup->currentDocument();
        if (! $doc) {
            throw ValidationException::withMessages(['agreement' => __('لم تصدر وثيقةٌ مبدئيّةٌ لهذا الطلب بعد.')]);
        }

        try {
            $agreement = UnifiedAgreement::issue($doc, $request->user(), $data);
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['agreement' => $e->getMessage()]);
        }

        return $this->done($request, $agreement, __('أُصدرت الاتفاقية الموحّدة — انسخ رابط التوقيع وأرسله للعميل'));
    }

    /** رابطٌ جديدٌ لاتفاقيةٍ لم تُوقَّع — والقديمُ يموت */
    public function link(Request $request, int $id): JsonResponse|RedirectResponse
    {
        $agreement = PlatformDocument::where('signup_request_id', $id)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', PlatformDocument::SENT)->latest('id')->first();
        if (! $agreement || UnifiedAgreement::cancelIfSuperseded($agreement)) {
            throw ValidationException::withMessages(['agreement' => __('لا اتفاقيةَ قائمةً بانتظار التوقيع — أصدر اتفاقيةً جديدة.')]);
        }

        $url = UnifiedAgreement::reissueLink($agreement);

        return $request->expectsJson()
            ? response()->json(['sign_url' => $url, 'agreement' => UnifiedAgreement::forRequest(SignupRequest::findOrFail($id))])
            : back()->with('agreement_link', $url)->with('toast', ['msg' => __('جُدِّد الرابط — الرابط السابق لم يعد يعمل'), 'type' => 'success']);
    }

    /** رابطٌ جديدٌ لاتفاقيةٍ أو ملحقٍ بمعرّفه — من صفحة المستند، فرابطُها المبصومُ لا يُسترجع */
    public function relink(Request $request, int $id): RedirectResponse
    {
        $doc = PlatformDocument::whereNotNull('kind')->findOrFail($id);
        if ($doc->status !== PlatformDocument::SENT || UnifiedAgreement::cancelIfSuperseded($doc)) {
            throw ValidationException::withMessages(['agreement' => __('لا اتفاقيةَ قائمةً بانتظار التوقيع — أصدر اتفاقيةً جديدة.')]);
        }

        return back()->with('agreement_link', UnifiedAgreement::reissueLink($doc))
            ->with('toast', ['msg' => __('جُدِّد الرابط — الرابط السابق لم يعد يعمل'), 'type' => 'success']);
    }

    /** ملحقٌ واحدٌ بكلّ طلبات الإضافات المفتوحة (أو بما اختير منها) — لا يفعّل شيئًا */
    public function addendum(Request $request, int $business): JsonResponse|RedirectResponse
    {
        $data = $request->validate(['order_ids' => ['nullable', 'array', 'max:50'], 'order_ids.*' => ['integer']]);
        $shop = Business::findOrFail($business);
        $orders = AddonOrder::where('business_id', $shop->id)->whereIn('status', ['requested', 'invoiced'])
            ->when(! empty($data['order_ids']), fn ($q) => $q->whereIn('id', $data['order_ids']))->get();
        if ($orders->isEmpty()) {
            throw ValidationException::withMessages(['agreement' => __('لا طلبات إضافاتٍ للملحق.')]);
        }

        try {
            $doc = UnifiedAgreement::addendum($shop, $orders->all(), $request->user());
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['agreement' => $e->getMessage()]);
        }

        return $this->done($request, $doc, __('أُصدر الملحق — انسخ رابط التوقيع وأرسله للعميل'));
    }

    private function done(Request $request, PlatformDocument $doc, string $msg): JsonResponse|RedirectResponse
    {
        $url = $doc->plainToken ? route('documents.sign', $doc->plainToken) : null;

        return $request->expectsJson()
            ? response()->json(['id' => $doc->id, 'number' => $doc->number, 'kind' => $doc->kind, 'status' => $doc->state(), 'sign_url' => $url,
                'show_url' => route('super-admin.documents.show', $doc->id)], $url ? 201 : 200)
            : back()->with('agreement_link', $url)->with('toast', ['msg' => $msg, 'type' => 'success']);
    }
}
