<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * ‏‏المشتريات المخزونيّة بسند مورّد — بنودٌ (منتج، كمّيّة، تكلفة وحدة، خصم، ضريبة) تمرّ بالآلية القائمة لا بجدولٍ ثانٍ.
 *
 * ═══ الفكرة ═══
 *
 * السندُ المخزونيُّ يحمل بنودَه في **أمر شراءٍ مباشر** (`purchase_orders.origin = 'invoice'`) يُنشأ معه في معاملةٍ واحدة،
 * ويرتبط به السندُ (`purchase_order_id`، فريدٌ). فالذي يغيّر الرفَّ والكمّيّةَ والتكلفةَ هو الاستلامُ المعتمَد
 * (`GoodsReceipts::approve`) وحدَه — بالمتوسّط المرجّح كما اليوم — لا هذا الملفّ ولا اعتمادُ السند ولا سدادُه:
 *
 *  • إنشاءُ السند والأمر: لا قيدَ ولا رفَّ ولا تكلفة.
 *  • الاستلامُ المعتمَد: مدين المخزون / دائن «مستلمة بلا فاتورة» + الرفُّ والبطاقة (منتجٌ غيرُ متتبَّع ⇒ آخرُ تكلفة فقط).
 *  • اعتمادُ السند: يُفرغ «مستلمة بلا فاتورة» بقدر ما وصل (`holdingBalance`) والباقي مخزونٌ — فلا شحنةَ تُعدّ مرّتين؛
 *    وغيرُ المستلَم لا يُعتمد إلّا بتجاوزٍ مكتوب (`SupplierInvoices::match`).
 *  • السداد: محجوبٌ قبل الاستلام (`SupplierBillNature::unreceivedStock`) — ولا سلفةَ مورّدين في النظام.
 *
 * ولا يُغيَّر سعرُ بيعٍ من هنا أبدًا، ولا تُوزَّع ضريبةٌ على بطاقة التكلفة (المسجَّلُ يستردّها في 1250، وغيرُه كما هو اليوم —
 * انظر ملحق المواصفة «دراسة ضريبة غير المسجَّل»).
 */
final class StockPurchases
{
    /** وسمُ أمر الشراء المولود مع سندٍ مخزونيّ */
    public const ORIGIN = 'invoice';

