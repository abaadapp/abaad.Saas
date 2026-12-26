/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\ProductImportExportController@upload#1 — app/Http/Controllers/Admin/ProductImportExportController.php:182 */
export const upload = (): RuleSet => ({
  rules: {
    file: ['required', 'file', 'max:5120'],
    branch_id: ['nullable', 'integer'],
    prices_include_tax: ['nullable', 'boolean'],
    branch_mode: ['nullable', 'in:single,columns'],
  },
  attributes: {
    ar: { file: 'الملف' },
    en: { file: 'File' },
  },
})

/** Admin\ProductImportExportController@remap#1 — app/Http/Controllers/Admin/ProductImportExportController.php:257 */
export const remap = (): RuleSet => ({
  rules: {
    mapping: ['required', 'array'],
    prices_include_tax: ['nullable', 'boolean'],
    branch_mode: ['nullable', 'in:single,columns'],
    has_header: ['nullable', 'boolean'],
  },
})
