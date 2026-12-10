<?php

namespace App\Support;

use App\Models\BoutiqueInvoiceLine;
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
    private const ROUNDING = 0.0005;

    /**
     * سببُ ردّ إشعار المبلغ — أو `null`.
     *
     * @param  list<array<string, mixed>>|null  $items  ما سمّاه الإشعارُ من قطع فاتورةٍ بلا طلب (`BoutiqueInvoiceDues::noteItems`)
     */
    public static function refusal(CustomerInvoice $invoice, ?array $items, float $amount, ?int $forOrderId): ?string
    {
        [$held, $orders] = self::held($invoice, $items);

        if ($held <= 0) {
            return null;
        }

        $byLines = $orders !== [] && BoutiquePartialReturns::returnableByLines($invoice);

        // ٢: الطريقُ الأخير — طلبٌ قطعُه لا تُرجَع بالبنود، فإلغاؤه وحده يردّها
        if ($orders !== [] && ! $byLines && ($forOrderId === null || in_array($forOrderId, $orders, true))) {
            return __('على هذه الفاتورة قطعة بوتيك من طلب لا تُرجَع بالبنود الآن، وإلغاء طلبها طريقُها الوحيد — وإشعارٌ بمبلغٍ وحده يغلقه. ألغِ الطلب أوّلًا فيُسأل عن كل قطعة، ثم بِع من جديد ما يبقى مع العميل؛ أو سمِّ في الإشعار طلبًا ليست فيه قطعة بوتيك.');
        }

        // ١: السقف
        $room = round(max(0.0, $invoice->amountLeft() - $held), 3);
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
        $returned = CustomerInvoices::returnedQuantities($invoice);
        $lineItems = CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->get(['id', 'quantity', 'unit_price', 'discount', 'line_total', 'order_item_id'])->keyBy('id');
        $remaining = function (CustomerInvoiceItem $i, float $left) {
            return (float) $i->quantity <= 0 || $left <= 0 ? 0.0 : round((float) $i->line_total * min($left, (float) $i->quantity) / (float) $i->quantity, 3);
        };

        $held = 0.0;
        $orders = [];

        // الطلبات: البندُ الحاملُ بقيمته على الفاتورة، ناقصًا ما رُدّ منه بالبنود
        $orderIds = DB::table('customer_invoice_orders')->where('customer_invoice_id', $invoice->id)->pluck('order_id')->all();
        if ($orderIds !== []) {
            $paidShare = self::orderDiscountShares($lineItems);
            foreach (BoutiquePartialReturns::pieceCarriers($invoice, $orderIds) as $orderItem) {
                $orders[] = (int) $orderItem->order_id;
                $billed = $lineItems->filter(fn ($i) => (int) $i->order_item_id === (int) $orderItem->id);
                if ($billed->isEmpty()) {
                    // بندٌ لم يُحفظ عليه `order_item_id`: بقيمته في الطلب
                    $held += round((float) $orderItem->total * ($paidShare[(int) $orderItem->order_id] ?? 1.0), 3);

                    continue;
                }
                foreach ($billed as $i) {
                    $held += round($remaining($i, round((float) $i->quantity - (float) ($returned['i'.$i->id] ?? 0), 3)) * ($paidShare[(int) $orderItem->order_id] ?? 1.0), 3);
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

        return [round($held, 3), array_values(array_unique($orders))];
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
