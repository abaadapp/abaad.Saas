/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Purchasing\SupplierSettlementController@pay#1 — app/Http/Controllers/Admin/Purchasing/SupplierSettlementController.php:92
 * في المصدر: $bid */
export const pay = (p: { bid: Id }): RuleSet => ({
  rules: {
    'amount': ['required', 'numeric', 'min:0.001'],
    'paid_at': ['nullable', 'date'],
    'from': ['required', 'in:"cash","bank"'],
    'bank_account_id': ['nullable', 'integer', `exists:bank_accounts,id,business_id,"${p.bid}"`],
    'request_key': ['required', 'string', 'max:64'],
    'allocations': ['nullable', 'array'],
    'allocations.*.invoice_id': ['required', 'integer', 'distinct'],
    'allocations.*.amount': ['required', 'numeric', 'min:0.001'],
  },
  messages: {
    ar: { 'request_key.required': 'حدّث الصفحة ثم أعد تسجيل السداد.' },
    en: { 'request_key.required': 'Refresh the page, then record the payment again.' },
  },
})

/** Admin\Purchasing\SupplierSettlementController@reverse#1 — app/Http/Controllers/Admin/Purchasing/SupplierSettlementController.php:130 */
export const reverse = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
  attributes: {
    ar: { reason: 'سبب العكس' },
    en: { reason: 'Reason for reversal' },
  },
})
