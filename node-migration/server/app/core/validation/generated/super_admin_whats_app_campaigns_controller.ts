/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\WhatsAppCampaignsController@switch#1 — app/Http/Controllers/SuperAdmin/WhatsAppCampaignsController.php:18 */
export const switchRules = (): RuleSet => ({
  rules: {
    mode: ['required', 'string', 'in:"off","pilot","all"'],
    pilot: ['nullable', 'string', 'max:600'],
  },
  attributes: {
    ar: { mode: 'حال الحملات', pilot: 'متاجر التجربة' },
    en: { mode: 'Campaigns mode', pilot: 'Pilot shops' },
  },
})
