<?php

namespace App\Support\Platform;

use App\Http\Controllers\PdfController;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\PlatformAttachment;
use App\Models\PlatformDocument;
use App\Support\Activity;
use App\Support\Agreements\UnifiedAgreement;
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

    /** فاتورةُ الاشتراك الأولى للشركة — الافتراضُ حين لا يختار المديرُ فاتورة */
    public static function invoiceOf(Business $business): ?Invoice
    {
        return Invoice::where('business_id', $business->id)->whereNotNull('signup_document_id')->orderBy('id')->first()
            ?? Invoice::where('business_id', $business->id)->where('kind', Billing::KIND_SUBSCRIPTION)->orderBy('id')->first();
    }

    /** فاتورةٌ بعينها لهذه الشركة — أو الافتراضيّة. فاتورةُ شركةٍ أخرى لا تُعاد أبدًا */
    public static function pick(Business $business, ?int $invoiceId = null): ?Invoice
    {
        return $invoiceId
            ? Invoice::where('business_id', $business->id)->whereKey($invoiceId)->first()
            : self::invoiceOf($business);
    }

    /** @return list<Invoice> كلُّ فواتير الشركة غيرِ الملغاة — الأحدثُ أوّلًا */
    public static function invoicesOf(Business $business): array
    {
        return Invoice::where('business_id', $business->id)->where('status', '<>', Billing::CANCELLED)->orderByDesc('id')->limit(100)->get()->all();
    }

    /**
     * الاتفاقيةُ والملاحقُ المرتبطةُ **بهذه الفاتورة فعلًا** — لا «آخرُ اتفاقيةٍ للشركة».
     *
     * الرابطُ الصريح (`agreement_document_id`) أوّلًا؛ ثمّ ما يثبته السجلُّ نفسُه لما صدر قبل الرابط: اتفاقيةٌ
     * رُكّبت من وثيقة الفاتورة نفسِها (`signup_document_id`)، أو ملحقٌ كُتب لطلبات هذه الفاتورة بعينها. وما لا
     * يثبته شيءٌ لا يُخمَّن: فاتورةٌ قديمةٌ لا تُجمع مع اتفاقيةٍ جديدة.
     *
     * `own`: ما يحكم هذه الفاتورة (ملحقُها إن كانت فاتورةَ ملحق) — يدخل ملفَّها دائمًا.
     * `addenda`: ملاحقُ الاتفاقية الأخرى الموقّعة — تدخل الملفَّ إن اختيرت.
     *
     * @return array{agreement: ?PlatformDocument, own: list<PlatformDocument>, addenda: list<PlatformDocument>}
     */
    public static function linked(Invoice $invoice): array
    {
        $signed = fn (?PlatformDocument $d) => $d !== null && $d->status === PlatformDocument::SIGNED ? $d : null;

        $doc = $invoice->agreement_document_id ? PlatformDocument::find($invoice->agreement_document_id) : null;
        $doc ??= $invoice->signup_document_id
            ? PlatformDocument::where('signup_document_id', $invoice->signup_document_id)->where('kind', PlatformDocument::KIND_AGREEMENT)
                ->where('status', PlatformDocument::SIGNED)->latest('id')->first()
            : UnifiedAgreement::addendumOf($invoice);
        $doc = $signed($doc);

        if ($doc === null) {
            return ['agreement' => null, 'own' => [], 'addenda' => []];
        }
        if ($doc->kind === PlatformDocument::KIND_ADDENDUM) {
            return ['agreement' => $signed($doc->parent_document_id ? PlatformDocument::find($doc->parent_document_id) : null), 'own' => [$doc], 'addenda' => []];
        }

        return ['agreement' => $doc, 'own' => [], 'addenda' => PlatformDocument::where('parent_document_id', $doc->id)
            ->where('kind', PlatformDocument::KIND_ADDENDUM)->where('status', PlatformDocument::SIGNED)->orderBy('id')->get()->all()];
    }

    /** الاتفاقيةُ الموقّعة المرتبطة بفاتورة اشتراك الشركة الأولى — إن وُجدت */
    public static function agreementOf(Business $business): ?PlatformDocument
    {
        $invoice = self::invoiceOf($business);

        return $invoice ? self::linked($invoice)['agreement'] : null;
    }

    /**
     * بايتاتُ الفاتورة — الأصلُ المحفوظُ إن كانت مدفوعةً وطابقت بصمتُه، وإلّا مرسومةً الآن من لقطتها.
     *
     * والمدفوعةُ تُحفظ عند أوّل رسم. وأصلٌ ضاع من القرص أو تغيّرت بصمتُه **لا يُقدَّم على أنّه الأصل**: يُكتب في
     * السجلّ، وتُرسم نسخةٌ من اللقطة المجمَّدة وتُحفظ موسومةً «أُعيد توليدُها» — والصفُّ القديمُ يبقى شاهدًا.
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
            $lost = self::row($invoice->business_id, self::FINAL_INVOICE, $invoice->number) !== null;
            self::keep($invoice->business_id, self::FINAL_INVOICE, $invoice->number, 'invoice-'.$invoice->number.'.pdf', $bytes, $lost
                ? __('الفاتورة النهائيّة — أُعيد توليدُها من لقطتها المجمَّدة (الأصلُ المحفوظ ضاع أو تغيّرت بصمتُه)')
                : __('الفاتورة النهائيّة — حُفظت تلقائيًّا'));
            if ($lost) {
                Activity::log('updated', 'أصلُ الفاتورة '.$invoice->number.' المحفوظ ضاع أو تغيّرت بصمتُه — أُعيد توليدُ نسخةٍ من لقطتها المجمَّدة وحُفظت', [
                    'business_id' => null, 'subject_id' => $invoice->business_id, 'subject_type' => 'business',
                ]);
            }
        }

        return $bytes;
    }

    /** يحفظ الفاتورةَ المدفوعة في ملفّ الشركة — يُستدعى بعد سدادها؛ وفشلُه يُسجَّل ولا يُسقط السداد */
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

    /**
     * حالُ نسخة الفاتورة المحفوظة — تُعرض في ملفّ الشركة، ومنها «أعد المحاولة».
     *
     * `not_due` لم تُسدَّد بعد · `kept` الأصلُ محفوظٌ وبصمتُه سليمة · `regenerated` محفوظةٌ نسخةٌ أُعيد توليدُها بعد
     * ضياع الأصل · `lost` صفُّها قائمٌ وملفُّها ضاع أو تغيّر (لا يُقدَّم على أنّه الأصل) · `missing` مدفوعةٌ ولم تُحفظ.
     */
    public static function archiveState(Invoice $invoice): string
    {
        if ($invoice->status !== Billing::PAID) {
            return 'not_due';
        }
        $rows = PlatformAttachment::where('business_id', $invoice->business_id)->where('kind', self::FINAL_INVOICE)->where('ref', $invoice->number)->count();
        if ($rows === 0) {
            return 'missing';
        }
        if (self::kept($invoice->business_id, self::FINAL_INVOICE, $invoice->number) === null) {
            return 'lost';
        }

        return $rows > 1 ? 'regenerated' : 'kept';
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
     * ما يدخل الملفَّ الكامل للفاتورة المختارة — وما ينقصه.
     *
     * @return array{invoice: ?Invoice, agreement: ?PlatformDocument, own: list<PlatformDocument>, addenda: list<PlatformDocument>, missing: list<string>}
     */
    public static function parts(Business $business, ?Invoice $invoice = null): array
    {
        $invoice ??= self::invoiceOf($business);
        if ($invoice !== null && (int) $invoice->business_id !== (int) $business->id) {
            throw new \DomainException(__('فاتورةٌ لمتجرٍ آخر.'));
        }
        $linked = $invoice ? self::linked($invoice) : ['agreement' => null, 'own' => [], 'addenda' => []];
        $missing = [];
        if ($invoice === null) {
            $missing[] = __('لا فاتورةَ اشتراكٍ لهذه الشركة.');
        } elseif ($invoice->status !== Billing::PAID) {
            $missing[] = __('الفاتورة :n لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.', ['n' => $invoice->number]);
        }
        if ($linked['agreement'] === null && $linked['own'] === []) {
            $missing[] = __('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.');
        }

        return ['invoice' => $invoice] + $linked + ['missing' => $missing];
    }

    /**
     * الملفُّ الكامل للفاتورة المختارة — هي واتفاقيتُها المرتبطةُ بها وملاحقُها، ولا مستندَ سواها.
     *
     * يُبنى من الأصول (لا يُعاد رسمُ موقَّع) ويُحفظ نسخةً إضافيّةً في ملفّ الشركة؛ والأصولُ وبصماتُها تبقى.
     *
     * @return array{bytes: string, name: string, attachment: PlatformAttachment}
     */
    public static function full(Business $business, bool $withAddenda = false, ?Invoice $invoice = null): array
    {
        $parts = self::parts($business, $invoice);
        if ($parts['missing'] !== []) {
            throw new \DomainException(implode(' ', $parts['missing']));
        }

        $files = [self::invoicePdf($parts['invoice'])];
        foreach (array_filter([$parts['agreement'], ...$parts['own'], ...($withAddenda ? $parts['addenda'] : [])]) as $doc) {
            $files[] = self::agreementPdf($doc);
        }

        // بصمةُ الأجزاء تعرّف الملف: الأجزاءُ نفسُها ملفٌّ واحدٌ محفوظ، وجزءٌ جديدٌ (ملحق) ملفٌّ جديد — والقديمُ يبقى
        $ref = hash('sha256', implode('|', array_map(fn (string $b) => hash('sha256', $b), $files)));
        $name = 'subscription-'.$parts['invoice']->number.'.pdf';

        if (($kept = self::kept($business->id, self::FULL, $ref)) !== null) {
            return ['bytes' => $kept, 'name' => $name, 'attachment' => self::row($business->id, self::FULL, $ref)];
        }

        $bytes = self::merge($files);
        $row = self::keep($business->id, self::FULL, $ref, $name, $bytes, __('ملفّ الاشتراك الكامل — نسخةٌ للتسليم').' ('.$parts['invoice']->number.')');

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
     * الفاتورةُ المختارة (أو الافتراضيّة) وما يرتبط بها فعلًا، وقائمةُ كلّ الفواتير ليختار المديرُ منها.
     *
     * @return array<string, mixed>
     */
    public static function summary(?Business $business, ?Invoice $chosen = null): ?array
    {
        if ($business === null) {
            return null;
        }
        $parts = self::parts($business, $chosen);
        $invoice = $parts['invoice'];
        $agreement = $parts['agreement'];
        $with = fn (string $name, array $extra = []) => route($name, [$business->id] + ($invoice ? ['invoice' => $invoice->id] : []) + $extra);
        $doc = fn (PlatformDocument $d) => [
            'number' => $d->number, 'signer' => $d->signer_name, 'signer_role' => $d->signer_role,
            'signed_at' => $d->signed_at?->format('Y-m-d H:i'), 'url' => route('super-admin.documents.pdf', $d->id),
        ];

        return [
            'invoice' => $invoice ? self::describe($invoice) + ['url' => $with('super-admin.businesses.final-invoice')] : null,
            'invoices' => array_map(fn (Invoice $i) => self::describe($i), self::invoicesOf($business)),
            'agreement' => $agreement ? $doc($agreement) : null,
            'own' => array_map($doc, $parts['own']),
            'addenda' => array_map($doc, $parts['addenda']),
            'pending_addendum' => $invoice ? self::pendingAddendum($invoice) : null,
            'missing' => $parts['missing'],
            'full_url' => $with('super-admin.businesses.subscription-file'),
            'send_url' => route('super-admin.businesses.send-documents', $business->id),
            'archive_url' => $invoice ? route('super-admin.businesses.archive-invoice', [$business->id, $invoice->id]) : null,
            'addendum_url' => $invoice ? route('super-admin.businesses.invoice-addendum', [$business->id, $invoice->id]) : null,
            'link_revoke_url' => $invoice ? route('super-admin.businesses.invoice-link.revoke', [$business->id, $invoice->id]) : null,
            'link_reissue_url' => $invoice ? route('super-admin.businesses.invoice-link.reissue', [$business->id, $invoice->id]) : null,
        ];
    }

    /** @return array<string, mixed> */
    public static function describe(Invoice $invoice): array
    {
        $purpose = $invoice->paper['purpose'] ?? null;

        return [
            'id' => $invoice->id, 'number' => $invoice->number, 'amount' => (string) $invoice->amount,
            'issued_at' => $invoice->issued_at?->format('Y-m-d'), 'paid' => $invoice->status === Billing::PAID,
            'kind' => match (true) {
                $invoice->signup_document_id !== null => 'first',
                in_array($purpose, PlatformPaper::PURPOSES, true) => $purpose,
                $invoice->kind === Billing::KIND_ADDON => 'addon',
                $invoice->kind === Billing::KIND_MESSAGES => 'messages',
                default => 'subscription',
            },
            'note' => $invoice->note,
            'new_paper' => PlatformPaper::forInvoice($invoice) !== null,
            'archive' => self::archiveState($invoice),
        ];
    }

    /**
     * ملحقُ الفاتورة الذي لم يكتمل بعد — أو سببُ أنّه لم يُجهَّز. `null` إن لم تلزمها موافقة.
     *
     * @return array<string, mixed>|null
     */
    public static function pendingAddendum(Invoice $invoice): ?array
    {
        if (! UnifiedAgreement::consentNeeded($invoice)) {
            return null;
        }
        $doc = UnifiedAgreement::addendumOf($invoice);
        if ($doc !== null && UnifiedAgreement::cancelIfSuperseded($doc)) {
            $doc = null;
        }

        return [
            'required' => UnifiedAgreement::required(),
            'number' => $doc?->number, 'status' => $doc?->state() ?? 'none',
            'show_url' => $doc ? route('super-admin.documents.show', $doc->id) : null,
            'blockers' => $doc ? [] : UnifiedAgreement::invoiceAddendumBlockers($invoice),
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
