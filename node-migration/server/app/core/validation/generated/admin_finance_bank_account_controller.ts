/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Finance\BankAccountController@rules#1 — app/Http/Controllers/Admin/Finance/BankAccountController.php:317 */
export const rules = (): RuleSet => ({
  rules: {
    label: ['nullable', 'string', 'max:255'],
    bank_name: ['nullable', 'string', 'max:255'],
    account_name: ['nullable', 'string', 'max:255'],
    iban: ['nullable', 'string', 'max:64'],
    opening_balance: ['nullable', 'numeric'],
    opening_date: ['nullable', 'date', 'before_or_equal:today'],
    active: ['nullable', 'boolean'],
  },
  messages: {
    ar: { 'opening_date.before_or_equal': 'تاريخ الرصيد الافتتاحي لا يكون بعد اليوم.' },
    en: { 'opening_date.before_or_equal': 'The opening balance date cannot be after today.' },
  },
})
