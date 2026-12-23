/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\UnifiedAgreementController@issue#1 — app/Http/Controllers/SuperAdmin/UnifiedAgreementController.php:41 */
export const issue = (): RuleSet => ({
  rules: {
    name: ['nullable', 'string', 'max:190'],
    phone: ['nullable', 'string', 'max:40'],
    email: ['nullable', 'string', 'max:190'],
  },
})

/** SuperAdmin\UnifiedAgreementController@addendum#1 — app/Http/Controllers/SuperAdmin/UnifiedAgreementController.php:92 */
export const addendum = (): RuleSet => ({
  rules: {
    'order_ids': ['nullable', 'array', 'max:50'],
    'order_ids.*': ['integer'],
  },
})
