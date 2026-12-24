/* مولَّد من c7/gen-constants.php — لا يُحرَّر باليد */
export { MODELS } from '../console/support/ledger_sources.js'
export const ACCOUNT_TYPES = {
    "أصل": "debit",
    "خصم": "credit",
    "حقوق ملكية": "credit",
    "إيراد": "credit",
    "مصروف": "debit"
} as const
export const ASSET_CATEGORIES = [
    "أجهزة",
    "أثاث",
    "ثلاجات",
    "مركبات",
    "حواسيب",
    "تجهيزات المحل",
    "معدات"
] as const
export const MOVEMENTS = {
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
} as const
export const AUTOMATIC = {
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
} as const
export const UNCOLLECTED = {
    "STATUSES": {
        "unpaid": "غير مدفوع",
        "partial": "مدفوع جزئيًا",
        "cheque_pending": "شيك تحت التحصيل",
        "cod_awaiting": "الدفع عند الاستلام — بانتظار التحصيل"
    },
    "SOURCES": {
        "pos_credit": "بيع آجل من نقطة البيع",
        "website_cod": "طلب الموقع — الدفع عند الاستلام",
        "website": "طلب من الموقع",
        "order_balance": "متبقٍّ على فاتورة مدفوعة بعد تعديلها",
        "order": "طلب مبيعات",
        "manual_invoice": "فاتورة عميل يدوية",
        "whatsapp_order": "طلب واتساب",
        "invoice_from_orders": "فاتورة من طلبات"
    },
    "CREDIT_NOTE": "customerCreditNote.create",
    "INVOICE_CANCEL": "customerInvoice.cancel",
    "PREPARATION_CANCEL": "preparation.cancel"
} as const
export const PAYMENT_CREATE = "customerPayment.create" as const
export const PAYMOB_SETTLE = "paymob.settle" as const
export const LINK_CREATE = "paymentLink.create" as const
export const PAYMENT_CANCEL = "customerPayment.cancel" as const
export const INVOICE_ISSUE = "customerInvoice.issue" as const
export const CREDIT_OVERRIDE = "credit.override" as const
export const PERIOD_EVERYTHING = {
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
} as const
export const BUCKETS = [
    {
        "key": "not_due",
        "label": "لم يستحقّ بعد",
        "from": null,
        "to": 0
    },
    {
        "key": "1_30",
        "label": "متأخّر ١–٣٠ يومًا",
        "from": 1,
        "to": 30
    },
    {
        "key": "31_60",
        "label": "متأخّر ٣١–٦٠",
        "from": 31,
        "to": 60
    },
    {
        "key": "61_90",
        "label": "متأخّر ٦١–٩٠",
        "from": 61,
        "to": 90
    },
    {
        "key": "90_plus",
        "label": "متأخّر أكثر من ٩٠",
        "from": 91,
        "to": null
    }
] as const
