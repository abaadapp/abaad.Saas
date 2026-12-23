/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\DemoController@store#1 — app/Http/Controllers/SuperAdmin/DemoController.php:66 */
export const store = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:120'],
    size: ['required', 'string', 'in:صغير,متوسط,كبير'],
    profile: ['nullable', 'string', 'in:ورود,مواد كيميائية'],
  },
})

/** SuperAdmin\DemoController@reseed#1 — app/Http/Controllers/SuperAdmin/DemoController.php:83 */
export const reseed = (): RuleSet => ({
  rules: {
    size: ['required', 'string', 'in:صغير,متوسط,كبير'],
  },
})
