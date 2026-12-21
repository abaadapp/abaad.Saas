# مواصفة تنفيذ: طرق تسوية سندات الموردين وطبيعة المشتريات

الحالة: **مواصفة فقط — لا كود تطبيق في هذه الدفعة.** تنتظر اعتماد المالك للأسئلة في §13 (بعضها يمنع بدء P1).
الفرع: `feature/supplier-bills-settlement-modes` (من `origin/main` عند `d483c2c96`) — طلب Draft مستقل عن #451 و#457.
ملاحظة بروتوكول: `AI_COMMAND_CENTER/ACTIVE_TASK.md` يحمل مهمة `CUSTOMER-AUDIT-02` الجارية — **لم يُلمس**. هذه الوثيقة في `AI_COMMAND_CENTER/specs/` (مجلد جديد) كموجز تنفيذ ينتظر الاعتماد؛ لا تُعامل كمهمة فعّالة قبل أن ينقلها المالك/ChatGPT إلى `ACTIVE_TASK.md`.
المراجع `ملف:سطر` على `origin/main` أعلاه. ما لم أتحقق منه بتشغيل صُنِّف «غير محقَّق».

---

## 0) الخلاصة التنفيذية

1. **ما كسر سعود:** سندُ المورّد رأسٌ بلا طبيعة ولا بنود؛ `approve` يدين `inventory` دائمًا (`SupplierInvoices.php:304`). بلا أمر شراء ولا استلام لا تتحرك بطاقة تكلفة المنتج ولا كميّته، فلا يُفرَّغ المخزون بالبيع (الربح يقرأ لقطة تكلفة البند `Demo::cogsFor`)، فبقي 2338.381 في 1400 — والمصروف الشهري اليدوي سجّل المشتريات ثانيةً.
2. **الحل:** (أ) طبيعة شراء على السند توجّه القيد: مخزونية → مخزون عبر مسار الاستلام القائم؛ تشغيلية/مباشرة غير مخزونية → حساب مصروف عند الاعتماد؛ (ب) السداد قيدٌ منفصل `مدين ذمم الموردين / دائن الصندوق|البنك` ولا يُنشئ تكلفة أبدًا؛ (ج) طريقتان لكل متجر: **صرف مباشر** و**تسوية شهرية**، وغير المختار = السلوك الحالي حرفيًّا؛ (د) صفوف «المصروفات الشهرية» **مشتقّة** لا `Expense`؛ (هـ) تنبيه تكرار غير مانع عند المصروف اليدوي.
3. **قاعدة الحل:** لا قيدُ تكلفةٍ جديد من أيّ مسار سداد/تسوية. كل تكلفة تصل الربح مرّة واحدة (جدول الإثبات §3.4).

---

## 1) جرد ما هو موجود اليوم (من الكود)

### 1.1 النماذج والجداول
- `supplier_invoices` (`2026_08_14_100200_purchasing_inventory_marketing.php:18-37`): `business_id, supplier_id, purchase_order_id(null), supplier_ref(60), issued_at(date), due_at, subtotal, tax, total, paid, status('غير مدفوع|جزئي|مدفوع'), notes, attachment`؛ فريد `(business_id, supplier_id, supplier_ref)`. + `approval_status('بانتظار الاعتماد|معتمد|مرفوض|ملغاة'), submitted_by, approved_at/by, rejected_at/by/reason, match_status/notes, override_*, attachment_name` (`2026_09_08_000000_the_supplier_debt_waits_for_a_signature.php:34-56`) + `bank_account_id` (`2026_12_31_090100_…:19-21`). **لا `branch_id`، لا طبيعة، لا بنود، لا وسم تسوية.**
- النموذج: `app/Models/SupplierInvoice.php:17-87` (`outstanding`, `syncStatus`, `scopeOwed`, `isOverdue`).
- `purchase_order_items`: `product_id(null), name, cost, quantity, received_quantity` + وحدة الشراء (`2026_09_08_160000_the_order_says_what_it_buys_and_in_what_unit.php`) — **لا خصم ولا ضريبة للبند**؛ الخصم والشحن ونسبة الضريبة على رأس الأمر (`PurchaseOrderTotals::compute`, `PurchaseOrderTotals.php:45-74`).
- `goods_receipt_notes` (+items) (`2026_08_23_100000_goods_come_in_with_a_paper_too.php`): تقبل `purchase_order_id` فارغًا؛ `GoodsReceipts::approve` (`GoodsReceipts.php:207`) يقفل الرفوف ثم المتجر ثم الورقة ثم الأمر، يستدعي `shelve` (`:516`: كمية + `BranchStock::adjust` + **متوسط مرجّح** لـ`products.cost` + `InventoryMovement`)، ثم قيد `مدين المخزون / دائن بضاعة مستلمة بلا فاتورة (2150)` بتاريخ الوصول.
- `journal_entries.request_key/request_fingerprint` + فهرس فريد `(business_id, request_key)` (`2026_12_31_090000_a_supplier_payment_is_written_once.php:30-52`).
- الإعدادات: جدول `settings` (مفتاح/قيمة لكل متجر، `app/Models/Setting.php`)؛ مثال إعداد مشتريات: `PurchaseOrders::DEFAULT_SUPPLIER='default_supplier_id'` (`PurchaseOrders.php:95`, يُكتب في `PurchaseOrderController::defaultSupplier`, `routes/web.php:1500`). **لا قسم «إعدادات المشتريات» في شاشة الإعدادات** (`Settings/Index.tsx` بلا ذكر للمشتريات). السياسات المحاسبية: `AccountingPolicies` (سجل `REGISTRY` `:86`، `set` `:408`، `blocked` `:518`، صفّ `accounting_policy.<key>` = لحظة التشغيل ISO) + `AccountingPolicyController` + `Settings/panels/AccountingPoliciesPanel.tsx`، صلاحية `ACCOUNTING_POLICY_TOGGLE` (`Permissions.php:216`).

