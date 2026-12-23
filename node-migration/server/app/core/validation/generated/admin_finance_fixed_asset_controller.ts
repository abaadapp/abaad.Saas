/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Finance\FixedAssetController@hideCategory#1 — app/Http/Controllers/Admin/Finance/FixedAssetController.php:89 */
export const hideCategory = (): RuleSet => ({
  rules: {
    category: ['required', 'string', 'max:255'],
  },
})

/** Admin\Finance\FixedAssetController@store#1 — app/Http/Controllers/Admin/Finance/FixedAssetController.php:104 */
export const store = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    code: ['nullable', 'string', 'max:30'],
    category: ['nullable', 'string', 'max:255'],
    purchased_at: ['required', 'date'],
    cost: ['required', 'numeric', 'min:0.001'],
    salvage_value: ['nullable', 'numeric', 'min:0', 'lte:cost'],
    life_months: ['required', 'integer', 'min:1', 'max:1200'],
    notes: ['nullable', 'string', 'max:1000'],
    paid_from: ['nullable', 'in:"cash","bank","payable"'],
  },
})

/** Admin\Finance\FixedAssetController@dispose#1 — app/Http/Controllers/Admin/Finance/FixedAssetController.php:312 */
export const dispose = (): RuleSet => ({
  rules: {
    disposed_at: ['required', 'date'],
    amount: ['nullable', 'numeric', 'min:0'],
    received_in: ['nullable', 'in:"cash","bank"'],
  },
})
