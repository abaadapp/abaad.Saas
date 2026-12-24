# خطّة نقل قسم «المنتجات والمخزون» إلى AdonisJS

> **الحالة: خطّة فقط (2026-12-20). لم يبدأ التنفيذ؛ كلّ مرحلة تنتظر موافقة المالك.**
> المصدر: قراءة كود فقط في `/Users/odayalthehli/abaadapp/abaad-wt-migration-nodejs` (فرع `migration/nodejs`). لم يُشغَّل خادم ولا اختبار ولا قاعدة بيانات، ولم يُعدَّل ملفّ.
> كلّ المسارات المذكورة نسبيّةٌ إلى هذا الجذر. «قراءة كود» تعني أنّ السلوك مستنتَج من النصّ ولم يُرصد حيًّا.

## 0) الخلاصة

- القسم **91 مسارًا**: 52 باسم `admin.products.*`، و37 باسم `admin.inventory.*`، و2 باسم `admin.addons.*`. المصفوفة الحاليّة تذكر 89 لأنّها لا تعدّ مسارَي `addons`.
- التكلفة **متوسّط مرجّح متحرّك** يُحسب في موضع واحد هو اعتماد إشعار الاستلام. لا يوجد FIFO.
- الكمّيّات **أعداد صحيحة**، ولها دفتران يجب أن يتساويا دائمًا: `products.quantity` (إجماليّ الشركة) و`branch_stocks` (رصيد كلّ فرع).
- تسعة أبواب في القسم تكتب قيودًا في الدفتر، وكلّها تمرّ بـ`Ledger::post` الذي يرفض الفترة المقفلة تحت قفل المتجر.
- الترتيب المقترح 11 مرحلة (T5-0 ثمّ T5A إلى T5J). أربعٌ منها متوقّفة على أساس مشترك لم يبدأ: التخزين والصور، وPDF/Excel، والمشتريات، والبوتيك.
- رُصدت 19 ملاحظة على سلوك Laravel (القسم 5). توثَّق ولا تُصلح، وعدّة منها تحتاج قرار المالك قبل بدء المرحلة المعنيّة.

---

## 1) جرد المسارات

كلّ المسارات داخل المجموعة `prefix('admin')->name('admin.')` بوسائط `auth, export.tenant, tenant, business, panel, ability, plan` (`routes/web.php:828`).

- **`ability`** يشتقّ القسم من اسم المسار (`app/Support/Permissions.php:1846-1869`): `products.*` ← «products»، و`inventory.*` ← «inventory»، و`addons.*` ← «products» بالاسم البديل (`Permissions.php:1774`).
- **`plan`** يقفل ستّة مسارات فقط من القسم (`app/Http/Middleware/CheckPlanFeature.php:155-160`).
- **`export.tenant`** يطلب `expected_business_id` على ستّة مسارات تصدير (`app/Support/TenantExportGuard.php:79-82` و`95-96`).
- وسيط `NormalizeNumbers` يحوّل الأرقام العربيّة في الحقول `price, cost, quantity, discount, tax, percent, inventory_quantity, wastage_percent` وغيرها قبل التحقّق (`app/Http/Middleware/NormalizeNumbers.php:50-128`).

عمود «حراسة إضافيّة» يذكر ما فوق صلاحيّة القسم فقط.

### أ) قراءة الشاشات — 9 مسارات

| # | الطريقة | المسار | المتحكّم@الإجراء | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 1 | GET | /products | ProductController@index | — | 977 |
| 2 | GET | /products/create | PageController@productsCreate | — | 978 |
| 3 | GET | /products/stock-feed | ProductController@stockFeed | — | 983 |
| 4 | GET | /products/{id} | PageController@productsShow | — | 1051 |
| 5 | GET | /products/{id}/edit | PageController@productsEdit | — | 1058 |
| 6 | GET | /addons | AddonController@index | — | 1116 |
| 7 | GET | /inventory | PageController@inventoryIndex | — | 1320 |
| 8 | GET | /inventory/stocktake | InventoryController@stocktake | — | 1323 |
| 9 | GET | /inventory/adjustments | StockAdjustmentController@index | — | 1342 |

### ب) المنتج: إنشاء وتعديل وحذف — 10 مسارات

| # | الطريقة | المسار | المتحكّم@الإجراء | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 10 | POST | /products | ProductController@store | حدّ الباقة `max_products`؛ فعل `boutique.products` إن أُسند لبوتيك | 993 |
| 11 | POST | /products/bulk | ProductController@bulk | — | 995 |
| 12 | POST | /products/{id}/duplicate | ProductController@duplicate | حدّ الباقة | 1052 |
| 13 | POST | /products/{id}/toggle | ProductController@toggle | — | 1054 |
| 14 | PATCH | /products/{id}/quick | ProductController@quickUpdate | `stock.adjust` إن تغيّرت الكمّيّة | 1055 |
| 15 | PATCH | /products/{id}/website-status | ProductController@websiteStatus | 404 إن لم يكن `WebsiteSoldOut::allowed` | 1057 |
| 16 | PUT | /products/{id} | ProductController@update | `stock.adjust` إن تغيّرت الكمّيّة؛ `boutique.products` | 1059 |
| 17 | DELETE | /products/{id} | ProductController@destroy | — | 1060 |
| 18 | POST | /products/{id}/restore | TrashController@restore (type=product) | حدّ الباقة | 1136 |
| 19 | DELETE | /products/{id}/purge | TrashController@purge (type=product) | `allows('settings')` داخل المتحكّم | 1139 |

### ج) الأقسام والمقاسات والوصفة والإضافات — 19 مسارًا

| # | الطريقة | المسار | المتحكّم@الإجراء | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 20 | POST | /products/categories | CatalogQuickAddController@storeCategory | — | 1088 |
| 21 | PATCH | /products/categories/{category} | @updateCategory | — | 1090 |
| 22 | DELETE | /products/categories/{category} | @destroyCategory | — | 1093 |
| 23 | PATCH | /products/categories/{category}/card | @categoryCard | — | 1099 |
| 24 | PUT | /products/categories/order | @orderCategories | — | 1106 |
| 25 | POST | /products/addons | @storeAddon | — | 1108 |
| 26 | PUT | /products/addons/display | @addonsDisplay | صاحب النشاط وحده | 1111 |
| 27 | PUT | /products/addons/{addon} | @updateAddon | — | 1114 |
| 28 | PUT | /addons/{addon}/active | AddonController@active | — | 1117 |
| 29 | PUT | /products/{id}/addons/{addon}/link | AddonController@link | — | 1119 |
| 30 | DELETE | /products/{id}/addons/{addon}/link | AddonController@unlink | — | 1121 |
| 31 | POST | /products/{id}/variants | ProductCompositionController@storeVariant | — | 1124 |
| 32 | PUT | /products/{id}/variants/{variant} | @updateVariant | — | 1125 |
| 33 | DELETE | /products/{id}/variants/{variant} | @destroyVariant | — | 1126 |
| 34 | POST | /products/{id}/recipe | @storeRecipeItem | — | 1127 |
| 35 | PUT | /products/{id}/recipe/{item} | @updateRecipeItem | — | 1128 |
| 36 | DELETE | /products/{id}/recipe/{item} | @destroyRecipeItem | — | 1129 |
| 37 | PUT | /products/{id}/addons | @syncAddons | — | 1130 |
| 38 | DELETE | /products/{id}/addons/{addon} | @destroyAddon | — | 1131 |

### د) تسويات المخزون الفوريّة — 3 مسارات

| # | الطريقة | المسار | المتحكّم@الإجراء | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 39 | POST | /inventory/stocktake | InventoryController@applyStocktake | `may:stock.count` | 1324 |
| 40 | POST | /inventory/adjustments | StockAdjustmentController@store | `may:stock.adjust` | 1343 |
| 41 | POST | /inventory/movements | InventoryController@store | `may:stock.adjust` | 1397 |

### هـ) الجرد المعتمد — 6 مسارات

كلّها تردّ 404 إن لم تكن `InvoiceStock::screenOpen()` (`InventoryController.php:419` وما بعده).

| # | الطريقة | المسار | الإجراء | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 42 | GET | /inventory/stock-count | @stockCount | — | 1326 |
| 43 | POST | /inventory/stock-count | @startStockCount | `may:stock.count` | 1327 |
| 44 | POST | /inventory/stock-count/{id}/lines | @saveStockCount | `may:stock.count` | 1328 |
| 45 | POST | /inventory/stock-count/empty | @approveEmptyStockCount | `may:stock.count` ثمّ `stock.countApprove` | 1329 |
| 46 | POST | /inventory/stock-count/{id}/approve | @approveStockCount | `stock.countApprove` داخل `StockCounts::approve` (لا وسيط على المسار) | 1330 |
| 47 | POST | /inventory/stock-count/{id}/void | @voidStockCount | `may:stock.count` | 1331 |

