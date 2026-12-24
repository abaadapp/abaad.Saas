/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** SuperAdmin\SectorController@store#1 — app/Http/Controllers/SuperAdmin/SectorController.php:92
 * في المصدر: self::rules، self::messages، self::attributes */
export const store = (): RuleSet => ({
  rules: {
    name_en: ['nullable', 'string', 'max:100'],
    icon: [
      'required',
      'in:"store","shopping-bag","shopping-cart","package","flower","gift","utensils","coffee","scissors","sparkles","stethoscope","briefcase","building","graduation-cap","car","wrench","truck","heart"',
    ],
    sort: ['nullable', 'integer', 'min:0', 'max:999'],
    active: ['nullable', 'boolean'],
    code: ['required', 'string', 'regex:/^[a-z][a-z0-9_]{1,31}$/', 'unique:sectors,code'],
    name: ['required', 'string', 'max:100', 'unique:sectors,name'],
  },
  messages: {
    ar: { 'code.regex': 'الرمز حروفٌ لاتينيّة صغيرة وأرقامٌ و_ — يبدأ بحرف (مثال: retail).' },
    en: {
      'code.regex':
        'The code uses lowercase Latin letters, digits and _ — starting with a letter (e.g. retail).',
    },
  },
  attributes: {
    ar: {
      code: 'رمز القطاع',
      name: 'اسم القطاع',
      name_en: 'الاسم بالإنجليزية',
      icon: 'الأيقونة',
      sort: 'ترتيب العرض',
      active: 'الحالة',
    },
    en: {
      code: 'Sector code',
      name: 'Sector name',
      name_en: 'Name in English',
      icon: 'Icon',
      sort: 'Display order',
      active: 'Status',
    },
  },
})

/** SuperAdmin\SectorController@update#1 — app/Http/Controllers/SuperAdmin/SectorController.php:121
 * في المصدر: self::rules، $sector->code، $sector->id، self::messages، self::attributes */
export const update = (p: { code: string; id: Id }): RuleSet => ({
  rules: {
    name_en: ['nullable', 'string', 'max:100'],
    icon: [
      'required',
      'in:"store","shopping-bag","shopping-cart","package","flower","gift","utensils","coffee","scissors","sparkles","stethoscope","briefcase","building","graduation-cap","car","wrench","truck","heart"',
    ],
    sort: ['nullable', 'integer', 'min:0', 'max:999'],
    active: ['nullable', 'boolean'],
    code: ['nullable', 'string', Rule.in([p.code])],
    name: ['required', 'string', 'max:100', `unique:sectors,name,"${p.id}",id`],
  },
  messages: {
    ar: {
      'code.regex': 'الرمز حروفٌ لاتينيّة صغيرة وأرقامٌ و_ — يبدأ بحرف (مثال: retail).',
      'code.in': 'رمز القطاع ثابتٌ لا يتغيّر.',
    },
    en: {
      'code.regex':
        'The code uses lowercase Latin letters, digits and _ — starting with a letter (e.g. retail).',
      'code.in': 'The sector code is fixed and cannot change.',
    },
  },
  attributes: {
    ar: {
      code: 'رمز القطاع',
      name: 'اسم القطاع',
      name_en: 'الاسم بالإنجليزية',
      icon: 'الأيقونة',
      sort: 'ترتيب العرض',
      active: 'الحالة',
    },
    en: {
      code: 'Sector code',
      name: 'Sector name',
      name_en: 'Name in English',
      icon: 'Icon',
      sort: 'Display order',
      active: 'Status',
    },
  },
})
