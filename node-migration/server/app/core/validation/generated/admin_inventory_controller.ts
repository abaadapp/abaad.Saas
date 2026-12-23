/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\InventoryController@applyStocktake#1 — app/Http/Controllers/Admin/InventoryController.php:48 */
export const applyStocktake = (): RuleSet => ({
  rules: {
    'branch_id': ['required', 'integer'],
    'mode': ['nullable', 'in:count,loss'],
    'counts': ['required', 'array'],
    'counts.*': ['nullable', 'integer', 'min:0'],
  },
  messages: {
    ar: { 'branch_id.required': 'يجب تحديد الفرع قبل تطبيق الجرد.' },
    en: { 'branch_id.required': 'You must select a branch before applying the count.' },
  },
})

/** Admin\InventoryController@store#1 — app/Http/Controllers/Admin/InventoryController.php:323 */
export const store = (): RuleSet => ({
  rules: {
    product_id: ['required', 'integer'],
    branch_id: ['required', 'integer'],
    type: ['required', 'string', 'max:50'],
    quantity: ['required', 'integer'],
    note: ['nullable', 'string', 'max:255'],
  },
  messages: {
    ar: { 'branch_id.required': 'يجب تحديد الفرع قبل أي إضافة أو تعديل على المخزون.' },
    en: { 'branch_id.required': 'You must select a branch before adding or editing inventory.' },
  },
})

/** Admin\InventoryController@startStockCount#1 — app/Http/Controllers/Admin/InventoryController.php:450 */
export const startStockCount = (): RuleSet => ({
  rules: {
    branch_id: ['nullable', 'integer'],
  },
})

/** Admin\InventoryController@saveStockCount#1 — app/Http/Controllers/Admin/InventoryController.php:459 */
export const saveStockCount = (): RuleSet => ({
  rules: {
    'rows': ['required', 'array'],
    'rows.*.counted': ['nullable', 'integer', 'min:0'],
    'rows.*.reason': ['nullable', 'string', 'max:24'],
    'rows.*.source_kind': ['nullable', 'string', 'max:24'],
    'rows.*.source_note': ['nullable', 'string', 'max:1000'],
    'rows.*.recounted': ['nullable', 'boolean'],
    'rows.*.approver_name': ['nullable', 'string', 'max:120'],
  },
  attributes: {
    ar: {
      'rows': 'الأسطر',
      'rows.*.counted': 'المعدود',
      'rows.*.reason': 'السبب',
      'rows.*.source_kind': 'مصدر الرصيد',
      'rows.*.source_note': 'التفاصيل',
      'rows.*.recounted': 'إعادة العدّ',
      'rows.*.approver_name': 'اسم المعتمِد',
    },
    en: {
      'rows': 'Lines',
      'rows.*.counted': 'Counted',
      'rows.*.reason': 'Reason',
      'rows.*.source_kind': 'Balance source',
      'rows.*.source_note': 'Details',
      'rows.*.recounted': 'Recount',
      'rows.*.approver_name': 'Approver name',
    },
  },
})

/** Admin\InventoryController@approveStockCount#1 — app/Http/Controllers/Admin/InventoryController.php:469 */
export const approveStockCount = (): RuleSet => ({
  rules: {
    note: ['required', 'string', 'max:500'],
  },
})

/** Admin\InventoryController@approveEmptyStockCount#1 — app/Http/Controllers/Admin/InventoryController.php:480 */
export const approveEmptyStockCount = (): RuleSet => ({
  rules: {
    branch_id: ['nullable', 'integer'],
    note: ['required', 'string', 'max:500'],
  },
})