### و) التحويل بين الفروع وطلبات التزويد — 17 مسارًا

- الدخول إلى شاشات التحويل: صاحب النشاط أو من يملك أحد أفعال `transfer.*`، والباقة أو سجلّ سابق (`BranchTransferController.php:44-55`).
- كلّ مرحلة تُفحص في `BranchTransfers::refusal` (`app/Support/BranchTransfers.php:163-222`).

| # | الطريقة | المسار | المتحكّم@الإجراء | قفل الباقة | web.php |
|---|---|---|---|---|---|
| 48 | GET | /inventory/transfers | BranchTransferController@index | — | 1406 |
| 49 | GET | /inventory/transfers/products | @products (JSON) | — | 1407 |
| 50 | POST | /inventory/transfers | @store | `enterprise_transfers` | 1408 |
| 51 | GET | /inventory/transfers/{id} | @show | — | 1409 |
| 52 | POST | …/{id}/approve | @approve | `enterprise_transfers` | 1411 |
| 53 | POST | …/{id}/reject | @reject | — | 1413 |
| 54 | POST | …/{id}/prepare | @prepare | `enterprise_transfers` | 1415 |
| 55 | POST | …/{id}/dispatch | @send | `enterprise_transfers` | 1417 |
| 56 | POST | …/{id}/receive | @receive | — | 1419 |
| 57 | POST | …/{id}/resolve | @resolve | — | 1421 |
| 58 | POST | …/{id}/cancel | @cancel | — | 1423 |
| 59 | GET | /inventory/supply | SupplyRequestController@index | — | 1425 |
| 60 | POST | /inventory/supply | @store | `enterprise_replenishment` | 1426 |
| 61 | GET | /inventory/supply/{id} | @show | — | 1427 |
| 62 | POST | …/{id}/approve | @approve | `enterprise_replenishment` | 1429 |
| 63 | POST | …/{id}/reject | @reject | — | 1431 |
| 64 | POST | …/{id}/cancel | @cancel | — | 1433 |

### ز) إشعارات الاستلام (GRN) — 6 مسارات

| # | الطريقة | المسار | المتحكّم@الإجراء | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 65 | GET | /inventory/receipts | GoodsReceiptNoteController@index | `receipt.view` | 1356 |
| 66 | GET | /inventory/receipts/{id}/pdf | DocumentPrintController@grn | — | 1357 |
| 67 | POST | /inventory/receipts/{id}/approve | PurchaseOrderController@approveReceipt | `receipt.approve` | 1378 |
| 68 | POST | /inventory/receipts/{id}/reject | PurchaseOrderController@rejectReceipt | `receipt.reject` | 1380 |
| 69 | GET | /inventory/receipts/{id}/attachment | FinancialAttachmentController@receipt | لم يُقرأ المتحكّم | 1388 |
| 70 | GET | /inventory/receipts/{id} | GoodsReceiptNoteController@show | `receipt.view` | 1395 |

### ح) الاستيراد والتراجع — 6 مسارات

| # | الطريقة | المسار | الإجراء (ProductImportExportController) | حراسة إضافيّة | web.php |
|---|---|---|---|---|---|
| 71 | POST | /products/import | @upload | — | 987 |
| 72 | GET | /products/import/preview | @preview | — | 988 |
| 73 | POST | /products/import/remap | @remap | — | 989 |
| 74 | POST | /products/import/undo | @undo | `stock.adjust` إن حرّكت الدفعة كمّيّات | 990 |
| 75 | POST | /products/import/confirm | @confirm | حدّ الباقة؛ `stock.adjust` إن غيّر الملفّ كمّيّة صنف قائم | 991 |
| 76 | POST | /products/import/cancel | @cancel | — | 992 |

### ط) الصور — 7 مسارات

| # | الطريقة | المسار | المتحكّم@الإجراء | web.php |
|---|---|---|---|---|
| 77 | POST | /products/{id}/images | ProductImageController@store | 1069 |
| 78 | PUT | /products/{id}/images/order | @order | 1070 |
| 79 | POST | /products/{id}/images/{imageId}/main | @promote | 1071 |
| 80 | DELETE | /products/{id}/images/{imageId} | @destroy | 1072 |
| 81 | DELETE | /products/{id}/image | @destroyMain | 1073 |
| 82 | POST | /products/categories/{category}/card-image | CatalogQuickAddController@categoryCardImage | 1101 |
| 83 | DELETE | /products/categories/{category}/card-image | @clearCategoryCardImage | 1103 |

### ي) التصدير — 6 مسارات (كلّها تحت `export.tenant`)

| # | الطريقة | المسار | المتحكّم@الإجراء | web.php |
|---|---|---|---|---|
| 84 | GET | /products/xlsx | ReportExportController@productsXlsx | 980 |
| 85 | GET | /products/export-pdf | PdfController@productsReport | 981 |
| 86 | GET | /products/export/xlsx | ProductImportExportController@exportXlsx | 985 |
| 87 | GET | /products/export/pdf | ProductImportExportController@exportPdf | 986 |
| 88 | GET | /inventory/xlsx | ReportExportController@inventoryXlsx | 1321 |
| 89 | GET | /inventory/export-pdf | PdfController@inventoryReport | 1322 |

### ك) مكوّنات البوتيك في الباقة — مساران (يُنقلان مع قسم البوتيك)

| # | الطريقة | المسار | المتحكّم@الإجراء | web.php |
|---|---|---|---|---|
| 90 | POST | /products/{id}/boutique-parts | BoutiquePartsController@store | 1133 |
| 91 | DELETE | /products/{id}/boutique-parts/{kind}/{part} | @destroy | 1134 |

**التحقّق من العدّ:** 9 + 10 + 19 + 3 + 6 + 17 + 6 + 6 + 7 + 6 + 2 = 91.

### مسارات مجاورة لا تُعدّ في القسم

- المواسم (13 مسارًا `seasons.*`، `web.php:1001-1014`) والبوتيكات (23 مسارًا `boutiques.*`، `web.php:1024-1050`): تحت `/products/` لكنّها في أقسامها بالمصفوفة.
- `admin.export.products` و`admin.export.inventory` بصيغة CSV (`web.php:2365` و`2371`): مع التقارير والتصدير.
- تقارير `reports.products`، `reports.inventory`، `reports.stocktake`، `reports.transfers`، `reports.waste`، `reports.costs` (`web.php:2408-2450`).
- `settings.trash` (`web.php:2504`) و`pos.stock-feed` (`web.php:2582`).
- المهمّة المجدولة `alerts:low-stock` يوميًّا 08:00 (`routes/console.php:163`).

**لم أجد** مسارًا لطباعة ملصقات الباركود، ولا جدول «رفوف»، ولا جدول وحدات قياس للصنف. «الرفّ» في الكود تعبير عن صفّ الصنف نفسه. تحويل الوحدات موجود في المشتريات وحدها (`units_per_purchase_unit` على سطر الاستلام).

---

## 2) الجداول والقيود والاعتمادات

### 2.1 الجداول ومن يكتبها

| الجدول | يكتبه (من هذا القسم) | يقرؤه |
|---|---|---|
| `products` (حذف ناعم) | الإنشاء، التعديل، السريع، النسخ، الجماعيّ، التفعيل، حال الموقع، الاستيراد والتراجع، الاستعادة والمحو، وكلّ باب مخزون (`quantity`)، واعتماد الاستلام (`cost`) | كلّ الشاشات |
| `branch_stocks` (فريد `branch_id, product_id`) | كلّ باب يحرّك كمّيّة؛ يُمحى عند المحو النهائيّ وعند التراجع عن صنف مستورَد | الجرد، التعديلات، التحويل، قائمة المخزون |
| `inventory_movements` (`quantity` نصّ بإشارة، و`product_id` بلا مفتاح أجنبيّ) | كلّ باب مخزون | صفحة المنتج، التقارير، تحليل الهالك |
| `stock_adjustments` (`product_id` بحذف متسلسل) | شاشة التعديلات، الجرد الفوريّ، الجرد المعتمد | شاشة التعديلات، تقرير الهالك |
| `stock_counts`، `stock_count_lines`، `stock_count_covered_invoices` | الجرد المعتمد | شاشته، `InvoiceStock` |
| `branch_transfers`، `branch_transfer_lines`، `branch_operation_events` | التحويل | شاشاته، «قيد النقل» في قائمة المخزون |
| `branch_supply_requests` وسطورها | التزويد (واعتماده يُنشئ سندات تحويل) | شاشاته |
| `goods_receipt_notes` وسطورها، `purchase_orders`، `purchase_order_items` | اعتماد الاستلام ورفضه | شاشات الاستلام |
| `categories` | الأقسام، الاستيراد (ينشئ أقسامًا جديدة) | النماذج والقوائم |
| `product_variants` (حذف ناعم)، `recipe_items`، `addons`، `product_addons` | التركيب، ومسوّدة التركيب داخل إنشاء المنتج، والنسخ | نموذج المنتج، الصندوق |
| `product_images` + ملفّات القرص | الصور، الإنشاء، النسخ، المحو | النماذج، المتجر الإلكترونيّ |
| `import_batches` (`payload` JSON) | تأكيد الاستيراد، التراجع | قائمة المنتجات (`lastImport`) |
| `journal_entries`، `journal_lines`، `accounts` | عبر `Ledger::post` (2.3) | — |
| `expenses` | `StockLosses::expense` (`app/Support/StockLosses.php:180-199`) | — |
| `settings` | `addonsDisplay` | — |
| `activity_logs` | كلّ إجراء كتابة تقريبًا | سلّة المحذوفات («من حذف») |
| جلسة Laravel (`product_import`) | رفع الملفّ وإعادة الإسناد والإلغاء (`app/Support/ImportSession.php:21-45`) | المعاينة والتأكيد |

