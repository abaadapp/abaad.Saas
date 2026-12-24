/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { RealAttachment } from '../attachment.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\PurchaseOrderController@preview#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:408 */
export const preview = (): RuleSet => ({
  rules: {
    'supplier_id': ['nullable', 'integer'],
    'ordered_at': ['nullable', 'date'],
    'expected_delivery_at': ['nullable', 'date'],
    'supplier_reference': ['nullable', 'string', 'max:100'],
    'supplier_discount': ['nullable', 'numeric'],
    'shipping_cost': ['nullable', 'numeric'],
    'tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'payment_method': ['nullable', 'string', 'in:"نقدي","تحويل بنكي","بطاقة","آجل"'],
    'payment_terms_days': ['nullable', 'integer', 'min:0', 'max:365'],
    'notes': ['nullable', 'string', 'max:1000'],
    'items': ['nullable', 'array'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.name': ['nullable', 'string', 'max:255'],
    'items.*.purchase_unit': ['nullable', 'string', 'max:40'],
    'items.*.units_per_purchase_unit': ['nullable', 'numeric'],
    'items.*.cost': ['nullable', 'numeric'],
    'items.*.quantity': ['nullable', 'numeric'],
    'lang': ['nullable', 'string', 'in:"ar","en"'],
  },
})

/** Admin\PurchaseOrderController@defaultSupplier#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:529
 * في المصدر: $bid */
export const defaultSupplier = (p: { bid: Id }): RuleSet => ({
  rules: {
    supplier_id: ['nullable', 'integer', `exists:suppliers,id,business_id,"${p.bid}"`],
  },
  messages: {
    ar: { 'supplier_id.exists': 'هذا المورّد ليس من موردي متجرك.' },
    en: { 'supplier_id.exists': 'This supplier does not belong to your shop.' },
  },
  attributes: {
    ar: { supplier_id: 'المورد الافتراضي' },
    en: { supplier_id: 'Default supplier' },
  },
})

/** Admin\PurchaseOrderController@store#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:591 */
export const store = (): RuleSet => ({
  rules: {
    'branch_id': ['required', 'integer'],
    'supplier_id': ['required', 'integer'],
    'ordered_at': ['required', 'date'],
    'expected_delivery_at': ['nullable', 'date', 'after_or_equal:ordered_at'],
    'supplier_reference': ['nullable', 'string', 'max:100'],
    'supplier_discount': ['nullable', 'numeric', 'min:0'],
    'shipping_cost': ['nullable', 'numeric', 'min:0'],
    'tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'notes': ['nullable', 'string', 'max:1000'],
    'internal_notes': ['nullable', 'string', 'max:1000'],
    'payment_method': ['required', 'string', 'in:"نقدي","تحويل بنكي","بطاقة","آجل"'],
    'payment_terms_days': ['nullable', 'integer', 'min:0', 'max:365'],
    'payment_reference': ['nullable', 'string', 'max:60'],
    'draft': ['nullable', 'boolean'],
    'form_token': ['nullable', 'string', 'max:64'],
    'attachment': [
      'nullable',
      'file',
      'max:10240',
      'extensions:jpg,jpeg,png,pdf,webp,heic',
      new RealAttachment(),
    ],
    'items': ['required', 'array', 'min:1'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.name': ['required', 'string', 'max:255'],
    'items.*.purchase_unit': ['nullable', 'string', 'max:40'],
    'items.*.units_per_purchase_unit': ['nullable', 'numeric', 'min:0.001', 'max:100000'],
    'items.*.cost': ['required', 'numeric', 'min:0'],
    'items.*.quantity': ['required', 'integer', 'min:1'],
  },
  messages: {
    ar: {
      'supplier_id.required': 'اختر المورد',
      'payment_method.required': 'اختر طريقة الدفع المتّفق عليها مع المورّد',
      'branch_id.required': 'اختر الفرع',
      'items.required': 'أضف صنفًا واحدًا على الأقل',
      'items.min': 'أضف صنفًا واحدًا على الأقل',
      'items.*.quantity.min': 'الكمية يجب أن تكون أكبر من صفر',
      'items.*.cost.numeric': 'تكلفة الوحدة غير صحيحة',
      'expected_delivery_at.after_or_equal': 'تاريخ الوصول لا يمكن أن يكون قبل تاريخ الطلب',
      'attachment.extensions': 'الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.',
      'attachment.max': 'أقصى حجم 10 ميجابايت.',
    },
    en: {
      'supplier_id.required': 'Choose the supplier',
      'payment_method.required': 'Choose the payment method agreed with the supplier',
      'branch_id.required': 'Choose branch',
      'items.required': 'Add at least one item',
      'items.min': 'Add at least one item',
      'items.*.quantity.min': 'Quantity must be greater than zero',
      'items.*.cost.numeric': 'Unit cost is not valid',
      'expected_delivery_at.after_or_equal': 'The delivery date cannot be before the order date',
      'attachment.extensions': 'Supported formats: JPG, PNG, PDF, WEBP, HEIC.',
      'attachment.max': 'Max size 10 MB.',
    },
  },
  attributes: {
    ar: {
      'items.*.quantity': 'الكمية',
      'items.*.cost': 'تكلفة الوحدة',
      'attachment': 'مرفق أمر الشراء',
    },
    en: {
      'items.*.quantity': 'Quantity',
      'items.*.cost': 'Unit cost',
      'attachment': 'Purchase order attachment',
    },
  },
})

/** Admin\PurchaseOrderController@hideUnit#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:823 */
export const hideUnit = (): RuleSet => ({
  rules: {
    unit: ['required', 'string', 'max:40'],
  },
})

/** Admin\PurchaseOrderController@receive#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:894
 * في المصدر: $po->id */
export const receive = (p: { id: Id }): RuleSet => ({
  rules: {
    'items': ['nullable', 'array'],
    'items.*.id': ['required', `exists:purchase_order_items,id,purchase_order_id,"${p.id}"`],
    'items.*.quantity': ['required', 'integer', 'min:0'],
    'received_at': ['nullable', 'date'],
    'receiver': ['nullable', 'string', 'max:255'],
    'notes': ['nullable', 'string', 'max:1000'],
    'attachment': [
      'nullable',
      'file',
      'max:10240',
      'extensions:jpg,jpeg,png,pdf,webp,heic',
      new RealAttachment(),
    ],
  },
  messages: {
    ar: {
      'attachment.extensions': 'الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.',
      'attachment.max': 'أقصى حجم 10 ميجابايت.',
    },
    en: {
      'attachment.extensions': 'Supported formats: JPG, PNG, PDF, WEBP, HEIC.',
      'attachment.max': 'Max size 10 MB.',
    },
  },
  attributes: {
    ar: {
      'items.*.quantity': 'الكمية المستلمة',
      'receiver': 'المستلِم',
      'attachment': 'ورقة المورّد',
    },
    en: {
      'items.*.quantity': 'received quantity',
      'receiver': 'Received by',
      'attachment': "Supplier's delivery note",
    },
  },
})

/** Admin\PurchaseOrderController@rejectReceipt#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:990 */
export const rejectReceipt = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
  attributes: {
    ar: { reason: 'سبب الرفض' },
    en: { reason: 'Rejection reason' },
  },
})

/** Admin\PurchaseOrderController@uploadReceipt#1 — app/Http/Controllers/Admin/PurchaseOrderController.php:1009 */
export const uploadReceipt = (): RuleSet => ({
  rules: {
    receipt: [
      'required',
      'file',
      'max:10240',
      'extensions:jpg,jpeg,png,pdf,webp,heic',
      new RealAttachment(),
    ],
  },
  messages: {
    ar: {
      'receipt.extensions': 'الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.',
      'receipt.max': 'أقصى حجم 10 ميجابايت.',
    },
    en: {
      'receipt.extensions': 'Supported formats: JPG, PNG, PDF, WEBP, HEIC.',
      'receipt.max': 'Max size 10 MB.',
    },
  },
  attributes: {
    ar: { receipt: 'إيصال الدفع' },
    en: { receipt: 'Payment receipt' },
  },
})
