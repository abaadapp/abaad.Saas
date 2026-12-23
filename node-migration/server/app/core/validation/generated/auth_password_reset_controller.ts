/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Password } from '../password.js'
import { type RuleSet } from '../rule_set.js'

/** Auth\PasswordResetController@send#1 — app/Http/Controllers/Auth/PasswordResetController.php:67 */
export const send = (): RuleSet => ({
  rules: {
    email: ['required', 'email'],
  },
})

/** Auth\PasswordResetController@store#1 — app/Http/Controllers/Auth/PasswordResetController.php:132
 * في المصدر: PasswordRule::min */
export const store = (): RuleSet => ({
  rules: {
    token: ['required'],
    email: ['required', 'email'],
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
