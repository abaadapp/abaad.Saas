/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** WhatsApp\ClientLinkController@connect#1 — app/Http/Controllers/WhatsApp/ClientLinkController.php:80 */
export const connect = (): RuleSet => ({
  rules: {
    code: ['required', 'string', 'min:10', 'max:2000'],
    waba_id: ['nullable', 'string', 'max:100'],
    phone_number_id: ['nullable', 'string', 'max:100'],
    type: ['nullable', 'string', 'in:cloud_api,coexistence'],
    shop_confirmed: ['accepted'],
  },
  messages: {
    ar: { 'shop_confirmed.accepted': 'أكّد أنّ المتجر متجرك قبل الربط.' },
    en: { 'shop_confirmed.accepted': 'Confirm that the shop is yours before linking.' },
  },
})

/** WhatsApp\ClientLinkController@register#1 — app/Http/Controllers/WhatsApp/ClientLinkController.php:118 */
export const register = (): RuleSet => ({
  rules: {
    pin: ['required', 'digits:6'],
  },
})
