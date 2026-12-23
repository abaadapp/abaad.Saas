/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Pos\TillCustomerController@sync#1 — app/Http/Controllers/Pos/TillCustomerController.php:24 */
export const sync = (): RuleSet => ({
  rules: {
    'have': ['present', 'array', 'max:256'],
    'have.*': ['string', 'max:32'],
  },
})
