/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\SubscriptionAddonController@request#1 — app/Http/Controllers/Admin/SubscriptionAddonController.php:79 */
export const request = (): RuleSet => ({
  rules: {
    code: ['required', 'string', 'max:40'],
    cycle: ['required', 'in:"monthly","semiannual","yearly"'],
    quantity: ['nullable', 'integer', 'min:1', 'max:50'],
  },
})

/** Admin\SubscriptionAddonController@renews#1 — app/Http/Controllers/Admin/SubscriptionAddonController.php:114 */
export const renews = (): RuleSet => ({
  rules: {
    renews: ['required', 'boolean'],
  },
})
