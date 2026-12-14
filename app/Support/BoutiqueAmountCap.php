<?php

namespace App\Support;

use App\Models\BoutiqueInvoiceLine;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * إشعارٌ دائنٌ يدويٌّ بمبلغٍ وحده — أيًّا كان سببُه («إرجاع» أو «خصم» أو «تصحيح خطأ») — على فاتورةٍ عليها قطعةُ بوتيكٍ حيّة.
 *
 * ═══ القاعدة (قرار المالك 2026-12-09) ═══
 *
 * إشعارُ المبلغ لا يمسّ مستحقَّ البوتيك ولا ورقتَه ولا الرفّ. فلا يتجاوز ما بقي للبنود العاديّة:
 *
 *     السقف = الباقي من الفاتورة (`amountLeft`: إجماليُّها + المدين − كلُّ دائنٍ سبق)
 *            − الباقي من قيمة كلّ بندٍ يحمل قطعةَ بوتيكٍ حيّة لم يُرجعها هذا الإشعار.
 *
 * ولماذا يُطرح الدائنُ السابقُ كلُّه من البنود العاديّة: إرجاعُ القطع بالبنود يُنقص الباقيَ ويُنقص المحجوزَ معًا،
 * وإشعارُ المبلغ محدودٌ بهذا السقف نفسِه فهو من نصيب البنود العاديّة، والمدينُ لا يضيف قطعةَ بوتيك
 * (`CustomerInvoiceEdits::boutiquePieceRefusal`)، وإشعارُ إلغاء الطلب يُخرج طلبَه كلَّه. فما بقي بعد طرح المحجوز هو العاديّ.
 *
 * والقطعةُ الحيّة ما يُستحقّ لصاحبها عنه شيءٌ بأيّ مسارٍ كان (مطفأةً المفاتيحُ أو مشغّلة):
 *   - **طلبٌ تغطّيه الفاتورة** (غيرُ ملغى): بندٌ منفردٌ للبوتيك بقي منه شيء، أو بندٌ فيه مستحقُّ مكوّنٍ قائم (`liveDues`).
 *   - **فاتورةٌ بلا طلب**: بندُ بوتيكٍ (`boutique_invoice_lines`) لم يُرَدّ كلُّه — منفردًا أو قطعةً في باقة.
 * ويُحجز البندُ الحاملُ كلُّه (الباقةُ بكاملها) بقيمته على الفاتورة: «البنود العاديّة» ما لا قطعةَ فيه.
 *
 * ═══ والطريقُ الأخير لا يُغلق ═══
 *
 * طلبٌ قطعُه لا تُرجَع بالبنود الآن (`BoutiquePartialReturns::returnableByLines`): طريقُها الوحيد إلغاؤه
 * (`BilledOrderCancel`)، وكلُّ إشعارٍ لا يسمّي طلبًا آخر يغلقه. فلا يُكتب حينها إشعارُ مبلغٍ إلّا يسمّي طلبًا لا قطعةَ فيه.
 *
 * يُسأل في كلّ باب: الإصدارُ (`CustomerInvoices::creditNote`، تحت قفل المتجر والفاتورة)، وطلبُ الاعتماد الثنائيّ
 * وتنفيذُه (`FinancialCorrections`). لا مفتاحَ له ولا سياسة.
 */
final class BoutiqueAmountCap
{
    /** مفتاحُ المعالجة (ب) للحالة ٣ — مطفأٌ وغيرُ متاحٍ حتى يعتمده المحاسب (`AccountingPolicies`) */
    public const POLICY = 'boutique_order_scoped_notes';

    private const ROUNDING = 0.0005;

