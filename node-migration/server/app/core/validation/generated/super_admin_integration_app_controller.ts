/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\IntegrationAppController@links#1 — app/Http/Controllers/SuperAdmin/IntegrationAppController.php:80 */
export const links = (): RuleSet => ({
  rules: {
    'plans': ['present', 'array'],
    'plans.*': ['nullable', 'in:"eligible","included"'],
    'sectors': ['present', 'array'],
    'sectors.*': ['integer', 'distinct', 'exists:sectors,id'],
  },
})

/** SuperAdmin\IntegrationAppController@validated#1 — app/Http/Controllers/SuperAdmin/IntegrationAppController.php:103 */
export const validated = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:100'],
    name_en: ['nullable', 'string', 'max:100'],
    description: ['nullable', 'string', 'max:500'],
    description_en: ['nullable', 'string', 'max:500'],
    pricing: ['required', 'in:"paid","free","quote"'],
    monthly_price: [
      'nullable',
      'required_if:pricing,paid',
      'numeric',
      'min:0.001',
      'max:100000',
      'decimal:0,3',
    ],
    semiannual_price: ['nullable', 'numeric', 'min:0.001', 'max:1000000', 'decimal:0,3'],
    yearly_price: [
      'nullable',
      'required_if:pricing,paid',
      'numeric',
      'min:0.001',
      'max:1000000',
      'decimal:0,3',
    ],
    setup_fee: ['nullable', 'numeric', 'min:0', 'max:100000', 'decimal:0,3'],
    app_status: ['required', 'in:"available","paused","coming_soon"'],
    for_sale: ['required', 'boolean'],
    activation_terms: ['nullable', 'string', 'max:2000'],
    renewal_terms: ['nullable', 'string', 'max:2000'],
    sort: ['nullable', 'integer', 'min:0', 'max:10000'],
  },
  attributes: {
    ar: {
      name: 'الاسم',
      monthly_price: 'السعر الشهري',
      semiannual_price: 'السعر نصف السنوي',
      yearly_price: 'السعر السنوي',
      setup_fee: 'رسوم التأسيس',
      app_status: 'حالة التطبيق',
    },
    en: {
      name: 'Name',
      monthly_price: 'Monthly price',
      semiannual_price: 'Semiannual price',
      yearly_price: 'Yearly price',
      setup_fee: 'Setup fee',
      app_status: 'App status',
    },
  },
})
