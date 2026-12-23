/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Purchasing\SupplierBillModeController@update#1 — app/Http/Controllers/Admin/Purchasing/SupplierBillModeController.php:22 */
export const update = (): RuleSet => ({
  rules: {
    mode: ['nullable', 'in:"monthly","direct"'],
    confirm: ['accepted'],
  },
  messages: {
    ar: { 'confirm.accepted': 'اقرأ التحذير وأكّده قبل أن تغيّر طريقة سندات الموردين.' },
    en: {
      'confirm.accepted':
        'Read the warning and confirm it before changing the supplier bills method.',
    },
  },
})
