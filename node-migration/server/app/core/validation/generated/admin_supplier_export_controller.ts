/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\SupplierExportController@upload#1 — app/Http/Controllers/Admin/SupplierExportController.php:130 */
export const upload = (): RuleSet => ({
  rules: {
    file: ['required', 'file', 'max:5120'],
  },
  attributes: {
    ar: { file: 'الملف' },
    en: { file: 'File' },
  },
})
