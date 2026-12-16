<?php

namespace App\Support\Platform;

use App\Http\Controllers\PdfController;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\PlatformAttachment;
use App\Models\PlatformDocument;
use App\Support\Billing;
use App\Support\Pdf;
use App\Support\PlatformDocuments;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * مستنداتُ اشتراك الشركة محفوظةً في ملفّها — والملفُّ الكامل نسخةً للتسليم.
 *
 * ═══ ما يُحفظ تلقائيًّا ═══
 *
 * الفاتورةُ النهائيّة **المدفوعة** تُحفظ نسخةً أصليّةً ببصمتها (`platform_attachments.kind = final_invoice`) أوّلَ ما
 * تُطلب بعد السداد أو عند إنشاء الشركة: فما سُلّم للعميل لا يُعاد رسمُه بعد تغيير تصميمٍ أو إعداد. وغيرُ المدفوعة
 * لا تُحفظ — حالُها يتغيّر بالسداد، فتُرسم من لقطتها المجمَّدة حتى تُدفع.
 *
 * والاتفاقيةُ الموقّعة يحفظها نظامُ التوقيع نفسُه (`PlatformDocuments::archive`) — لا نسخةَ ثانيةً لها هنا.
 *
 * ═══ الملفُّ الكامل ═══
 *
 * الفاتورةُ أوّلًا ثمّ الاتفاقيةُ الموقّعة ثمّ الملحقاتُ إن اختيرت — صفحاتُ الأصول تُستورد كما هي (FPDI) في ملفٍّ
 * واحد. هو **نسخةٌ إضافيّة** للتسليم: لا يستبدل أصلًا ولا يغيّر بصمتَه، ولا توقيعَ جديدًا يُطلب له. ويُحفظ ببصمة
 * أجزائه (`ref`) فطلبُه مرّتين بالأجزاء نفسِها ملفٌّ واحد.
 *
 * ═══ والفشل ═══
 *
 * حفظٌ لم يتمّ لا يُقال عنه «محفوظ»: يُسجَّل ويُرمى للمستدعي، والطلبُ التالي يعيد المحاولة.
 */
final class SubscriptionFile
{
    public const FINAL_INVOICE = 'final_invoice';

    public const FULL = 'subscription_file';

    /** فاتورةُ الاشتراك الأولى للشركة — التي صدرت من طلب تسجيلها */
    public static function invoiceOf(Business $business): ?Invoice
    {
        return Invoice::where('business_id', $business->id)->whereNotNull('signup_document_id')->orderBy('id')->first()
            ?? Invoice::where('business_id', $business->id)->where('kind', Billing::KIND_SUBSCRIPTION)->orderBy('id')->first();
    }

    /** الاتفاقيةُ الموقّعة للشركة — إن وُجدت */
    public static function agreementOf(Business $business): ?PlatformDocument
    {
        return PlatformDocument::where('client_business_id', $business->id)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', PlatformDocument::SIGNED)->latest('id')->first();
    }

    /** @return list<PlatformDocument> الملحقاتُ الموقّعة — الأقدمُ أوّلًا */
    public static function addendaOf(Business $business): array
    {
        return PlatformDocument::where('client_business_id', $business->id)->where('kind', PlatformDocument::KIND_ADDENDUM)
            ->where('status', PlatformDocument::SIGNED)->orderBy('id')->get()->all();
    }

    /**
     * بايتاتُ الفاتورة — المحفوظةُ إن كانت مدفوعةً وطابقت بصمتُها، وإلّا مرسومةً الآن (وتُحفظ إن كانت مدفوعة).
     */
    public static function invoicePdf(Invoice $invoice): string
    {
        $paid = $invoice->status === Billing::PAID;

        if ($paid && ($kept = self::kept($invoice->business_id, self::FINAL_INVOICE, $invoice->number)) !== null) {
            return $kept;
        }

        $bytes = (string) app(PdfController::class)->platformInvoice($invoice->number)->getContent();
        if (strncmp($bytes, '%PDF', 4) !== 0) {
            throw new RuntimeException('المحرّك لم يُخرج ملفّ PDF للفاتورة '.$invoice->number);
        }

        if ($paid) {
            self::keep($invoice->business_id, self::FINAL_INVOICE, $invoice->number, 'invoice-'.$invoice->number.'.pdf', $bytes, __('الفاتورة النهائيّة — حُفظت تلقائيًّا'));
        }

        return $bytes;
    }

