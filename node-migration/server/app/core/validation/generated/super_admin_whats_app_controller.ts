/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\WhatsAppController@connectShared#1 — app/Http/Controllers/SuperAdmin/WhatsAppController.php:46 */
export const connectShared = (): RuleSet => ({
  rules: {
    phone_number_id: ['required', 'string', 'max:100'],
    waba_id: ['nullable', 'string', 'max:100'],
    display_phone_number: ['nullable', 'string', 'max:32'],
    access_token: ['required', 'string', 'min:20', 'max:1000'],
  },
  messages: {
    ar: { 'access_token.required': 'الصق رمز الوصول الدائم من لوحة ميتا.' },
    en: { 'access_token.required': 'Paste the permanent access token from the Meta dashboard.' },
  },
})

/** SuperAdmin\WhatsAppController@connectSales#1 — app/Http/Controllers/SuperAdmin/WhatsAppController.php:156 */
export const connectSales = (): RuleSet => ({
  rules: {
    phone_number_id: ['required', 'string', 'max:100'],
    waba_id: ['nullable', 'string', 'max:100'],
    display_phone_number: ['nullable', 'string', 'max:32'],
    access_token: ['required', 'string', 'min:20', 'max:1000'],
  },
  messages: {
    ar: { 'access_token.required': 'الصق رمز الوصول الدائم من لوحة ميتا.' },
    en: { 'access_token.required': 'Paste the permanent access token from the Meta dashboard.' },
  },
})

/** SuperAdmin\WhatsAppController@supportInbox#1 — app/Http/Controllers/SuperAdmin/WhatsAppController.php:311 */
export const supportInbox = (): RuleSet => ({
  rules: {
    supports_inbox: ['required', 'boolean'],
  },
})

/** SuperAdmin\WhatsAppController@updateBusiness#1 — app/Http/Controllers/SuperAdmin/WhatsAppController.php:349 */
export const updateBusiness = (): RuleSet => ({
  rules: {
    whatsapp_enabled: ['sometimes', 'boolean'],
    whatsapp_own_allowed: ['sometimes', 'boolean'],
    whatsapp_shared_allowed: ['sometimes', 'boolean'],
    whatsapp_monthly_limit: ['sometimes', 'nullable', 'integer', 'min:-1', 'max:1000000'],
    whatsapp_mode: ['sometimes', 'in:"abaad_shared","business_own"'],
  },
})

/** SuperAdmin\WhatsAppController@confirmBilling#1 — app/Http/Controllers/SuperAdmin/WhatsAppController.php:539 */
export const confirmBilling = (): RuleSet => ({
  rules: {
    evidence_kind: ['required', 'in:"meta_invoice","payment_settings","meta_charge"'],
    evidence_reference: ['required', 'string', 'min:3', 'max:120'],
    evidence_waba_id: ['required', 'string', 'max:40'],
    evidence_checked: ['accepted'],
    evidence_owner: ['accepted'],
    evidence_card: ['accepted'],
  },
  messages: {
    ar: {
      'evidence_checked.accepted': 'أقرّ أنك رأيت معرّف هذا الحساب في الدليل.',
      'evidence_owner.accepted': 'أقرّ أن مالك الحساب نشاط التاجر.',
      'evidence_card.accepted': 'أقرّ أن وسيلة الدفع للتاجر لا لأبعاد ولا لشريك.',
    },
    en: {
      'evidence_checked.accepted': "Confirm that you saw this account's ID in the evidence.",
      'evidence_owner.accepted': "Confirm that the account's owner is the merchant's business.",
      'evidence_card.accepted':
        'Confirm that the payment method belongs to the merchant, not to Abaad or a partner.',
    },
  },
  attributes: {
    ar: {
      evidence_kind: 'نوع الدليل',
      evidence_reference: 'مرجع الدليل',
      evidence_waba_id: 'معرّف الحساب',
    },
    en: {
      evidence_kind: 'Evidence type',
      evidence_reference: 'Evidence reference',
      evidence_waba_id: 'Account ID',
    },
  },
})

/** SuperAdmin\WhatsAppController@confirmBilling#2 — app/Http/Controllers/SuperAdmin/WhatsAppController.php:560 */
export const confirmBilling2 = (): RuleSet => ({
  rules: {
    evidence_kind: ['required', 'in:"meta_invoice","payment_settings"'],
    evidence_reference: ['required', 'string', 'min:3', 'max:120'],
    evidence_checked: ['accepted'],
    evidence_waba_id: ['required', 'string', 'max:40'],
  },
})
