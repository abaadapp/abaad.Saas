/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\FinanceController@store#1 — app/Http/Controllers/Admin/FinanceController.php:131
 * في المصدر: Books::manualKinds */
export const store = (): RuleSet => ({
  rules: {
    kind: [
      'required',
      'in:"expense","other_income","owner_deposit","owner_withdrawal","cash_to_bank","bank_to_cash"',
    ],
    amount: ['required', 'numeric', 'min:0.001'],
    side: ['nullable', 'in:"cash","bank"'],
    description: ['nullable', 'string', 'max:255'],
    expense_type: ['nullable', 'string', 'max:255'],
    occurred_at: ['nullable', 'date'],
    client_uuid: ['nullable', 'string', 'max:64'],
  },
  messages: {
    ar: {
      'kind.in': 'اختر نوع الحركة — ومبيعات نقطة البيع تُسجَّل من نقطة البيع لا من هنا.',
      'amount.min': 'المبلغ يجب أن يكون أكبر من صفر',
    },
    en: {
      'kind.in':
        'Choose a movement type — point-of-sale sales are recorded at the register, not here.',
      'amount.min': 'The amount must be greater than zero',
    },
  },
})
