<?php

namespace App\Support;

use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\SupplierInvoice;
use RuntimeException;

/**
 * طبيعةُ ما يشتريه سندُ المورّد — وهي التي توجّه قيدَ اعتماده.
 *
 * فارغةٌ = غيرُ مصنَّف = ما كان حرفًا (مدين المخزون). ولا تُقبل طبيعةٌ لمتجرٍ لم يختر طريقته
 * (`SupplierBillMode`): من لم يختر لا يتغيّر عنده شيء.
 *
 * ═══ ولمَ ترفض ═══
 *
 * - بضاعةُ البوتيك: تكلفتُها تُستحقّ عند البيع (2160) وتُسدَّد بورقة البوتيك — تسجيلُها بسندٍ تكلفةٌ مرّتين.
 * - الأصولُ الثابتة: لها بابُها (`FixedAssetController`) — فبابان لذمّةٍ واحدة.
 * - مشترياتٌ تشغيليّةٌ أو مباشرةٌ تسمّي صنفًا بطاقتُه > 0: تُقيَّد مصروفًا الآن ثمّ يُباع الصنفُ فتُلتقط تكلفتُه
 *   من البطاقة — تكلفةٌ مرّتين. وتُسجَّل «مخزونيّة».
 * - تشغيليّةٌ أو مباشرةٌ على أمر شراء: الاستلامُ قيّد المخزونَ و«المستلم بلا فاتورة» فلا يُقفل بمصروف.
 */
final class SupplierBillNature
{
    public const STOCK = 'stock';

    public const OPERATING = 'operating';

    public const DIRECT_NONSTOCK = 'direct_nonstock';

    public const BOUTIQUE = 'boutique';

    public const FIXED_ASSET = 'fixed_asset';

    /** كلُّ ما يُقبل اسمًا في الطلب — ومنه ما يُردّ بإرشاد */
    public const ALL = [self::STOCK, self::OPERATING, self::DIRECT_NONSTOCK, self::BOUTIQUE, self::FIXED_ASSET];

    /** @var list<string> */
    public const SUPPORTED = [self::STOCK, self::OPERATING, self::DIRECT_NONSTOCK];

    /**
     * يتحقّق من شكل الطبيعة وما يلزمها — دون قراءة السند. يُستعمل عند الكتابة وعند الاعتماد.
     *
     * @param  array{purchase_nature?: ?string, expense_type?: ?string, purchase_order_id?: mixed, product_id?: mixed, branch_id?: mixed}  $d
     *
     * @throws RuntimeException
     */
    public static function assertValid(int $businessId, array $d): void
    {
        $nature = $d['purchase_nature'] ?? null;

        if ($nature === null || $nature === '') {
            return;
        }

        if (SupplierBillMode::chosen($businessId) === null) {
            throw new RuntimeException(__('اختر طريقة سندات الموردين من «إعدادات المشتريات» أوّلًا قبل تحديد طبيعة الشراء.'));
        }

        if ($nature === self::BOUTIQUE) {
            throw new RuntimeException(__('بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.'));
        }

        if ($nature === self::FIXED_ASSET) {
            throw new RuntimeException(__('الأصول الثابتة لا تُسجَّل بسند مورّد بعد — سجّلها من «الأصول الثابتة».'));
        }

        if (! in_array($nature, self::SUPPORTED, true)) {
            throw new RuntimeException(__('طبيعة الشراء غير معروفة.'));
        }

        if ($nature === self::OPERATING && trim((string) ($d['expense_type'] ?? '')) === '') {
            throw new RuntimeException(__('اختر نوع المصروف للمشتريات التشغيلية.'));
        }

        if ($nature === self::STOCK && empty($d['branch_id'])) {
            throw new RuntimeException(__('اختر الفرع للمشتريات المخزونية.'));
        }

        if ($nature !== self::STOCK && ! empty($d['purchase_order_id'])) {
            throw new RuntimeException(__('السند المرتبط بأمر شراء يُسجَّل «مخزونيًّا» — الاستلام قيّد المخزون بالفعل.'));
        }

        if ($nature !== self::STOCK && ! empty($d['product_id'])) {
            $product = Product::where('business_id', $businessId)->find($d['product_id']);

            if ($product && (float) $product->cost > 0) {
                throw new RuntimeException(__('الصنف «:p» له تكلفة في بطاقته — سجّل شراءه «مخزونيًّا» لئلّا تُحتسب تكلفته مرّتين.', ['p' => $product->name]));
            }
        }
    }

    /**
     * أمخزونيٌّ لم يُستلم بعد؟ — بلا أمر شراء أو على أمرٍ لم يُعتمد عليه استلام.
     */
    public static function unreceivedStock(SupplierInvoice $invoice): bool
    {
        if ($invoice->purchase_nature !== self::STOCK) {
            return false;
        }

        if (! $invoice->purchase_order_id) {
            return true;
        }

        $po = PurchaseOrder::where('business_id', $invoice->business_id)->find($invoice->purchase_order_id);

        return ! $po || (float) $po->items()->sum('received_quantity') <= 0;
    }
}