### 1.2 المنطق
- `SupplierInvoices` (`app/Support/SupplierInvoices.php`): `create` بلا قيد (`:64`)، `match` ثلاثية (`:113`)، `approve` (`:192`): قفل السند، يمنع إعادة الاعتماد (`:198`)، المطابقة `BLOCKED` تحتاج `INVOICE_OVERRIDE` وسببًا (`:222-246`)، `cost = Vat::enabled ? total−tax : total` (`:268-270`)، يفرّغ `goods_received_not_invoiced` بقدر `GoodsReceipts::holdingBalance` (`:290-300`) والباقي **`inventory`** (`:303-306`)، `tax_input` للمسجَّل (`:314`)، دائن `payable` (`:318`)، `Ledger::post` بتاريخ `issued_at` (`:320-329`). `cancel` (`:393`) يرفض إن `paid>0` (`:409`) ويعكس بتاريخ اليوم. **لا مصروف يُنشأ.**
- سداد غير سعود: `SupplierInvoiceController::pay` (`:577-745`): مفتاح محاولة إلزامي، مصدر القيد `'سداد مورّد'` (= `Settlements::SUPPLIER_SOURCE` `Settlements.php:52`)، الدائن حساب النظام `cash|bank` (الأساسي).
- `SaudPurchases` (`app/Support/SaudPurchases.php`، 497 سطرًا): بوّابة `allowed()` من **ملف الإعدادات** `config('storefront.saud_purchases_expense_link_businesses')=[5]` (`config/storefront.php:302`, `SaudPurchases.php:57-62`)؛ `approve` ذرّي مع سداد من بنك مختار (`:115-165`)؛ `pay` بمفتاح وبصمة وإعادة مفتاح تُجاب بما كُتب (`:176-297`) مع صف `Transaction::SUPPLIER_PAYMENT` للعرض (`:273`)؛ `reversePayment` (`:307`)؛ `forExpenses` صفوفٌ مشتقّة من السندات المعتمدة/الملغاة بيوم الإصدار (`:397`)؛ `totals` (`:463`). مستهلكوها: `ExpenseTotals.php:51`، `ExpenseController.php:201-209` (خاصية `supplierPurchases` تُرسل بصيغة `+ (شرط ? [..] : [])`)، `SupplierInvoiceController.php:192,322-331,391,429-432,467-471,606-641,759` ومسار عكس الدفعة `routes/web.php:1474` (404 لغير سعود).
- الترحيل: `Ledger::post` (`Ledger.php:381`) يقفل المتجر (`:398+`) ثم `BooksPeriod::assertOpen` (`BooksPeriod.php:111`: الفترة المقفلة **أو** إقرار الضريبة المقدَّم `Vat::filedThrough`)؛ `Ledger::reverse` (`:563`).
- الحسابات (`Ledger.php`): `tax_input 1250 (:55)`، `inventory 1400 (:82)`، `payable 2100 (:92)`، `goods_received_not_invoiced 2150 (:122)`، `cogs 5100 (:194)`، `direct_purchases 5150 (:217)` ونوع المصروف «مواد خام» يربط به (`Books.php:742`)، `fixed_assets 1500`، `boutique_payable 2160`.
- المخزون والتكلفة: `Books::recordSale` (`Books.php:68`) يقيّد `cogs` مدينًا و`inventory` دائنًا من `costOf` (`:366`: لقطة البند، وإلا بطاقة المنتج؛ تكلفة صفر = لا قيد؛ **بلا فحص رصيد، وحتى للمنتج غير المتتبَّع**). تقارير الربح تقرأ التكلفة من اللقطات (`Demo::cogsFor` `Demo.php:2695`) والمصروفات التشغيلية من الدفتر **بإقصاء `cogs`/`consigned_cogs`** (`Ledger.php:766`)؛ `CostsAndLosses.php:102` يصنّف `direct_purchases` تشغيليًّا. `GoodsReceipts::shelve` **لا يفحص `tracksStock()`** (`Product.php:143`) — يزيد كميّة منتجٍ غير متتبَّع (غير محقَّق بتشغيل؛ ثغرة محتملة لـP4).
- الأصول الثابتة: **الباب موجود** — `FixedAssetController::store` (`:100-170`) يقيّد `مدين fixed_assets / دائن cash|bank|payable` عند الشراء (`:152-155`)، وإهلاكًا (`depreciate :173`)، وبيعًا (`dispose :306`). الدائن `payable` هنا بلا سند مورّد → بابان محتملان لذمة واحدة (انظر Q7).
- مصروف يدوي: `ExpenseController::store` (يتحقق `type, amount, spent_at, …`) ثم `Books::recordExpense` (`Books.php:554`).
- التقارير: ضريبة المدخلات `ReportData::vat` (`ReportData.php:~170-300`: المعتمد وحده، المرحَّل من الدفتر `postedInputTax`)؛ `OverviewController` (الذمم: `owed()`، `:144,230-239,344-396`)؛ `ReportingPeriod.php:620` يربط `SupplierInvoice` بعمود `issued_at`؛ `ExpenseTotals::of/exportLines` (`:51,80-82`) و`Expenses/Index.tsx` (الصفوف المشتقّة).
- الواجهة: `resources/js/Pages/Admin/Purchases/{Invoices.tsx(955), InvoiceShow.tsx(752), Create.tsx, Index.tsx, Register.tsx, Show.tsx}`؛ مسارات `routes/web.php:1457-1523`.
- الصلاحيات (`Permissions.php:78-93`): `invoice.view/create/approve/reject/override/pay`، + `journal.reverse (:390)`. الأدوار الافتراضية: view=admin,manager,accountant,inventory؛ create=admin,manager,inventory؛ approve/reject=admin,manager؛ override=admin (`:738-747`).
- التوقيت: `config/app.php:88` `Asia/Muscat`؛ أعمدة الوقت بلا منطقة وتُكتب/تُقرأ بمنطقة التطبيق (`ShiftStoredClock.php:12-14`)؛ `issued_at` عمود `date` لا تحويل فيه.
- التزامن: `Contention::attempt/retry` (`Contention.php:44-80`، قرار DEC-003: التصادم الفريد داخل savepoint)؛ اختبارات العمليات الحقيقية `tests/Support/RacesInRealProcesses.php` (`skipUnlessPostgres`, `raceInProcesses`) و`TheNewMoneyDoorsHoldUnderRealConcurrencyTest.php`.

### 1.3 كيف تُحكم شيفرة سعود اليوم
بوّابةٌ واحدة: `SaudPurchases::allowed($bid)` ← قائمة `config`. وسلوكها **هجين**: صفوف مشتقّة في «المصروفات الشهرية» (شبه شهري) **و** اعتماد+سداد من بنك مختار (شبه مباشر). لا طريقةٌ جديدة تساويها وحدها (§2.1).

### 1.4 المحاسبة الموجودة لبضاعة البوتيك
تكلفة قطعة البوتيك تُلتقط في لقطة البند وتُستحق عند البيع: `cogs`/`consigned_cogs` مدين، `boutique_payable (2160)` دائن (`Books.php:~160-190`، `BoutiqueDues`)، ويُسدَّد بورقة تسوية البوتيك (`Books::recordExpense` يقرأ `boutique_payable` `:~590`). **لا شراء مورّد** لها: تسجيلها بسند مورّد = تكلفة مرتين.

---

## 2) نموذج البيانات (إضافي، قابل للإسقاط، بلا تعبئة للتاريخ)

كل هجرة: أعمدة `nullable` فقط/جداول جديدة، `Schema::hasColumn/hasIndex` حارس إعادة التشغيل، تعمل على PostgreSQL وSQLite، `down()` يرفض الإسقاط إن وُجدت بيانات (نمط `2026_12_31_090100`). **لا هجرة تكتب سياسة أو تعبّئ صفوفًا** (`NoMigrationFlipsAFinancialPolicyTest`).

### 2.1 إعداد طريقة سندات الموردين (سؤال حاجب Q1)
ثلاث حالات: **غير مختار** (= اليوم، ولسعود = اليوم عبر `config`)، `monthly`، `direct`. السجل `AccountingPolicies` ثنائي مستقل، `available=false` كما يُشحن، بلا استبعاد متبادل، وحارسا `AnAccountingPolicyIsOffUntilTheOwnerTurnsItOnTest:426` و`AShopWithEveryPolicyOnChangesNothingInAnotherShopTest:244` يفرضان ذلك. فلو وُضع الإعداد في السجل بـ`available=false` لن يستطيع أحدٌ — ولا سعود — اختياره، وهو يخالف «إتاحة الطريقتين لجميع التجار». خياران (القرار للمالك):
- **أ) مفتاحان في السجل** `supplier_bills_monthly`/`supplier_bills_direct` + خاصية جديدة `excludes` في `blocked()` (`AccountingPolicies.php:518`) + رفع `available=true` ويستلزم تعديل `ApprovedPolicyAvailability` في الاختبارات (قرار اعتماد المحاسب/المالك صريح).
- **ب) إعداد مشتريات مستقل (توصيتي):** صفّ `settings` بمفتاح `supplier_bills.mode` قيمته JSON `{"mode":"monthly|direct","since":"ISO"}` يُقرأ/يُكتب عبر صنف جديد `app/Support/SupplierBillMode.php` بنفس انضباط السجل: مطفأ افتراضًا (غياب/خطأ قراءة = غير مختار)، تبديل تحت قفل المتجر، تأكيد صريح، سجل نشاط (من/متى/من→إلى)، مقبض إيقاف المنصة، **لقطة على السند** (`settlement_mode`)، صلاحية `ACCOUNTING_POLICY_TOGGLE` (وإلا Q: صلاحية جديدة). يظهر في **قسم جديد «إعدادات المشتريات»** (حوار على `Purchases/Register.tsx`/الفواتير) لا في لوحة السياسات. يتطلب حارس وحدة جديد يمنع قراءة الصف خارج `SupplierBillMode` (نظير `…IsARegistryKeyNotARawSetting`).

الحلّ الفعلي للقراءة (`SupplierBillMode::of($bid)`): `monthly|direct` إن اختير؛ وإلا `legacy_saud` إن كان المتجر في قائمة `config` (السلوك الحالي حرفيًّا)؛ وإلا `legacy`. و`SaudPurchases::allowed` تصير `SupplierBillMode::derivesRows($bid)` = `قائمة config أو mode مختار`. **اختبار «أبواب المشتريات لمتجر 5 وحده» (`SaudPurchases…Test:734`) يبقى أخضر** (غير المختار + غير سعود = مغلق). نقل سعود إلى `monthly` = تغيير إعدادات إنتاج بموافقة المالك صراحةً (§12)، وبعدها يُزال إدخال `config` بقرار لاحق.

