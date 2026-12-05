<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\PointTransaction;
use Illuminate\Support\Str;

/**
 * نقاطُ الولاء المكتسَبةُ عند البيع تعود بنسبة ما رُدّ (مبدأُ المالك).
 *
 * فاتورةٌ من طلب اكتُسبت نقاطُها عند بيع الطلب (`orders.points_earned`). فإشعارُ إرجاعٍ عليها يعكس منها بنسبة
 * ما رُدّ من قيمتها — لا بالبنود وحدها ولا بمبلغٍ مخمَّن: مرتجعُ بند، أو قطعة بوتيك، أو مبلغٌ، كلُّه قيمةٌ تُنسب
 * إلى إجماليّ الفاتورة.
 *
 * ═══ الحساب ═══
 *
 * يبقى للعميل من المكتسَب بعد ما رُدّ حتى الآن: ⌊المكتسَب × (الإجماليّ − المرتجَع) ÷ الإجماليّ⌋ بالبيسة، وما يُعكس
 * بهذا الإشعار هو الفرقُ بين ما كان يبقى قبله وما يبقى بعده. فالأجزاءُ تتجمّع تراكميًّا: الإرجاعُ الأخيرُ يعكس الباقيَ
 * بالضبط، والإرجاعُ الكاملُ يعكس كلَّ المكتسَب، ولا تُعكس نقطةٌ مرّتين — ولا يُحفظ شيءٌ غيرُ حركةٍ بمفتاحٍ فريدٍ لكلّ إشعار.
 *
 * ═══ ما لا يدخل هنا ═══
 *
 * - المصروفةُ (المستبدَلة) في الفاتورة: قاعدتُها في `CustomerInvoices::returnPointsForReturn` — لا تختلط بالمكتسَبة.
 * - فاتورةٌ بلا طلب: نقاطُها المكتسبةُ برابطٍ تتبع الصافي (`InvoiceLoyalty::followNet`) — فلا عكسَ ثانيًا.
 * - غيرُ الإرجاع (خصمٌ، تصحيحُ خطأ، تصحيحُ فاتورة): لا يُعكس بها شيء — قرارُ المالك: «على الإرجاع».
 *
 * ═══ الرصيدُ لا يكفي ═══
 *
 * العميلُ قد يكون أنفق ما اكتسب. السلوكُ الآمنُ الحياديّ: يُعكس المتاحُ، ولا يُمنع الردّ، ولا يصير الرصيدُ سالبًا، ويُسجَّل
 * العجزُ ظاهرًا (حركةٌ بصفر + سجلُّ نشاط) ولا يُطلب لاحقًا. وخيارُ المالك النهائيُّ موضعُه `onShortfall` وحدَه.
 */
final class EarnedPointsOnReturn
{
    /** أللإشعار عكسٌ هنا؟ — إرجاعٌ يدويٌّ على فاتورةٍ من طلب، وقواعدُ نقاط الإرجاع مشغّلة */
    public static function applies(CustomerInvoice $invoice, ?string $basis, string $source, ?int $revisionId): bool
    {
        return $basis === CustomerCreditNote::RETURN
            && $source === CustomerInvoices::NOTE_MANUAL
            && $revisionId === null
            && (int) $invoice->customer_id > 0
            && InvoiceLoyalty::returnRulesOn((int) $invoice->business_id)
            && self::earned($invoice) > 0;
    }

    /** ما اكتُسب عند بيع طلباتها */
    public static function earned(CustomerInvoice $invoice): int
    {
        return (int) $invoice->orders()->sum('orders.points_earned');
    }

