/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\CollectOnDeliveryController@store#1 — app/Http/Controllers/Admin/CollectOnDeliveryController.php:34 */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    amount: ['required', 'numeric', 'gt:0'],
    method: ['required', 'string', 'in:"نقدي","بطاقة","تحويل","شيك"'],
    bank_account_id: ['nullable', 'integer', `exists:bank_accounts,id,business_id,"${p.bid}"`],
    cheque_due_at: ['nullable', 'date'],
    notes: ['nullable', 'string', 'max:500'],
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
