<?php

namespace Tests\Support;

use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\User;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use ReflectionMethod;

/**
 * إشعارُ إرجاعٍ يدويّ — كما يكتبه التاجر من شاشة الفاتورة.
 *
 * طلبُ #202 يجعل سببَ الإشعار اليدويّ إلزاميًّا (`basis`)، وما قبله لا يعرفه.
 * فيُسأل هنا إن كانت `creditNote` تأخذه، فتجري اختباراتُ النقاط نفسُها قبل
 * دمجه وبعده بلا تعديل. والسببُ «إرجاع» لأنّه ما تختبره: بضاعةٌ رُدّت فتعود
 * نقاطُها بنسبة ما رُدّ.
 *
 * ورفضُ الإشعار يأتي `RuntimeException` قبل #202 و`ValidationException`
 * بعده — فمن يلتقط الرفضَ يلتقطهما معًا (`REFUSED`).
 *
 * ═══ وبعد قرار المالك (2026-11-28) ═══
 *
 * إرجاعٌ بمبلغٍ بلا بنود على ورقةٍ لها نقاط يُردّ: النقاطُ لا تُخمَّن من مبلغ. فالنقاطُ
 * تعود بتصحيحٍ يسمّي بنودَه (`byLines`)، والإشعارُ بمبلغٍ وحده خصمٌ لا يحرّك نقطة
 * (`discount`). و`issue` باقٍ لورقةٍ بلا نقاط، ولإثبات الرفض على ورقةٍ لها نقاط.
 */
final class ReturnNote
{
    /** ما يُلتقط به رفضُ الإشعار في النصوص التي تجري في عمليّةٍ أخرى */
    public const REFUSED = 'RuntimeException|Illuminate\Validation\ValidationException';

    public static function issue(CustomerInvoice $invoice, float $amount, ?int $userId = null): CustomerCreditNote
    {
        return CustomerInvoices::creditNote($invoice, $amount, self::taxOf($invoice, $amount), 'إرجاع', $userId, ...self::basis());
    }

    /**
     * ضريبةُ إشعارٍ بمبلغ — إشعارٌ بضريبةٍ صفرٍ على فاتورةٍ ضريبيةٍ ممنوع (م155)، فيحمل الإشعارُ ما يحمله مبلغُه بنسبة الفاتورة.
     * وفاتورةٌ بلا ضريبةٍ ولا بنودٍ بنسبة صفر: صفر.
     */
    public static function taxOf(CustomerInvoice $invoice, float $amount): float
    {
        $rate = (float) $invoice->items()->max('tax_rate');

        return $rate > 0 && (float) $invoice->items()->min('tax_rate') > 0 ? round($amount * $rate / (100 + $rate), 3) : 0.0;
    }

    /**
     * إرجاعٌ يسمّي بنودَه وكميّاتِها (#292) — كما ترسله شاشةُ الفاتورة: مبلغُه وضريبتُه من قيم
     * البنود المحفوظة، والنقاطُ بحصّتها. `$quantities`: [موضعُ البند => الكمّيّة المُرجَعة].
     *
     * @param  array<int, float|int>  $quantities
     */
    public static function lines(CustomerInvoice $invoice, array $quantities, ?int $userId = null): CustomerCreditNote
    {
        $state = CustomerInvoiceEdits::state(CustomerInvoice::findOrFail($invoice->id))['lines'];

        return CustomerInvoices::creditNote($invoice, 0.0, 0.0, 'إرجاع', $userId, basis: CustomerCreditNote::RETURN,
            returnLines: collect($quantities)->map(fn ($q, $i) => ['key' => $state[$i]['key'], 'quantity' => $q])->values()->all());
    }

    /** إشعارٌ يدويٌّ بخصمٍ متّفقٍ عليه — مبلغٌ بلا بنود */
    public static function discount(CustomerInvoice $invoice, float $amount, ?int $userId = null): CustomerCreditNote
    {
        return CustomerInvoices::creditNote($invoice, $amount, self::taxOf($invoice, $amount), 'خصم متفق عليه', $userId, basis: CustomerCreditNote::DISCOUNT);
    }

    /**
     * تصحيحٌ يسمّي بنودَه: البندُ الأوّل بكمّيّةٍ أخرى — فيصدر إشعارُه ببنوده،
     * وتتبعه النقاطُ بحصّة ما نقص منه. كما ترسله شاشةُ التصحيح.
     */
    public static function byLines(CustomerInvoice $invoice, int $userId, float $quantity, ?string $token = null): CustomerInvoiceRevision
    {
        $invoice = CustomerInvoice::findOrFail($invoice->id);
        $lines = array_map(fn ($l) => [
            'key' => $l['key'], 'description' => $l['description'], 'quantity' => (float) $l['quantity'],
            'unit_price' => (float) $l['unit_price'],
            // الشاشةُ ترسل الخصمَ اليدويّ وحده — وحصّةُ النقاط تتبع البند
            'discount' => round((float) $l['discount'] - (float) ($l['loyalty_discount'] ?? 0), 3),
            'tax_rate' => (float) $l['tax_rate'],
        ], CustomerInvoiceEdits::state($invoice)['lines']);
        $lines[0]['quantity'] = $quantity;

        return CustomerInvoiceEdits::apply($invoice, [
            'expected_revision' => (int) $invoice->revision, 'edit_token' => $token ?? 'lines-'.bin2hex(random_bytes(6)),
            'customer_id' => $invoice->customer_id, 'issued_at' => $invoice->issued_at->toDateString(),
            'due_at' => optional($invoice->due_at)->toDateString(), 'payment_terms_days' => $invoice->payment_terms_days,
            'branch_id' => $invoice->branch_id, 'reason' => 'رُدّ بعض البند', 'basis' => CustomerInvoiceRevision::ERROR,
            'items' => $lines,
        ], User::findOrFail($userId));
    }

    /** @return array<string, string> */
    private static function basis(): array
    {
        foreach ((new ReflectionMethod(CustomerInvoices::class, 'creditNote'))->getParameters() as $parameter) {
            if ($parameter->getName() === 'basis') {
                return ['basis' => 'return'];
            }
        }

        return [];
    }
}
