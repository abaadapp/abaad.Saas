/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Payroll\EmployeeAdvanceController@store#1 — app/Http/Controllers/Admin/Payroll/EmployeeAdvanceController.php:81 */
export const store = (): RuleSet => ({
  rules: {
    user_id: ['required', 'integer'],
    amount: ['required', 'numeric', 'gt:0'],
    granted_on: ['required', 'date'],
    note: ['nullable', 'string', 'max:255'],
  },
})
