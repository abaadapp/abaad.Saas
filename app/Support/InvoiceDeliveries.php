<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\DeliveryNote;
use App\Models\DeliveryNoteItem;
use App\Models\JournalEntry;
use App\Models\Product;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * مذكّراتُ التسليم من فاتورة العميل — جزئيّةً أو كاملة.
 *
 * ═══ ما فُوتر لا ما يُطلب ═══
 *
 * كلُّ بندٍ في المذكّرة يعرف بندَ فاتورته (`customer_invoice_item_id`)، فلا
 * يُسلَّم منه أكثرُ ممّا بقي: فاتورةٌ بعشرين برميلًا تُسلَّم على دفعتين
 * باثني عشر ثمّ ثمانية، والثالثةُ تُردّ.
 *
 * ═══ والمذكّرةُ تُخرج البضاعة ═══
 *
 * إصدارُ فاتورة العميل المستقلّة لا يمسّ المخزون — يقيّد الإيرادَ والذمّة
 * وحدهما. فالبضاعةُ تخرج من الرفّ يومَ تخرج فعلًا: بالمذكّرة، من فرع الفاتورة،
 * بدفتر المخزون نفسِه (`StockLedger::move`) — وتكلفتُها تُقيَّد كما يقيّد البيعُ
 * تكلفتَه (تكلفةُ المبيعات مدينة، والمخزونُ دائن). والإلغاءُ يردّ الاثنين.
 */
final class InvoiceDeliveries
{
    public const PREFIX = 'DN-';

    public const DELIVERED = 'مُسلَّم';

    public const CANCELLED = 'ملغى';

    /** نوعُ الحركة في سجلّ المخزون */
    public const MOVEMENT = 'تسليم فاتورة';

    public const SOURCE = 'تسليم';

    public static function nextNumber(int $businessId): string
    {
        return DocumentSequence::next($businessId, DeliveryNote::class, self::PREFIX);
    }

    /**
     * ما بقي دون تسليمٍ من كلّ بند — بالمذكّرات القائمة لا الملغاة.
     *
     * @return array<int, float> [بند الفاتورة => الكمية الباقية]
     */
    public static function remaining(CustomerInvoice $invoice): array
    {
        $delivered = DeliveryNoteItem::query()
            ->join('delivery_notes', 'delivery_notes.id', '=', 'delivery_note_items.delivery_note_id')
            ->where('delivery_notes.customer_invoice_id', $invoice->id)
            ->where('delivery_notes.status', '!=', self::CANCELLED)
            ->groupBy('delivery_note_items.customer_invoice_item_id')
            ->selectRaw('delivery_note_items.customer_invoice_item_id as item_id, SUM(delivery_note_items.quantity) as qty')
            ->pluck('qty', 'item_id');

        return $invoice->items
            ->mapWithKeys(fn (CustomerInvoiceItem $i) => [
                (int) $i->id => round(max(0.0, (float) $i->quantity - (float) ($delivered[$i->id] ?? 0)), 3),
            ])->all();
    }

