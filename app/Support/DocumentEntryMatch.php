<?php

namespace App\Support;

use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Order;
use Illuminate\Support\Facades\DB;

/**
 * حارسٌ دائم: كلُّ مستندٍ فعّالٍ يطابق قيدَه — لا يكفي أن يصحّ المجموع.
 *
 * - إشعارٌ دائنٌ يدويّ: قيدُه الحيّ بذمّةٍ دائنةٍ تساوي مبلغَه، وبمردوداتٍ مدينةٍ تساوي المبلغَ بلا الضريبة، وبضريبةٍ مدينةٍ تساوي ضريبتَه.
 *   وإشعارٌ قيدُه معكوسٌ بلا مستندٍ يقابله لا يُترك: مستندٌ فعّالٌ بلا قيد.
 * - إشعارُ إلغاء طلب (لا قيدَ مباشرًا له — قيدُه عكسُ بيعة طلبه): ذمّةُ العكس الحيّ للبيعة تساوي مبلغَه، وضريبتُه تساوي ضريبتَه.
 *
 * - صافي كلّ فاتورةٍ صادرة وُلدت من طلباتٍ ذمّتُها: الإجماليُّ الفعّال (الإجمالي − الإشعارات) = صافي الذمّة في الدفتر من قيود بيعات طلباتها وعكوسها وقيود إشعاراتها اليدويّة الحيّة
 *   (يلتقط مجموعًا صحيحًا على الورق وخطأً في الدفتر، كعكسٍ جزئيٍّ ثمّ إعادةِ ترحيلٍ كاملة). وتُستثنى ما فيها مراجعاتٌ أو إشعاراتٌ مدينة أو طلبٌ بلا ذمّة في قيد بيعته (بيعٌ مدفوع).
 *
 * **حارسُ اختبارٍ لا أداةُ إنتاج**: للقراءة وحدها، لا يكتب ولا يصلح — يُرجع أسبابَ الاختلاف ليسألها المحاسب. لا يُستدعى من مسارٍ حيّ،
 * ولا يُشغَّل على بيانات الإنتاج (لا أمرَ ولا مسار)؛ تُستعمل نتيجتُه في اختبارات الحالة ٣ وحدها.
 */
final class DocumentEntryMatch
{
    private const TOLERANCE = 0.0005;

    /** @return list<string> */
    public static function mismatches(int $businessId): array
    {
        $out = [];

        foreach (CustomerCreditNote::where('business_id', $businessId)->orderBy('id')->get() as $note) {
            $out = array_merge($out, match (true) {
                $note->source === CustomerInvoices::NOTE_MANUAL => self::manual($note),
                $note->source === CustomerInvoices::NOTE_ORDER_CANCELLED => self::cancellation($note),
                default => [],
            });
        }

        return array_merge($out, self::invoiceNets($businessId));
    }

    /** مجموعُ جانبٍ من سطور قيودٍ على حسابٍ بمفتاحه */
    private static function side(iterable $entries, string $key, string $column): float
    {
        $ids = collect($entries)->pluck('id')->all();
        if ($ids === []) {
            return 0.0;
        }

        return round((float) DB::table('journal_lines as l')->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->whereIn('l.journal_entry_id', $ids)->where('a.system_key', $key)->sum('l.'.$column), 3);
    }

    /** @return list<string> */
    private static function manual(CustomerCreditNote $note): array
    {
        $live = JournalEntry::where('sourceable_type', CustomerCreditNote::class)->where('sourceable_id', $note->id)
            ->whereNull('reversed_at')->whereNull('reverses_id')->get();
        $tax = round((float) $note->tax_amount, 3);
        $amount = round((float) $note->amount, 3);
        $why = [];
        $expect = ['receivable' => ['credit', $amount], 'sales_returns' => ['debit', round($amount - $tax, 3)], 'tax_payable' => ['debit', $tax]];
        foreach ($expect as $key => [$column, $want]) {
            $got = self::side($live, $key, $column);
            if (abs($got - $want) > self::TOLERANCE) {
                $why[] = sprintf('%s: مطبوعٌ %.3f وقيدُه الحيّ على %s %s %.3f', $note->number, $amount, $key, $column, $got);
            }
        }

        return $why;
    }

