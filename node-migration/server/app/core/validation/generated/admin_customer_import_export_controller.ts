/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\CustomerImportExportController@upload#1 — app/Http/Controllers/Admin/CustomerImportExportController.php:149 */
export const upload = (): RuleSet => ({
  rules: {
    file: ['required', 'file', 'max:5120'],
    branch_id: ['nullable', 'integer'],
  },
  attributes: {
    ar: { file: 'الملف' },
    en: { file: 'File' },
  },
})