### 2.2 أعمدة `supplier_invoices` الجديدة (كلها nullable)
| العمود | الغرض |
|---|---|
| `purchase_nature` string(20) | `stock|operating|direct_nonstock|boutique|fixed_asset`؛ **NULL = غير مصنَّف = السلوك الحالي (مدين المخزون)**، فلا يتغير شيء لسندات اليوم |
| `branch_id` FK→branches nullOnDelete + فهرس | الفرع (مطلوب في الواجهة: المخزونية، وبقية الطبائع اختياري) — يُمرَّر لـ`Ledger::post` كما `ExpenseScope::journalBranch` |
| `settlement_mode` string(10) | لقطة وضع المتجر عند الاعتماد (`monthly|direct|null`) — **السند يتبع ما كُتب عليه لا الإعداد الآن** (مبدأ `AccountingPolicies` سطر 17-50) |
| `settlement_id` FK→supplier_settlements nullOnDelete + فهرس | ربط السند بتسوية شهره |
| `expense_type` string(255) | لطبيعة `operating`: نوع المصروف الذي يحدد حسابه (`Books::expenseAccount` `Books.php:789`) |
| (لا أعمدة «تاريخ السداد») | يُشتقّ من قيود السداد (`SaudPurchases::payments` `:367`) — نفس فلسفة DEC-004 |
`bank_account_id` الموجود = الحساب المالي المختار؛ وأضف `paid_from` string(5) `cash|bank` nullable لأن الصندوق لا حساب بنكيًّا له.

### 2.3 البنود (مبرَّر: إعادة استخدام أمر الشراء/الاستلام لا جدول بنود للسند)
القرار الموصى به: **لا جدول `supplier_invoice_lines`.** بند المخزونية يمرّ بمسار **أمر شراء مباشر** (`purchase_orders.origin='invoice'` عمود جديد nullable) يُنشأ تلقائيًّا مع السند بالبنود (منتج، فرع، كمية، تكلفة وحدة) ثم **ورقة استلام** تُعتمد عند الوصول الفعلي. السبب:
1. كل الآلية الصحيحة موجودة وفي حرّاس: `GoodsReceipts::approve/shelve` (متوسط مرجّح، رفوف، فرع، حركة مخزون)، و`holdingBalance` (`GoodsReceipts.php:379`) يمنع عدّ الشحنة مرّتين عند اعتماد السند (`SupplierInvoices.php:290-306`) — جدول بنود ثانٍ يعيد بناء هذا التفريغ من الصفر ويفتح باب عدّ مزدوج.
2. المطابقة الثلاثية (`match` `:113`) تعمل بلا تعديل، وقيد الفريد `purchase_order_id` على السند (`SupplierInvoiceController.php:~352`) يمنع سندين لأمر.
3. الخصم والشحن والضريبة على رأس الأمر (`PurchaseOrderTotals`)؛ **خصم البند** (Q5): توصية: عمود nullable `discount` على `purchase_order_items` يُطرح من التكلفة الصافية قبل `shelve`.
التكلفة الداخلة للبطاقة = `(تكلفة الوحدة − خصم البند)` + نصيب الشحن؛ والضريبة: للمسجَّل خارج التكلفة (`1250`)، لغير المسجَّل داخلها. ⚠ **تناقض قائم يلزم اختباره في P4 (غير محقَّق):** `shelve` يستعمل `line->cost` قبل الضريبة، بينما اعتماد السند لغير المسجَّل يدين المخزون بالإجمالي شاملًا الضريبة (`:270,303`) → بطاقة التكلفة أقل من قيمة الدفتر بقدر الضريبة. لا يُخفى: يُقاس في P4 وسؤال Q6.
غير المتتبَّع (`tracksStock()=false`): لا يزيد كميّة ولا يُفرض عليه تتبع؛ `shelve` يُحصَّن (يتخطى الكمية والرفّ) ويحدّث بطاقة التكلفة إلى **آخر تكلفة فعلية** (لا أساس كمية لمتوسط)، والقيد `مدين inventory` كما يفعل `recordSale` الذي يدين `cogs` ويدائن `inventory` للمنتج غير المتتبَّع — فيبقى مخزون الدفتر وعاءً متسقًا (Q4).

### 2.4 التسوية الشهرية — كيان مخزَّن لا مشتقّ (مبرَّر)
المشتقّ وحده لا يكفي: اعتماد التسوية وتأكيد الدفع والدفعات الجزئية وربط السندات واكتشاف «تكميلية» كلها **أحداث** تحتاج صفًّا يُقفل عليه ويحمل فريدًا. لكن **المجاميع تُحسب حيّة** من السندات (لا نسخة ثانية تنجرف) ما عدا لقطة التجميد عند الاعتماد.
- `supplier_settlements`: `id, business_id, month char(7) (YYYY-MM بتوقيت مسقط من issued_at), sequence tinyint default 1, status ('مفتوحة','معتمدة','مسدّدة جزئيًا','مسدّدة','ملغاة'), approved_at, approved_by, approved_total, approved_count, notes, timestamps`؛ فريد `(business_id, month, sequence)`.
- `supplier_settlement_payments`: `id, business_id, settlement_id FK, request_key(64), request_fingerprint(64), paid_from('cash|bank'), bank_account_id, amount, paid_at date, by, reversed_at, reversed_by`؛ فريد `(business_id, request_key)`.
- `supplier_settlement_payment_lines`: `payment_id, supplier_invoice_id, journal_entry_id (unique), amount` — يربط الدفعة بقيد كل سند.
مفتاح قيد كل سند = `<request_key>:<invoice_id>` (على `journal_entries.request_key` ≤ 64: يُقصَّ المفتاح الأم إلى 40 + معرّف) فيعمل فهرس `(business_id, request_key)` الموجود حارسًا لكل سند على حدة.
- `expenses.overlap_ack` text/json nullable: تسجيل تجاهل تنبيه التكرار (§7).

### 2.5 قيود وفهارس تمنع التكرار
`unique(supplier_settlements: business_id,month,sequence)`؛ `unique(settlement_payments: business_id,request_key)`؛ `unique(settlement_payment_lines: journal_entry_id)`؛ `journal_entries unique(business_id,request_key)` (قائم)؛ `unique(supplier_invoices: business_id,supplier_id,supplier_ref)` (قائم)؛ `unique(supplier_invoices: business_id,purchase_order_id)` (قاعدة تحقق قائمة؛ يُنظر تحويلها لفهرس فريد جزئي ← P1، غير محقَّق وجوده في القاعدة).

---

## 3) القيود المحاسبية: طبيعة × حدث

الرموز: P=`payable 2100`، I=`inventory 1400`، G=`goods_received_not_invoiced 2150`، T=`tax_input 1250`، D=`direct_purchases 5150`، X=حساب نوع المصروف (`Books::expenseAccount`)، A=`fixed_assets 1500`، C=ورقة الصندوق `cash` أو ورقة البنك المختار `Bank::leaf` (`SaudPurchases.php:238`). «مسجَّل»=`Vat::enabled`. التاريخ: الاعتماد = `issued_at`؛ السداد = `paid_at`؛ العكس/الإلغاء = اليوم (كما `Ledger::reverse` بلا تاريخ).

### 3.1 الاعتماد
| الطبيعة | المسجَّل | غير المسجَّل |
|---|---|---|
| مخزونية (مستلمة) | مدين G (≤ المحجوز) + مدين I (الباقي) بصافي بلا ضريبة؛ مدين T؛ دائن P | كذلك لكن بالإجمالي شاملًا الضريبة؛ لا T |
| مخزونية (غير مستلمة بعد) | **ممنوع الاعتماد** (`BLOCKED` مع تجاوز بسبب) — لمنع «مخزون في الدفتر بلا رفّ» الذي حدث لسعود | كذلك |
| تشغيلية | مدين X (صافي)؛ مدين T؛ دائن P | مدين X (إجمالي)؛ دائن P |
| مباشرة غير مخزونية | مدين D (صافي)؛ T؛ دائن P | مدين D (إجمالي)؛ دائن P |
| بوتيك | **مرفوضة بإرشاد** (Q8): التكلفة تُستحق عند البيع | كذلك |
| أصل ثابت | **غير مدعومة في v1** (Q7): لها بابها | — |
| NULL (غير مصنَّف) | **كما اليوم**: مدين I(+G) + T؛ دائن P | كذلك |

### 3.2 الاستلام (ورقة استلام معتمدة، للمخزونية)
مدين I / دائن G بتاريخ الوصول (قائم، `GoodsReceipts.php:~330`) + رفّ/فرع/بطاقة تكلفة (متوسط مرجّح — Q3 لطريقة التقييم). غير المتتبَّع: تحديث بطاقة التكلفة وقيد I/G بلا كمية.

