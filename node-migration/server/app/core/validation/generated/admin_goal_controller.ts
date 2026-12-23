/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\GoalController@update#1 — app/Http/Controllers/Admin/GoalController.php:15 */
export const update = (): RuleSet => ({
  rules: {
    monthly_target: ['required', 'numeric', 'min:0'],
  },
})
