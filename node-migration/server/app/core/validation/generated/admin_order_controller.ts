/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\OrderController@destroy#1 — app/Http/Controllers/Admin/OrderController.php:213
 * في المصدر: OrderTransition::boutiqueAnswerRules */
export const destroy = (): RuleSet => ({
  rules: {
    'pieces': ['nullable', 'array'],
    'pieces.*.returned': ['nullable', 'integer', 'min:0', 'max:1000'],
    'pieces.*.lost': ['nullable', 'integer', 'min:0', 'max:1000'],
    'pieces.*.damaged': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines': ['nullable', 'array'],
    'lines.*.sellable': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines.*.damaged': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines.*.lost': ['nullable', 'integer', 'min:0', 'max:1000'],
  },
})
