/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\BillingController@renew#1 — app/Http/Controllers/SuperAdmin/BillingController.php:21 */
export const renew = (): RuleSet => ({
  rules: {
    cycle: ['required', 'in:"monthly","semiannual","yearly"'],
  },
})

/** SuperAdmin\BillingController@upgrade#1 — app/Http/Controllers/SuperAdmin/BillingController.php:57 */
export const upgrade = (): RuleSet => ({
  rules: {
    plan_id: ['required', 'integer', 'exists:plans,id'],
    cycle: ['required', 'in:"monthly","semiannual","yearly"'],
  },
})