المصادر: `database/migrations/2026_07_18_000010_create_abadpos_tables.php:72-90` و`167-177`، `2026_07_22_000030_create_branch_stocks.php:18`، `2026_08_14_100200_purchasing_inventory_marketing.php:69-82`.

### 2.2 التكلفة

- **الطريقة:** متوسّط مرجّح متحرّك، يُحدَّث عند اعتماد الاستلام فقط (`app/Support/GoodsReceipts.php:516-533`).
  - المعادلة: إن كان الرصيد قبل الاستلام أكبر من صفر فالتكلفة = `(الرصيد × التكلفة + الكمّيّة × تكلفة السطر) ÷ (الرصيد + الكمّيّة)`، وإلّا تكلفة السطر. ثمّ `round(…, 3)`.
  - «الرصيد» هنا إجماليّ الشركة لا رصيد الفرع.
- **تحويل وحدة الشراء:** الكمّيّة = `(int) round(qty × per)`، والتكلفة = `round(cost ÷ per, 3)` (`GoodsReceipts.php:279-290`).
- **التعديل اليدويّ:** نموذج المنتج والاستيراد يكتبان `cost` فوق القديم مباشرةً بلا قيد إعادة تقييم.
- **اللقطات:**
  - `stock_adjustments.cost_at_time`.
  - `branch_transfer_lines.unit_cost` عند الإرسال (`BranchTransfers.php:464-467`).
  - `inventory_movements.unit_cost` للحركات ذات المصدر فقط (`app/Support/StockLedger.php:133-139`).
- **تكلفة الوصفة:** `round(Σ الكمّيّة الفعليّة × تكلفة المكوّن, 3)` (`app/Support/Recipe.php:63-77`).

### 2.3 القيود التي تكتبها أبواب القسم

| الباب | القيد | المرجع |
|---|---|---|
| رصيد افتتاحيّ (إنشاء صنف أو استيراد صنف جديد) | مدين `inventory` / دائن `capital`، بقيمة `round(الكمّيّة × التكلفة, 3)`، ومصدره صفّ الحركة | `StockLedger.php:246-268` |
| تعديل يدويّ (نموذج المنتج، السريع، استيراد صنف قائم، التراجع) — نقص | مدين `other_expenses` / دائن `inventory`، مع صفّ مصروف بطريقة «قيد داخلي» ومرجع `SHR-…` | `StockLedger.php:271-284`، `StockLosses.php:133-178` |
| تعديل يدويّ — زيادة | مدين `inventory` / دائن `cogs`، بلا مصروف | `StockLosses.php:161-165` |
| شاشة التعديلات | الوصفة نفسها، بتاريخ `adjusted_at` الذي يدخله المستخدم، ونوع المصروف = السبب | `StockAdjustmentController.php:313-338` |
| الجرد الفوريّ | قيد واحد مجمَّع للنقص وآخر للزيادة، بلا مصدر | `InventoryController.php:279-300` |
| قطعة بوتيك (أمانة) ناقصة | إن تحمّلها المحلّ: مدين `stock_loss` / دائن `boutique_payable` مع مصروف «فقد قطعة أمانة»؛ وإلّا لا قيد | `StockLosses.php:70-122` |
| الجرد المعتمد | خمسة قيود محتملة: تكلفة مبيعات غير مسجّلة (cogs/inventory)، فاقد (stock_loss/inventory مع مصروف)، زيادة (inventory/stock_loss)، افتتاحيّ (inventory/`opening_balance_equity`)، مشتريات قُيّدت مصروفًا (inventory/other_expenses) | `app/Support/StockCounts.php:285-308` |
| تسوية فرق تحويل «فُقد» | مدين `other_expenses` / دائن `inventory` بقيمة `unit_cost × الكمّيّة`، على الفرع المصدر، مع مصروف «فقد أثناء النقل» | `BranchTransfers.php:556-573` |
| اعتماد استلام | مدين `inventory` / دائن `goods_received_not_invoiced` | `GoodsReceipts.php:314-332` |

**لا قيد لها:** إرسال التحويل واستلامه، `POST /inventory/movements`، حذف المنتج ومحوه.

كلّ قيد يمرّ بـ`Ledger::post`، وهو يقفل صفّ المتجر ثمّ يسأل `BooksPeriod::assertOpen` (`app/Support/Ledger.php:413-414`، `app/Support/BooksPeriod.php:111-123`). الرفض استثناء `ClosedPeriod`، وهو يرث `LedgerRefused` الذي يرث `RuntimeException`.

### 2.4 الاعتمادات على أقسام أخرى

- **المبيعات والصندوق:** `StockLedger::move` يستدعيه الصندوق وتصحيح الطلب والمتجر الإلكترونيّ وفواتير العملاء. الجزء البسيط منه منقول مكرّرًا في `node-migration/server/app/t3/sale.ts:569-581` و`t3c/cancel.ts:100-114`.
- **المشتريات:** إشعارات الاستلام تُنشأ هناك، واعتمادها هنا، ومعه متوسّط التكلفة.
- **البوتيك:** `boutique_id` على الصنف، `StockLosses::consigned`، `BoutiqueHistory`، `BoutiqueAccess::products`، ومسارا `boutique-parts`.
- **فواتير العملاء:** الجرد المعتمد يقرأ الفواتير غير المحسوم مخزونها (`StockCounts.php:437-470`)، وسياسة `InvoiceStock`.
- **الفروع:** الفرع النشط من الجلسة `current_branch` أو أوّل فرع (`app/Support/Demo.php:372-405`)، وإسناد الموظّف إلى الفروع (`worksAt`).
- **الباقات:** `PlanLimits` (`app/Support/PlanLimits.php`) و`PlanFeatures`. المصفوفة تقول إنّ محرّك الباقات «لم يُنقل».
- **المتجر الإلكترونيّ:** `published`، `website_sold_out`، بطاقات الأقسام، `GiftCardProduct::forSave`.
- **المعجم:** `Lexicon::fill` يملأ الاسم الإنجليزيّ للأقسام والمقاسات (`CatalogQuickAddController.php:58` و`98`، `ProductCompositionController.php:58` و`86`).
- **أساس مشترك لم يبدأ:** التخزين والصور (WebP وبصمات الصور)، PDF، Excel، المهامّ المجدولة.

---

## 3) قواعد العمل التي تحتاج تطابقًا تامًّا

### 3.1 الثابت الأساسيّ وترتيب الأقفال

- **الثابت:** `products.quantity` = مجموع `branch_stocks` للصنف.
  - صنف بلا صفوف فروع يُعدّ رصيده كلّه في أوّل فرع (`app/Models/BranchStock.php:119-134`).
  - `ensureAllocated` ينشئ صفّ الفرع الأوّل قبل أوّل حركة (`BranchStock.php:37-72`).
- **الترتيب المعتمد:** صفوف الأصناف بترتيب الرقم ← (الكوبون) ← صفّ المتجر ← المستند ← العميل (`StockLedger.php:26-64`).
- **الأبواب الملتزمة به:** الجرد الفوريّ (`InventoryController.php:125-127`)، التعديلات (`StockAdjustmentController.php:217-218`)، الاستيراد والتراجع (`ProductImportExportController.php:421-422` و`599-600`)، الجرد المعتمد (`StockCounts.php:195-200`)، اعتماد الاستلام (`GoodsReceipts.php:219-223`).
- **أبواب تقفل بترتيب آخر، ويُنقل ترتيبها كما هو:**
  - تعديل المنتج والتعديل السريع: صفّ الصنف ثمّ المتجر (`ProductController.php:603-610` و`753-755`).
  - إنشاء المنتج: المتجر أوّلًا، إذ لا صنف بعد (`ProductController.php:435`).
  - مراحل التحويل: المستند ← الأصناف ← المتجر عند «فُقد» (`BranchTransfers.php:652-663` و`716-722`).
  - التنفيذ المباشر للتحويل: الأصناف ← المتجر ← المستند (`BranchTransfers.php:280-290`).
