/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\SupplierController@store#1 — app/Http/Controllers/Admin/SupplierController.php:16 */
export const store = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    name_en: ['nullable', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50'],
    email: ['nullable', 'email', 'max:255'],
    contact_person: ['nullable', 'string', 'max:255'],
    notes: ['nullable', 'string', 'max:1000'],
  },
})

/** Admin\SupplierController@update#1 — app/Http/Controllers/Admin/SupplierController.php:46 */
export const update = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    name_en: ['nullable', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50'],
    email: ['nullable', 'email', 'max:255'],
    contact_person: ['nullable', 'string', 'max:255'],
    notes: ['nullable', 'string', 'max:1000'],
  },
})
