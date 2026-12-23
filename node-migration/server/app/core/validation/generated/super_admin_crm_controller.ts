/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\CrmController@store#1 — app/Http/Controllers/SuperAdmin/CrmController.php:343 */
export const store = (): RuleSet => ({
  rules: {
    phone: ['required', 'string', 'max:40'],
    name: ['nullable', 'string', 'max:150'],
    business_name: ['nullable', 'string', 'max:150'],
    wilayat: ['nullable', 'string', 'max:80'],
    branches_count: ['nullable', 'integer', 'min:0', 'max:10000'],
    current_system: ['nullable', 'string', 'max:120'],
    source: ['required', 'in:"whatsapp","phone","manual","website","referral","instagram"'],
  },
  attributes: {
    ar: { phone: 'رقم الجوال' },
    en: { phone: 'Mobile number' },
  },
})

/** SuperAdmin\CrmController@update#1 — app/Http/Controllers/SuperAdmin/CrmController.php:397 */
export const update = (): RuleSet => ({
  rules: {
    'name': ['nullable', 'string', 'max:150'],
    'business_name': ['nullable', 'string', 'max:150'],
    'wilayat': ['nullable', 'string', 'max:80'],
    'branches_count': ['nullable', 'integer', 'min:0', 'max:10000'],
    'current_system': ['nullable', 'string', 'max:120'],
    'source': ['required', 'in:"whatsapp","phone","manual","website","referral","instagram"'],
    'interested_plan_id': ['nullable', 'integer', 'exists:plans,id'],
    'expected_value': ['nullable', 'numeric', 'min:0', 'max:9999999'],
    'next_follow_up_at': ['nullable', 'date'],
    'tags': ['nullable', 'array', 'max:12'],
    'tags.*': ['string', 'max:30'],
  },
  attributes: {
    ar: { expected_value: 'القيمة المتوقعة', next_follow_up_at: 'المتابعة القادمة' },
    en: { expected_value: 'Expected value', next_follow_up_at: 'Next follow-up' },
  },
})

/** SuperAdmin\CrmController@stage#1 — app/Http/Controllers/SuperAdmin/CrmController.php:424
 * في المصدر: Crm::boardStages */
export const stage = (): RuleSet => ({
  rules: {
    stage: [
      'required',
      'in:"new","contacted","interested","qualified","trial","quotation","decision"',
    ],
  },
})

/** SuperAdmin\CrmController@lose#1 — app/Http/Controllers/SuperAdmin/CrmController.php:444 */
export const lose = (): RuleSet => ({
  rules: {
    lost_reason: [
      'required',
      'in:"price","competitor","missing_feature","not_ready","no_response","other"',
    ],
    lost_note: ['nullable', 'string', 'max:300'],
  },
  attributes: {
    ar: { lost_reason: 'سبب الخسارة' },
    en: { lost_reason: 'Lost reason' },
  },
})

/** SuperAdmin\CrmController@assign#1 — app/Http/Controllers/SuperAdmin/CrmController.php:465 */
export const assign = (): RuleSet => ({
  rules: {
    assigned_to: ['nullable', 'integer', 'exists:users,id'],
  },
})

/** SuperAdmin\CrmController@note#1 — app/Http/Controllers/SuperAdmin/CrmController.php:489 */
export const note = (): RuleSet => ({
  rules: {
    body: ['required', 'string', 'max:5000'],
  },
})

/** SuperAdmin\CrmController@convert#1 — app/Http/Controllers/SuperAdmin/CrmController.php:499 */
export const convert = (): RuleSet => ({
  rules: {
    business_id: ['required', 'integer', 'exists:businesses,id'],
  },
})

/** SuperAdmin\CrmController@storeTask#1 — app/Http/Controllers/SuperAdmin/CrmController.php:521 */
export const storeTask = (): RuleSet => ({
  rules: {
    title: ['required', 'string', 'max:200'],
    due_at: ['required', 'date'],
    assigned_to: ['nullable', 'integer', 'exists:users,id'],
    priority: ['required', 'in:"low","normal","high"'],
    notes: ['nullable', 'string', 'max:500'],
  },
  attributes: {
    ar: { due_at: 'موعد الاستحقاق', title: 'عنوان المهمة' },
    en: { due_at: 'Due', title: 'Task title' },
  },
})

/** SuperAdmin\CrmController@updateTask#1 — app/Http/Controllers/SuperAdmin/CrmController.php:558 */
export const updateTask = (): RuleSet => ({
  rules: {
    status: ['required', 'in:"open","done","cancelled"'],
  },
})
