/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\ReceivablesController@bill#1 — app/Http/Controllers/Admin/ReceivablesController.php:123 */
export const bill = (): RuleSet => ({
  rules: {
    'order_ids': ['required', 'array', 'min:1'],
    'order_ids.*': ['integer'],
    'due_at': ['nullable', 'date'],
    'po_number': ['nullable', 'string', 'max:60'],
    'notes': ['nullable', 'string', 'max:2000'],
  },
  attributes: {
    ar: { order_ids: 'الطلبات' },
    en: { order_ids: 'Orders' },
  },
})

/** Admin\ReceivablesController@credit#1 — app/Http/Controllers/Admin/ReceivablesController.php:171 */
export const credit = (): RuleSet => ({
  rules: {
    allow_credit_sales: ['required', 'boolean'],
    monthly_billing: ['sometimes', 'boolean'],
    credit_limit: ['nullable', 'numeric', 'min:0'],
    payment_terms_days: ['nullable', 'integer', 'min:0', 'max:365'],
  },
  attributes: {
    ar: { credit_limit: 'حد الائتمان', payment_terms_days: 'مدة السداد' },
    en: { credit_limit: 'Credit limit', payment_terms_days: 'Payment terms' },
  },
})
