// مولَّد من Laravel: php c9/gen-constants.php — لا يُحرَّر بيدٍ (c9/run.sh يفشل إن خالف Laravel)
/* eslint-disable */
export const K: Record<string, any> = {
    "MarketingSettings": {
        "GROUPS": {
            "website": {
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
            "connect": {
                "wa_setup_started": "0",
                "google_setup_started": "0"
            },
            "whatsapp": {
                "wa_on_received": "1",
                "wa_on_order": "1",
                "wa_on_ready": "1",
                "wa_on_out_for_delivery": "1",
                "wa_on_delivered": "0",
                "wa_on_invoice_due_soon": "0",
                "wa_on_invoice_overdue": "0",
                "wa_on_invoice_paid": "1"
            },
            "google": {
                "google_review_on_receipt": "0",
                "google_show_on_site": "0",
                "google_api_key": "",
                "google_enabled": "",
                "gbp_alerts_enabled": "1",
                "gbp_low_rating": "2"
            },
            "seo": {
                "ga_measurement_id": ""
            },
            "loyalty": {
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
            }
        }
    },
    "Loyalty": {
        "POINTS_PER_UNIT": 100,
        "DEFAULTS": {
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
        "FIXED": "fixed",
        "PERCENT": "percent",
        "OFF": "off",
        "REDEEM_OFF": "redeem_off",
        "BELOW_MIN_POINTS": "below_min_points",
        "BELOW_MIN_INVOICE": "below_min_invoice",
        "NOTHING_TO_DISCOUNT": "nothing_to_discount"
    },
    "Seo": {
        "CACHE_MINUTES": 30,
        "TITLE_MIN": 15,
        "TITLE_MAX": 60,
        "DESC_MIN": 70,
        "DESC_MAX": 160
    },
    "SiteAudit": {
        "MAX_BYTES": 400000
    },
    "GooglePlaces": {
        "FIELDS": "id,displayName,rating,userRatingCount,googleMapsUri,reviews",
        "SEARCH_FIELDS": "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri",
        "URL": "https://places.googleapis.com/v1/places/",
        "SEARCH_URL": "https://places.googleapis.com/v1/places:searchText",
        "LIMIT": 8,
        "MIN_QUERY": 3,
        "REGION": "OM"
    },
    "GoogleReviews": {
        "CACHE_MINUTES": 360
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
    "BranchGoogle": {
        "STALE_HOURS": 12
    },
    "Storefront": {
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
        "MIN": 3,
        "MAX": 40,
        "PATH": "[\\p{Arabic}a-z0-9\\-]+(?:/[\\p{Arabic}a-z0-9\\-]+)?",
        "PATHS": [
            "sub",
            "own",
            "new"
        ],
        "SERVES_BUILT": "built",
        "SERVES_SIMPLE": "simple",
        "SERVES_NONE": "none",
        "SERVES_THEME": "theme",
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
        }
    },
    "FlowerOrder": {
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
    "WhatsAppEvent": {
        "ORDER_RECEIVED": "order_received",
        "ORDER_CONFIRMED": "order_confirmed",
        "ORDER_READY": "order_ready",
        "ORDER_OUT_FOR_DELIVERY": "order_out_for_delivery",
        "ORDER_DELIVERED": "order_delivered",
        "INVOICE_DUE_SOON": "invoice_due_soon",
        "INVOICE_OVERDUE": "invoice_overdue",
        "INVOICE_PAID": "invoice_paid",
        "INVOICE_SEND": "invoice_send",
        "MANUAL": [
            "invoice_send"
        ],
        "INVOICE_SEND_TEMPLATE": "abaad_customer_invoice",
        "ALL": [
            "order_received",
            "order_confirmed",
            "order_ready",
            "order_out_for_delivery",
            "order_delivered",
            "invoice_due_soon",
            "invoice_overdue",
            "invoice_paid"
        ],
        "DEFAULT_EVENTS": [
            "order_confirmed",
            "order_ready",
            "order_out_for_delivery",
            "order_delivered",
            "invoice_due_soon",
            "invoice_overdue",
            "invoice_paid"
        ],
        "RIBBON_EVENTS": [
            "order_received",
            "order_confirmed",
            "order_ready",
            "order_out_for_delivery"
        ],
        "ORDER_STATUS_EVENTS": [
            "order_received",
            "order_confirmed",
            "order_ready",
            "order_out_for_delivery",
            "order_delivered"
        ],
        "ON_APPROVAL": [
            "invoice_paid"
        ],
        "ORDER_PAYMENT_LINK": "wa_order_payment_link",
        "ORDER_PAID": "wa_order_paid",
        "GUIDED_ORDER": [
            "wa_order_payment_link",
            "wa_order_paid"
        ],
        "SETTING_KEYS": {
            "order_received": "wa_on_received",
            "order_confirmed": "wa_on_order",
            "order_ready": "wa_on_ready",
            "order_out_for_delivery": "wa_on_out_for_delivery",
            "order_delivered": "wa_on_delivered",
            "invoice_due_soon": "wa_on_invoice_due_soon",
            "invoice_overdue": "wa_on_invoice_overdue",
            "invoice_paid": "wa_on_invoice_paid"
        },
        "LABELS": {
            "order_received": "استلام الطلب",
            "order_confirmed": "تأكيد الطلب",
            "order_ready": "جاهزية الطلب",
            "order_out_for_delivery": "خروج الطلب للتوصيل",
            "order_delivered": "تسليم الطلب",
            "invoice_due_soon": "اقتراب استحقاق فاتورة",
            "invoice_overdue": "تأخّر سداد فاتورة",
            "invoice_paid": "إرسال الفاتورة بعد دفعها برابط الدفع",
            "invoice_send": "إرسال الفاتورة عبر واتساب",
            "wa_order_payment_link": "رابط دفع طلب واتساب",
            "wa_order_paid": "تأكيد دفع طلب واتساب"
        },
        "LANGUAGES": [
            "ar",
            "en"
        ],
        "GUIDED_TEMPLATES": {
            "wa_order_payment_link": "abaad_order_payment_link",
            "wa_order_paid": "abaad_order_paid"
        },
        "RIBBON_GUIDED_TEMPLATES": {
            "wa_order_payment_link": "ribbon_payment_link",
            "wa_order_paid": "ribbon_order_paid"
        },
        "DEFAULT_TEMPLATES": {
            "order_received": "abaad_order_received",
            "order_confirmed": "abaad_order_confirmed",
            "order_ready": "abaad_order_ready",
            "order_out_for_delivery": "abaad_order_out_for_delivery",
            "order_delivered": "abaad_order_delivered",
            "invoice_due_soon": "abaad_invoice_due_soon",
            "invoice_overdue": "abaad_invoice_overdue",
            "invoice_paid": "abaad_invoice_paid"
        },
        "RIBBON_TEMPLATES": {
            "order_received": "ribbon_order_received",
            "order_confirmed": "ribbon_order_confirmed",
            "order_ready": "ribbon_order_ready",
            "order_out_for_delivery": "ribbon_order_out_for_delivery"
        },
        "RIBBON_LANGUAGE_TEMPLATES": {
            "order_received": {
                "en": "ribbon_order_received_en"
            }
        }
    },
    "ReportingPeriod": {
        "KEYS": [
            "range",
            "period",
            "month",
            "month_from",
            "month_to",
            "year",
            "from",
            "to"
        ],
        "KINDS": [
            "yesterday",
            "previous_week",
            "previous_month",
            "previous_year",
            "month",
            "month_range",
            "year",
            "custom",
            "all"
        ],
        "RELATIVE": [
            "yesterday",
            "previous_week",
            "previous_month",
            "previous_year"
        ],
        "MAX_MONTHS": 1200,
        "EVERYTHING": {
            "presets": [
                "today",
                "week",
                "month",
                "year",
                "all"
            ],
            "yesterday": true,
            "previous_week": true,
            "previous_month": true,
            "previous_year": true,
            "month": true,
            "month_range": true,
            "year": true,
            "custom": true,
            "all": true
        },
        "SOURCES": {
            "App\\Models\\Order": "ordered_at",
            "App\\Models\\JournalEntry": "entry_date",
            "App\\Models\\Expense": "spent_at",
            "App\\Models\\Transaction": "occurred_at",
            "App\\Models\\SupplierInvoice": "issued_at",
            "App\\Models\\BankStatementLine": "date",
            "App\\Models\\PurchaseOrder": "ordered_at",
            "App\\Models\\StockAdjustment": "adjusted_at",
            "App\\Models\\ActivityLog": "created_at",
            "App\\Models\\InventoryMovement": "created_at"
        },
        "FIRST_YEAR_SECONDS": 600
    },
    "LiveStamp": {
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
        "GLOBAL_LOUD": [
            "orders",
            "order_items",
            "order_edits",
            "store_payment_intents",
            "customer_invoices",
            "customer_invoice_items",
            "customer_invoice_orders",
            "customer_payments",
            "customer_payment_allocations",
            "customer_payment_links",
            "customer_credit_notes",
            "customer_debit_notes",
            "customers",
            "point_transactions",
            "coupon_redemptions",
            "transactions",
            "journal_entries",
            "journal_lines",
            "expenses",
            "expense_prepaid_releases",
            "payroll_runs",
            "payroll_lines",
            "payroll_payments",
            "branch_stocks",
            "inventory_movements",
            "stock_adjustments",
            "supplier_invoices",
            "purchase_orders",
            "boutique_settlements",
            "boutique_invoice_lines",
            "paymob_settlements"
        ],
        "PREFIX": "live-stamp:"
    },
    "PaymentMethods": {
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
    "ImageVariants": {
        "THUMB": 640,
        "MID": 1280,
        "MID_FROM": 1536,
        "SIDES": {
            "products": 1600,
            "website": 2560
        },
        "DISPLAY": 0,
        "THUMBS": [
            "products",
            "website"
        ],
        "QUALITY": {
            "thumb": 75,
            "mid": 82,
            "display": 82
        },
        "WORTH": 0.9,
        "DISK": "public",
        "STALE": 600
    },
    "SalesChannel": {
        "POS": "pos",
        "WEBSITE": "website",
        "UNKNOWN": "unknown"
    },
    "OrderStatus": {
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
    "PaymentGateway": {
        "PAYMOB": "paymob",
        "TEST": "test",
        "LIVE": "live",
        "MODES": [
            "test",
            "live"
        ]
    },
    "CustomerPaymentLink": {
        "PENDING": "pending",
        "PAID": "paid",
        "EXPIRED": "expired",
        "CANCELLED": "cancelled",
        "FAILED": "failed",
        "STATUSES": [
            "pending",
            "paid",
            "expired",
            "cancelled",
            "failed"
        ]
    },
    "StoreLegalVersion": {
        "DRAFT": 0
    },
    "StorePaymentIntent": {
        "PENDING": "pending",
        "PAID": "paid",
        "FAILED": "failed",
        "REFUND_PENDING": "pending",
        "REFUND_SENT": "sent",
        "REFUND_FAILED": "failed"
    },
    "Season": {
        "UPCOMING": "upcoming",
        "ACTIVE": "active",
        "ENDED": "ended",
        "INACTIVE": "inactive"
    },
    "Review": {
        "TYPE_ORDER": "order",
        "TYPE_PRODUCT": "product",
        "PUBLISHED": "منشور"
    },
    "WebsitePage": {
        "DRAFT": "draft",
        "PUBLISHED": "published",
        "HIDDEN": "hidden",
        "STATUSES": {
            "published": "منشورة",
            "draft": "مسوّدة",
            "hidden": "مخفية من القائمة"
        }
    },
    "WebsiteVersion": {
        "BUILDER": "builder",
        "THEME": "theme"
    },
    "Order": {
        "CANCELLED": "ملغي"
    },
    "Product": {
        "UNTRACKED": "غير مرتبط بالمخزون"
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
    "Website": {
        "DRAFT": "draft",
        "PUBLISHED": "published",
        "CHANGED": "changed",
        "MAINTENANCE": "maintenance"
    },
    "CheckPlanFeature": {
        "ROUTES": {
            "admin.reports.xlsx": "reports_advanced",
            "admin.reports.pdf": "reports_advanced",
            "admin.export.reports": "reports_advanced",
            "admin.reports.export.*": "reports_advanced",
            "admin.marketing.loyalty": "loyalty",
            "admin.marketing.loyalty.save": "loyalty",
            "admin.marketing.whatsapp*": "whatsapp",
            "admin.whatsappInbox.*": "whatsapp",
            "admin.website.*": "website",
            "admin.marketing.website*": "website",
            "admin.marketing.store.*": "website",
            "admin.marketing.domain.path": "website",
            "admin.marketing.seo*": "website",
            "admin.store.preview": "website",
            "admin.marketing.reviews*": "marketing_tools",
            "admin.marketing.coupons": "marketing_tools",
            "admin.coupons.*": "marketing_tools",
            "admin.integrations.index": "integrations",
            "admin.integrations.google*": "integrations",
            "admin.integrations.instagram*": "integrations",
            "admin.integrations.whatsapp*": "whatsapp",
            "admin.inventory.transfers.store": "enterprise_transfers",
            "admin.inventory.transfers.approve": "enterprise_transfers",
            "admin.inventory.transfers.prepare": "enterprise_transfers",
            "admin.inventory.transfers.dispatch": "enterprise_transfers",
            "admin.inventory.supply.store": "enterprise_replenishment",
            "admin.inventory.supply.approve": "enterprise_replenishment",
            "admin.reports.transfers": "enterprise_transfers",
            "admin.reports.branches": "enterprise_branch_analytics",
            "admin.reports.branchesWeekly": "enterprise_weekly_report",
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
        "OPEN_INTEGRATIONS": [
            "admin.integrations.paymob",
            "admin.integrations.paymob.save"
        ],
        "OPEN_EXPORTS": [
            "vat"
        ],
        "POS_PREFIX": "pos.",
        "HELD_INSTAGRAM": [
            "admin.integrations.instagram",
            "admin.integrations.instagram.disconnect"
        ],
        "INSTAGRAM_PREFIX": "admin.integrations.instagram"
    },
    "CardIdentity": {
        "FIELD": "card_identity_ack",
        "FROM_CARD": "card",
        "FROM_ITEMS": "items",
        "PARTICLES": [
            "al",
            "el",
            "bin",
            "ben",
            "bint",
            "ibn",
            "abu",
            "abo",
            "umm",
            "om",
            "abd",
            "abdul",
            "بن",
            "بنت",
            "ابن",
            "ابو",
            "ام",
            "عبد"
        ]
    },
    "CatalogTools": {
        "NEW_ARRIVALS": 4
    },
    "CheckoutFields": {
        "OFF": "off",
        "OPTIONAL": "optional",
        "REQUIRED": "required",
        "STATES": [
            "off",
            "optional",
            "required"
        ],
        "FIELDS": [
            "area",
            "address",
            "date",
            "slot",
            "recipient",
            "promo"
        ],
        "DEFAULT_MAX_DAYS": 60
    },
    "DeliverySchedule": {
        "ON": "store_delivery_schedule_on",
        "KEY": "store_delivery_schedule",
        "MAX_SLOTS": 8,
        "LABEL_MAX": 40,
        "LEAD_MAX": 10080,
        "MAX_CLOSURES": 60,
        "UNAVAILABLE": "store_delivery_unavailable",
        "UNAVAILABLE_EN": "store_delivery_unavailable_en",
        "UNAVAILABLE_MAX": 300,
        "SAME_DAY": "same",
        "DAY_BEFORE": "before",
        "TIME": "/^([01]\\d|2[0-3]):[0-5]\\d$/",
        "ID": "/^[a-z0-9]{4,12}$/"
    },
    "EnglishCheckout": {
        "NAME": "/^[A-Za-z .'’\\-]+$/u",
        "ADDRESS": "/^[A-Za-z0-9 ,.'’\\-\\/#()]+$/u"
    },
    "GiftCard": {
        "PRODUCT_NAME": "كرت هدية",
        "ALIGNS": [
            "right",
            "center",
            "left"
        ],
        "MAX_KB": 5120,
        "MIMES": [
            "jpg",
            "jpeg",
            "png",
            "webp",
            "heic",
            "pdf"
        ],
        "PENDING": "gift-cards/pending",
        "KEPT": "gift-cards/kept",
        "PENDING_HOURS": 24
    },
    "GiftCardProduct": {
        "MAX": 500
    },
    "GiftOrders": {
        "PROVIDED": "provided",
        "CONTACT": "contact_recipient"
    },
    "IntentRefunds": {
        "CHILD": "child",
        "EARLIER": "earlier",
        "PAYMENT": "payment",
        "REFUNDED": "refunded",
        "VOIDED": "voided",
        "PART": "استُرجع جزءٌ من الدفعة عبر البوّابة",
        "WHOLE": "استُرجعت الدفعةُ عبر البوّابة"
    },
    "OrderWindow": {
        "MANUAL": "store_allow_orders",
        "ON": "store_order_schedule_on",
        "KEY": "store_order_schedule",
        "MESSAGE_ON": "store_closed_message_on",
        "MESSAGE": "store_closed_message",
        "MESSAGE_EN": "store_closed_message_en",
        "MESSAGE_MAX": 600,
        "PLACEHOLDERS": [
            "{next_open_date}",
            "{next_open_time}"
        ],
        "MAX_WINDOWS": 4,
        "MAX_CLOSURES": 60,
        "HORIZON_DAYS": 400,
        "TIME": "/^([01]\\d|2[0-3]):[0-5]\\d$/",
        "DATE": "/^\\d{4}-\\d{2}-\\d{2}$/"
    },
    "PageEditor": {
        "HEAD": "head",
        "HERO": "hero",
        "FOOT": "foot",
        "UPSELLS": "upsells",
        "COLLECTIONS": "collections",
        "VISUAL_BAR": "vbar",
        "MENU": "menu",
        "IMAGES": "images",
        "MAIN": "main",
        "ADVANCED": "advanced",
        "DEAD": [
            "store_theme",
            "store_show_prices",
            "store_headline"
        ],
        "FIELDS": {
            "vbar": [
                {
                    "key": "store_visual_bar",
                    "kind": "visualbar",
                    "label": "بطاقات الشريط",
                    "hint": "كلُّ بطاقةٍ صورةٌ واسمٌ لكلّ لغة وتفتح مجموعةً أو فئةً أو منتجًا أو صفحة — شغّله وانشر ليظهر",
                    "max": 12
                }
            ],
            "collections": [
                {
                    "key": "store_collections",
                    "kind": "collections",
                    "label": "المجموعات",
                    "hint": "رفوفٌ تختار منتجاتها من أيّ فئة — ويبقى كلُّ منتجٍ في فئته. انشر لتظهر لزبائنك",
                    "max": 20,
                    "max_products": 60
                },
                {
                    "key": "store_shop_row",
                    "kind": "shoprow",
                    "label": "ترتيب شريط المتجر",
                    "hint": "رتّب «كل المنتجات» و«الأكثر مبيعًا» ومجموعاتك وفئاتك كما تريدها في الشريط — و«كل المنتجات» يبقى دائمًا"
                }
            ],
            "menu": [
                {
                    "key": "store_menu",
                    "kind": "menu",
                    "label": "عناصر القائمة",
                    "hint": "أضف قسمًا أو صفحة ورتّبها بين الرئيسية والمتجر ومن نحن وتواصل معنا — بلا رابطٍ تكتبه",
                    "max": 10,
                    "max_pages": 12,
                    "max_blocks": 20,
                    "owns": [
                        "store_custom_pages"
                    ]
                },
                {
                    "key": "store_custom_pages",
                    "kind": "pages",
                    "label": "الصفحات",
                    "hint": "تُكتب في القائمة نفسِها — كلُّ صفحةٍ مع اسمها"
                }
            ],
            "images": [
                {
                    "key": "store_catalog_fit",
                    "kind": "catalogfit",
                    "label": "صور المنتجات والفئات",
                    "hint": "في بطاقات المتجر وصفحة المنتج والسلّة — «كاملة» تُري الصورةَ كلَّها بلا قصّ، و«ملء الإطار» تقصّ أطرافها لتملأ البطاقة"
                }
            ],
            "head": [
                {
                    "key": "store_announcement_ar",
                    "kind": "text",
                    "label": "نص الشريط بالعربية",
                    "hint": "أعلى كلّ صفحةٍ عربيّة — واتركه فارغًا فلا شريط"
                },
                {
                    "key": "store_announcement_en",
                    "kind": "text",
                    "label": "Announcement text in English",
                    "hint": "أعلى كلّ صفحةٍ إنجليزيّة — ولا يُترجَم النصُّ العربيّ إليها",
                    "dir": "ltr"
                },
                {
                    "key": "store_announcement_align",
                    "kind": "align",
                    "label": "محاذاة النص"
                },
                {
                    "key": "store_shop_nav_categories",
                    "kind": "shortcuts",
                    "label": "اختصارات صفحة المتجر",
                    "hint": "بعد «كل المنتجات» و«الأكثر مبيعًا» — حتى ٦ فئات بترتيبك، والفئةُ بلا منتجٍ معروض لا تظهر"
                }
            ],
            "hero": [
                {
                    "key": "store_hero_title",
                    "kind": "text",
                    "label": "عنوان الواجهة — العربية",
                    "hint": "أوّلُ سطرٍ يقرؤه زبونك — واتركه فارغًا فيبقى العنوانُ الأصليّ"
                },
                {
                    "key": "store_hero_title_en",
                    "kind": "text",
                    "label": "Hero title — English",
                    "hint": "للصفحة الإنجليزيّة — ولا يُترجَم العنوانُ العربيّ إليها",
                    "dir": "ltr"
                },
                {
                    "key": "store_hero_sub",
                    "kind": "textarea",
                    "label": "وصف الواجهة — العربية",
                    "hint": "تحت العنوان — واتركه فارغًا فيبقى الوصفُ الأصليّ"
                },
                {
                    "key": "store_hero_sub_en",
                    "kind": "textarea",
                    "label": "Hero description — English",
                    "hint": "للصفحة الإنجليزيّة — واتركه فارغًا فيبقى الوصفُ الإنجليزيّ الأصليّ",
                    "dir": "ltr"
                },
                {
                    "key": "store_hero_image",
                    "kind": "image",
                    "label": "صورة الواجهة",
                    "hint": "إلى جانب العنوان — وبلا اختيارك تُؤخذ من أوّل صنفٍ مبيعًا",
                    "fit": "store_hero_image_fit",
                    "ratio": "5/4"
                }
            ],
            "cats": [],
            "best": [
                {
                    "key": "store_featured",
                    "kind": "featured",
                    "label": "مختاراتنا",
                    "hint": "اختر حتى ٤ أصناف تتصدّر صفحتك — وبلا اختيارٍ يبقى «الأكثر مبيعًا» محسوبًا من بيعك"
                }
            ],
            "new": [],
            "banner": [
                {
                    "key": "store_banner_image",
                    "kind": "image",
                    "label": "صورة الشريط",
                    "hint": "الشريطُ يَعِد بباقةٍ وكرتِ هدية — وبلا صورةٍ يبقى إلى جانب وعده مستطيلٌ مخطَّط",
                    "fit": "store_banner_image_fit",
                    "ratio": "4/3"
                }
            ],
            "block": [
                {
                    "key": "store_block_on",
                    "kind": "toggle",
                    "label": "اكتب قسمك",
                    "hint": "لِما لا تقوله بضاعتك: اشتراكٌ شهريّ، تنسيقُ أعراس، توصيلٌ إلى ولايتك"
                },
                {
                    "key": "store_block_title",
                    "kind": "text",
                    "label": "العنوان — العربية",
                    "gate": "store_block_on"
                },
                {
                    "key": "store_block_title_en",
                    "kind": "text",
                    "label": "Title — English",
                    "hint": "للصفحة الإنجليزيّة — وبلا عنوانٍ ونصٍّ إنجليزيَّين لا يظهر القسمُ فيها",
                    "dir": "ltr",
                    "gate": "store_block_on"
                },
                {
                    "key": "store_block_text",
                    "kind": "textarea",
                    "label": "النصّ — العربية",
                    "hint": "أسطرُك تبقى أسطرًا كما تكتبها",
                    "gate": "store_block_on"
                },
                {
                    "key": "store_block_text_en",
                    "kind": "textarea",
                    "label": "Text — English",
                    "dir": "ltr",
                    "gate": "store_block_on"
                },
                {
                    "key": "store_block_image",
                    "kind": "image",
                    "label": "صورة القسم",
                    "hint": "اختيارية — واحدةٌ للّغتين",
                    "gate": "store_block_on",
                    "fit": "store_block_image_fit",
                    "ratio": "4/3"
                },
                {
                    "key": "store_block_cta",
                    "kind": "text",
                    "label": "نصّ الزرّ — العربية",
                    "hint": "اتركه فارغًا فلا زرّ",
                    "gate": "store_block_on"
                },
                {
                    "key": "store_block_cta_en",
                    "kind": "text",
                    "label": "Button text — English",
                    "hint": "اتركه فارغًا فلا زرّ في الصفحة الإنجليزيّة",
                    "dir": "ltr",
                    "gate": "store_block_on"
                },
                {
                    "key": "store_block_href",
                    "kind": "text",
                    "label": "وجهة الزرّ",
                    "hint": "رابطٌ كامل أو /shop — واحدةٌ للّغتين",
                    "dir": "ltr",
                    "gate": "store_block_on"
                }
            ],
            "picks": [
                {
                    "key": "store_picks_title",
                    "kind": "text",
                    "label": "عنوان القسم — العربية",
                    "hint": "واتركه فارغًا فيبقى «اختيارات RIBBON»"
                },
                {
                    "key": "store_picks_title_en",
                    "kind": "text",
                    "label": "Section title — English",
                    "hint": "واتركه فارغًا فيبقى «RIBBON picks»",
                    "dir": "ltr"
                },
                {
                    "key": "store_picks",
                    "kind": "products",
                    "label": "الأصناف",
                    "hint": "اخترها ورتّبها كما تريد أن تظهر — والصنفُ يبقى في قسمه",
                    "max": 8
                }
            ],
            "about": [
                {
                    "key": "store_about",
                    "kind": "textarea",
                    "label": "نبذة النشاط — العربية",
                    "hint": "تُقرأ في هذا القسم، وفي صفحة «من نحن»، وفي تذييل كلّ صفحةٍ عربيّة"
                },
                {
                    "key": "store_about_en",
                    "kind": "textarea",
                    "label": "About description — English",
                    "hint": "للصفحة الإنجليزيّة — ولا تُعرض فيها النبذةُ العربيّة، وبلا نبذةٍ إنجليزيّة لا يظهر القسمُ فيها",
                    "dir": "ltr"
                }
            ],
            "reviews": [],
            "upsells": [
                {
                    "key": "store_ribbon_upsells",
                    "kind": "products",
                    "label": "أضف مع طلبك",
                    "hint": "أصنافٌ تُقترح في صفحة كلّ منتج قبل زرّ السلّة — وبلا اختيارٍ تبقى من قسم الإضافات كما كانت",
                    "max": 6
                }
            ],
            "foot": [
                {
                    "key": "store_footer",
                    "kind": "footer",
                    "label": "أعمدة التذييل",
                    "hint": "رتّب الأعمدة وسمّها واختر ما يظهر فيها — والشعارُ يبقى أوّلَها",
                    "max": 2,
                    "owns": [
                        "store_tagline",
                        "store_tagline_en",
                        "store_whatsapp",
                        "store_instagram",
                        "store_hours",
                        "store_hours_en"
                    ]
                },
                {
                    "key": "store_tagline",
                    "kind": "text",
                    "label": "سطر التذييل",
                    "hint": "أسفل كلّ صفحة — واتركه فارغًا فلا يُكتب سطر"
                },
                {
                    "key": "store_tagline_en",
                    "kind": "text",
                    "label": "سطر التذييل (English)",
                    "hint": "للصفحة الإنجليزيّة — واتركه فارغًا فلا يُكتب فيها سطر",
                    "dir": "ltr"
                },
                {
                    "key": "store_whatsapp",
                    "kind": "text",
                    "label": "واتساب",
                    "hint": "زرٌّ في التذييل يفتح محادثةً — ورقمُ متجرك إن تركته فارغًا",
                    "dir": "ltr"
                },
                {
                    "key": "store_instagram",
                    "kind": "text",
                    "label": "إنستغرام",
                    "hint": "اسمُ الحساب بلا «@» ولا رابط",
                    "dir": "ltr"
                },
                {
                    "key": "store_hours",
                    "kind": "text",
                    "label": "ساعات العمل",
                    "hint": "تُكتب في التذييل، ويقرؤها من يستلم من المحلّ"
                },
                {
                    "key": "store_hours_en",
                    "kind": "text",
                    "label": "ساعات العمل (English)",
                    "hint": "للصفحة الإنجليزيّة — مثل: Daily 10 AM – 10 PM",
                    "dir": "ltr"
                }
            ]
        },
        "ROWS": {
            "head": {
                "label": "رأس المتجر",
                "hint": "شريطُ إعلانٍ أعلى كلّ صفحة، واختصاراتُ الفئات في صفحة المتجر",
                "fixed": true,
                "source": null
            },
            "vbar": {
                "label": "الشريط المصوّر",
                "hint": "بطاقاتٌ بصورها فوق قائمة الصفحات — مطفأٌ حتى تشغّله",
                "fixed": true,
                "source": null
            },
            "collections": {
                "label": "مجموعات المتجر",
                "hint": "هدايا التخرّج، عروضٌ خاصّة… رفوفٌ تختار منتجاتها بيدك وتظهر بجانب «كل المنتجات»",
                "fixed": true,
                "source": null
            },
            "menu": {
                "label": "القائمة الرئيسية والصفحات",
                "hint": "الرئيسية | المتجر | المناسبات | من نحن — أضف أقسامك وصفحاتك ورتّبها",
                "fixed": true,
                "source": null
            },
            "images": {
                "label": "عرض الصور",
                "hint": "صور المنتجات والفئات كاملةً بلا قصّ، أو تملأ إطارها",
                "fixed": true,
                "source": null
            },
            "hero": {
                "label": "الواجهة",
                "hint": "أعلى الصفحة — عنوانٌ وصورةٌ وزرُّ تسوّق",
                "fixed": true,
                "source": null
            },
            "cats": {
                "label": "تسوّق حسب الفئة",
                "hint": "فئاتُك التي فيها بضاعةٌ معروضة، كلٌّ ببطاقتها",
                "fixed": false,
                "source": [
                    "الأصناف والفئات",
                    "admin.products.index"
                ]
            },
            "best": {
                "label": "الأكثر مبيعًا",
                "hint": "أربعةُ أصنافٍ تتصدّر — محسوبةً من بيعك أو مختارةً بيدك",
                "fixed": false,
                "source": null
            },
            "new": {
                "label": "وصل حديثًا",
                "hint": "أحدثُ ما أضفتَه إلى متجرك — يُرتَّب وحده",
                "fixed": false,
                "source": [
                    "الأصناف",
                    "admin.products.index"
                ]
            },
            "banner": {
                "label": "شريط المناسبات والهدايا",
                "hint": "شريطٌ عريضٌ يَعِد بباقاتِ المناسبات وكرتِ الهدية",
                "fixed": false,
                "source": null
            },
            "block": {
                "label": "قسمك الخاصّ",
                "hint": "عنوانٌ ونصٌّ وصورةٌ وزرّ — تكتبه بنفسك",
                "fixed": false,
                "source": null
            },
            "picks": {
                "label": "اختيارات RIBBON",
                "hint": "أصنافٌ تختارها بيدك وترتّبها — لا يظهر حتى ترفعه",
                "fixed": false,
                "source": null
            },
            "about": {
                "label": "عنّا",
                "hint": "نبذتُك إلى جانب شعارك",
                "fixed": false,
                "source": null
            },
            "reviews": {
                "label": "آراء الزبائن",
                "hint": "ما نشرتَه من آراءٍ وصلتك",
                "fixed": false,
                "source": [
                    "آراء الزبائن",
                    "admin.marketing.reviews"
                ]
            },
            "upsells": {
                "label": "أضف مع طلبك",
                "hint": "في صفحة المنتج — أصنافٌ تختارها بيدك بدل قسم الإضافات",
                "fixed": true,
                "source": null
            },
            "foot": {
                "label": "التذييل",
                "hint": "أسفل كلّ صفحة — أعمدتُه وعناوينُها وسطرُه الأخير",
                "fixed": true,
                "source": [
                    "هاتفك وبريدك وعنوانك",
                    "admin.settings.index"
                ]
            }
        },
        "SILENT": {
            "cats": "لا فئةَ ظاهرةً فيها صنفٌ معروض — والفئةُ الفارغة أو المخفيّةُ بطاقتُها لا تُرسم.",
            "best": "لا صنفَ معروضًا في متجرك بعد.",
            "new": "لا صنفَ معروضًا في متجرك بعد.",
            "banner": "الشريطُ يَعِد ببضاعةٍ — ولا صنفَ معروضًا بعد، فلا يُرسم.",
            "block": "لا يظهر حتى تُشغّله وتكتب عنوانه ونصّه معًا.",
            "picks": "لا صنفَ مختارًا معروضًا — اختر أصنافًا ليظهر القسم.",
            "about": "اكتب نبذتك ليظهر القسم — وتُفتح بها صفحة «من نحن».",
            "reviews": "لا رأيَ معروضًا بعد."
        }
    },
    "PaidIntents": {
        "RETRY_MINUTES": 30
    },
    "PaidReceipt": {
        "KEY": "store_paid_receipt"
    },
    "Paymob": {
        "BASE": "https://oman.paymob.com",
        "EXPIRES": 3600,
        "NO_EMAIL": "no-email@example.com",
        "HMAC_FIELDS": [
            "amount_cents",
            "created_at",
            "currency",
            "error_occured",
            "has_parent_transaction",
            "id",
            "integration_id",
            "is_3d_secure",
            "is_auth",
            "is_capture",
            "is_refunded",
            "is_standalone_payment",
            "is_voided",
            "order.id",
            "owner",
            "pending",
            "source_data.pan",
            "source_data.sub_type",
            "source_data.type",
            "success"
        ]
    },
    "ProductReviews": {
        "SHOWN": 10
    },
    "RibbonPicks": {
        "SECTION": "picks",
        "MAX": 8,
        "TITLE_MAX": 80,
        "KEYS": [
            "store_picks",
            "store_picks_title",
            "store_picks_title_en"
        ]
    },
    "RibbonTexts": {
        "AR": {
            "search": "ابحث هنا",
            "langBtn": "EN",
            "cart": "السلة",
            "portal": "بوابة العملاء",
            "heroKicker": "RIBBON LOUNGE",
            "heroTitle": "باقات ورد للتوصيل",
            "heroSub": "اختر باقتك، حدّد الحجم وموعد التوصيل، وأتمّ الطلب في صفحة واحدة.",
            "shopNow": "تسوّق الآن",
            "explore": "استكشف مجموعاتنا",
            "payingTitle": "نؤكّد دفعتك",
            "payingWait": "خرجت دفعتُك من البنك ونحن ننتظر تأكيدها. لا تُعد الدفع — ستظهر فاتورتك هنا بعد قليل.",
            "payingPaid": "وصلت دفعتُك، ونجهّز فاتورتك الآن.",
            "payingNote": "إن طال الأمر أكثر من دقيقة فاتصل بنا ومعك وقتُ الدفع.",
            "catsTitle": "تسوّق حسب الفئة",
            "viewAll": "عرض الكل",
            "bestTitle": "الأكثر مبيعاً",
            "pickedTitle": "مختاراتنا",
            "newTitle": "وصل حديثاً",
            "picksTitle": "اختيارات RIBBON",
            "bannerKicker": "المناسبات والهدايا",
            "bannerTitle": "لكل مناسبة باقة تليق بها",
            "bannerSub": "أعياد ميلاد، تخرّج، خطوبة، أو شكر بسيط. نجهّز الباقة مع كرت هدية بخط أنيق ونوصلها في الوقت الذي تحدده.",
            "bannerBtn": "تسوّق الهدايا",
            "aboutKicker": "عن المتجر",
            "reviewsTitle": "آراء عملائنا",
            "productReviews": "تقييمات المنتج",
            "reviewsCount": "عدد التقييمات: :n",
            "ratingOutOf": "التقييم :avg من 5",
            "verifiedPurchase": "شراء موثّق",
            "storeReply": "ردّ المتجر",
            "starsLabel": ":n نجوم",
            "shopTitle": "جميع المنتجات",
            "shopSub": "اختر باقتك، حدّد الحجم وموعد التوصيل، وأتمّ الطلب في صفحة واحدة.",
            "all": "الكل",
            "noProducts": "لا منتجات هنا بعد.",
            "noMatch": "لا توجد منتجات تطابق بحثك.",
            "noInCategory": "لا توجد منتجات في هذا القسم.",
            "back": "← الرجوع للمنتجات",
            "size": "الحجم",
            "add": "أضف إلى السلة",
            "added": "تمت الإضافة ✓",
            "soldOut": "نفد من المتجر",
            "soldOutTag": "نفدت الكمية",
            "notOrderable": "غير متوفر للطلب حاليًا",
            "removeSoldOut": "أزل ما نفدت كميته من السلة",
            "from": "من",
            "cartTitle": "السلة",
            "cartEmpty": "سلتك فارغة",
            "continueShopping": "متابعة التسوّق",
            "remove": "إزالة",
            "subtotal": "المجموع الفرعي",
            "toCheckout": "إتمام الطلب",
            "checkoutTitle": "إتمام الطلب",
            "s1": "بياناتك",
            "s2": "التوصيل",
            "s3": "بيانات المستلم",
            "s3card": "كرت الهدية",
            "s4": "الدفع",
            "fName": "الاسم الكامل",
            "fPhone": "رقم الهاتف",
            "fArea": "المنطقة",
            "fAddress": "العنوان بالتفصيل (المنطقة، الشارع، رقم المنزل)",
            "delivery": "توصيل للعنوان",
            "pickup": "استلام من المحل",
            "pickupAddr": "الاستلام من المحل",
            "pickupBranch": "فرع الاستلام",
            "pickupBranchChoose": "اختر فرع الاستلام",
            "fCard": "رسالة تُكتب على كرت الهدية (اختياري)",
            "cardHint": "حتى 500 حرف",
            "forOther": "الطلب هدية لشخصٍ آخر",
            "fRecipient": "اسم المستلِم",
            "fRecipientPhone": "هاتف المستلِم",
            "addCard": "أضف كرت هدية",
            "cardAlign": "ترتيب النص",
            "alignRight": "يمين",
            "alignCenter": "وسط",
            "alignLeft": "يسار",
            "cardWay": "كيف تريد الكرت؟",
            "cardWayText": "أكتب الرسالة",
            "cardWayFile": "أرفع ملفًّا",
            "cardFile": "أرفق ملفًّا",
            "cardFileHint": "صورة أو PDF · حتى 5 ميغابايت",
            "cardFileWait": "يُرفع…",
            "cardFileErr": "تعذّر رفع الملف",
            "cardPreview": "كما يظهر على الكرت",
            "payCod": "الدفع عند الاستلام",
            "payCodNote": "نقدًا عند التسليم",
            "payBank": "تحويل بنكي",
            "payBankNote": "تصلك بيانات الحساب",
            "payCard": "الدفع بالبطاقة",
            "payCardNote": "فيزا أو ماستركارد",
            "viewReceipt": "عرض الفاتورة",
            "bankNote": "بعد تأكيد الطلب تظهر لك بيانات الحساب البنكي، ويُجهَّز الطلب بعد استلام التحويل.",
            "summary": "ملخص الطلب",
            "promo": "كود الخصم",
            "apply": "تطبيق",
            "shipping": "التوصيل",
            "discount": "الخصم",
            "tax": "الضريبة",
            "total": "الإجمالي",
            "free": "مجاني",
            "freeOver": "مجاني فوق :amount",
            "place": "تأكيد الطلب",
            "date": "الموعد",
            "slot": "وقت التسليم",
            "errReq": "يرجى إكمال الحقول المحددة",
            "errEmpty": "السلة فارغة",
            "errBusy": "محاولاتٌ كثيرة — انتظر دقيقةً ثمّ أعد المحاولة.",
            "errStale": "انتهت جلستُك — أعد تحميل الصفحة ثمّ أكّد طلبك.",
            "errServer": "تعذّر إتمام الطلب الآن — أعد المحاولة، أو تواصل معنا.",
            "closed": "المتجر لا يستقبل طلبات من الموقع الآن — تواصل معنا.",
            "priceChanged": "تغيّر إجمالي طلبك",
            "agreeNew": "أوافق وأكمل الطلب",
            "keepBrowsing": "تراجَع",
            "thanks": "شكراً لك، تم استلام طلبك",
            "orderNo": "رقم الطلب",
            "bankDetails": "بيانات الحساب البنكي",
            "pay": "الدفع",
            "footShop": "تسوّق",
            "footContact": "تواصل معنا",
            "footHours": "ساعات العمل",
            "footPages": "الموقع",
            "navHome": "الرئيسية",
            "navShop": "المتجر",
            "navAbout": "من نحن",
            "navContact": "تواصل معنا",
            "allProducts": "كل المنتجات",
            "bestSellers": "الأكثر مبيعًا",
            "shopOptions": "تصفّح المتجر",
            "noBest": "لا توجد منتجات مباعة بعد.",
            "aboutTitle": "من نحن",
            "contactTitle": "تواصل معنا",
            "contactSub": "نردّ على رسائلك في ساعات العمل — اختر ما يناسبك.",
            "cPhone": "الهاتف",
            "cWhatsapp": "واتساب",
            "cEmail": "البريد الإلكتروني",
            "cAddress": "العنوان",
            "cHours": "ساعات العمل",
            "openMap": "افتح في الخرائط",
            "callNow": "اتصل الآن",
            "waNow": "راسلنا على واتساب",
            "newsTitle": "اشترك في عروضنا",
            "qty": "الكمية",
            "upsellTitle": "أضف مع طلبك",
            "upsellChoose": "اختر خيارًا لهذه الإضافة قبل الإضافة إلى السلة",
            "addCardMessage": "أضف رسالة على كرت الهدية",
            "cardMessageHint": "اكتب رسالتك التي تريد إرفاقها مع الطلب",
            "photos": "صور المنتج",
            "showPhoto": "اعرض الصورة :n من :total",
            "giftCardMessage": "رسالة كرت الهدية — اختياري",
            "cartCardMessage": "رسالة الكرت:",
            "giftOrder": "هذا الطلب هدية",
            "occasionOptional": "المناسبة — اختياري",
            "enterOccasion": "اكتب المناسبة",
            "hideSender": "لا تذكر اسمي للمستلم",
            "cardIdentityTitle": "تنبيه: رسالة البطاقة قد تحتوي على اسمك أو رقمك، مع أنك اخترت إخفاء اسم المرسل.",
            "cardIdentityBody": "المستلم سيقرأ رسالة البطاقة كما كتبتها.",
            "cardIdentityAsk": "هل تريد تعديل الرسالة أم إرسالها كما هي؟",
            "cardIdentityEdit": "تعديل الرسالة",
            "cardIdentitySend": "إرسال الرسالة كما هي",
            "cardIdentitySave": "حفظ الرسالة",
            "cardFilePrivacy": "تذكير: اخترت إخفاء اسمك عن المستلم. تأكّد أن ملف البطاقة لا يحمل اسمك أو رقمك — سيصل الملف إلى المستلم كما رفعته.",
            "giftAddressHint": "اكتب عنوان المستلم في قسم التوصيل أعلاه.",
            "waFloat": "تواصل معنا عبر واتساب",
            "waFloatText": "السلام عليكم، أحتاج مساعدة بخصوص طلبي من متجر :store.",
            "waAskHome": "السلام عليكم، لديّ استفسار عن متجر :store.",
            "waAskShop": "السلام عليكم، أتصفّح منتجات متجر :store وأحتاج مساعدة.",
            "waAskCategory": "السلام عليكم، أريد الاستفسار عن قسم :name.",
            "waAskCollection": "السلام عليكم، أريد الاستفسار عن مجموعة :name.",
            "waAskProduct": "السلام عليكم، أريد الاستفسار عن المنتج: :name",
            "waAskSearch": "السلام عليكم، بحثت عن «:name» وأريد المساعدة.",
            "waAskCart": "السلام عليكم، أحتاج مساعدة بخصوص سلّتي في متجر :store.",
            "waAskPage": "السلام عليكم، أريد الاستفسار عن صفحة «:name».",
            "waAskCard": "استفسر عبر واتساب",
            "productNote": "ملاحظة المنتج (اختياري)",
            "productNotePh": "اكتب ملاحظتك بالإنجليزية — مثال: No plastic wrapping",
            "cartProductNote": "ملاحظة المنتج:",
            "orderNotes": "ملاحظات الطلب (اختياري)",
            "orderNotesPh": "اكتب ملاحظتك بالإنجليزية — مثال: Please call before delivery",
            "noteEnglishOnly": "يرجى كتابة الملاحظة باللغة الإنجليزية فقط.",
            "noteTooLong": "الملاحظة أطول من :max حرفًا.",
            "upInc": "زيادة كمية :name",
            "upDec": "إنقاص كمية :name",
            "upQty": "كمية :name",
            "upTotal": "المجموع مع الإضافات",
            "cartLimitQty": "أقصى كمية للصنف الواحد في السلة :max — قلّل الكمية ثم أعد الإضافة.",
            "cartLimitLines": "السلة لا تتّسع لأكثر من :max صنفًا مختلفًا — أتمّ طلبك أو احذف صنفًا ثم أعد الإضافة.",
            "addonsTitle": "إضافات اختيارية",
            "addonsHint": "تُضاف مرّةً واحدة على هذا البند، أيًّا كانت كمّيّته.",
            "addonSoldOut": "نفدت",
            "lineTotal": "إجمالي البند",
            "cartAddons": "الإضافات:",
            "noInCollection": "لا توجد منتجات في هذه المجموعة بعد.",
            "visualBar": "مجموعات المتجر",
            "pageHidden": "هذه الصفحة مخفيّة — لا يراها زبائنك حتى تُظهرها وتنشر.",
            "collectionHidden": "هذه المجموعة مخفيّة — لا يراها زبائنك حتى تُظهرها وتنشر.",
            "quoting": "يُحدَّث الإجمالي…",
            "termsTitle": "الشروط والأحكام",
            "termsAgree": "قرأت الشروط والأحكام وأوافق عليها.",
            "termsMore": "عرض الشروط كاملة",
            "termsLess": "طيّ الشروط",
            "termsNeeded": "يجب الموافقة على الشروط والأحكام قبل إتمام الطلب.",
            "pickDay": "اختر اليوم",
            "pickSlot": "اختر الفترة",
            "when": "الموعد",
            "noDays": "لا مواعيد متاحة الآن لهذه الطريقة — تواصل معنا."
        },
        "EN": {
            "search": "Search",
            "langBtn": "عربي",
            "cart": "Cart",
            "portal": "Customer portal",
            "heroKicker": "RIBBON LOUNGE",
            "heroTitle": "Flower bouquets, delivered",
            "heroSub": "Pick a bouquet, choose a size and delivery time, and order on a single page.",
            "shopNow": "Shop now",
            "explore": "Explore collections",
            "payingTitle": "Confirming your payment",
            "payingWait": "Your payment has left the bank and we are waiting for confirmation. Do not pay again — your receipt will appear here shortly.",
            "payingPaid": "Your payment arrived, and we are preparing your receipt.",
            "payingNote": "If this takes more than a minute, contact us with the time of payment.",
            "catsTitle": "Shop by category",
            "viewAll": "View all",
            "bestTitle": "Best sellers",
            "pickedTitle": "Our picks",
            "newTitle": "New arrivals",
            "picksTitle": "RIBBON picks",
            "bannerKicker": "OCCASIONS & GIFTS",
            "bannerTitle": "A bouquet for every occasion",
            "bannerSub": "Birthdays, graduations, engagements, or a simple thank-you. We prepare the bouquet with a hand-written card and deliver at the time you choose.",
            "bannerBtn": "Shop gifts",
            "aboutKicker": "ABOUT US",
            "reviewsTitle": "What customers say",
            "productReviews": "Product reviews",
            "reviewsCount": "Reviews: :n",
            "ratingOutOf": "Rated :avg out of 5",
            "verifiedPurchase": "Verified purchase",
            "storeReply": "Store reply",
            "starsLabel": ":n stars",
            "shopTitle": "All products",
            "shopSub": "Pick a bouquet, choose a size and delivery time, and order on a single page.",
            "all": "All",
            "noProducts": "No products here yet.",
            "noMatch": "No products match your search.",
            "noInCategory": "No products in this category.",
            "back": "← Back to products",
            "size": "Size",
            "add": "Add to cart",
            "added": "Added ✓",
            "soldOut": "Sold out",
            "soldOutTag": "Sold out",
            "notOrderable": "Not available to order right now",
            "removeSoldOut": "Remove sold-out items from your cart",
            "from": "from",
            "cartTitle": "Your cart",
            "cartEmpty": "Your cart is empty",
            "continueShopping": "Continue shopping",
            "remove": "Remove",
            "subtotal": "Subtotal",
            "toCheckout": "Checkout",
            "checkoutTitle": "Checkout",
            "s1": "Your details",
            "s2": "Delivery",
            "s3": "Recipient details",
            "s3card": "Gift card",
            "s4": "Payment",
            "fName": "Full name",
            "fPhone": "Phone number",
            "fArea": "Area",
            "fAddress": "Full address (area, street, house no.)",
            "delivery": "Deliver to address",
            "pickup": "Pick up in store",
            "pickupAddr": "Pick up in store",
            "pickupBranch": "Pickup branch",
            "pickupBranchChoose": "Choose a pickup branch",
            "fCard": "Message for the gift card (optional)",
            "cardHint": "Up to 500 characters",
            "forOther": "This order is a gift for someone else",
            "fRecipient": "Recipient name",
            "fRecipientPhone": "Recipient phone",
            "addCard": "Add a gift card",
            "cardAlign": "Text alignment",
            "alignRight": "Right",
            "alignCenter": "Center",
            "alignLeft": "Left",
            "cardWay": "How do you want the card?",
            "cardWayText": "I will write the message",
            "cardWayFile": "I will upload a file",
            "cardFile": "Attach a file",
            "cardFileHint": "Image or PDF · up to 5 MB",
            "cardFileWait": "Uploading…",
            "cardFileErr": "Could not upload the file",
            "cardPreview": "As it appears on the card",
            "payCod": "Cash on delivery",
            "payCodNote": "Pay when you receive it",
            "payBank": "Bank transfer",
            "payBankNote": "Account details shown to you",
            "payCard": "Pay by card",
            "payCardNote": "Visa or Mastercard",
            "viewReceipt": "View invoice",
            "bankNote": "After confirming, the bank details are shown to you. The order is prepared once the transfer is received.",
            "summary": "Order summary",
            "promo": "Promo code",
            "apply": "Apply",
            "shipping": "Delivery",
            "discount": "Discount",
            "tax": "VAT",
            "total": "Total",
            "free": "Free",
            "freeOver": "Free over :amount",
            "place": "Place order",
            "date": "Date",
            "slot": "Delivery time",
            "errReq": "Please complete the highlighted fields",
            "errEmpty": "Cart is empty",
            "errBusy": "Too many attempts — wait a minute and try again.",
            "errStale": "Your session expired — reload the page, then confirm your order.",
            "errServer": "We could not complete your order — try again, or contact us.",
            "closed": "The store is not taking online orders right now — contact us.",
            "priceChanged": "Your order total has changed",
            "agreeNew": "I agree — place the order",
            "keepBrowsing": "Go back",
            "thanks": "Thank you, your order is received",
            "orderNo": "Order no.",
            "bankDetails": "Bank account details",
            "pay": "Payment",
            "footShop": "Shop",
            "footContact": "Contact",
            "footHours": "Opening hours",
            "footPages": "Site",
            "navHome": "Home",
            "navShop": "Shop",
            "navAbout": "About",
            "navContact": "Contact",
            "allProducts": "All Products",
            "bestSellers": "Best Sellers",
            "shopOptions": "Browse the shop",
            "noBest": "No best sellers yet.",
            "aboutTitle": "About us",
            "contactTitle": "Contact us",
            "contactSub": "We reply during opening hours — pick whichever suits you.",
            "cPhone": "Phone",
            "cWhatsapp": "WhatsApp",
            "cEmail": "Email",
            "cAddress": "Address",
            "cHours": "Opening hours",
            "openMap": "Open in Maps",
            "callNow": "Call now",
            "waNow": "Message us on WhatsApp",
            "newsTitle": "Join our offers list",
            "qty": "Quantity",
            "upsellTitle": "Add to your order",
            "upsellChoose": "Choose an option for this add-on before adding to cart",
            "addCardMessage": "Add a gift card message",
            "cardMessageHint": "Write the message you want included with the order",
            "photos": "Product photos",
            "showPhoto": "Show photo :n of :total",
            "giftCardMessage": "Gift card message — optional",
            "cartCardMessage": "Card message:",
            "giftOrder": "This order is a gift",
            "occasionOptional": "Occasion — optional",
            "enterOccasion": "Enter the occasion",
            "hideSender": "Do not reveal my name to the recipient",
            "cardIdentityTitle": "Heads up: your card message may include your name or phone number, even though you chose to hide your name from the recipient.",
            "cardIdentityBody": "The recipient will read the card message exactly as you wrote it.",
            "cardIdentityAsk": "Would you like to edit the message or send it as it is?",
            "cardIdentityEdit": "Edit the message",
            "cardIdentitySend": "Send the message as it is",
            "cardIdentitySave": "Save the message",
            "cardFilePrivacy": "Reminder: you chose to hide your name from the recipient. Make sure the card file doesn't show your name or number — it will reach the recipient exactly as you uploaded it.",
            "giftAddressHint": "Enter the recipient's address in the Delivery section above.",
            "waFloat": "Chat with us on WhatsApp",
            "waFloatText": "Hello, I need help with my order from :store.",
            "waAskHome": "Hello, I have a question about :store.",
            "waAskShop": "Hello, I'm browsing :store's products and need some help.",
            "waAskCategory": "Hello, I'd like to ask about the :name section.",
            "waAskCollection": "Hello, I'd like to ask about the :name collection.",
            "waAskProduct": "Hello, I'd like to ask about this product: :name",
            "waAskSearch": "Hello, I searched for “:name” and would like some help.",
            "waAskCart": "Hello, I need help with my cart at :store.",
            "waAskPage": "Hello, I'd like to ask about the “:name” page.",
            "waAskCard": "Ask on WhatsApp",
            "productNote": "Product note (optional)",
            "productNotePh": "Write your note in English — e.g. No plastic wrapping",
            "cartProductNote": "Product note:",
            "orderNotes": "Order notes (optional)",
            "orderNotesPh": "Write your note in English — e.g. Please call before delivery",
            "noteEnglishOnly": "Please enter your note in English only.",
            "noteTooLong": "The note is longer than :max characters.",
            "upInc": "Increase quantity of :name",
            "upDec": "Decrease quantity of :name",
            "upQty": "Quantity of :name",
            "upTotal": "Total with add-ons",
            "cartLimitQty": "The most you can order of one item is :max — lower the quantity and add again.",
            "cartLimitLines": "Your cart can hold up to :max different items — check out or remove an item, then add again.",
            "addonsTitle": "Optional add-ons",
            "addonsHint": "Added once to this item, whatever its quantity.",
            "addonSoldOut": "Sold out",
            "lineTotal": "Item total",
            "cartAddons": "Add-ons:",
            "noInCollection": "No products in this collection yet.",
            "visualBar": "Shop collections",
            "pageHidden": "This page is hidden — your customers will not see it until you show it and publish.",
            "collectionHidden": "This collection is hidden — your customers will not see it until you show it and publish.",
            "quoting": "Updating the total…",
            "termsTitle": "Terms & Conditions",
            "termsAgree": "I have read and agree to the Terms & Conditions.",
            "termsMore": "Show the full terms",
            "termsLess": "Collapse the terms",
            "termsNeeded": "You must agree to the Terms & Conditions before placing your order.",
            "pickDay": "Choose a day",
            "pickSlot": "Choose a time",
            "when": "When",
            "noDays": "No times are available right now for this option — contact us."
        }
    },
    "RibbonUpsells": {
        "KEY": "store_ribbon_upsells"
    },
    "ShelfOrder": {
        "KEY": "store_shelf_order",
        "ALL": "all",
        "CATEGORIES": "categories",
        "MAX": 1000,
        "RAW_MAX": 200000
    },
    "ShopClock": {
        "DAYS": {
            "ar": [
                "الأحد",
                "الاثنين",
                "الثلاثاء",
                "الأربعاء",
                "الخميس",
                "الجمعة",
                "السبت"
            ],
            "en": [
                "Sunday",
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday"
            ]
        },
        "MONTHS": {
            "ar": {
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
            "en": {
                "1": "January",
                "2": "February",
                "3": "March",
                "4": "April",
                "5": "May",
                "6": "June",
                "7": "July",
                "8": "August",
                "9": "September",
                "10": "October",
                "11": "November",
                "12": "December"
            }
        }
    },
    "SiteAttention": {
        "NAMES": 5
    },
    "StoreBranches": {
        "DEFAULT": "store_branch_id",
        "CHOICE": "store_pickup_branch_choice",
        "FIELD": "pickup_branch"
    },
    "StoreCollections": {
        "KEY": "store_collections",
        "QUERY": "collection",
        "MAX": 20,
        "MAX_PRODUCTS": 60,
        "TITLE_MAX": 60,
        "DESC_MAX": 300,
        "SLUG": "/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/",
        "RAW_MAX": 60000
    },
    "StoreContent": {
        "VERSIONED": [
            "store_headline",
            "store_about",
            "store_about_en",
            "store_tagline",
            "store_tagline_en",
            "store_hero_title",
            "store_hero_title_en",
            "store_hero_sub",
            "store_hero_sub_en",
            "store_hero_image",
            "store_banner_image",
            "store_about_image",
            "store_featured",
            "store_sections",
            "store_pages",
            "store_new_arrivals_mode",
            "store_new_arrivals",
            "store_shelf_order",
            "store_block_on",
            "store_block_title",
            "store_block_text",
            "store_block_image",
            "store_block_cta",
            "store_block_href",
            "store_block_title_en",
            "store_block_text_en",
            "store_block_cta_en",
            "store_picks",
            "store_picks_title",
            "store_picks_title_en",
            "store_ribbon_upsells",
            "store_announcement_ar",
            "store_announcement_en",
            "store_announcement_align",
            "store_shop_nav_categories",
            "store_collections",
            "store_visual_bar",
            "store_shop_row",
            "store_menu",
            "store_custom_pages",
            "store_catalog_fit",
            "store_hero_image_fit",
            "store_banner_image_fit",
            "store_block_image_fit",
            "store_footer"
        ],
        "READ_ONLY": [
            "store_theme"
        ],
        "RETIRED": [
            "store_seo_title",
            "store_seo_desc",
            "store_seo_title_en",
            "store_seo_desc_en"
        ]
    },
    "StoreCustomPages": {
        "KEY": "store_custom_pages",
        "PATH": "page",
        "MAX": 12,
        "BLOCKS": [
            "heading",
            "text",
            "image",
            "gallery",
            "textimage",
            "products",
            "collection",
            "button",
            "promo"
        ],
        "KINDS": {
            "text": [
                "heading",
                "text",
                "button"
            ],
            "images": [
                "image",
                "gallery",
                "button"
            ],
            "textimage": [
                "image",
                "textimage",
                "button"
            ],
            "products": [
                "heading",
                "text",
                "products",
                "collection",
                "button"
            ],
            "mixed": [
                "heading",
                "text",
                "image",
                "gallery",
                "textimage",
                "products",
                "collection",
                "button",
                "promo"
            ]
        },
        "LEGACY_KIND": "textimage",
        "LAYOUTS": [
            "side",
            "top"
        ],
        "MAX_BLOCKS": 20,
        "MAX_GALLERY": 12,
        "MAX_PRODUCTS": 40,
        "COLLECTION_SHOWN": 12,
        "TITLE_MAX": 80,
        "INTRO_MAX": 800,
        "HEADING_MAX": 120,
        "SECTION_TITLE_MAX": 80,
        "BODY_MAX": 2000,
        "CTA_MAX": 30,
        "RAW_MAX": 300000
    },
    "StoreFooter": {
        "KEY": "store_footer",
        "COLUMNS": [
            "pages",
            "shop",
            "contact"
        ],
        "CONTACT": [
            "phone",
            "whatsapp",
            "email",
            "address",
            "hours"
        ],
        "MAX_TEXT": 2,
        "TITLE_MAX": 40,
        "BODY_MAX": 400,
        "COPYRIGHT_MAX": 80,
        "RAW_MAX": 8000,
        "TEXT_ID": "/^[a-z0-9]{1,16}$/",
        "LINK_KEY": "/^(?:home|shop|about|contact|link-[a-z0-9]{1,16})$/"
    },
    "StoreHeader": {
        "ANNOUNCEMENT_AR": "store_announcement_ar",
        "ANNOUNCEMENT_EN": "store_announcement_en",
        "ALIGN": "store_announcement_align",
        "SHORTCUTS": "store_shop_nav_categories",
        "ALIGNS": [
            "left",
            "center",
            "right"
        ],
        "DEFAULT_ALIGN": "center",
        "MAX_SHORTCUTS": 6,
        "ROW": "store_shop_row",
        "VIEW_BEST": "best",
        "ANNOUNCEMENT_MAX": 140
    },
    "StoreImageUpload": {
        "MAX_BYTES": 10485760,
        "MAX_SIDE": 2560,
        "MAX_PIXELS": 50000000,
        "QUALITY": 88,
        "TYPES": {
            "2": "jpg",
            "3": "png",
            "18": "webp",
            "1": "gif",
            "19": "avif"
        },
        "HEIF_BRANDS": [
            "heic",
            "heix",
            "hevc",
            "hevx",
            "heim",
            "heis",
            "hevm",
            "hevs",
            "mif1",
            "msf1"
        ]
    },
    "StoreLegal": {
        "PRIVACY": "privacy",
        "DELETION": "deletion",
        "TERMS": "terms",
        "KINDS": [
            "privacy",
            "deletion",
            "terms"
        ],
        "PATHS": {
            "privacy": "privacy-policy",
            "deletion": "data-deletion",
            "terms": "terms"
        },
        "LEGAL_NAME": "store_legal_name",
        "LEGAL_EMAIL": "store_legal_email",
        "TERMS_PUBLIC": "store_terms_public",
        "MAX": 30000
    },
    "StoreMedia": {
        "FILE": "/^[A-Za-z0-9][A-Za-z0-9._-]{0,190}$/",
        "CONTAIN": "contain",
        "COVER": "cover",
        "FITS": [
            "contain",
            "cover"
        ],
        "HERO": [
            [
                1280,
                0,
                591
            ],
            [
                759,
                48,
                -24
            ],
            [
                348,
                100,
                -48
            ],
            [
                0,
                0,
                300
            ]
        ],
        "BANNER": [
            [
                1280,
                0,
                549
            ],
            [
                740,
                46,
                -40
            ],
            [
                601,
                92,
                -48
            ],
            [
                0,
                100,
                -96
            ]
        ],
        "BLOCK": [
            [
                1280,
                0,
                596
            ],
            [
                728,
                50,
                -44
            ],
            [
                0,
                100,
                -48
            ]
        ],
        "ABOUT": [
            [
                1280,
                0,
                591
            ],
            [
                717,
                48,
                -24
            ],
            [
                0,
                100,
                -48
            ]
        ],
        "WIDE": [
            [
                1280,
                0,
                1232
            ],
            [
                0,
                100,
                -48
            ]
        ],
        "GALLERY": [
            [
                1280,
                0,
                296
            ],
            [
                1136,
                25,
                -24
            ],
            [
                860,
                33.34,
                -26.66
            ],
            [
                584,
                50,
                -32
            ],
            [
                0,
                100,
                -48
            ]
        ],
        "SECTION": [
            [
                1280,
                0,
                592
            ],
            [
                1200,
                50,
                -48
            ],
            [
                717,
                48,
                -24
            ],
            [
                0,
                100,
                -48
            ]
        ],
        "PROMO": [
            [
                1280,
                0,
                548
            ],
            [
                1200,
                50,
                -92
            ],
            [
                1000,
                46,
                -44
            ],
            [
                737,
                44,
                -24
            ],
            [
                601,
                92,
                -48
            ],
            [
                0,
                100,
                -96
            ]
        ]
    },
    "StoreNav": {
        "HOME": "home",
        "SHOP": "shop",
        "ABOUT": "about",
        "CONTACT": "contact",
        "ALL": [
            "home",
            "shop",
            "about",
            "contact"
        ],
        "OPTIONAL": [
            "about",
            "contact"
        ],
        "NONE": "none",
        "MENU": "store_menu",
        "MAX_LINKS": 10,
        "LINK_TITLE_MAX": 30,
        "LINK_ID": "/^[a-z0-9]{1,16}$/",
        "MENU_RAW_MAX": 8000,
        "PATHS": {
            "home": "/",
            "shop": "/shop",
            "about": "/about",
            "contact": "/contact"
        },
        "LABELS": {
            "home": "navHome",
            "shop": "navShop",
            "about": "navAbout",
            "contact": "navContact"
        }
    },
    "StorePage": {
        "DEFAULT_ORDER": [
            "cats",
            "best",
            "new",
            "banner",
            "block",
            "about",
            "reviews"
        ],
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
        "HIDDEN": "!",
        "MAX_FEATURED": 4,
        "NEW_ARRIVALS": 4,
        "NEW_AUTO": "auto",
        "NEW_MANUAL": "manual"
    },
    "StoreSeo": {
        "KEYS": [
            "store_seo_title",
            "store_seo_desc",
            "store_seo_title_en",
            "store_seo_desc_en",
            "store_seo_index"
        ],
        "SAVED_AT": "store_seo_saved_at",
        "PRIVATE_PAGES": [
            "cart",
            "checkout",
            "done",
            "paying"
        ],
        "TITLE_MAX": 70,
        "DESC_MAX": 170
    },
    "StoreTarget": {
        "TYPES": [
            "home",
            "shop",
            "best",
            "about",
            "contact",
            "collection",
            "category",
            "product",
            "page"
        ],
        "URL": "url",
        "LINKS": [
            "home",
            "shop",
            "best",
            "about",
            "contact",
            "collection",
            "category",
            "product",
            "page",
            "url"
        ],
        "URL_MAX": 300,
        "BY_SLUG": [
            "collection",
            "page"
        ],
        "BY_ID": [
            "category",
            "product"
        ]
    },
    "StoreTerms": {
        "ON": "store_terms_on",
        "TEXT": "store_terms",
        "TEXT_EN": "store_terms_en",
        "MAX": 20000,
        "FIELD": "terms",
        "VERSION": "terms_version",
        "ACCEPT": "terms_accept",
        "STAMP": "_terms"
    },
    "StoreVisualBar": {
        "KEY": "store_visual_bar",
        "MAX_CARDS": 12,
        "TITLE_MAX": 40,
        "SUB_MAX": 80,
        "CTA_MAX": 24,
        "ON_HOME": "home",
        "ON_BROWSE": "browse",
        "PAGES": [
            "home",
            "browse"
        ],
        "BROWSING": [
            "home",
            "shop",
            "p",
            "about",
            "contact",
            "page"
        ],
        "TARGETS": [
            "home",
            "shop",
            "best",
            "about",
            "contact",
            "collection",
            "category",
            "product",
            "page"
        ],
        "RAW_MAX": 30000
    },
    "StoreWhatsapp": {
        "PRIVATE": [
            "cart",
            "checkout",
            "done",
            "paying"
        ],
        "KEEP": [
            "cat",
            "q",
            "view",
            "collection"
        ],
        "OPTION": "__OPTION__"
    },
    "ThankYouPage": {
        "FIELDS": {
            "title": "thanks",
            "message": null,
            "receipt": "viewReceipt",
            "continue": "continueShopping"
        }
    },
    "ThemePublisher": {
        "SCHEMA": 1
    },
    "WebCheckout": {
        "MAX_LINES": 40,
        "MAX_QTY": 50,
        "MAX_ADDONS": 20,
        "MAX_ADDON_QTY": 20,
        "PAY_COD": "cod",
        "PAY_TRANSFER": "transfer",
        "PAY_CARD": "card",
        "SLOT": "_slot",
        "BRANCH": "_branch",
        "BOUTIQUE_PRICES": "_boutique_prices",
        "MAX_DAYS_AHEAD": 60
    },
    "WebsiteSoldOut": {
        "AVAILABLE": "available",
        "SOLD_OUT": "sold_out",
        "HIDDEN": "hidden",
        "STATUSES": [
            "available",
            "sold_out",
            "hidden"
        ]
    },
    "SiteBlueprints": {
        "STORE": "store",
        "CATALOG": "catalog",
        "PROFILE": "profile",
        "GOALS": {
            "store": {
                "label": "بيع المنتجات",
                "hint": "متجرٌ كامل: منتجات وسلّة وطلبٌ ودفع",
                "icon": "shopping-bag"
            },
            "catalog": {
                "label": "عرض المنتجات بلا طلب",
                "hint": "يرى الزائر منتجاتك وأسعارك ويطلب عبر واتساب",
                "icon": "layout-grid"
            },
            "profile": {
                "label": "موقع تعريفي",
                "hint": "من نحن وماذا نقدّم وأين نحن — بلا متجر",
                "icon": "building-2"
            }
        },
        "PAGES": {
            "store": [
                {
                    "key": "home",
                    "title": "الرئيسية",
                    "slug": "/",
                    "home": true,
                    "removable": false,
                    "sections": [
                        "hero",
                        "categories",
                        "featured_products",
                        "promo",
                        "best_sellers",
                        "benefits",
                        "testimonials"
                    ]
                },
                {
                    "key": "shop",
                    "title": "المتجر",
                    "slug": "/shop",
                    "removable": false,
                    "sections": [
                        "product_catalog"
                    ]
                },
                {
                    "key": "about",
                    "title": "من نحن",
                    "slug": "/about",
                    "sections": [
                        "image_text",
                        "stats"
                    ]
                },
                {
                    "key": "contact",
                    "title": "تواصل معنا",
                    "slug": "/contact",
                    "sections": [
                        "contact",
                        "map",
                        "social"
                    ]
                }
            ],
            "catalog": [
                {
                    "key": "home",
                    "title": "الرئيسية",
                    "slug": "/",
                    "home": true,
                    "removable": false,
                    "sections": [
                        "hero",
                        "categories",
                        "featured_products",
                        "benefits",
                        "testimonials"
                    ]
                },
                {
                    "key": "shop",
                    "title": "المنتجات",
                    "slug": "/shop",
                    "removable": false,
                    "sections": [
                        "product_catalog"
                    ]
                },
                {
                    "key": "about",
                    "title": "من نحن",
                    "slug": "/about",
                    "sections": [
                        "image_text"
                    ]
                },
                {
                    "key": "contact",
                    "title": "تواصل معنا",
                    "slug": "/contact",
                    "sections": [
                        "contact",
                        "map",
                        "social"
                    ]
                }
            ],
            "profile": [
                {
                    "key": "home",
                    "title": "الرئيسية",
                    "slug": "/",
                    "home": true,
                    "removable": false,
                    "sections": [
                        "hero",
                        "image_text",
                        "benefits",
                        "gallery",
                        "testimonials"
                    ]
                },
                {
                    "key": "about",
                    "title": "من نحن",
                    "slug": "/about",
                    "sections": [
                        "image_text",
                        "stats"
                    ]
                },
                {
                    "key": "contact",
                    "title": "تواصل معنا",
                    "slug": "/contact",
                    "sections": [
                        "contact",
                        "map",
                        "social"
                    ]
                }
            ]
        },
        "PAGE_TEMPLATES": {
            "blank": {
                "label": "صفحة فارغة",
                "hint": "ابدأ بما تشاء",
                "sections": []
            },
            "about": {
                "label": "من نحن",
                "hint": "قصّة النشاط وأرقامه",
                "sections": [
                    "image_text",
                    "stats",
                    "benefits"
                ]
            },
            "contact": {
                "label": "تواصل معنا",
                "hint": "الهاتف والعنوان والخريطة",
                "sections": [
                    "contact",
                    "map",
                    "social"
                ]
            },
            "faq": {
                "label": "أسئلة شائعة",
                "hint": "ما يسأله الزبائن كلّ يوم",
                "sections": [
                    "faq",
                    "contact"
                ]
            },
            "privacy": {
                "label": "سياسة الخصوصية",
                "hint": "صفحةٌ نصّية تكتب فيها سياستك",
                "sections": [
                    "image_text"
                ]
            },
            "terms": {
                "label": "الشروط والأحكام",
                "hint": "صفحةٌ نصّية تكتب فيها شروطك",
                "sections": [
                    "image_text"
                ]
            },
            "landing": {
                "label": "صفحة عرض",
                "hint": "لحملةٍ أو منتجٍ بعينه",
                "sections": [
                    "hero",
                    "featured_products",
                    "benefits",
                    "contact"
                ]
            }
        }
    },
    "SiteCommerce": {
        "CHANNEL_WHATSAPP": "whatsapp",
        "CHANNEL_NONE": "none",
        "ONLINE_CAPABLE": [
            "بطاقة"
        ]
    },
    "SiteContent": {
        "MAX_ITEMS": 40
    },
    "SiteDomains": {
        "PLATFORM": "platform",
        "CUSTOM": "custom",
        "PENDING": "pending",
        "VERIFYING": "verifying",
        "ACTIVE": "active",
        "FAILED": "failed"
    },
    "SiteLayout": {
        "ALLOWED": {
            "width": [
                "normal",
                "narrow",
                "wide",
                "full"
            ],
            "density": [
                "balanced",
                "compact",
                "spacious"
            ],
            "scale": [
                "balanced",
                "compact",
                "editorial",
                "display",
                "precise"
            ],
            "heading": [
                "center",
                "start",
                "editorial"
            ],
            "header": [
                "minimal",
                "centered",
                "commerce",
                "editorial"
            ],
            "hero": [
                "classic",
                "centered",
                "split",
                "editorial",
                "showcase"
            ],
            "card": [
                "plain",
                "soft",
                "commerce",
                "editorial",
                "bare"
            ],
            "grid": [
                "classic",
                "dense",
                "large",
                "editorial"
            ],
            "ratio": [
                "square",
                "portrait",
                "landscape"
            ],
            "categories": [
                "cards",
                "pills",
                "covers",
                "tiles",
                "list"
            ],
            "footer": [
                "columns",
                "minimal",
                "brand",
                "split"
            ],
            "surface_style": [
                "bordered",
                "flat",
                "raised"
            ]
        },
        "LABELS": {
            "width": {
                "label": "عرض المحتوى",
                "options": {
                    "normal": "متوسط",
                    "narrow": "ضيّق",
                    "wide": "واسع",
                    "full": "ملء الشاشة"
                }
            },
            "density": {
                "label": "شكل الموقع",
                "options": {
                    "balanced": "متوازن",
                    "compact": "متراصّ",
                    "spacious": "فسيح"
                }
            },
            "scale": {
                "label": "شخصية العناوين",
                "options": {
                    "balanced": "متوازن",
                    "compact": "عمليّ",
                    "editorial": "فخم — خفيفٌ وكبير",
                    "display": "جريء — ثقيلٌ ومضموم",
                    "precise": "دقيق — صغيرٌ ونظيف"
                }
            },
            "heading": {
                "label": "عناوين الأقسام",
                "options": {
                    "center": "في الوسط",
                    "start": "من الحافّة",
                    "editorial": "بخطٍّ فوقها"
                }
            },
            "header": {
                "label": "الترويسة",
                "options": {
                    "minimal": "بسيطة",
                    "centered": "الشعار في الوسط",
                    "commerce": "متجر — بحثٌ وشريط أقسام",
                    "editorial": "واسعة وهادئة"
                }
            },
            "hero": {
                "label": "الواجهة",
                "options": {
                    "classic": "صورة خلفية",
                    "centered": "نصّ في الوسط",
                    "split": "نصّ وصورة",
                    "editorial": "صورة ملء العرض",
                    "showcase": "لوحة عرض"
                }
            },
            "card": {
                "label": "شكل المنتجات",
                "options": {
                    "plain": "بسيط",
                    "soft": "بطاقات ناعمة",
                    "commerce": "بطاقات متجر",
                    "editorial": "صور كبيرة",
                    "bare": "بلا إطار"
                }
            },
            "grid": {
                "label": "شبكة المنتجات",
                "options": {
                    "classic": "عادية",
                    "dense": "كثيفة",
                    "large": "كبيرة",
                    "editorial": "متفاوتة"
                }
            },
            "ratio": {
                "label": "نسبة صور المنتجات",
                "options": {
                    "square": "مربّعة",
                    "portrait": "طوليّة",
                    "landscape": "عرضيّة"
                }
            },
            "categories": {
                "label": "شكل التصنيفات",
                "options": {
                    "cards": "بطاقات",
                    "pills": "أزرار",
                    "covers": "أغلفة",
                    "tiles": "بلاطات كبيرة",
                    "list": "قائمة"
                }
            },
            "footer": {
                "label": "التذييل",
                "options": {
                    "columns": "أعمدة",
                    "minimal": "نحيف",
                    "brand": "العلامة أوّلًا",
                    "split": "مشطور"
                }
            },
            "surface_style": {
                "label": "حدود البطاقات",
                "options": {
                    "bordered": "حدٌّ رفيع",
                    "flat": "بلا حدود",
                    "raised": "ظلّ خفيف"
                }
            }
        },
        "PRIMARY": [
            "density",
            "card",
            "ratio"
        ],
        "ADVANCED": [
            "width",
            "scale",
            "heading",
            "header",
            "hero",
            "grid",
            "categories",
            "footer",
            "surface_style"
        ]
    },
    "SiteNav": {
        "PAGE": "page",
        "EXTERNAL": "external",
        "TYPES": [
            "page",
            "external"
        ]
    },
    "SitePreview": {
        "MAX": 24,
        "CATALOG_MAX": 200
    },
    "SitePublication": {
        "SCHEMA": 3,
        "CONTRACT": [
            "schema_version",
            "name",
            "goal",
            "template",
            "theme",
            "layout",
            "tokens",
            "seo",
            "commerce",
            "maintenance",
            "maintenance_message",
            "globals",
            "pages"
        ]
    },
    "SitePublished": {
        "NOT_FOUND": "not_found",
        "NOT_PUBLISHED": "not_published",
        "MAINTENANCE": "maintenance",
        "OK": "ok"
    },
    "SiteSections": {
        "HEADER": "header",
        "FOOTER": "footer",
        "SLOTS": [
            "header",
            "footer"
        ],
        "GROUPS": [
            "محتوى",
            "التجارة",
            "التواصل"
        ],
        "SOURCES": [
            "products",
            "categories",
            "reviews"
        ],
        "CATALOGUE": {
            "header": {
                "label": "الترويسة",
                "hint": "الشعار والقائمة وما يصل إليه الزائر من أعلى كلّ صفحة",
                "group": "محتوى",
                "slot": true,
                "fields": {
                    "preset": {
                        "label": "شكل الترويسة",
                        "type": "layout",
                        "family": "header",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "minimal",
                                "بسيط — شعار وقائمة"
                            ],
                            [
                                "centered",
                                "الشعار في الوسط"
                            ],
                            [
                                "commerce",
                                "متجر — بحثٌ وشريط أقسام"
                            ],
                            [
                                "editorial",
                                "واسع وهادئ"
                            ]
                        ]
                    },
                    "show_search": {
                        "label": "إظهار البحث",
                        "type": "toggle",
                        "default": false,
                        "goals": [
                            "store",
                            "catalog"
                        ]
                    },
                    "show_cart": {
                        "label": "إظهار السلّة",
                        "type": "toggle",
                        "default": true,
                        "goals": [
                            "store"
                        ]
                    },
                    "show_whatsapp": {
                        "label": "زر واتساب",
                        "type": "toggle",
                        "default": true
                    },
                    "sticky": {
                        "label": "تثبيتها عند التمرير",
                        "type": "toggle",
                        "default": true,
                        "advanced": true
                    },
                    "links": {
                        "label": "روابط القائمة",
                        "type": "list",
                        "default": [],
                        "hint": "تُملأ من صفحاتك — أضف أو احذف ما تشاء",
                        "item": {
                            "label": {
                                "label": "الاسم",
                                "type": "text",
                                "default": ""
                            },
                            "href": {
                                "label": "الوجهة",
                                "type": "link",
                                "default": "/"
                            },
                            "type": {
                                "label": "نوع الوجهة",
                                "type": "select",
                                "default": "",
                                "hidden": true,
                                "options": [
                                    [
                                        "page",
                                        "صفحة في موقعك"
                                    ],
                                    [
                                        "external",
                                        "رابط تكتبه"
                                    ]
                                ]
                            },
                            "page_id": {
                                "label": "الصفحة",
                                "type": "number",
                                "default": 0,
                                "hidden": true,
                                "min": 0,
                                "max": 2147483647
                            }
                        }
                    }
                }
            },
            "footer": {
                "label": "التذييل",
                "hint": "نبذةٌ وروابطُ ومعلومات التواصل وحقوق النشر",
                "group": "محتوى",
                "slot": true,
                "fields": {
                    "about": {
                        "label": "نبذة قصيرة",
                        "type": "textarea",
                        "default": "",
                        "max": 400
                    },
                    "show_contact": {
                        "label": "معلومات التواصل",
                        "type": "toggle",
                        "default": true
                    },
                    "show_social": {
                        "label": "حسابات التواصل",
                        "type": "toggle",
                        "default": true
                    },
                    "show_payments": {
                        "label": "طرق الدفع",
                        "type": "toggle",
                        "default": true,
                        "goals": [
                            "store"
                        ]
                    },
                    "copyright": {
                        "label": "حقوق النشر",
                        "type": "text",
                        "default": "",
                        "max": 160
                    },
                    "links": {
                        "label": "روابط",
                        "type": "list",
                        "default": [],
                        "item": {
                            "label": {
                                "label": "الاسم",
                                "type": "text",
                                "default": ""
                            },
                            "href": {
                                "label": "الوجهة",
                                "type": "link",
                                "default": "/"
                            },
                            "type": {
                                "label": "نوع الوجهة",
                                "type": "select",
                                "default": "",
                                "hidden": true,
                                "options": [
                                    [
                                        "page",
                                        "صفحة في موقعك"
                                    ],
                                    [
                                        "external",
                                        "رابط تكتبه"
                                    ]
                                ]
                            },
                            "page_id": {
                                "label": "الصفحة",
                                "type": "number",
                                "default": 0,
                                "hidden": true,
                                "min": 0,
                                "max": 2147483647
                            }
                        }
                    }
                }
            },
            "hero": {
                "label": "الواجهة الرئيسية",
                "hint": "أوّل ما يراه الزائر: جملةٌ تقول من أنت وزرٌّ يقول ماذا يفعل",
                "group": "محتوى",
                "unique": true,
                "fields": {
                    "layout": {
                        "label": "التخطيط",
                        "type": "layout",
                        "family": "hero",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "classic",
                                "صورة خلفية"
                            ],
                            [
                                "centered",
                                "نصّ في الوسط"
                            ],
                            [
                                "split",
                                "نصّ وصورة"
                            ],
                            [
                                "editorial",
                                "صورة ملء العرض"
                            ],
                            [
                                "showcase",
                                "لوحة عرض"
                            ]
                        ]
                    },
                    "eyebrow": {
                        "label": "سطر فوق العنوان",
                        "type": "text",
                        "default": "",
                        "max": 40,
                        "hint": "كلمتان تسمّيان المناسبة أو المجموعة — اتركه فارغًا إن لم تحتجه"
                    },
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "subtitle": {
                        "label": "الجملة تحته",
                        "type": "textarea",
                        "default": "",
                        "max": 300
                    },
                    "image": {
                        "label": "صورة الخلفية",
                        "type": "image",
                        "default": ""
                    },
                    "cta_label": {
                        "label": "نصّ الزر",
                        "type": "text",
                        "default": "",
                        "max": 40
                    },
                    "cta_href": {
                        "label": "وجهة الزر",
                        "type": "link",
                        "default": "/"
                    },
                    "align": {
                        "label": "المحاذاة",
                        "type": "select",
                        "default": "center",
                        "advanced": true,
                        "options": [
                            [
                                "start",
                                "إلى اليمين"
                            ],
                            [
                                "center",
                                "في الوسط"
                            ],
                            [
                                "end",
                                "إلى اليسار"
                            ]
                        ]
                    },
                    "height": {
                        "label": "الارتفاع",
                        "type": "select",
                        "default": "medium",
                        "advanced": true,
                        "options": [
                            [
                                "small",
                                "قصير"
                            ],
                            [
                                "medium",
                                "متوسط"
                            ],
                            [
                                "large",
                                "ملء الشاشة"
                            ]
                        ]
                    },
                    "overlay": {
                        "label": "تعتيم الصورة",
                        "type": "select",
                        "default": "medium",
                        "advanced": true,
                        "options": [
                            [
                                "none",
                                "بلا"
                            ],
                            [
                                "light",
                                "خفيف"
                            ],
                            [
                                "medium",
                                "متوسط"
                            ],
                            [
                                "strong",
                                "قويّ"
                            ]
                        ]
                    }
                }
            },
            "image_text": {
                "label": "صورة ونصّ",
                "hint": "فقرةٌ إلى جانب صورة — للتعريف بالنشاط أو بخدمةٍ منه",
                "group": "محتوى",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "body": {
                        "label": "النصّ",
                        "type": "textarea",
                        "default": "",
                        "max": 1500
                    },
                    "image": {
                        "label": "الصورة",
                        "type": "image",
                        "default": ""
                    },
                    "cta_label": {
                        "label": "نصّ الزر",
                        "type": "text",
                        "default": "",
                        "max": 40
                    },
                    "cta_href": {
                        "label": "وجهة الزر",
                        "type": "link",
                        "default": ""
                    },
                    "side": {
                        "label": "موضع الصورة",
                        "type": "select",
                        "default": "start",
                        "advanced": true,
                        "options": [
                            [
                                "start",
                                "يمين النصّ"
                            ],
                            [
                                "end",
                                "يسار النصّ"
                            ]
                        ]
                    }
                }
            },
            "banner": {
                "label": "شريط إعلاني",
                "hint": "سطرٌ عريض لعرضٍ أو إعلانٍ مؤقّت",
                "group": "محتوى",
                "fields": {
                    "text": {
                        "label": "النصّ",
                        "type": "text",
                        "default": "",
                        "max": 160
                    },
                    "cta_label": {
                        "label": "نصّ الزر",
                        "type": "text",
                        "default": "",
                        "max": 40
                    },
                    "cta_href": {
                        "label": "وجهة الزر",
                        "type": "link",
                        "default": ""
                    },
                    "tone": {
                        "label": "اللون",
                        "type": "select",
                        "default": "primary",
                        "advanced": true,
                        "options": [
                            [
                                "primary",
                                "اللون الأساسي"
                            ],
                            [
                                "dark",
                                "داكن"
                            ],
                            [
                                "soft",
                                "فاتح"
                            ]
                        ]
                    }
                }
            },
            "gallery": {
                "label": "معرض صور",
                "hint": "صورٌ من المحلّ أو من أعمالك",
                "group": "محتوى",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "images": {
                        "label": "الصور",
                        "type": "list",
                        "default": [],
                        "item": {
                            "src": {
                                "label": "الصورة",
                                "type": "image",
                                "default": ""
                            },
                            "alt": {
                                "label": "وصفها",
                                "type": "text",
                                "default": "",
                                "hint": "يُقرأ لمن لا يرى الصورة، ويقرؤه غوغل"
                            }
                        }
                    },
                    "columns": {
                        "label": "عدد الأعمدة",
                        "type": "select",
                        "default": "3",
                        "advanced": true,
                        "options": [
                            [
                                "2",
                                "اثنان"
                            ],
                            [
                                "3",
                                "ثلاثة"
                            ],
                            [
                                "4",
                                "أربعة"
                            ]
                        ]
                    }
                }
            },
            "video": {
                "label": "فيديو",
                "hint": "مقطعٌ من يوتيوب أو غيره",
                "group": "محتوى",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "url": {
                        "label": "رابط الفيديو",
                        "type": "link",
                        "default": ""
                    }
                }
            },
            "faq": {
                "label": "أسئلة شائعة",
                "hint": "أسئلةٌ يسألها الزبائن — تختصر رسائل واتساب",
                "group": "محتوى",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "أسئلة شائعة",
                        "max": 120
                    },
                    "items": {
                        "label": "الأسئلة",
                        "type": "list",
                        "default": [],
                        "item": {
                            "q": {
                                "label": "السؤال",
                                "type": "text",
                                "default": "",
                                "max": 200
                            },
                            "a": {
                                "label": "الجواب",
                                "type": "textarea",
                                "default": "",
                                "max": 1000
                            }
                        }
                    }
                }
            },
            "stats": {
                "label": "أرقام",
                "hint": "ثلاثةُ أرقامٍ تقول خبرتك — سنواتٌ، زبائن، طلبات",
                "group": "محتوى",
                "fields": {
                    "items": {
                        "label": "الأرقام",
                        "type": "list",
                        "default": [],
                        "item": {
                            "value": {
                                "label": "الرقم",
                                "type": "text",
                                "default": "",
                                "max": 20
                            },
                            "label": {
                                "label": "ماذا يعني",
                                "type": "text",
                                "default": "",
                                "max": 60
                            }
                        }
                    }
                }
            },
            "benefits": {
                "label": "لماذا نحن",
                "hint": "ثلاثُ مزايا — توصيلٌ سريع، ضمان، دفعٌ آمن",
                "group": "محتوى",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "items": {
                        "label": "المزايا",
                        "type": "list",
                        "default": [],
                        "item": {
                            "icon": {
                                "label": "الأيقونة",
                                "type": "text",
                                "default": "check",
                                "advanced": true
                            },
                            "title": {
                                "label": "العنوان",
                                "type": "text",
                                "default": "",
                                "max": 60
                            },
                            "text": {
                                "label": "الشرح",
                                "type": "text",
                                "default": "",
                                "max": 160
                            }
                        }
                    }
                }
            },
            "testimonials": {
                "label": "آراء العملاء",
                "hint": "التقييمات المنشورة في نظامك — تُقرأ من مكانها ولا تُكتب هنا",
                "group": "محتوى",
                "source": "reviews",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "ماذا يقول عملاؤنا",
                        "max": 120
                    },
                    "limit": {
                        "label": "كم رأيًا يظهر",
                        "type": "number",
                        "default": 6,
                        "min": 1,
                        "max": 24
                    },
                    "min_rating": {
                        "label": "أقلّ تقييم يُعرض",
                        "type": "select",
                        "default": "4",
                        "advanced": true,
                        "options": [
                            [
                                "3",
                                "ثلاث نجوم فأكثر"
                            ],
                            [
                                "4",
                                "أربع نجوم فأكثر"
                            ],
                            [
                                "5",
                                "خمس نجوم فقط"
                            ]
                        ]
                    }
                }
            },
            "featured_products": {
                "label": "منتجات مختارة",
                "hint": "منتجاتٌ تختارها بنفسك لتظهر في الواجهة",
                "group": "التجارة",
                "goals": [
                    "store",
                    "catalog"
                ],
                "source": "products",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "منتجات مختارة",
                        "max": 120
                    },
                    "layout": {
                        "label": "شكل الشبكة",
                        "type": "layout",
                        "family": "grid",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "classic",
                                "عادية"
                            ],
                            [
                                "dense",
                                "كثيفة"
                            ],
                            [
                                "large",
                                "بطاقات كبيرة"
                            ],
                            [
                                "editorial",
                                "متفاوتة"
                            ]
                        ]
                    },
                    "eyebrow": {
                        "label": "سطر فوق العنوان",
                        "type": "text",
                        "default": "",
                        "max": 40,
                        "advanced": true
                    },
                    "product_ids": {
                        "label": "المنتجات",
                        "type": "products",
                        "default": [],
                        "hint": "اتركها فارغة ليعرض أحدث منتجاتك تلقائيًّا"
                    },
                    "limit": {
                        "label": "كم منتجًا يظهر",
                        "type": "number",
                        "default": 8,
                        "min": 2,
                        "max": 24
                    },
                    "columns": {
                        "label": "عدد الأعمدة",
                        "type": "select",
                        "default": "4",
                        "advanced": true,
                        "options": [
                            [
                                "2",
                                "اثنان"
                            ],
                            [
                                "3",
                                "ثلاثة"
                            ],
                            [
                                "4",
                                "أربعة"
                            ]
                        ]
                    }
                }
            },
            "latest_products": {
                "label": "أحدث المنتجات",
                "hint": "يتحدّث وحده كلّما أضفت منتجًا",
                "group": "التجارة",
                "goals": [
                    "store",
                    "catalog"
                ],
                "source": "products",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "وصل حديثًا",
                        "max": 120
                    },
                    "layout": {
                        "label": "شكل الشبكة",
                        "type": "layout",
                        "family": "grid",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "classic",
                                "عادية"
                            ],
                            [
                                "dense",
                                "كثيفة"
                            ],
                            [
                                "large",
                                "بطاقات كبيرة"
                            ],
                            [
                                "editorial",
                                "متفاوتة"
                            ]
                        ]
                    },
                    "eyebrow": {
                        "label": "سطر فوق العنوان",
                        "type": "text",
                        "default": "",
                        "max": 40,
                        "advanced": true
                    },
                    "limit": {
                        "label": "كم منتجًا يظهر",
                        "type": "number",
                        "default": 8,
                        "min": 2,
                        "max": 24
                    },
                    "columns": {
                        "label": "عدد الأعمدة",
                        "type": "select",
                        "default": "4",
                        "advanced": true,
                        "options": [
                            [
                                "2",
                                "اثنان"
                            ],
                            [
                                "3",
                                "ثلاثة"
                            ],
                            [
                                "4",
                                "أربعة"
                            ]
                        ]
                    }
                }
            },
            "best_sellers": {
                "label": "الأكثر مبيعًا",
                "hint": "يُحسب من مبيعاتك الفعلية — لا تختاره بيدك",
                "group": "التجارة",
                "goals": [
                    "store",
                    "catalog"
                ],
                "source": "products",
                "requires": "sales",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "الأكثر مبيعًا",
                        "max": 120
                    },
                    "layout": {
                        "label": "شكل الشبكة",
                        "type": "layout",
                        "family": "grid",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "classic",
                                "عادية"
                            ],
                            [
                                "dense",
                                "كثيفة"
                            ],
                            [
                                "large",
                                "بطاقات كبيرة"
                            ],
                            [
                                "editorial",
                                "متفاوتة"
                            ]
                        ]
                    },
                    "eyebrow": {
                        "label": "سطر فوق العنوان",
                        "type": "text",
                        "default": "",
                        "max": 40,
                        "advanced": true
                    },
                    "limit": {
                        "label": "كم منتجًا يظهر",
                        "type": "number",
                        "default": 8,
                        "min": 2,
                        "max": 24
                    },
                    "days": {
                        "label": "خلال كم يومًا",
                        "type": "number",
                        "default": 90,
                        "min": 7,
                        "max": 365,
                        "advanced": true
                    }
                }
            },
            "product_catalog": {
                "label": "كلّ المنتجات",
                "hint": "صفحةُ متجرك: الكتالوج كلُّه، ومعه بحثٌ وأقسامٌ وترتيب",
                "group": "التجارة",
                "goals": [
                    "store",
                    "catalog"
                ],
                "source": "products",
                "unique": true,
                "fields": {
                    "title": {
                        "label": "عنوان الصفحة",
                        "type": "text",
                        "default": "كلّ المنتجات",
                        "max": 120
                    },
                    "layout": {
                        "label": "شكل الشبكة",
                        "type": "layout",
                        "family": "grid",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "classic",
                                "عادية"
                            ],
                            [
                                "dense",
                                "كثيفة"
                            ],
                            [
                                "large",
                                "بطاقات كبيرة"
                            ],
                            [
                                "editorial",
                                "متفاوتة"
                            ]
                        ]
                    },
                    "limit": {
                        "label": "أكثر ما يُعرض",
                        "type": "number",
                        "default": 60,
                        "min": 12,
                        "max": 200,
                        "advanced": true
                    },
                    "columns": {
                        "label": "عدد الأعمدة",
                        "type": "select",
                        "default": "4",
                        "advanced": true,
                        "options": [
                            [
                                "2",
                                "اثنان"
                            ],
                            [
                                "3",
                                "ثلاثة"
                            ],
                            [
                                "4",
                                "أربعة"
                            ]
                        ]
                    }
                }
            },
            "categories": {
                "label": "التصنيفات",
                "hint": "أبواب متجرك — يدخل الزائر من الباب الذي يريده",
                "group": "التجارة",
                "goals": [
                    "store",
                    "catalog"
                ],
                "source": "categories",
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "تسوّق حسب القسم",
                        "max": 120
                    },
                    "limit": {
                        "label": "كم تصنيفًا يظهر",
                        "type": "number",
                        "default": 8,
                        "min": 2,
                        "max": 24
                    },
                    "style": {
                        "label": "الشكل",
                        "type": "layout",
                        "family": "categories",
                        "default": "auto",
                        "options": [
                            [
                                "auto",
                                "كما في القالب"
                            ],
                            [
                                "cards",
                                "بطاقات"
                            ],
                            [
                                "pills",
                                "أزرار"
                            ],
                            [
                                "covers",
                                "أغلفة"
                            ],
                            [
                                "tiles",
                                "بلاطات كبيرة"
                            ],
                            [
                                "list",
                                "قائمة"
                            ]
                        ]
                    }
                }
            },
            "promo": {
                "label": "عرض خاص",
                "hint": "خصمٌ أو عرضٌ محدّد بمدّة",
                "group": "التجارة",
                "goals": [
                    "store",
                    "catalog"
                ],
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "text": {
                        "label": "الشرح",
                        "type": "textarea",
                        "default": "",
                        "max": 300
                    },
                    "image": {
                        "label": "الصورة",
                        "type": "image",
                        "default": ""
                    },
                    "cta_label": {
                        "label": "نصّ الزر",
                        "type": "text",
                        "default": "تسوّق الآن",
                        "max": 40
                    },
                    "cta_href": {
                        "label": "وجهة الزر",
                        "type": "link",
                        "default": "/shop"
                    },
                    "ends_at": {
                        "label": "ينتهي في",
                        "type": "date",
                        "default": "",
                        "advanced": true
                    }
                }
            },
            "contact": {
                "label": "تواصل معنا",
                "hint": "الهاتف والبريد والعنوان — تُملأ من بيانات نشاطك",
                "group": "التواصل",
                "unique": true,
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "تواصل معنا",
                        "max": 120
                    },
                    "text": {
                        "label": "جملة تمهيدية",
                        "type": "textarea",
                        "default": "",
                        "max": 300
                    },
                    "phone": {
                        "label": "رقم الاتصال",
                        "type": "text",
                        "default": "",
                        "max": 30
                    },
                    "whatsapp": {
                        "label": "واتساب",
                        "type": "text",
                        "default": "",
                        "max": 30
                    },
                    "email": {
                        "label": "البريد",
                        "type": "text",
                        "default": "",
                        "max": 120
                    },
                    "address": {
                        "label": "العنوان",
                        "type": "textarea",
                        "default": "",
                        "max": 300
                    },
                    "show_form": {
                        "label": "نموذج رسالة",
                        "type": "toggle",
                        "default": false,
                        "advanced": true
                    }
                }
            },
            "map": {
                "label": "الخريطة",
                "hint": "موقع المحلّ على الخريطة — يصل إليه الزبون بلا أن يسأل",
                "group": "التواصل",
                "unique": true,
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "أين نحن",
                        "max": 120
                    },
                    "address": {
                        "label": "العنوان المكتوب",
                        "type": "textarea",
                        "default": "",
                        "max": 300
                    },
                    "url": {
                        "label": "رابط الموقع على خرائط غوغل",
                        "type": "link",
                        "default": "",
                        "hint": "افتح خرائط غوغل، ابحث عن محلّك، اضغط «مشاركة» وانسخ الرابط"
                    },
                    "height": {
                        "label": "الارتفاع",
                        "type": "select",
                        "default": "medium",
                        "advanced": true,
                        "options": [
                            [
                                "small",
                                "قصير"
                            ],
                            [
                                "medium",
                                "متوسط"
                            ],
                            [
                                "large",
                                "طويل"
                            ]
                        ]
                    }
                }
            },
            "social": {
                "label": "حسابات التواصل",
                "hint": "إنستغرام وسناب وغيرها — أضف ما تملكه فقط",
                "group": "التواصل",
                "unique": true,
                "fields": {
                    "title": {
                        "label": "العنوان",
                        "type": "text",
                        "default": "تابعنا",
                        "max": 120
                    },
                    "accounts": {
                        "label": "الحسابات",
                        "type": "social",
                        "default": [],
                        "hint": "أضف الحساب الذي تملكه — ولا تُعرض خانةٌ لما لا تملك"
                    }
                }
            },
            "whatsapp": {
                "label": "زر واتساب",
                "hint": "زرٌّ عائم يفتح محادثةً مباشرة",
                "group": "التواصل",
                "unique": true,
                "fields": {
                    "number": {
                        "label": "الرقم",
                        "type": "text",
                        "default": "",
                        "max": 30,
                        "hint": "بصيغة دولية بلا + — مثل 96890000000"
                    },
                    "message": {
                        "label": "الرسالة الجاهزة",
                        "type": "text",
                        "default": "",
                        "max": 200,
                        "advanced": true
                    }
                }
            }
        },
        "NETWORKS": {
            "instagram": {
                "label": "إنستغرام",
                "base": "https://instagram.com/"
            },
            "tiktok": {
                "label": "تيك توك",
                "base": "https://tiktok.com/@"
            },
            "snapchat": {
                "label": "سناب شات",
                "base": "https://snapchat.com/add/"
            },
            "x": {
                "label": "إكس (تويتر)",
                "base": "https://x.com/"
            },
            "facebook": {
                "label": "فيسبوك",
                "base": "https://facebook.com/"
            },
            "youtube": {
                "label": "يوتيوب",
                "base": "https://youtube.com/@"
            },
            "linkedin": {
                "label": "لينكدإن",
                "base": "https://linkedin.com/company/"
            },
            "threads": {
                "label": "ثريدز",
                "base": "https://threads.net/@"
            }
        }
    },
    "SiteSitemap": {
        "PER_FILE": 10000,
        "INDEX_MAX": 50000
    },
    "SiteTemplates": {
        "DEFAULT": "mono",
        "FEATURED": [
            "atelier",
            "souq",
            "bloom",
            "mono"
        ],
        "CATALOGUE": {
            "atelier": {
                "label": "أناقة",
                "hint": "صورٌ كبيرة وبياضٌ واسع وخطٌّ نسخيّ — للورد والعطور والهدايا الفاخرة",
                "theme": {
                    "primary": "#8a6a4a",
                    "background": "#faf7f2",
                    "text": "#1c1714",
                    "font": "ibm-plex-arabic",
                    "radius": "none",
                    "button": "outline"
                },
                "layout": {
                    "width": "wide",
                    "density": "spacious",
                    "scale": "editorial",
                    "heading": "editorial",
                    "header": "editorial",
                    "hero": "editorial",
                    "card": "editorial",
                    "grid": "large",
                    "ratio": "portrait",
                    "categories": "tiles",
                    "footer": "brand",
                    "surface_style": "flat",
                    "heading_font": "amiri"
                },
                "presets": {
                    "header": {
                        "show_search": false
                    },
                    "hero": {
                        "align": "start",
                        "height": "large",
                        "overlay": "medium"
                    },
                    "featured_products": {
                        "columns": "3"
                    },
                    "latest_products": {
                        "columns": "3"
                    }
                }
            },
            "souq": {
                "label": "سوق",
                "hint": "بحثٌ وأقسامٌ وشبكةٌ كثيفة — لمن عنده منتجاتٌ كثيرة وعروضٌ تتبدّل",
                "theme": {
                    "primary": "#b4123b",
                    "background": "#ffffff",
                    "text": "#111827",
                    "font": "cairo",
                    "radius": "medium",
                    "button": "solid"
                },
                "layout": {
                    "width": "wide",
                    "density": "compact",
                    "scale": "compact",
                    "heading": "start",
                    "header": "commerce",
                    "hero": "showcase",
                    "card": "commerce",
                    "grid": "dense",
                    "ratio": "square",
                    "categories": "pills",
                    "footer": "columns",
                    "surface_style": "bordered"
                },
                "presets": {
                    "header": {
                        "show_search": true
                    },
                    "hero": {
                        "align": "start",
                        "height": "medium",
                        "overlay": "medium"
                    },
                    "featured_products": {
                        "columns": "4"
                    },
                    "latest_products": {
                        "columns": "4"
                    }
                }
            },
            "bloom": {
                "label": "إبداع",
                "hint": "واجهةٌ مشطورة وبطاقاتٌ متفاوتة — للبوكيهات والمناسبات والهدايا",
                "theme": {
                    "primary": "#db2777",
                    "background": "#fff8fa",
                    "text": "#1f1220",
                    "font": "rubik",
                    "radius": "large",
                    "button": "soft"
                },
                "layout": {
                    "width": "normal",
                    "density": "balanced",
                    "scale": "display",
                    "heading": "start",
                    "header": "centered",
                    "hero": "split",
                    "card": "soft",
                    "grid": "editorial",
                    "ratio": "landscape",
                    "categories": "covers",
                    "footer": "split",
                    "surface_style": "raised"
                },
                "presets": {
                    "header": {
                        "show_search": false
                    },
                    "hero": {
                        "align": "start",
                        "height": "medium",
                        "overlay": "light"
                    },
                    "featured_products": {
                        "columns": "3"
                    },
                    "latest_products": {
                        "columns": "3"
                    }
                }
            },
            "mono": {
                "label": "صافي",
                "hint": "أبيضُ وأسود وصورٌ كبيرة بلا زينة — للعلامات التي تترك المنتج يتكلّم",
                "theme": {
                    "primary": "#111111",
                    "background": "#ffffff",
                    "text": "#111111",
                    "font": "ibm-plex-arabic",
                    "radius": "none",
                    "button": "solid"
                },
                "layout": {
                    "width": "narrow",
                    "density": "spacious",
                    "scale": "precise",
                    "heading": "start",
                    "header": "minimal",
                    "hero": "centered",
                    "card": "bare",
                    "grid": "classic",
                    "ratio": "portrait",
                    "categories": "list",
                    "footer": "minimal",
                    "surface_style": "flat"
                },
                "presets": {
                    "header": {
                        "show_search": false
                    },
                    "hero": {
                        "align": "center",
                        "height": "small",
                        "overlay": "light"
                    },
                    "featured_products": {
                        "columns": "2"
                    },
                    "latest_products": {
                        "columns": "2"
                    }
                }
            },
            "minimal": {
                "legacy": true,
                "label": "بسيط",
                "hint": "أبيضُ وأسود، وحوافُّ حادّة — والمنتج هو البطل",
                "theme": {
                    "primary": "#111111",
                    "background": "#ffffff",
                    "text": "#111111",
                    "font": "system",
                    "radius": "none",
                    "button": "outline"
                },
                "presets": {
                    "header": {
                        "preset": "simple",
                        "show_search": false
                    },
                    "hero": {
                        "align": "start",
                        "height": "small",
                        "overlay": "light"
                    },
                    "featured_products": {
                        "columns": "4"
                    },
                    "latest_products": {
                        "columns": "4"
                    },
                    "categories": {
                        "style": "pills"
                    }
                }
            },
            "modern": {
                "legacy": true,
                "label": "عصري",
                "hint": "أزرقُ هادئ وحوافُّ مستديرة — يصلح لأكثر المتاجر",
                "theme": {
                    "primary": "#2563eb",
                    "background": "#ffffff",
                    "text": "#0f172a",
                    "font": "cairo",
                    "radius": "medium",
                    "button": "solid"
                },
                "presets": {
                    "header": {
                        "preset": "full",
                        "show_search": true
                    },
                    "hero": {
                        "align": "center",
                        "height": "medium",
                        "overlay": "medium"
                    },
                    "featured_products": {
                        "columns": "3"
                    },
                    "latest_products": {
                        "columns": "3"
                    },
                    "categories": {
                        "style": "cards"
                    }
                }
            },
            "bold": {
                "legacy": true,
                "label": "جريء",
                "hint": "خلفيةٌ داكنة وواجهةٌ بملء الشاشة — للعلامات الشابّة",
                "theme": {
                    "primary": "#f97316",
                    "background": "#0b0b0f",
                    "text": "#f5f5f5",
                    "font": "rubik",
                    "radius": "large",
                    "button": "solid"
                },
                "presets": {
                    "header": {
                        "preset": "centered",
                        "show_search": false
                    },
                    "hero": {
                        "align": "center",
                        "height": "large",
                        "overlay": "strong"
                    },
                    "featured_products": {
                        "columns": "2"
                    },
                    "latest_products": {
                        "columns": "2"
                    },
                    "categories": {
                        "style": "grid"
                    }
                }
            },
            "luxury": {
                "legacy": true,
                "label": "فاخر",
                "hint": "ذهبيٌّ على فحميّ — للعطور والهدايا والمجوهرات",
                "theme": {
                    "primary": "#b8860b",
                    "background": "#14110f",
                    "text": "#f2ede4",
                    "font": "tajawal",
                    "radius": "none",
                    "button": "outline"
                },
                "presets": {
                    "header": {
                        "preset": "centered",
                        "show_search": false
                    },
                    "hero": {
                        "align": "center",
                        "height": "large",
                        "overlay": "strong"
                    },
                    "featured_products": {
                        "columns": "3"
                    },
                    "latest_products": {
                        "columns": "3"
                    },
                    "categories": {
                        "style": "grid"
                    }
                }
            },
            "fashion": {
                "legacy": true,
                "label": "أزياء",
                "hint": "ورديٌّ ناعم ومساحاتٌ للصور — للملابس والتجميل",
                "theme": {
                    "primary": "#be185d",
                    "background": "#fffafc",
                    "text": "#1f1220",
                    "font": "almarai",
                    "radius": "large",
                    "button": "soft"
                },
                "presets": {
                    "header": {
                        "preset": "centered",
                        "show_search": true
                    },
                    "hero": {
                        "align": "center",
                        "height": "large",
                        "overlay": "light"
                    },
                    "featured_products": {
                        "columns": "2"
                    },
                    "latest_products": {
                        "columns": "3"
                    },
                    "categories": {
                        "style": "grid"
                    }
                }
            },
            "food": {
                "legacy": true,
                "label": "مطاعم وأطعمة",
                "hint": "أخضرُ دافئ وقائمةٌ تُقرأ بسرعة — للمطاعم والحلويات",
                "theme": {
                    "primary": "#15803d",
                    "background": "#fffdf7",
                    "text": "#14210f",
                    "font": "cairo",
                    "radius": "large",
                    "button": "solid"
                },
                "presets": {
                    "header": {
                        "preset": "simple",
                        "show_search": true
                    },
                    "hero": {
                        "align": "start",
                        "height": "medium",
                        "overlay": "medium"
                    },
                    "featured_products": {
                        "columns": "3"
                    },
                    "latest_products": {
                        "columns": "4"
                    },
                    "categories": {
                        "style": "pills"
                    }
                }
            }
        }
    },
    "SiteTheme": {
        "MIN_CONTRAST": 4.5,
        "FONTS": {
            "system": "خط النظام (الأسرع)",
            "cairo": "القاهرة",
            "tajawal": "تجوّل",
            "almarai": "المراعي",
            "ibm-plex-arabic": "IBM Plex عربي",
            "rubik": "روبيك",
            "amiri": "أميري (للعناوين)"
        },
        "RADII": {
            "none": "حادّة",
            "small": "خفيفة",
            "medium": "متوسطة",
            "large": "دائرية"
        },
        "RADIUS_PX": {
            "none": 0,
            "small": 6,
            "medium": 12,
            "large": 999
        },
        "BUTTONS": {
            "solid": "ممتلئ",
            "outline": "محدَّد",
            "soft": "فاتح"
        },
        "DEFAULTS": {
            "primary": "#111111",
            "background": "#ffffff",
            "text": "#111111",
            "font": "system",
            "radius": "medium",
            "button": "solid"
        }
    },
    "storefront": {
        "subdomain_businesses": {
            "5": "ribbon"
        },
        "subdomain_redirect_status": 302,
        "ribbon_catalog_editor_businesses": [
            5
        ],
        "ribbon_product_upsells": {
            "5": {
                "category": "الاضافات",
                "limit": 6
            }
        },
        "ribbon_curated_new_arrivals_businesses": [
            5
        ],
        "ribbon_shelf_order_businesses": [
            5
        ],
        "ribbon_picks_businesses": [
            5
        ],
        "ribbon_free_gift_card_message_businesses": [],
        "ribbon_gift_card_product_businesses": [
            5
        ],
        "ribbon_english_checkout_businesses": [
            5
        ],
        "ribbon_product_page_without_delivery_note_businesses": [
            5
        ],
        "ribbon_floating_whatsapp_businesses": [
            5
        ],
        "website_sold_out_businesses": [
            5
        ],
        "saud_purchases_expense_link_businesses": [
            5
        ],
        "supplier_bill_modes_enabled": true,
        "supplier_bill_mode_required_from": null
    },
    "TOO_MANY": {
        "ar": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Too Many Requests</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        429                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Too Many Requests                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n",
        "en": "<!DOCTYPE html>\n<html lang=\"en\">\n    <head>\n        <meta charset=\"utf-8\">\n        <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n        <title>Too Many Requests</title>\n\n        <style>\n            /*! normalize.css v8.0.1 | MIT License | github.com/necolas/normalize.css */html{line-height:1.15;-webkit-text-size-adjust:100%}body{margin:0}a{background-color:transparent}code{font-family:monospace,monospace;font-size:1em}[hidden]{display:none}html{font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji;line-height:1.5}*,:after,:before{box-sizing:border-box;border:0 solid #e2e8f0}a{color:inherit;text-decoration:inherit}code{font-family:Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace}svg,video{display:block;vertical-align:middle}video{max-width:100%;height:auto}.bg-white{--bg-opacity:1;background-color:#fff;background-color:rgba(255,255,255,var(--bg-opacity))}.bg-gray-100{--bg-opacity:1;background-color:#f7fafc;background-color:rgba(247,250,252,var(--bg-opacity))}.border-gray-200{--border-opacity:1;border-color:#edf2f7;border-color:rgba(237,242,247,var(--border-opacity))}.border-gray-400{--border-opacity:1;border-color:#cbd5e0;border-color:rgba(203,213,224,var(--border-opacity))}.border-t{border-top-width:1px}.border-r{border-right-width:1px}.flex{display:flex}.grid{display:grid}.hidden{display:none}.items-center{align-items:center}.justify-center{justify-content:center}.font-semibold{font-weight:600}.h-5{height:1.25rem}.h-8{height:2rem}.h-16{height:4rem}.text-sm{font-size:.875rem}.text-lg{font-size:1.125rem}.leading-7{line-height:1.75rem}.mx-auto{margin-left:auto;margin-right:auto}.ml-1{margin-left:.25rem}.mt-2{margin-top:.5rem}.mr-2{margin-right:.5rem}.ml-2{margin-left:.5rem}.mt-4{margin-top:1rem}.ml-4{margin-left:1rem}.mt-8{margin-top:2rem}.ml-12{margin-left:3rem}.-mt-px{margin-top:-1px}.max-w-xl{max-width:36rem}.max-w-6xl{max-width:72rem}.min-h-screen{min-height:100vh}.overflow-hidden{overflow:hidden}.p-6{padding:1.5rem}.py-4{padding-top:1rem;padding-bottom:1rem}.px-4{padding-left:1rem;padding-right:1rem}.px-6{padding-left:1.5rem;padding-right:1.5rem}.pt-8{padding-top:2rem}.fixed{position:fixed}.relative{position:relative}.top-0{top:0}.right-0{right:0}.shadow{box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px 0 rgba(0,0,0,.06)}.text-center{text-align:center}.text-gray-200{--text-opacity:1;color:#edf2f7;color:rgba(237,242,247,var(--text-opacity))}.text-gray-300{--text-opacity:1;color:#e2e8f0;color:rgba(226,232,240,var(--text-opacity))}.text-gray-400{--text-opacity:1;color:#cbd5e0;color:rgba(203,213,224,var(--text-opacity))}.text-gray-500{--text-opacity:1;color:#a0aec0;color:rgba(160,174,192,var(--text-opacity))}.text-gray-600{--text-opacity:1;color:#718096;color:rgba(113,128,150,var(--text-opacity))}.text-gray-700{--text-opacity:1;color:#4a5568;color:rgba(74,85,104,var(--text-opacity))}.text-gray-900{--text-opacity:1;color:#1a202c;color:rgba(26,32,44,var(--text-opacity))}.uppercase{text-transform:uppercase}.underline{text-decoration:underline}.antialiased{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.tracking-wider{letter-spacing:.05em}.w-5{width:1.25rem}.w-8{width:2rem}.w-auto{width:auto}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}@-webkit-keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@keyframes spin{0%{transform:rotate(0deg)}to{transform:rotate(1turn)}}@-webkit-keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@keyframes ping{0%{transform:scale(1);opacity:1}75%,to{transform:scale(2);opacity:0}}@-webkit-keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@keyframes pulse{0%,to{opacity:1}50%{opacity:.5}}@-webkit-keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@keyframes bounce{0%,to{transform:translateY(-25%);-webkit-animation-timing-function:cubic-bezier(.8,0,1,1);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:translateY(0);-webkit-animation-timing-function:cubic-bezier(0,0,.2,1);animation-timing-function:cubic-bezier(0,0,.2,1)}}@media (min-width:640px){.sm\\:rounded-lg{border-radius:.5rem}.sm\\:block{display:block}.sm\\:items-center{align-items:center}.sm\\:justify-start{justify-content:flex-start}.sm\\:justify-between{justify-content:space-between}.sm\\:h-20{height:5rem}.sm\\:ml-0{margin-left:0}.sm\\:px-6{padding-left:1.5rem;padding-right:1.5rem}.sm\\:pt-0{padding-top:0}.sm\\:text-left{text-align:left}.sm\\:text-right{text-align:right}}@media (min-width:768px){.md\\:border-t-0{border-top-width:0}.md\\:border-l{border-left-width:1px}.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1024px){.lg\\:px-8{padding-left:2rem;padding-right:2rem}}@media (prefers-color-scheme:dark){.dark\\:bg-gray-800{--bg-opacity:1;background-color:#2d3748;background-color:rgba(45,55,72,var(--bg-opacity))}.dark\\:bg-gray-900{--bg-opacity:1;background-color:#1a202c;background-color:rgba(26,32,44,var(--bg-opacity))}.dark\\:border-gray-700{--border-opacity:1;border-color:#4a5568;border-color:rgba(74,85,104,var(--border-opacity))}.dark\\:text-white{--text-opacity:1;color:#fff;color:rgba(255,255,255,var(--text-opacity))}.dark\\:text-gray-300 { --text-opacity: 1; color: #e2e8f0; color: rgba(226,232,240,var(--text-opacity)) }}\n        </style>\n\n        <style>\n            body {\n                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\";\n            }\n        </style>\n    </head>\n    <body class=\"antialiased bg-white text-black\">\n        <div class=\"relative flex items-top justify-center min-h-screen bg-white text-black sm:items-center sm:pt-0\" role=\"main\">\n            <div class=\"max-w-xl mx-auto sm:px-6 lg:px-8\">\n                <div class=\"flex items-center pt-8 sm:justify-start sm:pt-0\">\n                    <h1 class=\"px-4 text-lg text-black border-r border-gray-400\">\n                        429                    </h1>\n\n                    <div class=\"ml-4 text-lg text-black\">\n                        Too Many Requests                    </div>\n                </div>\n            </div>\n        </div>\n    </body>\n</html>\n"
    },
    "LEGAL": {
        "privacy": {
            "ar": [
                "توضّح هذه السياسة كيف يجمع {{legal_name}}، صاحبُ متجر «{{store_name}}» ({{website}})، بياناتِك الشخصيّة ويستعملها ويحميها.",
                "",
                "## من المسؤول عن بياناتك",
                "- {{legal_name}} هو المسؤول عن بياناتك: يقرّر ما يُجمع ولماذا، ويتواصل معك بشأن طلباتك واستفساراتك.",
                "- يعمل الموقع على منصّة أبعاد (abaadapp.om)، وهي مزوّدُ الخدمة التقنيّة الذي يستضيف الموقع ويحفظ البيانات نيابةً عن المتجر، ولا يستعملها لأغراضه الخاصّة.",
                "",
                "## ما نجمعه",
                [
                    [
                        null,
                        "- بيانات الطلب التي تكتبها: الاسم، ورقم الهاتف، وعنوان التوصيل وموعده، والملاحظات أو رسائل الإهداء."
                    ],
                    "0000000011111111"
                ],
                "- ما تكتبه حين تتواصل معنا.",
                [
                    [
                        null,
                        "- رقمك ورسائلك إن راسلتنا عبر واتساب."
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- بيانات استخدامٍ عامّة عن زيارتك (الصفحات وطريقة الوصول إليها) عبر أداة قياس الزيارات Google Analytics."
                    ],
                    "0101010101010101"
                ],
                "- بيانات تقنيّة لازمة لتشغيل الموقع، مثل اللغة التي اخترتها ومحتوى السلّة المحفوظ في متصفّحك.",
                "",
                "## لماذا نستعملها",
                [
                    [
                        null,
                        "- لتنفيذ طلبك وتوصيله والتواصل معك بشأنه."
                    ],
                    "0000000011111111"
                ],
                "- للردّ على استفساراتك.",
                "- لإصدار الفواتير وحفظ السجلّات التي يلزمنا بها القانون.",
                "لا نبيع بياناتك الشخصيّة.",
                [
                    [
                        null,
                        ""
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        "## الدفع الإلكترونيّ"
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        "تتمّ المدفوعات بالبطاقة عبر بوّابة الدفع Paymob. تُدخل بيانات بطاقتك في صفحة البوّابة مباشرةً، ولا نطّلع على رقم بطاقتك ولا نحفظه، ويصلنا منها ما يثبت نجاح الدفع أو فشله."
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        ""
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "## واتساب"
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "إن راسلتنا عبر واتساب فإنّ رسائلك تمرّ عبر خدمة WhatsApp المملوكة لشركة Meta وتخضع أيضًا لسياسة الخصوصيّة الخاصّة بها. ونستعمل رقمك للردّ عليك وإرسال ما يخصّ طلبك."
                    ],
                    "0011001100110011"
                ],
                "",
                "## مع من نشاركها",
                "- منصّة أبعاد لاستضافة الموقع وتشغيله.",
                [
                    [
                        null,
                        "- بوّابة الدفع Paymob لإتمام الدفع."
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        "- خدمة WhatsApp (Meta) حين نتراسل عبرها."
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- من يوصل طلبك، بقدر ما يلزم للتوصيل."
                    ],
                    "0000000011111111"
                ],
                "- الجهات الرسميّة إن طلبها القانون.",
                "",
                "## مدّة الاحتفاظ",
                "نحتفظ ببيانات الطلبات والفواتير المدّةَ التي تفرضها الأنظمة المحاسبيّة والضريبيّة، وبما سواها ما دامت لازمةً للغرض الذي جُمعت له.",
                "",
                "## حقوقك",
                "لك أن تطلب الاطّلاع على بياناتك أو تصحيحها أو حذفها. طريقة طلب الحذف في صفحة «تعليمات حذف البيانات»: {{deletion_url}}",
                "",
                "## تواصل معنا",
                "{{contact}}"
            ],
            "en": [
                "This policy explains how {{legal_name}}, the owner of the \"{{store_name}}\" store ({{website}}), collects, uses and protects your personal data.",
                "",
                "## Who is responsible for your data",
                "- {{legal_name}} is responsible for your data: it decides what is collected and why, and contacts you about your orders and enquiries.",
                "- The website runs on the Abaad platform (abaadapp.om), the technical service provider that hosts the website and stores data on the store's behalf. Abaad does not use it for its own purposes.",
                "",
                "## What we collect",
                [
                    [
                        null,
                        "- The order details you enter: name, phone number, delivery address and time, and any notes or gift messages."
                    ],
                    "0000000011111111"
                ],
                "- What you write when you contact us.",
                [
                    [
                        null,
                        "- Your number and messages if you contact us on WhatsApp."
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- General usage data about your visit (pages viewed and how you arrived) through the Google Analytics measurement tool."
                    ],
                    "0101010101010101"
                ],
                "- Technical data needed to run the website, such as your chosen language and the cart saved in your browser.",
                "",
                "## Why we use it",
                [
                    [
                        null,
                        "- To fulfil and deliver your order and contact you about it."
                    ],
                    "0000000011111111"
                ],
                "- To answer your enquiries.",
                "- To issue invoices and keep the records the law requires.",
                "We do not sell your personal data.",
                [
                    [
                        null,
                        ""
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        "## Online payment"
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        "Card payments are processed by the Paymob payment gateway. You enter your card details on the gateway's own page; we never see or store your card number, and we only receive confirmation of whether the payment succeeded."
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        ""
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "## WhatsApp"
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "If you message us on WhatsApp, your messages pass through the WhatsApp service owned by Meta and are also subject to its privacy policy. We use your number to reply to you and to send you updates about your order."
                    ],
                    "0011001100110011"
                ],
                "",
                "## Who we share it with",
                "- The Abaad platform, to host and run the website.",
                [
                    [
                        null,
                        "- The Paymob payment gateway, to complete payment."
                    ],
                    "0000111100001111"
                ],
                [
                    [
                        null,
                        "- WhatsApp (Meta), when we message each other there."
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- Whoever delivers your order, only as far as delivery requires."
                    ],
                    "0000000011111111"
                ],
                "- Public authorities, where the law requires it.",
                "",
                "## How long we keep it",
                "We keep order and invoice data for as long as accounting and tax rules require, and other data only while it is needed for the purpose it was collected for.",
                "",
                "## Your rights",
                "You may ask to access, correct or delete your data. How to request deletion is explained on our \"Data Deletion Instructions\" page: {{deletion_url}}",
                "",
                "## Contact us",
                "{{contact}}"
            ]
        },
        "deletion": {
            "ar": [
                "يمكنك أن تطلب حذف بياناتك الشخصيّة التي يحفظها متجر «{{store_name}}» ({{website}}) في أيّ وقت.",
                "",
                "## كيف تطلب الحذف",
                "- راسلنا من الرقم أو البريد الذي استعملته في طلباتك على وسيلة التواصل أدناه.",
                "- اكتب: «أطلب حذف بياناتي»، ومعها اسمك ورقم هاتفك.",
                "{{contact}}",
                "",
                "## ماذا يحدث بعد طلبك",
                "- نتحقّق أنّ الطلب صادرٌ منك قبل أيّ حذف.",
                "- يتمّ الحذف يدويًّا من قِبَلنا وليس آليًّا، ونؤكّد لك حين يتمّ.",
                "- نحذف بياناتك التي لا يلزم الاحتفاظ بها، مثل عناوينك وملاحظاتك.",
                "- قد نحتفظ بما يلزمنا القانون بحفظه، مثل الفواتير والسجلّات المحاسبيّة، للمدّة التي يفرضها.",
                [
                    [
                        null,
                        ""
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "## رسائل واتساب وخدمات Meta"
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- إن وصلتنا بياناتك عبر واتساب أو غيرها من خدمات Meta، فاطلب حذفها بالطريقة نفسها أعلاه."
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- حذفُ بياناتك من سجلّاتنا لا يحذف المحادثة من تطبيق واتساب على هاتفك؛ يمكنك حذفها من التطبيق نفسه."
                    ],
                    "0011001100110011"
                ],
                "",
                "وتجد تفاصيل ما نجمعه ولماذا في سياسة الخصوصيّة: {{privacy_url}}"
            ],
            "en": [
                "You can ask the \"{{store_name}}\" store ({{website}}) to delete the personal data it holds about you at any time.",
                "",
                "## How to request deletion",
                "- Contact us, from the number or email you used for your orders, through the contact details below.",
                "- Write: \"Please delete my data\", together with your name and phone number.",
                "{{contact}}",
                "",
                "## What happens next",
                "- We confirm that the request comes from you before deleting anything.",
                "- Deletion is carried out manually by us, not automatically, and we confirm to you once it is done.",
                "- We delete the data we are not required to keep, such as your addresses and notes.",
                "- We may keep what the law requires us to keep, such as invoices and accounting records, for the period it requires.",
                [
                    [
                        null,
                        ""
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "## WhatsApp messages and Meta services"
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- If your data reached us through WhatsApp or another Meta service, request its deletion in the same way."
                    ],
                    "0011001100110011"
                ],
                [
                    [
                        null,
                        "- Deleting your data from our records does not delete the chat from the WhatsApp app on your phone; you can delete it in the app itself."
                    ],
                    "0011001100110011"
                ],
                "",
                "Details of what we collect and why are in our privacy policy: {{privacy_url}}"
            ]
        },
        "terms": {
            "ar": [
                "تنظّم هذه الشروطُ استعمالَك لموقع «{{store_name}}» ({{website}}) الذي يديره {{legal_name}}. باستعمالك الموقع أو طلبك منه فأنت توافق عليها.",
                "",
                [
                    [
                        "## المنتجات والأسعار",
                        "## الطلبات والأسعار"
                    ],
                    "0000000011111111"
                ],
                "- الأسعار المعروضة هي أسعار البيع، وما يُضاف إليها من رسومٍ يظهر قبل تأكيد الطلب.",
                [
                    [
                        "- الطلب يتمّ بالتواصل معنا، ويُعدّ مقبولًا حين نؤكّده لك.",
                        "- يُعدّ الطلب مقبولًا حين نؤكّده لك. وقد نعتذر عن طلبٍ لنفاد صنفٍ أو تعذّر توصيله، ونردّ ما دُفع عنه."
                    ],
                    "0000000011111111"
                ],
                "- صور المنتجات للتوضيح، وقد يختلف المنتج المسلَّم عنها اختلافًا يسيرًا.",
                "",
                "## الدفع والتوصيل",
                [
                    [
                        null,
                        "- الدفع بالبطاقة يتمّ عبر بوّابة الدفع Paymob، ولا نحفظ بيانات بطاقتك."
                    ],
                    "0000111100001111"
                ],
                "- طرق الدفع ومواعيد التوصيل ومناطقه ورسومه تُعرض قبل تأكيد الطلب.",
                "",
                "## الإلغاء والاسترجاع",
                "[[اكتب هنا سياسة الإلغاء والاسترجاع والاستبدال الخاصّة بمتجرك]]",
                "",
                "## الخصوصيّة",
                "نتعامل مع بياناتك وفق سياسة الخصوصيّة: {{privacy_url}}",
                "",
                "## تواصل معنا",
                "{{contact}}"
            ],
            "en": [
                "These terms govern your use of the \"{{store_name}}\" website ({{website}}), operated by {{legal_name}}. By using the website or ordering from it, you agree to them.",
                "",
                [
                    [
                        "## Products and prices",
                        "## Orders and prices"
                    ],
                    "0000000011111111"
                ],
                "- Prices shown are selling prices; any added fees are shown before you confirm your order.",
                [
                    [
                        "- Orders are placed by contacting us and are accepted once we confirm them.",
                        "- An order is accepted once we confirm it. We may decline an order if an item is out of stock or cannot be delivered, and refund what was paid for it."
                    ],
                    "0000000011111111"
                ],
                "- Product photos are for illustration; the delivered product may differ slightly.",
                "",
                "## Payment and delivery",
                [
                    [
                        null,
                        "- Card payments are processed by the Paymob payment gateway; we do not store your card details."
                    ],
                    "0000111100001111"
                ],
                "- Payment methods, delivery times, areas and fees are shown before you confirm your order.",
                "",
                "## Cancellations and returns",
                "[[Write your store's cancellation, return and exchange policy here]]",
                "",
                "## Privacy",
                "We handle your data according to our privacy policy: {{privacy_url}}",
                "",
                "## Contact us",
                "{{contact}}"
            ]
        }
    },
    "cors": {
        "paths": [
            "website/contact"
        ],
        "allowed_methods": [
            "POST"
        ],
        "allowed_origins": [
            "https://abaadapp.om"
        ],
        "allowed_origins_patterns": [],
        "allowed_headers": [
            "Content-Type",
            "Accept"
        ],
        "exposed_headers": [
            "Retry-After"
        ],
        "max_age": 3600,
        "supports_credentials": false
    },
    "APP_TZ": "Asia/Muscat",
    "CACHE_PREFIX": "abad-pos-cache-"
}
