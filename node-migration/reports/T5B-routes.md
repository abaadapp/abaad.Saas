# T5B — جدول المسارات (من `php artisan route:list --json` للمرجع الحالي، 1008 مسارًا)

## منقولة في T5B (8 مسارات)
| الطريقة | المسار | الاسم | الحالة |
|---|---|---|---|
| POST | admin/inventory/adjustments | admin.inventory.adjustments.store | منقول؛ 501 موثّق: قطعة البوتيك، `adjusted_at` بجزء وقت |
| POST | admin/inventory/stocktake | admin.inventory.stocktake.apply | منقول؛ 501: قطعة بوتيك ضمن الجرد |
| POST | admin/inventory/movements | admin.inventory.store | منقول |
| POST | admin/products | admin.products.store | منقول؛ 501: صورة/تركيبة/ربط بوتيك/متاجر بطاقات الهدايا |
| PUT | admin/products/{id} | admin.products.update | منقول؛ 501 كما أعلاه |
| PATCH | admin/products/{id}/quick | admin.products.quick | منقول؛ 501: قطعة بوتيك |
| POST | admin/products/{id}/toggle | admin.products.toggle | منقول |
| DELETE | admin/products/{id} | admin.products.destroy | منقول (حذف ناعم + تحذير المخزون) |

## مؤجَّلة (لا تُعدّ منقولة)
- T5C: images (store/order/destroy/destroyMain/promote)، variants، recipe، addons، categories، boutique-parts، duplicate، bulk، restore، import (+cancel/confirm/remap/undo)، website-status، seasons، boutiques.
- purge (`DELETE admin/products/{id}/purge`): يبقى 501 (سياسة #456).
- T5E: stock-count (GET + start/empty/lines/approve/void): **شاشة الجرد غير متاحة كما تُشحن؛ الحالة المفتوحة غير منقولة — قرار المالك.** الحالة المشحونة (`InvoiceStock::screenOpen()` = false) منقولة: الأبواب الستّة تردّ 404 بعد حرّاس المجموعة وصلاحيّة المسار لكلّ ممثّل وصيغة (سيناريو `auto/scenarios/stockcount.mjs` 156 حالة، ومقارنة GET الآليّة)، وتبويب `stock_count` غائب وتسمية `stock.countApprove` مخفيّة (C4). المنطق المفتوح (`StockCounts::start/saveLines/approve/void` وصفحة العدّ) لم يُنقل ولا يبلغه تاجر لأنّ التفعيل بالكود لا بقاعدة البيانات.
- T5F: transfers (8 مسارات) وsupply (4 مسارات).
- T5G/T6A: receipts approve/reject، purchases/invoices/stock — مؤجَّلة إلى الدفعة التالية (تُنقل بسلوك main الحاليّ؛ #465 لا يحجبها)، وصارت للعامل C11.
