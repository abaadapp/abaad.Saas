/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\Finance\PaymentLinkController@store#1 — app/Http/Controllers/Admin/Finance/PaymentLinkController.php:137 */
export const store = (): RuleSet => ({
  rules: {
    customer_id: ['required', 'integer'],
    customer_invoice_id: ['nullable', 'integer'],
    amount: ['nullable', 'numeric', 'gt:0', 'max:9999999'],
    description: ['nullable', 'string', 'max:250'],
    days: ['nullable', 'integer', 'min:1', 'max:30'],
  },
  attributes: {
    ar: {
      customer_id: 'العميل',
      customer_invoice_id: 'الفاتورة',
      amount: 'المبلغ',
      description: 'الوصف',
      days: 'مدة الرابط',
    },
    en: {
      customer_id: 'Customer',
      customer_invoice_id: 'Invoice',
      amount: 'Amount',
      description: 'Description',
      days: 'Link duration',
    },
  },
})

/** Admin\Finance\PaymentLinkController@settle#1 — app/Http/Controllers/Admin/Finance/PaymentLinkController.php:220 */
export const settle = (): RuleSet => ({
  rules: {
    'items': ['required', 'array', 'min:1', 'max:500'],
    'items.*': ['required', 'string', 'regex:/^(intent|link):[0-9]+$/'],
    'fee': ['required', 'numeric', 'min:0'],
    'net': ['required', 'numeric', 'gt:0'],
    'settled_on': ['required', 'date'],
    'bank_account_id': ['nullable', 'integer'],
    'reference': ['nullable', 'string', 'max:80'],
    'notes': ['nullable', 'string', 'max:500'],
  },
  attributes: {
    ar: {
      'items': 'مدفوعات التحويل',
      'items.*': 'مدفوعات التحويل',
      'fee': 'الرسوم',
      'net': 'الصافي',
      'settled_on': 'تاريخ التسوية',
      'bank_account_id': 'الحساب البنكي',
      'reference': 'المرجع',
      'notes': 'ملاحظات',
    },
    en: {
      'items': 'payout payments',
      'items.*': 'payout payments',
      'fee': 'Fees',
      'net': 'Net',
      'settled_on': 'Settlement date',
      'bank_account_id': 'Bank account',
      'reference': 'Reference',
      'notes': 'Notes',
    },
  },
})

/** Admin\Finance\PaymentLinkController@openSettlementDraft#1 — app/Http/Controllers/Admin/Finance/PaymentLinkController.php:278 */
export const openSettlementDraft = (): RuleSet => ({
  rules: {
    fee: ['required', 'numeric', 'min:0'],
    net: ['required', 'numeric', 'gt:0'],
    settled_on: ['required', 'date'],
    bank_account_id: ['nullable', 'integer'],
    reference: ['nullable', 'string', 'max:80'],
    notes: ['nullable', 'string', 'max:500'],
  },
  attributes: {
    ar: {
      fee: 'الرسوم',
      net: 'الصافي',
      settled_on: 'تاريخ التسوية',
      bank_account_id: 'الحساب البنكي',
      reference: 'المرجع',
      notes: 'ملاحظات',
    },
    en: {
      fee: 'Fees',
      net: 'Net',
      settled_on: 'Settlement date',
      bank_account_id: 'Bank account',
      reference: 'Reference',
      notes: 'Notes',
    },
  },
})

/** Admin\Finance\PaymentLinkController@addWaitingToSettlementDraft#1 — app/Http/Controllers/Admin/Finance/PaymentLinkController.php:308 */
export const addWaitingToSettlementDraft = (): RuleSet => ({
  rules: {
    through: ['required', 'date'],
  },
  attributes: {
    ar: { through: 'حتى تاريخ' },
    en: { through: 'Up to date' },
  },
})

/** Admin\Finance\PaymentLinkController@draftItems#1 — app/Http/Controllers/Admin/Finance/PaymentLinkController.php:358 */
export const draftItems = (): RuleSet => ({
  rules: {
    'items': ['required', 'array', 'min:1', 'max:500'],
    'items.*': ['required', 'string', 'regex:/^(intent|link):[0-9]+$/'],
  },
  attributes: {
    ar: { 'items': 'مدفوعات التحويل', 'items.*': 'مدفوعات التحويل' },
    en: { 'items': 'payout payments', 'items.*': 'payout payments' },
  },
})

/** Admin\Finance\PaymentLinkController@attributeSettlement#1 — app/Http/Controllers/Admin/Finance/PaymentLinkController.php:391 */
export const attributeSettlement = (): RuleSet => ({
  rules: {
    'items': ['required', 'array', 'min:1', 'max:500'],
    'items.*': ['required', 'string', 'regex:/^(intent|link):[0-9]+$/'],
    'note': ['required', 'string', 'min:5', 'max:255'],
  },
  attributes: {
    ar: { 'items': 'مدفوعات التحويل', 'items.*': 'مدفوعات التحويل', 'note': 'ما استندتَ إليه' },
    en: { 'items': 'payout payments', 'items.*': 'payout payments', 'note': 'Your evidence' },
  },
})
