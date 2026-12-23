/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\InstagramPlatformController@credentials#1 — app/Http/Controllers/SuperAdmin/InstagramPlatformController.php:18 */
export const credentials = (): RuleSet => ({
  rules: {
    config_id: ['nullable', 'string', 'max:25'],
  },
  attributes: {
    ar: { config_id: 'رقم إعداد الربط' },
    en: { config_id: 'Configuration ID' },
  },
})

/** SuperAdmin\InstagramPlatformController@mode#1 — app/Http/Controllers/SuperAdmin/InstagramPlatformController.php:34 */
export const mode = (): RuleSet => ({
  rules: {
    mode: ['required', 'string', 'in:"off","pilot","all"'],
    pilot: ['nullable', 'string', 'max:600'],
  },
  attributes: {
    ar: { mode: 'حال ربط إنستقرام', pilot: 'متاجر التجربة' },
    en: { mode: 'Instagram linking state', pilot: 'Pilot shops' },
  },
})
