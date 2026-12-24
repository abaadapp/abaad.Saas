/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { customerPhone } from '../app_rules.js'
import { RealAttachment } from '../attachment.js'
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\CustomerInvoiceController@preview#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1031
 * في المصدر: InvoiceLineDetails::rules */
export const preview = (): RuleSet => ({
  rules: {
    'customer_id': ['nullable', 'integer'],
    'issued_at': ['nullable', 'date'],
    'due_at': ['nullable', 'date'],
    'payment_terms_days': ['nullable', 'integer', 'min:0', 'max:365'],
    'po_number': ['nullable', 'string', 'max:60'],
    'contract_number': ['nullable', 'string', 'max:60'],
    'external_reference': ['nullable', 'string', 'max:60'],
    'department': ['nullable', 'string', 'max:120'],
    'cost_center': ['nullable', 'string', 'max:60'],
    'attention_to': ['nullable', 'string', 'max:120'],
    'notes': ['nullable', 'string', 'max:2000'],
    'items': ['nullable', 'array'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.addon_id': ['nullable', 'integer'],
    'items.*.description': ['nullable', 'string', 'max:255'],
    'items.*.quantity': ['nullable', 'numeric'],
    'items.*.unit_price': ['nullable', 'numeric'],
    'items.*.discount': ['nullable', 'numeric', 'min:0'],
    'items.*.tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'bank_account_id': ['nullable', 'integer'],
    'redeem_points': ['nullable', 'integer', 'min:0'],
    'items.*.variant_id': ['nullable', 'integer'],
    'items.*.note': ['nullable', 'string', 'max:500'],
    'items.*.options': ['nullable', 'array', 'max:10'],
    'items.*.options.*.label': ['nullable', 'string', 'max:60'],
    'items.*.options.*.value': ['nullable', 'string', 'max:200'],
    'items.*.addons': ['nullable', 'array', 'max:20'],
    'items.*.addons.*.addon_id': ['required', 'integer'],
    'items.*.addons.*.quantity': ['nullable', 'numeric', 'gt:0', 'max:9999'],
    'items.*.addons.*.included': ['nullable', 'boolean'],
    'lang': ['nullable', 'string', 'in:"ar","en"'],
  },
})

/** Admin\CustomerInvoiceController@branding#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1334
 * في المصدر: DocumentTemplates::rules */
export const branding = (): RuleSet => ({
  rules: {
    show_logo: ['sometimes', 'boolean'],
    show_vat_no: ['sometimes', 'boolean'],
    show_notes: ['sometimes', 'boolean'],
    header: ['sometimes', 'nullable', 'string', 'max:120'],
    footer: ['sometimes', 'nullable', 'string', 'max:500'],
    font: ['sometimes', 'in:صغير,عادي,كبير'],
    display_name: ['nullable', 'string', 'max:120'],
    language: ['nullable', 'string', 'in:"ar","en"'],
    logo: ['nullable', 'image', 'max:2048'],
    remove_logo: ['nullable', 'boolean'],
  },
  messages: {
    ar: {
      'logo.image': 'الشعار صورة — PNG أو JPG أو WEBP',
      'logo.max': 'أقصى حجمٍ للشعار ٢ ميغابايت',
    },
    en: {
      'logo.image': 'The logo must be an image — PNG, JPG or WEBP',
      'logo.max': 'The logo may not exceed 2 MB',
    },
  },
  attributes: {
    ar: {
      display_name: 'اسم المتجر في الفاتورة',
      header: 'سطر تحت اسم المتجر',
      footer: 'سطر أسفل الفاتورة',
    },
    en: {
      display_name: 'Invoice store name',
      header: 'Line under the shop name',
      footer: 'Invoice footer line',
    },
  },
})

/** Admin\CustomerInvoiceController@defaultCustomer#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1393
 * في المصدر: $bid */
export const defaultCustomer = (p: { bid: Id }): RuleSet => ({
  rules: {
    customer_id: ['nullable', 'integer', `exists:customers,id,business_id,"${p.bid}"`],
  },
  messages: {
    ar: { 'customer_id.exists': 'هذا العميل ليس من عملاء متجرك.' },
    en: { 'customer_id.exists': 'This customer does not belong to your shop.' },
  },
  attributes: {
    ar: { customer_id: 'العميل الافتراضي' },
    en: { customer_id: 'Default customer' },
  },
})

/** Admin\CustomerInvoiceController@storeCustomer#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1425
 * في المصدر: Customers::phoneRule، Customers::languageRule */
export const storeCustomer = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50', customerPhone(p.bid, null)],
    email: ['nullable', 'email', 'max:255'],
    tax_number: ['nullable', 'string', 'max:50'],
    commercial_registration: ['nullable', 'string', 'max:50'],
    address: ['nullable', 'string', 'max:255'],
    customer_type: ['nullable', 'string', 'in:فرد,شركة,جهة حكومية'],
    language: ['required', 'string', 'in:"ar","en"'],
  },
  attributes: {
    ar: { name: 'اسم العميل' },
    en: { name: 'Customer name' },
  },
})

