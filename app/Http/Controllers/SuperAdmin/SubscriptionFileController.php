<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\PlatformDocument;
use App\Support\Activity;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Platform\InvoiceSends;
use App\Support\Platform\PlatformPaper;
use App\Support\Platform\SubscriptionFile;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

/**
 * ملفُّ اشتراك الشركة: تحميلُ الفاتورة النهائيّة المحفوظة، والملفِّ الكامل، وإرسالُها للعميل باختيار المدير.
 *
 * طبقةٌ رقيقة: الحفظُ والضمُّ في `SubscriptionFile`، والإرسالُ في `InvoiceSends` (رقمُ أبعاد، داخل نافذة
 * المحادثة وحدَها، بلا قالب Meta). ولا شيءَ هنا يُرسَل آليًّا: كلُّ إرسالٍ ضغطةُ مدير.
 */
class SubscriptionFileController extends Controller
{
    /** الفاتورةُ التي اختارها المدير (`?invoice=`) — أو فاتورةُ الاشتراك الأولى. فاتورةُ شركةٍ أخرى 404 */
    private function chosen(Request $request, Business $shop): ?Invoice
    {
        $id = $request->integer('invoice') ?: null;
        $invoice = SubscriptionFile::pick($shop, $id);
        abort_if($id !== null && $invoice === null, 404);

        return $invoice;
    }

    public function invoice(Request $request, int $business): Response
    {
        $shop = Business::findOrFail($business);
        $invoice = $this->chosen($request, $shop) ?? abort(404);

        return $this->pdf(fn () => [SubscriptionFile::invoicePdf($invoice), 'invoice-'.$invoice->number.'.pdf']);
    }

    /** الملفُّ الكامل للفاتورة المختارة — نسخةٌ إضافيّةٌ للتسليم؛ الأصولُ وبصماتُها كما هي */
    public function full(Request $request, int $business): Response
    {
        $shop = Business::findOrFail($business);
        $invoice = $this->chosen($request, $shop);

        return $this->pdf(function () use ($shop, $request, $invoice) {
            $full = SubscriptionFile::full($shop, $request->boolean('addenda', true), $invoice);
            Activity::log('viewed', 'حمّل ملفّ الاشتراك الكامل: '.$shop->name, ['business_id' => null, 'subject_id' => $shop->id, 'subject_type' => 'business']);

            return [$full['bytes'], $full['name']];
        });
    }

    /** ما يمكن إرسالُه الآن ولماذا لا — وسجلُّ ما أُرسل بحاله الحقيقيّة */
    public function sendState(Request $request, int $business): JsonResponse
    {
        $shop = Business::findOrFail($business);

        return response()->json($this->state($shop, $this->chosen($request, $shop)));
    }

    /** يرسل ما اختاره المديرُ من الفاتورة المختارة — داخل النافذة وحدَها، بلا قالب */
    public function send(Request $request, int $business): JsonResponse
    {
        $shop = Business::findOrFail($business);
        $data = $request->validate([
            'kinds' => ['required', 'array', 'min:1', 'max:3'],
            'kinds.*' => ['string', Rule::in(InvoiceSends::KINDS)],
            'language' => ['nullable', 'in:ar,en'],
            'invoice' => ['nullable', 'integer'],
        ]);
        $invoice = $this->chosen($request, $shop);
        if ($invoice === null) {
            return response()->json(['message' => __('لا فاتورةَ لهذه الشركة.')], 422);
        }

        $language = $data['language'] ?? (($invoice->paper['language'] ?? null) ?: 'ar');
        $made = [];
        foreach (array_values(array_unique($data['kinds'])) as $kind) {
            $out = InvoiceSends::send($shop, $invoice, $kind, $request->user(), $language);
            $made[] = ['kind' => $out['send']->kind, 'state' => $out['state'], 'message' => $out['message']];
        }

        return response()->json(['made' => $made] + $this->state($shop, $invoice));
    }

    /** إعادةُ حفظ نسخة الفاتورة المدفوعة في ملفّ الشركة — بعد فشلٍ أو ضياع */
    public function archive(int $business, int $invoice): JsonResponse
    {
        $shop = Business::findOrFail($business);
        $row = SubscriptionFile::pick($shop, $invoice) ?? abort(404);
        $ok = SubscriptionFile::archiveInvoice($row);

        return response()->json([
            'ok' => $ok, 'archive' => SubscriptionFile::archiveState($row),
            'message' => $ok ? __('حُفظت نسخةُ الفاتورة في ملفّ الشركة.') : __('تعذّر حفظُ نسخة الفاتورة — أعد المحاولة، والسببُ في سجلّ النظام.'),
        ] + $this->state($shop, $row), $ok ? 200 : 422);
    }

    /** يُلغي الرابطَ الآمن للفاتورة: لا يفتحها بعده، ولا تُمسّ الفاتورةُ ولا أصلُها المحفوظ */
    public function revokeLink(int $business, int $invoice): JsonResponse
    {
        $shop = Business::findOrFail($business);
        $row = SubscriptionFile::pick($shop, $invoice) ?? abort(404);
        $row = PlatformPaper::revokeShare($row);

        return response()->json(['message' => __('أُلغي رابطُ الفاتورة — لم يعد يفتحها.')] + $this->state($shop, $row));
    }

    /** رابطٌ جديدٌ للفاتورة المدفوعة يُبطل السابق — بعمرٍ من الإعداد أو ممّا كُتب */
    public function reissueLink(Request $request, int $business, int $invoice): JsonResponse
    {
        $shop = Business::findOrFail($business);
        $row = SubscriptionFile::pick($shop, $invoice) ?? abort(404);
        $days = $request->validate(['days' => ['nullable', 'integer', 'min:1', 'max:'.PlatformPaper::LINK_DAYS_MAX]])['days'] ?? null;
        try {
            PlatformPaper::reissueShare($row, $days !== null ? (int) $days : null);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()] + $this->state($shop, $row->fresh()), 422);
        }

        return response()->json(['message' => __('صدر رابطٌ جديد — الرابط السابق لم يعد يعمل.')] + $this->state($shop, $row->fresh()));
    }

    /** ملحقُ الفاتورة المختارة — يُجهَّز (أو يُعاد القائمُ) ويُعاد رابطُ توقيعه مرّةً */
    public function addendum(Request $request, int $business, int $invoice): JsonResponse
    {
        $shop = Business::findOrFail($business);
        $row = SubscriptionFile::pick($shop, $invoice) ?? abort(404);
        try {
            $doc = UnifiedAgreement::invoiceAddendum($row, $request->user());
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'number' => $doc->number, 'status' => $doc->state(),
            // الرمزُ مبصومٌ لا يُعاد عرضُه: الملحقُ القائمُ غيرُ الموقَّع يُجدَّد رابطُه (والسابقُ يموت)
            'sign_url' => $doc->plainToken ? route('documents.sign', $doc->plainToken)
                : ($doc->status === PlatformDocument::SENT ? UnifiedAgreement::reissueLink($doc) : null),
            'show_url' => route('super-admin.documents.show', $doc->id),
        ] + $this->state($shop, $row->fresh()));
    }

    /** @return array<string, mixed> */
    private function state(Business $shop, ?Invoice $invoice): array
    {
        return ['file' => SubscriptionFile::summary($shop, $invoice)] + InvoiceSends::state($shop, $invoice);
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
