/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\SignupRequestController@payment#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:130 */
export const payment = (): RuleSet => ({
  rules: {
    amount: ['required', 'numeric', 'min:0', 'max:1000000'],
    method: ['required', 'string', 'max:40'],
    reference: ['nullable', 'string', 'max:80'],
    accept_overpayment: ['nullable', 'boolean'],
  },
})

/** SuperAdmin\SignupRequestController@cancel#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:145 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:255'],
  },
})

/** SuperAdmin\SignupRequestController@settle#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:153 */
export const settle = (): RuleSet => ({
  rules: {
    method: ['required', 'string', 'max:40'],
    reference: ['nullable', 'string', 'max:80'],
    note: ['nullable', 'string', 'max:255'],
  },
})

/** SuperAdmin\SignupRequestController@createAccount#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:214 */
export const createAccount = (): RuleSet => ({
  rules: {
    login_username: ['required', 'string', 'max:60'],
    login_password: ['required', 'string', 'min:8', 'max:200'],
  },
})
