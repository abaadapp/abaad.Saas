/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\DesignController@update#1 — app/Http/Controllers/Admin/Website/DesignController.php:67 */
export const update = (): RuleSet => ({
  rules: {
    'template': [
      'required',
      'in:"atelier","souq","bloom","mono","minimal","modern","bold","luxury","fashion","food"',
    ],
    'theme': ['nullable', 'array'],
    'theme.primary': ['nullable', 'string', 'max:20'],
    'theme.background': ['nullable', 'string', 'max:20'],
    'theme.text': ['nullable', 'string', 'max:20'],
    'theme.font': ['nullable', 'string', 'max:40'],
    'theme.radius': ['nullable', 'string', 'max:20'],
    'theme.button': ['nullable', 'string', 'max:20'],
    'adopt': ['nullable', 'boolean'],
  },
})
