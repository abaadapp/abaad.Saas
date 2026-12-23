/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\WhatsAppInboxController@reply#1 — app/Http/Controllers/Admin/WhatsAppInboxController.php:146
 * في المصدر: WhatsAppMedia::rules */
export const reply = (): RuleSet => ({
  rules: {
    'body': ['nullable', 'string', 'max:4000'],
    'client_key': ['nullable', 'string', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
    'files': ['nullable', 'array', 'max:3'],
    'files.*': ['file', 'max:10240', 'extensions:jpg,jpeg,png,webp,pdf'],
  },
})

/** Admin\WhatsAppInboxController@followUp#1 — app/Http/Controllers/Admin/WhatsAppInboxController.php:209 */
export const followUp = (): RuleSet => ({
  rules: {
    cost_acknowledged: ['accepted'],
  },
})

/** Admin\WhatsAppInboxController@resendOrderLink#1 — app/Http/Controllers/Admin/WhatsAppInboxController.php:262 */
export const resendOrderLink = (): RuleSet => ({
  rules: {
    replace_uncertain: ['nullable', 'boolean'],
  },
  attributes: {
    ar: { replace_uncertain: 'طلب رابط جديد' },
    en: { replace_uncertain: 'Request a new link' },
  },
})
