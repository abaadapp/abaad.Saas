/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\SubscriptionController@update#1 — app/Http/Controllers/SuperAdmin/SubscriptionController.php:33 */
export const update = (): RuleSet => ({
  rules: {
    plan_id: ['nullable', 'integer', 'exists:plans,id'],
    starts_at: ['required', 'date'],
    ends_at: ['required', 'date', 'after_or_equal:starts_at'],
    amount: ['required', 'numeric', 'min:0'],
    payment_status: ['required', 'in:مدفوع,غير مدفوع'],
    status: ['required', 'in:نشط,منتهي,معطل'],
    grant_reason: ['nullable', 'string', 'min:5', 'max:500'],
  },
  attributes: {
    ar: { starts_at: 'تاريخ البداية', ends_at: 'تاريخ الانتهاء', amount: 'المبلغ' },
    en: { starts_at: 'Start date', ends_at: 'End date', amount: 'Amount' },
  },
})
