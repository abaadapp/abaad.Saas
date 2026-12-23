/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Payroll\PayrollRunController@store#1 — app/Http/Controllers/Admin/Payroll/PayrollRunController.php:122 */
export const store = (): RuleSet => ({
  rules: {
    period: ['required', 'string', 'regex:/^\\d{4}-\\d{2}$/'],
  },
})

/** Admin\Payroll\PayrollRunController@updateLine#1 — app/Http/Controllers/Admin/Payroll/PayrollRunController.php:169 */
export const updateLine = (): RuleSet => ({
  rules: {
    'basic': ['required', 'numeric', 'min:0'],
    'allowances': ['required', 'numeric', 'min:0'],
    'overtime': ['required', 'numeric', 'min:0'],
    'deductions': ['required_without:items', 'nullable', 'numeric', 'min:0'],
    'notes': ['nullable', 'string', 'max:255'],
    'items': ['nullable', 'array', 'max:20'],
    'items.*.type': ['required', 'in:"absence","lateness","advance_installment","penalty","other"'],
    'items.*.amount': ['required', 'numeric', 'gt:0'],
    'items.*.reason': ['nullable', 'string', 'max:255'],
    'items.*.employee_advance_id': ['nullable', 'integer'],
    'items.*.penalty_notice_on': ['nullable', 'date'],
    'items.*.penalty_hearing_on': ['nullable', 'date'],
    'items.*.penalty_days': ['nullable', 'numeric', 'gt:0', 'max:5'],
  },
})

/** Admin\Payroll\PayrollRunController@addLine#1 — app/Http/Controllers/Admin/Payroll/PayrollRunController.php:334 */
export const addLine = (): RuleSet => ({
  rules: {
    user_id: ['required', 'integer'],
    basic: ['required', 'numeric', 'min:0'],
    allowances: ['required', 'numeric', 'min:0'],
    overtime: ['required', 'numeric', 'min:0'],
    notes: ['nullable', 'string', 'max:255'],
  },
})