    /** يحفظ الفاتورةَ المدفوعة في ملفّ الشركة — يُستدعى بعد إنشائها؛ وفشلُه يُسجَّل ولا يُسقط الإنشاء */
    public static function archiveInvoice(?Invoice $invoice): bool
    {
        if ($invoice === null || $invoice->status !== Billing::PAID) {
            return false;
        }

        try {
            self::invoicePdf($invoice);

            return true;
        } catch (\Throwable $e) {
            Log::error('final invoice archive failed', ['invoice' => $invoice->number, 'error' => $e->getMessage()]);

            return false;
        }
    }

    public static function agreementPdf(PlatformDocument $doc): string
    {
        $bytes = (string) PlatformDocuments::paper($doc)->getContent();
        if (strncmp($bytes, '%PDF', 4) !== 0) {
            throw new RuntimeException('تعذّر قراءة ملفّ الاتفاقية '.$doc->number);
        }

        return $bytes;
    }

    /**
     * ما يدخل الملفَّ الكامل لهذه الشركة — وما ينقصه.
     *
     * @return array{invoice: ?Invoice, agreement: ?PlatformDocument, addenda: list<PlatformDocument>, missing: list<string>}
     */
    public static function parts(Business $business): array
    {
        $invoice = self::invoiceOf($business);
        $agreement = self::agreementOf($business);
        $missing = [];
        if ($invoice === null) {
            $missing[] = __('لا فاتورةَ اشتراكٍ لهذه الشركة.');
        } elseif ($invoice->status !== Billing::PAID) {
            $missing[] = __('فاتورةُ الاشتراك لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.');
        }
        if ($agreement === null) {
            $missing[] = __('لا اتفاقيةَ موقّعةً لهذه الشركة.');
        }

        return ['invoice' => $invoice, 'agreement' => $agreement, 'addenda' => self::addendaOf($business), 'missing' => $missing];
    }

    /**
     * الملفُّ الكامل — يُبنى من الأصول ويُحفظ نسخةً إضافيّة.
     *
     * @return array{bytes: string, name: string, attachment: PlatformAttachment}
     */
    public static function full(Business $business, bool $withAddenda = false): array
    {
        $parts = self::parts($business);
        if ($parts['missing'] !== []) {
            throw new \DomainException(implode(' ', $parts['missing']));
        }

        $files = [self::invoicePdf($parts['invoice']), self::agreementPdf($parts['agreement'])];
        foreach ($withAddenda ? $parts['addenda'] : [] as $addendum) {
            $files[] = self::agreementPdf($addendum);
        }

        // بصمةُ الأجزاء تعرّف الملف: الأجزاءُ نفسُها ملفٌّ واحدٌ محفوظ، وجزءٌ جديدٌ (ملحق) ملفٌّ جديد — والقديمُ يبقى
        $ref = hash('sha256', implode('|', array_map(fn (string $b) => hash('sha256', $b), $files)));
        $name = 'subscription-'.$parts['invoice']->number.'.pdf';

        if (($kept = self::kept($business->id, self::FULL, $ref)) !== null) {
            return ['bytes' => $kept, 'name' => $name, 'attachment' => self::row($business->id, self::FULL, $ref)];
        }

        $bytes = self::merge($files);
        $row = self::keep($business->id, self::FULL, $ref, $name, $bytes, __('ملفّ الاشتراك الكامل — نسخةٌ للتسليم'));

        return ['bytes' => $bytes, 'name' => $name, 'attachment' => $row];
    }

