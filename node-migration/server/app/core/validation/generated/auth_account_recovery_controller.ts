/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Password } from '../password.js'
import { type RuleSet } from '../rule_set.js'

/** Auth\AccountRecoveryController@start#1 — app/Http/Controllers/Auth/AccountRecoveryController.php:80 */
export const start = (): RuleSet => ({
  rules: {
    email: ['required', 'string', 'max:150'],
  },
})

/** Auth\AccountRecoveryController@check#1 — app/Http/Controllers/Auth/AccountRecoveryController.php:159 */
export const check = (): RuleSet => ({
  rules: {
    challenge: ['required', 'string'],
    code: ['required', 'string', 'max:12'],
  },
})

/** Auth\AccountRecoveryController@resend#1 — app/Http/Controllers/Auth/AccountRecoveryController.php:219 */
export const resend = (): RuleSet => ({
  rules: {
    challenge: ['required', 'string'],
  },
})

/** Auth\AccountRecoveryController@store#1 — app/Http/Controllers/Auth/AccountRecoveryController.php:289
 * في المصدر: PasswordRule::min */
export const store = (): RuleSet => ({
  rules: {
    challenge: ['required', 'string'],
    password: ['required', 'confirmed', Password.min(8)],
  },
  messages: {
    ar: {
      'password.confirmed': 'كلمتا المرور غير متطابقتين.',
      'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
    },
    en: {
      'password.confirmed': "The two passwords don't match.",
      'password.min': 'Password must be at least 8 characters.',
    },
  },
})
