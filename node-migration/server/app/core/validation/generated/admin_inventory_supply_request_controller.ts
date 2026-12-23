/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Inventory\SupplyRequestController@store#1 — app/Http/Controllers/Admin/Inventory/SupplyRequestController.php:83 */
export const store = (): RuleSet => ({
  rules: {
    'branch_id': ['required', 'integer'],
    'items': ['required', 'array', 'min:1', 'max:200'],
    'items.*.product_id': ['required', 'integer'],
    'items.*.quantity': ['required', 'integer', 'min:1', 'max:1000000'],
    'notes': ['nullable', 'string', 'max:1000'],
    'client_key': ['nullable', 'string', 'max:64'],
  },
})

/** Admin\Inventory\SupplyRequestController@approve#1 — app/Http/Controllers/Admin/Inventory/SupplyRequestController.php:153 */
export const approve = (): RuleSet => ({
  rules: {
    'supply': ['required', 'array', 'min:1'],
    'supply.*.source_branch_id': ['nullable', 'integer'],
    'supply.*.quantity': ['required', 'integer', 'min:0'],
    'self_approve': ['nullable', 'boolean'],
  },
})

/** Admin\Inventory\SupplyRequestController@reject#1 — app/Http/Controllers/Admin/Inventory/SupplyRequestController.php:170 */
export const reject = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:500'],
  },
})

/** Admin\Inventory\SupplyRequestController@cancel#1 — app/Http/Controllers/Admin/Inventory/SupplyRequestController.php:177 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:500'],
  },
})
