/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\LanguageController@guest#1 — app/Http/Controllers/Admin/LanguageController.php:23 */
export const guest = (): RuleSet => ({
  rules: {
    locale: ['required', 'in:"ar","en"'],
  },
})

/** Admin\LanguageController@update#1 — app/Http/Controllers/Admin/LanguageController.php:35 */
export const update = (): RuleSet => ({
  rules: {
    locale: ['required', 'in:"ar","en"'],
  },
})