### 3.3 السداد والتسوية والإلغاء والاسترداد
| الحدث | القيد |
|---|---|
| صرف مباشر «اعتماد وسداد» | قيد الاعتماد (٣.١) **ثم** `مدين P / دائن C` بتاريخ `paid_at` (افتراضيًّا اليوم)، معاملة واحدة تحت قفل المتجر؛ مصدره `'سداد مورّد'`؛ لا `Expense` |
| سداد جزئي/كامل (مباشر أو تسوية) | `مدين P / دائن C` بقدر المبلغ لكل سند؛ تسوية بدفعة واحدة = قيد لكل سند (`sourceable`=السند) فتبقى `SaudPurchases::payments/forExpenses` و`Settlements::supplierPayments` وصف `Transaction` تعمل بلا تغيير |
| عكس دفعة | `Ledger::reverse(entry, today)` + `paid -= amount` + علامة `reversed_at` على سطر الدفعة؛ يعمّم مسار `reversePayment` (سعود فقط اليوم `routes/web.php:1474`) على أي متجر مختار؛ يتطلب `invoice.pay` + `journal.reverse` |
| إلغاء سند | يُرفض إن `paid>0` (قائم `:409`) — تُعكس دفعاته أولًا. ثم يعكس قيد الاعتماد؛ المخزونية المستلمة: تبقى ورقة الاستلام وتعود G إلى رصيدها (نفس معنى اليوم)؛ وإن اعتُمدت التسوية: تنقص المستحق ويسجَّل في النشاط |
| سند «مدفوع مسبقًا» | (أ) مدفوع عند التسجيل = اعتماد وسداد في الصرف المباشر؛ في التسوية الشهرية يُسدَّد مفرداتٍ قبل موعد التسوية (يُحتسب مدفوعًا فيها). (ب) **سلفة للمورّد قبل ورود السند**: لا حساب لها (لا سلف مورّدين في الشجرة) — خارج النطاق (Q9) |
| تعديل رصيد الفترة المقفلة | `BooksPeriod::assertOpen` لكل قيد: اعتماد بتاريخ مقفل (`issued_at` أو إقرار ضريبة مقدَّم) يُرفض برسالة؛ السداد يتبع `paid_at` فتسوية ديسمبر المدفوعة في يناير تعمل ولو أُغلق ديسمبر |

### 3.4 جدول إثبات «كل تكلفة تصل الربح مرّة واحدة»
| المسار | أين تُقيَّد التكلفة | تصل الربح | سداد المورّد |
|---|---|---|---|
| مخزونية | I (أصل) | **عند البيع فقط** عبر لقطة تكلفة البند (`cogsFor`) وقيد `cogs/I` | لا أثر |
| تشغيلية | X عند الاعتماد | الدفتر (opex) مرّة | لا أثر |
| مباشرة غير مخزونية | D عند الاعتماد | الدفتر (opex، `CostsAndLosses:102`) مرّة | لا أثر |
| بوتيك | عند البيع (2160) | عند البيع | يُسدَّد من ورقة البوتيك لا من سند |
| غير مصنَّف (قديم) | I | عند البيع | لا أثر |
| مصروف يدوي | X | الدفتر مرّة | — |
المنعطف الذي يُغلقه التصميم: **D أو X لمشتريات اسمها منتجٌ تكلفتُه في البطاقة > 0** ثم بيعه يلتقط `cogs` من البطاقة = مرتان. التوصية (Q2): ترفض الواجهة والخادم ربط سطر مباشر/تشغيلي بمنتج بطاقته > 0، ويُوجَّه المستخدم إلى «مخزونية». وللمنتج غير المتتبَّع كذلك.
**التناقض القائم (لا يُصلَح هنا ولا يتفاقم):** قيد الدفتر `cogs` (`recordSale`) مقابل لقطة التكلفة في لوحة الربح؛ كلاهما يقرأ `costOf`/اللقطة نفسها اليوم فيتفقان، لكن تغيّر بطاقة التكلفة بعد البيع أو رجوع البند لبطاقته يُفرّقهما. التصميم لا يضيف مسار COGS ثالثًا ولا يقيّد `cogs` من الشراء؛ ويُضاف اختبار اتساق يقارن لوحة الربح وقائمة الدخل بعد كل سيناريو طبيعة، وأي افتراق يُبلَّغ ولا يُعدَّل هنا.

### 3.5 أثر كل حدث على الأسطح
| السطح | مخزونية | تشغيلية/مباشرة | سداد/تسوية |
|---|---|---|---|
| لوحة الربح/صافي الربح | لا شيء حتى البيع | تُخصم عند الاعتماد (opex) | لا شيء |
| قائمة الدخل (دفتر) | لا شيء حتى `cogs` | X/D | لا شيء |
| المركز المالي | I، P، T | P، T | P↓ والصندوق/البنك↓ |
| «التكاليف والخسائر» | — | تشغيلية | — |
| تقرير الضريبة | T من القيد المرحَّل (`postedInputTax`) | كذلك | — |
| بطاقات/تصدير/PDF المصروفات الشهرية | صف مشتقّ + عمود الطبيعة، **يُفصل في المجاميع «لا تدخل الربح»** | صف مشتقّ (تدخل الربح فعلًا) | يغيّر المدفوع/المتبقّي |
| أرصدة الصندوق/البنك | — | — | ينقص عند السداد (محاسبي فقط) |
| قائمة الحركة المالية | — | — | صف `supplier_payment` لكل دفعة (قائم) |
المجاميع المعروضة تُفصَّل بالطبيعة كي لا يقرأ التاجر «مصروفات الشهر» رقمًا يخالف الربح.

---

## 4) التسوية الشهرية بدقة

- **الشهر**: `YYYY-MM` من `issued_at` (تاريخ بلا ساعة فلا تحويل). «الآن» بمنطقة التطبيق `Asia/Muscat`.
- **اللحظة الجاهزة**: تسوية الشهر M «جاهزة للاعتماد» حين `now(Asia/Muscat) >= startOfMonth(M+1)` (٠٠:٠٠ مسقط، أي 20:00 UTC من آخر يوم)؛ قبلها «مفتوحة/تتجمّع» تظهر للشهر الجاري مع مجموعها الحيّ.
- **بداية الشهر التالي**: تظهر في «المصروفات والتسويات الشهرية» (وفي تنبيه أعلى شاشة سندات الموردين) بطاقة «تسوية <شهر>»: إجمالي السندات، المدفوع، المستحق، عددها، وجدول تفاصيل (مورّد/رقم/تاريخ/طبيعة/إجمالي/مدفوع/متبقّي/فرع).
- **اعتماد التسوية** (`invoice.approve`): يقفل المتجر ثم صف التسوية ثم سنداتها بترتيب المعرّف؛ يجمّد العضوية (`approved_total/count`)؛ لا قيد محاسبي (الذمم قُيّدت عند اعتماد كل سند).
- **دفع المستحق** (`invoice.pay`): يختار الصندوق أو حسابًا بنكيًّا (نفس `bankOptions`) ومبلغًا (كاملًا أو جزءًا) وتاريخًا (افتراضي اليوم، يُحجب إن مقفل) ومفتاح محاولة. **توزيع الجزئي** (توصية Q10): الأقدم فالأقدم بـ(`due_at` تصاعديًّا مع الفارغ آخرًا، ثم `issued_at`، ثم `id`)؛ تعرضه الشاشة قابلًا للتعديل لكل سند ويتحقق الخادم من: المجموع = المبلغ، لا سند > متبقّيه، سندات التسوية وحدها.
- **حالة كل سند** بعد الدفع: `paid`/`status` تُحدَّث بـ`syncStatus` لكل سند تحت قفله؛ وحالة التسوية تُشتقّ: كل المتبقّي صفر ← مسدّدة؛ بعضه ← جزئيًّا.
- **سند متأخر لشهر سُوّي**: التسوية المعتمدة مجمَّدة العضوية؛ يُنشأ تلقائيًّا صف `sequence+1` «تسوية تكميلية» لنفس الشهر (فريد `(business_id,month,sequence)`) وتبقى صفوفه بشهر الإصدار الصحيح في البطاقات. (بديل مرفوض: إسقاطه في الشهر التالي فيكذب تاريخ الاعتراف.)
- **إلغاء بعد التسوية**: سند غير مدفوع في تسوية معتمدة يُلغى ويُنقص المستحق وتُعاد حالة التسوية؛ سند مدفوع يلزم عكس دفعته أولًا (سطر الدفعة يُعلَّم معكوسًا ويعود المتبقّي).
- **العرض في «المصروفات الشهرية»**: صفوف مشتقّة (`ExpenseTotals`/`ExpenseController` كما اليوم) بلا `Expense` ولا قيد ثانٍ؛ تصل إلى المجاميع والتصدير وPDF من مصدر واحد (`ExpenseTotals::of`). التسوية صفٌّ مجمَّع قابل للتوسيع.
- **تبديل الوضع وسط الشهر**: السند يحمل لقطة `settlement_mode` عند الاعتماد؛ ما اعتُمد قبل التبديل يبقى بوضعه (مباشر ← يُسدَّد منفردًا؛ لا يدخل تسوية). (Q11)

