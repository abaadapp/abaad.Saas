// مولَّد من Laravel: php c4/gen-constants.php — لا يُحرَّر بيدٍ (c4/run.sh يفشل إن خالف Laravel)
/* eslint-disable */
export const C = {
    "PERMISSIONS": {
        "MAP": {
            "admin": [
                "*"
            ],
            "manager": [
                "*"
            ],
            "accountant": [
                "dashboard",
                "orders",
                "customers",
                "finance",
                "expenses",
                "employees",
                "pos",
                "reports",
                "suppliers",
                "purchases"
            ],
            "inventory": [
                "dashboard",
                "products",
                "inventory",
                "suppliers",
                "purchases",
                "pos",
                "preparation"
            ],
            "sales": [
                "dashboard",
                "orders",
                "customers",
                "products",
                "pos",
                "preparation"
            ],
            "cashier": [
                "dashboard",
                "pos"
            ],
            "delivery": [
                "dashboard",
                "orders",
                "pos",
                "preparation"
            ]
        },
        "RECEIPT_VIEW": "receipt.view",
        "RECEIPT_CREATE": "receipt.create",
        "RECEIPT_APPROVE": "receipt.approve",
        "RECEIPT_REJECT": "receipt.reject",
        "INVOICE_VIEW": "invoice.view",
        "INVOICE_CREATE": "invoice.create",
        "INVOICE_APPROVE": "invoice.approve",
        "INVOICE_REJECT": "invoice.reject",
        "INVOICE_OVERRIDE": "invoice.override",
        "INVOICE_PAY": "invoice.pay",
        "BUSINESS_EXPORT": "business.export",
        "PAYROLL_VIEW": "payroll.view",
        "PAYROLL_APPROVE": "payroll.approve",
        "PAYROLL_PAY": "payroll.pay",
        "CUSTOMER_INVOICE_ISSUE": "customerInvoice.issue",
        "CUSTOMER_INVOICE_CANCEL": "customerInvoice.cancel",
        "CUSTOMER_CREDIT_NOTE": "customerCreditNote.create",
        "CUSTOMER_INVOICE_EDIT_DRAFT": "customerInvoice.editDraft",
        "CUSTOMER_INVOICE_EDIT_ISSUED": "customerInvoice.editIssued",
        "CUSTOMER_INVOICE_EDIT_PAID": "customerInvoice.editPaid",
        "CUSTOMER_INVOICE_CORRECT_PERIOD": "customerInvoice.correctPeriod",
        "CUSTOMER_INVOICE_HISTORY": "customerInvoice.history",
        "FINANCIAL_CORRECTION_APPROVE": "financialCorrection.approve",
        "CUSTOMER_CREDIT_NOTE_LINK": "customerCreditNote.link",
        "CUSTOMER_POINTS_ADJUST": "customerPoints.adjust",
        "ACCOUNTING_POLICY_TOGGLE": "accountingPolicy.toggle",
        "BOUTIQUE_MOVEMENTS_VIEW": "boutique.movements",
        "BOUTIQUE_INVOICE_MONEY": "boutique.invoiceMoney",
        "BOUTIQUE_HOLDS": "boutique.holds",
        "BOUTIQUE_AGREEMENTS": "boutique.agreements",
        "CUSTOMER_PAYMENT_CREATE": "customerPayment.create",
        "CUSTOMER_PAYMENT_CANCEL": "customerPayment.cancel",
        "PAYMENT_LINK_CREATE": "paymentLink.create",
        "ATTACHMENT_VIEW": "attachment.view",
        "WEBSITE_CONFIGURE": "website.configure",
        "ORDER_WEBSITE_NOTIFY": "order.websiteNotify",
        "PREPARATION_CANCEL": "preparation.cancel",
        "CUSTOMER_INVOICE_PREPARATION_EDIT": "customerInvoice.preparation.edit",
        "POS_MOVEMENT": "pos.movement",
        "TRANSFER_VIEW": "transfer.view",
        "TRANSFER_VIEW_ALL": "transfer.viewAll",
        "TRANSFER_CREATE": "transfer.create",
        "TRANSFER_APPROVE": "transfer.approve",
        "TRANSFER_DISPATCH": "transfer.dispatch",
        "TRANSFER_RECEIVE": "transfer.receive",
        "TRANSFER_RESOLVE": "transfer.resolve",
        "SUPPLY_CREATE": "supply.create",
        "JOURNAL_REVERSE": "journal.reverse",
        "BOOKS_CLOSE": "books.close",
        "BANK_RECONCILE": "bank.reconcile",
        "PAYMOB_SETTLE": "paymob.settle",
        "EXPENSE_DELETE": "expense.delete",
        "PURCHASE_DELETE": "purchase.delete",
        "STOCK_ADJUST": "stock.adjust",
        "STOCK_COUNT": "stock.count",
        "STOCK_COUNT_APPROVE": "stock.countApprove",
        "BOUTIQUE_VIEW": "boutique.view",
        "BOUTIQUE_MANAGE": "boutique.manage",
        "BOUTIQUE_TERMS": "boutique.terms",
        "BOUTIQUE_PRODUCTS": "boutique.products",
        "BOUTIQUE_DUES": "boutique.dues",
        "BOUTIQUE_SETTLE": "boutique.settle",
        "BOUTIQUE_PAY": "boutique.pay",
        "BOUTIQUE_RETURNS": "boutique.returns",
        "BOUTIQUE_ACTIONS": [
            "boutique.view",
            "boutique.manage",
            "boutique.terms",
            "boutique.products",
            "boutique.dues",
            "boutique.settle",
            "boutique.pay",
            "boutique.returns"
        ],
        "RECEIVABLES_UNCOLLECTED_VIEW": "receivables.uncollected.view",
        "ACTIONS_VERSION": "2027-01",
        "INHERITED_FROM_SECTIONS": {
            "journal.reverse": {
                "since": "2026-12",
                "sections": [
                    "finance"
                ]
            },
            "books.close": {
                "since": "2026-12",
                "sections": [
                    "settings"
                ]
            },
            "bank.reconcile": {
                "since": "2026-12",
                "sections": [
                    "finance"
                ]
            },
            "paymob.settle": {
                "since": "2026-12",
                "sections": [
                    "finance"
                ]
            },
            "expense.delete": {
                "since": "2026-12",
                "sections": [
                    "expenses"
                ]
            },
            "purchase.delete": {
                "since": "2026-12",
                "sections": [
                    "purchases"
                ]
            },
            "stock.adjust": {
                "since": "2026-12",
                "sections": [
                    "inventory",
                    "products"
                ]
            },
            "stock.count": {
                "since": "2026-12",
                "sections": [
                    "inventory"
                ]
            },
            "boutique.view": {
                "since": "2027-01",
                "sections": [
                    "products"
                ]
            },
            "boutique.manage": {
                "since": "2027-01",
                "sections": [
                    "expenses"
                ]
            },
            "boutique.terms": {
                "since": "2027-01",
                "sections": [
                    "expenses"
                ]
            },
            "boutique.products": {
                "since": "2027-01",
                "sections": [
                    "products"
                ]
            },
            "boutique.dues": {
                "since": "2027-01",
                "sections": [
                    "expenses"
                ]
            },
            "boutique.settle": {
                "since": "2027-01",
                "sections": [],
                "actions": [
                    "invoice.approve"
                ]
            },
            "boutique.pay": {
                "since": "2027-01",
                "sections": [],
                "actions": [
                    "invoice.pay"
                ]
            },
            "boutique.returns": {
                "since": "2027-01",
                "sections": [
                    "expenses"
                ]
            }
        },
        "INBOX_VIEW": "whatsapp.inbox.view",
        "INBOX_REPLY": "whatsapp.inbox.reply",
        "INBOX_ACTIONS": [
            "whatsapp.inbox.view",
            "whatsapp.inbox.reply"
        ],
        "TRANSFER_ACTIONS": [
            "transfer.view",
            "transfer.viewAll",
            "transfer.create",
            "transfer.approve",
            "transfer.dispatch",
            "transfer.receive",
            "transfer.resolve",
            "supply.create"
        ],
        "ACTIONS": {
            "order.edit": "تعديل فواتير المبيعات وطلبات الموقع",
            "website.configure": "ضبط الموقع: التصميم والصفحات والنطاق",
            "order.websiteNotify": "تنبيهُ طلبات الموقع الإلكتروني",
            "preparation.cancel": "إلغاء طلب مبيعات",
            "customerInvoice.preparation.edit": "تعديل بيانات التجهيز والتسليم",
            "pos.movement": "قيد مبسّط من نقطة البيع",
            "credit.override": "ضبط ائتمان العميل وتجاوز حدّه",
            "customer.block_override": "تجاوز حظر البيع على عميل",
            "receipt.view": "عرض إشعارات الاستلام",
            "receipt.create": "تسجيل استلام بضاعة",
            "receipt.approve": "اعتماد استلام البضاعة",
            "receipt.reject": "رفض إشعار استلام",
            "invoice.view": "عرض سندات الموردين",
            "invoice.create": "إدخال سند مورّد",
            "invoice.approve": "اعتماد سند المورّد",
            "invoice.reject": "رفض سند المورّد",
            "invoice.override": "تجاوز عدم مطابقة سند المورّد",
            "invoice.pay": "سداد سندات الموردين",
            "payroll.view": "عرض مسيرة الرواتب",
            "payroll.approve": "اعتماد مسيرة الرواتب",
            "payroll.pay": "صرف الرواتب",
            "business.export": "تنزيل نسخة احتياطية من بيانات النشاط",
            "customerInvoice.issue": "إصدار فاتورة عميل",
            "customerInvoice.cancel": "إلغاء فاتورة عميل صادرة",
            "customerInvoice.editDraft": "تعديل فاتورة عميل مسودة",
            "customerInvoice.editIssued": "تصحيح فاتورة عميل صادرة غير مدفوعة",
            "customerInvoice.editPaid": "تصحيح فاتورة عميل مدفوعة جزئيًا أو كليًا",
            "customerInvoice.correctPeriod": "تصحيح فاتورة عميل من فترة سابقة أو مقفلة",
            "customerInvoice.history": "عرض سجل تعديلات وتصحيحات فواتير العملاء",
            "financialCorrection.approve": "اعتماد تصحيح مالي طلبه موظف آخر",
            "customerCreditNote.create": "إصدار إشعار دائن",
            "customerCreditNote.link": "ربط إشعار دائن سابق بطلبه",
            "customerPoints.adjust": "تصحيح رصيد نقاط العميل",
            "accountingPolicy.toggle": "تشغيل السياسات المحاسبية الجديدة وإطفاؤها",
            "boutique.movements": "عرض حركات البوتيك",
            "boutique.invoiceMoney": "مال البوتيك من فواتير العملاء",
            "boutique.holds": "المعلّق من أوراق البوتيك",
            "boutique.agreements": "الأسعار المتفق عليها مع البوتيكات",
            "customerPayment.create": "تسجيل تحصيل من عميل",
            "customerPayment.cancel": "إلغاء تحصيل عميل",
            "paymentLink.create": "إنشاء روابط الدفع",
            "attachment.view": "فتح مرفقات المستندات المالية",
            "transfer.view": "مشاهدة تحويلات فروعه",
            "transfer.viewAll": "مشاهدة جميع تحويلات النشاط",
            "transfer.create": "إنشاء طلب نقل مخزون",
            "transfer.approve": "الموافقة على النقل وطلبات التزويد",
            "transfer.dispatch": "تجهيز البضاعة وتأكيد الإرسال",
            "transfer.receive": "تأكيد استلام التحويل",
            "transfer.resolve": "معالجة فرق الاستلام",
            "supply.create": "إنشاء طلب تزويد",
            "journal.reverse": "عكس قيد يدوي",
            "books.close": "إقفال الدفاتر وتاريخ آخر إقرار",
            "bank.reconcile": "مطابقة كشف البنك",
            "paymob.settle": "تسويات Paymob",
            "expense.delete": "حذف مصروف واستعادته",
            "purchase.delete": "حذف أمر شراء",
            "stock.adjust": "تسوية كمية المخزون",
            "stock.count": "اعتماد نتيجة الجرد",
            "stock.countApprove": "اعتماد الجرد المعتمد قبل تشغيل خصم المخزون",
            "boutique.view": "عرض البوتيكات",
            "boutique.manage": "إنشاء البوتيك وتعديل بياناته وأرشفته",
            "boutique.terms": "تغيير نسبة العمولة والسعر المتفق عليه",
            "boutique.products": "ربط المنتجات بالبوتيك وفك الربط",
            "boutique.dues": "عرض مستحقات البوتيك وكشوفه",
            "boutique.settle": "إصدار ورقة تسوية البوتيك",
            "boutique.pay": "سداد مستحقات البوتيك",
            "boutique.returns": "تحديد من يتحمّل مرتجع البوتيك",
            "receivables.uncollected.view": "عرض الطلبات والفواتير غير المحصّلة"
        },
        "ACTION_ROLES": {
            "order.edit": [
                "admin",
                "manager"
            ],
            "website.configure": [
                "admin",
                "manager"
            ],
            "order.websiteNotify": [
                "admin",
                "manager",
                "sales",
                "delivery"
            ],
            "preparation.cancel": [
                "admin",
                "manager"
            ],
            "customerInvoice.preparation.edit": [
                "admin"
            ],
            "pos.movement": [
                "admin",
                "manager"
            ],
            "credit.override": [
                "admin",
                "manager"
            ],
            "customer.block_override": [
                "admin"
            ],
            "business.export": [
                "admin"
            ],
            "receipt.view": [
                "admin",
                "manager",
                "accountant",
                "inventory"
            ],
            "receipt.create": [
                "admin",
                "manager",
                "inventory"
            ],
            "invoice.view": [
                "admin",
                "manager",
                "accountant",
                "inventory"
            ],
            "invoice.create": [
                "admin",
                "manager",
                "inventory"
            ],
            "attachment.view": [
                "admin",
                "manager",
                "accountant",
                "inventory"
            ],
            "receipt.approve": [
                "admin",
                "manager"
            ],
            "receipt.reject": [
                "admin",
                "manager"
            ],
            "invoice.approve": [
                "admin",
                "manager"
            ],
            "invoice.reject": [
                "admin",
                "manager"
            ],
            "invoice.override": [
                "admin"
            ],
            "invoice.pay": [
                "admin",
                "manager"
            ],
            "customerInvoice.issue": [
                "admin",
                "manager",
                "accountant"
            ],
            "customerPayment.create": [
                "admin",
                "manager",
                "accountant"
            ],
            "customerPayment.cancel": [
                "admin",
                "manager"
            ],
            "paymentLink.create": [
                "admin",
                "manager",
                "accountant"
            ],
            "customerCreditNote.create": [
                "admin",
                "manager",
                "accountant"
            ],
            "customerCreditNote.link": [
                "admin"
            ],
            "customerPoints.adjust": [
                "admin"
            ],
            "accountingPolicy.toggle": [
                "admin"
            ],
            "boutique.movements": [
                "admin"
            ],
            "boutique.invoiceMoney": [
                "admin"
            ],
            "boutique.holds": [
                "admin"
            ],
            "boutique.agreements": [
                "admin"
            ],
            "customerInvoice.cancel": [
                "admin",
                "manager"
            ],
            "customerInvoice.editDraft": [
                "admin"
            ],
            "customerInvoice.editIssued": [
                "admin"
            ],
            "customerInvoice.editPaid": [
                "admin"
            ],
            "customerInvoice.correctPeriod": [
                "admin"
            ],
            "customerInvoice.history": [
                "admin"
            ],
            "financialCorrection.approve": [
                "admin"
            ],
            "payroll.view": [
                "admin",
                "manager",
                "accountant"
            ],
            "payroll.approve": [
                "admin",
                "manager"
            ],
            "payroll.pay": [
                "admin",
                "manager"
            ],
            "transfer.view": [
                "admin",
                "manager",
                "inventory"
            ],
            "transfer.viewAll": [
                "admin"
            ],
            "transfer.create": [
                "admin",
                "manager"
            ],
            "transfer.approve": [
                "admin"
            ],
            "transfer.dispatch": [
                "admin",
                "manager",
                "inventory"
            ],
            "transfer.receive": [
                "admin",
                "manager",
                "inventory"
            ],
            "transfer.resolve": [
                "admin"
            ],
            "supply.create": [
                "admin",
                "manager"
            ],
            "journal.reverse": [
                "admin"
            ],
            "books.close": [
                "admin"
            ],
            "bank.reconcile": [
                "admin"
            ],
            "paymob.settle": [
                "admin"
            ],
            "expense.delete": [
                "admin"
            ],
            "purchase.delete": [
                "admin"
            ],
            "stock.adjust": [
                "admin"
            ],
            "stock.count": [
                "admin"
            ],
            "stock.countApprove": [
                "admin"
            ],
            "boutique.view": [
                "admin",
                "manager",
                "inventory",
                "sales"
            ],
            "boutique.manage": [
                "admin"
            ],
            "boutique.terms": [
                "admin"
            ],
            "boutique.products": [
                "admin"
            ],
            "boutique.dues": [
                "admin"
            ],
            "boutique.settle": [
                "admin"
            ],
            "boutique.pay": [
                "admin"
            ],
            "boutique.returns": [
                "admin"
            ],
            "receivables.uncollected.view": [
                "admin"
            ]
        },
        "LEGACY_SECTION_ACTIONS": {
            "inventory": [
                "receipt.view",
                "attachment.view"
            ],
            "purchases": [
                "receipt.create",
                "invoice.view",
                "invoice.create",
                "invoice.pay",
                "attachment.view"
            ],
            "orders": [
                "customerInvoice.issue",
                "customerInvoice.cancel",
                "customerCreditNote.create"
            ],
            "finance": [
                "customerPayment.create"
            ],
            "employees": [
                "payroll.view",
                "payroll.approve",
                "payroll.pay"
            ],
            "expenses": [
                "attachment.view"
            ]
        },
        "ACTION_HINTS": {
            "accountingPolicy.toggle": "تشغيل سياسةٍ محاسبيةٍ جديدة لهذا المتجر أو إطفاؤها من «الإعدادات ← السياسات المحاسبية»، بعد قراءة تحذيرها وتأكيده: تسري على ما يصدر من لحظتها، ولا تمسّ ما صدر قبلها. لصاحب النشاط وحده، ولا يُمنح بقسم «الإعدادات» ولا بالدور.",
            "boutique.movements": "قراءة «حركات البوتيك»: ما سُجّل لكلّ بوتيكٍ وما سُدّد له وما رُدّ منه، بمستنده وقيده. تُفتح حين تُشغَّل سياسةُ صفوف مال البوتيكات وحدها. لصاحب النشاط، ولغيره باسمه — لا يرثها قسمٌ ولا دور.",
            "boutique.invoiceMoney": "مراجعة ما لم يدخل حساب البوتيك من فواتير العملاء، ونافذة الفاتورة في قسم مبيعات البوتيك، وتسجيل حال قطع البوتيك في باقات الفواتير. تُفتح حين تُشغَّل سياستها وحدها. لصاحب النشاط، ولغيره باسمه — لا يرثها قسمٌ ولا دور.",
            "boutique.holds": "الإفراج عمّا عُلّق من أوراق البوتيك ومراجعته وسداده — مالٌ عُلّق لأنّ تحصيل بيعه أُلغي بعد الورقة. يُفتح حين تُشغَّل سياسته وحدها، أو بقي في المتجر معلّقٌ منها. لصاحب النشاط، ولغيره باسمه — لا يرثه قسمٌ ولا دور.",
            "boutique.agreements": "كتابة سعرٍ متفقٍ عليه لصنف بوتيك بتاريخه ومرجعه. يُفتح حين تُشغَّل سياسة السعر المتفق عليه وحدها. لصاحب النشاط، ولغيره باسمه — لا يرثه قسمٌ ولا دور.",
            "customerPayment.create": "تسجيل مالٍ قُبض فعلًا من العميل (نقدًا أو ببطاقة أو تحويل أو شيك). غيرُ «إنشاء روابط الدفع».",
            "business.export": "تنزيل النسخة الاحتياطية الكاملة وأرشيف الشهر والأسبوع: فيها كلّ الفروع والرواتب وأسعار الشراء والعملاء والدفتر. لصاحب النشاط وحده، ولا يُمنح بقسم «الإعدادات» ولا بالدور.",
            "customerPayment.cancel": "إلغاء سند قبض مسجَّل بسببٍ يُكتب، وتسجيل ارتداد الشيك: يُعكس قيدُه ويعود الدَّين على العميل. لا يُمنح بقسم «المالية» ولا بتسجيل التحصيل.",
            "paymentLink.create": "إنشاء رابط دفع Paymob لفاتورة عميل أو لعميل، ونسخه وإرساله. لا يسجّل تحصيلًا ولا يفتح شاشات المالية ولا إعدادات Paymob ولا يلغي رابطًا — والمال يُسجَّل حين تؤكّد Paymob الدفع وحدها.",
            "customerInvoice.preparation.edit": "من لوحة التجهيز: تعديل موعد التسليم والمستلم وهاتفه والعنوان والفرع ونوع التسليم والتعليمات والملاحظات وبطاقة الهدية لمهمة فاتورة عميل لم تُسلَّم، ولو بعد سدادها. لا يغيّر بندًا ولا سعرًا ولا ضريبة ولا تحصيلًا.",
            "preparation.cancel": "إلغاء الطلب من صفحته في «المبيعات» أو من لوحة التجهيز: يعيد المخزون والنقاط والكوبون ويعكس قيد الإيراد.",
            "customerInvoice.editDraft": "تعديل بنود المسودة وعميلها وتواريخها قبل الإصدار. لا قيد ولا ذمة.",
            "customerInvoice.editIssued": "تصحيح فاتورة صادرة لم يُدفع منها شيء: تبقى الفاتورة كما صدرت، ويصدر إشعار دائن لما نقص أو إشعار مدين لما زاد برقمه وتاريخه وقيده. وإلغاؤها وإصدار بديلة لعميل آخر يحتاج معه «إلغاء فاتورة عميل صادرة».",
            "customerInvoice.editPaid": "تصحيح فاتورة دُفع منها جزء أو كلها بإشعار دائن أو مدين: المقبوض لا يُمس، والفرق يصير باقيًا على العميل أو رصيدًا دائنًا له. لا يُرد مال تلقائيًا.",
            "customerInvoice.correctPeriod": "تصحيح فاتورة من شهر مضى أو فترة مقفلة: يصدر مستند التصحيح بتاريخ اليوم وأثره في الفترة الحالية، ولا تُمس الفترة المقفلة.",
            "customerInvoice.history": "قراءة ما كانت عليه الفاتورة قبل كل تعديل وتصحيح، ومن صحّحها ومتى ولماذا، ومستندات التصحيح.",
            "financialCorrection.approve": "حين يفعّل صاحب النشاط «الاعتماد الثنائي»: مراجعة ما طلبه موظف آخر من تصحيح فاتورة صادرة أو مدفوعة، أو إشعار دائن يدوي، أو إلغاء فاتورة صادرة، أو استبدالها لعميل آخر، واعتماده أو رفضه بسبب. لا يعتمد أحد طلبه.",
            "order.edit": "يسمح بتعديل كمية البنود أو وسيلة الدفع في نفس يوم البيع، سواء كانت الفاتورة من نقطة البيع أو الموقع الإلكتروني. وحيث فُتحت الميزة للنشاط: إضافة صنف أو استبداله في يوم البيع، وتعديل ملاحظة المنتج، وتحصيل المتبقّي.",
            "transfer.view": "سندات النقل وطلبات التزويد التي تخصّ الفروع المسندة إليه.",
            "transfer.viewAll": "سندات النقل وطلبات التزويد في كل فروع النشاط، ولو لم يُسنَد إليها.",
            "transfer.create": "طلب نقل بضاعة من فرعٍ مسند إليه أو إليه. لا يحرّك المخزون حتى يُعتمد ويُرسل.",
            "transfer.approve": "اعتماد طلبات النقل والتزويد أو رفضها لفروعٍ مسندة إليه. لا يعتمد طلبًا قدّمه هو.",
            "transfer.dispatch": "تجهيز السند المعتمد وتأكيد إرساله من فرعٍ مسند إليه: تخرج الكمية من رفّ المصدر وتصير قيد النقل.",
            "transfer.receive": "تأكيد الكميات التي وصلت إلى فرعٍ مسند إليه: تدخل رفّه، وما نقص يبقى فرقًا معلّقًا.",
            "transfer.resolve": "تسوية فرق الاستلام بسببٍ يُكتب: فُقد أو تلف (يُقيَّد خسارة)، أو أُعيد إلى المصدر، أو وصل متأخرًا.",
            "supply.create": "طلب بضاعة لفرعٍ مسند إليه من الإدارة. لا يحرّك المخزون.",
            "books.close": "تغيير تاريخ «الدفاتر مقفلة حتى» وتاريخ «آخر إقرار قُدِّم» في الإعدادات. يحتاج معه قسم «الإعدادات»، وحفظ الإعدادات الأخرى لا يحتاجه.",
            "stock.adjust": "تسوية المخزون وحركته اليدوية، وتغيير كمية منتج قائم من نموذجه أو التعديل السريع أو الاستيراد. الكمية الافتتاحية لمنتج جديد لا تحتاجه.",
            "boutique.view": "فتح شاشة البوتيكات وقائمة أصناف كل بوتيك. لا يعرض عمولةً ولا مستحقًّا ولا يغيّر شيئًا.",
            "boutique.manage": "إضافة بوتيك، وتعديل اسمه وهاتفه وملاحظاته، وإيقافه أو أرشفته، وحذف بوتيك بلا سجلٍّ مالي. نسبةُ العمولة وشرطُ المرتجع فعلٌ آخر.",
            "boutique.terms": "تغيير نسبة عمولة المتجر من البوتيك، والسعر المتفق عليه، وشرط المرتجع في الاتفاقية. يسري على ما يُباع بعده وحده.",
            "boutique.products": "إسناد صنفٍ إلى بوتيك أو نزعه منه، من شاشة البوتيك أو من نموذج المنتج. يغيّر لمن يُستحقّ ثمنُ ما يُباع بعده.",
            "boutique.dues": "قراءة كشف البوتيك ومستحقاته وأوراقه، والعمولة والصافي في التقارير. قراءةٌ لا تُصدر ولا تسدّد.",
            "boutique.settle": "إصدار ورقة تسوية لشهر: تُقيَّد مستحقًّا على المتجر. يحتاج معه «عرض مستحقات البوتيك وكشوفه».",
            "boutique.pay": "سداد ورقة البوتيك أو مستحقّ قطعه، واسترداد رصيده، واستلام المطالبة منه وخصمها من ورقة لاحقة. يحتاج معه «عرض مستحقات البوتيك وكشوفه».",
            "boutique.returns": "تقرير من يتحمّل مرتجعًا بعد ورقته: البوتيك أو المتجر. يحرّك المستحق أو المطالبة. يحتاج معه «عرض مستحقات البوتيك وكشوفه».",
            "receivables.uncollected.view": "قائمة للقراءة فقط بكل طلب وفاتورة لم يُحصَّلا كاملًا: الإجمالي والمدفوع والمتبقي وحالة التحصيل والمصدر. لا تحصّل ولا تعدّل ولا تلغي، فتلك صلاحيات منفصلة. يحتاج معها قسم «المالية»، ولا تُمنح بالقسم ولا بالوظيفة."
        },
        "SECTIONS": [
            "dashboard",
            "customers",
            "products",
            "orders",
            "marketing",
            "inventory",
            "finance",
            "expenses",
            "settings",
            "website",
            "integrations",
            "suppliers",
            "purchases",
            "employees",
            "pos",
            "reports",
            "preparation"
        ],
        "PANEL_ROLES": [
            "admin",
            "manager",
            "accountant",
            "inventory",
            "sales",
            "delivery"
        ],
        "ALWAYS_OPEN": [],
        "OUTSIDE_PANEL": [
            "pos"
        ],
        "ACTION_ROUTES": {
            "whatsappInbox": "whatsapp.inbox.view"
        },
        "ROUTES": {
            "dashboard": "admin.dashboard",
            "customers": "admin.customers.index",
            "products": "admin.products.index",
            "orders": "admin.orders.index",
            "marketing": "admin.marketing.loyalty",
            "inventory": "admin.inventory.index",
            "finance": "admin.finance.index",
            "expenses": "admin.expenses.index",
            "website": "admin.website.index",
            "integrations": "admin.integrations.index",
            "settings": "admin.settings.index",
            "suppliers": "admin.suppliers.index",
            "purchases": "admin.purchases.index",
            "employees": "admin.employees.index",
            "pos": "pos.index",
            "reports": "admin.reports.index",
            "preparation": "admin.preparation.index"
        },
        "SHELL": [
            "admin.search",
            "admin.currency.switch",
            "admin.language.update",
            "admin.notifications.feed",
            "admin.notifications.dismiss",
            "admin.notifications.clear",
            "admin.notifications.open",
            "admin.notifications.done",
            "admin.notifications.snooze",
            "admin.notifications.reopen",
            "admin.notifications.history",
            "admin.help.index",
            "admin.help.store",
            "admin.help.show",
            "admin.help.reply",
            "admin.help.attachment",
            "admin.live.stamp"
        ],
        "ALIASES": {
            "branches": "settings",
            "branch": "settings",
            "addons": "products",
            "seasons": "products",
            "boutiques": "products",
            "jobTitles": "employees",
            "payroll": "employees",
            "coupons": "marketing",
            "bank": "finance",
            "expenseTypes": "expenses",
            "goals": "dashboard",
            "alerts": "settings",
            "customOrders": "settings",
            "backup": "settings",
            "archives": "settings",
            "customerInvoices": "orders",
            "quotations": "orders",
            "projects": "orders",
            "deliveryNotes": "orders",
            "customerPayments": "finance",
            "setup": "settings",
            "activity": "settings",
            "devices": "settings",
            "store": "settings",
            "subscription": "settings"
        },
        "EXPORT_ALIASES": {
            "products": "products",
            "orders": "orders",
            "customers": "customers",
            "transactions": "finance",
            "expenses": "expenses",
            "inventory": "inventory",
            "reports": "reports",
            "suppliers": "suppliers"
        }
    },
    "SECTION_LABELS": {
        "dashboard": "لوحة التحكم",
        "customers": "العملاء",
        "products": "المنتجات",
        "orders": "المبيعات",
        "marketing": "أدوات التسويق",
        "inventory": "المخزون",
        "finance": "المالية",
        "expenses": "مصاريف شهرية",
        "settings": "الإعدادات",
        "website": "الموقع الإلكتروني",
        "integrations": "التطبيقات التكاملية",
        "suppliers": "الموردين",
        "purchases": "المشتريات",
        "employees": "الرواتب والموظفين",
        "pos": "نقطة البيع",
        "reports": "التقارير",
        "preparation": "لوحة التجهيز"
    },
    "ROLES": {
        "LABELS": {
            "super_admin": "مدير المنصة",
            "platform_sales": "مبيعات المنصة",
            "admin": "مدير نشاط",
            "manager": "مدير فرع",
            "accountant": "محاسب",
            "inventory": "مسؤول مخزون",
            "sales": "موظف مبيعات",
            "delivery": "مندوب توصيل",
            "cashier": "كاشير"
        },
        "STAFF": [
            "manager",
            "accountant",
            "inventory",
            "sales",
            "delivery",
            "cashier"
        ],
        "PLATFORM": [
            "super_admin",
            "platform_sales"
        ]
    },
    "PLAN_FEATURES": {
        "CAPABILITIES": {
            "reports_advanced": {
                "label": "التقارير المتقدّمة",
                "hint": "تحليلات الهالك وتصدير التقارير — والملخّصات على الشاشة تبقى للجميع"
            },
            "custom_permissions": {
                "label": "الصلاحيات المخصّصة",
                "hint": "تخصيص أقسام كل موظف يدويًّا — وأدوارُ النظام تبقى للجميع"
            },
            "loyalty": {
                "label": "برنامج الولاء",
                "hint": "النقاط واستبدالها عند الصندوق"
            },
            "whatsapp": {
                "label": "إشعارات واتساب",
                "hint": "إرسال حالة الطلب إلى العميل"
            },
            "website": {
                "label": "الموقع الإلكتروني",
                "hint": "بناء الموقع ونشره ونطاقه — والموقع العام وطلباته لا تُخدم بدونها"
            },
            "marketing_tools": {
                "label": "أدوات التسويق",
                "hint": "تقييمات العملاء والكوبونات والعروض — والولاء وواتساب لهما قدرتاهما"
            },
            "integrations": {
                "label": "التطبيقات التكاملية",
                "hint": "ربط المتجر بالخدمات الخارجية وضبطها من «التطبيقات التكاملية»"
            },
            "enterprise_transfers": {
                "label": "نقل المخزون بين الفروع",
                "hint": "سندات النقل والموافقة والإرسال والاستلام ومعالجة الفروقات وسجلّها"
            },
            "enterprise_replenishment": {
                "label": "طلبات تزويد الفروع",
                "hint": "تطلب الفروع البضاعة وتعتمدها الإدارة سندَ نقل — تحتاج «نقل المخزون بين الفروع»"
            },
            "enterprise_branch_analytics": {
                "label": "أداء الفروع",
                "hint": "لوحة مركزية تقارن مبيعات الفروع وأرباحها ومخزونها"
            },
            "enterprise_weekly_report": {
                "label": "التقرير الأسبوعي للفروع",
                "hint": "ملخّص أسبوعيّ لكلّ الفروع داخل اللوحة"
            },
            "enterprise_alerts": {
                "label": "التنبيهات المركزية للفروع",
                "hint": "تنبيهات طلبات التزويد والتحويلات المتأخرة وفروق الاستلام ونقص مخزون الفروع"
            }
        },
        "ENTERPRISE": [
            "enterprise_transfers",
            "enterprise_replenishment",
            "enterprise_branch_analytics",
            "enterprise_weekly_report",
            "enterprise_alerts"
        ]
    },
    "PLAN_LIMITS": {
        "branches": {
            "column": "max_branches",
            "label": "الفروع"
        },
        "employees": {
            "column": "max_employees",
            "label": "الموظفين"
        },
        "products": {
            "column": "max_products",
            "label": "المنتجات"
        }
    },
    "CATALOG": {
        "POS": "pos",
        "GIFT_ORDERS": "gift_orders",
        "OWN_NUMBER": "whatsapp_own_number",
        "BRANCHES": "branches",
        "WA_BUSINESS_APP": "whatsapp_business_app",
        "WA_API": "whatsapp_api",
        "INSTAGRAM": "instagram",
        "INTEGRATIONS": [
            "whatsapp_business_app",
            "whatsapp_api",
            "instagram"
        ],
        "SEPARATE_NOTES": {
            "whatsapp_business_app": "خدمةٌ باشتراكٍ مستقلّ عن باقتك — ليست ضمنها ولا مجّانيّة.",
            "whatsapp_api": "خدمةٌ باشتراكٍ مستقلّ عن باقتك — ورسومُ الرسائل تُدفع لـMeta مباشرةً ولا تدخل في الاشتراك.",
            "instagram": "خدمةٌ باشتراكٍ مستقلّ عن باقتك — ليست ضمنها ولا مجّانيّة."
        },
        "CAPABILITIES": {
            "pos": "نظام الكاشير ونقاط البيع",
            "website": "الموقع الإلكتروني",
            "marketing_tools": "أدوات التسويق",
            "loyalty": "برنامج الولاء",
            "whatsapp": "إشعارات واتساب",
            "gift_orders": "الهدايا والطلبات المخصّصة",
            "whatsapp_own_number": "ربط واتساب برقم المتجر",
            "branches": "فروعٌ فوق سقف الباقة",
            "whatsapp_business_app": "واتساب بزنس (تطبيق الأعمال)",
            "whatsapp_api": "واتساب API",
            "instagram": "ربط إنستقرام"
        },
        "FEATURE_KEYS": [
            "pos",
            "website",
            "marketing_tools",
            "loyalty",
            "whatsapp"
        ],
        "PAID": "paid",
        "FREE": "free",
        "QUOTE": "quote",
        "PRICING": [
            "paid",
            "free",
            "quote"
        ],
        "UNIT_STORE": "store",
        "UNIT_BRANCH": "branch",
        "UNIT_USAGE": "usage",
        "UNITS": [
            "store",
            "branch",
            "usage"
        ],
        "CYCLES": [
            "monthly",
            "semiannual",
            "yearly"
        ],
        "ELIGIBLE": "eligible",
        "INCLUDED": "included",
        "MODES": [
            "eligible",
            "included"
        ],
        "MAX_QUANTITY": 50,
        "DESCRIPTIONS": {
            "pos": "البيع من صندوق المحلّ وإصدار الإيصالات ومتابعة جلسات الكاشير.",
            "website": "متجرٌ إلكترونيٌّ باسمك يستقبل طلبات زبائنك وتديرها من لوحتك.",
            "marketing_tools": "الكوبونات والعروض وتقييمات العملاء.",
            "loyalty": "نقاطٌ يجمعها عملاؤك من مشترياتهم ويستبدلونها عند الصندوق.",
            "whatsapp": "إرسال حالة الطلب إلى العميل عبر واتساب.",
            "gift_orders": "طلبات الإهداء ببيانات المستلم ومناسبته، والطلبات المخصّصة بحقولها.",
            "whatsapp_own_number": "إرسال رسائل متجرك من رقم واتساب الخاص به بدل الرقم المشترك.",
            "branches": "فروعٌ فوق حدّ الفروع في باقتك.",
            "whatsapp_business_app": "ربط رقم تطبيق واتساب للأعمال الخاص بمتجرك وإدارة محادثاته.",
            "whatsapp_api": "ربط واتساب API الخاص بمتجرك للقوالب والحملات والردود الآلية.",
            "instagram": "ربط حساب إنستقرام الخاص بمتجرك وإدارة رسائله."
        },
        "CODE_MAX": 40
    },
    "PRICING": {
        "LEGACY": "legacy",
        "ADDONS": "addons_v1",
        "POLICIES": [
            "legacy",
            "addons_v1"
        ]
    },
    "AGREEMENT": {
        "PLAN": "plan",
        "CUSTOM": "custom",
        "UNLIMITED": "unlimited"
    },
    "PLAN_CODE_BASIC": "basic",
    "ACTIVITY": {
        "ICONS": {
            "created": "plus-circle",
            "updated": "pencil",
            "deleted": "trash-2",
            "login": "log-in",
            "logout": "log-out",
            "checkout": "shopping-cart",
            "status": "refresh-cw",
            "settings": "settings",
            "hold": "pause-circle",
            "shift": "clock",
            "report": "file-text",
            "backup": "database-backup",
            "restore": "database",
            "return": "undo-2",
            "support": "shield-alert"
        },
        "COLORS": {
            "created": "success",
            "updated": "info",
            "deleted": "danger",
            "login": "primary",
            "logout": "gray",
            "checkout": "success",
            "status": "warning",
            "settings": "primary",
            "hold": "warning",
            "shift": "info",
            "report": "info",
            "backup": "primary",
            "restore": "warning",
            "return": "danger",
            "support": "warning"
        }
    },
    "INBOX": {
        "VIEW": "view",
        "REPLY": "reply",
        "LEVELS": [
            "view",
            "reply"
        ]
    },
    "ACCOUNT_DOMAIN": "@abaadapp.om",
    "TILL_REVIEW_SUBJECT": "till_review",
    "BOUTIQUE_SUBJECTS": [
        "boutique_settlement",
        "boutique"
    ],
    "INVOICE_STOCK": {
        "KEY": "invoice_stock",
        "KILL": "accounting_policy_kill.invoice_stock",
        "AVAILABLE": false
    },
    "SETTINGS": {
        "KEYS": {
            "shop_name": {
                "section": "business",
                "label": "اسم المتجر",
                "rules": [
                    "sometimes",
                    "required",
                    "string",
                    "max:120"
                ]
            },
            "shop_name_en": {
                "section": "business",
                "label": "اسم المتجر بالإنجليزية",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "max:120"
                ]
            },
            "cr_number": {
                "section": "business",
                "label": "رقم السجل التجاري",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "max:30"
                ]
            },
            "email": {
                "section": "business",
                "label": "البريد الإلكتروني",
                "rules": [
                    "sometimes",
                    "nullable",
                    "email",
                    "max:120"
                ]
            },
            "phone": {
                "section": "business",
                "label": "رقم الهاتف",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "max:40"
                ]
            },
            "address": {
                "section": "business",
                "label": "العنوان",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "max:500"
                ]
            },
            "vat_enabled": {
                "section": "finance",
                "label": "تفعيل ضريبة القيمة المضافة",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "vat_rate": {
                "section": "finance",
                "label": "نسبة الضريبة",
                "rules": [
                    "sometimes",
                    "nullable",
                    "numeric",
                    "min:0",
                    "max:100"
                ]
            },
            "vat_number": {
                "section": "finance",
                "label": "الرقم الضريبي",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "max:30"
                ]
            },
            "vat_filed_through": {
                "section": "finance",
                "label": "آخر إقرار قُدِّم",
                "rules": [
                    "sometimes",
                    "nullable",
                    "date",
                    "before:today"
                ]
            },
            "books_closed_through": {
                "section": "finance",
                "label": "الدفاتر مقفلة حتى",
                "rules": [
                    "sometimes",
                    "nullable",
                    "date",
                    "before:today"
                ]
            },
            "tax_mode": {
                "section": "finance",
                "label": "طريقة الاحتساب",
                "rules": [
                    "sometimes",
                    "nullable",
                    "in:inclusive,exclusive"
                ]
            },
            "currency": {
                "section": "finance",
                "label": "العملة",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "size:3",
                    "alpha"
                ]
            },
            "decimals": {
                "section": "finance",
                "label": "عدد الخانات العشرية",
                "rules": [
                    "sometimes",
                    "nullable",
                    "integer",
                    "min:0",
                    "max:4"
                ]
            },
            "symbol_pos": {
                "section": "finance",
                "label": "موضع الرمز",
                "rules": [
                    "sometimes",
                    "nullable",
                    "in:before,after"
                ]
            },
            "pay_cash": {
                "section": "finance",
                "label": "الدفع نقدًا",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "pay_card": {
                "section": "finance",
                "label": "الدفع بالبطاقة",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "pay_transfer": {
                "section": "finance",
                "label": "الدفع بالتحويل",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "pay_credit": {
                "section": "finance",
                "label": "البيع الآجل",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "customer_alerts_enabled": {
                "section": "customers",
                "label": "تفعيل تنبيهات العملاء",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "show_customer_notes_in_pos": {
                "section": "customers",
                "label": "إظهار ملاحظة العميل عند البيع",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "customer_sale_blocking_enabled": {
                "section": "customers",
                "label": "السماح بحظر البيع لعميل",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "customer_block_manager_override": {
                "section": "customers",
                "label": "السماح للمدير بتجاوز حظر البيع",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "customer_birthdays_enabled": {
                "section": "customers",
                "label": "تفعيل أعياد ميلاد العملاء",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "customer_birthday_pos_reminder": {
                "section": "customers",
                "label": "إظهار تنبيه عيد الميلاد في نقطة البيع",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "customer_birthday_reminder_days": {
                "section": "customers",
                "label": "التنبيه قبل عيد الميلاد بـ",
                "rules": [
                    "sometimes",
                    "integer",
                    "min:0",
                    "max:30"
                ]
            },
            "inv_prefix": {
                "section": "templates",
                "label": "بادئة رقم الفاتورة",
                "rules": [
                    "sometimes",
                    "nullable",
                    "string",
                    "max:12",
                    "not_regex:/[%_\\\\]/"
                ]
            },
            "inv_start": {
                "section": "templates",
                "label": "رقم البداية",
                "rules": [
                    "sometimes",
                    "nullable",
                    "integer",
                    "min:1"
                ]
            },
            "staff_sees_performance": {
                "section": "permissions",
                "label": "إظهار أدائه للموظّف",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "dual_approval_corrections": {
                "section": "permissions",
                "label": "الاعتماد الثنائي للتصحيحات المالية",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "notify_new_order": {
                "section": "notifications",
                "label": "بريدٌ عند كل طلب جديد",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "notify_smart_alerts": {
                "section": "notifications",
                "label": "التنبيهات الذكية",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "notify_daily_summary": {
                "section": "notifications",
                "label": "ملخّص الأداء اليومي",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            },
            "notify_dormant_customers": {
                "section": "notifications",
                "label": "تنبيه العملاء الراكدين",
                "rules": [
                    "sometimes",
                    "boolean"
                ]
            }
        },
        "PROFILE": {
            "shop_name": "name",
            "shop_name_en": "name_en",
            "phone": "phone",
            "email": "email",
            "address": "address"
        },
        "SECTIONS": {
            "business": "بيانات النشاط",
            "finance": "الضرائب والعملة والدفع",
            "templates": "قوالب الأوراق",
            "permissions": "صلاحيات الموظفين",
            "notifications": "الإشعارات",
            "customers": "العملاء"
        }
    },
    "POS_ORDER_CHANNEL": "pos",
    "DEVICE_ACTIVE": "نشط",
    "CURRENCY_SYMBOLS": {
        "OMR": "ر.ع",
        "AED": "د.إ",
        "SAR": "ر.س",
        "KWD": "د.ك",
        "BHD": "د.ب",
        "QAR": "ر.ق",
        "JOD": "د.أ",
        "EGP": "ج.م",
        "USD": "$",
        "EUR": "€",
        "GBP": "£"
    },
    "LOCALES": [
        "ar",
        "en"
    ],
    "APP_TZ": "Asia/Muscat"
}
