/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\TemplateController@update#1 — app/Http/Controllers/Admin/TemplateController.php:53
 * في المصدر: DocumentTemplates::rules، $type */
export const update = (): RuleSet => ({
  rules: {
    header: ['sometimes', 'nullable', 'string', 'max:120'],
    footer: ['sometimes', 'nullable', 'string', 'max:500'],
    font: ['sometimes', 'in:صغير,عادي,كبير'],
  },
})

/** Admin\TemplateController@brand#1 — app/Http/Controllers/Admin/TemplateController.php:82 */
export const brand = (): RuleSet => ({
  rules: {
    primary: ['sometimes', 'nullable', 'string', 'max:9'],
    accent: ['sometimes', 'nullable', 'string', 'max:9'],
  },
})

/** Admin\TemplateController@cover#1 — app/Http/Controllers/Admin/TemplateController.php:106 */
export const cover = (): RuleSet => ({
  rules: {
    cover: ['nullable', 'image', 'max:4096'],
  },
  messages: {
    ar: {
      'cover.image': 'الغلاف صورة — PNG أو JPG أو WEBP',
      'cover.max': 'أقصى حجمٍ للغلاف ٤ ميغابايت',
    },
    en: {
      'cover.image': 'The cover must be an image — PNG, JPG or WEBP',
      'cover.max': 'Maximum cover size is 4 MB',
    },
  },
})

/** Admin\TemplateController@preview#1 — app/Http/Controllers/Admin/TemplateController.php:137
 * في المصدر: DocumentTemplates::rules، $type */
export const preview = (): RuleSet => ({
  rules: {
    header: ['sometimes', 'nullable', 'string', 'max:120'],
    footer: ['sometimes', 'nullable', 'string', 'max:500'],
    font: ['sometimes', 'in:صغير,عادي,كبير'],
  },
})
