/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\LegalPagesController@saveFacts#1 — app/Http/Controllers/Admin/Website/LegalPagesController.php:65 */
export const saveFacts = (): RuleSet => ({
  rules: {
    store_legal_name: ['nullable', 'string', 'max:160'],
    store_legal_email: ['nullable', 'email', 'max:160'],
  },
})

/** Admin\Website\LegalPagesController@body#1 — app/Http/Controllers/Admin/Website/LegalPagesController.php:138 */
export const body = (): RuleSet => ({
  rules: {
    body_ar: ['nullable', 'string', 'max:30000'],
    body_en: ['nullable', 'string', 'max:30000'],
  },
})
