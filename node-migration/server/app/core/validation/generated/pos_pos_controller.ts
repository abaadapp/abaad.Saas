/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { customerPhone } from '../app_rules.js'
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Pos\PosController@applyCoupon#1 — app/Http/Controllers/Pos/PosController.php:307 */
export const applyCoupon = (): RuleSet => ({
  rules: {
    code: ['required', 'string', 'max:40'],
    subtotal: ['required', 'numeric', 'min:0'],
    customer: ['nullable', 'string'],
    customer_id: ['nullable', 'integer'],
    customer_phone: ['nullable', 'string', 'max:50'],
  },
})

/** Pos\PosController@checkout#1 — app/Http/Controllers/Pos/PosController.php:366
 * في المصدر: CustomArrangement::rules، FlowerOrder::rules، FlowerOrder::messages */
export const checkout = (p: { customOccasions: string[] }): RuleSet => ({
  rules: {
    'items': ['required', 'array', 'min:1'],
    'items.*.id': ['nullable', 'integer'],
    'items.*.addon_id': ['nullable', 'integer'],
    'items.*.variant_id': ['nullable', 'integer'],
    'items.*.addons': ['nullable', 'array'],
    'items.*.addons.*.addon_id': ['required_with:items.*.addons', 'integer'],
    'items.*.addons.*.qty': ['nullable', 'integer', 'min:1'],
    'items.*.name': ['required', 'string'],
    'items.*.price': ['nullable', 'numeric'],
    'items.*.qty': ['required', 'integer', 'min:1'],
    'items.*.note': ['nullable', 'string', 'max:255'],
    'items.*.season_id': ['nullable', 'integer'],
    'customer': ['nullable', 'string'],
    'customer_id': ['nullable', 'integer'],
    'customer_phone': ['nullable', 'string', 'max:50'],
    'customer_language': ['nullable', 'string', 'in:"ar","en"'],
    'payment_method': ['required', 'string'],
    'credit': ['nullable', 'boolean'],
    'paid_now': ['nullable', 'numeric', 'min:0'],
    'due_at': ['nullable', 'date'],
    'credit_override_reason': ['nullable', 'string', 'max:200'],
    'block_override_reason': ['nullable', 'string', 'max:200'],
    'delivery_fee': ['nullable', 'numeric', 'min:0'],
    'resume_id': ['nullable', 'integer'],
    'coupon_code': ['nullable', 'string', 'max:40'],
    'client_uuid': ['nullable', 'string', 'max:64'],
    'till_ticket': ['nullable', 'string', 'max:2048'],
    'till_ticket_seen': ['nullable', 'integer', 'min:0'],
    'redeem_points': ['nullable', 'integer', 'min:0'],
    'redeem_discount': ['nullable', 'numeric', 'min:0'],
    'replay': ['nullable', 'boolean'],
    'expected_total': ['nullable', 'numeric', 'min:0'],
    'queued_at': ['nullable', 'integer', 'min:0'],
    'loyalty_rules': ['nullable', 'array'],
    'items.*.custom': ['nullable', 'array'],
    'items.*.custom.template_id': ['nullable', 'integer'],
    'items.*.custom.mode': ['required_with:items.*.custom', 'string', 'in:value,budget'],
    'items.*.custom.price': ['required_with:items.*.custom', 'numeric', 'min:0.001'],
    'items.*.custom.base_value': ['nullable', 'numeric', 'min:0'],
    'items.*.custom.fields': ['nullable', 'array', 'max:60'],
    'items.*.custom.fields.*.field_id': ['required_with:items.*.custom.fields', 'integer'],
    'items.*.custom.fields.*.value': ['nullable'],
    'items.*.custom.components': ['nullable', 'array', 'max:60'],
    'items.*.custom.components.*.product_id': [
      'required_with:items.*.custom.components',
      'integer',
    ],
    'items.*.custom.components.*.quantity': [
      'required_with:items.*.custom.components',
      'numeric',
      'min:0.001',
      'max:9999',
    ],
    'items.*.custom.components.*.restockable': ['nullable', 'boolean'],
    'items.*.custom.flower_value': ['nullable', 'numeric', 'min:0'],
    'items.*.custom.colors': ['nullable', 'array', 'max:20'],
    'items.*.custom.colors.*': ['string', 'max:40'],
    'items.*.custom.packaging_label': ['nullable', 'string', 'max:120'],
    'items.*.custom.florist_notes': ['nullable', 'string', 'max:1000'],
    'items.*.custom.components.*.kind': ['nullable', 'string', 'in:flower,packaging'],
    'fulfillment_type': ['sometimes', 'nullable', 'in:"pickup","delivery"'],
    'recipient_name': ['sometimes', 'nullable', 'string', 'max:120'],
    'recipient_phone': [
      'sometimes',
      'nullable',
      'string',
      'max:32',
      'regex:/^[0-9+()\\-\\s]{8,}$/',
    ],
    'scheduled_for': ['sometimes', 'nullable', 'date'],
    'occasion_type': [
      'sometimes',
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
    'card_message': ['sometimes', 'nullable', 'string', 'max:500'],
    'sender_name': ['sometimes', 'nullable', 'string', 'max:120'],
    'hide_sender': ['sometimes', 'boolean'],
    'delivery_address': ['sometimes', 'nullable', 'string', 'max:500'],
    'delivery_notes': ['sometimes', 'nullable', 'string', 'max:1000'],
    'internal_notes': ['sometimes', 'nullable', 'string', 'max:1000'],
  },
  messages: {
    ar: {
      'payment_method.required': 'اختر وسيلة الدفع.',
      'recipient_phone.regex': 'رقم المستلِم غير صالح — أرقامٌ فقط، ثمانية فأكثر.',
      'scheduled_for.date': 'موعد التسليم غير صالح.',
    },
    en: {
      'payment_method.required': 'Choose a payment method.',
      'recipient_phone.regex': 'Invalid recipient phone — digits only, eight or more.',
      'scheduled_for.date': 'Invalid delivery time.',
    },
  },
})

/** Pos\PosController@hold#1 — app/Http/Controllers/Pos/PosController.php:1171
 * في المصدر: CustomArrangement::rules */
export const hold = (): RuleSet => ({
  rules: {
    'items': ['required', 'array', 'min:1'],
    'items.*.id': ['nullable', 'integer'],
    'items.*.addon_id': ['nullable', 'integer'],
    'items.*.variant_id': ['nullable', 'integer'],
    'items.*.addons': ['nullable', 'array'],
    'items.*.addons.*.addon_id': ['required_with:items.*.addons', 'integer'],
    'items.*.addons.*.qty': ['nullable', 'integer', 'min:1'],
    'items.*.name': ['required', 'string'],
    'items.*.price': ['nullable', 'numeric'],
    'items.*.qty': ['required', 'integer', 'min:1'],
    'items.*.note': ['nullable', 'string', 'max:255'],
    'items.*.season_id': ['nullable', 'integer'],
    'customer': ['nullable', 'string'],
    'total': ['nullable', 'numeric'],
    'coupon_code': ['nullable', 'string', 'max:40'],
    'kind': ['nullable', 'in:hold,save'],
    'resume_id': ['nullable', 'integer'],
    'items.*.custom': ['nullable', 'array'],
    'items.*.custom.template_id': ['nullable', 'integer'],
    'items.*.custom.mode': ['required_with:items.*.custom', 'string', 'in:value,budget'],
    'items.*.custom.price': ['required_with:items.*.custom', 'numeric', 'min:0.001'],
    'items.*.custom.base_value': ['nullable', 'numeric', 'min:0'],
    'items.*.custom.fields': ['nullable', 'array', 'max:60'],
    'items.*.custom.fields.*.field_id': ['required_with:items.*.custom.fields', 'integer'],
    'items.*.custom.fields.*.value': ['nullable'],
    'items.*.custom.components': ['nullable', 'array', 'max:60'],
    'items.*.custom.components.*.product_id': [
      'required_with:items.*.custom.components',
      'integer',
    ],
    'items.*.custom.components.*.quantity': [
      'required_with:items.*.custom.components',
      'numeric',
      'min:0.001',
      'max:9999',
    ],
    'items.*.custom.components.*.restockable': ['nullable', 'boolean'],
    'items.*.custom.flower_value': ['nullable', 'numeric', 'min:0'],
    'items.*.custom.colors': ['nullable', 'array', 'max:20'],
    'items.*.custom.colors.*': ['string', 'max:40'],
    'items.*.custom.packaging_label': ['nullable', 'string', 'max:120'],
    'items.*.custom.florist_notes': ['nullable', 'string', 'max:1000'],
    'items.*.custom.components.*.kind': ['nullable', 'string', 'in:flower,packaging'],
  },
})

/** Pos\PosController@storeOccasion#1 — app/Http/Controllers/Pos/PosController.php:1438 */
export const storeOccasion = (): RuleSet => ({
  rules: {
    label: ['required', 'string', 'min:2', 'max:40'],
  },
  messages: {
    ar: { 'label.required': 'اكتب اسم المناسبة.', 'label.min': 'اسم المناسبة قصير جدًّا.' },
    en: {
      'label.required': 'Enter the occasion name.',
      'label.min': 'The occasion name is too short.',
    },
  },
})

/** Pos\PosController@storeCustomer#1 — app/Http/Controllers/Pos/PosController.php:1458
 * في المصدر: Customers::phoneRule، Customers::languageRule */
export const storeCustomer = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50', customerPhone(p.bid, null)],
    email: ['nullable', 'email', 'max:255'],
    tax_number: ['nullable', 'string', 'max:50'],
    language: ['required', 'string', 'in:"ar","en"'],
  },
})

/** Pos\PosController@outboxStatus#1 — app/Http/Controllers/Pos/PosController.php:1889 */
export const outboxStatus = (): RuleSet => ({
  rules: {
    'uuids': ['required', 'array', 'max:100'],
    'uuids.*': ['required', 'string', 'max:64'],
  },
})