    /**
     * يضمّ الأصولَ صفحةً صفحة كما هي — بالمطبعة الواحدة (`Pdf::merge`).
     *
     * @param  list<string>  $files
     */
    public static function merge(array $files): string
    {
        $bytes = Pdf::merge($files);
        if (strncmp($bytes, '%PDF', 4) !== 0) {
            throw new RuntimeException('تعذّر ضمّ ملفّات الاشتراك');
        }

        return $bytes;
    }

    /**
     * ما تعرضه بطاقةُ «ملفّ الاشتراك» في ملفّ الشركة — بلا رسمِ شيء.
     *
     * @return array<string, mixed>
     */
    public static function summary(?Business $business): ?array
    {
        if ($business === null) {
            return null;
        }
        $parts = self::parts($business);
        $invoice = $parts['invoice'];
        $agreement = $parts['agreement'];
        $paid = $invoice !== null && $invoice->status === Billing::PAID;
        $archived = $paid && self::kept($business->id, self::FINAL_INVOICE, $invoice->number) !== null;

        return [
            'invoice' => $invoice ? [
                'number' => $invoice->number, 'paid' => $paid, 'archived' => $archived,
                'url' => route('super-admin.businesses.final-invoice', $business->id),
            ] : null,
            'agreement' => $agreement ? [
                'number' => $agreement->number, 'signer' => $agreement->signer_name, 'signer_role' => $agreement->signer_role,
                'signed_at' => $agreement->signed_at?->format('Y-m-d H:i'),
                'url' => route('super-admin.documents.pdf', $agreement->id),
            ] : null,
            'addenda' => array_map(fn (PlatformDocument $d) => [
                'number' => $d->number, 'signed_at' => $d->signed_at?->format('Y-m-d H:i'), 'url' => route('super-admin.documents.pdf', $d->id),
            ], $parts['addenda']),
            'missing' => $parts['missing'],
            'full_url' => route('super-admin.businesses.subscription-file', $business->id),
            'send_url' => route('super-admin.businesses.send-documents', $business->id),
        ];
    }

    private static function row(int $businessId, string $kind, string $ref): ?PlatformAttachment
    {
        return PlatformAttachment::where('business_id', $businessId)->where('kind', $kind)->where('ref', $ref)->latest('id')->first();
    }

    /** بايتاتُ المحفوظ — أو null إن لم يُحفظ أو تغيّر على القرص (فلا يُقدَّم على أنّه الأصل) */
    private static function kept(int $businessId, string $kind, string $ref): ?string
    {
        $row = self::row($businessId, $kind, $ref);
        if ($row === null || ! Storage::disk('local')->exists($row->path)) {
            return null;
        }
        $bytes = (string) Storage::disk('local')->get($row->path);

        return $row->sha256 !== null && hash_equals($row->sha256, hash('sha256', $bytes)) ? $bytes : null;
    }

    private static function keep(int $businessId, string $kind, string $ref, string $name, string $bytes, string $note): PlatformAttachment
    {
        $path = 'platform-files/'.$businessId.'/'.$kind.'-'.substr(hash('sha256', $ref), 0, 16).'-'.bin2hex(random_bytes(4)).'.pdf';
        if (! Storage::disk('local')->put($path, $bytes) || Storage::disk('local')->size($path) !== strlen($bytes)) {
            throw new RuntimeException('لم يُكتب الملفُّ على القرص كاملًا');
        }

        // صفٌّ قديمٌ تغيّر ملفُّه أو ضاع يبقى سجلًّا — والجديدُ هو ما يُقرأ (الأحدثُ أوّلًا)
        return PlatformAttachment::create([
            'business_id' => $businessId, 'kind' => $kind, 'ref' => $ref,
            'name' => $name, 'path' => $path, 'mime' => 'application/pdf', 'size' => strlen($bytes),
            'sha256' => hash('sha256', $bytes), 'note' => $note,
            'uploaded_by' => auth()->id(), 'uploaded_by_name' => auth()->user()?->name ?? __('النظام'),
        ]);
    }
}