## 5) الصرف المباشر بدقة
- نموذج السند: يختار الحساب المالي (صندوق أو بنك مفعّل؛ بنك المتجر وحده — `SaudPurchases::bankAccount` `:85`) ويظهر زر «اعتماد وسداد» لمن يملك `invoice.approve` **و** `invoice.pay` (القاعدة الحالية `SaudPurchases.php:132`).
- ذرّي: معاملة واحدة، قفل المتجر ← السند؛ فشل السداد يسحب الاعتماد معه (قائم، يُنقل). **تعديل مطلوب:** يُسأل `request_key` **قبل** الاعتماد؛ فإعادة إرسال بعد رد ضاع تُجاب بما كُتب (اليوم الاعتماد الثاني يرمي «معتمد مسبقًا» قبل بلوغ فحص المفتاح — `SaudPurchases.php:149` ثم `:160`).
- يخصم من رصيد الصندوق/البنك **محاسبيًّا فقط** (ورقة الدفتر)؛ لا تحويل بنكي. لا مصروف شهري إضافي. صفّ «الحركة» `supplier_payment` وصف سند في البطاقات من المصدر المشتقّ نفسه.
- بلا سداد: «اعتماد» وحده يبقي المستحق على الذمم ويُسدَّد لاحقًا (جزئيًّا/كاملًا) من صفحة السند — كما سعود اليوم.

## 6) الحالات والواجهة
**الحالة المعروضة** تُشتقّ في صنف جديد `SupplierBillState::of(SupplierInvoice, ?Settlement)` (مصدر واحد للواجهة والتصدير): `ملغى` > `مدفوع بالكامل` > `مدفوع جزئيًا` > `ضمن التسوية الشهرية` (وضع monthly والتسوية غير مسدّدة) > `مستحق` (اعتُمد وحلّ `due_at` أو التسوية جاهزة) > `معتمد` > `مسودة` (= بانتظار الاعتماد). **«مرفوض»** حالة قائمة خارج قائمة المالك: تُبقى (Q12). الحالة لا تُكتب يدويًّا (`syncStatus` فلسفة قائمة).
**الأعمدة/الحقول** (`Invoices.tsx`, `InvoiceShow.tsx`): الحالة، الطبيعة، الفرع، المورّد، الحساب المالي (بنك/صندوق)، المدفوع والمتبقّي، تاريخ الاعتماد، تاريخ آخر سداد (من القيود)، رابط «عرض التسوية الشهرية» → صفحة `admin.purchases.settlements.show`. **مسارات جديدة** (تحت `purchases/`، قبل القيد الرقمي `{id}` كما `routes/web.php:1477-1484`): `GET /purchases/settlements`، `GET /purchases/settlements/{id}`، `POST …/{id}/approve`، `POST …/{id}/pay`، `POST …/{id}/payments/{p}/reverse`، `POST /purchases/settings/bill-mode`.
**القاعدة:** الخاصيات الجديدة في الـprops تُرسل **بصيغة `+ (شرط ? […] : [])` ولا تُرسل للمتجر غير المختار** — وإلا انكسرت لقطات الصفحات `tests/Feature/fixtures/boutique-pages-on-main.*.json` (تحتوي `supplier_payment`) وحارس التطابق مع main.
**الترجمة:** كل نص عربي جديد له سطر في `lang/en.json` (حارس الترجمة القائم)؛ الأرقام/التواريخ تتبع لغة الواجهة بالمساعدات القائمة؛ التصدير/PDF بلغة الجلسة.
**الصلاحيات (موجودة ولا جديدة):** عرض `invoice.view`؛ إدخال `invoice.create`؛ اعتماد السند والتسوية `invoice.approve`؛ سداد `invoice.pay`؛ عكس دفعة `invoice.pay`+`journal.reverse`؛ تجاوز المطابقة `invoice.override`؛ تغيير الوضع `accountingPolicy.toggle`. صلاحية «اعتماد التسوية» منفصلة = سؤال Q13 (توصية: لا جديدة).
**عزل التجار:** كل استعلام `where business_id`، والفرع/البنك/المورّد/المنتج يُتحقَّق بانتماء المتجر (`Rule::exists(...)->where('business_id', $bid)` نمط `SupplierInvoiceController.php:~342`)، ومعرّف المتجر من المستخدم لا من الطلب، و`assertOwnSource` (`Ledger.php:541`).
**الفرع:** إلزامي لبنود المخزونية (يحدد رفّ الاستلام)، اختياري لغيرها ويُمرَّر لقيد الاعتماد؛ التسوية الشهرية على مستوى المتجر مع عمود فرع/مرشِّح.

## 7) تنبيه التكرار عند مصروف يدوي
- **الموضع:** `ExpenseController::store` (وتعديل المبلغ/النوع/التاريخ في `update` إن وُجد).
- **قاعدة الاشتباه** (شهر `spent_at` بتوقيت مسقط، نفس المتجر): (أ) مبلغ المصروف = إجمالي سند معتمد في الشهر نفسه (±0.0005)، أو = مجموع سندات الشهر المعتمدة (كلها أو لمورّد واحد أو لطبيعة واحدة)، أو = «المتبقّي/المدفوع» لتسوية الشهر؛ (ب) نوع المصروف مشتريات (`مواد خام`/`direct_purchases`) وللشهر سندات معتمدة تساوي أو تزيد على مبلغه. **تطابق المبلغ وحده لمصروف نوعه غير مشتريات** (إيجار مثلًا) يُنبَّه فقط إذا طابق مجموعًا لا سندًا مفردًا، ولا يمنع أحدًا.
- **السلوك:** غير مانع: يرجع الخادم بـ422 خاص `overlap` مع قائمة السندات المشتبه بها (رقم/مورّد/مبلغ/رابط)، فيعرض الحوار «يبدو أنه يغطي سندات سُجّلت — اعرضها / سجّل رغم ذلك». الاستمرار يعيد الإرسال بـ`acknowledge_overlap=1` (+ سبب اختياري) فيُحفظ في `expenses.overlap_ack` (سندات، من، متى) وسجل النشاط، ولا يتكرر التنبيه لنفس المصروف.
- **من يُفعَّل له** (Q14): متجر له وضع مختار أو في قائمة سعود؛ **لا يُفعَّل لمن لا سندات له** (يبقى سلوك اليوم). التوصية تفعيله لكل متجر عنده سندات معتمدة في الشهر لأنه استشاريّ.

## 8) التزامن وعدم التكرار
**ترتيب الأقفال** (المعتمد: رفوف ← كوبون ← متجر ← مستند ← عميل): الجديد **رفوف ← متجر ← صف التسوية ← السندات بترتيب المعرّف ← القيود**. لا تُؤخذ أقفال سندات قبل المتجر (درس #444–#451).
- اعتماد سند: قفل السند + فحص الحالة (قائم) + `settlement_mode` يُكتب في المعاملة نفسها.
- اعتماد+سداد: `request_key` يُسأل أولًا ثم تحت القفل (إعادة المفتاح تُجاب بما كُتب، بصمة مختلفة = رفض).
- إنشاء تسوية الشهر: `Contention::attempt` على الفريد `(business_id,month,sequence)` لا `firstOrCreate` خام (DEC-003، مناسب لـPostgreSQL).
- دفع تسوية: مفتاح `settlement_payments` الفريد + `<key>:<invoice_id>` على كل قيد؛ المتبقّي يُقرأ ثانيةً تحت قفل كل سند؛ دفعتان متزامنتان بمفتاحين مختلفين على المستحق نفسه: الثانية ترى المتبقّي الجديد وتُرفض أو تُقلَّص بإرشاد (لا تدفع أكثر من المتبقّي).
- إعادة الطلب: كل بوابة تُرجع نتيجة المحاولة الأولى لا خطأ تكرار.
**اختبارات سباق** (عمليات PHP حقيقية على PostgreSQL، `skipUnlessPostgres`/`raceInProcesses`، `DatabaseTruncation`، `proc_open`): ١) اعتماد السند نفسه من عمليتين ← قيد واحد. ٢) «اعتماد وسداد» بالمفتاح نفسه عمليتان ← سداد واحد والثانية تُجاب بالمكتوب. ٣) دفعتا تسوية بمفتاحين مختلفين ← مجموع المدفوع ≤ المستحق. ٤) اعتماد تسوية وإضافة سند متأخر معًا ← أحدهما: السند في التسوية أو في تكميلية، لا يضيع ولا يدخلهما. ٥) عكس دفعة وسداد معًا. ٦) إنشاء تسوية الشهر من عمليتين ← صف واحد. ٧) اعتماد سند مخزوني واستلام معًا (رفوف ← متجر). ٨) تبديل الوضع أثناء اعتماد ← السند يتبع اللقطة.

