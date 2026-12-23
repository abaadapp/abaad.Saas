/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Payroll\PayrollPaymentController@pay#1 — app/Http/Controllers/Admin/Payroll/PayrollPaymentController.php:95 */
export const pay = (): RuleSet => ({
  rules: {
    'lines': ['required', 'array', 'min:1'],
    'lines.*': ['integer'],
    'paid_at': ['required', 'date'],
    'from': ['required', 'in:"cash","bank"'],
    'bank_account_id': ['nullable', 'integer'],
    'amounts': ['nullable', 'array'],
    'amounts.*': ['nullable', 'numeric', 'gt:0'],
  },
})
