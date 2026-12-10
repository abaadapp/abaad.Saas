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
 * للقراءة وحدها: لا يكتب ولا يصلح — يُرجع أسبابَ الاختلاف ليسألها المحاسب.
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

        return $out;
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
        $reversals = JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $order->id)
            ->where('source', 'like', mb_substr(__('عكس ').Books::SALE, 0, 30))->whereNotNull('reverses_id')->get();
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
}
