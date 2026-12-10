<?php

namespace App\Support;

use App\Models\Business;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * إلغاءُ طلبٍ تحمله فاتورةُ عميل — لا يُنقص البيعَ مرّةً ثانية.
 *
 * ═══ ما كان يقع ═══
 *
 * إلغاءُ الطلب يعكس قيدَه كلَّه (`Books::unpostSale`): المبيعاتِ والضريبةَ
 * والذمّة. والإشعارُ الدائنُ اليدويّ على فاتورته قيّد مثلَها
 * (`CustomerInvoices::creditNote`): مردوداتٍ وضريبةً وذمّة. فإن كان الإشعارُ
 * عن هذا الطلب نقص البيعُ مرّتين — إيرادُه وضريبتُه:
 *
 *   - غيرُ مدفوعة: إشعارُ الإلغاء الآليّ يُقصّ عند ما بقي، فتقول الفاتورةُ
 *     «لا شيء عليه» ويقول الدفترُ «له مئةٌ وعشرون» — وتفترق المطابقة.
 *   - مدفوعة: لا يُقصّ، فيصير للعميل ثلاثُمئةٍ وعشرون وقد دفع مئتين —
 *     والمطابقةُ «متوازنة»، فالخطأُ لا يُرى.
 *
 * ═══ والإشعارُ اليدويّ لا يقول أيَّ طلبٍ يخصّ ═══
 *
 * فلا يُفترض أنّه عن طلبٍ آخر: فاتورةٌ عليها إشعارٌ لا يُعرف طلبُه لا يُلغى
 * منها طلبٌ تلقائيًّا — تُراجَع التسويةُ أوّلًا. وإشعاراتُ إلغاء الطلبات تقول
 * طلبَها (`order_id`) فتُعدّ فيما رُدّ ولا تمنع. ولا يتجاوز الإلغاءُ ما بقي من
 * الفاتورة مبلغًا وضريبة.
 *
 * والإشعارُ اليدويّ يسمّي طلبَه عند إصداره أو بعده (`CreditNoteOrders`): فلا
 * يمنع إلغاءَ غيره، ويمنع إلغاءَ طلبه هو — ما رُدّ منه رُدّ بالإشعار.
 *
 * وما عاد من البضاعة بعد الرفض لا يعود إلى الرفّ تلقائيًّا: بابُه تعديلُ
 * المخزون — بسببٍ وصلاحيةٍ وسجلّ، وقيدُه مخزونٌ لا إيرادٌ ولا ضريبة.
 *
 * ═══ ومتى يُسأل ═══
 *
 * قبل المعاملة — فلا يتحرّك شيء — ثمّ تحت قفل المتجر قبل أوّل قيد، والورقةُ
 * تُقرأ من جديد: إشعارٌ صدر بين السؤالين يُرى، والرفضُ يُرجع المعاملةَ كلَّها.
 * والقفلُ في موضعه الذي يأخذه الدفتر — بعد أقفال الرفّ — فلا ترتيبَ أقفالٍ
 * جديد (انظر `WebCheckout`). والإشعارُ اليدويّ يأخذ القفلَ نفسَه قبل أن يقرأ.
 */
final class BilledOrderCancel
{
    /** فرقُ التقريب المقبول في مبلغٍ بثلاث خانات */
    private const ROUNDING = 0.0005;

