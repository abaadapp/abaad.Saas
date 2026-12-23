/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\WhatsAppCampaignsController@store#1 — app/Http/Controllers/Admin/WhatsAppCampaignsController.php:66
 * في المصدر: $business->id */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:80'],
    template_id: [
      'required',
      'integer',
      `exists:whatsapp_campaign_templates,id,business_id,"${p.bid}"`,
    ],
    confirm_count: ['required', 'integer', 'min:1'],
    consent: ['accepted'],
    scheduled_at: ['nullable', 'date'],
  },
  attributes: {
    ar: {
      name: 'اسم الحملة',
      template_id: 'القالب',
      confirm_count: 'عدد الرسائل',
      consent: 'إقرار الموافقة',
      scheduled_at: 'وقت الإرسال',
    },
    en: {
      name: 'Campaign name',
      template_id: 'Template',
      confirm_count: 'Number of messages',
      consent: 'Consent confirmation',
      scheduled_at: 'Dispatched at',
    },
  },
})

/** Admin\WhatsAppCampaignsController@storeTemplate#1 — app/Http/Controllers/Admin/WhatsAppCampaignsController.php:117 */
export const storeTemplate = (): RuleSet => ({
  rules: {
    'title': ['required', 'string', 'max:80'],
    'language': ['required', 'in:"ar","en"'],
    'body': ['required', 'string', 'max:900'],
    'button': ['nullable', 'array'],
    'button.title': ['nullable', 'string', 'max:25'],
    'button.url': ['nullable', 'string', 'max:2000'],
  },
  attributes: {
    ar: {
      'title': 'اسم القالب',
      'language': 'لغة القالب',
      'body': 'نص الرسالة',
      'button': 'الزر',
      'button.title': 'عنوان الزر',
      'button.url': 'رابط الزر',
    },
    en: {
      'title': 'Template name',
      'language': 'Template language',
      'body': 'Message text',
      'button': 'Button',
      'button.title': 'Button title',
      'button.url': 'Button link',
    },
  },
})

/** Admin\WhatsAppCampaignsController@optOut#1 — app/Http/Controllers/Admin/WhatsAppCampaignsController.php:181 */
export const optOut = (): RuleSet => ({
  rules: {
    phone: ['required', 'string', 'max:30'],
  },
  attributes: {
    ar: { phone: 'رقم الهاتف' },
    en: { phone: 'Phone number' },
  },
})