    /**
     * سببُ ردّ إشعار المبلغ — أو `null`.
     *
     * @param  list<array<string, mixed>>|null  $items  ما سمّاه الإشعارُ من قطع فاتورةٍ بلا طلب (`BoutiqueInvoiceDues::noteItems`)
     */
    public static function refusal(CustomerInvoice $invoice, ?array $items, float $amount, ?int $forOrderId, ?string $basis = null, float $tax = 0.0): ?string
    {
        [$held, $orders, $byOrder] = self::heldParts($invoice, $items);

        if ($held <= 0) {
            return null;
        }

        // خصمٌ أو تصحيحٌ سُمّي عن بنود طلبٍ فيه قطعةٌ العاديّة: لا يغلق طريقَ القطعة (الإلغاءُ يحسبه، `BilledOrderCancel`)، ويُحدّ بسقف الطلب
        $scoped = self::scopesToNormalLines($invoice, $basis, $forOrderId, $orders);

        $byLines = $orders !== [] && BoutiquePartialReturns::returnableByLines($invoice);

        // ٢: الطريقُ الأخير — طلبٌ قطعُه لا تُرجَع بالبنود، فإلغاؤه وحده يردّها
        // والطريقُ الأخير يُسأل والمعالجةُ (ب) مشغّلة وحدها: مطفأةً يصدر الخصمُ غيرُ المسمّى داخل السقف ويُردّ إلغاءُ الطلب بعده كما في main (يُحال إلى المحاسب)
        if (AccountingPolicies::on((int) $invoice->business_id, self::POLICY) && ! $scoped && $orders !== [] && ! $byLines && ($forOrderId === null || in_array($forOrderId, $orders, true))) {
            return __('على هذه الفاتورة قطعة بوتيك من طلب لا تُرجَع بالبنود الآن، وإلغاء طلبها طريقُها الوحيد — وإشعارٌ بمبلغٍ وحده يغلقه. ألغِ الطلب أوّلًا فيُسأل عن كل قطعة، ثم بِع من جديد ما يبقى مع العميل؛ أو سمِّ في الإشعار طلبًا ليست فيه قطعة بوتيك.');
        }

        // ١: السقف
        $room = round(max(0.0, $invoice->amountLeft() - $held), 3);

        // ١-ب: وللمسمّى سقفُ طلبه نفسِه: قيمةُ طلبه ناقصةً قطعَه الحيّة وما سُمّي عنه قبلُ — والضريبةُ بنسبته
        if ($scoped) {
            $order = Order::where('business_id', $invoice->business_id)->whereKey($forOrderId)->first();
            if ($order !== null) {
                $named = DB::table('customer_credit_note_orders')->where('order_id', $order->id)->sum('amount');
                $orderRoom = round(max(0.0, (float) $order->total - ($byOrder[(int) $order->id] ?? 0.0) - (float) $named), 3);
                $taxRoom = (float) $order->total > 0 ? round((float) $order->tax * $orderRoom / (float) $order->total, 3) : 0.0;
                if (round($amount, 3) > $orderRoom + self::ROUNDING || round($tax, 3) > $taxRoom + self::ROUNDING) {
                    return __('بقي من بنود الطلب :order العاديّة :room (وضريبتها :tax) — لا يُسمّى عنه خصمٌ أو تصحيحٌ بأكثر، وإلّا مسّ ثمنَ قطعة بوتيك. وخصمٌ على ثمن القطعة نفسِها لا طريقَ له بعد: ينتظر قرار المحاسب في من يتحمّله.', [
                        'order' => $order->number, 'room' => number_format($orderRoom, 3), 'tax' => number_format($taxRoom, 3),
                    ]);
                }
            }
        }
        if (round($amount, 3) <= $room + self::ROUNDING) {
            return null;
        }

        $path = match (true) {
            $orders === [] => __('أصدر إشعار «إرجاع» وقل في «قطع البوتيك» كم عاد من كل قطعة'),
            $byLines && self::cancels($orders) => __('سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)، أو ألغِ طلبها'),
            $byLines => __('سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)'),
            // والإرجاعُ بالبنود غير متاحٍ وهذا الإشعارُ يسمّي طلبًا بلا قطعة: طريقُ القطعة إلغاءُ طلبها
            default => __('ألغِ طلب قطعة البوتيك فيُسأل عن كل قطعة'),
        };

        // ولا بقيةَ للبنود العاديّة: كلُّ ما بقي ثمنُ قطع — رسالتُها تقول لماذا، وطريقَ القطعة، وأنّ الخصمَ عليها بلا طريقٍ بعد
        if ($room <= self::ROUNDING) {
            return __('ما بقي على هذه الفاتورة (:left) كلُّه ثمنُ قطع بوتيك لم تُرجَع — فلا يُصدَر عليها إشعارٌ بمبلغٍ وحده بأيّ سبب، وإلّا دُفع للبوتيك ثمنُ ما رُدّ للعميل. إن عادت قطعة: :path. وخصمٌ أو تصحيحٌ بمبلغٍ على ثمن قطعة البوتيك لا طريقَ له بعد: ينتظر قرار المحاسب في من يتحمّله.', [
                'left' => number_format($invoice->amountLeft(), 3), 'path' => $path,
            ]);
        }

        return __('على هذه الفاتورة قطعة بوتيك لم تُرجَع قيمتها :held — لا يُصدَر إشعارٌ بمبلغٍ وحده بأكثر من :room، وهو ما بقي للبنود العاديّة. لما زاد: :path. وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.', [
            'held' => number_format($held, 3), 'room' => number_format($room, 3), 'path' => $path,
        ]);
    }

