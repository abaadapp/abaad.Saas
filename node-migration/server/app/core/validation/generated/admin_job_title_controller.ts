/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { DbRule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\JobTitleController@store#1 — app/Http/Controllers/Admin/JobTitleController.php:63
 * في المصدر: $bid، JobTitle::roles */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:255',
      DbRule.raw('unique:job_titles,name,NULL,id', [
        [{ t: 'basic', c: 'business_id', o: '=', v: p.bid, b: 'and' }],
      ]),
    ],
    role: [
      'nullable',
      'string',
      'in:"manager","accountant","inventory","sales","delivery","cashier"',
    ],
    description: ['nullable', 'string', 'max:255'],
  },
  messages: {
    ar: { 'name.unique': 'هذه الوظيفة موجودة مسبقًا.' },
    en: { 'name.unique': 'This job title already exists.' },
  },
  attributes: {
    ar: { name: 'اسم الوظيفة' },
    en: { name: 'Job title' },
  },
})

/** Admin\JobTitleController@update#1 — app/Http/Controllers/Admin/JobTitleController.php:108
 * في المصدر: $bid، $title->id، JobTitle::roles */
export const update = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:255',
      DbRule.raw(`unique:job_titles,name,"${p.id}",id`, [
        [{ t: 'basic', c: 'business_id', o: '=', v: p.bid, b: 'and' }],
      ]),
    ],
    role: [
      'nullable',
      'string',
      'in:"manager","accountant","inventory","sales","delivery","cashier"',
    ],
    description: ['nullable', 'string', 'max:255'],
  },
  messages: {
    ar: { 'name.unique': 'هذه الوظيفة موجودة مسبقًا.' },
    en: { 'name.unique': 'This job title already exists.' },
  },
  attributes: {
    ar: { name: 'اسم الوظيفة' },
    en: { name: 'Job title' },
  },
})
