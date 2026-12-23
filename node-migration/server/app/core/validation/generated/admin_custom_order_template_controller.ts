/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\CustomOrderTemplateController@reorder#1 — app/Http/Controllers/Admin/CustomOrderTemplateController.php:101 */
export const reorder = (): RuleSet => ({
  rules: {
    'ids': ['required', 'array', 'max:100'],
    'ids.*': ['integer'],
  },
})

/** Admin\CustomOrderTemplateController@validated#1 — app/Http/Controllers/Admin/CustomOrderTemplateController.php:237 */
export const validated = (): RuleSet => ({
  rules: {
    'name': ['required', 'string', 'max:120'],
    'name_en': ['nullable', 'string', 'max:120'],
    'modes': ['required', 'array', 'min:1'],
    'modes.*': ['string', 'in:value,budget'],
    'default_mode': ['nullable', 'string', 'in:value,budget'],
    'base_label': ['nullable', 'string', 'max:120'],
    'base_label_en': ['nullable', 'string', 'max:120'],
    'allow_components': ['sometimes', 'boolean'],
    'allow_addons': ['sometimes', 'boolean'],
    'components_restockable_default': ['sometimes', 'boolean'],
    'active': ['sometimes', 'boolean'],
    'fields': ['nullable', 'array', 'max:30'],
    'fields.*.id': ['nullable', 'integer'],
    'fields.*.label': ['required', 'string', 'max:120'],
    'fields.*.label_en': ['nullable', 'string', 'max:120'],
    'fields.*.type': [
      'required',
      'string',
      'in:short_text,long_text,number,select,multi_select,checkbox',
    ],
    'fields.*.required': ['sometimes', 'boolean'],
    'fields.*.internal': ['sometimes', 'boolean'],
    'fields.*.active': ['sometimes', 'boolean'],
    'fields.*.options': ['nullable', 'array', 'max:100'],
    'fields.*.options.*.id': ['nullable', 'integer'],
    'fields.*.options.*.label': ['required', 'string', 'max:120'],
    'fields.*.options.*.label_en': ['nullable', 'string', 'max:120'],
    'fields.*.options.*.active': ['sometimes', 'boolean'],
  },
  attributes: {
    ar: { name: 'اسم القالب', modes: 'طرق التسعير' },
    en: { name: 'Template name', modes: 'Pricing modes' },
  },
})
