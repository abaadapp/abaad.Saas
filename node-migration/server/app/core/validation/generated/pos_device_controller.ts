/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Pos\DeviceController@activate#1 — app/Http/Controllers/Pos/DeviceController.php:103 */
export const activate = (): RuleSet => ({
  rules: {
    branch_id: ['required', 'integer'],
    name: ['required', 'string', 'max:60'],
    mode: ['nullable', 'in:"new","replace"'],
    replaces: ['nullable', 'integer', 'required_if:mode,replace'],
    version: ['nullable', 'string', 'max:64', 'required_if:mode,replace'],
    confirm_active: ['boolean'],
  },
  attributes: {
    ar: {
      branch_id: 'الفرع',
      name: 'اسم الجهاز',
      mode: 'نوع التفعيل',
      replaces: 'الصندوق القديم',
      version: 'حال الصندوق',
      confirm_active: 'تأكيد الاستبدال',
    },
    en: {
      branch_id: 'Branch',
      name: 'Device name',
      mode: 'Activation type',
      replaces: 'Old register',
      version: 'Register state',
      confirm_active: 'Replacement confirmation',
    },
  },
})

/** Pos\DeviceController@update#1 — app/Http/Controllers/Pos/DeviceController.php:261 */
export const update = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:60'],
    branch_id: ['required', 'integer'],
    bank_account_id: ['nullable', 'integer'],
    confirm_move: ['boolean'],
  },
  attributes: {
    ar: { confirm_move: 'تأكيد النقل' },
    en: { confirm_move: 'Move confirmation' },
  },
})
