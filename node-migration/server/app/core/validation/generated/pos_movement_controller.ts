/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Rule } from '../rule.js'
import { type RuleSet } from '../rule_set.js'

/** Pos\MovementController@store#1 — app/Http/Controllers/Pos/MovementController.php:49
 * في المصدر: Books::manualKinds، self::expenseTypes، $bid */
export const store = (p: { expenseTypes: string[] }): RuleSet => ({
  rules: {
    kind: [
      'required',
      'in:"expense","other_income","owner_deposit","owner_withdrawal","cash_to_bank","bank_to_cash"',
    ],
    amount: ['required', 'numeric', 'min:0.001', 'max:99999999'],
    description: ['nullable', 'string', 'max:255'],
    expense_type: ['nullable', 'string', Rule.in(p.expenseTypes)],
    client_uuid: ['nullable', 'string', 'max:64'],
  },
  messages: {
    ar: { 'kind.in': 'اختر ما حدث.', 'amount.min': 'المبلغ يجب أن يكون أكبر من صفر' },
    en: {
      'kind.in': 'Choose what happened.',
      'amount.min': 'The amount must be greater than zero',
    },
  },
})
