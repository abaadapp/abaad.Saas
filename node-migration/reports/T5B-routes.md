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
- ~~T5F: transfers وsupply~~ — **نُقلت (12-25)**، انظر القسم التالي.
- T5G/T6A: receipts approve/reject، purchases/invoices/stock — مؤجَّلة إلى الدفعة التالية (تُنقل بسلوك main الحاليّ؛ #465 لا يحجبها)، وصارت للعامل C11.

## T5F — التحويلات والتوريد (منقولة، 12-25)
منقول (لا 501): transfers (index/products/store/show/approve/reject/prepare/dispatch/receive/resolve/cancel) وsupply (index/store/show/approve/reject/cancel)، في `server/app/t5f/`.
- بوّابة الباقة (CheckPlanFeature): transfers.{store,approve,prepare,dispatch} ⇒ `enterprise_transfers`، supply.{store,approve} ⇒ `enterprise_replenishment`؛ 403 بنصّ `PlanFeatures::refusal`. receive/reject/cancel/resolve تبقى مفتوحة (سيناريوهات «بلا باقة»). التوحيد مع بوّابة C13 قراره له.
- قياس فعليّ (قاعدة بعد VACUUM FULL): `auto/scenarios/transfers.mjs` تشغيل كامل 96 سيناريو، 0 فاشل؛ `auto/scenarios/supply.mjs` تشغيل كامل 78 سيناريو، 0 فاشل (يشمل race «إلغاء واعتماد» بنتيجتين مشروعتين وسيناريوَي hold لقفل صفّ الطلب).
- طفرات: tr01–tr14 (ما عدا tr11 غير قابلة للوصول) وpg01 وsp01–sp04 كلّها KILLED بفحص فعليّ (سيناريو فشل، لا انتهاء مهلة). «قفل مفقود بلا سيناريو حتميّ» = لا شيء معلَّق: كلّ قفل مثبَت بسيناريو hold.
- ما لا يغطّيه: سباقا «ضغطتان على اعتماد» و«اعتماد+رفض» تزامنٌ غير حتميّ (يُقارَن بمجموعة الحالات)، فلا يُعدّان إثبات قفل؛ الإثبات بسيناريوهات hold.
- بذرة: صفّا `branch_stocks` للفرع الرئيسيّ (صنفا T3) في `t5b/seed.php`؛ بدونها يُنشئهما النظامان كسولًا بلا حركة فيظهر فرق وهميّ في فحص الرصيد.
