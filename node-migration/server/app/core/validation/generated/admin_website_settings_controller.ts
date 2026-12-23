/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\SettingsController@saveStore#1 — app/Http/Controllers/Admin/Website/SettingsController.php:463 */
export const saveStore = (): RuleSet => ({
  rules: {
    show_prices: ['required', 'boolean'],
    allow_orders: ['required', 'boolean'],
  },
})

/** Admin\Website\SettingsController@saveSeo#1 — app/Http/Controllers/Admin/Website/SettingsController.php:585 */
export const saveSeo = (): RuleSet => ({
  rules: {
    title: ['nullable', 'string', 'max:70'],
    description: ['nullable', 'string', 'max:170'],
    image: ['nullable', 'string', 'max:500'],
    index: ['required', 'boolean'],
  },
})

/** Admin\Website\SettingsController@themedSaveSeo#1 — app/Http/Controllers/Admin/Website/SettingsController.php:624
 * في المصدر: $english */
export const themedSaveSeo = (p: { context: 'english' | 'arabic-only' }): RuleSet => {
  switch (p.context) {
    case 'english':
      return {
        rules: {
          store_seo_title: ['nullable', 'string', 'max:70'],
          store_seo_desc: ['nullable', 'string', 'max:170'],
          store_seo_index: ['required', 'boolean'],
          store_seo_title_en: ['nullable', 'string', 'max:70'],
          store_seo_desc_en: ['nullable', 'string', 'max:170'],
        },
      }
    case 'arabic-only':
      return {
        rules: {
          store_seo_title: ['nullable', 'string', 'max:70'],
          store_seo_desc: ['nullable', 'string', 'max:170'],
          store_seo_index: ['required', 'boolean'],
        },
      }
  }
}

/** Admin\Website\SettingsController@saveSite#1 — app/Http/Controllers/Admin/Website/SettingsController.php:645 */
export const saveSite = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:120'],
    goal: ['required', 'in:"store","catalog","profile"'],
  },
})
