/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\CrmConversationController@reply#1 — app/Http/Controllers/SuperAdmin/CrmConversationController.php:164
 * في المصدر: WhatsAppMedia::rules */
export const reply = (): RuleSet => ({
  rules: {
    'body': ['required', 'string', 'max:4000'],
    'ai_model': ['nullable', 'string', 'max:60'],
    'ai_edited': ['nullable', 'boolean'],
    'files': ['nullable', 'array', 'max:3'],
    'files.*': ['file', 'max:10240', 'extensions:jpg,jpeg,png,webp,pdf'],
  },
})

/** SuperAdmin\CrmConversationController@start#1 — app/Http/Controllers/SuperAdmin/CrmConversationController.php:242 */
export const start = (): RuleSet => ({
  rules: {
    phone: ['required', 'string', 'max:40'],
    name: ['nullable', 'string', 'max:150'],
  },
  attributes: {
    ar: { phone: 'رقم الجوال' },
    en: { phone: 'Mobile number' },
  },
})

/** SuperAdmin\CrmConversationController@suggest#1 — app/Http/Controllers/SuperAdmin/CrmConversationController.php:275 */
export const suggest = (): RuleSet => ({
  rules: {
    steer: ['nullable', 'string', 'max:300'],
  },
})

/** SuperAdmin\CrmConversationController@feedback#1 — app/Http/Controllers/SuperAdmin/CrmConversationController.php:316 */
export const feedback = (): RuleSet => ({
  rules: {
    verdict: ['required', 'in:"up","down"'],
    reason: [
      'nullable',
      'in:"wrong_info","wrong_tone","too_long","too_formal","wrong_price","missed_intent","other"',
    ],
    suggestion: ['required', 'string', 'max:8000'],
    model: ['nullable', 'string', 'max:60'],
  },
})
