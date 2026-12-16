<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\SignupRequest;
use App\Models\SignupRequestSend;
use App\Support\Activity;
use App\Support\CrmWhatsApp;
use App\Support\Platform\SubscriptionFile;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\WhatsAppPhone;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

/**
 * ملفُّ اشتراك الشركة: تحميلُ الفاتورة النهائيّة المحفوظة، والملفِّ الكامل، وإرسالُها للعميل باختيار المدير.
 *
 * طبقةٌ رقيقة: الحفظُ والضمُّ في `SubscriptionFile`، والإرسالُ في `SignupQuoteWhatsApp` (رقمُ أبعاد، داخل نافذة
 * المحادثة وحدَها، بلا قالب Meta). ولا شيءَ هنا يُرسَل آليًّا: كلُّ إرسالٍ ضغطةُ مدير.
 */
class SubscriptionFileController extends Controller
{
    public function invoice(int $business): Response
    {
        $shop = Business::findOrFail($business);
        $invoice = SubscriptionFile::invoiceOf($shop) ?? abort(404);

        return $this->pdf(fn () => [SubscriptionFile::invoicePdf($invoice), 'invoice-'.$invoice->number.'.pdf']);
    }

    /** الملفُّ الكامل — نسخةٌ إضافيّةٌ للتسليم؛ الأصولُ وبصماتُها كما هي */
    public function full(Request $request, int $business): Response
    {
        $shop = Business::findOrFail($business);

        return $this->pdf(function () use ($shop, $request) {
            $full = SubscriptionFile::full($shop, $request->boolean('addenda', true));
            Activity::log('viewed', 'حمّل ملفّ الاشتراك الكامل: '.$shop->name, ['business_id' => null, 'subject_id' => $shop->id, 'subject_type' => 'business']);

            return [$full['bytes'], $full['name']];
        });
    }

    /** ما يمكن إرسالُه الآن ولماذا لا — وسجلُّ ما أُرسل بحاله الحقيقيّة */
    public function sendState(int $business): JsonResponse
    {
        return response()->json($this->state(Business::findOrFail($business)));
    }

    public function send(Request $request, int $business): JsonResponse
    {
        $shop = Business::findOrFail($business);
        $data = $request->validate([
            'kinds' => ['required', 'array', 'min:1', 'max:3'],
            'kinds.*' => ['string', Rule::in([...SignupQuoteWhatsApp::AFTER_PAYMENT, SignupQuoteWhatsApp::LINK])],
            'language' => ['nullable', 'in:ar,en'],
        ]);
        $signup = SignupRequest::where('business_id', $shop->id)->first();
        $doc = $signup?->currentDocument();
        if (! $doc) {
            return response()->json(['message' => __('هذه الشركة لم تُنشأ من طلب تسجيل — حمّل الملفّ وشاركه يدويًّا.')], 422);
        }

        $made = [];
        foreach (array_values(array_unique($data['kinds'])) as $kind) {
            $out = SignupQuoteWhatsApp::send($doc, $request->user(), $data['language'] ?? SignupDocuments::languageOf($doc), $kind);
            $made[] = ['kind' => $out['send']->kind, 'state' => $out['state'], 'message' => $out['message'], 'manual_url' => $out['manual_url']];
        }

        return response()->json(['made' => $made] + $this->state($shop));
    }

    /** @return array<string, mixed> */
    private function state(Business $shop): array
    {
        $signup = SignupRequest::where('business_id', $shop->id)->first();
        $doc = $signup?->currentDocument();
        $kinds = [];
        foreach ([...SignupQuoteWhatsApp::AFTER_PAYMENT, SignupQuoteWhatsApp::LINK] as $kind) {
            $kinds[$kind] = $doc
                ? SignupQuoteWhatsApp::unavailable($doc, $signup->phone, SignupDocuments::url($doc), 'ar', $kind)
                : __('هذه الشركة لم تُنشأ من طلب تسجيل — حمّل الملفّ وشاركه يدويًّا.');
        }
        $phone = $doc ? WhatsAppPhone::normalize((string) ($doc->snapshot['customer']['phone'] ?? $signup->phone)) : null;

        return [
            'file' => SubscriptionFile::summary($shop),
            'line' => CrmWhatsApp::line() !== null,
            'window_open' => $doc ? SignupQuoteWhatsApp::windowOpen($doc) : false,
            'blocked' => $kinds,
            'chat_url' => $phone ? 'https://wa.me/'.$phone : null,
            'link_url' => $doc ? SignupDocuments::url($doc) : null,
            'sends' => $signup ? SignupRequestSend::where('signup_request_id', $signup->id)->latest('id')->limit(12)
                ->get(['id', 'kind', 'status', 'phone', 'error', 'created_at', 'sent_at', 'delivered_at', 'read_at', 'failed_at'])
                ->map(fn ($s) => [
                    'id' => $s->id, 'kind' => $s->kind, 'status' => $s->status, 'error' => $s->error,
                    'at' => $s->created_at?->format('Y-m-d H:i'),
                ])->all() : [],
        ];
    }

    /** ملفٌّ جاهزٌ للتحميل — أو سببُ تعذّره مقروءًا (لا 500 صامتة) */
    private function pdf(callable $make): Response
    {
        try {
            [$body, $name] = $make();
        } catch (DomainException $e) {
            return response($e->getMessage(), 422, ['Content-Type' => 'text/plain; charset=utf-8']);
        } catch (\Throwable $e) {
            Log::error('subscription file failed', ['error' => $e->getMessage()]);

            return response(__('تعذّر تجهيز الملفّ الآن — أعد المحاولة.'), 503, ['Content-Type' => 'text/plain; charset=utf-8']);
        }

        return response($body, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$name.'"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
