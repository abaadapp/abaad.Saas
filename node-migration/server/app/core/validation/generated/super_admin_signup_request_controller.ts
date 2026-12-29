/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\SignupRequestController@payment#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:217 */
export const payment = (): RuleSet => ({
  rules: {
    amount: ['required', 'numeric', 'min:0', 'max:1000000'],
    method: ['required', 'string', 'max:40'],
    reference: ['nullable', 'string', 'max:80'],
    accept_overpayment: ['nullable', 'boolean'],
  },
})

/** SuperAdmin\SignupRequestController@cancel#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:232 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:255'],
  },
})

/** SuperAdmin\SignupRequestController@settle#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:240 */
export const settle = (): RuleSet => ({
  rules: {
    method: ['required', 'string', 'max:40'],
    reference: ['nullable', 'string', 'max:80'],
    note: ['nullable', 'string', 'max:255'],
  },
})

/** SuperAdmin\SignupRequestController@createAccount#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:301 */
export const createAccount = (): RuleSet => ({
  rules: {
    login_username: ['required', 'string', 'max:60'],
    login_password: ['required', 'string', 'min:8', 'max:200'],
  },
})

/** SuperAdmin\SignupRequestController@logo#1 — app/Http/Controllers/SuperAdmin/SignupRequestController.php:366 */
export const logo = (): RuleSet => ({
  rules: {
    file: ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
  },
  attributes: {
    ar: { file: 'الشعار' },
    en: { file: 'Logo' },
  },
})
