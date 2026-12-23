/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Pos\PrintJobController@ack#1 — app/Http/Controllers/Pos/PrintJobController.php:138 */
export const ack = (): RuleSet => ({
  rules: {
    ok: ['required', 'boolean'],
    via: ['nullable', 'string', 'max:20'],
    error: ['nullable', 'string', 'max:255'],
    may_have_printed: ['nullable', 'boolean'],
  },
})

/** Pos\PrintJobController@confirm#1 — app/Http/Controllers/Pos/PrintJobController.php:171 */
export const confirm = (): RuleSet => ({
  rules: {
    printed: ['required', 'boolean'],
  },
})
