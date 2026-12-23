/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\ConversationController@reply#1 — app/Http/Controllers/SuperAdmin/ConversationController.php:116
 * في المصدر: Support::fileRules */
export const reply = (): RuleSet => ({
  rules: {
    'body': ['required', 'string', 'max:5000'],
    'internal': ['boolean'],
    'files': ['nullable', 'array', 'max:3'],
    'files.*': ['file', 'max:10240', 'extensions:jpg,jpeg,png,webp,pdf'],
  },
})

/** SuperAdmin\ConversationController@assign#1 — app/Http/Controllers/SuperAdmin/ConversationController.php:203 */
export const assign = (): RuleSet => ({
  rules: {
    user_id: ['nullable', 'integer'],
  },
})

/** SuperAdmin\ConversationController@status#1 — app/Http/Controllers/SuperAdmin/ConversationController.php:249 */
export const status = (): RuleSet => ({
  rules: {
    status: ['required', 'string', 'in:new,open,waiting_customer,waiting_abaad,resolved,closed'],
  },
})

/** SuperAdmin\ConversationController@priority#1 — app/Http/Controllers/SuperAdmin/ConversationController.php:320 */
export const priority = (): RuleSet => ({
  rules: {
    priority: ['required', 'string', 'in:low,normal,high,urgent'],
  },
})
