/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { RealAttachment } from '../attachment.js'
import { type RuleSet } from '../rule_set.js'

/** Admin\ExpenseController@store#1 — app/Http/Controllers/Admin/ExpenseController.php:228 */
export const store = (): RuleSet => ({
  rules: {
    type: ['required', 'string', 'max:255'],
    description: ['nullable', 'string', 'max:255'],
    amount: ['required', 'numeric', 'min:0'],
    method: ['nullable', 'string', 'max:50'],
    spent_at: ['nullable', 'date'],
    due_date: ['nullable', 'date'],
    status: ['nullable', 'string', 'max:50'],
    prepaid_months: ['nullable', 'integer', 'min:2', 'max:60'],
    bank_account_id: ['nullable', 'integer'],
    attachment: [
      'nullable',
      'file',
      'max:10240',
      'extensions:jpg,jpeg,png,pdf,webp,heic',
      new RealAttachment(),
    ],
    acknowledge_overlap: ['nullable', 'boolean'],
    overlap_reason: ['nullable', 'string', 'max:255'],
    request_key: ['nullable', 'string', 'min:8', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
  },
  messages: {
    ar: {
      'attachment.extensions': 'الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.',
      'attachment.max': 'أقصى حجم للمرفق 10 ميجابايت.',
    },
    en: {
      'attachment.extensions': 'Supported formats: JPG, PNG, PDF, WEBP, HEIC.',
      'attachment.max': 'Max attachment size 10 MB.',
    },
  },
  attributes: {
    ar: { attachment: 'المرفق' },
    en: { attachment: 'Attachment' },
  },
})

/** Admin\ExpenseController@markPaid#1 — app/Http/Controllers/Admin/ExpenseController.php:716 */
export const markPaid = (): RuleSet => ({
  rules: {
    method: ['nullable', 'string', 'in:"نقدي","بطاقة","تحويل بنكي"'],
    bank_account_id: ['nullable', 'integer'],
  },
})

/** Admin\ExpenseController@correction#1 — app/Http/Controllers/Admin/ExpenseController.php:921 */
export const correction = (): RuleSet => ({
  rules: {
    correction: ['nullable', 'string', 'in:"current","original"'],
    correction_reason: ['nullable', 'string', 'max:120'],
  },
})
