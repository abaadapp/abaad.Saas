/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Store\RibbonController@giftCard#1 — app/Http/Controllers/Store/RibbonController.php:406 */
export const giftCard = (): RuleSet => ({
  rules: {
    file: ['required', 'file', 'mimes:jpg,jpeg,png,webp,heic,pdf', 'max:5120'],
  },
  messages: {
    ar: {
      'file.mimes': 'نوع الملف غير مدعوم — صورة أو PDF.',
      'file.max': 'الملف أكبر من المسموح.',
    },
    en: {
      'file.mimes': 'Unsupported file type — image or PDF.',
      'file.max': 'The file is larger than allowed.',
    },
  },
})