    /**
     * يكتب مذكّرةً بما سُلِّم الآن.
     *
     * @param  array<int|string, float|int|string>  $quantities  [بند الفاتورة => الكمية المسلَّمة]
     * @param  array<string, mixed>  $data  delivered_at · recipient · driver · address · notes
     */
    public static function create(CustomerInvoice $invoice, array $quantities, array $data = [], ?int $userId = null, ?string $employeeName = null): DeliveryNote
    {
        if ($invoice->status !== CustomerInvoice::ISSUED) {
            throw new RuntimeException(__('يُسلَّم من فاتورةٍ صادرة — لا من مسودّةٍ ولا ملغاة.'));
        }

        $wanted = collect($quantities)
            ->mapWithKeys(fn ($q, $id) => [(int) $id => round((float) $q, 3)])
            ->filter(fn (float $q) => $q > 0);
        if ($wanted->isEmpty()) {
            throw new RuntimeException(__('اكتب كميةً لبندٍ واحدٍ على الأقل.'));
        }

        $bid = (int) $invoice->business_id;
        $items = $invoice->items->keyBy('id');
        $productIds = $wanted->keys()->map(fn ($id) => $items->get($id)?->product_id)->filter()->unique()->values()->all();

        return DB::transaction(function () use ($invoice, $wanted, $items, $productIds, $data, $userId, $employeeName, $bid) {
            // الرفُّ قبل المتجر — ترتيبُ الأقفال الواحد (`StockLedger::lockShelves`)
            StockLedger::lockShelves($bid, $productIds);

            $left = self::remaining($invoice);
            $products = Product::where('business_id', $bid)->whereIn('id', $productIds)->get()->keyBy('id');
            $branchId = self::branchOf($invoice);

            foreach ($wanted as $itemId => $qty) {
                $item = $items->get($itemId);
                if ($item === null) {
                    throw new RuntimeException(__('هذا البند ليس من بنود الفاتورة.'));
                }
                if ($qty - ($left[$itemId] ?? 0) > 0.0005) {
                    throw new RuntimeException(__('«:item»: الباقي للتسليم :left فقط.', [
                        'item' => $item->description, 'left' => DocumentPaper::qty($left[$itemId] ?? 0),
                    ]));
                }

                $product = $item->product_id ? $products->get($item->product_id) : null;
                if ($product !== null && $product->tracksStock()) {
                    // والرفُّ يُعدّ بالوحدة الكاملة — انظر `branch_stocks.quantity`
                    if (abs($qty - round($qty)) > 0.0005) {
                        throw new RuntimeException(__('«:item» يُعدّ في المخزون بالوحدة الكاملة — اكتب كميةً صحيحة.', ['item' => $item->description]));
                    }
                    $onShelf = self::onShelf($bid, $branchId, $product);
                    if ($onShelf < (int) round($qty)) {
                        throw new RuntimeException(__('«:item»: المتاح في المخزن :have فقط.', ['item' => $item->description, 'have' => $onShelf]));
                    }
                }
            }

            $note = DeliveryNote::create([
                'business_id' => $bid,
                'branch_id' => $branchId,
                'customer_id' => $invoice->customer_id,
                'customer_invoice_id' => $invoice->id,
                'project_id' => $invoice->project_id,
                'number' => self::nextNumber($bid),
                'delivered_at' => isset($data['delivered_at']) ? Carbon::parse($data['delivered_at'])->toDateString() : today()->toDateString(),
                'recipient' => $data['recipient'] ?? $invoice->attention_to,
                'driver' => $data['driver'] ?? null,
                'address' => $data['address'] ?? $invoice->customer_address,
                'status' => self::DELIVERED,
                'notes' => $data['notes'] ?? null,
                'created_by' => $userId,
            ]);

            $deltas = [];
            $cost = 0.0;
            foreach ($wanted as $itemId => $qty) {
                $item = $items->get($itemId);
                DeliveryNoteItem::create([
                    'delivery_note_id' => $note->id,
                    'product_id' => $item->product_id,
                    'customer_invoice_item_id' => $item->id,
                    'name' => mb_substr((string) $item->description, 0, 255),
                    'quantity' => $qty,
                ]);

                $product = $item->product_id ? $products->get($item->product_id) : null;
                if ($product !== null && $product->tracksStock()) {
                    $deltas[(int) $product->id] = ($deltas[(int) $product->id] ?? 0) - (int) round($qty);
                    $cost += round($qty * (float) $product->cost, 3);
                }
            }

            StockLedger::move($bid, $branchId, $deltas, self::MOVEMENT, $employeeName, $note->number.' — '.$invoice->number);

            $cost = round($cost, 3);
            if ($cost > 0) {
                Ledger::post($bid, __('تكلفة تسليم — :note (فاتورة :invoice)', ['note' => $note->number, 'invoice' => $invoice->number]), [
                    ['account' => 'cogs', 'debit' => $cost],
                    ['account' => 'inventory', 'credit' => $cost],
                ], Carbon::parse($note->delivered_at), self::SOURCE, $branchId, $userId, $note);
            }

            Activity::log('created', 'كتب مذكّرة تسليم '.$note->number.' من الفاتورة '.$invoice->number, [
                'subject_id' => $note->id, 'subject_type' => 'delivery_note', 'business_id' => $bid,
            ]);

            return $note->fresh('items');
        });
    }

    /** يُلغي المذكّرة — تعود البضاعةُ إلى رفّها ويُعكس قيدُ تكلفتها */
    public static function cancel(DeliveryNote $note, ?int $userId = null, ?string $employeeName = null): DeliveryNote
    {
        if ($note->status === self::CANCELLED) {
            return $note;
        }

        $bid = (int) $note->business_id;

        return DB::transaction(function () use ($note, $userId, $employeeName, $bid) {
            $productIds = $note->items->pluck('product_id')->filter()->unique()->values()->all();
            StockLedger::lockShelves($bid, $productIds);

            $locked = DeliveryNote::whereKey($note->id)->lockForUpdate()->first();
            if ($locked === null || $locked->status === self::CANCELLED) {
                return $note->fresh();
            }

            $products = Product::where('business_id', $bid)->whereIn('id', $productIds)->get()->keyBy('id');
            $deltas = [];
            foreach ($locked->items as $item) {
                $product = $item->product_id ? $products->get($item->product_id) : null;
                if ($product !== null && $product->tracksStock()) {
                    $deltas[(int) $product->id] = ($deltas[(int) $product->id] ?? 0) + (int) round((float) $item->quantity);
                }
            }

            StockLedger::move($bid, $locked->branch_id, $deltas, self::MOVEMENT, $employeeName, __('إلغاء :note', ['note' => $locked->number]));

            $entry = JournalEntry::where('business_id', $bid)
                ->where('sourceable_type', DeliveryNote::class)->where('sourceable_id', $locked->id)
                ->whereNull('reversed_at')->first();
            if ($entry !== null) {
                Ledger::reverse($entry, now(), $userId, __('إلغاء مذكّرة التسليم :note', ['note' => $locked->number]));
            }

            $locked->update(['status' => self::CANCELLED]);

            Activity::log('updated', 'ألغى مذكّرة التسليم '.$locked->number, [
                'subject_id' => $locked->id, 'subject_type' => 'delivery_note', 'business_id' => $bid,
            ]);

            return $locked->fresh('items');
        });
    }

    /** فرعُ الفاتورة، وإلّا الفرعُ الرئيسيّ — ورفٌّ بلا فرعٍ يُخرج الإجماليَّ عن مجموع الفروع */
    public static function branchOf(CustomerInvoice $invoice): ?int
    {
        return $invoice->branch_id
            ?? Branch::where('business_id', $invoice->business_id)->orderBy('id')->value('id');
    }

    private static function onShelf(int $businessId, ?int $branchId, Product $product): int
    {
        BranchStock::ensureAllocated($businessId, (int) $product->id, (int) $product->quantity);

        if ($branchId === null) {
            return (int) $product->quantity;
        }

        return (int) BranchStock::where('branch_id', $branchId)->where('product_id', $product->id)->value('quantity');
    }
}
