/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\ProjectController@validated#1 — app/Http/Controllers/Admin/ProjectController.php:83
 * في المصدر: $bid */
export const validated = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    customer_id: ['nullable', 'integer', `exists:customers,id,business_id,"${p.bid}"`],
    kind: ['nullable', 'string', 'max:60'],
    status: ['nullable', 'in:"قيد التنفيذ","معلّق","مكتمل","ملغى"'],
    location: ['nullable', 'string', 'max:255'],
    starts_at: ['nullable', 'date'],
    ends_at: ['nullable', 'date', 'after_or_equal:starts_at'],
    budget: ['nullable', 'numeric', 'min:0', 'max:999999999'],
    notes: ['nullable', 'string', 'max:5000'],
  },
  attributes: {
    ar: { name: 'اسم المشروع', ends_at: 'تاريخ الانتهاء' },
    en: { name: 'Project name', ends_at: 'End date' },
  },
})

/** Admin\ProjectController@attachInvoice#1 — app/Http/Controllers/Admin/ProjectController.php:179 */
export const attachInvoice = (): RuleSet => ({
  rules: {
    invoice_id: ['required', 'integer'],
    detach: ['nullable', 'boolean'],
  },
})
