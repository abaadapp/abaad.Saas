/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { DbRule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\ExpenseTypeController@store#1 — app/Http/Controllers/Admin/ExpenseTypeController.php:45
 * في المصدر: $this->rules، $bid */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:255',
      DbRule.raw('unique:expense_types,name,NULL,id', [
        [{ t: 'basic', c: 'business_id', o: '=', v: p.bid, b: 'and' }],
      ]),
    ],
    description: ['nullable', 'string', 'max:255'],
    account_key: [
      'nullable',
      'in:"rent","utilities","marketing","maintenance","transport","direct_purchases","other_expenses"',
    ],
  },
  messages: {
    ar: { 'name.unique': 'هذا النوع موجود مسبقًا.' },
    en: { 'name.unique': 'This type already exists.' },
  },
  attributes: {
    ar: { name: 'اسم النوع', account_key: 'الحساب' },
    en: { name: 'Type name', account_key: 'Account' },
  },
})

/** Admin\ExpenseTypeController@update#1 — app/Http/Controllers/Admin/ExpenseTypeController.php:74
 * في المصدر: $this->rules، $bid، $type->id */
export const update = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:255',
      DbRule.raw(`unique:expense_types,name,"${p.id}",id`, [
        [{ t: 'basic', c: 'business_id', o: '=', v: p.bid, b: 'and' }],
      ]),
    ],
    description: ['nullable', 'string', 'max:255'],
    account_key: [
      'nullable',
      'in:"rent","utilities","marketing","maintenance","transport","direct_purchases","other_expenses"',
    ],
  },
  messages: {
    ar: { 'name.unique': 'هذا النوع موجود مسبقًا.' },
    en: { 'name.unique': 'This type already exists.' },
  },
  attributes: {
    ar: { name: 'اسم النوع', account_key: 'الحساب' },
    en: { name: 'Type name', account_key: 'Account' },
  },
})
