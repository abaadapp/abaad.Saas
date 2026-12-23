/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\ProductImageController@store#1 — app/Http/Controllers/Admin/ProductImageController.php:64
 * في المصدر: $limits */
export const store = (p: { maxKb: number | string; maxMb: number | string }): RuleSet => ({
  rules: {
    'images': ['required', 'array', 'min:1'],
    'images.*': ['image', `max:${p.maxKb}`],
  },
  messages: {
    ar: {
      'images.required': 'اختر صورةً واحدة على الأقل.',
      'images.*.image': 'الملفّ ليس صورة.',
      'images.*.max': `حجم الصورة يتجاوز ${p.maxMb} ميغابايت.`,
    },
    en: {
      'images.required': 'Choose at least one image.',
      'images.*.image': 'The file is not an image.',
      'images.*.max': `The image is larger than ${p.maxMb} MB.`,
    },
  },
  attributes: {
    ar: { images: 'الصور' },
    en: { images: 'images' },
  },
})

/** Admin\ProductImageController@order#1 — app/Http/Controllers/Admin/ProductImageController.php:146 */
export const order = (): RuleSet => ({
  rules: {
    'ids': ['present', 'array', 'max:10'],
    'ids.*': ['integer', 'distinct'],
  },
  attributes: {
    ar: { ids: 'الصور' },
    en: { ids: 'images' },
  },
})
