/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\BuilderController@store#1 — app/Http/Controllers/Admin/Website/BuilderController.php:151 */
export const store = (): RuleSet => ({
  rules: {
    goal: ['nullable', 'in:"store","catalog","profile"'],
    template: [
      'required',
      'in:"atelier","souq","bloom","mono","minimal","modern","bold","luxury","fashion","food"',
    ],
    name: ['nullable', 'string', 'max:120'],
    tagline: ['nullable', 'string', 'max:255'],
  },
})

/** Admin\Website\BuilderController@maintenance#1 — app/Http/Controllers/Admin/Website/BuilderController.php:236 */
export const maintenance = (): RuleSet => ({
  rules: {
    maintenance: ['required', 'boolean'],
    maintenance_message: ['nullable', 'string', 'max:255'],
  },
})
