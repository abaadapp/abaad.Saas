/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\BranchController@store#1 — app/Http/Controllers/Admin/BranchController.php:50
 * في المصدر: $this->nameRule */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:255',
      `unique:branches,name,NULL,id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    phone: ['nullable', 'string', 'max:50'],
    address: ['nullable', 'string', 'max:255'],
  },
  messages: {
    ar: { 'name.unique': 'لديك فرعٌ بهذا الاسم — الفرع يُعرَف باسمه في كل شاشة.' },
    en: {
      'name.unique':
        'You already have a branch with this name — a branch is identified by its name on every screen.',
    },
  },
})

/** Admin\BranchController@update#1 — app/Http/Controllers/Admin/BranchController.php:130
 * في المصدر: $this->nameRule، $branch->id */
export const update = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:255',
      `unique:branches,name,"${p.id}",id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    phone: ['nullable', 'string', 'max:50'],
    address: ['nullable', 'string', 'max:255'],
  },
  messages: {
    ar: { 'name.unique': 'لديك فرعٌ بهذا الاسم — الفرع يُعرَف باسمه في كل شاشة.' },
    en: {
      'name.unique':
        'You already have a branch with this name — a branch is identified by its name on every screen.',
    },
  },
})
