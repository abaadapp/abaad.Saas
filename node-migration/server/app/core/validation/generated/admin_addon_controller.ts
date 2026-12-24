/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\AddonController@active#1 — app/Http/Controllers/Admin/AddonController.php:109 */
export const active = (): RuleSet => ({
  rules: {
    active: ['required', 'boolean'],
  },
  attributes: {
    ar: { active: 'حالة الإضافة' },
    en: { active: 'Add-on status' },
  },
})
