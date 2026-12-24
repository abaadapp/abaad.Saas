/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\WhatsAppMerchantLinkController@mode#1 — app/Http/Controllers/SuperAdmin/WhatsAppMerchantLinkController.php:22 */
export const mode = (): RuleSet => ({
  rules: {
    mode: ['required', 'string', 'in:"own_app","abaad_app"'],
  },
  attributes: {
    ar: { mode: 'طريقة الربط' },
    en: { mode: 'linking route' },
  },
})

/** SuperAdmin\WhatsAppMerchantLinkController@coexistence#1 — app/Http/Controllers/SuperAdmin/WhatsAppMerchantLinkController.php:38 */
export const coexistence = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
  },
})

/** SuperAdmin\WhatsAppMerchantLinkController@autoSender#1 — app/Http/Controllers/SuperAdmin/WhatsAppMerchantLinkController.php:57 */
export const autoSender = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
  },
})

/** SuperAdmin\WhatsAppMerchantLinkController@pilot#1 — app/Http/Controllers/SuperAdmin/WhatsAppMerchantLinkController.php:72 */
export const pilot = (): RuleSet => ({
  rules: {
    pilot: ['nullable', 'string', 'max:300', 'regex:/^[0-9\\s,،]*$/u'],
  },
  attributes: {
    ar: { pilot: 'متاجر التجربة' },
    en: { pilot: 'Pilot shops' },
  },
})

/** SuperAdmin\WhatsAppMerchantLinkController@configId#1 — app/Http/Controllers/SuperAdmin/WhatsAppMerchantLinkController.php:87 */
export const configId = (): RuleSet => ({
  rules: {
    config_id: ['nullable', 'string', 'regex:/^[0-9]{5,25}$/'],
  },
})
