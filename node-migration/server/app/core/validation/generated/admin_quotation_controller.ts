/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\QuotationController@validated#1 — app/Http/Controllers/Admin/QuotationController.php:177
 * في المصدر: $bid */
export const validated = (p: { bid: Id }): RuleSet => ({
  rules: {
    'customer_id': ['required', 'integer', `exists:customers,id,business_id,"${p.bid}"`],
    'project_id': ['nullable', 'integer', `exists:projects,id,business_id,"${p.bid}"`],
    'issued_at': ['nullable', 'date'],
    'valid_until': ['nullable', 'date', 'after_or_equal:issued_at'],
    'attention_to': ['nullable', 'string', 'max:255'],
    'subject': ['nullable', 'string', 'max:255'],
    'notes': ['nullable', 'string', 'max:5000'],
    'terms': ['nullable', 'string', 'max:5000'],
    'items': ['required', 'array', 'min:1', 'max:200'],
    'items.*.product_id': ['nullable', 'integer'],
    'items.*.description': ['required', 'string', 'max:255'],
    'items.*.quantity': ['required', 'numeric', 'gt:0', 'max:9999999'],
    'items.*.unit': ['nullable', 'string', 'max:30'],
    'items.*.unit_price': ['required', 'numeric', 'min:0', 'max:99999999'],
    'items.*.discount': ['nullable', 'numeric', 'min:0'],
  },
  attributes: {
    ar: { customer_id: 'العميل', items: 'البنود', valid_until: 'صالح حتى' },
    en: { customer_id: 'Customer', items: 'Items', valid_until: 'Valid until' },
  },
})

/** Admin\QuotationController@status#1 — app/Http/Controllers/Admin/QuotationController.php:275 */
export const status = (): RuleSet => ({
  rules: {
    status: ['required', 'in:"مُرسل","مقبول","مرفوض","مسودة"'],
  },
})