    /** ما يمنع إلغاءَ الطلب لأجل فاتورته — أو لا شيء */
    public static function refusal(Order $order): ?string
    {
        /*
         * وطلبٌ رُدّت منه قطعةُ بوتيكٍ بإشعارٍ قبل ورقتها لا يُلغى — ولو أُلغيت فاتورتُه بعد الإشعار:
         * خُصم ما رُدّ من مستحقّ صاحبها وعاد السليمُ إلى الرفّ، فإلغاؤه يعكسهما ثانيةً (`BoutiquePartialReturns`).
         */
        if ($why = BoutiquePartialReturns::nettedRefusal($order)) {
            return $why;
        }

        $invoice = CustomerInvoice::where('business_id', $order->business_id)
            ->where('status', CustomerInvoice::ISSUED)
            ->whereHas('orders', fn ($q) => $q->whereKey($order->id))
            ->first();

        if (! $invoice) {
            return null;
        }

        // ما لا يقول طلبَه — يدويٌّ لم يُسمَّ، أو قديمٌ بلا مصدر — لا يُنسب إلى طلبٍ آخر
        $notes = $invoice->creditNotes()->with('orderLink')->orderBy('id')->get();
        $unknown = $notes
            ->filter(fn ($n) => ! ($n->source === CustomerInvoices::NOTE_ORDER_CANCELLED && $n->order_id !== null) && ! $n->orderLink)
            ->pluck('number');

        if ($unknown->isNotEmpty()) {
            return __('الطلب :order في الفاتورة :invoice، وعليها إشعار دائن (:notes) لا يُعرف أي طلب يخص — وإلغاء الطلب يعكس إيراده وضريبته مرة أخرى. راجع التسوية مع المحاسب قبل الإلغاء، وإن عادت البضاعة فسجّلها بتعديل مخزون.', [
                'order' => $order->number,
                'invoice' => $invoice->number,
                'notes' => $unknown->implode('، '),
            ]);
        }

        /*
         * وإشعارٌ سُمّي عن هذا الطلب (`CreditNoteOrders`): ما رُدّ منه رُدّ به،
         * وإلغاؤه يعكس إيرادَه وضريبتَه كاملين فوق ما ردّه الإشعار. وما بقي منه
         * يُرَدّ بإشعار إرجاعٍ آخرَ يسمّيه — جزءًا بعد جزءٍ حتى كلِّه.
         */
        // إلّا خصمًا أو تصحيحًا سُمّي عن بنوده العاديّة وحدها (`scopedTotals`): لم يردّ بضاعةً، فيُحسب في الإلغاء ولا يمنعه
        $mine = $notes->filter(fn ($n) => (int) $n->orderLink?->order_id === (int) $order->id && ! self::isScoped($n))->pluck('number');
        $scoped = self::scopedTotals($order);

        if ($mine->isNotEmpty()) {
            return __('الطلب :order في الفاتورة :invoice رُدّ منه بإشعار دائن سُمّي عنه (:notes) — إلغاؤه يعكس إيراده وضريبته مرة أخرى. ما بقي منه يُرَدّ بإشعار إرجاع آخر يسمّيه، وإن عادت البضاعة فسجّلها بتعديل مخزون.', [
                'order' => $order->number,
                'invoice' => $invoice->number,
                'notes' => $mine->implode('، '),
            ]);
        }

        if (! self::cutsFit($order)) {
            return __('الطلب :order في الفاتورة :invoice سُمّي عنه خصمٌ أو تصحيح، وقيدُ بيعته لا يتّسع لعكسه جزئيًّا — لا يُلغى تلقائيًّا. راجع التسوية مع المحاسب قبل الإلغاء.', ['order' => $order->number, 'invoice' => $invoice->number]);
        }

        if ((float) $order->total - $scoped['amount'] > $invoice->amountLeft() + self::ROUNDING
            || (float) $order->tax - $scoped['tax'] > $invoice->taxLeft() + self::ROUNDING) {
            return __('الطلب :order في الفاتورة :invoice، ولم يبقَ منها ما يغطي مبلغه وضريبته — إلغاؤه ينقص أكثر مما بقي عليها. راجع التسوية مع المحاسب قبل الإلغاء.', [
                'order' => $order->number,
                'invoice' => $invoice->number,
            ]);
        }

        return null;
    }

    /** خصمٌ أو تصحيحٌ (لا إرجاع) سُمّي عن بنود طلبه العاديّة — صدر بسقف `BoutiqueAmountCap` فلا يمسّ قطعةً */
    private static function isScoped(CustomerCreditNote $note): bool
    {
        return $note->source === CustomerInvoices::NOTE_MANUAL && $note->basis !== CustomerCreditNote::RETURN && $note->orderLink !== null;
    }

    /** إشعاراتُ الخصم والتصحيح المسمّاةُ عن هذا الطلب — بالأقدم */
    public static function scopedNotes(Order $order)
    {
        return CustomerCreditNote::where('business_id', $order->business_id)
            ->where('source', CustomerInvoices::NOTE_MANUAL)
            ->where(fn ($q) => $q->whereNull('basis')->orWhere('basis', '<>', CustomerCreditNote::RETURN))
            ->whereIn('id', DB::table('customer_credit_note_orders')->where('order_id', $order->id)->select('customer_credit_note_id'))
            ->orderBy('id')->get();
    }

