/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\DocumentController@store#1 — app/Http/Controllers/SuperAdmin/DocumentController.php:131 */
export const store = (): RuleSet => ({
  rules: {
    'template_id': ['required', 'integer', 'exists:platform_document_templates,id'],
    'template_hash': ['required', 'string', 'size:64'],
    'business_id': ['nullable', 'integer', 'exists:businesses,id'],
    'renews_document_id': ['nullable', 'integer', 'exists:platform_documents,id'],
    'client': ['nullable', 'array'],
    'client.*': ['nullable', 'string', 'max:190'],
    'plan_id': ['nullable', 'integer', 'exists:plans,id'],
    'cycle': ['nullable', 'in:"monthly","semiannual","yearly"'],
    'term_starts_on': ['nullable', 'date'],
    'term_ends_on': ['nullable', 'date', 'after:term_starts_on'],
    'amount': ['nullable', 'numeric', 'decimal:0,3', 'min:0', 'max:1000000'],
    'amount_label': ['nullable', 'string', 'max:190'],
    'days': ['nullable', 'integer', 'min:1', 'max:90'],
    'notes': ['nullable', 'string', 'max:2000'],
    'team': ['nullable', 'array'],
  },
  messages: {
    ar: { 'template_hash.required': 'عاين المستند ثمّ أكّد إصداره.' },
    en: { 'template_hash.required': 'Preview the document, then confirm issuing it.' },
  },
  attributes: {
    ar: {
      template_id: 'نوع المستند',
      template_hash: 'بصمة القالب',
      business_id: 'النشاط',
      renews_document_id: 'العقد المجدَّد',
      client: 'بيانات العميل',
      plan_id: 'الباقة',
      cycle: 'دورة الاشتراك',
      term_starts_on: 'بداية الاشتراك',
      term_ends_on: 'نهاية الاشتراك',
      amount: 'المبلغ',
      days: 'صلاحية الرابط',
      team: 'حقول فريق أبعاد',
    },
    en: {
      template_id: 'Document type',
      template_hash: 'Template fingerprint',
      business_id: 'Business',
      renews_document_id: 'Renewed contract',
      client: 'Customer details',
      plan_id: 'Plan',
      cycle: 'Billing cycle',
      term_starts_on: 'Subscription start',
      term_ends_on: 'Subscription end',
      amount: 'Amount',
      days: 'Link validity',
      team: 'Abaad team fields',
    },
  },
})

/** SuperAdmin\DocumentController@shared#1 — app/Http/Controllers/SuperAdmin/DocumentController.php:240 */
export const shared = (): RuleSet => ({
  rules: {
    via: ['required', 'in:"copy","whatsapp"'],
  },
  attributes: {
    ar: { via: 'طريقة المشاركة' },
    en: { via: 'Sharing method' },
  },
})

/** SuperAdmin\DocumentController@cancel#1 — app/Http/Controllers/SuperAdmin/DocumentController.php:248 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['nullable', 'string', 'max:190'],
  },
  attributes: {
    ar: { reason: 'السبب' },
    en: { reason: 'Reason' },
  },
})
