/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\RecoveryController@setEmail#1 — app/Http/Controllers/SuperAdmin/RecoveryController.php:54
 * في المصدر: RecoveryEmail::rules، RecoveryEmail::messages */
export const setEmail = (): RuleSet => ({
  rules: {
    recovery_email: ['required', 'string', 'email:rfc', 'max:150'],
  },
  messages: {
    ar: {
      'recovery_email.email': 'اكتب بريدًا صالحًا.',
      'recovery_email.required': 'اكتب بريد الاستعادة.',
    },
    en: {
      'recovery_email.email': 'Enter a valid email address.',
      'recovery_email.required': 'Enter the recovery email.',
    },
  },
})