/** Admin\CustomerInvoiceController@store#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1449
 * في المصدر: InvoiceLineDetails::rules، CustomerInvoices::methods، InvoiceAttachments::rules */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    'customer_id': ['required', 'integer'],
    'issued_at': ['nullable', 'date'],
    'due_at': ['nullable', 'date'],
    'payment_terms_days': ['nullable', 'integer', 'min:0', 'max:365'],
    'po_number': ['nullable', 'string', 'max:60'],
    'contract_number': ['nullable', 'string', 'max:60'],
    'external_reference': ['nullable', 'string', 'max:60'],
    'department': ['nullable', 'string', 'max:120'],
    'cost_center': ['nullable', 'string', 'max:60'],
    'attention_to': ['nullable', 'string', 'max:120'],
    'notes': ['nullable', 'string', 'max:2000'],
    'internal_notes': ['nullable', 'string', 'max:2000'],
    'issue': ['nullable', 'boolean'],
    'payment_link': ['nullable', 'boolean'],
    'form_token': ['nullable', 'string', 'max:64'],
    'redeem_points': ['nullable', 'integer', 'min:0'],
    'redeem_discount': ['nullable', 'numeric', 'min:0'],
    'items': ['required', 'array', 'min:1'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.addon_id': ['nullable', 'integer', 'prohibits:items.*.product_id'],
    'items.*.description': ['required', 'string', 'max:255'],
    'items.*.quantity': ['required', 'numeric', 'gt:0'],
    'items.*.unit_price': ['required', 'numeric', 'min:0'],
    'items.*.discount': ['nullable', 'numeric', 'min:0'],
    'items.*.tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'items.*.variant_id': ['nullable', 'integer'],
    'items.*.note': ['nullable', 'string', 'max:500'],
    'items.*.options': ['nullable', 'array', 'max:10'],
    'items.*.options.*.label': ['nullable', 'string', 'max:60'],
    'items.*.options.*.value': ['nullable', 'string', 'max:200'],
    'items.*.addons': ['nullable', 'array', 'max:20'],
    'items.*.addons.*.addon_id': ['required', 'integer'],
    'items.*.addons.*.quantity': ['nullable', 'numeric', 'gt:0', 'max:9999'],
    'items.*.addons.*.included': ['nullable', 'boolean'],
    'payment_method': ['required', 'string', 'in:"آجل","نقدي","بطاقة","تحويل","شيك"'],
    'paid_amount': ['nullable', 'numeric', 'gt:0'],
    'payment_date': ['nullable', 'date'],
    'payment_reference': ['nullable', 'string', 'max:60'],
    'cheque_due_at': ['nullable', 'date'],
    'bank_account_id': ['nullable', 'integer', `exists:bank_accounts,id,business_id,"${p.bid}"`],
    'attachments': ['nullable', 'array', 'max:6'],
    'attachments.*': [
      'file',
      'max:10240',
      'extensions:jpg,jpeg,png,pdf,webp,heic',
      new RealAttachment(),
    ],
  },
  messages: {
    ar: {
      'attachments.*.extensions': 'الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.',
      'attachments.*.max': 'أقصى حجم 10 ميجابايت.',
      'attachments.max': 'أقصى عدد المرفقات ستة.',
    },
    en: {
      'attachments.*.extensions': 'Supported formats: JPG, PNG, PDF, WEBP, HEIC.',
      'attachments.*.max': 'Max size 10 MB.',
      'attachments.max': 'At most six attachments.',
    },
  },
  attributes: {
    ar: {
      customer_id: 'العميل',
      items: 'بنود الفاتورة',
      bank_account_id: 'الحساب البنكي',
      payment_method: 'طريقة الدفع',
      paid_amount: 'المبلغ المدفوع',
      payment_date: 'تاريخ الدفع',
      payment_link: 'رابط الدفع',
      form_token: 'رمز النموذج',
    },
    en: {
      customer_id: 'Customer',
      items: 'Invoice lines',
      bank_account_id: 'Bank account',
      payment_method: 'Payment method',
      paid_amount: 'Amount paid',
      payment_date: 'Payment date',
      payment_link: 'Payment link',
      form_token: 'Form token',
    },
  },
})