    /**
     * ما يُحجز عن إشعار المبلغ: باقي قيمة كلّ بندٍ يحمل قطعةً حيّة — ومعرّفاتُ الطلبات التي فيها قطعة.
     *
     * @param  list<array<string, mixed>>|null  $items
     * @return array{0: float, 1: list<int>}
     */
    public static function held(CustomerInvoice $invoice, ?array $items = null): array
    {
        [$held, $orders] = self::heldParts($invoice, $items);

        return [$held, $orders];
    }

    /**
     * ما بقي لخصمٍ أو تصحيحٍ يسمّي كلَّ طلبٍ فيه قطعةُ بوتيكٍ حيّة: قيمةُ الطلب ناقصةً قطعَه الحيّة وما سُمّي عنه،
     * ومحدودًا بما بقي من الفاتورة للبنود العاديّة — لعرضه في الشاشة (والخادمُ يسأل ثانيةً عند الإصدار).
     *
     * @return array<int, float> `[رقمُ الطلب => المتاح]` — لا مفتاحَ لطلبٍ بلا قطعة
     */
    public static function normalRooms(CustomerInvoice $invoice): array
    {
        if (! AccountingPolicies::on((int) $invoice->business_id, self::POLICY)) {
            return [];
        }

        [$held, $orders, $byOrder] = self::heldParts($invoice);
        $invoiceRoom = round(max(0.0, $invoice->amountLeft() - $held), 3);
        $rooms = [];
        foreach (Order::where('business_id', $invoice->business_id)->whereIn('id', $orders)->where('status', '<>', Order::CANCELLED)->get(['id', 'total']) as $order) {
            $named = (float) DB::table('customer_credit_note_orders')->where('order_id', $order->id)->sum('amount');
            $rooms[(int) $order->id] = round(min($invoiceRoom, max(0.0, (float) $order->total - ($byOrder[(int) $order->id] ?? 0.0) - $named)), 3);
        }

        return $rooms;
    }

    /**
     * أيسمّي هذا الإشعارُ خصمًا أو تصحيحًا عن البنود العاديّة لطلبٍ فيه قطعةُ بوتيك؟
     * غيرُ الإرجاع وحده، وبطلبٍ على هذه الفاتورة فيه قطعةٌ حيّة — وغيرُه يبقى كما كان (يُردّ تسميتُه).
     *
     * @param  list<int>|null  $orders  الطلباتُ التي فيها قطعة — تُقرأ إن لم تُعطَ
     */
    public static function scopesToNormalLines(CustomerInvoice $invoice, ?string $basis, ?int $forOrderId, ?array $orders = null): bool
    {
        // مطفأةً: لا تسميةَ لغير الإرجاع (كما main) — فلا إشعارَ مسمّى يصل إلى العكس الجزئيّ أبدًا
        if ($forOrderId === null || $basis === null || $basis === CustomerCreditNote::RETURN || ! AccountingPolicies::on((int) $invoice->business_id, self::POLICY)) {
            return false;
        }

        return in_array($forOrderId, $orders ?? self::held($invoice)[1], true);
    }