    /** @return list<string> */
    private static function cancellation(CustomerCreditNote $note): array
    {
        $invoice = CustomerInvoice::find($note->customer_invoice_id);
        $order = $note->order_id ? Order::find($note->order_id) : null;
        if (! $order) {
            return [];
        }
        // بيعةُ الطلب الأخيرة (ما رُحّل بعد تصحيحاتٍ سابقة يبقى أصلُه معكوسًا بعكسٍ كاملٍ لا يخصّ الإلغاء) وعكسُها بالربط لا بنصٍّ مترجَم
        $last = JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $order->id)
            ->where('source', Books::SALE)->whereNull('reverses_id')->orderByDesc('id')->first();
        $reversals = $last === null ? collect() : JournalEntry::where('reverses_id', $last->id)->get();
        $amount = round((float) $note->amount, 3);
        $tax = round((float) $note->tax_amount, 3);
        $why = [];
        foreach (['receivable' => ['credit', $amount], 'tax_payable' => ['debit', $tax]] as $key => [$column, $want]) {
            $got = self::side($reversals, $key, $column);
            if (abs($got - $want) > self::TOLERANCE) {
                $why[] = sprintf('%s (إلغاء %s): مطبوعٌ %.3f وعكسُ بيعته على %s %s %.3f', $note->number, $invoice?->number, $amount, $key, $column, $got);
            }
        }

        return $why;
    }

    /**
     * صافي ذمّة الفاتورة في الدفتر = إجماليُّها الفعّال.
     *
     * @return list<string>
     */
    private static function invoiceNets(int $businessId): array
    {
        $why = [];
        foreach (CustomerInvoice::where('business_id', $businessId)->where('status', CustomerInvoice::ISSUED)->orderBy('id')->get() as $invoice) {
            $orderIds = DB::table('customer_invoice_orders')->where('customer_invoice_id', $invoice->id)->pluck('order_id')->all();
            if ($orderIds === [] || DB::table('customer_invoice_revisions')->where('customer_invoice_id', $invoice->id)->exists()
                || DB::table('customer_debit_notes')->where('customer_invoice_id', $invoice->id)->exists()) {
                continue;
            }
            $net = 0.0;
            $comparable = true;
            foreach ($orderIds as $orderId) {
                $sales = JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $orderId)->where('source', Books::SALE)->whereNull('reverses_id')->pluck('id')->all();
                $hasClaim = $sales !== [] && DB::table('journal_lines as l')->join('accounts as a', 'a.id', '=', 'l.account_id')
                    ->whereIn('l.journal_entry_id', $sales)->where('a.system_key', 'receivable')->where('l.debit', '>', 0)->exists();
                if (! $hasClaim) {
                    $comparable = false;

                    break;
                }
                $ids = array_merge($sales, JournalEntry::whereIn('reverses_id', $sales)->pluck('id')->all());
                $net += self::side(array_map(fn ($id) => (object) ['id' => $id], $ids), 'receivable', 'debit') - self::side(array_map(fn ($id) => (object) ['id' => $id], $ids), 'receivable', 'credit');
            }
            if (! $comparable) {
                continue;
            }
            $notes = JournalEntry::where('sourceable_type', CustomerCreditNote::class)->whereIn('sourceable_id', CustomerCreditNote::where('customer_invoice_id', $invoice->id)->where('source', CustomerInvoices::NOTE_MANUAL)->pluck('id'))
                ->whereNull('reversed_at')->whereNull('reverses_id')->get();
            $net += self::side($notes, 'receivable', 'debit') - self::side($notes, 'receivable', 'credit');
            $want = round($invoice->effectiveTotal(), 3);
            if (abs(round($net, 3) - $want) > self::TOLERANCE) {
                $why[] = sprintf('%s: إجماليُّها الفعّال %.3f وذمّتُها في الدفتر %.3f', $invoice->number, $want, round($net, 3));
            }
        }

        return $why;
    }
}
