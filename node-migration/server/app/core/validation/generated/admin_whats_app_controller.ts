/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\WhatsAppController@mode#1 — app/Http/Controllers/Admin/WhatsAppController.php:266 */
export const mode = (): RuleSet => ({
  rules: {
    mode: ['required', 'in:"abaad_shared","business_own"'],
  },
})

/** Admin\WhatsAppController@connect#1 — app/Http/Controllers/Admin/WhatsAppController.php:381 */
export const connect = (): RuleSet => ({
  rules: {
    app_id: ['required', 'string', 'regex:/^[0-9]{5,25}$/'],
    app_secret: ['nullable', 'string', 'min:16', 'max:200'],
    waba_id: ['required', 'string', 'regex:/^[0-9]{5,25}$/'],
    phone_number_id: ['required', 'string', 'regex:/^[0-9]{5,25}$/'],
    access_token: ['nullable', 'string', 'min:20', 'max:1000'],
    billing_ack: ['accepted'],
  },
})

/** Admin\WhatsAppController@connect#2 — app/Http/Controllers/Admin/WhatsAppController.php:400 */
export const connect_2 = (): RuleSet => ({
  rules: {
    phone_number_id: ['required', 'string', 'max:100'],
    waba_id: ['nullable', 'string', 'max:100'],
    display_phone_number: ['nullable', 'string', 'max:32'],
    access_token: ['required', 'string', 'min:20', 'max:1000'],
  },
})

/** Admin\WhatsAppController@numbers#1 — app/Http/Controllers/Admin/WhatsAppController.php:557 */
export const numbers = (): RuleSet => ({
  rules: {
    notifications: ['nullable', 'in:"api","business_app"'],
    campaigns: ['nullable', 'in:"api","business_app"'],
  },
})