/** Admin\CustomerInvoiceController@store#2 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1606
 * في المصدر: CustomerInvoicePreparations::rules، CustomerInvoicePreparations::attributes */
export const store2 = (p: { bid: Id; customOccasions: string[] }): RuleSet => ({
  rules: {
    'preparation.enabled': ['nullable', 'boolean'],
    'preparation.fulfillment_type': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'in:"pickup","delivery"',
    ],
    'preparation.branch_id': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'integer',
      `exists:branches,id,business_id,"${p.bid}"`,
    ],
    'preparation.scheduled_for': ['nullable', 'required_if_accepted:preparation.enabled', 'date'],
    'preparation.recipient_name': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'string',
      'max:120',
    ],
    'preparation.recipient_phone': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'string',
      'max:32',
      'regex:/^[0-9+()\\-\\s]{8,}$/',
    ],
    'preparation.delivery_address': [
      'nullable',
      'required_if:preparation.fulfillment_type,delivery',
      'string',
      'max:500',
    ],
    'preparation.delivery_notes': ['nullable', 'string', 'max:1000'],
    'preparation.internal_notes': ['nullable', 'string', 'max:2000'],
    'preparation.is_gift': ['nullable', 'boolean'],
    'preparation.occasion_type': [
      'nullable',
      Rule.in([
        'birthday',
        'anniversary',
        'graduation',
        'wedding',
        'newborn',
        'congratulations',
        'apology',
        'thank_you',
        'love',
        'other',
        ...p.customOccasions,
      ]),
    ],
    'preparation.occasion_text': ['nullable', 'string', 'max:40'],
    'preparation.card_message': ['nullable', 'string', 'max:500'],
    'preparation.sender_name': ['nullable', 'string', 'max:120'],
    'preparation.hide_sender': ['nullable', 'boolean'],
    'preparation.card_identity_confirmed': ['nullable', 'boolean'],
  },
  attributes: {
    ar: {
      'preparation.fulfillment_type': 'نوع التسليم',
      'preparation.branch_id': 'فرع التجهيز',
      'preparation.scheduled_for': 'موعد التسليم',
      'preparation.recipient_name': 'اسم المستلم',
      'preparation.recipient_phone': 'هاتف المستلم',
      'preparation.delivery_address': 'عنوان التوصيل',
      'preparation.delivery_notes': 'تعليمات التوصيل',
      'preparation.internal_notes': 'ملاحظات التجهيز',
      'preparation.occasion_type': 'المناسبة',
      'preparation.occasion_text': 'المناسبة',
      'preparation.card_message': 'رسالة البطاقة',
      'preparation.sender_name': 'اسم المرسل',
    },
    en: {
      'preparation.fulfillment_type': 'Delivery type',
      'preparation.branch_id': 'Preparation branch',
      'preparation.scheduled_for': 'Delivery time',
      'preparation.recipient_name': 'Recipient name',
      'preparation.recipient_phone': 'Recipient phone',
      'preparation.delivery_address': 'Delivery address',
      'preparation.delivery_notes': 'Delivery instructions',
      'preparation.internal_notes': 'Preparation notes',
      'preparation.occasion_type': 'Occasion',
      'preparation.occasion_text': 'Occasion',
      'preparation.card_message': 'Card message',
      'preparation.sender_name': 'Sender name',
    },
  },
})

/** Admin\CustomerInvoiceController@attach#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1902
 * في المصدر: InvoiceAttachments::rules */
