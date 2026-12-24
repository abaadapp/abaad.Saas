/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\BoutiquePartsController@store#1 — app/Http/Controllers/Admin/BoutiquePartsController.php:124 */
export const store = (): RuleSet => ({
  rules: {
    component_product_id: ['required', 'integer'],
    mode: ['required', 'in:included,optional'],
    quantity: ['required', 'integer', 'min:1', 'max:100'],
    addon_price: ['nullable', 'numeric', 'min:0', 'max:100000'],
    pos_enabled: ['nullable', 'boolean'],
    web_enabled: ['nullable', 'boolean'],
  },
})
