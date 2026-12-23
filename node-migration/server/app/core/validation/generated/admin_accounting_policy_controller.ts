/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\AccountingPolicyController@update#1 — app/Http/Controllers/Admin/AccountingPolicyController.php:23 */
export const update = (): RuleSet => ({
  rules: {
    key: ['required', 'string', 'max:64'],
    enabled: ['required', 'boolean'],
    confirm: ['accepted'],
  },
  messages: {
    ar: { 'confirm.accepted': 'اقرأ التحذير وأكّده قبل أن تغيّر سياسةً محاسبية.' },
    en: {
      'confirm.accepted': 'Read and confirm the warning before changing an accounting policy.',
    },
  },
})
