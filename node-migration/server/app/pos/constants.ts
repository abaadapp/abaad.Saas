/* مولَّد من c5/gen-constants.php — لا يُحرَّر باليد */
export const C = {
    "DEVICE_COOKIE": "pos_device",
    "DEVICE_DAYS": 730,
    "DEVICE_ACTIVE": "نشط",
    "DEVICE_REVOKED": "ملغى",
    "PRINTER": "طابعة",
    "CASHIER_KEY": "pos_cashier_id",
    "CHANNEL_POS": "pos",
    "CHANNEL_WEBSITE": "website",
    "TICKET": {
        "LIFETIME_HOURS": 24,
        "REUSE_HOURS": 12,
        "SKEW_SECONDS": 120,
        "RAW_SKEW_SECONDS": 300,
        "VERIFIED": "verified",
        "UNVERIFIED": "unverified",
        "LIVE": "live",
        "REFUSED": "refused",
        "FORGED": [
            "bad_signature",
            "unknown_ticket",
            "other_shop",
            "other_device",
            "other_branch",
            "no_time",
            "before_ticket",
            "clock_outside_ticket",
            "no_ticket",
            "sender_not_allowed"
        ],
        "AWAITING_OWNER": [
            "after_revoked",
            "expired",
            "cashier_disabled",
            "cashier_gone",
            "legacy_no_ticket"
        ],
        "REVIEW_SUBJECT": "till_review"
    },
    "REVIEW_SUBJECT": "till_review",
    "PLAN_ROUTES": {
        "pos.index": "pos",
        "pos.setup": "pos",
        "pos.setup.activate": "pos",
        "pos.checkout": "pos",
        "pos.hold": "pos",
        "pos.movements.store": "pos",
        "pos.coupon.apply": "pos",
        "pos.orders.items.store": "pos",
        "pos.orders.items.replace": "pos"
    },
    "FLAGS": {
        "ALERTS": "customer_alerts_enabled",
        "NOTES_IN_POS": "show_customer_notes_in_pos",
        "BLOCKING": "customer_sale_blocking_enabled",
        "MANAGER_OVERRIDE": "customer_block_manager_override",
        "BIRTHDAYS": "customer_birthdays_enabled",
        "BIRTHDAY_POS": "customer_birthday_pos_reminder",
        "BIRTHDAY_DAYS": "customer_birthday_reminder_days",
        "TOGGLES": [
            "customer_alerts_enabled",
            "show_customer_notes_in_pos",
            "customer_sale_blocking_enabled",
            "customer_block_manager_override",
            "customer_birthdays_enabled",
            "customer_birthday_pos_reminder"
        ],
        "DEFAULT_REMINDER_DAYS": 7,
        "MAX_REMINDER_DAYS": 30,
        "WARNING": "warning",
        "BLOCK": "block",
        "ALERT_TYPES": [
            "warning",
            "block"
        ],
        "OVERRIDE": "customer.block_override"
    },
    "PAY": {
        "CASH": "نقدي",
        "CARD": "بطاقة",
        "TRANSFER": "تحويل بنكي",
        "KEYS": {
            "نقدي": "pay_cash",
            "بطاقة": "pay_card",
            "تحويل بنكي": "pay_transfer"
        },
        "ALL": [
            "نقدي",
            "بطاقة",
            "تحويل بنكي"
        ],
        "BANK_METHODS": [
            "بطاقة",
            "تحويل بنكي",
            "تحويل",
            "شيك",
            "بنك"
        ],
        "CREDIT_KEY": "pay_credit"
    },
    "STATUS": {
        "PENDING": "جديد",
        "CONFIRMED": "مؤكّد",
        "PREPARING": "قيد التجهيز",
        "READY": "جاهز",
        "OUT_FOR_DELIVERY": "خرج للتوصيل",
        "DELIVERED": "تم التسليم",
        "PICKED_UP": "تم الاستلام",
        "DELIVERY_FAILED": "تعذّر التوصيل",
        "COMPLETED": "مكتمل",
        "CANCELLED": "ملغي",
        "ALL": [
            "جديد",
            "مؤكّد",
            "قيد التجهيز",
            "جاهز",
            "خرج للتوصيل",
            "تم التسليم",
            "تم الاستلام",
            "تعذّر التوصيل",
            "مكتمل",
            "ملغي"
        ],
        "CLOSED": [
            "تم التسليم",
            "تم الاستلام",
            "مكتمل",
            "ملغي"
        ],
        "FULFILLED": [
            "تم التسليم",
            "تم الاستلام",
            "مكتمل"
        ],
        "LEFT_SHOP": [
            "خرج للتوصيل",
            "تعذّر التوصيل",
            "تم التسليم",
            "تم الاستلام",
            "مكتمل"
        ],
        "NEXT": {
            "جديد": [
                "مؤكّد",
                "قيد التجهيز",
                "ملغي"
            ],
            "مؤكّد": [
                "قيد التجهيز",
                "جاهز",
                "ملغي"
            ],
            "قيد التجهيز": [
                "جاهز",
                "مؤكّد",
                "ملغي"
            ],
            "جاهز": [
                "خرج للتوصيل",
                "تم الاستلام",
                "مكتمل",
                "قيد التجهيز",
                "ملغي"
            ],
            "خرج للتوصيل": [
                "تم التسليم",
                "تعذّر التوصيل",
                "ملغي"
            ],
            "تعذّر التوصيل": [
                "خرج للتوصيل",
                "جاهز",
                "تم الاستلام",
                "ملغي"
            ],
            "تم التسليم": [
                "مكتمل"
            ],
            "تم الاستلام": [
                "مكتمل"
            ],
            "مكتمل": [],
            "ملغي": []
        }
    },
    "CANCELLED": "ملغي",
    "FLOWER": {
        "PICKUP": "pickup",
        "DELIVERY": "delivery",
        "FULFILLMENT": [
            "pickup",
            "delivery"
        ],
        "WALK_IN": "عميل نقدي",
        "OCCASIONS": [
            "birthday",
            "anniversary",
            "graduation",
            "wedding",
            "newborn",
            "congratulations",
            "apology",
            "thank_you",
            "love",
            "other"
        ],
        "OCCASION_LABELS": {
            "birthday": "عيد ميلاد",
            "anniversary": "ذكرى سنوية",
            "graduation": "تخرّج",
            "wedding": "زواج",
            "newborn": "مولود جديد",
            "congratulations": "تهنئة",
            "apology": "اعتذار",
            "thank_you": "شكر",
            "love": "حبّ",
            "other": "أخرى"
        },
        "CUSTOM_KEY": "custom_occasions",
        "CUSTOM_MAX": 20,
        "CUSTOM_LABEL_MAX": 40,
        "FIELDS": [
            "fulfillment_type",
            "recipient_name",
            "recipient_phone",
            "scheduled_for",
            "occasion_type",
            "card_message",
            "sender_name",
            "hide_sender",
            "delivery_address",
            "delivery_notes",
            "internal_notes"
        ],
        "CARD_MAX": 500,
        "PHONE_RULE": [
            "nullable",
            "string",
            "max:32",
            "regex:/^[0-9+()\\-\\s]{8,}$/"
        ]
    },
    "LOYALTY": {
        "loyalty_enabled": "1",
        "loyalty_earn_rate": "5",
        "loyalty_redeem_enabled": "1",
        "loyalty_redeem_min": "100",
        "loyalty_redeem_mode": "fixed",
        "loyalty_redeem_points": "100",
        "loyalty_redeem_value": "1",
        "loyalty_redeem_percent": "10",
        "loyalty_redeem_min_invoice": "0",
        "loyalty_redeem_max_pct": "50",
        "loyalty_redeem_max_amount": ""
    },
    "PRINT": {
        "CLAIM_SECONDS": 180,
        "PENDING_HOURS": 24,
        "MAX_ATTEMPTS": 3,
        "VIAS": [
            "native",
            "system",
            "page",
            "share",
            "browser"
        ],
        "CONFIRMED_VIA": "native",
        "REQUEUEABLE": [
            "failed",
            "requested",
            "cancelled"
        ],
        "CONFIRMABLE": [
            "pending",
            "requested",
            "failed",
            "cancelled"
        ],
        "FOLLOWS": [
            "pending",
            "failed",
            "cancelled"
        ]
    },
    "PRINT_JOB": {
        "PENDING": "pending",
        "CLAIMED": "claimed",
        "PRINTED": "printed",
        "REQUESTED": "requested",
        "FAILED": "failed",
        "CANCELLED": "cancelled",
        "KIND_INVOICE_INTERNAL": "customer_invoice_internal"
    },
    "NOTES": {
        "PRODUCT_NOTE_MAX": 500,
        "ORDER_NOTES_MAX": 1000,
        "NOT_ENGLISH": "/[^\\P{L}A-Za-z]|\\p{Arabic}/u"
    },
    "LANGUAGES": [
        "ar",
        "en"
    ],
    "ADDONS_LAYOUT": {
        "KEY": "pos_addons_layout",
        "BAR": "bar",
        "SECTION": "section",
        "VALUES": [
            "bar",
            "section"
        ]
    },
    "CATALOG": {
        "FORMAT": 1,
        "MAX_BUCKETS": 256,
        "HASH": 16,
        "CHECK_EVERY": 300,
        "SETTLED": 2,
        "PER_BUCKET": 32,
        "ON": true,
        "KEY": "pos_catalog_on_device"
    },
    "STOCK": {
        "MAX_BUCKETS": 256,
        "HASH": 16,
        "PER_BUCKET": 32
    },
    "IMAGE": {
        "THUMB": 640,
        "MID": 1280,
        "SIDES": {
            "products": 1600,
            "website": 2560
        }
    },
    "CUSTOM": {
        "MODE_VALUE": "value",
        "MODE_BUDGET": "budget",
        "MODES": [
            "value",
            "budget"
        ],
        "MAX_COMPONENTS": 60,
        "MAX_QUANTITY": 9999,
        "MAX_FIELDS": 60,
        "ENABLED_KEY": "custom_orders_enabled",
        "SNAPSHOT_VERSION": 2,
        "LEGACY_FIELDS": {
            "colors": [
                "ألوان الورد",
                "Flower Colors",
                false
            ],
            "packaging_label": [
                "لون التغليف",
                "Packaging Color",
                false
            ],
            "florist_notes": [
                "ملاحظات المنسق",
                "Florist Notes",
                true
            ]
        }
    },
    "CUSTOM_LEGACY": {
        "colors": [
            "ألوان الورد",
            "Flower Colors",
            false
        ],
        "packaging_label": [
            "لون التغليف",
            "Packaging Color",
            false
        ],
        "florist_notes": [
            "ملاحظات المنسق",
            "Florist Notes",
            true
        ]
    },
    "FIELD": {
        "SHORT_TEXT": "short_text",
        "LONG_TEXT": "long_text",
        "NUMBER": "number",
        "SELECT": "select",
        "MULTI_SELECT": "multi_select",
        "CHECKBOX": "checkbox",
        "TYPES": [
            "short_text",
            "long_text",
            "number",
            "select",
            "multi_select",
            "checkbox"
        ],
        "OPTION_TYPES": [
            "select",
            "multi_select"
        ],
        "SHORT_MAX": 200,
        "LONG_MAX": 2000
    },
    "KINDS": [
        "flower",
        "packaging"
    ],
    "PACKAGING": "packaging",
    "CREDIT_OVERRIDE": "credit.override",
    "COLLECTION_SOURCE": "تحصيل عميل",
    "STOCK_TYPES": {
        "SALE": "بيع",
        "RECIPE": "استهلاك وصفة",
        "ADDON": "بيع إضافة"
    },
    "SNAPSHOT": {
        "VERSION": 2,
        "TEMPLATE": "abaad-modern-v1"
    },
    "VAT_RULE": "line",
    "WHATSAPP": {
        "RIBBON": [
            5
        ],
        "GLOBAL_KEY": "whatsapp_enabled"
    },
    "PORTAL_URL": "https://ribbon.abaadapp.om/my",
    "PREPARATION_CANCEL": "preparation.cancel",
    "VAT_OFF_FROM": "2026-10-25 00:00:00",
    "CUSTOMER_BUCKETS": 256,
    "ACTIVATION": {
        "NEW": "new",
        "REPLACE": "replace",
        "MODES": [
            "new",
            "replace"
        ]
    },
    "CATEGORY_COLORS": {
        "primary": "#7c3aed",
        "secondary": "#db2777",
        "success": "#059669",
        "warning": "#d97706",
        "danger": "#dc2626",
        "info": "#2563eb"
    },
    "MOVEMENTS": {
        "expense": {
            "label": "مصروف",
            "hint": "مالٌ خرج مقابل شيءٍ للمتجر — إيجار، كهرباء، صيانة",
            "direction": "مصروف",
            "asks": "من أين خرج المال؟",
            "debit": "@expense",
            "credit": "@side"
        },
        "other_income": {
            "label": "دخل آخر (غير المبيعات)",
            "hint": "مالٌ دخل من غير البيع — تعويض، إيجار محلٍّ تملكه، فرق عملة",
            "direction": "دخل",
            "asks": "أين دخل المال؟",
            "debit": "@side",
            "credit": "other_income"
        },
        "owner_deposit": {
            "label": "إيداع نقدي من المالك",
            "hint": "مالٌ وضعه المالك في المتجر — ليس بيعًا ولا دخلًا",
            "direction": "دخل",
            "asks": "أين وُضع المال؟",
            "debit": "@side",
            "credit": "capital"
        },
        "owner_withdrawal": {
            "label": "سحب مال للمالك",
            "hint": "مالٌ أخذه المالك لنفسه — لا يُنقص ربح المتجر",
            "direction": "مصروف",
            "asks": "من أين أُخذ المال؟",
            "debit": "drawings",
            "credit": "@side"
        },
        "cash_to_bank": {
            "label": "تحويل من الصندوق إلى البنك",
            "hint": "المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح",
            "direction": "تحويل",
            "asks": null,
            "debit": "bank",
            "credit": "cash"
        },
        "bank_to_cash": {
            "label": "تحويل من البنك إلى الصندوق",
            "hint": "المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح",
            "direction": "تحويل",
            "asks": null,
            "debit": "cash",
            "credit": "bank"
        }
    },
    "NOTE_MANUAL": "يدوي",
    "QUIET": [
        "sessions",
        "cache",
        "cache_locks",
        "jobs",
        "job_batches",
        "failed_jobs",
        "password_reset_tokens",
        "password_recovery_challenges",
        "password_recovery_otps",
        "personal_access_tokens",
        "notification_states",
        "dismissed_notifications",
        "pos_devices",
        "pos_peripherals",
        "print_jobs",
        "customer_portal_sessions",
        "support_conversations",
        "support_messages",
        "support_reads",
        "support_attachments",
        "crm_reads",
        "crm_messages",
        "crm_notes",
        "crm_tasks",
        "crm_stage_events",
        "crm_attachments",
        "crm_ai_feedback",
        "crm_website_inquiry_reads",
        "whatsapp_chat_reads",
        "whatsapp_chat_messages",
        "whatsapp_chat_attachments",
        "whatsapp_chats",
        "whatsapp_inbound_messages",
        "whatsapp_messages",
        "whatsapp_contacts",
        "whatsapp_order_sessions",
        "instagram_events"
    ],
    "POS_MOVEMENT": "pos.movement",
    "PAYROLL_DRAFT": "مسودة",
    "EDIT": {
        "LINE": "بند",
        "PAYMENT": "وسيلة دفع",
        "CANCEL": "إلغاء",
        "ADDON": "إضافة",
        "ADD_LINE": "صنف مضاف",
        "REPLACE_LINE": "صنف مستبدل",
        "NOTE": "ملاحظة منتج",
        "COLLECT": "تحصيل متبقّي",
        "REFUND": "ردّ فرق"
    },
    "LINE_EDITS": [
        "بند",
        "إضافة",
        "صنف مضاف",
        "صنف مستبدل"
    ],
    "CORRECTION": {
        "SETTLE_COLLECTED": "collected",
        "SETTLE_DUE": "due",
        "SETTLE_REFUNDED": "refunded",
        "SETTLES": [
            "collected",
            "due",
            "refunded"
        ],
        "REFUND_SOURCE": "ردّ فرق فاتورة",
        "BALANCE_SOURCE": "تحصيل متبقّي"
    },
    "CORRECTION_STOCK": "تعديل فاتورة",
    "REMOVAL": {
        "LINE": "line",
        "ADDON": "addon",
        "REPLACE": "replace"
    },
    "REMOVAL_POINTERS": {
        "order_items": {
            "cascade": {
                "order_item_addons": "order_item_id",
                "order_item_components": "order_item_id"
            },
            "links": {
                "boutique_component_dues": "order_item_id",
                "customer_invoice_items": "order_item_id",
                "reviews": "order_item_id",
                "boutique_returns": "order_item_id",
                "order_edits": "order_item_id",
                "boutique_return_nettings": "order_item_id",
                "boutique_piece_checks": "order_item_id",
                "boutique_sheet_holds": "order_item_id"
            }
        },
        "order_item_addons": {
            "cascade": [],
            "links": {
                "boutique_component_dues": "order_item_addon_id"
            }
        }
    },
    "ORDER_BALANCE": "order_balance",
    "ORDER_REFUND": "order_refund",
    "SETTLEMENT_KINDS": [
        "order_balance",
        "order_refund"
    ],
    "DUES": {
        "RECIPE": "recipe",
        "ADDON": "addon",
        "DUE": "due",
        "REVERSAL": "reversal",
        "CREDIT": "credit",
        "SOURCE": "مستحقّات البوتيكات"
    },
    "BOUTIQUE": {
        "RETURN": {
            "QUANTITY": "quantity",
            "PENDING": "pending",
            "AWAITING": "awaiting",
            "LINE": "line"
        },
        "CHECK": {
            "DAMAGED": "damaged",
            "LOST": "lost",
            "UNVERIFIED": "unverified"
        }
    },
    "INVOICE_CANCELLED": "ملغاة",
    "TEMPLATE_STARTER": {
        "name": "طلب مخصص",
        "name_en": "Custom Order",
        "modes": [
            "value",
            "budget"
        ],
        "default_mode": "value",
        "allow_components": true,
        "allow_addons": true,
        "components_restockable_default": false,
        "active": true,
        "sort_order": 0
    },
    "ERROR_429": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Too Many Requests</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        429                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Too Many Requests                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n"
}
