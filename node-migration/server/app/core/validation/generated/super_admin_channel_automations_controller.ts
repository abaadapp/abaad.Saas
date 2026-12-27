/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\ChannelAutomationsController@switch#1 — app/Http/Controllers/SuperAdmin/ChannelAutomationsController.php:19 */
export const switchRules = (): RuleSet => ({
  rules: {
    mode: ['required', 'string', 'in:"off","pilot","all"'],
    pilot: ['nullable', 'string', 'max:600'],
  },
  attributes: {
    ar: { mode: 'حال الأتمتة', pilot: 'متاجر التجربة' },
    en: { mode: 'Automation state', pilot: 'Pilot shops' },
  },
})

/** SuperAdmin\ChannelAutomationsController@instagram#1 — app/Http/Controllers/SuperAdmin/ChannelAutomationsController.php:42 */
export const instagram = (): RuleSet => ({
  rules: {
    mode: ['required', 'string', 'in:"off","pilot","all"'],
    pilot: ['nullable', 'string', 'max:600'],
  },
  attributes: {
    ar: { mode: 'حال الأتمتة', pilot: 'متاجر التجربة' },
    en: { mode: 'Automation state', pilot: 'Pilot shops' },
  },
})