## 9) خطة الاختبارات (تطابق «سادسًا»)
قاعدة: كل اختبار PostgreSQL+SQLite إلا السباق (PG). كل ملف يُثبت **يفشل قبل الإصلاح / ينجح بعده** (يُسجَّل فشله على main قبل الدمج مع الطفرة المذكورة). أسماء مقترحة (نمط أسماء المستودع الوصفية) في `tests/Feature/`:
| البند | الملف | أهم الحالات | طفرة حرّاس |
|---|---|---|---|
| صرف مباشر | `ADirectSupplierBillIsApprovedAndPaidOnceTest` | قيود، رصيد البنك/الصندوق، بلا `Expense`، إعادة مفتاح | إزالة فحص المفتاح قبل الاعتماد |
| تسوية شهرية | `AMonthlySettlementGathersAndPaysTheMonthTest` | تجميع، اعتماد، دفع كامل/جزئي، حالة كل سند | حذف قفل المتبقّي |
| الأشهر ومسقط | `TheSettlementMonthTurnsAtMidnightInMuscatTest` | `Carbon::setTestNow` عند 23:59:59/00:00 مسقط وما يقابله UTC، 31 ديسمبر→1 يناير، فبراير | استبدال Muscat بـUTC |
| سداد/إلغاء/استرداد | `ASupplierPaymentCanBePartialFullCancelledAndReversedTest` | جزئي، كامل، عكس يعيد المتبقّي، إلغاء بعد عكس | السماح بإلغاء مدفوع |
| مدفوع مسبقًا | `APrepaidSupplierBillIsNotPaidTwiceTest` | دفع قبل التسوية يُخصم منها | — |
| مخزون وتكلفة وضريبة | `AStockPurchaseFeedsShelfCostAndTheSaleTakesItOutOnceTest` | استلام، متوسط مرجّح، بيع، `cogs` مرة، مسجَّل/غير مسجَّل، غير متتبَّع، سعر البيع لا يتغيّر (assert على `products.price`) | توجيه المخزونية إلى D |
| قيود الطبائع | `EachPurchaseNatureBooksItsOwnAccountTest` | جدول §3.1 كاملًا | قلب مدين/دائن |
| إثبات المرة الواحدة | `ACostReachesProfitExactlyOnceTest` | لوحة الربح = قائمة الدخل لكل طبيعة؛ السداد لا يغيّر الربح | إضافة قيد تكلفة عند السداد |
| الفترات المقفلة | `ASupplierBillRespectsTheClosedAndFiledPeriodTest` | اعتماد مرفوض، سداد في فترة مفتوحة لشهر مقفل | تجاوز `assertOpen` |
| فروع وموردون | `SupplierBillsAcrossBranchesAndSuppliersTest` | فرعان ومورّدان، الرفّ الصحيح، تسوية متعددة الموردين | — |
| البوتيك | `ABoutiquePieceIsNotBoughtFromASupplierBillTest` | رفض بإرشاد، لا قيد، لا أثر على `boutique_payable` | السماح بها |
| تكرار/تزامن | `TwoHandsOnASupplierBillOrSettlementAtOnceBothFinishTest` (PG) | سباقات §8 | — |
| تقارير ثنائية اللغة | `TheSupplierBillReportsAgreeInArabicAndEnglishTest` | الشاشة=التصدير=PDF=لوحة الذمم، التسميات AR/EN، تقرير الضريبة | — |
| تنبيه التكرار | `AManualExpenseThatCoversBillsIsWarnedNotBlockedTest` | قاعدة §7، تطابق مبلغ مشروع لا يُمنع، تسجيل `overlap_ack` | — |
| العزل | `SupplierBillModesNeverCrossShopsTest` | فرع/بنك/مورّد/تسوية متجر آخر ← 404/رفض | — |
| الوضع غير المختار | `AShopWithoutAModeKeepsTodaysBehaviourTest` | مقارنة حرفية بمخرجات main (قيود وprops) + سعود legacy | — |
| JS (Vitest) | `tests/js/supplier-bill-*.test.tsx` | الحالات السبع، رابط التسوية، RTL/LTR، نموذج الحساب المالي | — |

## 10) حرّاس قائمة تتأثر
**مع الإعداد غير مختار لا يجوز أن يتغير أيٌّ منها؛ وإن تغيّر واحد فتوقف واسأل.**
- `SaudPurchasesShowInMonthlyExpensesAndLeaveTheChosenBankTest` (بالذات `:426-430` تبديل `config`، `:734` أبواب المتجر 5 وحده، `:664` أمر شراء بلا سند ليس مصروفًا): تبقى — بوابة `allowed` = config ∨ وضع مختار؛ **حارس `:734` يحتاج إضافة** حالة «متجر اختار وضعًا يُفتح له الباب» (سؤال لا قرار: هل يُعدَّل أم يُكتب حارس موازٍ؟ توصيتي: يبقى كما هو ويُضاف جديد).
- `tests/js/saud-purchases-show-in-monthly-expenses.test.tsx`, `saud-supplier-invoice-is-paid-from-its-bank.test.tsx`, `supplier-invoice-row-actions.test.tsx`: تبقى طالما الخصائص الجديدة غير مرسلة لغير المختار.
- `SupplierInvoiceTest`, `TheSupplierDebtWaitsForASignatureTest`, `PurchasingIntegrityTest`, `PurchaseTaxSitsInItsOwnAccountTest`, `TheTaxOnAPurchaseIsTheSuppliersNotOursTest`, `TheVatReturnDeductsWhatTheBooksHoldTest`, `VatReportTest`: تعتمد قيود السند غير المصنَّف (مدين المخزون) — تبقى لأن NULL = اليوم. **تتأثر فقط** عند اختيار طبيعة.
- `ASupplierPaymentIsWrittenOnceByItsKeyTest`, `TheNewMoneyDoorsHoldUnderRealConcurrencyTest` (يستدعي `SaudPurchases::pay/reversePayment` مباشرةً): **عند توحيد الصنف** (P2) يجب بقاء `SaudPurchases` واجهةً قائمة (غلاف على الصنف العام) أو تحديث الاختبارات بإذن؛ التوصية: غلاف.
- `TheBooksAnswerTheSameNumberToEveryScreenTest`, `TheExpensesMonthRollsOverWhileThePageIsOpenTest`, `TheSummaryCountsMoneyCollectedAndPaidInItsPeriodTest`, `TheFinanceSummaryShowsWhatMakesItsNumbersTest`, `AnyMonthOrYearIsTheSameOnScreenAndInTheFileTest`, `CostsAndLossesAreReadFromTheLedgerTest`, `OperatingExpensesAreReadFromTheLedgerTest`: تقرأ رقمًا مشتركًا — لا تتغير؛ تُضاف حالات للطبائع.
- `ExpenseTotals` والتصدير: مجموع «المدفوع/المستحق» لا يتغير لغير المختار.
- حرّاس السجل `…IsARegistryKeyNotARawSettingTest`, `NoMigrationFlipsAFinancialPolicyTest`, `AShopWithEveryPolicyOnChangesNothingInAnotherShopTest:244`, `AnAccountingPolicyIsOffUntilTheOwnerTurnsItOnTest:426`: لا تتأثر بالخيار «ب»؛ تتأثر بالخيار «أ» (تعدّل `ApprovedPolicyAvailability`) — قرار Q1.
- `tests/Feature/fixtures/boutique-pages-on-main.{sqlite,pgsql}.json`: لا تغيير مع الإرسال الشرطي للـprops.
- حارس الترجمة (كل عربي جديد في `lang/en.json`).
- **لا حارس يُتوقع أن يفشل مع الإعداد غير مختار.**

