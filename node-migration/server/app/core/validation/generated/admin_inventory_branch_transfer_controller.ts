/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Inventory\BranchTransferController@store#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:157 */
export const store = (): RuleSet => ({
  rules: {
    'from_branch_id': ['required', 'integer'],
    'to_branch_id': ['required', 'integer', 'different:from_branch_id'],
    'items': ['required', 'array', 'min:1', 'max:200'],
    'items.*.product_id': ['required', 'integer'],
    'items.*.quantity': ['required', 'integer', 'min:1', 'max:1000000'],
    'notes': ['nullable', 'string', 'max:1000'],
    'responsible_user_id': ['nullable', 'integer'],
    'client_key': ['nullable', 'string', 'max:64'],
    'execute': ['nullable', 'boolean'],
    'self_approve': ['nullable', 'boolean'],
  },
})

/** Admin\Inventory\BranchTransferController@approve#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:250 */
export const approve = (): RuleSet => ({
  rules: {
    'quantities': ['nullable', 'array'],
    'quantities.*': ['integer', 'min:0'],
    'self_approve': ['nullable', 'boolean'],
  },
})

/** Admin\Inventory\BranchTransferController@reject#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:261 */
export const reject = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:500'],
  },
})

/** Admin\Inventory\BranchTransferController@send#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:273 */
export const send = (): RuleSet => ({
  rules: {
    'quantities': ['nullable', 'array'],
    'quantities.*': ['integer', 'min:0'],
  },
})

/** Admin\Inventory\BranchTransferController@receive#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:283 */
export const receive = (): RuleSet => ({
  rules: {
    'quantities': ['required', 'array', 'min:1'],
    'quantities.*': ['required', 'integer', 'min:0'],
    'note': ['nullable', 'string', 'max:1000'],
  },
})

/** Admin\Inventory\BranchTransferController@resolve#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:294 */
export const resolve = (): RuleSet => ({
  rules: {
    line_id: ['required', 'integer'],
    kind: ['required', 'string', 'in:"lost","returned","late"'],
    quantity: ['required', 'integer', 'min:1'],
    reason: ['required', 'string', 'min:3', 'max:500'],
  },
})

/** Admin\Inventory\BranchTransferController@cancel#1 — app/Http/Controllers/Admin/Inventory/BranchTransferController.php:306 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:3', 'max:500'],
  },
})