    /**
     * يعكس من المكتسَب بنسبة ما رُدّ بهذا الإشعار — مرّةً واحدةً له، في معاملته.
     */
    public static function reverse(CustomerInvoice $invoice, CustomerCreditNote $note, ?int $userId = null): void
    {
        $earned = self::earned($invoice);
        $totalB = (int) round((float) $invoice->total * 1000);
        if ($earned <= 0 || $totalB <= 0 || ! $invoice->customer_id) {
            return;
        }

        $key = 'cinv:'.$invoice->id.':earned:cn:'.$note->id;
        if (PointTransaction::where('source_key', $key)->orWhere('source_key', $key.':short')->exists()) {
            return;
        }

        // ما رُدّ بإشعاراتٍ سبقت هذا — يدويةٌ بسبب الإرجاع، ومنه هذا الإشعار
        $beforeB = (int) round((float) CustomerCreditNote::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)->where('source', CustomerInvoices::NOTE_MANUAL)
            ->where('basis', CustomerCreditNote::RETURN)->whereNull('revision_id')->where('id', '<', $note->id)->sum('amount') * 1000);
        $afterB = $beforeB + (int) round((float) $note->amount * 1000);

        $keep = fn (int $returnedB): int => intdiv($earned * max(0, min($totalB, $totalB - $returnedB)), $totalB);
        $due = $keep($beforeB) - $keep($afterB);
        if ($due <= 0) {
            return;
        }

        $customer = Customer::withTrashed()->where('business_id', $invoice->business_id)->whereKey($invoice->customer_id)->lockForUpdate()->first();
        if (! $customer) {
            return;
        }

        $take = min($due, max(0, (int) $customer->points));
        if ($take > 0) {
            $customer->decrement('points', $take);
            PointTransaction::create([
                'business_id' => $invoice->business_id, 'customer_id' => $customer->id, 'customer_invoice_id' => $invoice->id,
                'order_id' => $invoice->orders()->count() === 1 ? (int) $invoice->orders()->value('orders.id') : null,
                'type' => 'redeem', 'points' => -$take, 'balance_after' => (int) $customer->points,
                // «عكس نقاط» صدرُها: تقرؤها البوابةُ عكسًا لا استعمالًا (`RibbonPortal\Account::move`)
                'note' => Str::limit('عكس نقاط مكتسبة عند البيع بقدر ما رُدّ من الفاتورة '.$invoice->number.' بإشعار الدائن '.$note->number, 250, ''),
                'source_key' => $key,
            ]);
        }

        if ($due > $take) {
            self::onShortfall($customer, $invoice, $note, $due - $take, $key.':short', $userId);
        }
    }

    /**
     * رصيدٌ لا يكفي لعكس ما اكتُسب — موضعُ قرار المالك الوحيد.
     *
     * المطبَّقُ الآن الحياديّ: لا يُمنع الردّ، ولا رصيدَ سالب، ولا خصمَ مال، ويُكتب العجزُ بعدده حركةً بصفر نقطةٍ
     * (فمجموعُ الأرصدة = مجموعُ الحركات) وسطرًا في سجلّ النشاط بانتظار قراره. والبدائلُ في تقرير التسليم:
     * رصيدٌ سالبٌ يُستوفى من الاكتساب القادم، أو دَينُ نقاطٍ موثَّقٌ، أو ردُّ المال بقدر ما لا يُعكس.
     */
    private static function onShortfall(Customer $customer, CustomerInvoice $invoice, CustomerCreditNote $note, int $shortfall, string $key, ?int $userId): void
    {
        PointTransaction::create([
            'business_id' => $invoice->business_id, 'customer_id' => $customer->id, 'customer_invoice_id' => $invoice->id,
            'type' => 'redeem', 'points' => 0, 'balance_after' => (int) $customer->points,
            'note' => Str::limit('لم يُعكس '.$shortfall.' نقطة مكتسبة من الفاتورة '.$invoice->number.' بإشعار الدائن '.$note->number.' لأن الرصيد لا يكفي — بانتظار قرار صاحب النشاط', 250, ''),
            'source_key' => $key,
        ]);

        Activity::log('updated', 'لم يُعكس '.$shortfall.' نقطة مكتسبة من الفاتورة '.$invoice->number.' بإشعار الدائن '.$note->number
            .': رصيد العميل لا يكفي. أُصدر الإشعار كاملًا، والعجز بانتظار قرار صاحب النشاط.', [
                'subject_id' => $invoice->id, 'subject_type' => 'customer_invoice', 'business_id' => (int) $invoice->business_id,
            ]);
    }
}
