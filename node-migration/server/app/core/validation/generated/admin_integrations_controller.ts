/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\IntegrationsController@searchPlaces#1 — app/Http/Controllers/Admin/IntegrationsController.php:151 */
export const searchPlaces = (): RuleSet => ({
  rules: {
    q: ['required', 'string', 'max:120'],
  },
})

/** Admin\IntegrationsController@linkBranch#1 — app/Http/Controllers/Admin/IntegrationsController.php:176 */
export const linkBranch = (): RuleSet => ({
  rules: {
    place_id: ['required', 'string', 'max:255'],
  },
})

/** Admin\IntegrationsController@saveGoogleKey#1 — app/Http/Controllers/Admin/IntegrationsController.php:243 */
export const saveGoogleKey = (): RuleSet => ({
  rules: {
    google_api_key: ['nullable', 'string', 'max:255'],
  },
})

/** Admin\IntegrationsController@setGoogleEnabled#1 — app/Http/Controllers/Admin/IntegrationsController.php:268 */
export const setGoogleEnabled = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
  },
})

/** Admin\IntegrationsController@testGoogleKey#1 — app/Http/Controllers/Admin/IntegrationsController.php:288 */
export const testGoogleKey = (): RuleSet => ({
  rules: {
    google_api_key: ['nullable', 'string', 'max:255'],
  },
})

/** Admin\IntegrationsController@saveGoogle#1 — app/Http/Controllers/Admin/IntegrationsController.php:338 */
export const saveGoogle = (): RuleSet => ({
  rules: {
    google_review_on_receipt: ['nullable', 'boolean'],
    google_show_on_site: ['nullable', 'boolean'],
  },
})
