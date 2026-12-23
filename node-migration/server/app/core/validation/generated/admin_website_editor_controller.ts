/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Website\EditorController@addSection#1 — app/Http/Controllers/Admin/Website/EditorController.php:416 */
export const addSection = (): RuleSet => ({
  rules: {
    type: [
      'required',
      'string',
      'in:"header","footer","hero","image_text","banner","gallery","video","faq","stats","benefits","testimonials","featured_products","latest_products","best_sellers","product_catalog","categories","promo","contact","map","social","whatsapp"',
    ],
  },
})

/** Admin\Website\EditorController@reorderSections#1 — app/Http/Controllers/Admin/Website/EditorController.php:540 */
export const reorderSections = (): RuleSet => ({
  rules: {
    'order': ['required', 'array'],
    'order.*': ['required', 'integer'],
  },
})
