/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\PageController@store#1 — app/Http/Controllers/Admin/Website/PageController.php:74 */
export const store = (): RuleSet => ({
  rules: {
    title: ['required', 'string', 'max:120'],
    slug: ['nullable', 'string', 'max:120'],
    template: ['required', 'in:"blank","about","contact","faq","privacy","terms","landing"'],
  },
})

/** Admin\Website\PageController@update#1 — app/Http/Controllers/Admin/Website/PageController.php:131 */
export const update = (): RuleSet => ({
  rules: {
    'title': ['required', 'string', 'max:120'],
    'slug': ['nullable', 'string', 'max:120'],
    'status': ['required', 'in:"published","draft","hidden"'],
    'seo': ['nullable', 'array'],
    'seo.title': ['nullable', 'string', 'max:70'],
    'seo.description': ['nullable', 'string', 'max:170'],
    'seo.image': ['nullable', 'string', 'max:500'],
  },
})

/** Admin\Website\PageController@reorder#1 — app/Http/Controllers/Admin/Website/PageController.php:193 */
export const reorder = (): RuleSet => ({
  rules: {
    'order': ['required', 'array'],
    'order.*': ['required', 'integer'],
  },
})
