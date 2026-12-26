/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\PreparationController@check#1 — app/Http/Controllers/Admin/PreparationController.php:800 */
export const check = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:64'],
    checked: ['required', 'boolean'],
  },
})

/** Admin\PreparationController@move#1 — app/Http/Controllers/Admin/PreparationController.php:923
 * في المصدر: OrderTransition::boutiqueAnswerRules */
export const move = (): RuleSet => ({
  rules: {
    'status': [
      'required',
      'string',
      'in:"جديد","مؤكّد","قيد التجهيز","جاهز","خرج للتوصيل","تم التسليم","تم الاستلام","تعذّر التوصيل","مكتمل","ملغي"',
    ],
    'pieces': ['nullable', 'array'],
    'pieces.*.returned': ['nullable', 'integer', 'min:0', 'max:1000'],
    'pieces.*.lost': ['nullable', 'integer', 'min:0', 'max:1000'],
    'pieces.*.damaged': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines': ['nullable', 'array'],
    'lines.*.sellable': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines.*.damaged': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines.*.lost': ['nullable', 'integer', 'min:0', 'max:1000'],
  },
})

/** Admin\PreparationController@invoiceMove#1 — app/Http/Controllers/Admin/PreparationController.php:1177 */
export const invoiceMove = (): RuleSet => ({
  rules: {
    status: [
      'required',
      'string',
      'in:"جديد","مؤكّد","قيد التجهيز","جاهز","خرج للتوصيل","تم التسليم","تم الاستلام","تعذّر التوصيل","مكتمل","ملغي"',
    ],
  },
})

/** Admin\PreparationController@invoiceDetails#1 — app/Http/Controllers/Admin/PreparationController.php:1227
 * في المصدر: CustomerInvoicePreparations::rules، CustomerInvoicePreparations::attributes */
export const invoiceDetails = (p: { bid: Id; customOccasions: string[] }): RuleSet => ({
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
