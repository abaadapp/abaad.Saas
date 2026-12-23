/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\DeliveryNoteController@store#1 — app/Http/Controllers/Admin/DeliveryNoteController.php:70 */
export const store = (): RuleSet => ({
  rules: {
    'quantities': ['required', 'array'],
    'quantities.*': ['nullable', 'numeric', 'min:0'],
    'delivered_at': ['nullable', 'date'],
    'recipient': ['nullable', 'string', 'max:255'],
    'driver': ['nullable', 'string', 'max:255'],
    'address': ['nullable', 'string', 'max:1000'],
    'notes': ['nullable', 'string', 'max:2000'],
  },
})