- **الأرقام المتسلسلة تحت قفل المتجر:**
  - `SA-` من آخر صفّ بالمعرّف لا من أكبر رقم (`app/Models/StockAdjustment.php:55-61`).
  - `TRF-` من الأكبر بين `branch_transfers` و`stock_transfers` القديم (`BranchTransfers.php:804-812`).
  - `SUP-` (`app/Support/BranchSupply.php:318-324`).
  - لا فهرس فريد على `SA-` بحسب تعليق `InventoryController.php:119-124`.

### 3.2 الرصيد السالب

| الباب | السياسة | المرجع |
|---|---|---|
| البيع | يُفحص رصيد الفرع قبل الخصم (منقول في T3) | `app/Support/Stock.php` |
| التعديلات، `movements`، إرسال التحويل | خصم مشروط في القاعدة: `quantity >= المقدار`، وإلّا رفض برسالة | `BranchStock.php:94-107` |
| الجرد الفوريّ بوضع «معدوم» | لا قصّ؛ يُسمح بالسالب عمدًا | `InventoryController.php:149-156` |
| `StockLedger::move` | لا يفحص | `StockLedger.php:76-141` |
| نموذج المنتج والسريع والاستيراد | الإجماليّ `min:0`، لكنّ الفرق يذهب للفرع النشط بلا فحص (الملاحظة 4) | `ProductController.php:631-634` |

### 3.3 المنتج

- **الفرادة:** SKU والباركود فريدان داخل المتجر بين غير المحذوفين، في التحقّق لا في القاعدة (`ProductController.php:300-301`).
- **التوليد التلقائيّ:**
  - SKU = بادئة + `-` + خمسة أرقام عشوائيّة. البادئة: الأكثر تكرارًا في آخر 50 رمزًا، ثمّ حروف الاسم اللاتينيّ، ثمّ `SKU` (`ProductController.php:129-220`).
  - الباركود = `628` + عشرة أرقام عشوائيّة، بلا خانة تحقّق EAN (`ProductController.php:223-230`).
- **الافتراضات عند الإنشاء:** `cost=0`، `alert_qty=10`، `tax=null` (اتبع نسبة المتجر)، `discount=0`، `tracks_stock=true`، `active/published/pos_enabled=true`، `description_web_enabled=true`، `description_pos_enabled=false` (`ProductController.php:353-389`).
- **صنف غير مرتبط بالمخزون:** كمّيّته صفر، لا تتحرّك ولا تُقيَّد (`ProductController.php:362`، `StockLedger.php:112-114`). عند التعديل تبقى كمّيّته القديمة (`ProductController.php:619-621`).
- **حال المخزون:** `<=0` «نفد المخزون»، أقلّ من حدّ التنبيه «منخفض»، وإلّا «متوفر»، وغير المرتبط «غير مرتبط بالمخزون» (`app/Models/Product.php:149-154` و`223-230`).
- **السعر:** `sellingPrice = round(price × (1 − discount/100), 3)`؛ الجماعيّ: `max(0, round(price × (1 + percent/100), 3))` بنسبة بين −90 و900 (`Product.php:174-177`، `ProductController.php:808` و`833`).
- **الحذف:**
  - ناعم. صنف له رصيد يُردّ بتحذير وزرّ تأكيد `ack_stock`، وفي الجماعيّ تُتخطّى الأصناف ذات الرصيد (`ProductController.php:838-870`، `935-947`، `998-1029`).
  - الاستعادة تُرفض عند تعارض الرمز أو بلوغ حدّ الباقة (`TrashController.php:347-352` و`386-400`).
  - المحو النهائيّ يحذف ملفّات الصور وصفوف `branch_stocks` (`TrashController.php:467-521`).
  - نافذة السلّة 90 يومًا (`TrashController.php:49`).
- **حدّ الباقة:** يعدّ غير المحذوفين فقط (`PlanLimits.php:55`). يُفرض في الإنشاء والنسخ والاستعادة والاستيراد.
- **النسخ:** اسم + « — نسخة»، رمز وباركود جديدان، كمّيّة صفر، تُنسخ المقاسات والوصفة وروابط الإضافات والصورة الرئيسيّة (`ProductController.php:656-728`).

### 3.4 المقاسات والوصفة والإضافات

- **المقاس:** سعر ورمز وباركود فقط، بلا مخزون مستقلّ، وحذفه ناعم (`app/Models/ProductVariant.php:16-26`).
- **اختيار الوصفة:** وصفة المقاس إن وُجدت، وإلّا وصفة المنتج (`Recipe.php:34-46`).
- **الكمّيّة الفعليّة:** `round(quantity × (1 + wastage/100), 4)` (`app/Models/RecipeItem.php:39-42`).
- **الوحدات المخصومة:** `ceil(round(consumed, 4))` (`Recipe.php:131-134`).
- **قيود الوصفة:** لا يكون المنتج مكوّن نفسه، ولا يكون المكوّن ذا وصفة، ومكوّن مكرّر تُجمع كمّيّته (`ProductCompositionController.php:134-161`).
- **التحويل:** لا يُنقل صنف له وصفة ولا صنف غير مرتبط بالمخزون (`BranchTransfers.php:772-777`).
- **الإضافة:**
  - النطاق: عامّ، أو منتجات محدّدة، أو خاصّ بمنتج قديم.
  - الاسم فريد داخل المتجر والمالك.
  - `inventory_quantity` الفارغة تعني 1.
  - قطعة البوتيك عدد صحيح (`CatalogQuickAddController.php:384-427` و`520-535`، `app/Support/AddonStock.php:26-35`).
- **مسوّدة التركيب** تُكتب داخل معاملة إنشاء المنتج (`ProductCompositionController.php:519-625`).

### 3.5 الجرد والتعديلات

- **الجرد الفوريّ:**
  - الفرق = المعدود − دفتر الفرع؛ وفي وضع «معدوم» = −المعدود.
  - كلّ فرق يصير صفّ `stock_adjustments` وحركة «تسوية جرد».
  - السبب: «تلف» للمعدوم، «فاقد جرد» للنقص، «جرد» للزيادة.
  - المجاميع تُجمع أعدادًا عائمة: `shortage += abs(delta) × cost` (`InventoryController.php:129-256`).
- **التعديلات:**
  - الأسباب خمسة: تلف، فقد، جرد، إهداء، تصحيح (`StockAdjustment.php:25`).
  - «تلف» و«فقد» يفرضان إشارة سالبة (`app/Support/Waste.php:29` و`76-79`).
  - القيمة = `round(abs(delta) × round(cost, 3), 3)` (`StockAdjustmentController.php:204-207`).
- **`POST /inventory/movements`:** «تعديل يدوي» يجعل رصيد الفرع يساوي الرقم، «إضافة كمية» و«مرتجع» زيادة، وأيّ نوع آخر خصم (`InventoryController.php:358-362`).
- **الجرد المعتمد:**
  - مهلة 72 ساعة (`StockCounts.php:33`).
  - يُشترط عدّ كلّ صنف له رصيد في الفرع (`StockCounts.php:323-332`).
  - لكلّ فرق سبب من قائمة مغلقة بحسب نوع الصنف واتّجاه الفرق (`StockCounts.php:358-413`).
  - سقف للرصيد الافتتاحيّ (`StockCounts.php:416-428`).
  - تغطية «تكلفة مبيعات غير مسجّلة» من فواتير محدّدة (`StockCounts.php:254-267`).

### 3.6 التحويل والتزويد

- **الحالات:** بانتظار الموافقة ← معتمد ← قيد التحضير ← قيد النقل ← مستلَم أو فرق، مع رفض وإلغاء.
- المخزون يخرج عند الإرسال فقط ويدخل عند الاستلام فقط (`BranchTransfers.php:422-526`).
- **قواعد الفاعل:**
  - صاحب الطلب لا يعتمد طلبه إلّا صاحب النشاط بتأكيد صريح `self_approve` (`BranchTransfers.php:184` و`357-360`).
  - التنفيذ المباشر `execute` لصاحب النشاط (`BranchTransferController.php:104`).
