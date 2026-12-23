/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\TrashController@restoreExpense#1 — app/Http/Controllers/Admin/TrashController.php:644 */
export const restoreExpense = (): RuleSet => ({
  rules: {
    correction: ['nullable', 'string', 'in:"current","original"'],
    correction_reason: ['nullable', 'string', 'max:120'],
  },
})
