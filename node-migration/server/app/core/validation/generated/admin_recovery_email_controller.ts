/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\RecoveryEmailController@start#1 — app/Http/Controllers/Admin/RecoveryEmailController.php:60
 * في المصدر: RecoveryEmail::rules، RecoveryEmail::messages */
export const start = (): RuleSet => ({
  rules: {
    recovery_email: ['required', 'string', 'email:rfc', 'max:150'],
    current_password: ['required', 'string'],
  },
  messages: {
    ar: {
      'recovery_email.email': 'اكتب بريدًا صالحًا.',
      'recovery_email.required': 'اكتب بريد الاستعادة.',
      'current_password.required': 'اكتب كلمة المرور الحالية.',
    },
    en: {
      'recovery_email.email': 'Enter a valid email address.',
      'recovery_email.required': 'Enter the recovery email.',
      'current_password.required': 'Enter your current password.',
    },
  },
})

/** Admin\RecoveryEmailController@confirm#1 — app/Http/Controllers/Admin/RecoveryEmailController.php:117 */
export const confirm = (): RuleSet => ({
  rules: {
    code: ['required', 'string', 'max:12'],
  },
})
