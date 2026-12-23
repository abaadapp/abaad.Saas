/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\SubscriptionFileController@send#1 — app/Http/Controllers/SuperAdmin/SubscriptionFileController.php:73 */
export const send = (): RuleSet => ({
  rules: {
    'kinds': ['required', 'array', 'min:1', 'max:3'],
    'kinds.*': ['string', 'in:"invoice","contract","file","link"'],
    'language': ['nullable', 'in:ar,en'],
    'invoice': ['nullable', 'integer'],
  },
})

/** SuperAdmin\SubscriptionFileController@reissueLink#1 — app/Http/Controllers/SuperAdmin/SubscriptionFileController.php:122 */
export const reissueLink = (): RuleSet => ({
  rules: {
    days: ['nullable', 'integer', 'min:1', 'max:365'],
  },
})
