/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\IntegrationsController@searchPlaces#1 — app/Http/Controllers/Admin/IntegrationsController.php:154 */
export const searchPlaces = (): RuleSet => ({
  rules: {
    q: ['required', 'string', 'max:120'],
  },
})

/** Admin\IntegrationsController@linkBranch#1 — app/Http/Controllers/Admin/IntegrationsController.php:179 */
export const linkBranch = (): RuleSet => ({
  rules: {
    place_id: ['required', 'string', 'max:255'],
  },
})

/** Admin\IntegrationsController@saveGoogleKey#1 — app/Http/Controllers/Admin/IntegrationsController.php:246 */
export const saveGoogleKey = (): RuleSet => ({
  rules: {
    google_api_key: ['nullable', 'string', 'max:255'],
  },
})

/** Admin\IntegrationsController@setGoogleEnabled#1 — app/Http/Controllers/Admin/IntegrationsController.php:271 */
export const setGoogleEnabled = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
  },
})

/** Admin\IntegrationsController@testGoogleKey#1 — app/Http/Controllers/Admin/IntegrationsController.php:291 */
export const testGoogleKey = (): RuleSet => ({
  rules: {
    google_api_key: ['nullable', 'string', 'max:255'],
  },
})

/** Admin\IntegrationsController@saveGoogle#1 — app/Http/Controllers/Admin/IntegrationsController.php:341 */
export const saveGoogle = (): RuleSet => ({
  rules: {
    google_review_on_receipt: ['nullable', 'boolean'],
    google_show_on_site: ['nullable', 'boolean'],
  },
})
