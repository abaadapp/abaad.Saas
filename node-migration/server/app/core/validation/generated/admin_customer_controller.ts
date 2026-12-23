/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { customerPhone } from '../app_rules.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\CustomerController@store#1 — app/Http/Controllers/Admin/CustomerController.php:85
 * في المصدر: Customers::phoneRule، Customers::languageRule */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50', customerPhone(p.bid, null)],
    email: ['nullable', 'email', 'max:255'],
    language: ['required', 'string', 'in:"ar","en"'],
    tax_number: ['nullable', 'string', 'max:50'],
    address: ['nullable', 'string', 'max:255'],
    branch_id: ['nullable', 'integer'],
  },
})

/** Admin\CustomerController@update#1 — app/Http/Controllers/Admin/CustomerController.php:123
 * في المصدر: Customers::phoneRule، $customer->id، Customers::languageRule */
export const update = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50', customerPhone(p.bid, p.id)],
    email: ['nullable', 'email', 'max:255'],
    language: ['required', 'string', 'in:"ar","en"'],
    tax_number: ['nullable', 'string', 'max:50'],
    address: ['nullable', 'string', 'max:255'],
    branch_id: ['nullable', 'integer'],
  },
})

/** Admin\CustomerController@language#1 — app/Http/Controllers/Admin/CustomerController.php:174
 * في المصدر: Customers::languageRule */
export const language = (): RuleSet => ({
  rules: {
    language: ['required', 'string', 'in:"ar","en"'],
  },
})

/** Admin\CustomerController@internal#1 — app/Http/Controllers/Admin/CustomerController.php:192 */
export const internal = (p: { today: string }): RuleSet => ({
  rules: {
    birth_day: ['nullable', 'integer', 'min:1', 'max:31', 'required_with:birth_month'],
    birth_month: ['nullable', 'integer', 'min:1', 'max:12', 'required_with:birth_day'],
    birth_year: ['nullable', 'integer', 'min:1900', `max:${p.today.slice(0, 4)}`],
    alert_enabled: ['nullable', 'boolean'],
    alert_type: ['nullable', 'in:"warning","block"', 'required_if:alert_enabled,1'],
    alert_reason: ['nullable', 'string', 'max:1000'],
  },
  messages: {
    ar: {
      'birth_day.required_with': 'اكتب اليوم مع الشهر.',
      'birth_month.required_with': 'اكتب الشهر مع اليوم.',
      'alert_type.required_if': 'اختر نوع التنبيه: تحذير أو حظر البيع.',
    },
    en: {
      'birth_day.required_with': 'Enter the day together with the month.',
      'birth_month.required_with': 'Enter the month together with the day.',
      'alert_type.required_if': 'Choose the alert type: warning or block sale.',
    },
  },
})

/** Admin\CustomerController@saveNote#1 — app/Http/Controllers/Admin/CustomerController.php:258 */
export const saveNote = (): RuleSet => ({
  rules: {
    notes: ['nullable', 'string', 'max:2000'],
  },
})

/** Admin\CustomerController@adjustPoints#1 — app/Http/Controllers/Admin/CustomerController.php:291 */
export const adjustPoints = (): RuleSet => ({
  rules: {
    direction: ['required', 'in:"add","deduct"'],
    points: ['required', 'integer', 'min:1', 'max:1000000'],
    reason: ['required', 'string', 'min:3', 'max:200'],
  },
})

/** Admin\CustomerController@saveAddress#1 — app/Http/Controllers/Admin/CustomerController.php:352 */
export const saveAddress = (): RuleSet => ({
  rules: {
    label: ['required', 'string', 'max:60'],
    city: ['required', 'string', 'max:80'],
    area: ['nullable', 'string', 'max:80'],
    street: ['nullable', 'string', 'max:160'],
  },
})
