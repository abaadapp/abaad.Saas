// حُرّر بيدٍ لقسم «صفحة الروابط» (bio) على Node وحده: لا يُعاد توليدُه، فتُمحى (.claude/rules/node.md)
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
        "BIO_CONFIGURE": "bio.configure",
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
        "ACTIONS_VERSION": "2027-02",
        "INHERITED_SECTIONS": {
            "bio": {
                "since": "2027-02",
                "actions": [
                    "website.configure"
                ]
            }
        },
        "INHERITED_FROM_SECTIONS": {
            "bio.configure": {
                "since": "2027-02",
                "sections": [],
                "actions": [
                    "website.configure"
                ]
            },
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
            "bio.configure": "ضبط صفحة الروابط ونشرها",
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
            "bio.configure": [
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
            "bio",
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
            "bio": "admin.bio.index",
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
    "TENANCY_MESSAGES": {
        "user_suspended": "حسابك موقوف. راجع صاحب النشاط.",
        "user_removed": "لم يعد هذا الحساب موجودًا. راجع صاحب النشاط.",
        "business_disabled": "حساب المتجر معطَّل. تواصل مع الدعم.",
        "subscription_expired": "انتهى اشتراك المتجر. جدّده لمتابعة العمل.",
        "awaiting_payment": "اشتراك متجرك بانتظار السداد — يُفتح حسابك حين يُسجَّل سداد فاتورته. تواصل مع أبعاد على واتساب 71141624."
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
        "bio": "صفحة الروابط",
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
        "KIND_ADDON": "addon",
        "KIND_INTEGRATION": "integration",
        "KINDS": [
            "addon",
            "integration"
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
    "PLAN_BASIC_CODES": [
        "basic",
        "ecommerce_basic"
    ],
    "MODULES": {
        "module_preparation": [
            "preparation"
        ],
        "module_purchases": [
            "purchases",
            "suppliers"
        ],
        "module_finance": [
            "finance",
            "expenses"
        ],
        "module_payroll": [
            "employees"
        ],
        "module_reports": [
            "reports"
        ]
    },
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
    "VAT_DEFAULT_OFF_FROM": "2026-10-25 00:00:00",
    "SHOP_PLACEHOLDERS": [
        "متجري",
        "My store",
        "نظام Abad POS",
        "Abad POS system"
    ],
    "TRASH": {
        "WINDOW_DAYS": 90,
        "STOCK_LOSS_METHOD": "قيد داخلي",
        "EXPENSE": "App\\Models\\Expense",
        "PAID": "مدفوع",
        "SOLD_SQL": "(EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = products.id AND oi.boutique_id IS NOT NULL) OR EXISTS (SELECT 1 FROM boutique_component_dues bcd WHERE bcd.product_id = products.id))",
        "KEPT_SQL": "(products.quantity <> 0 OR EXISTS (SELECT 1 FROM branch_stocks bs WHERE bs.product_id = products.id AND bs.quantity <> 0) OR EXISTS (SELECT 1 FROM stock_adjustments sa WHERE sa.product_id = products.id) OR EXISTS (SELECT 1 FROM recipe_items ri WHERE ri.component_product_id = products.id))",
        "CUSTOMER_KEPT_SQL": "(EXISTS (SELECT 1 FROM customer_invoices cp WHERE cp.customer_id = customers.id) OR EXISTS (SELECT 1 FROM customer_payments cp WHERE cp.customer_id = customers.id) OR EXISTS (SELECT 1 FROM customer_payment_links cp WHERE cp.customer_id = customers.id))"
    },
    "PORTAL": {
        "BUSINESS": 5,
        "LABEL": "ribbon",
        "STAFF": "ribbon_portal_staff",
        "STOPPED": "staff",
        "LIFTED": "staff_lifted",
        "URL": "https://ribbon.abaadapp.om/my",
        "QR": "data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgMjQwIDI0MCIgc2hhcGUtcmVuZGVyaW5nPSJjcmlzcEVkZ2VzIiB2ZXJzaW9uPSIxLjEiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgd2lkdGg9IjI0MCIgaGVpZ2h0PSIyNDAiPjxyZWN0IHg9IjAiIHk9IjAiIHdpZHRoPSIyNDAiIGhlaWdodD0iMjQwIiBmaWxsPSIjZmZmZmZmIi8+PHJlY3QgeD0iMCIgeT0iMCIgd2lkdGg9IjU3LjkzMTAzNDQ4Mjc1OSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjAiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSIwIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEwNy41ODYyMDY4OTY1NSIgeT0iMCIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNDAuNjg5NjU1MTcyNDEiIHk9IjAiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTgyLjA2ODk2NTUxNzI0IiB5PSIwIiB3aWR0aD0iNTcuOTMxMDM0NDgyNzU5IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjMzLjEwMzQ0ODI3NTg2MiIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNDguOTY1NTE3MjQxMzgiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMzEuNzI0MTM3OTMxMDMiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIwIiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTYuNTUxNzI0MTM3OTMxIiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSIyNC44Mjc1ODYyMDY4OTciIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNDkuNjU1MTcyNDEzNzkzIiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTkuMzEwMzQ0ODI3NTg2IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSIyNC44Mjc1ODYyMDY4OTciIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQ4Ljk2NTUxNzI0MTM4IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTgyLjA2ODk2NTUxNzI0IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSIyNC44Mjc1ODYyMDY4OTciIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjMxLjcyNDEzNzkzMTAzIiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQ5LjY1NTE3MjQxMzc5MyIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjExNS44NjIwNjg5NjU1MiIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE0MC42ODk2NTUxNzI0MSIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE4Mi4wNjg5NjU1MTcyNCIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5OC42MjA2ODk2NTUxNyIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIzMS43MjQxMzc5MzEwMyIgeT0iMjQuODI3NTg2MjA2ODk3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNi41NTE3MjQxMzc5MzEiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5MS4wMzQ0ODI3NTg2MjEiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMDcuNTg2MjA2ODk2NTUiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMjQuMTM3OTMxMDM0NDgiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNDguOTY1NTE3MjQxMzgiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxOTguNjIwNjg5NjU1MTciIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMzEuNzI0MTM3OTMxMDMiIHk9IjMzLjEwMzQ0ODI3NTg2MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIwIiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNDkuNjU1MTcyNDEzNzkzIiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTA3LjU4NjIwNjg5NjU1IiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTY1LjUxNzI0MTM3OTMxIiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTgyLjA2ODk2NTUxNzI0IiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjMxLjcyNDEzNzkzMTAzIiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iNTcuOTMxMDM0NDgyNzU5IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjY2LjIwNjg5NjU1MTcyNCIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjgyLjc1ODYyMDY4OTY1NSIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9Ijk5LjMxMDM0NDgyNzU4NiIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjExNS44NjIwNjg5NjU1MiIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEzMi40MTM3OTMxMDM0NSIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE0OC45NjU1MTcyNDEzOCIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2NS41MTcyNDEzNzkzMSIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE4Mi4wNjg5NjU1MTcyNCIgeT0iNDkuNjU1MTcyNDEzNzkzIiB3aWR0aD0iNTcuOTMxMDM0NDgyNzU5IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjkxLjAzNDQ4Mjc1ODYyMSIgeT0iNTcuOTMxMDM0NDgyNzU5IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjExNS44NjIwNjg5NjU1MiIgeT0iNTcuOTMxMDM0NDgyNzU5IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE0OC45NjU1MTcyNDEzOCIgeT0iNTcuOTMxMDM0NDgyNzU5IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyNC44Mjc1ODYyMDY4OTciIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjU3LjkzMTAzNDQ4Mjc1OSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5MS4wMzQ0ODI3NTg2MjEiIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMDcuNTg2MjA2ODk2NTUiIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjQxLjM3OTMxMDM0NDgyOCIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNTcuMjQxMzc5MzEwMzQiIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNzMuNzkzMTAzNDQ4MjgiIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxOTguNjIwNjg5NjU1MTciIHk9IjY2LjIwNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMTUuMTcyNDEzNzkzMSIgeT0iNjYuMjA2ODk2NTUxNzI0IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQxLjM3OTMxMDM0NDgyOCIgeT0iNzQuNDgyNzU4NjIwNjkiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSI3NC40ODI3NTg2MjA2OSIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9Ijc0LjQ4Mjc1ODYyMDY5IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjExNS44NjIwNjg5NjU1MiIgeT0iNzQuNDgyNzU4NjIwNjkiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQwLjY4OTY1NTE3MjQxIiB5PSI3NC40ODI3NTg2MjA2OSIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxOTAuMzQ0ODI3NTg2MjEiIHk9Ijc0LjQ4Mjc1ODYyMDY5IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIxNS4xNzI0MTM3OTMxIiB5PSI3NC40ODI3NTg2MjA2OSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI4LjI3NTg2MjA2ODk2NTUiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIzMy4xMDM0NDgyNzU4NjIiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjMzLjEwMzQ0ODI3NTg2MiIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMTUuODYyMDY4OTY1NTIiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNjUuNTE3MjQxMzc5MzEiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMTUuMTcyNDEzNzkzMSIgeT0iODIuNzU4NjIwNjg5NjU1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyNC44Mjc1ODYyMDY4OTciIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI1Ny45MzEwMzQ0ODI3NTkiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI4Mi43NTg2MjA2ODk2NTUiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMTUuODYyMDY4OTY1NTIiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNDAuNjg5NjU1MTcyNDEiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNjUuNTE3MjQxMzc5MzEiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxOTAuMzQ0ODI3NTg2MjEiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMzEuNzI0MTM3OTMxMDMiIHk9IjkxLjAzNDQ4Mjc1ODYyMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIzMy4xMDM0NDgyNzU4NjIiIHk9Ijk5LjMxMDM0NDgyNzU4NiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9Ijk5LjMxMDM0NDgyNzU4NiIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI4Mi43NTg2MjA2ODk2NTUiIHk9Ijk5LjMxMDM0NDgyNzU4NiIgd2lkdGg9IjQxLjM3OTMxMDM0NDgyOCIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNTcuMjQxMzc5MzEwMzQiIHk9Ijk5LjMxMDM0NDgyNzU4NiIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9Ijk5LjMxMDM0NDgyNzU4NiIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMzEuNzI0MTM3OTMxMDMiIHk9Ijk5LjMxMDM0NDgyNzU4NiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNi41NTE3MjQxMzc5MzEiIHk9IjEwNy41ODYyMDY4OTY1NSIgd2lkdGg9IjMzLjEwMzQ0ODI3NTg2MiIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9IjEwNy41ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNDAuNjg5NjU1MTcyNDEiIHk9IjEwNy41ODYyMDY4OTY1NSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjEwNy41ODYyMDY4OTY1NSIgd2lkdGg9IjU3LjkzMTAzNDQ4Mjc1OSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNi41NTE3MjQxMzc5MzEiIHk9IjExNS44NjIwNjg5NjU1MiIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0MS4zNzkzMTAzNDQ4MjgiIHk9IjExNS44NjIwNjg5NjU1MiIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI3NC40ODI3NTg2MjA2OSIgeT0iMTE1Ljg2MjA2ODk2NTUyIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjkxLjAzNDQ4Mjc1ODYyMSIgeT0iMTE1Ljg2MjA2ODk2NTUyIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjExNS44NjIwNjg5NjU1MiIgeT0iMTE1Ljg2MjA2ODk2NTUyIiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE1Ny4yNDEzNzkzMTAzNCIgeT0iMTE1Ljg2MjA2ODk2NTUyIiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIxNS4xNzI0MTM3OTMxIiB5PSIxMTUuODYyMDY4OTY1NTIiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjMxLjcyNDEzNzkzMTAzIiB5PSIxMTUuODYyMDY4OTY1NTIiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQxLjM3OTMxMDM0NDgyOCIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjkxLjAzNDQ4Mjc1ODYyMSIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iMzMuMTAzNDQ4Mjc1ODYyIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEzMi40MTM3OTMxMDM0NSIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2NS41MTcyNDEzNzkzMSIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5OC42MjA2ODk2NTUxNyIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIxNS4xNzI0MTM3OTMxIiB5PSIxMjQuMTM3OTMxMDM0NDgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjMxLjcyNDEzNzkzMTAzIiB5PSIxMjQuMTM3OTMxMDM0NDgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjMzLjEwMzQ0ODI3NTg2MiIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQ5LjY1NTE3MjQxMzc5MyIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjY2LjIwNjg5NjU1MTcyNCIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEyNC4xMzc5MzEwMzQ0OCIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE0OC45NjU1MTcyNDEzOCIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2NS41MTcyNDEzNzkzMSIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5MC4zNDQ4Mjc1ODYyMSIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIwNi44OTY1NTE3MjQxNCIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjguMjc1ODYyMDY4OTY1NSIgeT0iMTQwLjY4OTY1NTE3MjQxIiB3aWR0aD0iMzMuMTAzNDQ4Mjc1ODYyIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjgyLjc1ODYyMDY4OTY1NSIgeT0iMTQwLjY4OTY1NTE3MjQxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE0OC45NjU1MTcyNDEzOCIgeT0iMTQwLjY4OTY1NTE3MjQxIiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5OC42MjA2ODk2NTUxNyIgeT0iMTQwLjY4OTY1NTE3MjQxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIxNS4xNzI0MTM3OTMxIiB5PSIxNDAuNjg5NjU1MTcyNDEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTYuNTUxNzI0MTM3OTMxIiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI0MS4zNzkzMTAzNDQ4MjgiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTA3LjU4NjIwNjg5NjU1IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTMyLjQxMzc5MzEwMzQ1IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjMxLjcyNDEzNzkzMTAzIiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjQuODI3NTg2MjA2ODk3IiB5PSIxNTcuMjQxMzc5MzEwMzQiIHdpZHRoPSIyNC44Mjc1ODYyMDY4OTciIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNTcuOTMxMDM0NDgyNzU5IiB5PSIxNTcuMjQxMzc5MzEwMzQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNzQuNDgyNzU4NjIwNjkiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5MS4wMzQ0ODI3NTg2MjEiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMjQuMTM3OTMxMDM0NDgiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNTcuMjQxMzc5MzEwMzQiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMDYuODk2NTUxNzI0MTQiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNi41NTE3MjQxMzc5MzEiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIzMy4xMDM0NDgyNzU4NjIiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5MS4wMzQ0ODI3NTg2MjEiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMDcuNTg2MjA2ODk2NTUiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNDAuNjg5NjU1MTcyNDEiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNTcuMjQxMzc5MzEwMzQiIHk9IjE2NS41MTcyNDEzNzkzMSIgd2lkdGg9Ijc0LjQ4Mjc1ODYyMDY5IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjY2LjIwNjg5NjU1MTcyNCIgeT0iMTczLjc5MzEwMzQ0ODI4IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjkxLjAzNDQ4Mjc1ODYyMSIgeT0iMTczLjc5MzEwMzQ0ODI4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEwNy41ODYyMDY4OTY1NSIgeT0iMTczLjc5MzEwMzQ0ODI4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEzMi40MTM3OTMxMDM0NSIgeT0iMTczLjc5MzEwMzQ0ODI4IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2NS41MTcyNDEzNzkzMSIgeT0iMTczLjc5MzEwMzQ0ODI4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5OC42MjA2ODk2NTUxNyIgeT0iMTczLjc5MzEwMzQ0ODI4IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjU3LjkzMTAzNDQ4Mjc1OSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMDcuNTg2MjA2ODk2NTUiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMjQuMTM3OTMxMDM0NDgiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNTcuMjQxMzc5MzEwMzQiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxOTguNjIwNjg5NjU1MTciIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIwIiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNDkuNjU1MTcyNDEzNzkzIiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSI0OS42NTUxNzI0MTM3OTMiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTMyLjQxMzc5MzEwMzQ1IiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjIzLjQ0ODI3NTg2MjA3IiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQ5LjY1NTE3MjQxMzc5MyIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjY2LjIwNjg5NjU1MTcyNCIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iNDkuNjU1MTcyNDEzNzkzIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEyNC4xMzc5MzEwMzQ0OCIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iMTYuNTUxNzI0MTM3OTMxIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE1Ny4yNDEzNzkzMTAzNCIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iNTcuOTMxMDM0NDgyNzU5IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNi41NTE3MjQxMzc5MzEiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMTUuODYyMDY4OTY1NTIiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMzIuNDEzNzkzMTAzNDUiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNTcuMjQxMzc5MzEwMzQiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNzMuNzkzMTAzNDQ4MjgiIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMjMuNDQ4Mjc1ODYyMDciIHk9IjIwNi44OTY1NTE3MjQxNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIwIiB5PSIyMTUuMTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNi41NTE3MjQxMzc5MzEiIHk9IjIxNS4xNzI0MTM3OTMxIiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQ5LjY1NTE3MjQxMzc5MyIgeT0iMjE1LjE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNzQuNDgyNzU4NjIwNjkiIHk9IjIxNS4xNzI0MTM3OTMxIiB3aWR0aD0iMzMuMTAzNDQ4Mjc1ODYyIiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEzMi40MTM3OTMxMDM0NSIgeT0iMjE1LjE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQ4Ljk2NTUxNzI0MTM4IiB5PSIyMTUuMTcyNDEzNzkzMSIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxNzMuNzkzMTAzNDQ4MjgiIHk9IjIxNS4xNzI0MTM3OTMxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5MC4zNDQ4Mjc1ODYyMSIgeT0iMjE1LjE3MjQxMzc5MzEiIHdpZHRoPSIxNi41NTE3MjQxMzc5MzEiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjE1LjE3MjQxMzc5MzEiIHk9IjIxNS4xNzI0MTM3OTMxIiB3aWR0aD0iMjQuODI3NTg2MjA2ODk3IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjAiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5MS4wMzQ0ODI3NTg2MjEiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjI0LjgyNzU4NjIwNjg5NyIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMjQuMTM3OTMxMDM0NDgiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxODIuMDY4OTY1NTE3MjQiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMDYuODk2NTUxNzI0MTQiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjE2LjU1MTcyNDEzNzkzMSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMzEuNzI0MTM3OTMxMDMiIHk9IjIyMy40NDgyNzU4NjIwNyIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIwIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI1Ny45MzEwMzQ0ODI3NTkiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTA3LjU4NjIwNjg5NjU1IiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQwLjY4OTY1NTE3MjQxIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSIzMy4xMDM0NDgyNzU4NjIiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTkwLjM0NDgyNzU4NjIxIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSIyNC44Mjc1ODYyMDY4OTciIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iMCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI1Ny45MzEwMzQ0ODI3NTkiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIwIiB5PSIxMjQuMTM3OTMxMDM0NDgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMCIgeT0iMTgyLjA2ODk2NTUxNzI0IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjU3LjkzMTAzNDQ4Mjc1OSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjguMjc1ODYyMDY4OTY1NSIgeT0iODIuNzU4NjIwNjg5NjU1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjguMjc1ODYyMDY4OTY1NSIgeT0iMTI0LjEzNzkzMTAzNDQ4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjguMjc1ODYyMDY4OTY1NSIgeT0iMjMxLjcyNDEzNzkzMTAzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMTYuNTUxNzI0MTM3OTMxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMTA3LjU4NjIwNjg5NjU1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE2LjU1MTcyNDEzNzkzMSIgeT0iMjMxLjcyNDEzNzkzMTAzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjI0LjgyNzU4NjIwNjg5NyIgeT0iMTYuNTUxNzI0MTM3OTMxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjI0LjgyNzU4NjIwNjg5NyIgeT0iMTA3LjU4NjIwNjg5NjU1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjI0LjgyNzU4NjIwNjg5NyIgeT0iMTQwLjY4OTY1NTE3MjQxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjI0LjgyNzU4NjIwNjg5NyIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjI0LjgyNzU4NjIwNjg5NyIgeT0iMjMxLjcyNDEzNzkzMTAzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjMzLjEwMzQ0ODI3NTg2MiIgeT0iMTYuNTUxNzI0MTM3OTMxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjMzLjEwMzQ0ODI3NTg2MiIgeT0iODIuNzU4NjIwNjg5NjU1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjMzLjEwMzQ0ODI3NTg2MiIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjMzLjEwMzQ0ODI3NTg2MiIgeT0iMTMyLjQxMzc5MzEwMzQ1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjQxLjM3OTMxMDM0NDgyOCIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjMzLjEwMzQ0ODI3NTg2MiIgeT0iMTk4LjYyMDY4OTY1NTE3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjMzLjEwMzQ0ODI3NTg2MiIgeT0iMjMxLjcyNDEzNzkzMTAzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQxLjM3OTMxMDM0NDgyOCIgeT0iNjYuMjA2ODk2NTUxNzI0IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjMzLjEwMzQ0ODI3NTg2MiIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQxLjM3OTMxMDM0NDgyOCIgeT0iMTA3LjU4NjIwNjg5NjU1IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQxLjM3OTMxMDM0NDgyOCIgeT0iMTQ4Ljk2NTUxNzI0MTM4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQxLjM3OTMxMDM0NDgyOCIgeT0iMjMxLjcyNDEzNzkzMTAzIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjguMjc1ODYyMDY4OTY1NSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjQ5LjY1NTE3MjQxMzc5MyIgeT0iMCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI1Ny45MzEwMzQ0ODI3NTkiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI0OS42NTUxNzI0MTM3OTMiIHk9IjE4Mi4wNjg5NjU1MTcyNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI1Ny45MzEwMzQ0ODI3NTkiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI1Ny45MzEwMzQ0ODI3NTkiIHk9IjgyLjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIyNC44Mjc1ODYyMDY4OTciIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI2Ni4yMDY4OTY1NTE3MjQiIHk9IjAiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSI2Ni4yMDY4OTY1NTE3MjQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSI5MS4wMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSIxNjUuNTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDkuNjU1MTcyNDEzNzkzIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNjYuMjA2ODk2NTUxNzI0IiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iNzQuNDgyNzU4NjIwNjkiIHk9IjE2LjU1MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI4LjI3NTg2MjA2ODk2NTUiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI3NC40ODI3NTg2MjA2OSIgeT0iNjYuMjA2ODk2NTUxNzI0IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9Ijc0LjQ4Mjc1ODYyMDY5IiB5PSIxNTcuMjQxMzc5MzEwMzQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNjYuMjA2ODk2NTUxNzI0IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSI5MS4wMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSIxNDAuNjg5NjU1MTcyNDEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iODIuNzU4NjIwNjg5NjU1IiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMzMuMTAzNDQ4Mjc1ODYyIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSIzMy4xMDM0NDgyNzU4NjIiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSI1Ny45MzEwMzQ0ODI3NTkiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSIxMTUuODYyMDY4OTY1NTIiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSIxNTcuMjQxMzc5MzEwMzQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSIxOTAuMzQ0ODI3NTg2MjEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iOTEuMDM0NDgyNzU4NjIxIiB5PSIyMTUuMTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIyNC44Mjc1ODYyMDY4OTciIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9IjguMjc1ODYyMDY4OTY1NSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIxNi41NTE3MjQxMzc5MzEiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSI5OS4zMTAzNDQ4Mjc1ODYiIHk9Ijc0LjQ4Mjc1ODYyMDY5IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjQxLjM3OTMxMDM0NDgyOCIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9Ijk5LjMxMDM0NDgyNzU4NiIgeT0iMTkwLjM0NDgyNzU4NjIxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9Ijk5LjMxMDM0NDgyNzU4NiIgeT0iMjE1LjE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTA3LjU4NjIwNjg5NjU1IiB5PSIwIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEwNy41ODYyMDY4OTY1NSIgeT0iMzMuMTAzNDQ4Mjc1ODYyIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEwNy41ODYyMDY4OTY1NSIgeT0iMTQ4Ljk2NTUxNzI0MTM4IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjU3LjkzMTAzNDQ4Mjc1OSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjEwNy41ODYyMDY4OTY1NSIgeT0iMjIzLjQ0ODI3NTg2MjA3IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjExNS44NjIwNjg5NjU1MiIgeT0iMCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIzMy4xMDM0NDgyNzU4NjIiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMTUuODYyMDY4OTY1NTIiIHk9IjQxLjM3OTMxMDM0NDgyOCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSI2Ni4yMDY4OTY1NTE3MjQiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMTUuODYyMDY4OTY1NTIiIHk9IjExNS44NjIwNjg5NjU1MiIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIxNi41NTE3MjQxMzc5MzEiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIxMjQuMTM3OTMxMDM0NDgiIHk9IjAiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTI0LjEzNzkzMTAzNDQ4IiB5PSIyNC44Mjc1ODYyMDY4OTciIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTMyLjQxMzc5MzEwMzQ1IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTMyLjQxMzc5MzEwMzQ1IiB5PSIxNzMuNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDkuNjU1MTcyNDEzNzkzIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQwLjY4OTY1NTE3MjQxIiB5PSI2Ni4yMDY4OTY1NTE3MjQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQwLjY4OTY1NTE3MjQxIiB5PSIxNjUuNTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMzMuMTAzNDQ4Mjc1ODYyIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQwLjY4OTY1NTE3MjQxIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQ4Ljk2NTUxNzI0MTM4IiB5PSI4LjI3NTg2MjA2ODk2NTUiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMzMuMTAzNDQ4Mjc1ODYyIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQ4Ljk2NTUxNzI0MTM4IiB5PSI0OS42NTUxNzI0MTM3OTMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQ4Ljk2NTUxNzI0MTM4IiB5PSIxMzIuNDEzNzkzMTAzNDUiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTQ4Ljk2NTUxNzI0MTM4IiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSI4LjI3NTg2MjA2ODk2NTUiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSI1Ny45MzEwMzQ0ODI3NTkiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSIxNDAuNjg5NjU1MTcyNDEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMzMuMTAzNDQ4Mjc1ODYyIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSIxODIuMDY4OTY1NTE3MjQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDEuMzc5MzEwMzQ0ODI4IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTU3LjI0MTM3OTMxMDM0IiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTY1LjUxNzI0MTM3OTMxIiB5PSI0MS4zNzkzMTAzNDQ4MjgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTY1LjUxNzI0MTM3OTMxIiB5PSI4Mi43NTg2MjA2ODk2NTUiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTY1LjUxNzI0MTM3OTMxIiB5PSIxMTUuODYyMDY4OTY1NTIiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMzMuMTAzNDQ4Mjc1ODYyIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTY1LjUxNzI0MTM3OTMxIiB5PSIxNTcuMjQxMzc5MzEwMzQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDkuNjU1MTcyNDEzNzkzIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTY1LjUxNzI0MTM3OTMxIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTczLjc5MzEwMzQ0ODI4IiB5PSIxOTguNjIwNjg5NjU1MTciIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTgyLjA2ODk2NTUxNzI0IiB5PSIwIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjU3LjkzMTAzNDQ4Mjc1OSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE4Mi4wNjg5NjU1MTcyNCIgeT0iOTkuMzEwMzQ0ODI3NTg2IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE4Mi4wNjg5NjU1MTcyNCIgeT0iMTU3LjI0MTM3OTMxMDM0IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjE2LjU1MTcyNDEzNzkzMSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjE5MC4zNDQ4Mjc1ODYyMSIgeT0iNzQuNDgyNzU4NjIwNjkiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDEuMzc5MzEwMzQ0ODI4IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTkwLjM0NDgyNzU4NjIxIiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSI2Ni4yMDY4OTY1NTE3MjQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIxNDAuNjg5NjU1MTcyNDEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIxNjUuNTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDEuMzc5MzEwMzQ0ODI4IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMTk4LjYyMDY4OTY1NTE3IiB5PSIyMzEuNzI0MTM3OTMxMDMiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iOC4yNzU4NjIwNjg5NjU1IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjA2Ljg5NjU1MTcyNDE0IiB5PSIxNi41NTE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjA2Ljg5NjU1MTcyNDE0IiB5PSIxNDguOTY1NTE3MjQxMzgiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iNDEuMzc5MzEwMzQ0ODI4IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjA2Ljg5NjU1MTcyNDE0IiB5PSIyMjMuNDQ4Mjc1ODYyMDciIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjE1LjE3MjQxMzc5MzEiIHk9IjE2LjU1MTcyNDEzNzkzMSIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIyNC44Mjc1ODYyMDY4OTciIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMTUuMTcyNDEzNzkzMSIgeT0iNjYuMjA2ODk2NTUxNzI0IiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjI0LjgyNzU4NjIwNjg5NyIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIxNS4xNzI0MTM3OTMxIiB5PSIxMDcuNTg2MjA2ODk2NTUiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMjQuODI3NTg2MjA2ODk3IiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjE1LjE3MjQxMzc5MzEiIHk9IjE1Ny4yNDEzNzkzMTAzNCIgd2lkdGg9IjguMjc1ODYyMDY4OTY1NSIgaGVpZ2h0PSIxNi41NTE3MjQxMzc5MzEiIGZpbGw9IiMxMTExMTEiLz48cmVjdCB4PSIyMTUuMTcyNDEzNzkzMSIgeT0iMjE1LjE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjIzLjQ0ODI3NTg2MjA3IiB5PSI2Ni4yMDY4OTY1NTE3MjQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjIzLjQ0ODI3NTg2MjA3IiB5PSIyMDYuODk2NTUxNzI0MTQiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PHJlY3QgeD0iMjMxLjcyNDEzNzkzMTAzIiB5PSIwIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjU3LjkzMTAzNDQ4Mjc1OSIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIzMS43MjQxMzc5MzEwMyIgeT0iOTEuMDM0NDgyNzU4NjIxIiB3aWR0aD0iOC4yNzU4NjIwNjg5NjU1IiBoZWlnaHQ9IjQxLjM3OTMxMDM0NDgyOCIgZmlsbD0iIzExMTExMSIvPjxyZWN0IHg9IjIzMS43MjQxMzc5MzEwMyIgeT0iMjE1LjE3MjQxMzc5MzEiIHdpZHRoPSI4LjI3NTg2MjA2ODk2NTUiIGhlaWdodD0iMTYuNTUxNzI0MTM3OTMxIiBmaWxsPSIjMTExMTExIi8+PC9zdmc+"
    },
    "STORE": {
        "WEBSITE": {
            "site_on": "1",
            "site_domain": "",
            "site_domain_mode": "",
            "site_path": "",
            "store_on": "0",
            "store_theme": "rose",
            "store_headline": "",
            "store_about": "",
            "store_about_en": "",
            "store_show_prices": "1",
            "store_whatsapp": "",
            "store_instagram": "",
            "store_allow_orders": "1",
            "store_order_schedule_on": "0",
            "store_order_schedule": "",
            "store_closed_message_on": "0",
            "store_closed_message": "",
            "store_closed_message_en": "",
            "store_terms_on": "0",
            "store_legal_name": "",
            "store_legal_email": "",
            "store_terms_public": "0",
            "store_pay_cod": "1",
            "store_pay_transfer": "0",
            "store_bank": "",
            "store_branch_id": "",
            "store_pickup_branch_choice": "0",
            "store_paid_receipt": "0",
            "store_thanks_title": "",
            "store_thanks_title_en": "",
            "store_thanks_message": "",
            "store_thanks_message_en": "",
            "store_thanks_receipt": "",
            "store_thanks_receipt_en": "",
            "store_thanks_continue": "",
            "store_thanks_continue_en": "",
            "store_delivery_fee": "",
            "store_free_delivery_over": "",
            "store_delivery_areas": "",
            "store_delivery_slots": "",
            "store_delivery_schedule_on": "0",
            "store_delivery_schedule": "",
            "store_delivery_unavailable": "",
            "store_delivery_unavailable_en": "",
            "store_hours": "",
            "store_hours_en": "",
            "store_delivery_note": "",
            "store_delivery_note_en": "",
            "store_image_note": "",
            "store_image_note_en": "",
            "store_gift_card": "0",
            "store_gift_card_price": "",
            "store_delivery_area_note": "",
            "store_delivery_area_note_en": "",
            "store_field_area": "",
            "store_field_address": "",
            "store_field_date": "",
            "store_field_slot": "",
            "store_field_recipient": "",
            "store_field_promo": "",
            "store_fulfil": "",
            "store_max_days": "",
            "store_hero_image": "",
            "store_hero_title": "",
            "store_hero_title_en": "",
            "store_hero_sub": "",
            "store_hero_sub_en": "",
            "store_featured": "",
            "store_new_arrivals_mode": "auto",
            "store_new_arrivals": "",
            "store_shelf_order": "",
            "store_sections": "",
            "store_block_on": "0",
            "store_block_title": "",
            "store_block_text": "",
            "store_block_image": "",
            "store_block_cta": "",
            "store_block_href": "",
            "store_block_title_en": "",
            "store_block_text_en": "",
            "store_block_cta_en": "",
            "store_picks": "",
            "store_picks_title": "",
            "store_picks_title_en": "",
            "store_ribbon_upsells": "",
            "store_banner_image": "",
            "store_tagline": "",
            "store_tagline_en": "",
            "store_announcement_ar": "",
            "store_announcement_en": "",
            "store_announcement_align": "",
            "store_shop_nav_categories": "",
            "store_collections": "",
            "store_visual_bar": "",
            "store_shop_row": "",
            "store_menu": "",
            "store_custom_pages": "",
            "store_footer": "",
            "store_catalog_fit": "",
            "store_hero_image_fit": "",
            "store_banner_image_fit": "",
            "store_block_image_fit": "",
            "store_pages": "",
            "store_about_image": "",
            "store_seo_title": "",
            "store_seo_desc": "",
            "store_seo_title_en": "",
            "store_seo_desc_en": "",
            "store_seo_index": "1",
            "store_seo_saved_at": ""
        },
        "SCHEDULE_ON": "store_delivery_schedule_on",
        "FIELDS": [
            "area",
            "address",
            "date",
            "slot",
            "recipient",
            "promo"
        ],
        "FIELD_STATES": [
            "off",
            "optional",
            "required"
        ],
        "FULFILMENTS": [
            "pickup",
            "delivery"
        ],
        "DELIVERY": "delivery",
        "SECTIONS": [
            "cats",
            "best",
            "new",
            "banner",
            "block",
            "about",
            "reviews",
            "picks"
        ],
        "DEFAULT_ORDER": [
            "cats",
            "best",
            "new",
            "banner",
            "block",
            "about",
            "reviews"
        ],
        "PICKS_BUSINESSES": [
            5
        ],
        "SLUG_MIN": 3,
        "SLUG_MAX": 40,
        "RESERVED": [
            "www",
            "app",
            "admin",
            "api",
            "mail",
            "smtp",
            "ftp",
            "ns",
            "ns1",
            "ns2",
            "abaad",
            "abaadapp",
            "pos",
            "super",
            "super-admin",
            "platform",
            "dashboard",
            "login",
            "register",
            "help",
            "support",
            "status",
            "blog",
            "cdn",
            "static",
            "assets",
            "storage",
            "webhooks",
            "test",
            "demo",
            "staging",
            "dev"
        ],
        "PATHS": [
            "sub",
            "own",
            "new"
        ],
        "THEMES": {
            "rose": {
                "label": "وردي",
                "accent": "#be185d",
                "soft": "#fdf2f8",
                "ink": "#500724"
            },
            "sand": {
                "label": "رملي",
                "accent": "#a16207",
                "soft": "#fefce8",
                "ink": "#422006"
            },
            "olive": {
                "label": "زيتوني",
                "accent": "#4d7c0f",
                "soft": "#f7fee7",
                "ink": "#1a2e05"
            },
            "night": {
                "label": "ليلي",
                "accent": "#111827",
                "soft": "#f3f4f6",
                "ink": "#030712"
            },
            "sea": {
                "label": "بحري",
                "accent": "#0e7490",
                "soft": "#ecfeff",
                "ink": "#083344"
            }
        },
        "STORE_THEMES": [
            "ribbon"
        ],
        "CURRENCY": "ر.ع",
        "OMITTED": [
            "store_theme",
            "store_show_prices",
            "store_headline",
            "store_visual_bar",
            "store_collections",
            "store_shop_row",
            "store_menu",
            "store_custom_pages",
            "store_catalog_fit",
            "store_announcement_ar",
            "store_announcement_en",
            "store_announcement_align",
            "store_shop_nav_categories",
            "store_hero_title",
            "store_hero_title_en",
            "store_hero_sub",
            "store_hero_sub_en",
            "store_hero_image",
            "store_hero_image_fit",
            "store_featured",
            "store_banner_image",
            "store_banner_image_fit",
            "store_block_on",
            "store_block_title",
            "store_block_title_en",
            "store_block_text",
            "store_block_text_en",
            "store_block_image",
            "store_block_image_fit",
            "store_block_cta",
            "store_block_cta_en",
            "store_block_href",
            "store_picks_title",
            "store_picks_title_en",
            "store_picks",
            "store_about",
            "store_about_en",
            "store_ribbon_upsells",
            "store_footer",
            "store_tagline",
            "store_tagline_en",
            "store_whatsapp",
            "store_instagram",
            "store_hours",
            "store_hours_en",
            "store_sections"
        ]
    },
    "IMAGE_SIDES": {
        "products": 1600,
        "website": 2560
    },
    "IMAGE_THUMB": 640,
    "POLICIES": {
        "PREFIX": "accounting_policy.",
        "KILL_PREFIX": "accounting_policy_kill.",
        "REGISTRY": {
            "boutique_cash_rows": {
                "label": "صفوف مال البوتيكات في الحركات",
                "warning": "من يوم التشغيل يُكتب سدادُ قطع البوتيكات واستردادُ رصيدها وقبضُ مطالباتها صفوفًا في «الحركات»، فتدخل «الداخل والخارج» وملخّص الماليّة. القيودُ لا تتغيّر، وما قبل يوم التشغيل يبقى كما كان. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            },
            "boutique_invoice_dues": {
                "label": "مستحق البوتيكات من فواتير العملاء",
                "warning": "من يوم التشغيل تحفظ كلُّ فاتورة عميلٍ بلا طلب حصّةَ بوتيك كلِّ صنفٍ فيها ساعةَ إصدارها، فيُقيَّد مستحقُّه يومَ الإصدار في عرض البوتيك: مدين 4190 «حصص البوتيكات» وكيلًا (الافتراضيّ) أو 5110 «تكلفة بضاعة الأمانة» أصيلًا (يُختار لكلّ بوتيك) ودائن 2160، لا 5900، والإيرادُ كما هو، ويُسدَّد بعد اكتمال تحصيلها بورقة التسوية، ويُعلَّق إن أُلغي تحصيلُها بعد الورقة، ويُعكس على الحساب الذي قُيّد إليه. ولا يُقيَّد إلا بوتيكٌ صُنِّف في نافذته (استبيان عقده بإجابات المالك): وكيلٌ، أو أصيلٌ باعتماد مرخّص؛ وغيرُ المصنَّف — وهو الافتراضيّ لكلّ بوتيك — وما يبيعه البوتيكُ باسمه يبقى على الورقة بلا قيدٍ مع الفاتورة (تقيّده في 5900 يومَ صدورها)، ومعالجةُ ضريبته غيرُ مبنيّة. وبوتيكٌ «يُباع باسم البوتيك» يبقى على مسار الورقة (لا يُرفض ولا يُقيَّد له شيء). ولا مسارَ لضريبة المدخلات (1250) لبوتيكٍ مسجَّلٍ في الضريبة: تبقى ضريبةُ فاتورته داخل الحصّة ولا تُسترَدّ. وعكسُ 2160 عند شطب دين بيعٍ آجل يدويٌّ بقيدٍ من المحاسب، لا آليّ. وهو مستقلٌّ عن «قيد حصة البوتيك يوم البيع»: ذاك لبنود الطلبات وهذا لفواتير العملاء بلا طلب، فلا يلتقي مساران على بيعٍ واحد. إيرادُ 4100 وضريبةُ 2300 لا يتغيّران. لا يُعبَّأ به ما صدر قبل التشغيل: فالفواتير السابقة لا يُستحقّ لها شيء، وما صدر أثناءه يبقى مستحقًّا إن أُطفئ. قرارٌ محاسبيّ وتعاقديّ: لا يُشغَّل إلّا بموافقة المحاسب المرخّص (وكيل/أصيل لكلّ عقد).",
                "available": false
            },
            "boutique_invoice_pieces": {
                "label": "قطع البوتيك داخل باقات فواتير العملاء",
                "warning": "من يوم التشغيل تحفظ كلُّ فاتورة عميلٍ بلا طلب قطعَ البوتيك داخل باقاتها وإضافاتها ساعةَ إصدارها بحاسبة الصندوق، فتُقيَّد تكلفتُها في تكلفة البضاعة (5100) مقابل 2160، وتُسدَّد بورقة التسوية بعد تحصيل الفاتورة. ويُرفض إصدارُ فاتورةٍ يأكل خصمُها ما للبوتيكات عن قطعها. وإشعارُ الدائن يسأل عن كلّ قطعة: عادت أم لم تعد. ولا يعمل إلّا في متجرٍ فُعّلت له مكوّنات البوتيك في الباقات، وإلّا لم يُكتب شيء. ما صدر قبل التشغيل لا يُستحقّ له شيء، وما صدر أثناءه يبقى مستحقًّا إن أُطفئ. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false,
                "depends_on": [
                    "boutique_invoice_dues"
                ]
            },
            "boutique_agreed_price": {
                "label": "حصة البوتيك من السعر المتفق عليه وانتظار التحصيل",
                "warning": "من يوم التشغيل تُحسب حصّةُ البوتيك من السعر المتّفق عليه لكلّ صنفٍ له اتّفاقٌ سارٍ، لا ممّا كُتب في الفاتورة: فالخصمُ والكوبونُ والنقاطُ وتخفيضُ السعر على المتجر، وما زاد للمتجر. وكلُّ بندٍ يُباع بها في الصندوق والموقع وقطعُه لا تحمله ورقةُ التسوية قبل اكتمال تحصيل طلبه، ويُعلَّق سدادُه إن أُلغي تحصيلُه بعد الورقة. ولا شاشةَ بعدُ لإدخال الاتّفاقات (تُبنى على حدة)، فلا أثرَ سعريّ إلّا لصنفٍ له اتّفاقٌ؛ وصنفٌ بلا اتّفاقٍ يُحسب بالقاعدة القائمة ويكتفي بنده الجديد بانتظار التحصيل. ما بيع قبل التشغيل يبقى بقاعدته، وما بيع أثناءه يبقى بسعره المحفوظ إن أُطفئ. قرارٌ محاسبيّ وتعاقديّ: لا يُشغَّل إلّا بموافقة المحاسب ونصّ الاتّفاق.",
                "available": false
            },
            "boutique_line_rounding": {
                "label": "تقريب حصة البوتيك على كل بند",
                "warning": "من يوم التشغيل تُحسب عمولةُ كلّ بندٍ بوتيكيٍّ إلى أقرب بيسة والنصفُ إلى أعلى ثمّ تُجمع، في الكشف والورقة والتقرير وقسم المبيعات، فلا يبقى فرقُ تقريبٍ بينها. وقد يختلف مستحقُّ البوتيك في الورقة بيسةً لكلّ بند عن القاعدة الحالية (جمعُ الصنف ثمّ تقريبُه). ويُطبَّق عند إصدار الورقة، فيشمل ما بيع قبل التشغيل ولم تحمله ورقةٌ بعد: أصدر الأوراق القديمة أوّلًا. الأوراقُ الصادرة قبل التشغيل تبقى بقاعدتها، ومرتجعُها يُحسب بها. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": true
            },
            "invoice_stock": {
                "label": "خصم المخزون عند إصدار فاتورة العميل",
                "warning": "من يوم التشغيل تُخرج كلُّ فاتورة عميلٍ بلا طلب أصنافَها من الرفّ يومَ إصدارها — الصنفَ نفسَه، أو مكوّناتِ وصفته، أو ما تأكله إضافاتُه — بعد أن يُفحص أنّ رصيد فرعها يكفي الكمّيّةَ كلَّها كما في الصندوق، وتُقيَّد تكلفتُها بلقطة المتوسّط المرجّح ساعتَها. والمسودّةُ لا تُخرج شيئًا، والفاتورةُ المولودة من طلبٍ لا تُخرج ثانيةً، والخدمةُ لا تُخرج. وإلغاءُ الفاتورة يعيد ما خرج مرّةً واحدة. ما صدر قبل التشغيل لا يُخرج شيئًا ولا يُعاد حسابه، وما خرج أثناءه يبقى إن أُطفئ. اعمل جردًا قبل التشغيل. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب والمالك.",
                "available": false
            },
            "boutique_commission_before_vat": {
                "label": "عمولة البوتيك قبل الضريبة المشمولة",
                "warning": "من يوم التشغيل تُحسب عمولةُ المتجر على بند البوتيك من مبلغه بعد إخراج الضريبة المشمولة في سعره، لا من المبلغ شاملًا الضريبة. فينقص مستحقُّ البوتيك ولا يزيد: بندٌ بسعر 10.500 شاملًا ضريبة 5٪ وعمولة 10٪ يُدفع للبوتيك عنه 9.450 اليوم و9.000 بعد التشغيل، وبعمولة 20٪ يصير 8.400 ثمّ 8.000. ولا أثر إلّا لمتجرٍ ضريبتُه مفعّلة وأسعارُه شاملةٌ لها. ما بيع قبل التشغيل يبقى بقاعدته. قرارٌ محاسبيّ وتعاقديّ: لا يُشغَّل إلّا بموافقة المحاسب ونصّ العقد.",
                "available": false
            },
            "invoice_corrections": {
                "label": "تعديل فواتير العملاء وتصحيحها بعد كتابتها",
                "warning": "تُفتح للمسودّة شاشة تعديل، وتُصحَّح الفاتورة الصادرة بإشعار دائن لما نقص وإشعار مدين لما زاد بتاريخ اليوم وقيده وضريبته، وتُلغى الصادرة وتُصدر بديلتها لعميل آخر — لمن مُنح أفعالها. ما صدر قبل التشغيل لا يتغيّر.",
                "available": false,
                "kill": "customer_invoice_corrections"
            },
            "loyalty_return_rules": {
                "label": "إرجاع البضاعة بالبنود وأثره في نقاط الولاء",
                "warning": "يُرجَع ما بِيع على فاتورة لها أثر في الولاء ببنوده وكمياته لا بمبلغ، وتعود النقاط المستبدلة بحصة البنود المُرجَعة، وتُسحب المكتسبة بقدر ما نقص من صافي المشتريات، ويُسجَّل العجز في سجل النشاط بلا خصم. ما صدر قبل التشغيل لا تُعاد نقاطه.",
                "available": false
            },
            "boutique_partial_returns": {
                "label": "إرجاع قطع البوتيك من طلب مفوتر",
                "warning": "من يوم التشغيل تُرجَع قطعة البوتيك من طلب صدرت له فاتورة عميل بإشعار إرجاع يسمّي بندها، دون إلغاء الطلب كله، ويُسأل عن كل قطعة: عادت إلى المخزون أو تلفت أو لم تعد. ما حملته ورقة تسوية يُكتب مرتجعًا عليها يُحسم بشرط الاتفاقية أو ينتظر قرارًا، وقطعة الباقة يُعكس مستحقها بسعرها يوم البيع. والقطعة التي لم تحملها ورقة بعد لا تُرجَع إلا بسياسة الخصم من ورقتها القادمة.",
                "available": false,
                "depends_on": [
                    "loyalty_return_rules"
                ]
            },
            "boutique_return_netting": {
                "label": "خصم قطعة البوتيك المُرجَعة من ورقتها القادمة",
                "warning": "من يوم التشغيل تُرجَع قطعة البوتيك التي لم تحملها ورقة تسوية بعد، ويُخصم ما رُدّ منها من مستحق صاحبها في ورقته القادمة بسعرها ونسبتها يوم البيع، مرة واحدة، بلا قيد ولا مطالبة لأن الورقة لم تصدر. وتُخصم القطعة التالفة والمفقودة كذلك، وهذا مما ينتظر قرار صاحب النشاط والمحاسب.",
                "available": false,
                "depends_on": [
                    "boutique_partial_returns"
                ]
            },
            "boutique_sale_accrual": {
                "label": "قيد حصة البوتيك يوم البيع",
                "warning": "من يوم التشغيل تُقيَّد حصّةُ البوتيك من كلّ بندٍ يُباع في طلبٍ (الصندوق والموقع) يومَ البيع لا يومَ ورقة التسوية: مدين 4190 «حصص البوتيكات» (عرض الوكيل، الافتراضي) أو 5110 «تكلفة بضاعة الأمانة» (عرض الأصيل، يُختار لكلّ بوتيك) ودائن 2160. والحصّةُ هي حصّةُ الورقة نفسُها بالبيسة: مبلغُ البند ناقصًا عمولة المتجر، وبأسعارٍ شاملةٍ للضريبة تشمل الحصّةُ ضريبتَها ما لم تُشغَّل «عمولة البوتيك قبل الضريبة المشمولة». إيرادُ 4100 وضريبةُ 2300 والنقدُ لا يتغيّرون: فيظهر صافي الإيراد في تقرير الربح ناقصًا حصصَ البوتيكات في عرض الوكيل، وتظهر تكلفةُ البضاعة زائدةً بها في عرض الأصيل، وإقرارُ الضريبة يقرأ الإجماليّ. والورقةُ تُسوّي ما قُيّد ولا تقيّده ثانيةً. وإلغاءُ البيعة أو إنقاصُها قبل الورقة يعكس القيدَ مرّةً واحدة، وبعد الورقة يبقى القيدُ ويُكتب إشعارُ المرتجع كما كان. وبيعٌ واحدٌ يُعترف به من طريقٍ واحد: بنودُ الطلبات من هذا المفتاح، وبنودُ فواتير العملاء بلا طلب من «مستحق البوتيكات من فواتير العملاء» وهو مفتاحٌ مستقلٌّ لا يشترطه هذا المفتاحُ ولا يشترط هذا المفتاحَ، وكلاهما يقيّد في 4190 أو 5110 بحسب البوتيك لا في 5900، وفاتورةٌ تغطّي طلبًا لا تُقيَّد ثانيةً، وقطعُ الباقات على طريقها. لا يُعاد قيدُ ما بيع قبل التشغيل: يبقى على طريق الورقة. ولا يُقيَّد إلا بوتيكٌ صُنِّف في نافذته (استبيان عقده بإجابات المالك): وكيلٌ، أو أصيلٌ باعتماد مرخّص؛ وغيرُ المصنَّف — وهو الافتراضيّ لكلّ بوتيك قائمٍ وجديد — وما يبيعه البوتيكُ باسمه بوكالةٍ رسميّة يبقى على طريق الورقة بلا قيد، ومعالجةُ ضريبته غيرُ مبنيّة. وبوتيكٌ «يُباع باسم البوتيك» يبقى على مسار الورقة (لا يُرفض ولا يُقيَّد له شيء). ولا مسارَ لضريبة المدخلات (1250) لبوتيكٍ مسجَّلٍ في الضريبة: تبقى ضريبةُ فاتورته داخل الحصّة ولا تُسترَدّ. وعكسُ 2160 عند شطب دين بيعٍ آجل يدويٌّ بقيدٍ من المحاسب، لا آليّ. قرارٌ محاسبيّ وتعاقديّ: لا يُشغَّل إلّا بموافقة المحاسب وتوصيف العقد.",
                "available": false
            },
            "boutique_order_scoped_notes": {
                "label": "خصم أو تصحيح على بنود طلبٍ فيه قطعة بوتيك مع إمكان إلغاء الطلب بعده",
                "warning": "من يوم التشغيل يصدر خصمٌ أو تصحيحٌ بمبلغٍ على البنود العاديّة لفاتورة طلبٍ فيه قطعةُ بوتيك بتسمية الطلب، داخل سقف بنوده العاديّة، ويبقى قيدُه حيًّا؛ فإن أُلغي الطلبُ بعده قُيّد عكسُ بيعته جزئيًّا بالباقي (قيمة الطلب ناقصةً الخصم) وكُتب إشعارُ الإلغاء بالباقي، ويبقى 4100 دائنًا و4900 مدينًا بمبلغ الخصم بعد الإلغاء. وهي معالجةٌ لم يعتمدها المحاسب.",
                "available": false
            },
            "payroll_deduction_treatment": {
                "label": "معالجة خصومات الرواتب حسب نوعها",
                "warning": "من يوم التشغيل، حين تُعتمد مسيرةُ رواتب، يُقيَّد خصمُ بنود «غياب» و«تأخير» تخفيضًا لمصروف رواتب الموظف (5200)، لا دائنًا في «إيرادات أخرى» (4800): فينقص مصروفُ الرواتب ولا يزيد الإيرادُ الآخر. أمّا «جزاء» و«أخرى» وما لا بنودَ له من خصم المسيرات القديمة فيبقى إيرادًا آخر 4800 كما اليوم — والجزاءُ التزامٌ مؤقّت في 2230 بمفتاحٍ مستقلّ هو «احتجاز الجزاءات الإدارية التزامًا مؤقتًا». وقسطُ السلفة يخفّض «سلف الموظفين» 1450 دائمًا في كلّ حال. لا تُعاد معالجةُ مسيرةٍ اعتُمدت: كلُّ مسيرةٍ تُقيَّد بما كانت عليه السياسةُ ساعةَ اعتمادها. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            },
            "employee_advances_enabled": {
                "label": "سلف الموظفين وأقساطها من الراتب",
                "warning": "من يوم التشغيل يُصرف للموظف سلفةٌ من تبويب «السلف» في الرواتب: مدين «سلف الموظفين» 1450 دائن الصندوق، بلا فائدة، ويُتابَع رصيدُها وأقساطُها. ويُخصم قسطُ السلفة بندًا في سطر الموظف بالمسيرة، فيخفّض رصيدَ السلفة ويُقيَّد دائنًا في 1450 حين تُعتمد المسيرة، لا إيرادًا. ولا يتجاوز القسطُ رصيدَ السلفة. لا حدَّ للأقساط من الأجر في الكود بعد (توصيةُ اللجنة: مجموع الاستقطاع لا يتجاوز ربع الأجر — لم تُنفَّذ). لا تُشغَّل قبل «معالجة خصومات الرواتب حسب نوعها». قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "depends_on": [
                    "payroll_deduction_treatment"
                ],
                "available": false
            },
            "payroll_auto_draft": {
                "label": "فتح مسودة مسيرة الرواتب تلقائيًا أول الشهر",
                "warning": "من يوم التشغيل تُفتح لهذا المتجر وحدها، أوّلَ كلّ شهر في السادسة صباحًا، مسودّةُ مسيرة الشهر الجاري بالرواتب المسجَّلة لموظّفيه النشطين، إن لم تكن للشهر مسيرة. مسودّةٌ فقط: لا قيدَ ولا اعتمادَ ولا صرفَ، وللمحاسب أن يعدّل سطورَها أو يحذفها قبل الاعتماد، ولا يدخل الدفترَ شيءٌ حتى يعتمدها بيده. لا أثر على مسيراتٍ قائمة.",
                "available": false
            },
            "payroll_proration": {
                "label": "احتساب الشهر الجزئي من تاريخي التعيين والمغادرة",
                "warning": "من يوم التشغيل، حين تُفتح مسودّةُ مسيرة، يُحسب أساسيُّ الموظف وبدلاتُه بنسبة أيام عمله الفعليّة من أيام الشهر التقويميّ (من تاريخ التعيين وإلى تاريخ المغادرة إن وقعا في الشهر)، ويُكتب سببُ النقص في ملاحظة السطر. ويدخل المسيرةَ من غادر خلال الشهر ولو صارت حالتُه غيرَ نشط، ولا يدخلها من عُيّن بعد نهايته ولا من غادر قبل بدايته. أساسُ الأيام تقويميٌّ دائمًا: بديلُ الثلاثين يومًا الذي توصي به اللجنة (`payroll_day_basis`) لم يُبنَ بعد. لا يتغيّر سطرٌ في مسودّةٍ فُتحت قبل التشغيل.",
                "available": false
            },
            "payroll_part_payment": {
                "label": "صرف راتب الموظف على دفعات",
                "warning": "من يوم التشغيل تظهر في شاشة صرف الرواتب خانةُ مبلغٍ لكلّ سطر، فيُصرف للموظف جزءٌ من صافي راتبه: مدين «رواتب مستحقّة» 2200 بقدر المدفوع فقط ودائن الصندوق أو البنك، ويبقى الباقي في 2200 ينتظر، ويُسجَّل كلُّ صرفٍ في جدول دفعاتٍ بتاريخه وقيده. لا يتجاوز المبلغُ المتبقّي، ولا تُكرَّر دفعةٌ بالمبلغ نفسه خلال لحظات. لا تصير المسيرةُ «مصروفة» حتى يُسدَّد كلُّ سطر. بلا التشغيل يُصرف السطرُ كلُّه كما اليوم. الكودُ لا يشترط التحويلَ البنكيَّ للإبراء (يقبل النقديّ والبنكيّ).",
                "available": false
            },
            "expense_accrual": {
                "label": "قيد المصروف المستحق في شهره قبل سداده",
                "warning": "من يوم التشغيل، المصروفُ الذي يُسجَّل غيرَ مدفوع (فاتورةٌ تنتظر السداد) يُقيَّد فورًا بتاريخ المصروف: مدين حساب مصروفه بحسب نوعه (وحسابُ «مصروفات أخرى» 5900 لنوعٍ لم يُربط بحساب)، دائن «مصروفات مستحقّة» 2210 — فيقع في شهر استحقاقه لا في شهر سداده، فيزيد مصروفُ ذلك الشهر ويقلّ ربحُه ويظهر التزامٌ في الميزانية. وحين يُسدَّد لاحقًا يُطفئ السدادُ 2210 (مدين 2210 دائن الصندوق أو البنك) ولا يُكتب مصروفٌ ثانٍ، ويبقى المصروفُ في شهره. ولا يُقيَّد هكذا مصروفٌ مدفوعٌ مقدّمًا. وما سُجّل غيرَ مدفوعٍ قبل التشغيل لا يُستحقّ بأثرٍ رجعيّ: يُقيَّد مصروفُه يومَ سداده كما اليوم. توصيةُ اللجنة بعتبةٍ لكلّ متجر وبالقيد عند الإقفال لم تُبنَ: القيدُ يقع عند التسجيل لكلّ مصروفٍ غيرِ مدفوع. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            },
            "expense_prepaid": {
                "label": "المصروفات المدفوعة مقدمًا وتوزيعها على أشهر التغطية",
                "warning": "من يوم التشغيل يقبل نموذجُ المصروف «عدد أشهر التغطية» (من 2 إلى 60) لمصروفٍ يُسجَّل مدفوعًا: فيُقيَّد السدادُ مدين «مصروفات مدفوعة مقدّمًا» 1460 دائن الصندوق أو البنك بدل أن يكون مصروفًا كاملًا في شهر الدفع، ثمّ يُحرَّر كلُّ شهرٍ حصّتُه (المبلغُ ÷ الأشهر، والأخير يأخذ فرقَ التقريب): مدين حساب مصروفه دائن 1460، بتاريخ أوّل الشهر، وما حلّ منها يُحرَّر فورًا والباقي أوّلَ كلّ شهرٍ بالأمر المجدول (05:30). فينقص مصروفُ شهر الدفع ويتوزّع على أشهر التغطية، ويظهر الباقي أصلًا في الميزانية. وحذفُ المصروف يعكس قيدَه وما حُرِّر منه. لا يتغيّر مصروفٌ سبق التشغيل، وإطفاءُ السياسة لا يوقف تحريرَ جدولٍ بدأ. حسابُ المصروف هو حسابُ نوعه (وبلا ربطٍ 5900) — ربطُ النوع بـ5500 الذي توصي به اللجنة لم يُبنَ. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            },
            "outflow_bank_choice": {
                "label": "اختيار البنك الذي خرج منه المال في المصروف وصرف الرواتب",
                "warning": "من يوم التشغيل يظهر في نموذج المصروف وفي شاشة صرف الرواتب، لما يُدفع بالبنك، حقلُ «البنك»: فيُقيَّد الدائنُ على حساب ذلك البنك في الدفتر (ورقتِه) بدل البنك الأساسيّ. لا يتغيّر مبلغٌ ولا ربحٌ ولا مصروف: يتغيّر البنكُ الذي ينقص فقط. يُرفض حسابٌ ليس لهذا المتجر، ويُرفض بنكٌ بلا حسابٍ في الدفتر (لا يُحوَّل إلى الأساسيّ بصمت)، ومصروفٌ حُذف بنكُه المسمّى لا يُرحَّل بل تُطلب مراجعته. وتُترك الحقولُ فارغةً فيبقى البنكُ الأساسيّ كما اليوم. لا قيدَ قديمٌ يتغيّر.",
                "available": false
            },
            "payroll_eosb": {
                "label": "استحقاق مكافأة نهاية الخدمة شهريًا",
                "warning": "من يوم التشغيل، حين تُعتمد مسيرةُ رواتب، يُقيَّد لكلّ موظفٍ علّمتَه «مشمول بمكافأة نهاية الخدمة (م61)» فقط: مدين «مصروف مكافأة نهاية الخدمة» 5210 ودائن «مخصّص مكافأة نهاية الخدمة» 2250 بمقدار الأساسي في سطره ÷ 12 (يُقرَّب لأقرب بيسة)، وللشهر الجزئيّ كما حُسب أساسيُّ السطر. لا يُقيَّد شيءٌ لموظفٍ غيرِ معلَّم، والعلمُ يبدأ «لا» لكلّ موظف: لا يُعمَّم على الجميع (النصُّ لغير المنتفعين بقانون الحماية الاجتماعية، وهم في الواقع غالبًا غيرُ العمانيين — والتعليمُ بيدك لا باستنتاج). لا حسابَ «سنة مكتملة» ولا فصلَ بين ما قبل 2023 وبعدها: النصُّ لا يذكرهما. وتسويةُ المكافأة عند الانتهاء من شاشة «نهاية الخدمة»: مدين 2250 بقدر رصيد الموظف من المخصّص، وما زاد على الرصيد مدين 5210. لا أثرَ رجعيّ على مسيرةٍ اعتُمدت ولا على خدمةٍ سابقة، ولا يُحوَّل رصيدٌ إلى نظام الادخار (قيدٌ يدويّ). قرارٌ محاسبيّ وقانونيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            },
            "payroll_social_protection": {
                "label": "استحقاق اشتراكات الحماية الاجتماعية من المسيرة",
                "warning": "من يوم التشغيل، حين تُعتمد مسيرةُ رواتب، يُقيَّد لكلّ موظفٍ علّمتَه «مشمول بالحماية الاجتماعية» فقط، وبصفوف جدول «نسب الحماية الاجتماعية» السارية في آخر يومٍ من شهر المسيرة: حصّةُ صاحب العمل مدين «مصروف تأمينات اجتماعية» 5220 ودائن «تأمينات اجتماعية مستحقة» 2220، وحصّةُ الموظف تُحجز من صافي راتبه فتُقيَّد دائنةً في 2220 وينقص بها «رواتب مستحقّة» 2200 ويظهر الحجزُ في سطره. لا نسبةَ ولا سقفَ ولا تاريخَ في الكود: كلُّها صفوفٌ تُدخلها أنت، والسقفُ يقيّد الأجرَ المحتسب لا الاشتراك. وأجرُ الاحتساب الأساسيُّ + البدلات (دون العمل الإضافي) ما لم يُحدَّد في الصفّ «الأساسي». إن لم تكن للشهر صفوفٌ ساريةٌ لم يُقيَّد شيءٌ ولا يُحجز من أحد، وتقول الشاشةُ ذلك. وصفوفٌ تتداخل تواريخُها في الفرع والجهة نفسيهما تُرفض عند الحفظ وعند الاعتماد. وسدادُ الاشتراكات للجهة (خلال أول 15 يومًا من الشهر التالي) يُقيَّد يدويًّا مدينًا 2220: لا يُنفَّذ هنا ولا تذكيرَ به. لا يتغيّر ما اعتُمد. قرارٌ محاسبيّ وقانونيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            },
            "payroll_penalty_liability": {
                "label": "احتجاز الجزاءات الإدارية التزامًا مؤقتًا",
                "warning": "من يوم التشغيل يُقيَّد خصمُ بند «جزاء» عند اعتماد المسيرة دائنًا في «غرامات محتجزة (التزام مؤقت)» 2230 بدل «إيرادات أخرى» 4800 — لأنّ النصوصَ لا تحدّد وجهةَ حصيلة الجزاء، فيبقى الالتزامُ مفتوحًا حتى يقرّر المحاسبُ بقيدٍ يدويّ (لا يُحوَّل لإيرادٍ ولا لخزينةٍ تلقائيًّا). ويُشترط لحفظ بند الجزاء حقولٌ إلزاميّة: تاريخ الإخطار الكتابيّ، وتاريخ سماع العامل، وأيام الجزاء — لا تزيد على 5 أيام في الشهر للسطر، ولا يزيد مبلغُه على أيامه × الأجر الأساسي اليوميّ (أساسي السطر ÷ أيام الشهر التقويميّ؛ بديل الثلاثين يومًا لم يُبنَ). والأساسُ هو الأجر الأساسي لا الشامل. ولا يحلّ الجزاءُ محلّ الغياب. لا يتغيّر ما اعتُمد: كلُّ مسيرةٍ بما كانت عليه ساعةَ اعتمادها. قرارٌ قانونيّ ومحاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.",
                "available": false
            }
        },
        "NEEDS_COMPONENTS": [
            "boutique_invoice_pieces"
        ],
        "STOCK": "invoice_stock",
        "STOCK_HOURS": 72,
        "COUNTING": "counting",
        "APPROVED": "approved"
    },
    "DUAL_APPROVAL": "dual_approval_corrections",
    "TEMPLATES": {
        "FIELDS": {
            "show_logo": {
                "label": "شعار المتجر",
                "hint": "يظهر فقط إن كان للنشاط شعار محفوظ"
            },
            "show_branch": {
                "label": "اسم الفرع"
            },
            "show_employee": {
                "label": "اسم الموظف"
            },
            "show_customer": {
                "label": "اسم العميل",
                "hint": "يبقى ظاهرًا في الفاتورة الضريبية دائمًا — بدونه لا يخصم المشتري ضريبته"
            },
            "show_supplier": {
                "label": "اسم المورّد"
            },
            "show_datetime": {
                "label": "التاريخ والوقت"
            },
            "show_items_count": {
                "label": "عدد الأصناف"
            },
            "show_vat_no": {
                "label": "الرقم الضريبي"
            },
            "show_qr": {
                "label": "رمز الفوترة الإلكترونية (QR)",
                "hint": "بصيغة ZATCA الخليجية. لا يظهر بلا رقم ضريبي. راجع جهاز الضرائب قبل الاعتماد عليه"
            },
            "show_prices": {
                "label": "الأسعار والإجمالي",
                "hint": "أطفئه في ورقةٍ يحملها سائق أو يوقّعها مستلم — فلا يرى ما لا يخصّه"
            },
            "show_notes": {
                "label": "الملاحظات"
            },
            "show_signature": {
                "label": "خانة التوقيع",
                "hint": "سطرٌ يُوقَّع عليه عند التسليم — ورقةٌ بلا توقيع لا تُثبت شيئًا"
            },
            "show_phone": {
                "label": "هاتف المتجر",
                "hint": "على الإيصال الحراري — من ملف النشاط"
            },
            "show_website": {
                "label": "عنوان المتجر الإلكتروني",
                "hint": "على الإيصال الحراري — يظهر إن كان لمتجرك عنوانٌ منشور"
            },
            "show_payment_status": {
                "label": "حالة الدفع",
                "hint": "على الإيصال الحراري — بجانب وسيلة الدفع"
            }
        },
        "TYPES": {
            "sale": {
                "label": "فاتورة البيع",
                "desc": "الإيصال الحراري وفاتورة A4 والفاتورة الضريبية — قالبٌ واحد يحكم الثلاث",
                "section": "المبيعات",
                "legacy": true,
                "paper": true,
                "strip": true,
                "localized": true,
                "fields": {
                    "show_logo": true,
                    "show_branch": true,
                    "show_employee": true,
                    "show_customer": true,
                    "show_datetime": true,
                    "show_items_count": true,
                    "show_vat_no": false,
                    "show_qr": true,
                    "show_phone": true,
                    "show_website": false,
                    "show_payment_status": false
                }
            },
            "customer_invoice": {
                "label": "فاتورة العميل",
                "desc": "الورقة التي تُرسَل إلى الشركات والجهات مقابل بضاعةٍ أو خدمة",
                "section": "المبيعات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_vat_no": true,
                    "show_notes": true
                }
            },
            "delivery": {
                "label": "سند تسليم",
                "desc": "يمشي مع الشحنة ويُوقَّع عند الاستلام — أصنافٌ بلا أسعار",
                "section": "المبيعات",
                "fields": {
                    "show_logo": true,
                    "show_branch": true,
                    "show_employee": true,
                    "show_customer": true,
                    "show_datetime": true,
                    "show_items_count": true,
                    "show_prices": false,
                    "show_notes": true,
                    "show_signature": true
                }
            },
            "purchase": {
                "label": "أمر شراء",
                "desc": "يُرسل إلى المورّد بما يُطلب منه وكميّاته",
                "section": "المشتريات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_supplier": true,
                    "show_branch": false,
                    "show_datetime": true,
                    "show_items_count": true,
                    "show_prices": true,
                    "show_notes": true,
                    "show_vat_no": true,
                    "show_signature": false
                }
            },
            "grn": {
                "label": "سند استلام بضاعة",
                "desc": "يُوقَّع عند باب المخزن حين تصل الشحنة",
                "section": "المشتريات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_supplier": true,
                    "show_branch": true,
                    "show_employee": true,
                    "show_datetime": true,
                    "show_items_count": true,
                    "show_prices": false,
                    "show_notes": true,
                    "show_signature": true
                }
            },
            "supplier_invoice": {
                "label": "فاتورة المورّد",
                "desc": "سندُ ما على المتجر لمورّده — مرجعُه وتواريخه ومبالغه",
                "section": "المشتريات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_supplier": true,
                    "show_datetime": true,
                    "show_vat_no": true,
                    "show_notes": true
                }
            },
            "credit_note": {
                "label": "إشعار دائن",
                "desc": "يُنقص ذمّةَ العميل عمّا رُدّ أو خُصم من فاتورةٍ صدرت",
                "section": "المبيعات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_vat_no": true,
                    "show_notes": true
                }
            },
            "quotation": {
                "label": "عرض سعر",
                "desc": "يُعرض على الجهة بأسعاره وصلاحيته — ويصير فاتورةً إن قُبل",
                "section": "المبيعات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_vat_no": true,
                    "show_notes": true,
                    "show_signature": true
                }
            },
            "customer_receipt": {
                "label": "سند قبض",
                "desc": "إقرارٌ بقبض مبلغٍ من عميل — وما سُدِّد به من فواتير",
                "section": "المبيعات",
                "footer": "",
                "fields": {
                    "show_logo": true,
                    "show_datetime": true,
                    "show_vat_no": true,
                    "show_notes": true,
                    "show_signature": true
                }
            }
        },
        "FONTS": [
            "صغير",
            "عادي",
            "كبير"
        ],
        "PAPERS": [
            "A4",
            "A5"
        ],
        "STRIPS": [
            "80mm",
            "58mm"
        ],
        "PAPER_DEFAULT": "A4",
        "DEFAULTS": {
            "sale": {
                "show_logo": true,
                "show_branch": true,
                "show_employee": true,
                "show_customer": true,
                "show_datetime": true,
                "show_items_count": true,
                "show_vat_no": false,
                "show_qr": true,
                "show_phone": true,
                "show_website": false,
                "show_payment_status": false,
                "header": "",
                "footer": "شكرًا لزيارتكم\nنتشرف بخدمتكم دائمًا",
                "font": "عادي",
                "header_en": "",
                "footer_en": "",
                "paper": "A4",
                "strip": "80mm"
            },
            "customer_invoice": {
                "show_logo": true,
                "show_vat_no": true,
                "show_notes": true,
                "header": "",
                "footer": "",
                "font": "عادي"
            },
            "delivery": {
                "show_logo": true,
                "show_branch": true,
                "show_employee": true,
                "show_customer": true,
                "show_datetime": true,
                "show_items_count": true,
                "show_prices": false,
                "show_notes": true,
                "show_signature": true,
                "header": "",
                "footer": "شكرًا لزيارتكم\nنتشرف بخدمتكم دائمًا",
                "font": "عادي"
            },
            "purchase": {
                "show_logo": true,
                "show_supplier": true,
                "show_branch": false,
                "show_datetime": true,
                "show_items_count": true,
                "show_prices": true,
                "show_notes": true,
                "show_vat_no": true,
                "show_signature": false,
                "header": "",
                "footer": "",
                "font": "عادي"
            },
            "grn": {
                "show_logo": true,
                "show_supplier": true,
                "show_branch": true,
                "show_employee": true,
                "show_datetime": true,
                "show_items_count": true,
                "show_prices": false,
                "show_notes": true,
                "show_signature": true,
                "header": "",
                "footer": "",
                "font": "عادي"
            },
            "supplier_invoice": {
                "show_logo": true,
                "show_supplier": true,
                "show_datetime": true,
                "show_vat_no": true,
                "show_notes": true,
                "header": "",
                "footer": "",
                "font": "عادي"
            },
            "credit_note": {
                "show_logo": true,
                "show_vat_no": true,
                "show_notes": true,
                "header": "",
                "footer": "",
                "font": "عادي"
            },
            "quotation": {
                "show_logo": true,
                "show_vat_no": true,
                "show_notes": true,
                "show_signature": true,
                "header": "",
                "footer": "",
                "font": "عادي"
            },
            "customer_receipt": {
                "show_logo": true,
                "show_datetime": true,
                "show_vat_no": true,
                "show_notes": true,
                "show_signature": true,
                "header": "",
                "footer": "",
                "font": "عادي"
            }
        }
    },
    "BRAND": {
        "PRIMARY": "document_primary",
        "ACCENT": "document_accent",
        "COVER": "document_cover",
        "DEFAULTS": {
            "primary": "#111827",
            "accent": ""
        }
    },
    "ALERTS": {
        "METRICS": {
            "daily_sales": {
                "label": "مبيعات اليوم",
                "unit": "money",
                "section": "reports"
            },
            "monthly_expenses": {
                "label": "مصروفات الشهر",
                "unit": "money",
                "section": "expenses"
            },
            "pending_orders": {
                "label": "الطلبات المعلّقة",
                "unit": "count",
                "section": "orders"
            },
            "low_stock_products": {
                "label": "المنتجات تحت حد التنبيه",
                "unit": "count",
                "section": "inventory"
            },
            "dormant_customers": {
                "label": "العملاء الراكدون",
                "unit": "count",
                "section": "customers"
            },
            "open_purchase_orders": {
                "label": "أوامر شراء لم تُستلم",
                "unit": "count",
                "section": "purchases"
            },
            "today_profit": {
                "label": "صافي ربح اليوم",
                "unit": "money",
                "section": "profitability"
            }
        },
        "OPERATORS": [
            ">",
            "<"
        ]
    },
    "POS_ORDER_CHANNEL": "pos",
    "PERIPHERALS": {
        "PRINTER": "طابعة",
        "TYPES": [
            "طابعة",
            "ماسح باركود",
            "درج نقدي",
            "شاشة عميل",
            "ميزان"
        ],
        "DRIVABLE": [
            "طابعة",
            "ماسح باركود"
        ],
        "PAPER_WIDTHS": [
            58,
            80
        ]
    },
    "TILL_HEALTH": {
        "LEVELS": {
            "receipt_disabled": "confirmed",
            "invalid_address": "confirmed",
            "duplicate_printer": "confirmed",
            "auto_print_elsewhere": "confirmed",
            "ambiguous_receipt": "suspected",
            "same_name_printer": "suspected",
            "printer_on_revoked_till": "suspected",
            "stale_till_holds_printer": "suspected"
        },
        "CONFIRMED": "confirmed",
        "MESSAGES": {
            "receipt_disabled": "طابعة الإيصال المحدّدة معطّلة — فعّلها أو حدّد طابعة أخرى.",
            "invalid_address": "عنوان طابعة الشبكة غير صالح، فلن يطبع عليها تطبيق أبعاد. صحّح العنوان (مثل 192.168.1.50) والمنفذ في حقله.",
            "duplicate_printer": "طابعة مسجّلة مرّتين على هذا الصندوق — احذف المكرّرة أو عطّلها.",
            "auto_print_elsewhere": "«طباعة تلقائية بعد البيع» على طابعة ليست طابعة الإيصال — لا أثر لها. شغّلها على طابعة الإيصال.",
            "ambiguous_receipt": "على هذا الصندوق أكثر من طابعة مفعّلة ولم تُحدَّد طابعة الإيصال، فيُطبع الإيصال على أقدمها كما كان. حدّد طابعة الإيصال ليكون الاختيار صريحًا.",
            "same_name_printer": "طابعتان بالاسم والتوصيل نفسيهما على هذا الصندوق. إن كانتا الطابعة نفسها فاحذف المكرّرة أو عطّلها، وإن كانتا طابعتين فغيّر اسم إحداهما.",
            "printer_on_revoked_till": "هذا الصندوق بلا طابعة، وفي الفرع نفسه صندوق ملغى عليه طابعة. إن كان هذا الجهاز بديله فأعد التفعيل واختر «يحلّ محلّ» ذلك الصندوق ليعود بطابعته، أو أضف طابعة هنا. وإن كان مقصودًا فلا شيء عليك.",
            "stale_till_holds_printer": "هذا الصندوق بلا طابعة، وصندوق أقدم في الفرع نفسه يحمل طابعة ولم يُستعمل منذ فُعّل هذا. إن كان هذا الجهاز بديله فأعد التفعيل واختر «يحلّ محلّ» ذلك الصندوق. وإن كانا صندوقين فلا شيء عليك."
        }
    },
    "POS_COOKIE": "pos_device",
    "DEVICE_ACTIVE": "نشط",
    "DEVICE_REVOKED": "ملغى",
    "ORDER_CANCELLED": "ملغي",
    "AR_MONTHS": {
        "1": "يناير",
        "2": "فبراير",
        "3": "مارس",
        "4": "أبريل",
        "5": "مايو",
        "6": "يونيو",
        "7": "يوليو",
        "8": "أغسطس",
        "9": "سبتمبر",
        "10": "أكتوبر",
        "11": "نوفمبر",
        "12": "ديسمبر"
    },
    "PAYROLL_SWITCH": "payroll_expense_mirror",
    "CACHE_PREFIX": "abad-pos-cache-",
    "LIVE_PREFIX": "live-stamp:",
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
    "APP_TZ": "Asia/Muscat",
    "ERROR_PAGES": {
        "ar": {
            "403": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Forbidden</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        403                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        @@                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n",
            "404": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Not Found</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        404                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Not Found                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n",
            "419": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Page Expired</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        419                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Page Expired                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n"
        },
        "en": {
            "403": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Forbidden</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        403                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        @@                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n",
            "404": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Not Found</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        404                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Not Found                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n",
            "419": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Page Expired</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        419                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Page Expired                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n"
        }
    },
    "BACKUP": {
        "FREQUENCY": "backup_frequency",
        "FREQUENCIES": [
            "daily",
            "weekly",
            "monthly",
            "manual"
        ],
        "FREQUENCY_DEFAULT": "daily",
        "SHOWN": {
            "monthly": 24,
            "weekly": 16
        },
        "OFFERED": {
            "monthly": 12,
            "weekly": 8
        },
        "RETENTION": {
            "monthly": 12,
            "weekly": 12
        },
        "DISKS": [
            "local",
            "public",
            "s3",
            "purge-copy",
            "spaces"
        ]
    },
    "PERMISSION_LIST_CAST": true
}
