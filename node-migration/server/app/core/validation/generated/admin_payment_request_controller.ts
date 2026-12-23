/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\PaymentRequestController@forInvoice#1 — app/Http/Controllers/Admin/PaymentRequestController.php:55 */
export const forInvoice = (): RuleSet => ({
  rules: {
    amount: ['nullable', 'numeric', 'gt:0', 'max:9999999'],
    description: ['nullable', 'string', 'max:250'],
    replace_uncertain: ['nullable', 'boolean'],
  },
  attributes: {
    ar: { amount: 'المبلغ', description: 'الوصف', replace_uncertain: 'طلب رابط جديد' },
    en: { amount: 'Amount', description: 'Description', replace_uncertain: 'Request a new link' },
  },
})

/** Admin\PaymentRequestController@forCustomer#1 — app/Http/Controllers/Admin/PaymentRequestController.php:94 */
export const forCustomer = (): RuleSet => ({
  rules: {
    amount: ['required', 'numeric', 'gt:0', 'max:9999999'],
    description: ['nullable', 'string', 'max:250'],
  },
  attributes: {
    ar: { amount: 'المبلغ', description: 'الوصف' },
    en: { amount: 'Amount', description: 'Description' },
  },
})
