/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\PlanController@store#1 — app/Http/Controllers/SuperAdmin/PlanController.php:17
 * في المصدر: PlanFeatures::keys */
export const store = (): RuleSet => ({
  rules: {
    'name': ['required', 'string', 'max:100'],
    'name_en': ['nullable', 'string', 'max:100'],
    'monthly_price': ['required', 'numeric', 'min:0'],
    'yearly_price': ['required', 'numeric', 'min:0'],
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

/** SuperAdmin\PlanController@update#1 — app/Http/Controllers/SuperAdmin/PlanController.php:91
 * في المصدر: PlanFeatures::keys */
export const update = (): RuleSet => ({
  rules: {
    'name': ['required', 'string', 'max:100'],
    'name_en': ['nullable', 'string', 'max:100'],
    'monthly_price': ['required', 'numeric', 'min:0'],
    'yearly_price': ['required', 'numeric', 'min:0'],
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
  },
})
