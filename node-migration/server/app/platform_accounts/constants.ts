// مولَّد من Laravel: php c12/gen-constants.php — لا يُحرَّر بيدٍ (c12/run.sh يفشل إن خالف Laravel)
/* eslint-disable */
export const K: any = {
    "Billing": {
        "UNPAID": "غير مدفوعة",
        "PAID": "مدفوعة",
        "SUB_ACTIVE": "نشط",
        "SUB_EXPIRED": "منتهي",
        "SUB_PENDING": "بانتظار السداد",
        "SUB_CANCELLED": "ملغى",
        "CANCELLED": "ملغاة",
        "KIND_SUBSCRIPTION": "اشتراك",
        "KIND_MESSAGES": "رسائل",
        "KIND_ADDON": "إضافة",
        "CYCLES": [
            "monthly",
            "semiannual",
            "yearly"
        ]
    },
    "PlatformBilling": {
        "LOGO": "billing_logo",
        "RULES": {
            "platform_vat_rate": [
                "nullable",
                "numeric",
                "min:0",
                "max:100"
            ],
            "billing_vat_number": [
                "nullable",
                "string",
                "max:40"
            ],
            "invoice_payment_methods": [
                "nullable",
                "string",
                "max:1000"
            ],
            "billing_bank_name": [
                "nullable",
                "string",
                "max:120"
            ],
            "billing_bank_account_name": [
                "nullable",
                "string",
                "max:150"
            ],
            "billing_bank_account_number": [
                "nullable",
                "string",
                "max:40"
            ],
            "billing_bank_iban": [
                "nullable",
                "string",
                "max:40"
            ],
            "signup_quote_valid_days": [
                "nullable",
                "integer",
                "min:1",
                "max:90"
            ],
            "signup_quote_language": [
                "nullable",
                "in:ar,en"
            ],
            "signup_quote_footer": [
                "nullable",
                "string",
                "max:500"
            ],
            "signup_agreement_required": [
                "nullable",
                "in:0,1"
            ]
        },
        "INLINE_MAX": 1048576
    },
    "WhatsAppPacks": {
        "REQUESTED": "مطلوبة",
        "INVOICED": "مصدَّرة",
        "PAID": "مدفوعة",
        "CANCELLED": "ملغاة",
        "OPEN": [
            "مطلوبة",
            "مصدَّرة"
        ],
        "SIZE_KEY": "whatsapp_pack_size",
        "PRICE_KEY": "whatsapp_pack_price",
        "FALLBACK_SIZE": 500,
        "FALLBACK_PRICE": 7.5
    },
    "InvoiceCorrectionsSwitch": {
        "KEY": "customer_invoice_corrections",
        "TURNED_ON": "شغّل تعديل فواتير العملاء وتصحيحها",
        "TURNED_OFF": "أوقف تعديل فواتير العملاء وتصحيحها"
    },
    "TillCatalogSwitch": {
        "KEY": "pos_catalog_on_device",
        "TURNED_ON": "شغّل كتالوج الصندوق على الجهاز",
        "TURNED_OFF": "أطفأ كتالوج الصندوق على الجهاز"
    },
    "PayrollExpenseSwitch": {
        "KEY": "payroll_expense_mirror",
        "TURNED_ON": "شغّل الرواتب في المصاريف الشهرية",
        "TURNED_OFF": "أوقف الرواتب في المصاريف الشهرية"
    },
    "Catalog": {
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
    "PricingPolicy": {
        "LEGACY": "legacy",
        "ADDONS": "addons_v1",
        "POLICIES": [
            "legacy",
            "addons_v1"
        ],
        "SWITCH": "new_merchant_addon_pricing_enabled"
    },
    "AdminGrants": {
        "CAPS": [
            "max_branches",
            "max_employees",
            "max_products"
        ]
    },
    "AddonOrders": {
        "REQUESTED": "requested",
        "INVOICED": "invoiced",
        "PAID": "paid",
        "CANCELLED": "cancelled",
        "OPEN": [
            "requested",
            "invoiced"
        ],
        "KIND_NEW": "new",
        "KIND_RENEWAL": "renewal"
    },
    "IntegrationApps": {
        "GATEWAYS": "payment_gateways",
        "SHIPPING": "shipping_companies",
        "AVAILABLE": "available",
        "PAUSED": "paused",
        "COMING_SOON": "coming_soon",
        "STATUSES": [
            "available",
            "paused",
            "coming_soon"
        ],
        "LIVE": "live",
        "OPEN": "open",
        "SERVICE": "service",
        "PLANNED": "planned"
    },
    "Agreement": {
        "LIMIT_KEYS": [
            "branches",
            "employees",
            "products"
        ],
        "PLAN": "plan",
        "CUSTOM": "custom",
        "UNLIMITED": "unlimited"
    },
    "UnifiedAgreement": {
        "CONSENT_VERSION": "v1",
        "SETTING": "signup_agreement_required",
        "GENERAL": "general",
        "SPECIAL_TERMS": [
            "pos",
            "website",
            "whatsapp_business_app",
            "whatsapp_api",
            "instagram",
            "gift_orders",
            "api_integrations"
        ]
    },
    "AgreementEditor": {
        "LIMIT_LABELS": {
            "branches": "الفروع",
            "employees": "المستخدمون",
            "products": "المنتجات"
        }
    },
    "NewCompanyAgreement": {
        "SELF_SIGNUP": "self_signup",
        "PLATFORM_FORM": "platform_form"
    },
    "PlatformPaper": {
        "VERSION": 2,
        "PURPOSES": [
            "renewal",
            "upgrade",
            "addon",
            "addon_renewal",
            "messages"
        ],
        "LINK_DAYS_SETTING": "platform_invoice_link_days",
        "LINK_DAYS_DEFAULT": 30,
        "LINK_DAYS_MAX": 365
    },
    "PlatformInvoiceDesign": {
        "PREFIX": "platform_invoice_",
        "FIELDS": [
            "display_name",
            "language",
            "primary",
            "accent",
            "header",
            "footer",
            "font_scale",
            "show_logo",
            "show_vat_no",
            "show_cr",
            "show_notes",
            "show_bank",
            "payment_instructions"
        ],
        "BOOLS": [
            "show_logo",
            "show_vat_no",
            "show_cr",
            "show_notes",
            "show_bank"
        ]
    },
    "SubscriptionFile": {
        "FINAL_INVOICE": "final_invoice",
        "FULL": "subscription_file"
    },
    "InvoiceSends": {
        "INVOICE": "invoice",
        "CONTRACT": "contract",
        "FILE": "file",
        "LINK": "link",
        "KINDS": [
            "invoice",
            "contract",
            "file",
            "link"
        ],
        "DEDUPE_SECONDS": 120,
        "IN_FLIGHT": [
            "queued",
            "sent",
            "delivered",
            "read"
        ],
        "CAPTIONS": {
            "invoice": {
                "ar": "فاتورتكم رقم {{1}} من أبعاد.",
                "en": "Your Abaad invoice {{1}}."
            },
            "contract": {
                "ar": "نسخة اتفاقيتكم الموقّعة مع أبعاد ({{1}}).",
                "en": "Your signed agreement with Abaad ({{1}})."
            },
            "file": {
                "ar": "ملفّ اشتراككم الكامل مع أبعاد — الفاتورة {{1}} والاتفاقية.",
                "en": "Your full Abaad subscription file — invoice {{1}} and the agreement."
            },
            "link": {
                "ar": "فاتورتكم رقم {{1}} من أبعاد: {{2}}",
                "en": "Your Abaad invoice {{1}}: {{2}}"
            }
        }
    },
    "PlatformDocuments": {
        "FIELDS": [
            {
                "k": "name",
                "ar": "اسم العميل",
                "en": "Full name",
                "req": true
            },
            {
                "k": "biz",
                "ar": "اسم النشاط",
                "en": "Business name",
                "req": true
            },
            {
                "k": "cr",
                "ar": "السجل التجاري",
                "en": "CR number",
                "req": true,
                "dir": "ltr"
            },
            {
                "k": "civil",
                "ar": "الرقم المدني",
                "en": "Civil ID",
                "req": true,
                "dir": "ltr"
            },
            {
                "k": "phone",
                "ar": "الهاتف",
                "en": "Phone",
                "req": true,
                "dir": "ltr",
                "type": "tel"
            },
            {
                "k": "email",
                "ar": "البريد الإلكتروني",
                "en": "Email",
                "req": false,
                "dir": "ltr",
                "type": "email"
            },
            {
                "k": "addr",
                "ar": "العنوان",
                "en": "Address",
                "req": false
            },
            {
                "k": "branches",
                "ar": "عدد الفروع",
                "en": "Branches",
                "req": false,
                "dir": "ltr",
                "type": "number"
            }
        ],
        "CYCLES": {
            "monthly": {
                "label": "شهري",
                "en": "Monthly",
                "unit": "شهريًا",
                "months": 1,
                "duration": "شهر واحد"
            },
            "semiannual": {
                "label": "نصف سنوي",
                "en": "Semi-annual",
                "unit": "كل ستة أشهر",
                "months": 6,
                "duration": "6 أشهر"
            },
            "yearly": {
                "label": "سنوي",
                "en": "Yearly",
                "unit": "سنويًا",
                "months": 12,
                "duration": "12 شهرًا"
            }
        },
        "CONSENT": "أقر بأن البيانات أعلاه صحيحة، وأوافق على الشروط والأحكام الواردة في هذا المستند، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيع مني على هذا المستند.",
        "DEFAULT_DAYS": 14,
        "MAX_SIGNATURE_BYTES": 400000,
        "TIMEZONE": "Asia/Muscat",
        "PROVIDER_REQUIRED": {
            "legal_name": "الاسم القانوني",
            "cr": "رقم السجل التجاري",
            "address": "العنوان القانوني"
        }
    },
    "DocumentForms": {
        "SEEDED": [
            "subscription-agreement",
            "store-setup",
            "website-customization",
            "payment-integration",
            "whatsapp-integration"
        ],
        "INPUTS": [
            "field",
            "checks",
            "table",
            "yesno"
        ],
        "PARTS": [
            "p",
            "list",
            "note",
            "cols",
            "amount",
            "field",
            "checks",
            "table",
            "yesno"
        ],
        "FIELD_TYPES": [
            "text",
            "textarea",
            "number",
            "date",
            "time",
            "tel",
            "email"
        ],
        "CELL_TYPES": [
            "text",
            "check",
            "pick"
        ],
        "KEY": "/^[A-Za-z][A-Za-z0-9_]{0,39}$/",
        "PREFILL": {
            "org": "biz",
            "person": "name",
            "store": "biz",
            "biz": "biz",
            "phone": "phone",
            "email": "email",
            "cr": "cr"
        },
        "LABELS": {
            "p": "فقرة",
            "list": "قائمة",
            "note": "ملاحظة",
            "cols": "أعمدة",
            "amount": "مبلغ المستند",
            "field": "حقل",
            "checks": "خيارات للتأشير",
            "table": "جدول",
            "yesno": "سؤال نعم/لا"
        }
    },
    "Theme": {
        "MIN_CONTRAST": 4.5,
        "PRINT_CONTRAST": 6,
        "DEFAULTS": {
            "primary": "#111827",
            "accent": ""
        },
        "HAIRLINE": 0.74,
        "GEOMETRY": {
            "spacing": 6,
            "field_line": 14.6,
            "field_gap": 21.6,
            "section_gap": 15,
            "radius": 3,
            "radius_lg": 6,
            "cover_height": 108,
            "logo_height": 40,
            "text_xs": 10,
            "text_sm": 11,
            "text_base": 12,
            "text_md": 13,
            "text_lg": 18,
            "text_xl": 24,
            "text_currency": 14,
            "text_display": 28.8
        }
    },
    "PlanFeatures": {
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
    "PlanLimits": {
        "LIMITS": {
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
        }
    },
    "SignupRequests": {
        "DRAFT": "draft",
        "AWAITING_APPROVAL": "awaiting_approval",
        "AWAITING_PAYMENT": "awaiting_payment",
        "READY": "ready",
        "COMPLETED": "completed",
        "CANCELLED": "cancelled",
        "STATUSES": [
            "draft",
            "awaiting_approval",
            "awaiting_payment",
            "ready",
            "completed",
            "cancelled"
        ],
        "LOGO": "signup_logo",
        "SOURCE_PLATFORM": "platform",
        "SOURCE_CRM": "crm",
        "SOURCE_CONVERSION": "conversion",
        "EDITABLE": [
            "draft",
            "awaiting_approval",
            "awaiting_payment"
        ]
    },
    "SignupQuote": {
        "FIXED": "fixed",
        "PERCENT": "percent",
        "MAX_CUSTOM_LINES": 10
    },
    "SignupDocuments": {
        "LINK_DAYS": 30,
        "PDF_PENDING": "pending",
        "PDF_ARCHIVED": "archived",
        "PDF_FAILED": "failed"
    },
    "SignupQuoteWhatsApp": {
        "TEMPLATE": "abaad_signup_quote",
        "TEMPLATE_PDF": "abaad_signup_quote_pdf",
        "LINK": "link",
        "PDF": "pdf",
        "INVOICE": "invoice",
        "CONTRACT": "contract",
        "FILE": "file",
        "AFTER_PAYMENT": [
            "invoice",
            "contract",
            "file"
        ],
        "KINDS": [
            "link",
            "pdf",
            "invoice",
            "contract",
            "file"
        ],
        "AFTER_BODIES": {
            "invoice": {
                "ar": "فاتورتكم النهائيّة من أبعاد رقم {{1}}.",
                "en": "Your final invoice from Abaad, no. {{1}}."
            },
            "contract": {
                "ar": "نسختكم من اتفاقية الاشتراك الموقّعة رقم {{1}}.",
                "en": "Your copy of the signed subscription agreement, no. {{1}}."
            },
            "file": {
                "ar": "ملفّ اشتراككم الكامل في أبعاد: الفاتورة النهائيّة {{1}} والاتفاقية الموقّعة.",
                "en": "Your full Abaad subscription file: final invoice {{1}} and the signed agreement."
            }
        },
        "BODIES": {
            "ar": "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك التي تتضمن الباقة والمزايا والخدمات المتفق عليها: {{1}}\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد.",
            "en": "Welcome to Abaad.\n\nAs requested, here is your subscription invoice with the agreed plan, features and services: {{1}}\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad."
        },
        "PDF_BODIES": {
            "ar": "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك رقم {{1}} التي تتضمن الباقة والمزايا والخدمات المتفق عليها.\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد.",
            "en": "Welcome to Abaad.\n\nAs requested, attached is your subscription invoice {{1}} with the agreed plan, features and services.\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad."
        },
        "DEDUPE_SECONDS": 120,
        "IN_FLIGHT": [
            "queued",
            "sent",
            "delivered",
            "read"
        ]
    },
    "Crm": {
        "NEW": "new",
        "CONTACTED": "contacted",
        "INTERESTED": "interested",
        "QUALIFIED": "qualified",
        "TRIAL": "trial",
        "QUOTATION": "quotation",
        "DECISION": "decision",
        "WON": "won",
        "LOST": "lost",
        "STAGES": [
            "new",
            "contacted",
            "interested",
            "qualified",
            "trial",
            "quotation",
            "decision",
            "won",
            "lost"
        ],
        "ACTIVE": "active",
        "CONVERTED": "converted",
        "LOST_STATUS": "lost",
        "STATUSES": [
            "active",
            "converted",
            "lost"
        ],
        "SOURCE_WHATSAPP": "whatsapp",
        "SOURCE_MANUAL": "manual",
        "SOURCE_WEBSITE": "website",
        "SOURCES": [
            "whatsapp",
            "phone",
            "manual",
            "website",
            "referral",
            "instagram"
        ],
        "LOST_REASONS": [
            "price",
            "competitor",
            "missing_feature",
            "not_ready",
            "no_response",
            "other"
        ],
        "TASK_STATUSES": [
            "open",
            "done",
            "cancelled"
        ],
        "TASK_PRIORITIES": [
            "low",
            "normal",
            "high"
        ]
    },
    "MerchantAccount": {
        "DOMAIN": "@abaadapp.om"
    },
    "NewMerchantSubscription": {
        "TRIAL": "trial",
        "PAID": "paid",
        "GRANT": "grant",
        "MODES": [
            "trial",
            "paid",
            "grant"
        ]
    },
    "BusinessTypes": {
        "TYPES": [
            "محل ورود",
            "مطعم",
            "كافيه",
            "بقالة",
            "صيدلية",
            "متجر ملابس",
            "مواد كيميائية"
        ],
        "CHEMICALS": "مواد كيميائية",
        "B2B": [
            "مواد كيميائية"
        ],
        "STARTER": {
            "محل ورود": [
                [
                    "باقات ورد",
                    "🌹",
                    "#db2777"
                ],
                [
                    "مناسبات",
                    "🎉",
                    "#7c3aed"
                ],
                [
                    "هدايا",
                    "🎁",
                    "#2563eb"
                ],
                [
                    "نباتات",
                    "🌱",
                    "#059669"
                ],
                [
                    "إضافات",
                    "➕",
                    "#7c3aed"
                ]
            ],
            "مطعم": [
                [
                    "المقبلات",
                    "🥗",
                    "#059669"
                ],
                [
                    "الأطباق الرئيسية",
                    "🍽️",
                    "#7c3aed"
                ],
                [
                    "المشاوي",
                    "🍖",
                    "#dc2626"
                ],
                [
                    "الحلويات",
                    "🍰",
                    "#db2777"
                ],
                [
                    "المشروبات",
                    "🥤",
                    "#2563eb"
                ]
            ],
            "كافيه": [
                [
                    "قهوة ساخنة",
                    "☕",
                    "#d97706"
                ],
                [
                    "قهوة باردة",
                    "🧊",
                    "#2563eb"
                ],
                [
                    "عصائر",
                    "🍹",
                    "#059669"
                ],
                [
                    "حلويات",
                    "🍰",
                    "#db2777"
                ],
                [
                    "سندويتشات",
                    "🥪",
                    "#7c3aed"
                ]
            ],
            "بقالة": [
                [
                    "مواد غذائية",
                    "🥫",
                    "#7c3aed"
                ],
                [
                    "خضار وفواكه",
                    "🥬",
                    "#059669"
                ],
                [
                    "ألبان وأجبان",
                    "🥛",
                    "#2563eb"
                ],
                [
                    "مشروبات",
                    "🧃",
                    "#db2777"
                ],
                [
                    "منظفات",
                    "🧼",
                    "#d97706"
                ]
            ],
            "صيدلية": [
                [
                    "أدوية",
                    "💊",
                    "#7c3aed"
                ],
                [
                    "مستلزمات طبية",
                    "🩺",
                    "#2563eb"
                ],
                [
                    "عناية بالبشرة",
                    "🧴",
                    "#db2777"
                ],
                [
                    "أم وطفل",
                    "🍼",
                    "#059669"
                ],
                [
                    "فيتامينات",
                    "💚",
                    "#d97706"
                ]
            ],
            "مواد كيميائية": [
                [
                    "معالجة المياه",
                    "💧",
                    "#2563eb"
                ],
                [
                    "أحماض",
                    "⚗️",
                    "#dc2626"
                ],
                [
                    "قلويات",
                    "🧪",
                    "#7c3aed"
                ],
                [
                    "مذيبات",
                    "🛢️",
                    "#d97706"
                ],
                [
                    "منظفات صناعية",
                    "🧴",
                    "#059669"
                ],
                [
                    "معدات السلامة",
                    "🦺",
                    "#db2777"
                ]
            ],
            "متجر ملابس": [
                [
                    "رجالي",
                    "👔",
                    "#7c3aed"
                ],
                [
                    "نسائي",
                    "👗",
                    "#db2777"
                ],
                [
                    "أطفال",
                    "🧸",
                    "#059669"
                ],
                [
                    "أحذية",
                    "👟",
                    "#2563eb"
                ],
                [
                    "إكسسوارات",
                    "👜",
                    "#d97706"
                ]
            ]
        },
        "GENERIC": [
            [
                "منتجات",
                "📦",
                "#7c3aed"
            ],
            [
                "عروض",
                "🏷️",
                "#d97706"
            ],
            [
                "خدمات",
                "🛠️",
                "#2563eb"
            ]
        ],
        "FACES": {
            "محل ورود": [
                "🌷",
                "باقات ومناسبات وهدايا — بالطلبات والمخزون والعملاء"
            ],
            "مطعم": [
                "🍽️",
                "أطباق وأقسام — بالطلبات ونقطة البيع والمخزون"
            ],
            "كافيه": [
                "☕",
                "مشروبات وحلويات — ببيعٍ سريع وإيصالٍ يُطبع"
            ],
            "بقالة": [
                "🛒",
                "أصناف وكميّات — بالباركود والجرد والمشتريات"
            ],
            "صيدلية": [
                "💊",
                "أدوية ومستلزمات — بالمخزون والصلاحيات والتقارير"
            ],
            "متجر ملابس": [
                "👗",
                "مقاسات وأقسام — بالمخزون والمبيعات والمتجر الإلكتروني"
            ]
        }
    },
    "WhatsAppQuota": {
        "DEFAULT_KEY": "whatsapp_shared_default_monthly_limit",
        "UNLIMITED": -1,
        "FALLBACK_DEFAULT": 100,
        "SOURCE_MONTHLY": "monthly",
        "SOURCE_CREDIT": "credit"
    },
    "SelfSignupsList": {
        "TRIALING": "trialing",
        "EXPIRED": "expired",
        "SUBSCRIBED": "subscribed",
        "STATES": [
            "trialing",
            "expired",
            "subscribed"
        ],
        "RECENT": 5,
        "PER_PAGE": 20,
        "BELL_DAYS": 7
    },
    "PlatformInvoicesList": {
        "STATUSES": [
            "مدفوعة",
            "غير مدفوعة",
            "ملغاة"
        ],
        "SORTS": [
            "number",
            "business",
            "amount",
            "date"
        ]
    },
    "BusinessesList": {
        "SORTS": {
            "name": "name",
            "type": "type",
            "owner": "owner_name",
            "status": "status",
            "registered": "starts_at",
            "expires": "ends_at",
            "branches": "branches_count"
        }
    },
    "BusinessPurge": {
        "DISK": "local",
        "DIR": "business-purges",
        "BOOKS": [
            "businesses",
            "branches",
            "currencies",
            "customers",
            "suppliers",
            "products",
            "product_variants",
            "orders",
            "order_items",
            "customer_invoices",
            "customer_invoice_items",
            "customer_invoice_orders",
            "customer_invoice_attachments",
            "customer_payments",
            "customer_payment_allocations",
            "customer_credit_notes",
            "customer_credit_note_orders",
            "boutique_return_nettings",
            "customer_invoice_revisions",
            "customer_debit_notes",
            "financial_corrections",
            "customer_payment_links",
            "paymob_settlements",
            "paymob_settlement_items",
            "purchase_orders",
            "purchase_order_items",
            "supplier_invoices",
            "goods_receipt_notes",
            "goods_receipt_note_items",
            "delivery_notes",
            "delivery_note_items",
            "projects",
            "quotations",
            "quotation_items",
            "accounts",
            "journal_entries",
            "journal_lines",
            "expenses",
            "expense_types",
            "payroll_runs",
            "payroll_lines",
            "bank_accounts",
            "bank_statement_lines",
            "inventory_movements",
            "stock_adjustments",
            "invoices",
            "subscriptions",
            "transactions"
        ],
        "KEPT_DIRS": [
            "customer-invoices",
            "expenses",
            "supplier-invoices",
            "receipts"
        ],
        "DROP_DIRS": [
            "gift-cards/kept",
            "image-fingerprints",
            "channel-automations"
        ],
        "PUBLIC_FILES": [
            [
                "businesses",
                "logo"
            ],
            [
                "products",
                "image"
            ],
            [
                "product_images",
                "path"
            ],
            [
                "users",
                "avatar"
            ]
        ]
    },
    "GoogleBusiness": {
        "SCOPE": "https://www.googleapis.com/auth/business.manage",
        "AUTH_URL": "https://accounts.google.com/o/oauth2/v2/auth",
        "TOKEN_URL": "https://oauth2.googleapis.com/token",
        "REVOKE_URL": "https://oauth2.googleapis.com/revoke",
        "ACCOUNTS_URL": "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
        "INFO_URL": "https://mybusinessbusinessinformation.googleapis.com/v1/",
        "REVIEWS_URL": "https://mybusiness.googleapis.com/v4/",
        "REVIEWS_PAGE": 50,
        "ACCOUNTS_PAGE": 20,
        "LOCATIONS_PAGE": 100,
        "MAX_REVIEW_PAGES": 400,
        "MAX_LIST_PAGES": 50,
        "UNAVAILABLE": "unavailable",
        "OFF": "off",
        "RECONNECT": "reconnect",
        "API_BLOCKED": "api_blocked",
        "LINK_BRANCHES": "link_branches",
        "READY": "ready"
    },
    "WhatsAppClientLinks": {
        "HOURS": 72,
        "TOKEN_LENGTH": 40,
        "MAX_ATTEMPTS": 10,
        "PIN_HOURS": 24,
        "BELL_DAYS": 7,
        "OPEN": "open",
        "USED": "used",
        "EXPIRED": "expired",
        "REVOKED": "revoked",
        "EXHAUSTED": "exhausted",
        "CLOSED": "closed",
        "MISSING": "missing",
        "LABELS": {
            "open": "ينتظر العميل",
            "used": "رُبط الرقم",
            "expired": "انتهت مدّته",
            "revoked": "أُلغي",
            "exhausted": "استُنفدت محاولاته"
        },
        "PREVIEW_AGENTS": "/whatsapp|facebookexternalhit|facebot|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|skypeuripreview/i"
    },
    "WhatsAppMode": {
        "ABAAD_SHARED": "abaad_shared",
        "BUSINESS_OWN": "business_own",
        "ALL": [
            "abaad_shared",
            "business_own"
        ],
        "OWNER_PLATFORM": "platform",
        "OWNER_BUSINESS": "business",
        "OWNERS": [
            "platform",
            "business"
        ],
        "PURPOSE_NOTIFICATIONS": "notifications",
        "PURPOSE_CRM_SALES": "crm_sales",
        "PURPOSES": [
            "notifications",
            "crm_sales"
        ],
        "DEFAULT": "business_own"
    },
    "Business": {
        "BACKUP_FIELDS": [
            "name",
            "name_en",
            "type",
            "owner_name",
            "phone",
            "email",
            "country",
            "city",
            "address",
            "logo",
            "identity_confirmed_at"
        ],
        "AWAITING_PAYMENT": "بانتظار السداد",
        "SOURCE_SELF_SIGNUP": "self_signup",
        "SOURCE_PLATFORM_MANUAL": "platform_manual",
        "SOURCES": [
            "self_signup",
            "platform_manual"
        ],
        "TIER_GOLD": "gold",
        "TIERS": [
            "gold"
        ],
        "THEME_RIBBON": "ribbon",
        "THEMES": [
            "ribbon"
        ]
    },
    "Plan": {
        "CODE_BASIC": "basic",
        "CODE_ENTERPRISE": "enterprise",
        "CODE_ECOMMERCE": "ecommerce_basic",
        "BASIC_CODES": [
            "basic",
            "ecommerce_basic"
        ]
    },
    "Sector": {
        "CODE_RETAIL": "retail",
        "ICONS": [
            "store",
            "shopping-bag",
            "shopping-cart",
            "package",
            "flower",
            "gift",
            "utensils",
            "coffee",
            "scissors",
            "sparkles",
            "stethoscope",
            "briefcase",
            "building",
            "graduation-cap",
            "car",
            "wrench",
            "truck",
            "heart"
        ],
        "SYSTEMS": {
            "abaad": {
                "name": "نظام أبعاد",
                "name_en": "Abaad"
            }
        }
    },
    "BusinessAddon": {
        "PURCHASE": "purchase",
        "GRANT": "grant"
    },
    "PlatformDocument": {
        "COPY_DAYS": 30,
        "COPY_COOKIE": "abaad_signed_copy",
        "SENT": "sent",
        "SIGNED": "signed",
        "CANCELLED": "cancelled",
        "LABELS": {
            "sent": "بانتظار التوقيع",
            "signed": "موقّع",
            "cancelled": "ملغى",
            "expired": "انتهت صلاحية الرابط"
        },
        "SHARED": {
            "copy": "نُسخ الرابط",
            "whatsapp": "فُتح واتساب"
        },
        "KIND_AGREEMENT": "agreement",
        "KIND_ADDENDUM": "addendum",
        "SIGNED_KIND_MAY_CHANGE": [
            "client_business_id",
            "invoice_id",
            "viewed_at",
            "shared_via",
            "shared_at",
            "pdf_path",
            "pdf_hash",
            "updated_at"
        ]
    },
    "PlatformDocumentTemplate": {
        "LEGACY": "legacy",
        "AMOUNT_FIXED": "fixed",
        "AMOUNT_MIN": "min",
        "LEGAL_DRAFT": "draft",
        "LEGAL_APPROVED": "approved",
        "GENERAL": "general",
        "DRAFT_MARKERS": [
            "[مسوّدة",
            "[DRAFT"
        ]
    },
    "BusinessController": {
        "SORTS": {
            "name": "name",
            "type": "type",
            "owner": "owner_name",
            "status": "status",
            "registered": "starts_at",
            "expires": "ends_at",
            "branches": "branches_count"
        }
    },
    "PageController": {
        "CITIES": [
            "مسقط",
            "صلالة",
            "صحار",
            "نزوى",
            "صور"
        ],
        "STATUSES": [
            "نشط",
            "منتهي",
            "معطل",
            "بانتظار السداد"
        ],
        "SETTING_DEFAULTS": {
            "app_name": "Abad POS",
            "locale": "ar",
            "maintenance_mode": "0",
            "company": "شركة أبعاد للتقنية",
            "official_email": "info@abad.om",
            "phone": "+968 24000000",
            "website": "https://abad.om",
            "legal_name": "",
            "legal_trade_name": "",
            "legal_cr": "",
            "legal_address": "",
            "platform_vat_rate": "",
            "billing_vat_number": "",
            "invoice_payment_methods": "",
            "billing_bank_name": "",
            "billing_bank_account_name": "",
            "billing_bank_account_number": "",
            "billing_bank_iban": "",
            "signup_quote_valid_days": "",
            "signup_quote_language": "ar",
            "signup_quote_footer": "",
            "trial_days": "14",
            "grace_days": "7",
            "default_plan": "",
            "auto_suspend": "1",
            "vat_rate": "5",
            "tax_mode": "exclusive",
            "from_address": "no-reply@abad.om",
            "from_name": "Abad POS",
            "whatsapp_enabled": "0",
            "whatsapp_shared_enabled": "1",
            "whatsapp_shared_default_monthly_limit": "100",
            "whatsapp_pack_size": "500",
            "whatsapp_pack_price": "7.500",
            "crm_ai_mode": "suggestions_only",
            "crm_whatsapp_shared": "0",
            "archive_enabled": "1",
            "archive_manual_enabled": "1",
            "archive_retention_months": "12",
            "archive_weekly_enabled": "1",
            "archive_weekly_retention_weeks": "12",
            "archive_max_mb": "500",
            "archive_remote_disk": "",
            "backup_remote_enabled": "0"
        }
    },
    "PlatformAttachmentController": {
        "MIMES": "pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx",
        "MAX_KB": 10240
    },
    "FONTS": [
        "صغير",
        "عادي",
        "كبير"
    ],
    "FONT_SCALE": {
        "صغير": 0.9,
        "عادي": 1,
        "كبير": 1.14
    },
    "WA_COUNTRY": "968",
    "TRIAL_DAYS": 14,
    "VAT_DEFAULT_OFF_FROM": "2026-10-25 00:00:00",
    "WHATSAPP_MODE_DEFAULT": "business_own",
    "APP_TZ": "Asia/Muscat"
}
