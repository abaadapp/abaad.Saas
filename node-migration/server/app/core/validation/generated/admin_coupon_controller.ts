/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\CouponController@store#1 — app/Http/Controllers/Admin/CouponController.php:33
 * في المصدر: $bid، $request->input */
export const store = (p: { context: 'amount' | 'percent'; bid: Id }): RuleSet => {
  switch (p.context) {
    case 'amount':
      return {
        rules: {
          code: [
            'required',
            'string',
            'max:40',
            `unique:coupons,code,NULL,id,business_id,"${p.bid}"`,
          ],
          type: ['required', 'in:نسبة,مبلغ'],
          value: ['required', 'numeric', 'min:0', 'max:1000000'],
          min_order: ['nullable', 'numeric', 'min:0'],
          max_uses: ['nullable', 'integer', 'min:1'],
          per_customer_limit: ['nullable', 'integer', 'min:1', 'max:1000'],
          expires_at: ['nullable', 'date', 'after_or_equal:today'],
        },
        messages: {
          ar: { 'expires_at.after_or_equal': 'تاريخ الانتهاء مضى — الكوبون لن يعمل ولا مرّة.' },
          en: {
            'expires_at.after_or_equal':
              'That expiry date has passed — the coupon would never work once.',
          },
        },
      }
    case 'percent':
      return {
        rules: {
          code: [
            'required',
            'string',
            'max:40',
            `unique:coupons,code,NULL,id,business_id,"${p.bid}"`,
          ],
          type: ['required', 'in:نسبة,مبلغ'],
          value: ['required', 'numeric', 'min:0', 'max:100'],
          min_order: ['nullable', 'numeric', 'min:0'],
          max_uses: ['nullable', 'integer', 'min:1'],
          per_customer_limit: ['nullable', 'integer', 'min:1', 'max:1000'],
          expires_at: ['nullable', 'date', 'after_or_equal:today'],
        },
        messages: {
          ar: { 'expires_at.after_or_equal': 'تاريخ الانتهاء مضى — الكوبون لن يعمل ولا مرّة.' },
          en: {
            'expires_at.after_or_equal':
              'That expiry date has passed — the coupon would never work once.',
          },
        },
      }
  }
}

/** Admin\CouponController@limits#1 — app/Http/Controllers/Admin/CouponController.php:102 */
export const limits = (): RuleSet => ({
  rules: {
    max_uses: ['nullable', 'integer', 'min:1'],
    per_customer_limit: ['nullable', 'integer', 'min:1', 'max:1000'],
  },
})
