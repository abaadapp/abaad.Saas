/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Payroll\SocialProtectionRateController@store#1 — app/Http/Controllers/Admin/Payroll/SocialProtectionRateController.php:75
 * في المصدر: $this->rules، $request */
export const store = (p: { context: 'open' | 'from' }): RuleSet => {
  switch (p.context) {
    case 'open':
      return {
        rules: {
          branch_code: ['required', 'string', 'max:64'],
          party: ['required', 'in:"employer","employee"'],
          rate_percent: ['required', 'numeric', 'min:0', 'max:100'],
          ceiling: ['nullable', 'numeric', 'gt:0', 'max:999999999'],
          wage_basis: ['required', 'in:"gross","basic"'],
          effective_from: ['required', 'date'],
          effective_to: ['nullable', 'date'],
          notes: ['nullable', 'string', 'max:255'],
        },
      }
    case 'from':
      return {
        rules: {
          branch_code: ['required', 'string', 'max:64'],
          party: ['required', 'in:"employer","employee"'],
          rate_percent: ['required', 'numeric', 'min:0', 'max:100'],
          ceiling: ['nullable', 'numeric', 'gt:0', 'max:999999999'],
          wage_basis: ['required', 'in:"gross","basic"'],
          effective_from: ['required', 'date'],
          effective_to: ['nullable', 'date', 'after_or_equal:effective_from'],
          notes: ['nullable', 'string', 'max:255'],
        },
      }
  }
}

/** Admin\Payroll\SocialProtectionRateController@update#1 — app/Http/Controllers/Admin/Payroll/SocialProtectionRateController.php:89
 * في المصدر: $this->rules، $request */
export const update = (p: { context: 'open' | 'from' }): RuleSet => {
  switch (p.context) {
    case 'open':
      return {
        rules: {
          branch_code: ['required', 'string', 'max:64'],
          party: ['required', 'in:"employer","employee"'],
          rate_percent: ['required', 'numeric', 'min:0', 'max:100'],
          ceiling: ['nullable', 'numeric', 'gt:0', 'max:999999999'],
          wage_basis: ['required', 'in:"gross","basic"'],
          effective_from: ['required', 'date'],
          effective_to: ['nullable', 'date'],
          notes: ['nullable', 'string', 'max:255'],
        },
      }
    case 'from':
      return {
        rules: {
          branch_code: ['required', 'string', 'max:64'],
          party: ['required', 'in:"employer","employee"'],
          rate_percent: ['required', 'numeric', 'min:0', 'max:100'],
          ceiling: ['nullable', 'numeric', 'gt:0', 'max:999999999'],
          wage_basis: ['required', 'in:"gross","basic"'],
          effective_from: ['required', 'date'],
          effective_to: ['nullable', 'date', 'after_or_equal:effective_from'],
          notes: ['nullable', 'string', 'max:255'],
        },
      }
  }
}