    /**
     * @param  array{supplier_id: int|string, branch_id: int|string, supplier_ref: string, issued_at: string, due_at?: ?string, notes?: ?string, tax_rate?: mixed, items: list<array{product_id: int|string, quantity: int|string, cost: float|int|string, discount?: mixed}>}  $d
     *
     * @throws RuntimeException
     */
    public static function create(int $businessId, array $d, ?User $by = null): SupplierInvoice
    {
        return DB::transaction(function () use ($businessId, $d, $by) {
            // المتجرُ قبل أيّ كتابة — ترتيبُ الأقفال الواحد (رفوف ← متجر ← مستند)، ولا رفَّ يُمسّ هنا
            Business::whereKey($businessId)->lockForUpdate()->firstOrFail();

            if (SupplierBillMode::chosen($businessId) === null) {
                throw new RuntimeException(__('اختر طريقة سندات الموردين من «إعدادات المشتريات» أوّلًا قبل تحديد طبيعة الشراء.'));
            }

            $supplier = Supplier::where('business_id', $businessId)->find($d['supplier_id'] ?? 0);
            $branch = Branch::where('business_id', $businessId)->find($d['branch_id'] ?? 0);

            if (! $supplier) {
                throw new RuntimeException(__('المورّد المحدد غير صالح.'));
            }
            if (! $branch) {
                throw new RuntimeException(__('الفرع المحدد غير صالح.'));
            }

            $rows = $d['items'] ?? [];
            if ($rows === []) {
                throw new RuntimeException(__('أضف صنفًا واحدًا على الأقل'));
            }

            $products = Product::where('business_id', $businessId)->whereIn('id', collect($rows)->pluck('product_id')->all())->get()->keyBy('id');
            $items = [];

            foreach ($rows as $row) {
                $product = $products->get((int) ($row['product_id'] ?? 0));
                $quantity = (int) ($row['quantity'] ?? 0);
                $cost = round((float) ($row['cost'] ?? 0), 3);
                $discount = round(max(0.0, (float) ($row['discount'] ?? 0)), 3);

                if (! $product) {
                    throw new RuntimeException(__('الصنف المحدد غير صالح.'));
                }
                if ($product->boutique_id) {
                    throw new RuntimeException(__('بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.'));
                }
                if ($quantity < 1) {
                    throw new RuntimeException(__('الكمية يجب أن تكون أكبر من صفر'));
                }
                if ($cost <= 0) {
                    throw new RuntimeException(__('تكلفة الوحدة غير صحيحة'));
                }
                if ($discount - round($cost * $quantity, 3) > 0.0005) {
                    throw new RuntimeException(__('خصم البند أكبر من قيمته'));
                }

                $items[] = [
                    'product_id' => $product->id, 'name' => $product->name, 'cost' => $cost, 'quantity' => $quantity,
                    'discount' => $discount > 0 ? $discount : null, 'units_per_purchase_unit' => 1,
                    'line_total' => PurchaseOrderTotals::line(['cost' => $cost, 'quantity' => $quantity, 'discount' => $discount]),
                ];
            }

            $taxRate = array_key_exists('tax_rate', $d) && $d['tax_rate'] !== null && $d['tax_rate'] !== ''
                ? (float) $d['tax_rate'] : PurchaseOrderTotals::taxRateFor($businessId);
            $totals = PurchaseOrderTotals::compute($items, 0.0, 0.0, $taxRate);

            if ($totals['total'] <= 0) {
                throw new RuntimeException(__('السند بلا مبلغ لا يُسجَّل'));
            }

            // وبعد القفل: رقمُ المورّد المكرَّر يُردّ برسالةٍ لا بخطأ قاعدة
            if (SupplierInvoice::where('business_id', $businessId)->where('supplier_id', $supplier->id)->where('supplier_ref', $d['supplier_ref'])->exists()) {
                throw new RuntimeException(__('سندٌ بهذا الرقم مسجَّل لهذا المورّد أصلًا'));
            }

            $po = PurchaseOrder::create([
                'business_id' => $businessId, 'branch_id' => $branch->id,
                'number' => PurchaseOrders::nextNumber($businessId),
                'supplier_id' => $supplier->id, 'supplier_name' => $supplier->name,
                'supplier_reference' => $d['supplier_ref'],
                'status' => PurchaseOrders::SENT, 'origin' => self::ORIGIN,
                'items_subtotal' => $totals['items_subtotal'], 'supplier_discount' => 0, 'shipping_cost' => 0,
                'tax' => $totals['tax'], 'tax_rate' => $totals['tax_rate'], 'total' => $totals['total'],
                'payment_method' => PurchaseOrders::CREDIT,
                'ordered_at' => $d['issued_at'],
            ]);

            foreach ($items as $line) {
                $po->items()->create($line);
            }

            $invoice = SupplierInvoices::create($businessId, [
                'supplier_id' => $supplier->id, 'purchase_order_id' => $po->id,
                'supplier_ref' => $d['supplier_ref'], 'issued_at' => $d['issued_at'], 'due_at' => $d['due_at'] ?? null,
                // المجموعُ بلا ضريبة (بعد خصوم البنود) والضريبةُ بنسبة الأمر — فيطابق إجماليُّ السند إجماليَّ الأمر
                'subtotal' => round($totals['total'] - $totals['tax'], 3), 'tax' => $totals['tax'],
                'notes' => $d['notes'] ?? null,
                'purchase_nature' => SupplierBillNature::STOCK, 'branch_id' => $branch->id,
            ], $by);

            return $invoice;
        });
    }
}
