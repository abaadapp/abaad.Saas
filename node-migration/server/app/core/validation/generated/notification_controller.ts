/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** NotificationController@dismiss#1 — app/Http/Controllers/NotificationController.php:90 */
export const dismiss = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:191'],
  },
})

/** NotificationController@open#1 — app/Http/Controllers/NotificationController.php:158 */
export const open = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:191'],
  },
})

/** NotificationController@done#1 — app/Http/Controllers/NotificationController.php:200 */
export const done = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:191'],
  },
})

/** NotificationController@snooze#1 — app/Http/Controllers/NotificationController.php:243 */
export const snooze = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:191'],
    minutes: ['required', 'integer', 'in:60,240,1440,4320,10080'],
  },
})

/** NotificationController@reopen#1 — app/Http/Controllers/NotificationController.php:274 */
export const reopen = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:191'],
  },
})