- **تسوية الفرق:** فُقد، أُعيد إلى المصدر، أو وصل متأخّرًا، ولا تتجاوز المعلّق (`BranchTransfers.php:538-593`).
- **منع التكرار:** `client_key` حتّى 64 حرفًا يعيد السند القائم (`BranchTransfers.php:303-305`، `BranchSupply.php:138-140`).
- **قفل الباقة** على ما ينشئ عملًا جديدًا فقط؛ ما أُرسل قبل تخفيض الباقة يُستلم بعده (`CheckPlanFeature.php:141-160`).

### 3.7 الاستيراد والتراجع

- **الحدود:** الصيغ csv و xls و xlsx و xlsm، حتّى 5 ميغابايت و2000 صفّ (`ProductImportExportController.php:48` و`55` و`179`).
- **مطابقة الصنف القائم:** بـSKU، ثمّ الباركود، ثمّ الاسم إن خلا الصفّ منهما (`ProductImportExportController.php:836-838`).
- **«ما لم يُذكر لا يُمسّ»:** عمود غير مسنَد أو خانة فارغة لا تغيّر الصنف القائم (`ProductImportExportController.php:492-504`).
- **سعر شامل الضريبة:** `round(gross ÷ (1 + rate/100), 3)` (`ProductImportExportController.php:770-773`).
- **الكمّيّات:** لفرع واحد مختار، أو أعمدة بأسماء الفروع (`ProductImportExportController.php:714-724` و`917-924`).
- **صنف جديد من الملفّ** لا يأخذ رمزًا ولا باركودًا مولَّدًا (`ProductImportExportController.php:446-447`).
- **التراجع:**
  - لآخر دفعة غير متراجَع عنها فقط.
  - يردّ الحقول والكمّيّات بالفرق.
  - يحذف الأصناف المنشأة حذفًا نهائيًّا، إلّا ما بيع منها.
  - يحذف الأقسام المنشأة إن خلت (`ProductImportExportController.php:574-676`).

### 3.8 العزل والصلاحيّات

- كلّ استعلام مقيَّد بـ`business_id` من المستخدم، أو `Demo::bid()` للحساب التجريبيّ.
- جلسات الدعم (`impersonator_id`) تُردّ 501 كما في T3.
- **عزل الفرع:** التحويل والتزويد يقيّدان الرؤية والفعل بفروع الموظّف (`BranchTransfers.php:76-133`). شاشات الجرد والتعديلات تقبل أيّ فرع من المتجر.
- **قواعد التحقّق من المعرّفات الأجنبيّة** مقيَّدة بالمتجر: القسم، البوتيك، المكوّن، الإضافة (`ProductController.php:63-94`).

---

## 4) المراحل المقترحة

**الطريقة في كلّ مرحلة** هي طريقة T3C نفسها (`node-migration/t3c/lib.mjs:118`): الطلب على Laravel، لقطة أثره في القاعدة كلّها، ردّه، الطلب نفسه على AdonisJS، ثمّ مقارنة صفّ بصفّ والردّ والوميض، ثمّ تقارير PHP على الحالتين.

**مجموعات الاختبار:**
- **(م) المقارنة.**
- **(و) متّجهات المرجع من PHP.**
- **(ت) التزامن.**
- **(ع) العزل** بين المتاجر والفروع والصلاحيّات.
- **(ك) منع التكرار.**
- **(ط) الطفرات:** خطأ متعمَّد في نسخة Node يجب أن تكتشفه الاختبارات.

### T5-0 — الأساس المشترك للقسم (حجم: M، بلا مسارات)

- **ما يُبنى:**
  - `server/app/t5/stock.ts`: `lockShelves`، `ensureAllocated`، `adjust`، `draw`، `books`، `move`، `note`.
  - `stock_losses.ts`.
  - قراءة `PlanLimits` و`PlanFeatures`.
  - محاكاة قواعد التحقّق ورسائلها، وتوحيد الأرقام.
  - استخراج كود رصيد الفروع المكرّر من `sale.ts` و`cancel.ts` إلى المكتبة.
- **البذور:** متجران، ثلاثة فروع، وأصناف من كلّ نوع: مرتبط، غير مرتبط، بلا صفوف فروع، بتكلفة صفر، بمقاسات، بوصفة، بوتيك.
- **المرجع:** ثوابت الأنواع والرسائل العربيّة، ومتّجهات `round`/`ceil` للتكلفة والوصفة والمتوسّط المرجّح والسعر شامل الضريبة.
- **القبول:** إعادة T3 و T3B و T3C و T3D بلا فرق بعد الاستخراج، وتطابق كلّ المتّجهات.

### T5A — القراءة (حجم: M، 9 مسارات: 1–9)

- **(م)** خصائص Inertia حرفًا بحرف لكلّ صفحة، مع المرشّحات والترتيب والترقيم والبحث.
- **(و)** قيمة المخزون وحالاته من `Demo::inventory()`.
- **(ع)** متجر آخر، موظّف بلا قسم، موظّف بلا `stock.adjust` (`mayAdjustStock=false`).
- **(ط)** تبديل رصيد الفرع بالإجماليّ؛ إسقاط استثناء البوتيك من القيمة.
- **يبقى 501:** أيّ خاصيّة مصدرها قسم غير منقول إن تعذّر توليدها، مثل `boutiqueParts` و`addonBoutiqueLinks` لمتجر يؤوي بوتيكات.
- **انتباه:** `stockFeed.updated_at` وقت حيّ يُقنَّع. و`GET /inventory/adjustments` قد يكتب حسابات (الملاحظة 8).

### T5B — المنتج بلا ملفّات (حجم: L، 10 مسارات: 10–19)

- **(م)** مصفوفة الحقول والافتراضات، وكمّيّة افتتاحيّة بتكلفة وبلا تكلفة، وتعديل الكمّيّة صعودًا ونزولًا، والتعديل السريع، والحذف برصيد وبلا رصيد وبالتأكيد، والجماعيّ بأفعاله الخمسة، والاستعادة والمحو.
- **(و)** قيد الرصيد الافتتاحيّ وقيد التعديل اليدويّ بالبيسة، وميزان المراجعة بعد كلّ حالة.
- **(ت)** تعديلان على صنف واحد؛ تعديل مع بيع من الصندوق؛ إنشاءان متزامنان.
- **(ع)** قسم أو بوتيك من متجر آخر؛ حدّ الباقة؛ بلا `stock.adjust`؛ فترة مقفلة.
- **(ك)** إعادة إرسال الحفظ بلا تغيير لا تكتب حركة.
- **(ط)** قلب إشارة الفرق؛ قيد افتتاحيّ على حساب خاطئ؛ إسقاط `ensureAllocated`؛ تقريب التكلفة إلى خانتين.
- **يبقى 501:** طلب يحمل صورًا، أو `composition`، أو `boutique_id`، أو كرت هديّة، إلى أن تُنقل مراحلها. والنسخ لصنف له صورة.
- **قرار مطلوب قبل البدء:** طريقة مقارنة الرمز والباركود العشوائيَّين (الملاحظة 9).

### T5C — الأقسام والمقاسات والوصفة والإضافات (حجم: M، 19 مسارًا: 20–38)

- **(م)** كلّ مسار بحالات القبول والرفض؛ مسوّدة التركيب داخل إنشاء المنتج؛ النسخ بتركيبه.
- **(و)** `Recipe::unitCost` و`effectiveQuantity` و`units`، والهامش في `payload`، و`Lexicon::fill`.
- **(ت)** `syncAddons` متزامنان؛ إضافة مكوّن مكرّر من يدين.
- **(ع)** مكوّن أو إضافة من متجر آخر؛ `addonsDisplay` لغير المالك.
- **(ط)** إسقاط نسبة الهالك؛ `floor` بدل `ceil`؛ السماح بمكوّن له وصفة.
- **يبقى 501:** ربط إضافة أو مكوّن بقطعة بوتيك.
- بعدها يُرفع من `sale.ts` رفض «variants present» و«recipes present» في تجربة صندوق مستقلّة، لا ضمن هذه المرحلة.

### T5D — التسويات الفوريّة (حجم: L، 3 مسارات: 39–41)

- **(م)** الجرد بوضعيه على فرع وعلى عدّة فروع، وصنف بلا صفوف فروع، وفروق موجبة وسالبة ومختلطة؛ التعديلات بالأسباب الخمسة وبتواريخ مختلفة؛ `movements` بأنواعه.
- **(و)** مجاميع النقص والزيادة بالحساب العائم نفسه وبترتيب الجمع نفسه؛ تقرير الهالك (`Waste`)؛ ميزان المراجعة؛ رصيد حساب المخزون.
- **(ت)** جردان متزامنان (أرقام `SA-` لا تتكرّر)؛ جرد مع بيع؛ تعديلان على صنف واحد.
- **(ع)** فرع من متجر آخر؛ بلا `stock.count` أو `stock.adjust`؛ فترة مقفلة بتاريخ `adjusted_at` قديم.
- **(ك)** إعادة الجرد نفسه لا تكتب شيئًا.
- **(ط)** قلب إشارة «تلف»؛ قيد الزيادة على الإيراد؛ قصّ السالب؛ تقريب كلّ سطر بدل المجموع؛ إسقاط صفّ المصروف.
- **يبقى 501:** أصناف البوتيك، إلى أن يُنقل قسم البوتيك.
- **قرارات مطلوبة قبل البدء:** الملاحظات 1 و2 و3.

