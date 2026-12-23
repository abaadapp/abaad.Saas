/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** BackupController@frequency#1 — app/Http/Controllers/BackupController.php:93 */
export const frequency = (): RuleSet => ({
  rules: {
    frequency: ['required', 'string', 'in:"daily","weekly","monthly","manual"'],
  },
})

/** BackupController@restoreLatest#1 — app/Http/Controllers/BackupController.php:167 */
export const restoreLatest = (): RuleSet => ({
  rules: {
    confirm: ['accepted'],
  },
  messages: {
    ar: { 'confirm.accepted': 'الاستعادة تمحو بيانات متجرك كلَّها ولا رجعة بعدها — أكِّدها لتمضي.' },
    en: {
      'confirm.accepted':
        "Restoring wipes all your shop's data and cannot be undone — confirm it to proceed.",
    },
  },
})

/** BackupController@restore#1 — app/Http/Controllers/BackupController.php:202 */
export const restore = (): RuleSet => ({
  rules: {
    backup: ['required', 'file', 'max:51200'],
    confirm: ['accepted'],
  },
  messages: {
    ar: { 'confirm.accepted': 'الاستعادة تمحو بيانات متجرك كلَّها ولا رجعة بعدها — أكِّدها لتمضي.' },
    en: {
      'confirm.accepted':
        "Restoring wipes all your shop's data and cannot be undone — confirm it to proceed.",
    },
  },
})
