/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\BusinessArchiveController@store#1 — app/Http/Controllers/Admin/BusinessArchiveController.php:157 */
export const store = (): RuleSet => ({
  rules: {
    type: ['required', 'string', 'in:"weekly","monthly"'],
    period: ['required', 'date_format:Y-m-d'],
  },
  attributes: {
    ar: { type: 'نوع الأرشيف', period: 'فترة الأرشيف' },
    en: { type: 'archive type', period: 'Archive Period' },
  },
})