export const attach = (): RuleSet => ({
  rules: {
    'attachments': ['nullable', 'array', 'max:6'],
    'attachments.*': [
      'file',
      'max:10240',
      'extensions:jpg,jpeg,png,pdf,webp,heic',
      new RealAttachment(),
    ],
  },
  messages: {
    ar: {
      'attachments.*.extensions': 'الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.',
      'attachments.*.max': 'أقصى حجم 10 ميجابايت.',
    },
    en: {
      'attachments.*.extensions': 'Supported formats: JPG, PNG, PDF, WEBP, HEIC.',
      'attachments.*.max': 'Max size 10 MB.',
    },
  },
  attributes: {
    ar: { attachments: 'المرفقات' },
    en: { attachments: 'Attachments' },
  },
})

/** Admin\CustomerInvoiceController@cancel#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1956 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
  attributes: {
    ar: { reason: 'سبب الإلغاء' },
    en: { reason: 'Cancellation reason' },
  },
})

/** Admin\CustomerInvoiceController@creditNote#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:1997
 * في المصدر: AccountingPolicies::on */
export const creditNote = (p: { context: 'scoped-notes-off' | 'scoped-notes-on' }): RuleSet => {
  switch (p.context) {
    case 'scoped-notes-off':
      return {
        rules: {
          'amount': ['required_without_all:lines,pieces', 'nullable', 'numeric', 'gt:0'],
          'tax_amount': ['nullable', 'numeric', 'min:0', 'lte:amount'],
          'lines': ['nullable', 'array', 'max:200', 'prohibited_unless:basis,return'],
          'lines.*.key': ['required', 'string', 'max:40'],
          'lines.*.quantity': ['required', 'numeric', 'min:0', 'max:999999'],
          'lines.*.pieces': ['nullable', 'array', 'max:50'],
          'lines.*.pieces.*.due': ['nullable', 'integer'],
          'lines.*.pieces.*.back': ['nullable', 'integer', 'min:0', 'max:999999'],
          'lines.*.pieces.*.damaged': ['nullable', 'integer', 'min:0', 'max:999999'],
          'lines.*.pieces.*.lost': ['nullable', 'integer', 'min:0', 'max:999999'],
          'reason': ['required', 'string', 'max:200'],
          'basis': ['required', 'in:"error","return","discount"'],
          'pieces': ['nullable', 'array', 'max:200'],
          'pieces.*.quantity': ['nullable', 'numeric', 'min:0', 'max:100000'],
          'pieces.*.sellable': ['nullable', 'numeric', 'min:0', 'max:100000'],
          'pieces.*.damaged': ['nullable', 'numeric', 'min:0', 'max:100000'],
          'token': ['required', 'string', 'max:64'],
          'order_id': ['nullable', 'integer', 'prohibited_unless:basis,return'],
        },
        messages: {
          ar: {
            'tax_amount.lte': 'الضريبة جزءٌ من مبلغ الإشعار — لا تفوقه.',
            'order_id.prohibited_unless': 'يُسمّى الطلبُ في إشعار الإرجاع وحده.',
            'lines.prohibited_unless': 'البنود المُرجَعة لإشعار إرجاع يدوي وحده.',
          },
          en: {
            'tax_amount.lte': 'Tax is part of the note amount — it cannot exceed it.',
            'order_id.prohibited_unless': 'Only a return credit note names an order.',
            'lines.prohibited_unless': 'Returned lines belong to a manual return credit note only.',
          },
        },
        attributes: {
          ar: {
            'basis': 'سبب الإشعار',
            'pieces': 'قطع البوتيك المرتجعة',
            'pieces.*.quantity': 'الكمية المرتجعة',
            'pieces.*.sellable': 'عاد سليمًا',
            'pieces.*.damaged': 'تالف أو لن يعود',
            'lines': 'البنود المُرجَعة',
            'lines.*.key': 'البند',
            'lines.*.quantity': 'الكمية المُرجَعة',
            'lines.*.pieces': 'قطع البوتيك',
            'lines.*.pieces.*.due': 'قطعة البوتيك',
            'lines.*.pieces.*.back': 'ما عاد إلى المخزون',
            'lines.*.pieces.*.damaged': 'ما تلف',
            'lines.*.pieces.*.lost': 'ما لم يعد',
          },
          en: {
            'basis': 'Reason for the credit note',
            'pieces': 'Returned boutique pieces',
            'pieces.*.quantity': 'Quantity returned',
            'pieces.*.sellable': 'Came back sound',
            'pieces.*.damaged': 'Damaged or not coming back',
            'lines': 'Returned lines',
            'lines.*.key': 'Item',
            'lines.*.quantity': 'Returned quantity',
            'lines.*.pieces': 'Boutique pieces',
            'lines.*.pieces.*.due': 'Boutique piece',
            'lines.*.pieces.*.back': 'Back in stock',
            'lines.*.pieces.*.damaged': 'Damaged',
            'lines.*.pieces.*.lost': 'Not back',
          },
        },
      }
    case 'scoped-notes-on':
      return {
        rules: {
          'amount': ['required_without_all:lines,pieces', 'nullable', 'numeric', 'gt:0'],
          'tax_amount': ['nullable', 'numeric', 'min:0', 'lte:amount'],
          'lines': ['nullable', 'array', 'max:200', 'prohibited_unless:basis,return'],
          'lines.*.key': ['required', 'string', 'max:40'],
          'lines.*.quantity': ['required', 'numeric', 'min:0', 'max:999999'],
          'lines.*.pieces': ['nullable', 'array', 'max:50'],
          'lines.*.pieces.*.due': ['nullable', 'integer'],
          'lines.*.pieces.*.back': ['nullable', 'integer', 'min:0', 'max:999999'],
          'lines.*.pieces.*.damaged': ['nullable', 'integer', 'min:0', 'max:999999'],
          'lines.*.pieces.*.lost': ['nullable', 'integer', 'min:0', 'max:999999'],
          'reason': ['required', 'string', 'max:200'],
          'basis': ['required', 'in:"error","return","discount"'],
          'pieces': ['nullable', 'array', 'max:200'],
          'pieces.*.quantity': ['nullable', 'numeric', 'min:0', 'max:100000'],
          'pieces.*.sellable': ['nullable', 'numeric', 'min:0', 'max:100000'],
          'pieces.*.damaged': ['nullable', 'numeric', 'min:0', 'max:100000'],
          'token': ['required', 'string', 'max:64'],
          'order_id': ['nullable', 'integer'],
        },
        messages: {
          ar: {
            'tax_amount.lte': 'الضريبة جزءٌ من مبلغ الإشعار — لا تفوقه.',
            'order_id.prohibited_unless': 'يُسمّى الطلبُ في إشعار الإرجاع وحده.',
            'lines.prohibited_unless': 'البنود المُرجَعة لإشعار إرجاع يدوي وحده.',
          },
          en: {
            'tax_amount.lte': 'Tax is part of the note amount — it cannot exceed it.',
            'order_id.prohibited_unless': 'Only a return credit note names an order.',
            'lines.prohibited_unless': 'Returned lines belong to a manual return credit note only.',
          },
        },
        attributes: {
          ar: {
            'basis': 'سبب الإشعار',
            'pieces': 'قطع البوتيك المرتجعة',
            'pieces.*.quantity': 'الكمية المرتجعة',
            'pieces.*.sellable': 'عاد سليمًا',
            'pieces.*.damaged': 'تالف أو لن يعود',
            'lines': 'البنود المُرجَعة',
            'lines.*.key': 'البند',
            'lines.*.quantity': 'الكمية المُرجَعة',
            'lines.*.pieces': 'قطع البوتيك',
            'lines.*.pieces.*.due': 'قطعة البوتيك',
            'lines.*.pieces.*.back': 'ما عاد إلى المخزون',
            'lines.*.pieces.*.damaged': 'ما تلف',
            'lines.*.pieces.*.lost': 'ما لم يعد',
          },
          en: {
            'basis': 'Reason for the credit note',
            'pieces': 'Returned boutique pieces',
            'pieces.*.quantity': 'Quantity returned',
            'pieces.*.sellable': 'Came back sound',
            'pieces.*.damaged': 'Damaged or not coming back',
            'lines': 'Returned lines',
            'lines.*.key': 'Item',
            'lines.*.quantity': 'Returned quantity',
            'lines.*.pieces': 'Boutique pieces',
            'lines.*.pieces.*.due': 'Boutique piece',
            'lines.*.pieces.*.back': 'Back in stock',
            'lines.*.pieces.*.damaged': 'Damaged',
            'lines.*.pieces.*.lost': 'Not back',
          },
        },
      }
  }
}