## 11) خطة التنفيذ على مراحل (كل مرحلة commit مستقل قابل للاختبار)
| المرحلة | المحتوى | الملفات الرئيسية | هجرات | اختبارات | مخاطر | الحجم |
|---|---|---|---|---|---|---|
| **P1** الإعداد + الطبيعة + توجيه القيد + الحرّاس | `SupplierBillMode`، أعمدة `purchase_nature/branch_id/settlement_mode/expense_type/paid_from`، توجيه `approve` بالطبيعة (NULL=اليوم)، رفض بوتيك/أصل، حارس D≠منتج بتكلفة، حارس الاعتماد قبل الاستلام | `SupplierInvoices.php`, `SupplierBillMode.php`, `SupplierInvoiceController`, `Ledger` (لا تغيير) | 1 | قيود الطبائع، الوضع غير المختار، الفترة المقفلة، العزل | رفع تعارض مع سعود legacy | متوسط |
| **P2** الصرف المباشر معمَّمًا | استخراج `SaudPurchases` إلى `SupplierPayments` عام (غلاف قديم)، مفتاح قبل الاعتماد، عكس دفعة لأي متجر مختار | `SaudPurchases.php`, `SupplierInvoiceController`, `routes/web.php:1474` | — | مباشر، سداد/إلغاء/عكس، `TheNewMoneyDoors…` | كسر استدعاءات الاختبارات | متوسط |
| **P3** التسوية الشهرية (خلفية) | جداول التسوية، `SupplierSettlements`، تجميع/اعتماد/دفع/توزيع/تكميلية، توقيت مسقط | صنف جديد، متحكم جديد، مسارات | 1 | شهرية، أشهر مسقط، سباقات §8 (1-6) | توزيع جزئي، الإلغاء بعد التسوية | كبير |
| **P4** مشتريات مخزونية: بنود/استلام/تكلفة | أمر شراء مباشر `origin='invoice'`، ورقة استلام تلقائية/مقترحة، تحصين `shelve` لغير المتتبَّع، خصم البند، قياس تناقض الضريبة | `GoodsReceipts.php`, `PurchaseOrderController`, `PurchaseOrderTotals` | 1–2 | مخزون/تكلفة/ضريبة، إثبات المرة الواحدة، تنسيق مع #457 | أعلى مخاطرة: المخزون والتكلفة | كبير |
| **P5** الواجهة والترجمة | نموذج السند (طبيعة، فرع، حساب)، قائمة/تفاصيل (الحالات)، صفحة التسوية، إعدادات المشتريات، `en.json` | `Purchases/*.tsx`, صفحة جديدة، `lang/en.json` | — | Vitest، RTL/LTR، لقطات | لقطات fixtures | كبير |
| **P6** التقارير والتصدير + تنبيه التكرار | فصل المجاميع بالطبيعة، `ExpenseTotals`، PDF/Excel، الضريبة، تنبيه §7 | `ExpenseTotals`, `ExpenseController`, `ReportData` | 1 (`overlap_ack`) | اتساق التقارير، تنبيه التكرار | تفاوت الأرقام | متوسط |
| **P7** سباقات + انحدار كامل | سباقات §8 كلها، تشغيل مجموعة المشتريات/المالية كاملة على PG وSQLite | `tests/Feature/*Race*` | — | كل ما سبق | بطء PG (autovacuum المحلي) | صغير–متوسط |

## 12) ملاحظات النشر (لاحقًا، بموافقة المالك فقط)
- كل الهجرات إضافية وتسقط بأمان؛ لا تعبئة؛ لا تغيير على سندات سعود الـ73 ولا على مصروفاته اليدوية الثلاثة. **تصحيح تاريخ سعود (849.631 / 774.136 / 745.275 = 2,369.042) خطة منفصلة مستقلة، لا هذه الميزة**، ولا حذف ولا قيود تصحيح قبل موافقة المالك ومطابقة المحاسب. المنتجان المحذوفان (100.000) لا يُمسّان. المتجران 1 و2 تجريبيان — لا لمس لتاريخهما.
- تفعيل `monthly` لسعود = **تغيير إعدادات إنتاج** (صف `settings` للمتجر 5) بموافقة المالك الصريحة، بعد النشر والنسخة الاحتياطية الإلزامية، وبعد اعتماد خطة التصحيح التاريخي (كي لا تتجمّع سندات الشهور القديمة دون ربط بمصروفاتها اليدوية). قبل ذلك سعود يبقى «legacy_saud» حرفيًّا.
- **أثر PR #457** (`review/fixes-452-456`، Draft): بمقارنة `origin/main...origin/review/fixes-452-456` (26 ملفًا) — لا يلمس هذه الملفات: `SupplierInvoices`, `SaudPurchases`, `Ledger`, `ExpenseTotals`, `Books`, `GoodsReceipts`. **التقاطعات:** (1) `lang/en.json`: كلاهما يضيف في آخر الملف ← تعارض نصيّ بسيط عند الدمج (يُحسم بحفظ الاثنين)؛ (2) `StockLedger::note` (توقيعها وقيمة رجوعها `?InventoryMovement` وعلم `$post`) و`BranchStock::refuseOverdraw` — P4 يمرّ عبر `GoodsReceipts::shelve`/`BranchStock::adjust` لا `StockLedger::note`، فلا يتقاطع؛ (3) سلوك: #457 «المخزون لا يهبط سالبًا من أبواب المنتج»، وP4 يزيد المخزون فقط. **الترتيب الموصى:** دمج #457 أولًا ثم إعادة تأسيس فرع الميزة على main. لا خلط للمهمتين.
- لا دمج ولا نشر ولا `app2` ولا قاعدة إنتاج.

## 13) أسئلة للمالك (مع الافتراضي الموصى)
| # | السؤال | الافتراضي الموصى | يمنع؟ |
|---|---|---|---|
| Q1 | الإعداد: مفتاحان في سجل السياسات + استبعاد متبادل + رفع `available`، أم إعداد مشتريات مستقل بنفس الانضباط؟ | **إعداد مستقل (ب)** | **يمنع P1** |
| Q2 | شراء مباشر/تشغيلي باسم منتج بطاقته > 0: رفض أم تنبيه؟ | رفض بإرشاد «سجّله مخزونية» | يمنع P1 |
| Q3 | طريقة تقييم المخزون | متوسط مرجّح (كما اليوم في `shelve`) | لا |
| Q4 | غير المتتبَّع: تكلفة في وعاء `inventory` بآخر تكلفة فعلية، أم مصروف مباشر عند الشراء؟ | وعاء inventory بآخر تكلفة (متسق مع `recordSale`) | يمنع P4 |
| Q5 | خصم/ضريبة على مستوى البند | خصم بند `discount` على بند الأمر؛ الضريبة بنسبة رأس الأمر | لا |
| Q6 | تناقض الضريبة لغير المسجَّل (بطاقة التكلفة دون قيمة الدفتر) | أُقيسه في P4 وأعرض النتيجة قبل أي تغيير | يمنع P4 |
| Q7 | الأصول الثابتة: مدعومة بسند؟ (الباب القائم يقيّد دائن `payable` بلا سند) | **لا في v1**؛ توجيه لباب الأصول | لا |
| Q8 | بضاعة البوتيك على سند المورّد | رفض بإرشاد (تُستحق عند البيع) | لا |
| Q9 | سلفة للمورّد قبل السند | خارج النطاق؛ «اعتماد وسداد» بتاريخ الدفع | لا |
| Q10 | توزيع الدفعة الجزئية | الأقدم أولًا، قابل للتعديل لكل سند | لا |
| Q11 | تبديل الوضع وسط الشهر؛ تعايش المباشر والتسوية في السند الواحد | السند يتبع لقطته؛ لا تعايش للسند الواحد، لكن الدفع المبكر المفرد مسموح في الشهري | لا |
| Q12 | حالة «مرفوض» خارج قائمة المالك | تبقى كحالة إضافية | لا |
| Q13 | صلاحية خاصة لاعتماد التسوية | لا (`invoice.approve`+`invoice.pay`) | لا |
| Q14 | تنبيه التكرار: لمن؟ | لكل متجر عنده سندات معتمدة في الشهر (استشاريّ) | لا |
| Q15 | سند متأخر لشهر سُوّي | تسوية تكميلية بنفس الشهر | لا |
| Q16 | أيسقط إدخال `config` لسعود بعد اختياره `monthly`؟ | نعم بقرار لاحق منفصل | لا |

