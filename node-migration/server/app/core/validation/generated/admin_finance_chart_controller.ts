/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Finance\ChartController@store#1 — app/Http/Controllers/Admin/Finance/ChartController.php:82
 * في المصدر: $bid */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    parent_id: ['nullable', `exists:accounts,id,business_id,"${p.bid}"`],
    code: ['required', 'string', 'max:20', `unique:accounts,code,NULL,id,business_id,"${p.bid}"`],
    name: ['required', 'string', 'max:255'],
    type: ['required', 'in:"أصل","خصم","حقوق ملكية","إيراد","مصروف"'],
    normal_side: ['nullable', 'in:"debit","credit"'],
    notes: ['nullable', 'string', 'max:1000'],
  },
})

/** Admin\Finance\ChartController@update#1 — app/Http/Controllers/Admin/Finance/ChartController.php:116
 * في المصدر: $bid، $account->id */
export const update = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    code: [
      'required',
      'string',
      'max:20',
      `unique:accounts,code,"${p.id}",id,business_id,"${p.bid}"`,
    ],
    name: ['required', 'string', 'max:255'],
    parent_id: ['nullable', `exists:accounts,id,business_id,"${p.bid}"`],
    notes: ['nullable', 'string', 'max:1000'],
  },
})

/** Admin\Finance\ChartController@update#2 — app/Http/Controllers/Admin/Finance/ChartController.php:148 */
export const update2 = (): RuleSet => ({
  rules: {
    type: ['required', 'in:"أصل","خصم","حقوق ملكية","إيراد","مصروف"'],
    normal_side: ['required', 'in:"debit","credit"'],
  },
})