/** Admin\CustomerInvoiceController@editPreview#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2324
 * في المصدر: $rules، CustomerInvoiceEdits::attributes */
export const editPreview = (): RuleSet => ({
  rules: {
    'expected_revision': ['nullable', 'integer', 'min:0'],
    'edit_token': ['nullable', 'string', 'max:64'],
    'reason': ['nullable', 'string', 'max:120'],
    'basis': ['nullable', 'string', 'in:error,return'],
    'customer_id': ['required', 'integer'],
    'issued_at': ['required', 'date'],
    'due_at': ['nullable', 'date'],
    'payment_terms_days': ['nullable', 'integer', 'min:0', 'max:365'],
    'branch_id': ['nullable', 'integer'],
    'po_number': ['nullable', 'string', 'max:60'],
    'contract_number': ['nullable', 'string', 'max:60'],
    'external_reference': ['nullable', 'string', 'max:60'],
    'department': ['nullable', 'string', 'max:120'],
    'cost_center': ['nullable', 'string', 'max:60'],
    'attention_to': ['nullable', 'string', 'max:120'],
    'notes': ['nullable', 'string', 'max:2000'],
    'internal_notes': ['nullable', 'string', 'max:2000'],
    'items': ['nullable', 'array', 'min:1', 'max:1000'],
    'items.*.key': ['nullable', 'string', 'max:40'],
    'items.*.item_id': ['nullable', 'integer'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.addon_id': ['nullable', 'integer', 'prohibits:items.*.product_id'],
    'items.*.description': ['nullable', 'string', 'max:255'],
    'items.*.quantity': ['required', 'numeric', 'gt:0', 'max:999999'],
    'items.*.unit_price': ['required', 'numeric', 'min:0', 'max:99999999'],
    'items.*.discount': ['nullable', 'numeric', 'min:0'],
    'items.*.tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'items.*.variant_id': ['nullable', 'integer'],
    'items.*.note': ['nullable', 'string', 'max:500'],
    'items.*.options': ['nullable', 'array', 'max:10'],
    'items.*.options.*.label': ['nullable', 'string', 'max:60'],
    'items.*.options.*.value': ['nullable', 'string', 'max:200'],
    'items.*.addons': ['nullable', 'array', 'max:20'],
    'items.*.addons.*.addon_id': ['required', 'integer'],
    'items.*.addons.*.quantity': ['nullable', 'numeric', 'gt:0', 'max:9999'],
    'items.*.addons.*.included': ['nullable', 'boolean'],
  },
  attributes: {
    ar: {
      customer_id: 'العميل',
      issued_at: 'تاريخ الفاتورة',
      due_at: 'تاريخ الاستحقاق',
      items: 'بنود الفاتورة',
      reason: 'سبب التعديل',
      basis: 'أساس التصحيح',
      branch_id: 'الفرع',
      edit_token: 'رمز النموذج',
      expected_revision: 'نسخة الفاتورة',
    },
    en: {
      customer_id: 'Customer',
      issued_at: 'Invoice date',
      due_at: 'Due date',
      items: 'Invoice lines',
      reason: 'Reason for change',
      basis: 'Correction basis',
      branch_id: 'Branch',
      edit_token: 'Form token',
      expected_revision: 'Invoice version',
    },
  },
})

/** Admin\CustomerInvoiceController@update#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2360
 * في المصدر: CustomerInvoiceEdits::rules، CustomerInvoiceEdits::attributes */
export const update = (): RuleSet => ({
  rules: {
    'expected_revision': ['required', 'integer', 'min:0'],
    'edit_token': ['required', 'string', 'max:64'],
    'reason': ['nullable', 'string', 'max:120'],
    'basis': ['nullable', 'string', 'in:error,return'],
    'customer_id': ['required', 'integer'],
    'issued_at': ['required', 'date'],
    'due_at': ['nullable', 'date'],
    'payment_terms_days': ['nullable', 'integer', 'min:0', 'max:365'],
    'branch_id': ['nullable', 'integer'],
    'po_number': ['nullable', 'string', 'max:60'],
    'contract_number': ['nullable', 'string', 'max:60'],
    'external_reference': ['nullable', 'string', 'max:60'],
    'department': ['nullable', 'string', 'max:120'],
    'cost_center': ['nullable', 'string', 'max:60'],
    'attention_to': ['nullable', 'string', 'max:120'],
    'notes': ['nullable', 'string', 'max:2000'],
    'internal_notes': ['nullable', 'string', 'max:2000'],
    'items': ['nullable', 'array', 'min:1', 'max:1000'],
    'items.*.key': ['nullable', 'string', 'max:40'],
    'items.*.item_id': ['nullable', 'integer'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.addon_id': ['nullable', 'integer', 'prohibits:items.*.product_id'],
    'items.*.description': ['nullable', 'string', 'max:255'],
    'items.*.quantity': ['required', 'numeric', 'gt:0', 'max:999999'],
    'items.*.unit_price': ['required', 'numeric', 'min:0', 'max:99999999'],
    'items.*.discount': ['nullable', 'numeric', 'min:0'],
    'items.*.tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'items.*.variant_id': ['nullable', 'integer'],
    'items.*.note': ['nullable', 'string', 'max:500'],
    'items.*.options': ['nullable', 'array', 'max:10'],
    'items.*.options.*.label': ['nullable', 'string', 'max:60'],
    'items.*.options.*.value': ['nullable', 'string', 'max:200'],
    'items.*.addons': ['nullable', 'array', 'max:20'],
    'items.*.addons.*.addon_id': ['required', 'integer'],
    'items.*.addons.*.quantity': ['nullable', 'numeric', 'gt:0', 'max:9999'],
    'items.*.addons.*.included': ['nullable', 'boolean'],
  },
  attributes: {
    ar: {
      customer_id: 'العميل',
      issued_at: 'تاريخ الفاتورة',
      due_at: 'تاريخ الاستحقاق',
      items: 'بنود الفاتورة',
      reason: 'سبب التعديل',
      basis: 'أساس التصحيح',
      branch_id: 'الفرع',
      edit_token: 'رمز النموذج',
      expected_revision: 'نسخة الفاتورة',
    },
    en: {
      customer_id: 'Customer',
      issued_at: 'Invoice date',
      due_at: 'Due date',
      items: 'Invoice lines',
      reason: 'Reason for change',
      basis: 'Correction basis',
      branch_id: 'Branch',
      edit_token: 'Form token',
      expected_revision: 'Invoice version',
    },
  },
})

/** Admin\CustomerInvoiceController@boutiquePieces#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2421 */
export const boutiquePieces = (): RuleSet => ({
  rules: {
    'reason': ['required', 'string', 'max:200'],
    'pieces': ['required', 'array', 'max:200'],
    'pieces.*.returned': ['nullable', 'integer', 'min:0', 'max:100000'],
    'pieces.*.lost': ['nullable', 'integer', 'min:0', 'max:100000'],
  },
  attributes: {
    ar: {
      'reason': 'السبب',
      'pieces': 'قطع البوتيك',
      'pieces.*.returned': 'عادت إلى الرف',
      'pieces.*.lost': 'لن تعود',
    },
    en: {
      'reason': 'Reason',
      'pieces': 'Boutique pieces',
      'pieces.*.returned': 'Back on the shelf',
      'pieces.*.lost': 'Will not return',
    },
  },
})

/** Admin\CustomerInvoiceController@replace#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2453 */
export const replace = (): RuleSet => ({
  rules: {
    customer_id: ['required', 'integer'],
    reason: ['required', 'string', 'max:120'],
  },
  attributes: {
    ar: { customer_id: 'العميل', reason: 'سبب الاستبدال' },
    en: { customer_id: 'Customer', reason: 'Replacement reason' },
  },
})

/** Admin\CustomerInvoiceController@creditNoteOrder#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2499 */
export const creditNoteOrder = (): RuleSet => ({
  rules: {
    order_id: ['required', 'integer'],
    reason: ['required', 'string', 'max:200'],
  },
})

/** Admin\CustomerInvoiceController@pay#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2600 */
export const pay = (p: { bid: Id }): RuleSet => ({
  rules: {
    customer_id: ['required', 'integer'],
    amount: ['required', 'numeric', 'gt:0'],
    method: ['required', 'string', 'in:"نقدي","بطاقة","تحويل","شيك"'],
    bank_account_id: ['nullable', 'integer', `exists:bank_accounts,id,business_id,"${p.bid}"`],
    occurred_at: ['nullable', 'date'],
    cheque_due_at: ['nullable', 'date'],
    external_reference: ['nullable', 'string', 'max:80'],
    notes: ['nullable', 'string', 'max:500'],
    customer_invoice_id: ['nullable', 'integer'],
    request_key: ['required', 'string', 'max:64'],
    leave_excess: ['nullable', 'boolean'],
    confirm_new: ['nullable', 'boolean'],
  },
  messages: {
    ar: { 'request_key.required': 'حدّث الصفحة ثم أعد تسجيل التحصيل.' },
    en: { 'request_key.required': 'Refresh the page, then record the collection again.' },
  },
  attributes: {
    ar: { amount: 'المبلغ', method: 'وسيلة الدفع', bank_account_id: 'الحساب البنكي' },
    en: { amount: 'Amount', method: 'Payment method', bank_account_id: 'Bank account' },
  },
})

/** Admin\CustomerInvoiceController@cancelPayment#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2861 */
export const cancelPayment = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
})

