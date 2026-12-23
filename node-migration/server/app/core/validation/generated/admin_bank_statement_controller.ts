/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\BankStatementController@import#1 — app/Http/Controllers/Admin/BankStatementController.php:72 */
export const importRules = (): RuleSet => ({
  rules: {
    statement: ['required', 'file', 'max:10240', 'extensions:xlsx,xls,xlsm,csv'],
  },
  messages: {
    ar: { 'statement.extensions': 'الصيغ المدعومة: XLSX، XLS، XLSM، CSV.' },
    en: { 'statement.extensions': 'Supported formats: XLSX, XLS, XLSM, CSV.' },
  },
  attributes: {
    ar: { statement: 'ملف الكشف' },
    en: { statement: 'Statement file' },
  },
})