### T5E — الجرد المعتمد (حجم: L، 6 مسارات: 42–47)

- **الاعتماد:** نقل قراءة `AccountingPolicies` و`InvoiceStock`، وفواتير العملاء.
- **(م)** البدء، حفظ السطور، الإلغاء، الاعتماد بكلّ سبب، الاعتماد الفارغ، 404 والسياسة غير متاحة.
- **(و)** القيود الخمسة، وجدول الفواتير المغطّاة، وسقف الافتتاحيّ.
- **(ت)** اعتماد مع إصدار فاتورة (`AStockCountApprovedAtTheSameTimeAsInvoiceWorkSettlesOnceTest`).
- **(ع)** `stock.countApprove`.
- **(ط)** تبديل حسابي الفاقد والزيادة؛ تجاوز سقف الافتتاحيّ؛ إسقاط شرط اكتمال العدّ.
- **قرار مطلوب:** هل السياسة متاحة لأيّ متجر في الإنتاج؟ إن لم تكن، تُختصر المرحلة إلى تطابق 404 وتؤجَّل البقيّة (حجم S).

### T5F — التحويل والتزويد (حجم: L، 17 مسارًا: 48–64)

- **(م)** الدورة كاملة، التنفيذ المباشر، الاستلام الناقص، التسويات الثلاث، الرفض والإلغاء في كلّ حالة، وطلب تزويد يُنشئ سندات.
- **(و)** «قيد النقل» كمّيّةً وقيمةً، وقيد الفقد، وتقرير التحويلات.
- **(ت)** يدان على مرحلة واحدة (`TwoHandsOnOneTransferMoveTheStockOnceTest`)؛ إرسال مع بيع.
- **(ع)** فرع غير مسنَد؛ صاحب الطلب يعتمد طلبه؛ الباقة منخفضة (القراءة والاستلام يبقيان)؛ متجر آخر.
- **(ك)** `client_key` مكرّر يعيد السند نفسه.
- **(ط)** إخراج المخزون عند الاعتماد بدل الإرسال؛ إدخال المرسَل بدل المستلَم؛ قيد الفقد على الفرع المستلم؛ تجاوز المعلّق.
- **يبقى 501:** أصناف البوتيك في السند، إن ظهر فرق عند المقارنة.

### T5G — إشعارات الاستلام (حجم: M، 6 مسارات: 65–70)

- **الاعتماد:** يُنقل مع قسم المشتريات، أو بعده بإشعارات معلّقة مبذورة.
- **(م)** القائمة والصفحة، والاعتماد والرفض بحالاتهما.
- **(و)** المتوسّط المرجّح: رصيد صفر، رصيد سالب، وحدة شراء بكسور. وقيد `inventory / goods_received_not_invoiced`.
- **(ت)** اعتمادان متزامنان؛ اعتماد مع بيع.
- **(ع)** `receipt.view`، `receipt.approve`، `receipt.reject`.
- **(ط)** كتابة التكلفة فوق القديمة؛ حساب المتوسّط على رصيد الفرع؛ إسقاط تحويل الوحدة.
- **يبقى 501:** PDF والمرفق، حتّى أساس PDF والتخزين.

### T5H — الاستيراد والتراجع (حجم: L، 6 مسارات: 71–76)

- **الاعتماد:** قراءة جداول البيانات في Node، وكتابة مفتاح في جلسة Laravel (الملاحظتان 14 و15).
- **(م)** مجموعة ملفّات مرجعيّة: ترميزات، بلا ترويسة، أعمدة فروع، أرقام عربيّة، مكرّرات، قيم سالبة. ثمّ التأكيد والتراجع.
- **(و)** `analyze` على كلّ ملفّ: صفوفه وحالاته وملاحظاته.
- **(ت)** استيرادان متزامنان؛ استيراد مع تعديل صنف.
- **(ع)** جلسة مستخدم آخر لا تقرأ الملفّ؛ حدّ الباقة؛ بلا `stock.adjust`.
- **(ك)** تأكيد مرّتين؛ تراجع مرّتين.
- **(ط)** مسّ حقل غير مذكور؛ ردّ الكمّيّة بالرقم لا بالفرق؛ حذف صنف مستورَد بيع منه.
- **قرار مطلوب قبل البدء:** الملاحظة 5.

### T5I — الصور (حجم: M، 7 مسارات: 77–83، مع أجزاء الصور في 10 و12 و19)

- **الاعتماد:** أساس التخزين والصور (لم يبدأ).
- **(م)** الصفوف والمسارات والترتيب والسقف (5 صور، 4096 ك.ب، `app/Support/ProductImages.php:46-67`). الملفّات تُقارَن بالأبعاد والصيغة لا بالبايت.
- **(ت)** رفعان متزامنان عند السقف.
- **(ع)** صورة منتج من متجر آخر.
- **(ط)** تجاوز السقف؛ ترك ملفّ يتيم بعد فشل المعاملة.

### T5J — التصدير (حجم: M، 6 مسارات: 84–89)

- **الاعتماد:** أساس PDF و Excel، وحارس `export.tenant`.
- **(م)** خلايا الملفّ ونصّ PDF المستخرَج، لا البايتات. ورفض `expected_business_id` الخاطئ.
- **(و)** `ProductsList::export` و`InventoryList::export`.
- **(ع)** متجر آخر؛ حدّ صفوف PDF (`PdfRows::refuse`).

### مسارا `boutique-parts` (90–91)

يُنقلان مع قسم البوتيك ويبقيان 501.

### التسلسل

T5-0 ← T5A ← T5B ← T5C ← T5D ← T5F. والبقيّة عند توفّر ما تعتمد عليه:
- T5E بعد قرار السياسة.
- T5G مع المشتريات.
- T5H بعد قرار الجلسة.
- T5I و T5J بعد أساسيهما.

### معيار القبول العامّ لكلّ مرحلة

- صفر فروق في الصفوف والردود والوميض.
- تطابق تقارير PHP على الحالتين.
- نجاح مجموعات التزامن والعزل.
- كلّ طفرة مكتشَفة.
- كلّ مسار غير منقول يردّ 501 بلا كتابة.
- إعادة كلّ التجارب السابقة بلا فرق.

---

## 5) المخاطر والأسئلة المفتوحة

ما يلي ملاحظات على Laravel من قراءة الكود. **لا يُقترح إصلاح شيء منها في Laravel هنا.** نسخة Node تطابق السلوك كما هو إلى أن يقرّر المالك.

### أ) تحتاج قرارًا قبل بدء مرحلتها

1. **`POST /admin/inventory/movements` بلا قيد ولا شاشة تستدعيه.**
   - يحرّك الرصيد ويكتب حركة فقط: لا قيد في الدفتر، ولا صفّ تعديل، والنوع نصّ حرّ، ولا فحص `tracks_stock` (`InventoryController.php:317-413`).
   - لم أجد في `resources/js` من يستدعي `admin.inventory.store`.
   - **القرار:** يُنقل كما هو، أم يبقى 501 دائمًا؟

2. **الجرد الفوريّ يقرأ دفتر الفروع قبل المعاملة والأقفال.**
   - القراءة في `InventoryController.php:107`، والقفل في `117-127`.
   - بيع يقع بينهما يجعل الفرق محسوبًا على رصيد قديم.
   - **القرار:** موضع القراءة نفسه في Node (تطابق)، أم داخل القفل (فرق موثَّق)؟

3. **الفترة المقفلة في شاشة التعديلات تظهر خطأً على حقل الكمّيّة.**
   - `catch (RuntimeException)` يلتقط `ClosedPeriod` (`StockAdjustmentController.php:340-342`).
   - التكلفة تُقرأ قبل القفل (`StockAdjustmentController.php:206`).
   - الأبواب الأخرى (الجرد، نموذج المنتج، الاستيراد) لا تلتقط الرفض، فشكل ردّها عند فترة مقفلة يُرصد حيًّا قبل النقل.