## 14) أثر مسار Node.js (`migration/nodejs` — لا يُلمس هنا)
مسارات تُضاف/تتغير ليُنقل بعدها السلوك المعتمد: `GET/POST purchases/settlements*`، `POST purchases/settings/bill-mode`، تعميم `POST purchases/invoices/{id}/payments/{entry}/reverse` من سعود إلى كل متجر مختار، تغيير `POST purchases/invoices/{id}/approve` (حقول الطبيعة/الفرع/الحساب/المفتاح) و`…/pay`، تغيير إرسال `supplierPurchases` في `GET expenses` وإضافة 422 `overlap` في `POST expenses`. السياسة المنقولة: لقطة الوضع على السند، مفاتيح `<key>:<invoice_id>`، ترتيب الأقفال، حدود الشهر بمسقط، والاتساق §3.4. تُراجَع المطابقة بعد اعتماد المالك للأسئلة.

---
**غير محقَّق (يُتحقَّق في أوّل مرحلة تمسّه):** وجود فهرس فريد فعلي لـ`purchase_order_id` على القاعدة؛ سلوك `shelve` لغير المتتبَّع؛ تناقض ضريبة غير المسجَّل؛ تطابق لوحة الربح وقائمة الدخل بعد تغيّر البطاقة؛ سلوك اعتماد سند على أمر بلا استلام مع التجاوز (يُشتبه بعدّ مزدوج للمخزون)؛ عدم وجود مستهلك ثالث لـ`SaudPurchases::allowed` خارج ما ذُكر. لم يُشغَّل أيّ اختبار في هذه الدفعة.

---

## ملحق P4: دراسة ضريبة غير المسجَّل (قياسٌ فقط — لا تغيير معالجة)

**السؤال (Q6):** `GoodsReceipts::shelve` يضع في بطاقة المنتج تكلفةَ السطر **قبل** الضريبة، بينما اعتماد السند لمتجرٍ غير مسجَّل في ضريبة القيمة المضافة يدين المخزونَ بالإجمالي **شاملًا** الضريبة (`SupplierInvoices::approve`: `cost = Vat::enabled ? total − tax : total`).

**المنهج:** اختبارٌ توصيفيّ بالأبواب الحقيقية (`TheUnregisteredShopsTaxOnStockPurchasesIsMeasuredTest`) على متجرٍ **لم يختر طريقةً** (= سلوكُ main اليوم): أمر شراء ← استلامٌ معتمَد ← سندٌ معتمَد ← بيعُ كلّ الكمية من نقطة البيع. المورّد يفرض ٥٪ على ١٠ وحدات × ١٠ ر.ع (بنسبة ضريبة مكتوبةٍ على الأمر). وأُعيد القياس نفسُه على المسار الجديد (`StockPurchases`) فخرج الرقمُ نفسه (المسار الجديد يحفظ سلوك اليوم).

| الحالة | مخزون الدفتر بعد السند | بطاقة التكلفة | ضريبة المدخلات 1250 | تكلفة المبيعات (cogs) | المتبقّي في المخزون بعد بيع الكل | صافي الربح (الدفتر) |
|---|---|---|---|---|---|---|
| مسجَّل — متتبَّع | 100.000 | 10.000 | 5.000 | 100.000 | 0.000 | 100.000 |
| **غير مسجَّل — متتبَّع** | **105.000** | **10.000** | 0 | **100.000** | **5.000** | **100.000 (مضخَّم بـ5.000)** |
| مسجَّل — غير متتبَّع | 100.000 | 10.000 | 5.000 | 100.000 | 0.000 | 100.000 |
| غير مسجَّل — غير متتبَّع | 105.000 | 10.000 | 0 | 100.000 | 5.000 | 100.000 (مضخَّم بـ5.000) |

**النتيجة:** التناقضُ **موجودٌ في main اليوم** لغير المسجَّل فقط: البطاقةُ أدنى من قيمة الدفتر بقدر الضريبة، فتبقى الضريبةُ (٥٪ من قيمة كلّ شراء) عالقةً في حساب المخزون بعد بيع كلّ البضاعة، وتُحسب تكلفةُ المبيعات دونها ⇒ **الربحُ مضخَّمٌ** بالضريبة غير المستردّة. المسجَّل سليم (الضريبة تُستردّ في 1250 ولا تدخل التكلفة). الميزانُ متوازنٌ في كل الحالات — الخطأ في تصنيف الأصل/المصروف لا في التوازن.

**الخيارات (لا يُنفَّذ أيٌّ منها دون قرار المالك):**
1. **إبقاء الحال** — صفرُ تغيير؛ يبقى الربحُ مضخَّمًا بالضريبة لغير المسجَّل والمتبقّي في المخزون يتراكم بلا بضاعة.
2. **إدخال الضريبة غير المستردّة في تكلفة البطاقة لغير المسجَّل** (بطاقة 10.5): يطابق البطاقةُ الدفترَ، تُحسب COGS بـ105، يختفي المتبقّي، ويصحّ الربح؛ الأثر: **ينخفض ربحُ المبيعات القادمة** لغير المسجَّل بقدر الضريبة المنسوبة، ويتغيّر متوسطُ التكلفة وهوامشُ البيع المعروضة، ويتطلّب قيمةَ الاستلام (`value` في `approve`) شاملةً الضريبة أيضًا كي لا يفترق قيدُ الاستلام عن السند.
3. **تقييد الضريبة مصروفًا عند الاعتماد لغير المسجَّل** (المخزون 100 + مصروف 5): تتطابق البطاقةُ والمخزون، والربحُ يُصحَّح **عند الشراء** لا عند البيع؛ أبسط لكنّه يُنزل الربحَ دفعةً عند الاعتماد ويحتاج نوعَ مصروفٍ/حسابًا.

**التوصية:** الخيار 2 (الأدقّ محاسبيًّا: الضريبة جزءٌ من الثمن) بعد موافقة المالك والمحاسب وإعلام المتاجر غير المسجَّلة، ولا يشمل تصحيحَ بقايا التاريخ. **لم يُغيَّر شيء في P4**؛ والاختبارُ أعلاه يثبّت اليومَ ويسقط إن تغيّرت المعالجة.

## ملحق P4: ثغرة `shelve` لغير المتتبَّع (مثبتة)
**مُثبَتة بتشغيلٍ على سلوك main** (الاختبار نفسه، `test_untracked_product_today_gets_a_quantity_on_the_shelf_from_a_receipt_main_behaviour`): اعتمادُ استلامٍ لمنتجٍ `tracks_stock=false` يزيد `products.quantity` (+10) ويُحرّك `branch_stocks` وحركةَ المخزون رغم أنّ البيع لا يخصمها — فتبقى الكمية ١٠ بعد بيع ١٠. **ثغرةٌ قائمةٌ في main**؛ أُصلحت **داخل مسار المشتريات المخزونية بسند فقط** (أمرٌ `origin='invoice'`: يحدّث «آخر تكلفة فعلية» ولا يمسّ كمية/رفّ/حركة)، وتُركت الأوامرُ القديمة كما هي لمتاجر لم تختر طريقة (إصلاحُها تغييرٌ لسلوك main يحتاج قرارًا منفصلًا).

## ملحق P4: أمورٌ لوحظت
- **سندٌ اعتُمد بتجاوز قبل وصول بضاعته ثم استُلمت** كان يقيّد المخزونَ مرّتين في main (قياس: مخزون 120، خصم وسيط دائن 60 لشحنةٍ قيمتها 60). عولج **في مسار `origin='invoice'` فقط**: الاستلامُ ينقص من قيده ما قُيّد سلفًا (مقروءًا من الدفتر)، فإن غطّاه كلُّه فلا قيدَ للاستلام (الورقة بلا قيد؛ سؤالٌ مفتوح لمبدأ «المستند = قيده»). الأوامر القديمة كما هي.
- **تقريب خصم البند:** تكلفةُ الوحدة الداخلة للبطاقة = (قيمة السطر بعد الخصم) ÷ الكمية مقرّبةً إلى ٣ منازل؛ وقد يفرق مجموعُ (كمية × تكلفة مقرّبة) عن قيمة السند بأجزاءٍ من البيسة عند خصمٍ غير قابل للقسمة — يستقرّ الفرقُ في المخزون أو الخصم الوسيط. لا شحن ولا خصم على رأس الأمر في هذا المسار (لا يُوزَّعان على البطاقة في النظام اليوم).
