<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\PointTransaction;
use Illuminate\Support\Facades\DB;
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

    /** مفتاحُ حركة عكسٍ لإشعارٍ وطلب — والعجزُ بلاحقة `:short` */
    private static function key(CustomerInvoice $invoice, CustomerCreditNote $note, int $orderId): string
    {
        return self::fit('cinv:'.$invoice->id.':earned:cn:'.$note->id.':o'.$orderId, 6);
    }

    /**
     * `point_transactions.source_key` عمودٌ بطول ٦٤ (PostgreSQL تُنفّذه، وSQLite لا): ما طال يُختصر بتجزئةٍ حتميّة فيبقى فريدًا
     * وتبقى إعادتُه هي نفسُها. `$room` ما تضيفه اللاحقةُ بعده (`:short`). والمعتادُ أقصرُ بكثير فلا يُمسّ.
     */
    public static function fit(string $key, int $room = 0): string
    {
        return strlen($key) + $room <= 64 ? $key : 'ep:'.sha1($key);
    }

    /** ما يبقى من مكتسَبٍ بعد ما رُدّ (بالبيسة): ⌊المكتسَب × (الإجماليّ − المرتجَع) ÷ الإجماليّ⌋ */
    private static function kept(int $earned, int $totalB, int $returnedB): int
    {
        return intdiv($earned * max(0, min($totalB, $totalB - $returnedB)), $totalB);
    }

    /**
     * يعكس من المكتسَب بنسبة ما رُدّ بهذا الإشعار — مرّةً واحدةً له، في معاملته، لكلّ طلبٍ في الفاتورة بحصّته.
     */
    public static function reverse(CustomerInvoice $invoice, CustomerCreditNote $note, ?int $userId = null): void
    {
        $totalB = (int) round((float) $invoice->total * 1000);
        $orders = $invoice->orders()->where('orders.points_earned', '>', 0)->orderBy('orders.id')->get(['orders.id', 'orders.points_earned']);
        if ($orders->isEmpty() || $totalB <= 0 || ! $invoice->customer_id) {
            return;
        }

        $prefix = 'cinv:'.$invoice->id.':earned:cn:'.$note->id.':';
        if (PointTransaction::where('source_key', 'like', $prefix.'%')->exists()) {
            return;
        }

        // ما رُدّ بإشعاراتٍ سبقت هذا — يدويةٌ بسبب الإرجاع، ومنه هذا الإشعار
        $beforeB = (int) round((float) CustomerCreditNote::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)->where('source', CustomerInvoices::NOTE_MANUAL)
            ->where('basis', CustomerCreditNote::RETURN)->whereNull('revision_id')->where('id', '<', $note->id)->sum('amount') * 1000);
        $afterB = $beforeB + (int) round((float) $note->amount * 1000);

        $customer = Customer::withTrashed()->where('business_id', $invoice->business_id)->whereKey($invoice->customer_id)->lockForUpdate()->first();
        if (! $customer) {
            return;
        }

        foreach ($orders as $order) {
            $earned = (int) $order->points_earned;
            // كلُّ طلبٍ بحصّته: ما كان يبقى منه قبل هذا الإشعار ناقصًا ما يبقى بعده
            $due = self::kept($earned, $totalB, $beforeB) - self::kept($earned, $totalB, $afterB);
            if ($due <= 0) {
                continue;
            }

            $key = self::key($invoice, $note, (int) $order->id);
            $take = min($due, max(0, (int) $customer->points));
            if ($take > 0) {
                $customer->decrement('points', $take);
                PointTransaction::create([
                    'business_id' => $invoice->business_id, 'customer_id' => $customer->id, 'customer_invoice_id' => $invoice->id,
                    'order_id' => (int) $order->id,
                    'type' => 'redeem', 'points' => -$take, 'balance_after' => (int) $customer->points,
                    // «عكس نقاط» صدرُها: تقرؤها البوابةُ عكسًا لا استعمالًا (`RibbonPortal\Account::move`)
                    'note' => Str::limit('عكس نقاط مكتسبة عند البيع بقدر ما رُدّ من الفاتورة '.$invoice->number.' بإشعار الدائن '.$note->number, 250, ''),
                    'source_key' => $key,
                ]);
            }

            if ($due > $take) {
                self::onShortfall($customer, (int) $invoice->business_id, (int) $invoice->id, (int) $order->id, $due - $take, $key.':short', 'الفاتورة '.$invoice->number.' بإشعار الدائن '.$note->number);
            }
        }
    }

    /**
     * ما يُعرف عن نقاط البيع في طلبٍ بعد الإرجاعات: الأصلُ، والمكتسَبُ الحاليّ، والمعكوسُ فعلًا، والعجزُ، والباقي.
     *
     * - `original`: ما كُتب لحظةَ البيع (أوّلُ حركة كسبٍ للطلب) — لا يتغيّر بتصحيحٍ ولا إرجاع.
     * - `earned`: `orders.points_earned` — المكتسَبُ الذي يتتبّعه تصحيحُ الطلب.
     * - `reversed`: مجموعُ ما سُحب بالإرجاعات (حركاتُها الفريدةُ لكلّ إشعارٍ وطلب).
     * - `shortfall`: ما عُجز عن عكسه لأنّ العميل أنفقه (من حركات العجز).
     * - `remaining`: ما يُمسَك الآن بحقّ = المكتسَب − المعكوس − العجز.
     *
     * @return array{original: int, earned: int, reversed: int, shortfall: int, remaining: int}
     */
    public static function ledger(Order $order): array
    {
        $rows = PointTransaction::where('order_id', $order->id)->where('source_key', 'like', 'cinv:%:earned:cn:%');
        $reversed = -(int) (clone $rows)->where('source_key', 'not like', '%:short')->sum('points');
        $shortfall = (int) (clone $rows)->where('source_key', 'like', '%:short')->sum('shortfall');
        $first = PointTransaction::where('order_id', $order->id)->where('type', 'earn')->whereNull('source_key')->orderBy('id')->value('points');
        $earned = (int) $order->points_earned;

        return [
            'original' => (int) ($first ?? $earned), 'earned' => $earned,
            'reversed' => $reversed, 'shortfall' => $shortfall,
            'remaining' => max(0, $earned - $reversed - $shortfall),
        ];
    }

    /** ما عُكس أو عُجز عن عكسه من نقاط هذا الطلب — يُنقَص من مكتسَبه عند تصحيحه أو إلغائه */
    public static function dueOf(Order $order): int
    {
        $l = self::ledger($order);

        return $l['reversed'] + $l['shortfall'];
    }

    /**
     * ما يجب أن يُمسَكَ الآن من نقاط طلبٍ بعد تصحيحه إلى `$should`: بنسبة ما لم يُرَدّ من قيمته — أو `null`
     * حين لا إرجاعَ مكتوبًا أو قواعدُ نقاط الإرجاع مطفأة (فيبقى الحسابُ كما كان).
     */
    public static function heldAfterReturns(Order $order, int $should): ?int
    {
        if (! InvoiceLoyalty::returnRulesOn((int) $order->business_id) || self::dueOf($order) <= 0) {
            return null;
        }

        $totalB = (int) round((float) $order->total * 1000);
        if ($totalB <= 0) {
            return 0;
        }

        // ما رُدّ من قيمة هذا الطلب: إشعاراتُ الإرجاع على فواتيره بنسبة حصّته من كلّ فاتورة
        $returnedB = 0;
        foreach ($order->customerInvoices()->get(['customer_invoices.id', 'customer_invoices.total']) as $invoice) {
            // حصّةُ هذا الطلب من الفاتورة: بين طلباتها لا بإجماليّها — فالفاتورة لا تتبع تصحيحَ الطلب
            $invB = (int) round((float) DB::table('customer_invoice_orders as cio')->join('orders as o', 'o.id', '=', 'cio.order_id')
                ->where('cio.customer_invoice_id', $invoice->id)->where('o.id', '!=', $order->id)->sum('o.total') * 1000) + $totalB;
            if ($invB <= 0) {
                continue;
            }
            $notesB = (int) round((float) CustomerCreditNote::where('business_id', $order->business_id)->where('customer_invoice_id', $invoice->id)
                ->where('source', CustomerInvoices::NOTE_MANUAL)->where('basis', CustomerCreditNote::RETURN)->whereNull('revision_id')->sum('amount') * 1000);
            $returnedB += intdiv($notesB * min($totalB, $invB), $invB);
        }

        return self::kept($should, $totalB, $returnedB);
    }

    /**
     * رصيدٌ لا يكفي لعكس ما اكتُسب — موضعُ قرار المالك الوحيد.
     *
     * المطبَّقُ الآن الحياديّ: لا يُمنع الردّ، ولا رصيدَ سالب، ولا خصمَ مال، ويُكتب العجزُ بعدده حركةً بصفر نقطةٍ
     * (فمجموعُ الأرصدة = مجموعُ الحركات) وسطرًا في سجلّ النشاط بانتظار قراره. والبدائلُ في تقرير التسليم:
     * رصيدٌ سالبٌ يُستوفى من الاكتساب القادم، أو دَينُ نقاطٍ موثَّقٌ، أو ردُّ المال بقدر ما لا يُعكس.
     */
    public static function onShortfall(Customer $customer, int $businessId, ?int $invoiceId, int $orderId, int $shortfall, string $key, string $what): void
    {
        PointTransaction::create([
            'business_id' => $businessId, 'customer_id' => $customer->id, 'customer_invoice_id' => $invoiceId, 'order_id' => $orderId,
            'shortfall' => $shortfall,
            'type' => 'redeem', 'points' => 0, 'balance_after' => (int) $customer->points,
            'note' => Str::limit('لم يُسحب '.$shortfall.' نقطة مكتسبة بسبب '.$what.' لأن الرصيد لا يكفي — بانتظار قرار صاحب النشاط', 250, ''),
            'source_key' => $key,
        ]);

        Activity::log('updated', Str::limit('لم يُسحب '.$shortfall.' نقطة مكتسبة بسبب '.$what
            .': رصيد العميل لا يكفي. تمّ الإجراء كاملًا، والعجز بانتظار قرار صاحب النشاط.', 250, ''), [
                'subject_id' => $invoiceId ?? $orderId, 'subject_type' => $invoiceId ? 'customer_invoice' : 'order', 'business_id' => $businessId,
            ]);
    }

    /**
     * تصحيحُ طلبٍ يحتاج سحبَ ما لم يعد في رصيد العميل: يُسجَّل العجزُ كما في الإرجاع (`onShortfall`)، ولا يُمنع التصحيح.
     * مفتاحُه يحمل المكتسَبَ والمطلوب فلا يُكتب العجزُ نفسُه مرّتين ولو أُعيد الحساب. ولا شيءَ والقواعدُ مطفأة.
     */
    public static function recordCorrectionShortfall(Customer $customer, Order $order, int $shortfall, int $should): void
    {
        if ($shortfall <= 0 || ! InvoiceLoyalty::returnRulesOn((int) $order->business_id)) {
            return;
        }

        // العجزُ يبقى قائمًا في المكتسَب بعد التصحيح (لم يُسحب منه إلّا المتاح) فيُرى ثانيةً عند كلّ حساب: يُكتب ما زاد على المسجَّل وحده
        $new = $shortfall - self::correctionShortfallOf($order);
        if ($new <= 0) {
            return;
        }

        self::onShortfall($customer, (int) $order->business_id, null, (int) $order->id, $new, self::fit('order:'.$order->id.':cs:'.(PointTransaction::where('order_id', $order->id)->where('source_key', 'like', 'order:%:cs:%')->count() + 1)), 'تصحيح الطلب '.$order->number);
    }

    /** ما عُجز عن سحبه بتصحيحات الطلب — منفصلٌ عن عجز الإرجاع في `ledger` */
    public static function correctionShortfallOf(Order $order): int
    {
        return (int) PointTransaction::where('order_id', $order->id)->where('source_key', 'like', 'order:%:cs:%')->sum('shortfall');
    }
}
