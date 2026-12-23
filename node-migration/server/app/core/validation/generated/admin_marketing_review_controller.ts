/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Marketing\ReviewController@store#1 — app/Http/Controllers/Admin/Marketing/ReviewController.php:216
 * في المصدر: $bid */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    customer_id: ['nullable', `exists:customers,id,business_id,"${p.bid}"`],
    product_id: ['nullable', `exists:products,id,business_id,"${p.bid}"`],
    author_name: ['nullable', 'string', 'max:255'],
    rating: ['required', 'integer', 'min:1', 'max:5'],
    comment: ['nullable', 'string', 'max:2000'],
  },
})

/** Admin\Marketing\ReviewController@status#1 — app/Http/Controllers/Admin/Marketing/ReviewController.php:235 */
export const status = (): RuleSet => ({
  rules: {
    status: ['required', 'in:"معلّق","منشور","مرفوض"'],
  },
})

/** Admin\Marketing\ReviewController@reply#1 — app/Http/Controllers/Admin/Marketing/ReviewController.php:292 */
export const reply = (): RuleSet => ({
  rules: {
    reply: ['nullable', 'string', 'max:2000'],
  },
})