    /**
     * ما رُدّ من هذا الطلب بإشعارات الخصم والتصحيح المسمّاة عنه.
     *
     * @return array{amount: float, tax: float}
     */
    public static function scopedTotals(Order $order): array
    {
        $notes = self::scopedNotes($order);

        return ['amount' => round((float) $notes->sum('amount'), 3), 'tax' => round((float) $notes->sum('tax_amount'), 3)];
    }

    /**
     * ما يُنقص من عكس قيد البيعة عند إلغاء طلبٍ سُمّي عنه خصمٌ أو تصحيح — أو `null` بلا إشعارٍ مسمّى.
     *
     * قيدُ كلّ إشعارٍ يبقى حيًّا (مستندٌ بقيده)، فيُنقص من العكس ما نقصه الإشعار: الذمّةُ بمبلغه، والإيرادُ بمبلغه بلا ضريبته، والضريبةُ بضريبته.
     * فمجموعُ الأصل والإشعارات والعكس صفرٌ في كلّ حساب، وعكسُ الذمّة يساوي إشعارَ الإلغاء (قيمة الطلب − المسمّى).
     * وحسابُ الإيراد هو حسابُ قيد البيعة الفعليّ (مبيعات المحلّ أو الموقع أو غيرُهما) لا اسمًا ثابتًا.
     *
     * @return array<string, float>|null
     */
    public static function cuts(Order $order): ?array
    {
        $t = self::scopedTotals($order);
        if ($t['amount'] <= 0) {
            return null;
        }

        return ['receivable' => $t['amount'], (self::revenueKey($order) ?? 'sales') => round($t['amount'] - $t['tax'], 3)] + ($t['tax'] > 0 ? ['tax_payable' => $t['tax']] : []);
    }

    /** قيدُ بيعة الطلب الحيّ الوحيد — أو `null` إن لم يكن واحدًا */
    private static function saleEntry(Order $order): ?JournalEntry
    {
        $entries = Books::liveEntriesFor($order)->filter(fn ($e) => $e->source === Books::SALE);

        return $entries->count() === 1 ? $entries->first() : null;
    }

    /** مفتاحُ حساب الإيراد الذي دائنُه أكبرُ في قيد البيعة */
    private static function revenueKey(Order $order): ?string
    {
        $entry = self::saleEntry($order);
        if ($entry === null) {
            return null;
        }

        return $entry->lines()->with('account')->get()
            ->filter(fn ($l) => (float) $l->credit > 0 && $l->account?->type === Ledger::REVENUE_TYPE && $l->account->system_key !== 'tax_payable')
            ->sortByDesc(fn ($l) => (float) $l->credit)->first()?->account->system_key;
    }

    /**
     * أيعكس قيدُ البيعة الحيُّ بهذه الحصص؟ — وإلّا يُسأل المحاسب قبل أن يتحرّك شيء.
     *
     * شرطُه ذمّةٌ مدينةٌ تتّسع للإشعارات (قيدُ الإشعار يُدين الذمّة): بيعةٌ مدينُها صندوقٌ أو بنكٌ لا تُعكس جزئيًّا بذمّة،
     * فتُرفض بسبب صريح لا بعكسٍ ناقص.
     */
    private static function cutsFit(Order $order): bool
    {
        $cuts = self::cuts($order);
        if ($cuts === null) {
            return true;
        }
        $entry = self::saleEntry($order);
        if ($entry === null) {
            return false;
        }
        $lines = $entry->lines()->with('account')->get();
        foreach ($cuts as $key => $amount) {
            $line = $lines->first(fn ($l) => $l->account?->system_key === $key);
            $own = $line === null ? 0.0 : (float) ($key === 'receivable' ? $line->debit : $line->credit);
            if ($own + 0.0005 < $amount) {
                return false;
            }
        }

        return true;
    }

    /**
     * يُسأل ثانيةً تحت قفل المتجر — داخل معاملة الإلغاء، قبل أوّل قيد.
     *
     * @throws RuntimeException
     */
    public static function assertUnderLock(Order $order): void
    {
        Business::whereKey($order->business_id)->lockForUpdate()->first();

        if ($why = self::refusal($order)) {
            throw new RuntimeException($why);
        }
    }
}
