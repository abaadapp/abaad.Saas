/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\WhatsAppOnboardingController@callback#1 — app/Http/Controllers/Admin/WhatsAppOnboardingController.php:117 */
export const callback = (): RuleSet => ({
  rules: {
    code: ['required', 'string', 'min:10', 'max:2000'],
    waba_id: ['nullable', 'string', 'max:100'],
    phone_number_id: ['nullable', 'string', 'max:100'],
    type: ['nullable', 'string', 'in:cloud_api,coexistence'],
  },
})

/** Admin\WhatsAppOnboardingController@register#1 — app/Http/Controllers/Admin/WhatsAppOnboardingController.php:175 */
export const register = (): RuleSet => ({
  rules: {
    pin: ['required', 'digits:6'],
  },
})

/** Admin\WhatsAppOnboardingController@autoReply#1 — app/Http/Controllers/Admin/WhatsAppOnboardingController.php:316 */
export const autoReply = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
    ar: ['nullable', 'string', 'max:900'],
    en: ['nullable', 'string', 'max:900'],
    branch_id: ['nullable', 'integer'],
    cooldown_hours: ['required', 'integer', 'min:1', 'max:168'],
  },
})

/** Admin\WhatsAppOnboardingController@guidedOrders#1 — app/Http/Controllers/Admin/WhatsAppOnboardingController.php:353 */
export const guidedOrders = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
  },
})
