/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\TrialController@extend#1 — app/Http/Controllers/SuperAdmin/TrialController.php:91 */
export const extend = (): RuleSet => ({
  rules: {
    days: ['required', 'integer', 'min:1', 'max:60'],
    reason: ['required', 'string', 'min:5', 'max:255'],
  },
  attributes: {
    ar: { days: 'عدد الأيام', reason: 'السبب' },
    en: { days: 'Number of days', reason: 'Reason' },
  },
})
