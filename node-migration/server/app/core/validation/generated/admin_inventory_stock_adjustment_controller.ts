/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Inventory\StockAdjustmentController@store#1 — app/Http/Controllers/Admin/Inventory/StockAdjustmentController.php:151
 * في المصدر: Demo::currentBranchId، $bid */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    branch_id: ['required', 'integer'],
    product_id: ['required', `exists:products,id,business_id,"${p.bid}"`],
    quantity_delta: ['required', 'integer', 'not_in:0'],
    reason: ['required', 'in:"تلف","فقد","جرد","إهداء","تصحيح"'],
    notes: ['nullable', 'string', 'max:500'],
    adjusted_at: ['required', 'date'],
    shop_bears_loss: ['sometimes', 'nullable', 'boolean'],
  },
  messages: {
    ar: {
      'quantity_delta.not_in': 'تعديلٌ بصفرٍ لا يُغيّر شيئًا',
      'quantity_delta.integer': 'الكمية أعدادٌ صحيحة — لا كسور',
      'branch_id.required': 'يجب تحديد الفرع قبل أي إضافة أو تعديل على المخزون.',
    },
    en: {
      'quantity_delta.not_in': 'An adjustment of zero changes nothing',
      'quantity_delta.integer': 'Quantities are whole numbers — no fractions.',
      'branch_id.required': 'You must select a branch before adding or editing inventory.',
    },
  },
})
