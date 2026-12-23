/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\PlatformAttachmentController@store#1 — app/Http/Controllers/SuperAdmin/PlatformAttachmentController.php:30 */
export const store = (): RuleSet => ({
  rules: {
    file: ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx', 'max:10240'],
    note: ['nullable', 'string', 'max:255'],
  },
})