4. **نموذج المنتج قد يجعل رصيد فرع سالبًا.**
   - الفرق كلّه يذهب للفرع النشط بلا فحص (`ProductController.php:631-634` و`768-771`؛ `BranchStock::adjust` لا يقصّ).
   - مثال: 10 في مسقط و5 في صلالة، والفرع النشط صلالة، والكمّيّة الجديدة 5 ⇒ صلالة −5.
   - قراءة كود، لم يُختبر.

5. **التراجع عن الاستيراد لا يعكس قيود الدفتر كاملةً.**
   - الأصناف المنشأة تُحذف نهائيًّا وقيد رصيدها الافتتاحيّ باقٍ (`ProductImportExportController.php:633-655`).
   - قيد التراجع عن صنف قائم يُحسب بالتكلفة بعد ردّها، لا بتكلفة يوم الاستيراد (`ProductImportExportController.php:615-629`).
   - في وضع أعمدة الفروع يُكتب الإجماليّ مجموعَ أعمدة الملفّ، فإن غاب فرع عن الملفّ قد يختلف الإجماليّ عن مجموع الفروع (`ProductImportExportController.php:513-540`).
   - كلّه قراءة كود.

6. **حذف صنف له رصيد ومحوه لا يكتبان قيدًا.**
   - المحو النهائيّ يحذف صفوف `stock_adjustments` بالتسلسل، وتبقى قيودها ومصروفاتها (`TrashController.php:516-520`، والهجرة `2026_08_14_100200…:73`).

### ب) تُطابَق كما هي وتوثَّق

7. صفحة المنتج تعرض حركاته بمطابقة **الاسم** لا المعرّف (`PageController.php:144-147`): صنفان باسم واحد تختلط حركاتهما، وصنف غُيّر اسمه يفقد تاريخه في الصفحة.
8. `GET /inventory/adjustments` ينادي `Ledger::ensureSystemAccounts` (`StockAdjustmentController.php:56`): قراءة قد تكتب.
9. قيم عشوائيّة: الرمز والباركود (`random_int`)، ومرجع المصروف `SHR-<وقت>-<100..999>` (`StockLosses.php:191`). الاقتراح: الاختبارات ترسل الرمز والباركود صريحَين، وحالة التوليد تُقارَن بالنمط، ومرجع `SHR-` يُقنَّع. والفرادة في التحقّق لا في القاعدة، فطلبان متزامنان قد يكرّران الرمز.
10. حدّ الباقة يُفحص قبل المعاملة وقبل قفل المتجر (`ProductController.php:354` ثمّ `428-435`؛ الاستيراد `372-383`): طلبان متزامنان قد يتجاوزان الحدّ.
11. الرصيد الافتتاحيّ من نموذج المنتج يُقيَّد على `capital`، ومن الجرد المعتمد على `opening_balance_equity` (`StockLedger.php:259-262`، `StockCounts.php:297-300`).
12. الإجراء الجماعيّ بلا معاملة: فشل في منتصفه يترك بعضه مطبَّقًا. و`boutique_id` يُتحقَّق منه ولا يستعمله أيّ فعل (`ProductController.php:806-871`).
13. `BranchStock::draw` بلا قيد `business_id`، و`ensureAllocated` يفحص وجود صفّ بالصنف وحده (`BranchStock.php:39` و`100-106`). الفرع يُتحقَّق منه قبل النداء، فلا ثغرة ظاهرة، ويُنقل الاستعلام كما هو.

### ج) مخاطر تقنيّة في النقل

14. **الجلسة:** الاستيراد يخزّن حتّى 2001 صفّ في جلسة Laravel، وقرار T4C أنّ Laravel مالك الجلسة. إمّا أن يكتب Node المفتاح بالصيغة نفسها عبر `server/app/t4/session_write.ts`، أو يبقى الاستيراد آخر ما يُنقل.
15. **قراءة الجداول:** PhpSpreadsheet مقابل مكتبة Node. الترميزات والتواريخ والخلايا المنسَّقة مصدر فروق. تلزم مجموعة ملفّات مرجعيّة ومقارنة ناتج `toArray` قبل أيّ منطق.
16. **الحساب العائم:** مجاميع الجرد والجرد المعتمد والاستلام تُجمع float ثمّ تُقرَّب. تُنقل بالترتيب نفسه ولا تُحوَّل إلى بيسة صحيحة، كقرار الكوبون في `node-migration/docs/LARAVEL-DIFFERENCES.md`.
17. **التحقّق ورسائله:** قواعد `numeric`، `integer`، `boolean`، `image`، `distinct`، `Rule::unique` و`exists` بقيودها، مع توحيد الأرقام، يجب أن تخرج بحقيبة الأخطاء نفسها. تُبنى مرّة في T5-0.
18. **الصور وPDF وExcel:** لا تطابق بايتيّ. المقارنة بالمحتوى.
19. **محرّك الباقات غير منقول:** T5B يحتاج `max_products` والاتّفاقات (`Agreement::limit`)، و T5F يحتاج `enterprise_*`. يُنقل الجزء اللازم في T5-0 بمتّجهات مرجعيّة.

---

## 6) الواجهة

- **تُعاد كما هي بلا نسخ:** الملفّات تحت `resources/js/Pages/Admin/{Products,Inventory,Addons}` موصولة بروابط رمزيّة إلى `node-migration/server/resources/js`.
- **الصفحات 16:**
  - `Products/`: `Index`، `Create`، `Edit`، `Show`، `ImportPreview`.
  - `Inventory/`: `Index`، `Stocktake`، `Adjustments`، `StockCount`، `Receipts`، `ReceiptShow`، `Transfers/Index`، `Transfers/Show`، `Supply/Index`، `Supply/Show`.
  - `Addons/Index`.
- **الأجزاء المشتركة:** `ProductForm`، `Gallery`، `AddonDialog`، `ProductAddonsPanel`، `QuickCell`، `BoutiqueParts`، وتبويبات `resources/js/Components/SectionTabs.tsx`.

### عقود الخصائص

| الصفحة | الخصائص | المصدر |
|---|---|---|
| Products/Index | `products, mayAdjustStock, pagination, categories, filters, boutiques, sorts, branches, currentBranchId, lastImport{file,added,updated,created_at,moves_stock}` | `ProductController.php:241-264` |
| Products/Create | `categories, composition, websiteStatus, boutiques, addonsDisplay, addonBoutiqueLinks, galleryMax, galleryLimits` | `PageController.php:93-112` |
| Products/Show | `product, stats[], movements, thumbs, description, descriptionEn` | `PageController.php:134-166` |
| Products/Edit | `product, mayAdjustStock, categories, description, descriptionEn, websiteStatus, composition, gallery, galleryMax, galleryLimits, boutiques, boutiqueId, boutiqueParts, addonsDisplay, addonBoutiqueLinks` | `PageController.php:177-219` |
| `composition` | `variants[], recipe{items,cost,price,margin,margin_pct}, components, addons, stock_items, products, addon_ids, legacy_addon_ids` | `ProductCompositionController.php:265-325` |
| Products/ImportPreview | `rows, counts, untouched, branchName, newCategories, file, mayAdjustStock, fileColumns, mapping, fields, options, hasHeader, branchColumns, branchNames, taxRate, truncated, sheets` | `ProductImportExportController.php:329-348` |
| Inventory/Index | `inventory, pagination, filters, sorts, summary{count,value}, inTransit, branches, currentBranchId` | `PageController.php:784-808` |
| صفّ `inventory` | `id, name, name_en, label, sku, qty, totalQty, min, status, cost, value, totalValue, tracked, consigned, updated, branches[]` | `app/Support/Demo.php:2931-2963` |
| Inventory/Stocktake | `items(+stock), branches, currentBranch` | `InventoryController.php:38-42` |
| Inventory/Adjustments | `adjustments, pagination, filters, period, sorts, reasons, branches, currentBranchId, products, summary{count,loss,gain}, today` | `StockAdjustmentController.php:83-144` |
| Inventory/StockCount | `branches, counts, products, missing, policyOn, mayCount, mayApprove, hours` | `InventoryController.php:427-440` |
| Transfers/Index | `transfers, pagination, filters, counts, inTransit, branches, employees, licensed, can{create,execute}` | `BranchTransferController.php:86-106` |
| Transfers/Show | `transfer{…stages, lines, events}, can{7 أفعال}, isOwner, isRequester` | `BranchTransferController.php:200-245` |
| Addons/Index | `addons, stockItems, products, boutiques, boutiqueLinks` | `AddonController.php:63-69` |

عقود `Supply/*` و`Receipts*` تُستخرج من متحكّمَيها عند بدء مرحلتيهما (`SupplyRequestController.php:69` و`118`، `GoodsReceiptNoteController.php`).

### عقود أخرى يجب أن تطابق

