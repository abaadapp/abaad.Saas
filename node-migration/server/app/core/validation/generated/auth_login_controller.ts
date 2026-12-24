/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Auth\LoginController@attempt#1 — app/Http/Controllers/Auth/LoginController.php:31 */
export const attempt = (): RuleSet => ({
  rules: {
    email: ['required', 'email'],
    password: ['required'],
  },
})
