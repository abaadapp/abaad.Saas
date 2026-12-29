/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Support\OverlapAck@from#1 — app/Support/OverlapAck.php:20 */
export const from = (): RuleSet => ({
  rules: {
    acknowledge_overlap: ['nullable', 'boolean'],
    overlap_reason: ['nullable', 'string', 'max:255'],
  },
})