- **ردود JSON:** `stockFeed`، `websiteStatus`، الأقسام، الإضافات، `transfers.products`. ورفض الإضافة 422 بشكل `{message, errors{addon[]}}` (`AddonController.php:186-189`).
- **الوميض `toast`:** `{msg, type}`، ومعه `undo{url,label}` بعد الحذف و`confirm{url,method?,label,data?}` عند التحذير (`ProductController.php:882-907` و`1003-1028`).
- **وجهات التحويل:** الإنشاء ← القائمة، التعديل ← صفحة التعديل، النسخ ← تعديل النسخة.
- **أسماء مسارات Ziggy** نفسها.
- **الخصائص المشتركة:** 10 مفاتيح من 17 لم تُنقل بحسب المصفوفة. تُحصر التي تقرؤها هذه الصفحات (التنبيهات، الترجمة، `mayActions`) قبل T5A.

---

## 7) جدول المتابعة لمصفوفة التطابق

| # | المجموعة | مسارات | المرحلة | الحجم | يعتمد على | الحالة |
|---|---|---:|---|---|---|---|
| 0 | الأساس المشترك (مكتبة المخزون، الفاقد، الباقات، التحقّق، البذور) | — | T5-0 | M | T3D | **منجز (T5-0، 18,354 متّجهًا)** |
| 1 | قراءة شاشات المنتجات والمخزون والإضافات | 9 | T5A | M | T5-0، الخصائص المشتركة | **جزئيّ: 6 من 9 منقولة ومطابقة؛ create وshow وedit لم تبدأ** |
| 2 | المنتج: إنشاء وتعديل وسريع وجماعيّ ونسخ وحذف واستعادة ومحو | 10 | T5B | L | T5A، القرار 9 | لم يبدأ |
| 3 | الأقسام | 5 | T5C | S | T5B، المعجم | لم يبدأ |
| 4 | المقاسات والوصفة | 6 | T5C | M | T5B | لم يبدأ |
| 5 | الإضافات وربطها | 8 | T5C | M | T5B | لم يبدأ |
| 6 | الجرد الفوريّ والتعديلات وحركة المخزون | 3 | T5D | L | T5B، القرارات 1–3 | لم يبدأ |
| 7 | الجرد المعتمد | 6 | T5E | L (أو S) | T5D، فواتير العملاء، قرار السياسة | لم يبدأ |
| 8 | التحويل بين الفروع | 11 | T5F | L | T5D، قدرات الباقة | لم يبدأ |
| 9 | طلبات التزويد | 6 | T5F | M | المجموعة 8 | لم يبدأ |
| 10 | إشعارات الاستلام (قائمة، صفحة، اعتماد، رفض) | 4 | T5G | M | قسم المشتريات | لم يبدأ |
| 11 | إشعار الاستلام: PDF والمرفق | 2 | T5G | S | أساس PDF والتخزين | لم يبدأ |
| 12 | الاستيراد والتراجع | 6 | T5H | L | T5B، القراران 5 و14، قراءة الجداول | لم يبدأ |
| 13 | صور المنتج وبطاقة القسم | 7 | T5I | M | أساس التخزين والصور | لم يبدأ |
| 14 | التصدير (Excel و PDF) | 6 | T5J | M | أساس PDF/Excel، حارس التصدير | لم يبدأ |
| 15 | مكوّنات البوتيك في الباقة | 2 | مع قسم البوتيك | S | قسم البوتيك | لم يبدأ |
| | **المجموع** | **91** | | | | |

**تصحيح مقترح للمصفوفة:** عدد مسارات القسم 91 لا 89، بإضافة `admin.addons.index` و`admin.addons.active`. وإن بقي العدّ على `products.*` و`inventory.*` وحدهما فهو 89، ويُذكر المساران صراحةً تحت القسم الذي يتبعانه.

---

## 8) نتائج الاختبار الفعليّ للملاحظات الستّ (2026-12-20)

اختُبرت الملاحظات 1–6 من القسم 5-أ على Laravel (`origin/main` = `d483c2c96`) باختبارات حقيقيّة على PostgreSQL معزول: 31 اختبارًا في `tests/Feature/Observations/` على الفرع `investigate/stock-observations-2026-12-20` (بلا PR، توثّق السلوك الحاليّ لا المقصود). لا تسرّب عزل بين المتاجر في أيّ باب. **لم يُصلح شيء.**

| # | الحكم | المقيس | قاعدة النقل إلى Node |
|---|---|---|---|
| 1 `POST /inventory/movements` | غريب؛ ينحرف الرفّ عن الدفتر | +6 قطع بتكلفة 5 ⇒ قيمة الرفّ +30.000 والدفتر ثابت؛ يكتب في فترة مقفلة؛ يعطي رصيدًا لصنف غير مرتبط بالمخزون. لا شاشة تستدعيه | **يبقى 501** |
| 2 الجرد الفوريّ يقرأ قبل القفل | **فساد مخزونيّ مؤكَّد** | الجرد نفسه من يدين معًا: عدّ 14 على رصيد 10 ⇒ الرصيد **18**، والدفتر +40.000 بدل +20.000. الميزان متوازن فلا يكشفه فحص قائم | **لا يُنقل كما هو**؛ يُنقل بقراءة الرصيد داخل القفل بعد قرار معتمد |
| 3 الفترة المقفلة في أبواب المخزون | غريب بلا فساد | كلّ الأبواب ترفض ولا تكتب شيئًا؛ يختلف شكل الرفض (حقل الكمّيّة في شاشة التعديلات). التكلفة تُقرأ قبل القفل: مصروف 10.000 بدل 14.000 في سباق واحد | يُنقل بالشكل نفسه |
| 4 رصيد فرع سالب | **فساد مخزونيّ مؤكَّد (على الفرع)** | 10 مسقط + 5 صلالة، كمّيّة جديدة 5 ⇒ **صلالة −5**؛ والاستيراد ⇒ −7. الإجماليّ والدفتر سليمان | **لا يُنقل كما هو**؛ رفض بدل السالب بعد قرار معتمد |
| 5 التراجع عن الاستيراد | **فساد ماليّ مؤكَّد** | قيد افتتاحيّ 36.000 يبقى بعد محو صنفه؛ انحراف 50.000 حين تتغيّر التكلفة؛ أعمدة الفروع: الإجماليّ 20 ومجموع الفروع 25 | **التراجع يبقى 501** إلى أن يُعتمد قيد العكس الصحيح |
| 6 حذف ومحو صنف له رصيد | **فساد ماليّ مؤكَّد (في الدفتر)** | حذف 10 × 5 ⇒ حساب المخزون 50.000 بلا صنف حيّ؛ المحو يحذف صفّ التعديل ويبقي مصروفه وقيده | الحذف الناعم قرار موثَّق بحارس (`AStockedProductIsNotDeletedTest`) فيُنقل؛ **المحو لا يُنقل** قبل قرار |

المراحل المتأثّرة: T5B (4 و6)، T5D (1 و2 و3)، T5H (5). T5-0 وT5A قراءة فقط ولا تتأثّر.

### قرار المالك (2026-12-20): سياسة المحو النهائيّ والتراجع عن الاستيراد القديم

مصدر القرار: رسالة المنسّق عن PR #456 (مسوّدة) وPR #454. **لم يُنقل شيء منها إلى Node بعد**؛ تبقى المسارات المعنيّة 501 حتى تُنقل بالسياسة المعتمدة لا بالسلوك القديم.

1. **المحو النهائيّ** (`DELETE /products/{id}/purge`، والمحو التلقائيّ بعد 90 يومًا) يُرفض لأيّ منتج له رصيد **غير صفريّ في أيّ فرع** ولو كان مجموع الفروع صفرًا، بالمنطق نفسه يدويًّا وتلقائيًّا، برسالة عربيّة/إنجليزيّة توضّح السبب، **بلا قيود شطب أو تسويات مخزونيّة تلقائيّة**. الأرشفة (الحذف الناعم والإخفاء من البيع) تبقى مسموحةً بلا فقدان بيانات مخزونيّة أو محاسبيّة. الفواتير وحركات المخزون والقيود وسجلّ التدقيق تبقى.
   - يغيّر هذا حكم الملاحظة 6 أعلاه («المحو لا يُنقل قبل قرار»): القرار صدر؛ المحو يُنقل في T5B بهذه السياسة.
2. **التراجع عن استيراد قديم** بلا معرّفات حركات (PR #454): لا يعتمد التكلفة الحاليّة بصمت إن تعذّر تحديد التكلفة الأصليّة؛ الحالات التي تحتاج قرارًا مستقلًّا توثَّق ولا تُعالَج آليًّا. يبقى التراجع 501 في T5H إلى أن تُنقل السياسة.
3. T5A قراءة فقط ولا يتأثّر: لا مسار من التسعة يمحو أو يتراجع.
