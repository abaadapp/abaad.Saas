/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Payroll\EndOfServiceController@settle#1 — app/Http/Controllers/Admin/Payroll/EndOfServiceController.php:67 */
export const settle = (): RuleSet => ({
  rules: {
    user_id: ['required', 'integer'],
    amount: ['required', 'numeric', 'gt:0'],
    paid_on: ['required', 'date'],
    method: ['required', 'in:"نقدي","بنكي"'],
    note: ['nullable', 'string', 'max:255'],
  },
})
