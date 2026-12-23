/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\WhatsAppBillingController@reopen#1 — app/Http/Controllers/SuperAdmin/WhatsAppBillingController.php:42 */
export const reopen = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:200'],
  },
  attributes: {
    ar: { reason: 'السبب' },
    en: { reason: 'Reason' },
  },
})

/** SuperAdmin\WhatsAppBillingController@open#1 — app/Http/Controllers/SuperAdmin/WhatsAppBillingController.php:85 */
export const open = (): RuleSet => ({
  rules: {
    business_id: ['required', 'integer', 'exists:businesses,id'],
    messages: ['required', 'integer', 'min:1', 'max:50'],
    hours: ['required', 'integer', 'min:1', 'max:168'],
    charges_accepted: ['accepted'],
    phones: ['required', 'string', 'max:500'],
  },
  messages: {
    ar: { 'charges_accepted.accepted': 'وافق أولًا على الرسوم الفعلية على بطاقة حساب الاختبار.' },
    en: { 'charges_accepted.accepted': "First accept real charges on the test account's card." },
  },
  attributes: {
    ar: {
      business_id: 'المتجر',
      messages: 'عدد الرسائل',
      hours: 'المدة بالساعات',
      phones: 'أرقام الاختبار',
    },
    en: {
      business_id: 'Store',
      messages: 'Number of messages',
      hours: 'Duration in hours',
      phones: 'Test numbers',
    },
  },
})

/** SuperAdmin\WhatsAppBillingController@pass#1 — app/Http/Controllers/SuperAdmin/WhatsAppBillingController.php:117 */
export const pass = (): RuleSet => ({
  rules: {
    kind: ['required', 'in:"meta_invoice","billing_charge"'],
    price_id: ['required', 'integer'],
    waba_id: ['required', 'string', 'max:40'],
    reference: ['required', 'string', 'min:3', 'max:120'],
    abaad_reference: ['required', 'string', 'min:3', 'max:120'],
    amount: ['nullable', 'numeric', 'min:0', 'max:100000'],
    currency: ['nullable', 'string', 'regex:/^[A-Za-z]{3}$/', 'required_with:amount'],
    merchant_checked: ['accepted'],
    abaad_checked: ['accepted'],
  },
  messages: {
    ar: {
      'merchant_checked.accepted': 'أقرّ أنك رأيت الرسم على حساب التاجر.',
      'abaad_checked.accepted': 'أقرّ أنك راجعت حساب أبعاد ولم يظهر فيه الرسم.',
    },
    en: {
      'merchant_checked.accepted': "Confirm that you saw the charge on the merchant's account.",
      'abaad_checked.accepted':
        "Confirm that you checked Abaad's account and the charge is not there.",
    },
  },
  attributes: {
    ar: {
      kind: 'نوع الدليل',
      price_id: 'الرسالة',
      waba_id: 'معرّف الحساب',
      reference: 'مرجع الدليل',
      abaad_reference: 'مرجع مراجعة حساب أبعاد',
      amount: 'المبلغ',
      currency: 'العملة',
    },
    en: {
      kind: 'Evidence type',
      price_id: 'Message',
      waba_id: 'Account ID',
      reference: 'Evidence reference',
      abaad_reference: "Reference for checking Abaad's account",
      amount: 'Amount',
      currency: 'Currency',
    },
  },
})

/** SuperAdmin\WhatsAppBillingController@launch#1 — app/Http/Controllers/SuperAdmin/WhatsAppBillingController.php:146 */
export const launch = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:10', 'max:200'],
    acknowledge: ['accepted'],
  },
  attributes: {
    ar: { reason: 'السبب', acknowledge: 'الإقرار' },
    en: { reason: 'Reason', acknowledge: 'Acknowledgement' },
  },
})

/** SuperAdmin\WhatsAppBillingController@relock#1 — app/Http/Controllers/SuperAdmin/WhatsAppBillingController.php:158 */
export const relock = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:200'],
  },
  attributes: {
    ar: { reason: 'السبب' },
    en: { reason: 'Reason' },
  },
})
