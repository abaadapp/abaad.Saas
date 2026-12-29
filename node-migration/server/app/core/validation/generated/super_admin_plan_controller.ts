/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\PlanController@store#1 — app/Http/Controllers/SuperAdmin/PlanController.php:21
 * في المصدر: PlanFeatures::keys */
export const store = (): RuleSet => ({
  rules: {
    'name': ['required', 'string', 'max:100'],
    'name_en': ['nullable', 'string', 'max:100'],
    'monthly_price': ['required', 'numeric', 'min:0'],
    'semiannual_price': ['nullable', 'numeric', 'min:0', 'decimal:0,3'],
    'yearly_price': ['required', 'numeric', 'min:0'],
    'for_new_subscriptions': ['sometimes', 'boolean'],
    'for_combined': ['sometimes', 'boolean'],
    'color': ['nullable', 'string', 'max:30'],
    'features': ['nullable', 'string'],
    'is_popular': ['nullable', 'boolean'],
    'capabilities': ['sometimes', 'array'],
    'capabilities.*': [
      'string',
      'in:"reports_advanced","custom_permissions","loyalty","whatsapp","website","marketing_tools","integrations","enterprise_transfers","enterprise_replenishment","enterprise_branch_analytics","enterprise_weekly_report","enterprise_alerts"',
    ],
    'max_branches': ['nullable', 'integer', 'min:1'],
    'max_employees': ['nullable', 'integer', 'min:1'],
    'max_products': ['nullable', 'integer', 'min:1'],
    'sector_id': ['nullable', 'integer', 'exists:sectors,id'],
  },
  attributes: {
    ar: { sector_id: 'القطاع' },
    en: { sector_id: 'Sector' },
  },
})

/** SuperAdmin\PlanController@update#1 — app/Http/Controllers/SuperAdmin/PlanController.php:102
 * في المصدر: PlanFeatures::keys */
export const update = (): RuleSet => ({
  rules: {
    'name': ['required', 'string', 'max:100'],
    'name_en': ['nullable', 'string', 'max:100'],
    'monthly_price': ['required', 'numeric', 'min:0'],
    'semiannual_price': ['nullable', 'numeric', 'min:0', 'decimal:0,3'],
    'yearly_price': ['required', 'numeric', 'min:0'],
    'for_new_subscriptions': ['sometimes', 'boolean'],
    'for_combined': ['sometimes', 'boolean'],
    'color': ['nullable', 'string', 'max:30'],
    'features': ['nullable', 'string'],
    'is_popular': ['nullable', 'boolean'],
    'capabilities': ['sometimes', 'array'],
    'capabilities.*': [
      'string',
      'in:"reports_advanced","custom_permissions","loyalty","whatsapp","website","marketing_tools","integrations","enterprise_transfers","enterprise_replenishment","enterprise_branch_analytics","enterprise_weekly_report","enterprise_alerts"',
    ],
    'apply_price_to_existing': ['sometimes', 'boolean'],
    'confirm_existing': ['sometimes', 'boolean'],
    'max_branches': ['nullable', 'integer', 'min:1'],
    'max_employees': ['nullable', 'integer', 'min:1'],
    'max_products': ['nullable', 'integer', 'min:1'],
  },
})

/** SuperAdmin\PlanController@update#2 — app/Http/Controllers/SuperAdmin/PlanController.php:157 */
export const update2 = (): RuleSet => ({
  rules: {
    'new_price': ['sometimes', 'nullable', 'array'],
    'new_price.monthly': ['required_with:new_price', 'numeric', 'min:0.001', 'decimal:0,3'],
    'new_price.semiannual': ['nullable', 'numeric', 'min:0.001', 'decimal:0,3'],
    'new_price.yearly': ['required_with:new_price', 'numeric', 'min:0.001', 'decimal:0,3'],
  },
})
