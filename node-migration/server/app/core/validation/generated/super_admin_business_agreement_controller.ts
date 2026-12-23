/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\BusinessAgreementController@input#1 — app/Http/Controllers/SuperAdmin/BusinessAgreementController.php:20 */
export const input = (): RuleSet => ({
  rules: {
    'features': ['nullable', 'array'],
    'features.*': ['in:on,off,plan'],
    'limits': ['nullable', 'array'],
    'limits.*.mode': ['required', 'in:plan,custom,unlimited'],
    'limits.*.value': ['nullable', 'integer', 'min:0', 'max:1000000'],
    'renewal_price': ['nullable', 'numeric', 'min:0', 'max:1000000'],
  },
})

/** SuperAdmin\BusinessAgreementController@update#1 — app/Http/Controllers/SuperAdmin/BusinessAgreementController.php:59 */
export const update = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:5', 'max:255'],
    version: ['required', 'integer', 'min:0'],
  },
})