    /** @return array{0: float, 1: list<int>, 2: array<int, float>} */
    private static function heldParts(CustomerInvoice $invoice, ?array $items = null): array
    {
        $returned = CustomerInvoices::returnedQuantities($invoice);
        $lineItems = CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->get(['id', 'quantity', 'unit_price', 'discount', 'line_total', 'order_item_id'])->keyBy('id');
        $remaining = function (CustomerInvoiceItem $i, float $left) {
            return (float) $i->quantity <= 0 || $left <= 0 ? 0.0 : round((float) $i->line_total * min($left, (float) $i->quantity) / (float) $i->quantity, 3);
        };

        $held = 0.0;
        $orders = [];
        $byOrder = [];

        // الطلبات: البندُ الحاملُ بقيمته على الفاتورة، ناقصًا ما رُدّ منه بالبنود
        $orderIds = DB::table('customer_invoice_orders')->where('customer_invoice_id', $invoice->id)->pluck('order_id')->all();
        if ($orderIds !== []) {
            $paidShare = self::orderDiscountShares($lineItems);
            foreach (BoutiquePartialReturns::pieceCarriers($invoice, $orderIds) as $orderItem) {
                $orders[] = (int) $orderItem->order_id;
                $billed = $lineItems->filter(fn ($i) => (int) $i->order_item_id === (int) $orderItem->id);
                if ($billed->isEmpty()) {
                    // بندٌ لم يُحفظ عليه `order_item_id`: بقيمته في الطلب
                    $part = round((float) $orderItem->total * ($paidShare[(int) $orderItem->order_id] ?? 1.0), 3);
                    $held += $part;
                    $byOrder[(int) $orderItem->order_id] = ($byOrder[(int) $orderItem->order_id] ?? 0.0) + $part;

                    continue;
                }
                foreach ($billed as $i) {
                    $part = round($remaining($i, round((float) $i->quantity - (float) ($returned['i'.$i->id] ?? 0), 3)) * ($paidShare[(int) $orderItem->order_id] ?? 1.0), 3);
                    $held += $part;
                    $byOrder[(int) $orderItem->order_id] = ($byOrder[(int) $orderItem->order_id] ?? 0.0) + $part;
                }
            }
        }

        // الفاتورةُ بلا طلب: بنودُ البوتيك الحيّة بعد ما يسمّيه هذا الإشعار
        $now = [];
        foreach ($items ?? [] as $row) {
            if (preg_match('/^([ip])(\d+)$/', (string) ($row['key'] ?? ''), $m)) {
                $now[$m[1].$m[2]] = round((float) ($row['quantity_before'] ?? 0) - (float) ($row['quantity_after'] ?? 0), 3);
            }
        }
        // والباقةُ لا تُحجز: قطعتُها تُسأل في «إرجاعها» (`bareReturnRefusal`)، وما للمتجر فيها بندٌ عاديّ — كما يقيس #387
        // (`BoutiqueInvoiceDues::mixedCapRefusal` يحجز قيمةَ البند المنفرد وحده)
        foreach (BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->where('kind', BoutiqueInvoiceLine::LINE)->whereNull('voided_at')->get() as $l) {
            $left = round((float) $l->quantity - (float) $l->returned_quantity - ($now['i'.$l->customer_invoice_item_id] ?? 0), 3);
            if ($left > self::ROUNDING && ($i = $lineItems->get((int) $l->customer_invoice_item_id)) !== null) {
                $held += $remaining($i, $left);
            }
        }

        return [round($held, 3), array_values(array_unique($orders)), $byOrder];
    }

    /**
     * ورقةُ الشهر (`CustomerInvoices::consolidate`) تكتب بنودَ طلباتها بلا خصم، وخصمُ كلّ طلبٍ في رأسها وحده — فقيمةُ البند
     * عليها قبل الخصم وإجماليُّها بعده. فيُوزَّع خصمُ الطلب على بنوده بنسبة ثمنها، كما يوزّعه `fromOrder` على ورقة الطلب الواحد
     * (`unit_price × quantity` من مجموعها). وورقةُ الطلب الواحد حملت حصّتَها في بنودها: لا يُوزَّع ثانيةً.
     *
     * @return array<int, float> `[رقمُ الطلب => ما دُفع من كلّ ريالٍ من ثمن بنوده]`
     */
    private static function orderDiscountShares(Collection $lineItems): array
    {
        $byOrder = OrderItem::whereIn('id', $lineItems->pluck('order_item_id')->filter()->all())->pluck('order_id', 'id')->all();
        $lines = $lineItems->filter(fn ($i) => isset($byOrder[(int) $i->order_item_id]))->groupBy(fn ($i) => (int) $byOrder[(int) $i->order_item_id]);
        $shares = [];
        foreach (Order::whereIn('id', $lines->keys()->all())->get(['id', 'discount']) as $order) {
            $mine = $lines->get((int) $order->id);
            $gross = round($mine->sum(fn ($i) => (float) $i->unit_price * (float) $i->quantity), 3);
            if ((float) $order->discount > 0 && $gross > 0 && $mine->sum(fn ($i) => (float) $i->discount) <= self::ROUNDING) {
                $shares[(int) $order->id] = max(0.0, 1 - (float) $order->discount / $gross);
            }
        }

        return $shares;
    }

    /** أيُلغى أحدُ هذه الطلبات الآن؟ */
    private static function cancels(array $orderIds): bool
    {
        return Order::whereIn('id', $orderIds)->get()->contains(fn (Order $o) => BilledOrderCancel::refusal($o) === null);
    }
}
