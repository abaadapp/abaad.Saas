/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\FinancialCorrectionController@approve#1 — app/Http/Controllers/Admin/FinancialCorrectionController.php:62 */
export const approve = (): RuleSet => ({
  rules: {
    note: ['nullable', 'string', 'max:255'],
  },
  attributes: {
    ar: { note: 'ملاحظة الاعتماد' },
    en: { note: 'Approval note' },
  },
})

/** Admin\FinancialCorrectionController@reject#1 — app/Http/Controllers/Admin/FinancialCorrectionController.php:72 */
export const reject = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:255'],
  },
  messages: {
    ar: { 'reason.required': 'اكتب سبب رفض التصحيح — يراه مقدّم الطلب.' },
    en: { 'reason.required': 'Write why the correction is rejected — the requester sees it.' },
  },
  attributes: {
    ar: { reason: 'سبب الرفض' },
    en: { reason: 'Rejection reason' },
  },
})
