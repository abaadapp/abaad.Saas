/** مولَّد من شيفرة Laravel المرجعيّة: php c2/constants.php — لا يُحرَّر. */
// prettier-ignore
export const C = {
    "CAL": {
        "ar": {
            "F": [
                "يناير",
                "فبراير",
                "مارس",
                "أبريل",
                "مايو",
                "يونيو",
                "يوليو",
                "أغسطس",
                "سبتمبر",
                "أكتوبر",
                "نوفمبر",
                "ديسمبر"
            ],
            "l": [
                "الأحد",
                "الاثنين",
                "الثلاثاء",
                "الأربعاء",
                "الخميس",
                "الجمعة",
                "السبت"
            ],
            "D": [
                "أحد",
                "اثنين",
                "ثلاثاء",
                "أربعاء",
                "خميس",
                "جمعة",
                "سبت"
            ]
        },
        "en": {
            "F": [
                "January",
                "February",
                "March",
                "April",
                "May",
                "June",
                "July",
                "August",
                "September",
                "October",
                "November",
                "December"
            ],
            "l": [
                "Sunday",
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday"
            ],
            "D": [
                "Sun",
                "Mon",
                "Tue",
                "Wed",
                "Thu",
                "Fri",
                "Sat"
            ]
        }
    },
    "SYMBOLS": {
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
    "AR_MONTHS": [
        "يناير",
        "فبراير",
        "مارس",
        "أبريل",
        "مايو",
        "يونيو",
        "يوليو",
        "أغسطس",
        "سبتمبر",
        "أكتوبر",
        "نوفمبر",
        "ديسمبر"
    ],
    "RANGES": [
        "today",
        "week",
        "month",
        "year",
        "all"
    ],
    "REPORTS": [
        {
            "key": "sales",
            "category": "financial",
            "section": "reports",
            "title": "ملخّص المبيعات",
            "desc": "المبيعات والأرباح والمصروفات والضريبة، ومنحنى السنة والأكثر مبيعًا.",
            "icon": "trending-up",
            "route": "admin.reports.sales"
        },
        {
            "key": "profit",
            "category": "financial",
            "section": "reports",
            "title": "صافي الربح",
            "desc": "الإيرادات والتكلفة والمصروفات وصافي الربح وهامش الربح للنشاط أو الفرع خلال الفترة المختارة.",
            "icon": "scale",
            "route": "admin.reports.profit"
        },
        {
            "key": "finance",
            "category": "financial",
            "section": "finance",
            "title": "الحركة المالية",
            "desc": "المقبوضات والمدفوعات وصافي الحركة المالية خلال الفترة المختارة.",
            "icon": "wallet",
            "route": "admin.reports.finance"
        },
        {
            "key": "vat",
            "category": "financial",
            "section": "reports",
            "title": "ضريبة القيمة المضافة",
            "desc": "ما حصّلتَه من ضريبة وما دفعتَه، والفرقُ المستحقّ — شهرًا بشهر.",
            "icon": "percent",
            "route": "admin.reports.vat"
        },
        {
            "key": "expenses",
            "category": "financial",
            "section": "expenses",
            "title": "المصروفات",
            "desc": "المصروفات حسب النوع والتاريخ ومن سجّلها.",
            "icon": "arrow-down-circle",
            "route": "admin.reports.expenses"
        },
        {
            "key": "costs",
            "category": "financial",
            "section": "finance",
            "title": "التكاليف والخسائر",
            "desc": "ما أنقص الربح في المدّة كما قيّده دفتر الأستاذ: تكلفة المبيعات والموظفون والتشغيل والإهلاك وخسائر المخزون، مقارنةً بالمدّة السابقة.",
            "icon": "trending-down",
            "route": "admin.reports.costs"
        },
        {
            "key": "payments",
            "category": "financial",
            "section": "finance",
            "title": "وسائل الدفع",
            "desc": "توزيع التحصيل على النقد والبطاقة وبقية الوسائل.",
            "icon": "credit-card",
            "route": "admin.reports.payments"
        },
        {
            "key": "bank",
            "category": "financial",
            "section": "finance",
            "title": "كشف الحساب البنكي",
            "desc": "مطابقة حركات البنك بحركات النظام، وما لم يُطابَق منها.",
            "icon": "landmark",
            "route": "admin.reports.bank"
        },
        {
            "key": "orders",
            "category": "operational",
            "section": "orders",
            "title": "الطلبات",
            "desc": "كل طلبٍ بحالته وفرعه وقيمته ووسيلة دفعه.",
            "icon": "shopping-cart",
            "route": "admin.reports.orders"
        },
        {
            "key": "products",
            "category": "operational",
            "section": "products",
            "title": "المنتجات",
            "desc": "المنتجات وأسعارها وأقسامها وكمياتها المتاحة.",
            "icon": "package",
            "route": "admin.reports.products"
        },
        {
            "key": "inventory",
            "category": "operational",
            "section": "inventory",
            "title": "المخزون والكميات",
            "desc": "رصيد كل صنف وحدّه الأدنى وما بلغ حدّ إعادة الطلب.",
            "icon": "boxes",
            "route": "admin.reports.inventory"
        },
        {
            "key": "stocktake",
            "category": "operational",
            "section": "inventory",
            "title": "عمليات جرد المخزون",
            "desc": "ما عُدّ وأين فارق الدفترُ الواقع: النقص والزيادة وقيمتهما لكل فرع.",
            "icon": "clipboard-list",
            "route": "admin.reports.stocktake"
        },
        {
            "key": "transfers",
            "category": "operational",
            "section": "inventory",
            "title": "سجل نقل المخزون",
            "desc": "سندات النقل بين الفروع خلال الفترة: الكميات المرسلة والمستلمة والفروقات ومن نفّذ كل مرحلة.",
            "icon": "arrow-left-right",
            "route": "admin.reports.transfers"
        },
        {
            "key": "branches",
            "category": "analytical",
            "section": "reports",
            "title": "أداء الفروع",
            "desc": "مبيعات كل فرع وأرباحه ومخزونه وطلباته المفتوحة جنبًا إلى جنب، مع ملخّص النشاط كلّه.",
            "icon": "building",
            "route": "admin.reports.branches"
        },
        {
            "key": "branchesWeekly",
            "category": "analytical",
            "section": "reports",
            "title": "التقرير الأسبوعي للفروع",
            "desc": "ملخّص أسبوعٍ لجميع الفروع: المبيعات والأرباح والأكثر مبيعًا والمخزون المنخفض والتحويلات والفروقات.",
            "icon": "calendar-range",
            "route": "admin.reports.branchesWeekly"
        },
        {
            "key": "purchases",
            "category": "operational",
            "section": "purchases",
            "title": "أوامر الشراء",
            "desc": "أوامر الشراء وقيمتها وحالة استلامها لكل مورّد.",
            "icon": "truck",
            "route": "admin.reports.purchases"
        },
        {
            "key": "suppliers",
            "category": "operational",
            "section": "suppliers",
            "title": "المورّدون",
            "desc": "بيانات المورّدين وعدد أوامر الشراء لكل واحد.",
            "icon": "store",
            "route": "admin.reports.suppliers"
        },
        {
            "key": "staff",
            "category": "operational",
            "section": "employees",
            "title": "أداء الموظفين",
            "desc": "مبيعات كل موظف في الفترة المختارة وفرعه وحالته.",
            "icon": "users",
            "route": "admin.reports.staff"
        },
        {
            "key": "activity",
            "category": "operational",
            "section": "settings",
            "title": "سجل النشاط",
            "desc": "من فعل ماذا ومتى على النظام.",
            "icon": "history",
            "route": "admin.reports.activity"
        },
        {
            "key": "customers",
            "category": "analytical",
            "section": "customers",
            "title": "العملاء الأكثر إنفاقًا",
            "desc": "من يشتري أكثر، وكم مرّةً اشترى وكم أنفق.",
            "icon": "star",
            "route": "admin.reports.customers"
        },
        {
            "key": "waste",
            "category": "analytical",
            "section": "reports",
            "title": "تحليلات الهالك",
            "desc": "ما تلف وما فُقد: قيمته واتجاهه، وأيّ صنفٍ وفرعٍ يبتلعه.",
            "icon": "trash-2",
            "route": "admin.reports.waste"
        },
        {
            "key": "seasons",
            "category": "analytical",
            "section": "reports",
            "title": "أداء المواسم",
            "desc": "مبيعات كل موسم وتكلفتها ومجمل ربحها — ممّا نُسب إليه في الصندوق.",
            "icon": "calendar-days",
            "route": "admin.reports.seasons"
        },
        {
            "key": "addons",
            "category": "analytical",
            "section": "reports",
            "title": "الإضافات",
            "desc": "ما بيع من الإضافات: كم مرّةً وفي كم طلب، وقيمتُها وتكلفتُها وربحُها — جزءٌ من المبيعات لا فوقها.",
            "icon": "gift",
            "route": "admin.reports.addons"
        },
        {
            "key": "marketing",
            "category": "analytical",
            "section": "marketing",
            "title": "الكوبونات والتسويق",
            "desc": "استخدام الكوبونات وقيمة الخصومات والإيراد المرتبط بها.",
            "icon": "ticket-percent",
            "route": "admin.reports.marketing"
        }
    ],
    "CATEGORIES": {
        "financial": "التقارير المالية",
        "operational": "التقارير التشغيلية",
        "analytical": "تقارير التحليلات"
    },
    "PERIODS": {
        "sales": "month",
        "profit": "month",
        "finance": "month",
        "vat": "month",
        "branches": "month",
        "transfers": "month",
        "expenses": "month",
        "payments": "month",
        "bank": "month",
        "orders": "month",
        "products": "month",
        "stocktake": "month",
        "purchases": "month",
        "staff": "month",
        "activity": "month",
        "customers": "month",
        "addons": "month",
        "marketing": "month",
        "suppliers": "all",
        "costs": "dates",
        "waste": "dates"
    },
    "FEATURE_OF": {
        "transfers": "enterprise_transfers",
        "branches": "enterprise_branch_analytics",
        "branchesWeekly": "enterprise_weekly_report"
    },
    "FEATURE_LABELS": {
        "reports_advanced": "التقارير المتقدّمة",
        "custom_permissions": "الصلاحيات المخصّصة",
        "loyalty": "برنامج الولاء",
        "whatsapp": "إشعارات واتساب",
        "website": "الموقع الإلكتروني",
        "marketing_tools": "أدوات التسويق",
        "integrations": "التطبيقات التكاملية",
        "enterprise_transfers": "نقل المخزون بين الفروع",
        "enterprise_replenishment": "طلبات تزويد الفروع",
        "enterprise_branch_analytics": "أداء الفروع",
        "enterprise_weekly_report": "التقرير الأسبوعي للفروع",
        "enterprise_alerts": "التنبيهات المركزية للفروع"
    },
    "EXPORT_FEATURE": "reports_advanced",
    "SALES_EXPORT_FEATURE": "reports_advanced",
    "OPEN_EXPORTS": [
        "vat"
    ],
    "LIMIT": 500,
    "ROLES": {
        "super_admin": "مدير المنصة",
        "admin": "مدير نشاط",
        "manager": "مدير فرع",
        "accountant": "محاسب",
        "inventory": "مسؤول مخزون",
        "sales": "موظف مبيعات",
        "delivery": "مندوب توصيل",
        "cashier": "كاشير",
        "platform_sales": "مبيعات المنصة"
    },
    "COLUMNS": {
        "finance": [
            [
                "at",
                "التاريخ",
                "text"
            ],
            [
                "reference",
                "السند",
                "text"
            ],
            [
                "description",
                "البيان",
                "text"
            ],
            [
                "method",
                "الوسيلة",
                "text"
            ],
            [
                "type",
                "النوع",
                "text"
            ],
            [
                "amount",
                "المبلغ",
                "money"
            ]
        ],
        "expenses": [
            [
                "at",
                "التاريخ",
                "text"
            ],
            [
                "type",
                "النوع",
                "text"
            ],
            [
                "description",
                "البيان",
                "text"
            ],
            [
                "method",
                "الوسيلة",
                "text"
            ],
            [
                "status",
                "الحالة",
                "text"
            ],
            [
                "amount",
                "المبلغ",
                "money"
            ]
        ],
        "costs": [
            [
                "category_label",
                "الفئة",
                "text"
            ],
            [
                "code",
                "الرمز",
                "text"
            ],
            [
                "account",
                "الحساب",
                "text"
            ],
            [
                "current",
                "هذه المدّة",
                "money"
            ],
            [
                "share",
                "من الإجمالي %",
                "number"
            ],
            [
                "previous",
                "المدّة السابقة",
                "money"
            ],
            [
                "delta",
                "الفرق",
                "money"
            ],
            [
                "change_pct",
                "التغيّر %",
                "text"
            ]
        ],
        "profit": [
            [
                "period",
                "الفترة",
                "text"
            ],
            [
                "sales",
                "إجمالي المبيعات",
                "money"
            ],
            [
                "tax",
                "الضريبة المحصلة",
                "money"
            ],
            [
                "net_revenue",
                "صافي الإيرادات",
                "money"
            ],
            [
                "cogs",
                "تكلفة البضاعة المباعة",
                "money"
            ],
            [
                "gross_profit",
                "مجمل الربح",
                "money"
            ],
            [
                "expenses",
                "المصروفات التشغيلية",
                "money"
            ],
            [
                "net_profit",
                "صافي الربح",
                "money"
            ],
            [
                "margin",
                "هامش صافي الربح %",
                "number"
            ]
        ],
        "bank": [
            [
                "at",
                "التاريخ",
                "text"
            ],
            [
                "description",
                "البيان",
                "text"
            ],
            [
                "reference",
                "المرجع",
                "text"
            ],
            [
                "status",
                "المطابقة",
                "text"
            ],
            [
                "amount",
                "المبلغ",
                "money"
            ]
        ],
        "orders": [
            [
                "at",
                "التاريخ",
                "text"
            ],
            [
                "number",
                "رقم الطلب",
                "text"
            ],
            [
                "customer",
                "العميل",
                "text"
            ],
            [
                "branch",
                "الفرع",
                "text"
            ],
            [
                "method",
                "وسيلة الدفع",
                "text"
            ],
            [
                "status",
                "الحالة",
                "text"
            ],
            [
                "fulfillment",
                "نوع التنفيذ",
                "text"
            ],
            [
                "total",
                "الإجمالي",
                "money"
            ]
        ],
        "addons": [
            [
                "name",
                "الإضافة",
                "text"
            ],
            [
                "link",
                "الربط",
                "text"
            ],
            [
                "orders",
                "عدد الطلبات",
                "number"
            ],
            [
                "uses",
                "مرات الاستخدام",
                "number"
            ],
            [
                "quantity",
                "الكمية",
                "number"
            ],
            [
                "revenue",
                "قيمة المبيعات",
                "money"
            ],
            [
                "cost",
                "التكلفة",
                "money"
            ],
            [
                "profit",
                "الربح",
                "money"
            ],
            [
                "average",
                "متوسّط سعر الوحدة",
                "money"
            ]
        ],
        "products": [
            [
                "name",
                "المنتج",
                "text"
            ],
            [
                "category",
                "القسم",
                "text"
            ],
            [
                "price",
                "السعر",
                "money"
            ],
            [
                "quantity",
                "الرصيد",
                "number"
            ],
            [
                "units",
                "المُباع",
                "number"
            ],
            [
                "revenue",
                "الإيراد",
                "money"
            ],
            [
                "profit",
                "الربح التقديري",
                "money"
            ]
        ],
        "inventory": [
            [
                "name",
                "الصنف",
                "text"
            ],
            [
                "sku",
                "الرمز",
                "text"
            ],
            [
                "category",
                "القسم",
                "text"
            ],
            [
                "quantity",
                "الرصيد",
                "number"
            ],
            [
                "alert",
                "الحدّ الأدنى",
                "number"
            ],
            [
                "cost",
                "التكلفة",
                "money"
            ],
            [
                "value",
                "القيمة",
                "money"
            ]
        ],
        "branches": [
            [
                "branch",
                "الفرع",
                "text"
            ],
            [
                "sales",
                "المبيعات",
                "money"
            ],
            [
                "orders",
                "عدد الطلبات",
                "number"
            ],
            [
                "net_revenue",
                "صافي الإيرادات",
                "money"
            ],
            [
                "gross_profit",
                "مجمل الربح",
                "money"
            ],
            [
                "expenses",
                "مصروفات الفرع",
                "money"
            ],
            [
                "net_profit",
                "صافي الربح",
                "money"
            ],
            [
                "margin",
                "هامش الربح %",
                "number"
            ],
            [
                "stock_quantity",
                "كمية المخزون",
                "number"
            ],
            [
                "stock_value",
                "قيمة المخزون",
                "money"
            ],
            [
                "low_stock",
                "منخفض المخزون",
                "number"
            ],
            [
                "open_supply",
                "طلبات تزويد مفتوحة",
                "number"
            ],
            [
                "transfers_open",
                "تحويلات قيد التنفيذ",
                "number"
            ]
        ],
        "transfers": [
            [
                "number",
                "السند",
                "text"
            ],
            [
                "at",
                "التاريخ",
                "text"
            ],
            [
                "from",
                "من",
                "text"
            ],
            [
                "to",
                "إلى",
                "text"
            ],
            [
                "product",
                "الصنف",
                "text"
            ],
            [
                "requested",
                "الكمية المطلوبة",
                "number"
            ],
            [
                "sent",
                "المرسل",
                "number"
            ],
            [
                "received",
                "استُلم",
                "number"
            ],
            [
                "outstanding",
                "فرق معلّق",
                "number"
            ],
            [
                "lost",
                "فُقد",
                "number"
            ],
            [
                "returned",
                "أُعيد",
                "number"
            ],
            [
                "late",
                "وصل متأخرًا",
                "number"
            ],
            [
                "status_label",
                "الحالة",
                "text"
            ],
            [
                "requested_by",
                "طلبه",
                "text"
            ],
            [
                "approved_by",
                "اعتمده",
                "text"
            ],
            [
                "dispatched_by",
                "أرسله",
                "text"
            ],
            [
                "received_by",
                "استلمه",
                "text"
            ],
            [
                "dispatched_at",
                "وقت الإرسال",
                "text"
            ],
            [
                "received_at",
                "وقت الاستلام",
                "text"
            ]
        ],
        "stocktake": [
            [
                "at",
                "الوقت",
                "text"
            ],
            [
                "number",
                "السند",
                "text"
            ],
            [
                "product",
                "الصنف",
                "text"
            ],
            [
                "branch",
                "الفرع",
                "text"
            ],
            [
                "reason",
                "النتيجة",
                "text"
            ],
            [
                "delta",
                "الفرق",
                "number"
            ],
            [
                "cost",
                "التكلفة",
                "money"
            ],
            [
                "value",
                "القيمة",
                "money"
            ]
        ],
        "purchases": [
            [
                "at",
                "التاريخ",
                "text"
            ],
            [
                "number",
                "رقم الأمر",
                "text"
            ],
            [
                "supplier",
                "المورّد",
                "text"
            ],
            [
                "status",
                "الحالة",
                "text"
            ],
            [
                "received",
                "الاستلام",
                "text"
            ],
            [
                "total",
                "القيمة",
                "money"
            ]
        ],
        "suppliers": [
            [
                "name",
                "المورّد",
                "text"
            ],
            [
                "contact",
                "مسؤول التواصل",
                "text"
            ],
            [
                "phone",
                "الهاتف",
                "text"
            ],
            [
                "orders",
                "عدد الأوامر",
                "number"
            ],
            [
                "total",
                "إجمالي المشتريات",
                "money"
            ]
        ],
        "activity": [
            [
                "at",
                "الوقت",
                "text"
            ],
            [
                "user",
                "المستخدم",
                "text"
            ],
            [
                "action",
                "الإجراء",
                "text"
            ],
            [
                "description",
                "التفصيل",
                "text"
            ]
        ],
        "seasons": [
            [
                "name",
                "الموسم",
                "text"
            ],
            [
                "dates",
                "المدّة",
                "text"
            ],
            [
                "statusLabel",
                "الحالة",
                "text"
            ],
            [
                "sales",
                "إجمالي المبيعات",
                "money"
            ],
            [
                "cogs",
                "تكلفة البضاعة المباعة",
                "money"
            ],
            [
                "gross_profit",
                "مجمل الربح",
                "money"
            ],
            [
                "margin",
                "الهامش %",
                "number"
            ],
            [
                "orders",
                "عدد الطلبات",
                "number"
            ],
            [
                "units",
                "الكمية المباعة",
                "number"
            ]
        ],
        "marketing": [
            [
                "code",
                "الرمز",
                "text"
            ],
            [
                "type",
                "النوع",
                "text"
            ],
            [
                "value",
                "القيمة",
                "number"
            ],
            [
                "uses",
                "مرات الاستخدام",
                "number"
            ],
            [
                "discount",
                "الخصم",
                "money"
            ],
            [
                "revenue",
                "الإيراد",
                "money"
            ]
        ],
        "vat": [
            [
                "month",
                "الشهر",
                "text"
            ],
            [
                "taxable",
                "المبيعات الخاضعة",
                "money"
            ],
            [
                "output",
                "ضريبة المخرجات",
                "money"
            ],
            [
                "purchases",
                "المشتريات",
                "money"
            ],
            [
                "input",
                "ضريبة المدخلات",
                "money"
            ],
            [
                "delivery",
                "رسوم التوصيل (غير خاضعة)",
                "money"
            ],
            [
                "due",
                "الصافي المستحقّ",
                "money"
            ]
        ],
        "payments": [
            [
                "name",
                "الوسيلة",
                "text"
            ],
            [
                "total",
                "الإجمالي",
                "money"
            ],
            [
                "count",
                "عدد العمليات",
                "number"
            ],
            [
                "percent",
                "النسبة",
                "number"
            ]
        ],
        "staff": [
            [
                "name",
                "الموظف",
                "text"
            ],
            [
                "role",
                "الوظيفة",
                "text"
            ],
            [
                "branch",
                "الفرع",
                "text"
            ],
            [
                "orders",
                "الطلبات",
                "number"
            ],
            [
                "sales",
                "المبيعات",
                "money"
            ],
            [
                "status",
                "الحالة",
                "text"
            ]
        ],
        "customers": [
            [
                "name",
                "العميل",
                "text"
            ],
            [
                "orders",
                "عدد المشتريات",
                "number"
            ],
            [
                "total",
                "إجمالي الإنفاق",
                "money"
            ]
        ]
    },
    "CARDS": {
        "costs": [
            [
                "total",
                "إجمالي التكاليف والخسائر",
                "money"
            ],
            [
                "cost_of_sales",
                "تكلفة المبيعات",
                "money"
            ],
            [
                "operating",
                "تكاليف التشغيل",
                "money"
            ],
            [
                "losses",
                "الخسائر",
                "money"
            ],
            [
                "other",
                "مصروفات وخسائر أخرى",
                "money"
            ]
        ],
        "vat": [
            [
                "taxable",
                "المبيعات الخاضعة",
                "money"
            ],
            [
                "output",
                "ضريبة المخرجات",
                "money"
            ],
            [
                "input",
                "ضريبة المدخلات",
                "money"
            ],
            [
                "due",
                "الصافي المستحقّ",
                "money"
            ]
        ],
        "payments": [
            [
                "total",
                "إجمالي التحصيل",
                "money"
            ],
            [
                "count",
                "عدد العمليات",
                "number"
            ],
            [
                "active",
                "الوسائل النشطة",
                "number"
            ],
            [
                "topName",
                "الأعلى تحصيلًا",
                "text",
                [
                    "topTotal",
                    "money",
                    " · "
                ]
            ]
        ],
        "staff": [
            [
                "total",
                "إجمالي المبيعات",
                "money"
            ],
            [
                "sellers",
                "من باع في الفترة",
                "number",
                [
                    "staff",
                    "number",
                    " / "
                ]
            ],
            [
                "average",
                "متوسّط البائع",
                "money"
            ],
            [
                "topName",
                "الأعلى مبيعًا",
                "text",
                [
                    "topSales",
                    "money",
                    " · "
                ]
            ]
        ],
        "customers": [
            [
                "total",
                "إجمالي الإنفاق",
                "money"
            ],
            [
                "customers",
                "عملاء اشتروا",
                "number"
            ],
            [
                "orders",
                "عدد المشتريات",
                "number"
            ],
            [
                "average",
                "متوسّط قيمة الشراء",
                "money"
            ]
        ],
        "finance": [
            [
                "income",
                "المقبوضات",
                "money"
            ],
            [
                "outgo",
                "المدفوعات",
                "money"
            ],
            [
                "net",
                "صافي الحركة",
                "money"
            ],
            [
                "count",
                "عدد الحركات",
                "number"
            ]
        ],
        "profit": [
            [
                "net_profit",
                "صافي الربح",
                "money"
            ],
            [
                "margin",
                "هامش صافي الربح",
                "percent"
            ],
            [
                "net_revenue",
                "صافي الإيرادات",
                "money"
            ],
            [
                "gross_profit",
                "مجمل الربح",
                "money"
            ],
            [
                "sales",
                "إجمالي المبيعات",
                "money"
            ],
            [
                "tax",
                "الضريبة المحصلة",
                "money"
            ],
            [
                "cogs",
                "تكلفة البضاعة المباعة",
                "money"
            ],
            [
                "expenses",
                "المصروفات التشغيلية",
                "money"
            ],
            [
                "unallocated",
                "المصروفات العامة غير الموزعة (لم تُخصم من الفرع)",
                "money"
            ],
            [
                "scope_name",
                "نطاق التقرير",
                "text"
            ]
        ],
        "expenses": [
            [
                "total",
                "إجمالي المصروفات المسجلة",
                "money"
            ],
            [
                "paid",
                "المدفوع",
                "money"
            ],
            [
                "unpaid",
                "غير المدفوع",
                "money"
            ],
            [
                "count",
                "عدد المصروفات",
                "number"
            ]
        ],
        "bank": [
            [
                "lines",
                "أسطر الكشف",
                "number"
            ],
            [
                "matched",
                "المطابَق",
                "number"
            ],
            [
                "unmatched",
                "غير المطابَق",
                "number"
            ],
            [
                "total",
                "إجمالي الحركة",
                "money"
            ]
        ],
        "orders": [
            [
                "count",
                "عدد الطلبات",
                "number"
            ],
            [
                "total",
                "إجمالي المبيعات",
                "money"
            ],
            [
                "average",
                "متوسّط قيمة الطلب",
                "money"
            ],
            [
                "cancelled",
                "الملغاة",
                "number"
            ],
            [
                "delivery",
                "طلبات التوصيل (غير الملغاة)",
                "number"
            ],
            [
                "pickup",
                "طلبات الاستلام (غير الملغاة)",
                "number"
            ],
            [
                "delivery_fees",
                "رسوم التوصيل — ضمن الإجمالي",
                "money"
            ],
            [
                "addons",
                "قيمة الإضافات — ضمن الإجمالي",
                "money"
            ]
        ],
        "addons": [
            [
                "uses",
                "مرات استخدام الإضافات",
                "number"
            ],
            [
                "orders",
                "طلبات فيها إضافات",
                "number"
            ],
            [
                "revenue",
                "قيمة الإضافات — ضمن إجمالي المبيعات",
                "money"
            ],
            [
                "profit",
                "ربح الإضافات",
                "money"
            ]
        ],
        "products": [
            [
                "products",
                "عدد المنتجات",
                "number"
            ],
            [
                "sold",
                "باعت منها",
                "number",
                [
                    "products",
                    "number",
                    " / "
                ]
            ],
            [
                "revenue",
                "الإيراد",
                "money"
            ],
            [
                "profit",
                "الربح التقديري",
                "money"
            ]
        ],
        "inventory": [
            [
                "items",
                "الأصناف",
                "number"
            ],
            [
                "quantity",
                "إجمالي الكمية",
                "number"
            ],
            [
                "value",
                "قيمة المخزون",
                "money"
            ],
            [
                "below",
                "تحت الحدّ",
                "number"
            ],
            [
                "scope_name",
                "نطاق التقرير",
                "text"
            ]
        ],
        "branches": [
            [
                "sales",
                "مبيعات النشاط",
                "money"
            ],
            [
                "net_profit",
                "صافي ربح النشاط",
                "money"
            ],
            [
                "unallocated",
                "مصروفات عامة غير موزعة",
                "money"
            ],
            [
                "stock_value",
                "قيمة المخزون في الفروع",
                "money"
            ],
            [
                "in_transit_value",
                "قيمة المخزون قيد النقل",
                "money"
            ],
            [
                "best",
                "أعلى فرع ربحًا",
                "text"
            ]
        ],
        "transfers": [
            [
                "transfers",
                "عدد السندات",
                "number"
            ],
            [
                "sent",
                "الكمية المرسلة",
                "number"
            ],
            [
                "received",
                "الكمية المستلمة",
                "number"
            ],
            [
                "outstanding",
                "فروقات معلّقة",
                "number"
            ]
        ],
        "branchesWeekly": [
            [
                "sales",
                "مبيعات الأسبوع",
                "money"
            ],
            [
                "net_profit",
                "صافي ربح الأسبوع",
                "money"
            ],
            [
                "top_branch",
                "أعلى فرع مبيعات",
                "text"
            ],
            [
                "late",
                "تحويلات متأخرة",
                "number"
            ],
            [
                "discrepancies",
                "فروقات لم تُحل",
                "number"
            ]
        ],
        "stocktake": [
            [
                "operations",
                "عمليات الجرد",
                "number"
            ],
            [
                "items",
                "أصناف اختلفت",
                "number"
            ],
            [
                "shortage",
                "قيمة النقص",
                "money"
            ],
            [
                "net",
                "صافي الفرق",
                "money"
            ]
        ],
        "purchases": [
            [
                "count",
                "عدد الأوامر",
                "number"
            ],
            [
                "total",
                "قيمة المشتريات",
                "money"
            ],
            [
                "received",
                "المستلَمة",
                "number"
            ],
            [
                "pending",
                "المعلّقة",
                "number"
            ]
        ],
        "suppliers": [
            [
                "suppliers",
                "عدد المورّدين",
                "number"
            ],
            [
                "active",
                "اشترينا منهم",
                "number",
                [
                    "suppliers",
                    "number",
                    " / "
                ]
            ],
            [
                "orders",
                "عدد الأوامر",
                "number"
            ],
            [
                "total",
                "إجمالي المشتريات",
                "money"
            ]
        ],
        "activity": [
            [
                "count",
                "عدد الأحداث",
                "number"
            ],
            [
                "users",
                "المستخدمون",
                "number"
            ],
            [
                "topAction",
                "أكثر إجراء",
                "text",
                [
                    "topCount",
                    "number",
                    " · "
                ]
            ]
        ],
        "seasons": [
            [
                "seasons",
                "عدد المواسم",
                "number"
            ],
            [
                "sold",
                "مواسم لها مبيعات",
                "number",
                [
                    "seasons",
                    "number",
                    " / "
                ]
            ],
            [
                "sales",
                "إجمالي المبيعات",
                "money"
            ],
            [
                "gross_profit",
                "مجمل الربح",
                "money"
            ]
        ],
        "marketing": [
            [
                "coupons",
                "عدد الكوبونات",
                "number"
            ],
            [
                "used",
                "استُخدم منها",
                "number",
                [
                    "coupons",
                    "number",
                    " / "
                ]
            ],
            [
                "uses",
                "مرات الاستخدام",
                "number"
            ],
            [
                "discount",
                "قيمة الخصومات",
                "money"
            ]
        ],
        "waste": [
            [
                "value",
                "قيمة الهالك",
                "money"
            ],
            [
                "quantity",
                "الكمية الهالكة",
                "number"
            ],
            [
                "count",
                "عدد التسجيلات",
                "number"
            ]
        ]
    },
    "SECTIONS": {
        "branchesWeekly": {
            "الفروع": [
                [
                    "branch",
                    "الفرع",
                    "text"
                ],
                [
                    "sales",
                    "المبيعات",
                    "money"
                ],
                [
                    "orders",
                    "الطلبات",
                    "number"
                ],
                [
                    "net_profit",
                    "صافي الربح",
                    "money"
                ],
                [
                    "margin",
                    "هامش الربح %",
                    "number"
                ],
                [
                    "low_stock",
                    "منخفض المخزون",
                    "number"
                ]
            ],
            "الأكثر مبيعًا": [
                [
                    "product",
                    "الصنف",
                    "text"
                ],
                [
                    "sold",
                    "الكمية",
                    "number"
                ],
                [
                    "revenue",
                    "الإيراد",
                    "money"
                ]
            ],
            "منخفض المخزون": [
                [
                    "branch",
                    "الفرع",
                    "text"
                ],
                [
                    "product",
                    "الصنف",
                    "text"
                ],
                [
                    "quantity",
                    "الرصيد",
                    "number"
                ],
                [
                    "alert",
                    "حد التنبيه",
                    "number"
                ]
            ],
            "طلبات التزويد المفتوحة": [
                [
                    "number",
                    "طلب التزويد",
                    "text"
                ],
                [
                    "branch",
                    "الفرع",
                    "text"
                ],
                [
                    "quantity",
                    "الكمية",
                    "number"
                ],
                [
                    "requested_at",
                    "التاريخ",
                    "text"
                ]
            ],
            "التحويلات المكتملة": [
                [
                    "number",
                    "السند",
                    "text"
                ],
                [
                    "from",
                    "من",
                    "text"
                ],
                [
                    "to",
                    "إلى",
                    "text"
                ],
                [
                    "quantity",
                    "استُلم",
                    "number"
                ],
                [
                    "received_at",
                    "وقت الاستلام",
                    "text"
                ]
            ],
            "التحويلات المتأخرة": [
                [
                    "number",
                    "السند",
                    "text"
                ],
                [
                    "from",
                    "من",
                    "text"
                ],
                [
                    "to",
                    "إلى",
                    "text"
                ],
                [
                    "quantity",
                    "قيد النقل",
                    "number"
                ],
                [
                    "dispatched_at",
                    "وقت الإرسال",
                    "text"
                ]
            ],
            "فروقات الاستلام": [
                [
                    "number",
                    "السند",
                    "text"
                ],
                [
                    "from",
                    "من",
                    "text"
                ],
                [
                    "to",
                    "إلى",
                    "text"
                ],
                [
                    "quantity",
                    "المعلّق",
                    "number"
                ],
                [
                    "received_at",
                    "وقت الاستلام",
                    "text"
                ]
            ]
        },
        "waste": {
            "بالصنف": [
                [
                    "label",
                    "الصنف",
                    "text"
                ],
                [
                    "quantity",
                    "الكمية",
                    "number"
                ],
                [
                    "value",
                    "القيمة",
                    "money"
                ]
            ],
            "بالقسم": [
                [
                    "label",
                    "القسم",
                    "text"
                ],
                [
                    "quantity",
                    "الكمية",
                    "number"
                ],
                [
                    "value",
                    "القيمة",
                    "money"
                ]
            ],
            "بالفرع": [
                [
                    "label",
                    "الفرع",
                    "text"
                ],
                [
                    "quantity",
                    "الكمية",
                    "number"
                ],
                [
                    "value",
                    "القيمة",
                    "money"
                ]
            ],
            "بالسبب": [
                [
                    "label",
                    "السبب",
                    "text"
                ],
                [
                    "quantity",
                    "الكمية",
                    "number"
                ],
                [
                    "value",
                    "القيمة",
                    "money"
                ]
            ],
            "عبر الزمن": [
                [
                    "label",
                    "الشهر",
                    "text"
                ],
                [
                    "quantity",
                    "الكمية",
                    "number"
                ],
                [
                    "value",
                    "القيمة",
                    "money"
                ]
            ],
            "مقابل الاستهلاك": [
                [
                    "label",
                    "الصنف",
                    "text"
                ],
                [
                    "consumed",
                    "المستهلَك",
                    "number"
                ],
                [
                    "waste",
                    "الهالك",
                    "number"
                ],
                [
                    "rate",
                    "النسبة %",
                    "number"
                ],
                [
                    "value",
                    "القيمة",
                    "money"
                ]
            ]
        }
    },
    "WHEN_SET": {
        "profit": [
            "unallocated"
        ]
    },
    "DASH_WHEN_NULL": {
        "costs": [
            "previous",
            "delta"
        ]
    },
    "COST_CATEGORIES": {
        "cost_of_sales": "تكلفة المبيعات",
        "employee": "تكاليف الموظفين",
        "operating": "مصروفات التشغيل",
        "depreciation": "الإهلاك",
        "inventory_losses": "خسائر المخزون",
        "asset_disposal_losses": "خسائر استبعاد الأصول",
        "other": "مصروفات وخسائر أخرى"
    },
    "COST_BY_KEY": {
        "cogs": "cost_of_sales",
        "salaries": "employee",
        "depreciation": "depreciation",
        "rent": "operating",
        "utilities": "operating",
        "marketing": "operating",
        "maintenance": "operating",
        "transport": "operating",
        "direct_purchases": "operating",
        "payment_gateway_fees": "operating"
    },
    "COST_OPERATING": [
        "employee",
        "operating",
        "depreciation"
    ],
    "COST_LOSSES": [
        "inventory_losses",
        "asset_disposal_losses"
    ],
    "TRANSFER": {
        "LABELS": {
            "pending": "بانتظار الموافقة",
            "approved": "معتمد",
            "preparing": "قيد التحضير",
            "in_transit": "أُرسل — بانتظار الاستلام",
            "discrepancy": "استُلم بفرق",
            "received": "اكتمل الاستلام",
            "rejected": "مرفوض",
            "cancelled": "أُلغي",
            "legacy": "نقل قديم"
        },
        "OPEN": [
            "pending",
            "approved",
            "preparing",
            "in_transit",
            "discrepancy"
        ],
        "MOVING": [
            "in_transit",
            "discrepancy"
        ],
        "FINAL": [
            "received",
            "rejected",
            "cancelled"
        ],
        "IN_TRANSIT": "in_transit",
        "DISCREPANCY": "discrepancy",
        "RECEIVED": "received",
        "LATE_DAYS": 2
    },
    "SUPPLY": {
        "PENDING": "pending",
        "APPROVED": "approved"
    },
    "STR": {
        "CANCELLED": "ملغي",
        "PAID": "مدفوع",
        "MATCHED": "مطابق",
        "STOCKTAKE_GAIN": "جرد",
        "STOCKTAKE_LOSS": "فاقد جرد",
        "APPROVED": "معتمد",
        "PENDING": "بانتظار الاعتماد",
        "SUPPLIER_PAYMENT": "supplier_payment",
        "EXPENSE_TYPE": "مصروف",
        "REVENUE_TYPE": "إيراد",
        "STOCK_LOSS_SOURCE": "تعديل مخزون",
        "INV_SOURCE": "فاتورة عميل",
        "INV_CREDIT": "إشعار دائن",
        "INV_DEBIT": "إشعار مدين",
        "NOTE_MANUAL": "يدوي",
        "BQ_ACCRUAL": "استحقاق بوتيك",
        "BQ_INVOICE_ACCRUAL": "استحقاق فاتورة بوتيك",
        "BQ_PIECE_ACCRUAL": "تكلفة قطع فاتورة بوتيك",
        "BQ_RETURN_SOURCE": "مرتجع بوتيك",
        "INVOICE_COST": "customer_invoice_cost",
        "OWN": "own",
        "BQ_LINE": "line",
        "INVOICE_ISSUED": "صادرة",
        "INVOICE_CANCELLED": "ملغاة",
        "RECIPE": "استهلاك وصفة",
        "TILL_REVIEW": "till_review",
        "VAT_OFF_FROM": "2026-10-25 00:00:00",
        "TRANSFER_VIEW_ALL": "transfer.viewAll",
        "BOUTIQUE_DUES": "boutique.dues",
        "LINE_ROUNDING": "boutique_line_rounding"
    },
    "SALE": {
        "UNVERIFIED": "unverified",
        "CLOSED": [
            "تم التسليم",
            "تم الاستلام",
            "مكتمل",
            "ملغي"
        ],
        "PENDING": "جديد",
        "WEBSITE": "website",
        "UNKNOWN": "unknown",
        "LINK_SOURCE": "payment_link"
    },
    "BILLS": {
        "KEY": "supplier_bills.mode",
        "MONTHLY": "monthly",
        "DIRECT": "direct",
        "ENABLED": true,
        "SAUD": [
            5
        ],
        "CATEGORY": "مشتريات الموردين",
        "NATURE": {
            "STOCK": "stock",
            "OPERATING": "operating",
            "DIRECT": "direct_nonstock"
        },
        "PAYMENT_SOURCE": "سداد مورّد",
        "REJECTED": "مرفوض",
        "CANCELLED": "ملغاة",
        "STATE": {
            "DRAFT": "مسودة",
            "APPROVED": "معتمد",
            "IN_SETTLEMENT": "ضمن التسوية الشهرية",
            "DUE": "مستحق",
            "PARTLY_PAID": "مدفوع جزئيًا",
            "PAID": "مدفوع بالكامل",
            "CANCELLED": "ملغى",
            "REJECTED": "مرفوض"
        }
    },
    "SHORT_MONTHS": {
        "ar": [
            "يناير",
            "فبراير",
            "مارس",
            "أبريل",
            "مايو",
            "يونيو",
            "يوليو",
            "أغسطس",
            "سبتمبر",
            "أكتوبر",
            "نوفمبر",
            "ديسمبر"
        ],
        "en": [
            "Jan",
            "Feb",
            "Mar",
            "Apr",
            "May",
            "Jun",
            "Jul",
            "Aug",
            "Sep",
            "Oct",
            "Nov",
            "Dec"
        ]
    },
    "DASHBOARD": {
        "OWED": "(customer_invoices.total + (SELECT COALESCE(SUM(d.amount), 0) FROM customer_debit_notes d WHERE d.customer_invoice_id = customer_invoices.id) - (SELECT COALESCE(SUM(a.amount), 0) FROM customer_payment_allocations a JOIN customer_payments p ON p.id = a.customer_payment_id WHERE a.customer_invoice_id = customer_invoices.id AND p.cancelled_at IS NULL AND (p.cheque_status IS NULL OR p.cheque_status <> 'مرتجع')) - (SELECT COALESCE(SUM(n.amount), 0) FROM customer_credit_notes n WHERE n.customer_invoice_id = customer_invoices.id))",
        "BOUNCED": "مرتجع",
        "REFUND_SENT": "sent",
        "MONEY": [
            "cash",
            "bank",
            "paymob_clearing"
        ],
        "CUSTOMER_SIDE": [
            "receivable",
            "sales",
            "sales_website",
            "sales_returns",
            "cheques_receivable"
        ],
        "PAYMENT_CLASS": "App\\Models\\CustomerPayment"
    },
    "METRICS": {
        "daily_sales": {
            "label": "مبيعات اليوم",
            "unit": "money",
            "section": "reports",
            "icon": "shopping-bag",
            "color": "primary"
        },
        "monthly_expenses": {
            "label": "مصروفات الشهر",
            "unit": "money",
            "section": "expenses",
            "icon": "arrow-down-circle",
            "color": "danger"
        },
        "pending_orders": {
            "label": "الطلبات المعلّقة",
            "unit": "count",
            "section": "orders",
            "icon": "clock",
            "color": "warning"
        },
        "low_stock_products": {
            "label": "المنتجات تحت حد التنبيه",
            "unit": "count",
            "section": "inventory",
            "icon": "alert-triangle",
            "color": "warning"
        },
        "dormant_customers": {
            "label": "العملاء الراكدون",
            "unit": "count",
            "section": "customers",
            "icon": "user-x",
            "color": "secondary"
        },
        "open_purchase_orders": {
            "label": "أوامر شراء لم تُستلم",
            "unit": "count",
            "section": "purchases",
            "icon": "clipboard-list",
            "color": "info"
        },
        "today_profit": {
            "label": "صافي ربح اليوم",
            "unit": "money",
            "section": "profitability",
            "icon": "piggy-bank",
            "color": "success"
        }
    },
    "PENDING_STATUSES": [
        "جديد",
        "قيد التجهيز"
    ],
    "PO_RECEIVED": "مستلم",
    "SECTION_ROUTES": {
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
    "ALL_SECTIONS": [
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
    "ALL_ACTIONS": [
        "order.edit",
        "website.configure",
        "order.websiteNotify",
        "preparation.cancel",
        "customerInvoice.preparation.edit",
        "pos.movement",
        "credit.override",
        "customer.block_override",
        "receipt.view",
        "receipt.create",
        "receipt.approve",
        "receipt.reject",
        "invoice.view",
        "invoice.create",
        "invoice.approve",
        "invoice.reject",
        "invoice.override",
        "invoice.pay",
        "payroll.view",
        "payroll.approve",
        "payroll.pay",
        "business.export",
        "customerInvoice.issue",
        "customerInvoice.cancel",
        "customerInvoice.editDraft",
        "customerInvoice.editIssued",
        "customerInvoice.editPaid",
        "customerInvoice.correctPeriod",
        "customerInvoice.history",
        "financialCorrection.approve",
        "customerCreditNote.create",
        "customerCreditNote.link",
        "customerPoints.adjust",
        "accountingPolicy.toggle",
        "boutique.movements",
        "boutique.invoiceMoney",
        "boutique.holds",
        "boutique.agreements",
        "customerPayment.create",
        "customerPayment.cancel",
        "paymentLink.create",
        "attachment.view",
        "transfer.view",
        "transfer.viewAll",
        "transfer.create",
        "transfer.approve",
        "transfer.dispatch",
        "transfer.receive",
        "transfer.resolve",
        "supply.create",
        "journal.reverse",
        "books.close",
        "bank.reconcile",
        "paymob.settle",
        "expense.delete",
        "purchase.delete",
        "stock.adjust",
        "stock.count",
        "stock.countApprove",
        "boutique.view",
        "boutique.manage",
        "boutique.terms",
        "boutique.products",
        "boutique.dues",
        "boutique.settle",
        "boutique.pay",
        "boutique.returns",
        "receivables.uncollected.view",
        "whatsapp.inbox.view",
        "whatsapp.inbox.reply"
    ],
    "PHONE": {
        "WALK_IN": "عميل نقدي",
        "EIGHT": [
            "290",
            "500",
            "676",
            "677",
            "682",
            "686",
            "688"
        ],
        "COUNTRY": "968",
        "EASTERN": [
            "٠",
            "١",
            "٢",
            "٣",
            "٤",
            "٥",
            "٦",
            "٧",
            "٨",
            "٩",
            "۰",
            "۱",
            "۲",
            "۳",
            "۴",
            "۵",
            "۶",
            "۷",
            "۸",
            "۹"
        ],
        "WESTERN": [
            "0",
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9",
            "0",
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9"
        ]
    },
    "PAYLINK": {
        "PENDING": "pending",
        "PAID": "paid",
        "THREE": [
            "OMR",
            "KWD",
            "BHD",
            "JOD",
            "TND",
            "LYD",
            "IQD"
        ],
        "ZERO": [
            "JPY",
            "KRW",
            "VND",
            "CLP",
            "ISK",
            "UGX",
            "XAF",
            "XOF"
        ]
    },
    "PAYROLL_VIEW": "payroll.view",
    "CLASS": {
        "Order": "App\\Models\\Order",
        "Expense": "App\\Models\\Expense",
        "SupplierInvoice": "App\\Models\\SupplierInvoice",
        "FixedAsset": "App\\Models\\FixedAsset",
        "BoutiqueSettlement": "App\\Models\\BoutiqueSettlement",
        "CustomerInvoice": "App\\Models\\CustomerInvoice",
        "CustomerCreditNote": "App\\Models\\CustomerCreditNote",
        "CustomerDebitNote": "App\\Models\\CustomerDebitNote"
    },
    "TRANSACTION_KINDS": {
        "expense": "مصروف",
        "other_income": "دخل آخر (غير المبيعات)",
        "owner_deposit": "إيداع نقدي من المالك",
        "owner_withdrawal": "سحب مال للمالك",
        "cash_to_bank": "تحويل من الصندوق إلى البنك",
        "bank_to_cash": "تحويل من البنك إلى الصندوق",
        "sale": "مبيعات نقطة البيع",
        "web_sale": "مبيعات الموقع الإلكتروني",
        "order_balance": "تحصيل متبقّي فاتورة",
        "customer_collection": "تحصيل فاتورة عميل",
        "supplier_payment": "سداد سند مورّد",
        "order_refund": "ردّ فرق فاتورة",
        "boutique_sheet": "سداد ورقة بوتيك",
        "boutique_pieces": "سداد قطع بوتيك",
        "boutique_refund": "استرداد رصيد من بوتيك",
        "boutique_claim": "تحصيل مطالبة من بوتيك",
        "boutique_held": "سداد معلّق لبوتيك"
    },
    "BORNE": [
        "reduced",
        "claim",
        "recovered"
    ],
    "NETTED": [
        "netting",
        "netted"
    ],
    "ACTIVITY_SUBJECTS": [
        "boutique_settlement",
        "boutique"
    ],
    "OPEN_TOTALS": [
        "gross",
        "quantity",
        "orders",
        "lines",
        "invoices"
    ],
    "WASTE_REASONS": [
        "تلف",
        "فقد",
        "فاقد جرد",
        "هالك",
        "تالف"
    ],
    "FULFILLMENT": {
        "PICKUP": "pickup",
        "DELIVERY": "delivery"
    },
    "LEXICON": {
        "NOUNS": {
            "ورد": [
                "Roses",
                "Rose"
            ],
            "وردة": "Rose",
            "ورود": [
                "Roses",
                "Rose"
            ],
            "زهرة": "Flower",
            "زهور": [
                "Flowers",
                "Flower"
            ],
            "أزهار": [
                "Flowers",
                "Flower"
            ],
            "باقة": "Bouquet",
            "باقات": "Bouquets",
            "بوكيه": "Bouquet",
            "بوكيهات": "Bouquets",
            "شتلة": "Seedling",
            "شتلات": "Seedlings",
            "نبتة": "Plant",
            "نباتات": [
                "Plants",
                "Plant"
            ],
            "زرع": [
                "Plants",
                "Plant"
            ],
            "ساق": "Stem",
            "جوري": "Damask rose",
            "توليب": "Tulip",
            "أوركيد": "Orchid",
            "أوركيدا": "Orchid",
            "قرنفل": "Carnation",
            "ليلي": "Lily",
            "ياسمين": "Jasmine",
            "نرجس": "Narcissus",
            "لافندر": "Lavender",
            "صبار": "Cactus",
            "أوراق": "Foliage",
            "ورق": "Paper",
            "أغصان": "Branches",
            "زجاج": "Glass",
            "تغليف": "Wrapping",
            "غلاف": "Wrapper",
            "شريط": "Ribbon",
            "أشرطة": "Ribbons",
            "بطاقة": "Card",
            "بطاقات": "Cards",
            "مزهرية": "Vase",
            "مزهريات": "Vases",
            "سلة": "Basket",
            "سلال": "Baskets",
            "صندوق": "Box",
            "صناديق": "Boxes",
            "علبة": "Box",
            "علب": "Boxes",
            "كيس": "Bag",
            "أكياس": "Bags",
            "دبّ": [
                "Teddy bear",
                "Teddy"
            ],
            "دب": [
                "Teddy bear",
                "Teddy"
            ],
            "دباديب": "Teddy bears",
            "بالون": "Balloon",
            "بالونات": "Balloons",
            "شمعة": "Candle",
            "شموع": "Candles",
            "شوكولاتة": "Chocolate",
            "شوكولا": "Chocolate",
            "حلوى": "Sweets",
            "تمر": "Dates",
            "عطر": "Perfume",
            "عطور": [
                "Perfumes",
                "Perfume"
            ],
            "بخور": "Incense",
            "عود": "Oud",
            "هدية": "Gift",
            "هدايا": [
                "Gifts",
                "Gift"
            ],
            "إهداء": "Gift",
            "توصيل": "Delivery",
            "سماد": "Fertiliser",
            "تربة": "Soil",
            "أصيص": "Pot",
            "أصص": "Pots",
            "ماء": "Water",
            "رذاذ": "Spray",
            "مقص": "Shears",
            "أدوات": "Tools",
            "مرشّة": "Mister",
            "مرشة": "Mister",
            "إكليل": "Wreath",
            "أكاليل": "Wreaths",
            "فواكه": [
                "Fruit",
                "Fruit"
            ],
            "فاكهة": "Fruit",
            "ميلاد": "Birthday",
            "زواج": "Wedding",
            "خطوبة": "Engagement",
            "تخرّج": "Graduation",
            "تخرج": "Graduation",
            "مولود": "Newborn",
            "تهنئة": "Congratulations",
            "شكر": "Thanks",
            "اعتذار": "Apology",
            "عزاء": "Condolence",
            "ذكرى": "Anniversary",
            "عيد": "Eid",
            "رمضان": "Ramadan",
            "حب": "Love",
            "حبّ": "Love",
            "معايدة": "Greeting",
            "ترحيب": "Welcome",
            "شفاء": "Get well",
            "نجاح": "Success",
            "افتتاح": "Opening",
            "وداع": "Farewell",
            "منتج": "Product",
            "منتجات": [
                "Products",
                "Product"
            ],
            "صنف": "Item",
            "أصناف": [
                "Items",
                "Item"
            ],
            "قسم": "Category",
            "أقسام": "Categories",
            "عرض": "Offer",
            "عروض": "Offers",
            "خصم": "Discount",
            "مجموعة": "Set",
            "طقم": "Set",
            "قطعة": "Piece",
            "حبة": "Piece",
            "خدمة": "Service",
            "خدمات": [
                "Services",
                "Service"
            ],
            "إضافة": "Add-on",
            "إضافات": [
                "Add-ons",
                "Add-on"
            ],
            "مستلزمات": "Supplies"
        },
        "ADJECTIVES": {
            "صغير": "Small",
            "صغيرة": "Small",
            "وسط": "Medium",
            "متوسط": "Medium",
            "متوسطة": "Medium",
            "كبير": "Large",
            "كبيرة": "Large",
            "ضخم": "Extra large",
            "فاخر": "Premium",
            "فاخرة": "Premium",
            "مميز": "Special",
            "مميّز": "Special",
            "عادي": "Standard",
            "عادية": "Standard",
            "خاص": "Special",
            "خاصة": "Special",
            "خاصّة": "Special",
            "مفرد": "Single",
            "مفردة": "Single",
            "مزدوج": "Double",
            "طويل": "Tall",
            "قصير": "Short",
            "جديد": "New",
            "جديدة": "New",
            "وطني": "National",
            "متنوعة": "Assorted",
            "مشكّل": "Assorted",
            "مشكل": "Assorted",
            "أحمر": "Red",
            "حمراء": "Red",
            "أبيض": "White",
            "بيضاء": "White",
            "أصفر": "Yellow",
            "صفراء": "Yellow",
            "وردي": "Pink",
            "ورديّة": "Pink",
            "أزرق": "Blue",
            "زرقاء": "Blue",
            "أسود": "Black",
            "سوداء": "Black",
            "أخضر": "Green",
            "خضراء": "Green",
            "بنفسجي": "Purple",
            "ذهبي": "Gold",
            "ذهبية": "Gold",
            "فضي": "Silver",
            "فضية": "Silver",
            "برتقالي": "Orange",
            "ملون": "Multicoloured",
            "ملوّن": "Multicoloured",
            "ملونة": "Multicoloured",
            "مشكّلة": "Assorted",
            "مشكلة": "Assorted",
            "متنوّع": "Assorted",
            "متنوع": "Assorted",
            "فخم": "Luxury",
            "فخمة": "Luxury",
            "طبيعي": "Natural",
            "طبيعية": "Natural",
            "صناعي": "Artificial",
            "صناعية": "Artificial",
            "يدوي": "Handmade",
            "يدوية": "Handmade",
            "زراعية": "Potting",
            "زراعي": "Potting",
            "زينة": "Ornamental",
            "معطّرة": "Scented",
            "معطرة": "Scented",
            "معطّر": "Scented",
            "معطر": "Scented",
            "ملكي": "Royal",
            "ملكية": "Royal"
        },
        "JOINERS": {
            "و": "and",
            "مع": "with",
            "أو": "or"
        },
        "DROPPED": [
            "من",
            "في",
            "ال"
        ]
    }
} as const