/** Admin\CustomerInvoiceController@savePreparation#1 — app/Http/Controllers/Admin/CustomerInvoiceController.php:2890
 * في المصدر: CustomerInvoicePreparations::rules، CustomerInvoicePreparations::attributes */
export const savePreparation = (p: { bid: Id; customOccasions: string[] }): RuleSet => ({
  rules: {
    'preparation.enabled': ['nullable', 'boolean'],
    'preparation.fulfillment_type': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'in:"pickup","delivery"',
    ],
    'preparation.branch_id': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'integer',
      `exists:branches,id,business_id,"${p.bid}"`,
    ],
    'preparation.scheduled_for': ['nullable', 'required_if_accepted:preparation.enabled', 'date'],
    'preparation.recipient_name': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'string',
      'max:120',
    ],
    'preparation.recipient_phone': [
      'nullable',
      'required_if_accepted:preparation.enabled',
      'string',
      'max:32',
      'regex:/^[0-9+()\\-\\s]{8,}$/',
    ],
    'preparation.delivery_address': [
      'nullable',
      'required_if:preparation.fulfillment_type,delivery',
      'string',
      'max:500',
    ],
    'preparation.delivery_notes': ['nullable', 'string', 'max:1000'],
    'preparation.internal_notes': ['nullable', 'string', 'max:2000'],
    'preparation.is_gift': ['nullable', 'boolean'],
    'preparation.occasion_type': [
      'nullable',
      Rule.in([
        'birthday',
        'anniversary',
        'graduation',
        'wedding',
        'newborn',
        'congratulations',
        'apology',
        'thank_you',
        'love',
        'other',
        ...p.customOccasions,
      ]),
    ],
    'preparation.occasion_text': ['nullable', 'string', 'max:40'],
    'preparation.card_message': ['nullable', 'string', 'max:500'],
    'preparation.sender_name': ['nullable', 'string', 'max:120'],
    'preparation.hide_sender': ['nullable', 'boolean'],
    'preparation.card_identity_confirmed': ['nullable', 'boolean'],
  },
  attributes: {
    ar: {
      'preparation.fulfillment_type': 'نوع التسليم',
      'preparation.branch_id': 'فرع التجهيز',
      'preparation.scheduled_for': 'موعد التسليم',
      'preparation.recipient_name': 'اسم المستلم',
      'preparation.recipient_phone': 'هاتف المستلم',
      'preparation.delivery_address': 'عنوان التوصيل',
      'preparation.delivery_notes': 'تعليمات التوصيل',
      'preparation.internal_notes': 'ملاحظات التجهيز',
      'preparation.occasion_type': 'المناسبة',
      'preparation.occasion_text': 'المناسبة',
      'preparation.card_message': 'رسالة البطاقة',
      'preparation.sender_name': 'اسم المرسل',
    },
    en: {
      'preparation.fulfillment_type': 'Delivery type',
      'preparation.branch_id': 'Preparation branch',
      'preparation.scheduled_for': 'Delivery time',
      'preparation.recipient_name': 'Recipient name',
      'preparation.recipient_phone': 'Recipient phone',
      'preparation.delivery_address': 'Delivery address',
      'preparation.delivery_notes': 'Delivery instructions',
      'preparation.internal_notes': 'Preparation notes',
      'preparation.occasion_type': 'Occasion',
      'preparation.occasion_text': 'Occasion',
      'preparation.card_message': 'Card message',
      'preparation.sender_name': 'Sender name',
    },
  },
})
