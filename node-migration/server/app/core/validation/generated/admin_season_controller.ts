/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\SeasonController@attach#1 — app/Http/Controllers/Admin/SeasonController.php:202 */
export const attach = (): RuleSet => ({
  rules: {
    'product_ids': ['required', 'array', 'min:1', 'max:200'],
    'product_ids.*': ['integer'],
  },
})

/** Admin\SeasonController@storeReminder#1 — app/Http/Controllers/Admin/SeasonController.php:238 */
export const storeReminder = (): RuleSet => ({
  rules: {
    type: ['required', 'in:"relative","fixed"'],
    days_before: ['required_if:type,relative', 'nullable', 'integer', 'min:0', 'max:365'],
    remind_at: ['required_if:type,fixed', 'nullable', 'date'],
    message: ['required', 'string', 'max:500'],
  },
  attributes: {
    ar: { days_before: 'عدد الأيام', remind_at: 'التاريخ', message: 'نص التذكير' },
    en: { days_before: 'Number of days', remind_at: 'Date', message: 'Reminder message' },
  },
})

/** Admin\SeasonController@updateReminder#1 — app/Http/Controllers/Admin/SeasonController.php:268 */
export const updateReminder = (): RuleSet => ({
  rules: {
    active: ['sometimes', 'boolean'],
    type: ['sometimes', 'in:"relative","fixed"'],
    days_before: ['nullable', 'integer', 'min:0', 'max:365'],
    remind_at: ['nullable', 'date'],
    message: ['sometimes', 'string', 'max:500'],
  },
  attributes: {
    ar: { days_before: 'عدد الأيام', remind_at: 'التاريخ', message: 'نص التذكير' },
    en: { days_before: 'Number of days', remind_at: 'Date', message: 'Reminder message' },
  },
})

/** Admin\SeasonController@updateCycle#1 — app/Http/Controllers/Admin/SeasonController.php:346 */
export const updateCycle = (): RuleSet => ({
  rules: {
    cycle: ['required', 'string', 'max:10'],
    reset: ['nullable', 'boolean'],
    starts_at: ['required_without:reset', 'nullable', 'date'],
    ends_at: ['required_without:reset', 'nullable', 'date', 'after_or_equal:starts_at'],
  },
  attributes: {
    ar: { starts_at: 'بداية الدورة', ends_at: 'نهاية الدورة' },
    en: { starts_at: 'Cycle start', ends_at: 'Cycle end' },
  },
})

/** Admin\SeasonController@validated#1 — app/Http/Controllers/Admin/SeasonController.php:413 */
export const validated = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:120'],
    name_en: ['nullable', 'string', 'max:120'],
    starts_at: ['required', 'date'],
    ends_at: ['required', 'date', 'after_or_equal:starts_at'],
    active: ['nullable', 'boolean'],
    show_in_pos: ['nullable', 'boolean'],
    show_on_website: ['nullable', 'boolean'],
    repeats: ['nullable', 'boolean'],
    calendar: ['nullable', 'string', 'in:"gregorian","hijri"'],
  },
  attributes: {
    ar: { name: 'اسم الموسم', starts_at: 'بداية الموسم', ends_at: 'نهاية الموسم' },
    en: { name: 'Season Name', starts_at: 'Start Date', ends_at: 'End Date' },
  },
})
