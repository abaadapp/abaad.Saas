/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Support\WhatsAppOrderCheckout@preparation#1 — app/Support/WhatsAppOrderCheckout.php:265
 * في المصدر: CustomerInvoicePreparations::rules، $bid، CustomerInvoicePreparations::attributes */
export const preparation = (p: { bid: Id; customOccasions: string[] }): RuleSet => ({
  rules: {
    enabled: ['nullable', 'boolean'],
    fulfillment_type: ['nullable', 'required_if_accepted:enabled', 'in:"pickup","delivery"'],
    branch_id: [
      'nullable',
      'required_if_accepted:enabled',
      'integer',
      `exists:branches,id,business_id,"${p.bid}"`,
    ],
    scheduled_for: ['nullable', 'required_if_accepted:enabled', 'date'],
    recipient_name: ['nullable', 'required_if_accepted:enabled', 'string', 'max:120'],
    recipient_phone: [
      'nullable',
      'required_if_accepted:enabled',
      'string',
      'max:32',
      'regex:/^[0-9+()\\-\\s]{8,}$/',
    ],
    delivery_address: ['nullable', 'required_if:fulfillment_type,delivery', 'string', 'max:500'],
    delivery_notes: ['nullable', 'string', 'max:1000'],
    internal_notes: ['nullable', 'string', 'max:2000'],
    is_gift: ['nullable', 'boolean'],
    occasion_type: [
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
    occasion_text: ['nullable', 'string', 'max:40'],
    card_message: ['nullable', 'string', 'max:500'],
    sender_name: ['nullable', 'string', 'max:120'],
    hide_sender: ['nullable', 'boolean'],
    card_identity_confirmed: ['nullable', 'boolean'],
  },
  attributes: {
    ar: {
      fulfillment_type: 'نوع التسليم',
      branch_id: 'فرع التجهيز',
      scheduled_for: 'موعد التسليم',
      recipient_name: 'اسم المستلم',
      recipient_phone: 'هاتف المستلم',
      delivery_address: 'عنوان التوصيل',
      delivery_notes: 'تعليمات التوصيل',
      internal_notes: 'ملاحظات التجهيز',
      occasion_type: 'المناسبة',
      occasion_text: 'المناسبة',
      card_message: 'رسالة البطاقة',
      sender_name: 'اسم المرسل',
    },
    en: {
      fulfillment_type: 'Delivery type',
      branch_id: 'Preparation branch',
      scheduled_for: 'Delivery time',
      recipient_name: 'Recipient name',
      recipient_phone: 'Recipient phone',
      delivery_address: 'Delivery address',
      delivery_notes: 'Delivery instructions',
      internal_notes: 'Preparation notes',
      occasion_type: 'Occasion',
      occasion_text: 'Occasion',
      card_message: 'Card message',
      sender_name: 'Sender name',
    },
  },
})
