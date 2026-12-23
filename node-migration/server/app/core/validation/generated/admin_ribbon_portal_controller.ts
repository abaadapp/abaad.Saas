/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\RibbonPortalController@staff#1 — app/Http/Controllers/Admin/RibbonPortalController.php:125 */
export const staff = (): RuleSet => ({
  rules: {
    'share': ['present', 'array', 'max:500'],
    'share.*': ['integer'],
    'manage': ['present', 'array', 'max:500'],
    'manage.*': ['integer'],
  },
  attributes: {
    ar: {
      'share': 'من يعمل على البوابة',
      'share.*': 'الموظف',
      'manage': 'يدير البوابة',
      'manage.*': 'الموظف',
    },
    en: {
      'share': 'Who works on the portal',
      'share.*': 'Employee',
      'manage': 'Manages portal',
      'manage.*': 'Employee',
    },
  },
})
