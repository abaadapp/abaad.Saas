/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** ReviewInviteController@store#1 — app/Http/Controllers/ReviewInviteController.php:71 */
export const store = (): RuleSet => ({
  rules: {
    rating: ['required', 'integer', 'min:1', 'max:5'],
    comment: ['nullable', 'string', 'max:2000'],
    order_item_id: ['nullable', 'integer'],
  },
})
