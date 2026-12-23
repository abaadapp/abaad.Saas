/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\GoogleBusinessController@linkLocation#1 — app/Http/Controllers/Admin/GoogleBusinessController.php:289 */
export const linkLocation = (): RuleSet => ({
  rules: {
    location: ['required', 'string', 'max:255'],
    account: ['required', 'string', 'max:255'],
  },
})

/** Admin\GoogleBusinessController@reply#1 — app/Http/Controllers/Admin/GoogleBusinessController.php:365 */
export const reply = (): RuleSet => ({
  rules: {
    comment: ['required', 'string', 'max:4000'],
  },
})

/** Admin\GoogleBusinessController@alerts#1 — app/Http/Controllers/Admin/GoogleBusinessController.php:384 */
export const alerts = (): RuleSet => ({
  rules: {
    gbp_alerts_enabled: ['nullable', 'boolean'],
    gbp_low_rating: ['required', 'integer', 'min:1', 'max:3'],
  },
})
