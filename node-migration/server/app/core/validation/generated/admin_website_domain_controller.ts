/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\DomainController@save#1 — app/Http/Controllers/Admin/Website/DomainController.php:87 */
export const save = (): RuleSet => ({
  rules: {
    hostname: ['nullable', 'string', 'max:255'],
  },
})
