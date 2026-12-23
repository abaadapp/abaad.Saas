/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\ChequeController@clear#1 — app/Http/Controllers/Admin/ChequeController.php:111 */
export const clear = (): RuleSet => ({
  rules: {
    cleared_on: ['nullable', 'date'],
    bank_account_id: ['nullable', 'integer'],
  },
})

/** Admin\ChequeController@bounce#1 — app/Http/Controllers/Admin/ChequeController.php:157 */
export const bounce = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
})
