/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\HelpController@store#1 — app/Http/Controllers/Admin/HelpController.php:127
 * في المصدر: Support::fileRules */
export const store = (): RuleSet => ({
  rules: {
    'subject': ['required', 'string', 'max:160'],
    'category': [
      'required',
      'string',
      'in:الحساب والاشتراك,المبيعات والفواتير,المشتريات والموردون,المخزون,المالية,الموظفون والرواتب,الموقع الإلكتروني,مشكلة تقنية,أخرى',
    ],
    'body': ['required', 'string', 'max:5000'],
    'files': ['nullable', 'array', 'max:3'],
    'files.*': ['file', 'max:10240', 'extensions:jpg,jpeg,png,webp,pdf'],
  },
})

/** Admin\HelpController@reply#1 — app/Http/Controllers/Admin/HelpController.php:155
 * في المصدر: Support::fileRules */
export const reply = (): RuleSet => ({
  rules: {
    'body': ['required', 'string', 'max:5000'],
    'files': ['nullable', 'array', 'max:3'],
    'files.*': ['file', 'max:10240', 'extensions:jpg,jpeg,png,webp,pdf'],
  },
})
