/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\MediaController@upload#1 — app/Http/Controllers/Admin/Website/MediaController.php:27 */
export const upload = (): RuleSet => ({
  rules: {
    image: ['required', 'image', 'max:4096'],
  },
  messages: {
    ar: {
      'image.image': 'الملفّ صورة — PNG أو JPG أو WEBP',
      'image.max': 'أقصى حجمٍ للصورة ٤ ميغابايت',
    },
    en: {
      'image.image': 'The file must be an image — PNG, JPG or WEBP',
      'image.max': 'An image may be at most 4 MB',
    },
  },
})
