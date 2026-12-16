<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\SignupRequest;
use App\Support\Agreements\Agreement;
use App\Support\Platform\PlatformInvoiceDesign;
use App\Support\Platform\PlatformPaper;
use App\Support\PlatformBilling;
use App\Support\PlatformDocuments;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * ورقةُ أبعاد على الشاشة — معاينةٌ حيّةٌ قبل الإصدار، وتصميمُها، وفاتورتُها الرسميّة.
 *
 * كلُّها لمدير المنصّة (`role:super_admin`). ولا شيءَ منها يكتب وثيقةً ولا رقمًا ولا فاتورةَ عميل:
 * المعاينةُ تبني العرضَ في الذاكرة بالتصميم الحاليّ وتُعيد HTML الورقة التي ستُطبع (`PlatformPaper`).
 */
class PlatformPaperController extends Controller
{
    /** معاينةُ ما سيصدر لمسوّدةٍ لم تُحفظ — بحمولة المعالج نفسِها التي يقبلها `signup-requests.quote` */
    public function previewPaper(Request $request): JsonResponse
    {
        return $this->guard(function () use ($request) {
            $payload = SignupRequests::clean((array) $request->input('payload', []));
            if (($payload['agreement']['custom'] ?? false)) {
                Agreement::validate((array) ($payload['agreement']['features'] ?? []), (array) ($payload['agreement']['limits'] ?? []), 'agreement');
            }

            $request_id = (int) $request->input('request_id', 0);
            $out = SignupDocuments::preview($payload, null, $request_id ? SignupRequest::find($request_id) : null);
            $q = $out['quote'];

            return [
                'html' => $out['html'],
                'size' => 'A4',
                'totals' => [
                    'subtotal' => $q['subtotal'], 'discount' => $q['discount']['amount'], 'tax' => $q['tax']['amount'],
                    'total' => $q['total'], 'renewal' => $q['renewal'], 'currency' => $q['currency'],
                ],
            ];
        });
    }

    /** التصميمُ الحاليّ بالشكل الذي تقرؤه نافذةُ «تخصيص التصميم» */
    public function design(): JsonResponse
    {
        return response()->json($this->shape());
    }

    /** @return JsonResponse|RedirectResponse */
    public function saveDesign(Request $request)
    {
        PlatformInvoiceDesign::save($request->validate(PlatformInvoiceDesign::rules()));

        // نافذةُ Inertia تنتظر إعادةَ توجيه؛ والاستدعاءُ المباشرُ يأخذ JSON
        return $request->header('X-Inertia') ? back() : response()->json($this->shape());
    }

    /** ورقةُ عيّنةٍ بتصميمٍ لم يُحفظ — تعيد الرسمَ كلَّما غيّرت النافذةُ حقلًا */
    public function designPreview(Request $request): JsonResponse
    {
        $data = $request->validate(PlatformInvoiceDesign::rules());

        return response()->json(['html' => PlatformPaper::sample($data), 'size' => 'A4']);
    }

    /** الفاتورةُ الرسميّةُ ورقةً — لملفّ الشركة. فاتورةٌ بلا تصميمٍ مجمَّد (قديمة) لا ورقةَ لها هنا: يبقى PDFُها القديم */
    public function invoicePaper(string $number): JsonResponse
    {
        $invoice = Invoice::where('number', $number)->firstOrFail();
        $paper = PlatformPaper::forInvoice($invoice);
        abort_if($paper === null, 404);

        return response()->json(['html' => PlatformPaper::html($paper[0], $paper[1]), 'size' => 'A4']);
    }

    /** @return array<string, mixed> */
    private function shape(): array
    {
        $s = PlatformInvoiceDesign::settings();
        $legal = PlatformDocuments::provider();

        return ['design' => $s + [
            'font' => $s['font_scale'],
            'logo' => PlatformBilling::logoData(PlatformBilling::settings()[PlatformBilling::LOGO]),
            'legal_name' => $legal['legal_name'] ?: (string) (PlatformBilling::snapshot()['app_name']),
        ]];
    }

    private function guard(callable $do): JsonResponse
    {
        try {
            return response()->json($do());
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => $e->errors()], 422);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['_' => [$e->getMessage()]]], 422);
        }
    }
}
