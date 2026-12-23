/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\DocumentTemplateController@termsUpdate#1 — app/Http/Controllers/SuperAdmin/DocumentTemplateController.php:155 */
export const termsUpdate = (): RuleSet => ({
  rules: {
    'title': ['required', 'string', 'max:120'],
    'title_en': ['nullable', 'string', 'max:120'],
    'section_sort': ['required', 'integer', 'min:0', 'max:1000'],
    'terms': ['required', 'array', 'min:1', 'max:40'],
    'terms.*.h': ['nullable', 'string', 'max:120'],
    'terms.*.b': ['required', 'string', 'max:3000'],
    'terms_en': ['nullable', 'array', 'max:40'],
    'terms_en.*.h': ['nullable', 'string', 'max:120'],
    'terms_en.*.b': ['required', 'string', 'max:3000'],
  },
  attributes: {
    ar: { 'terms': 'البنود', 'terms.*.b': 'نص البند', 'terms_en.*.b': 'نص البند' },
    en: { 'terms': 'Items', 'terms.*.b': 'Clause text', 'terms_en.*.b': 'Clause text' },
  },
})

/** SuperAdmin\DocumentTemplateController@termsApprove#1 — app/Http/Controllers/SuperAdmin/DocumentTemplateController.php:200 */
export const termsApprove = (): RuleSet => ({
  rules: {
    version: ['required', 'integer'],
  },
})

/** SuperAdmin\DocumentTemplateController@validated#1 — app/Http/Controllers/SuperAdmin/DocumentTemplateController.php:349
 * في المصدر: $isForm */
export const validated = (p: { context: 'terms' | 'form' }): RuleSet => {
  switch (p.context) {
    case 'terms':
      return {
        rules: {
          'name': ['required', 'string', 'max:120'],
          'service': ['nullable', 'string', 'max:120'],
          'title': ['required', 'string', 'max:120'],
          'title_en': ['nullable', 'string', 'max:120'],
          'terms': ['required', 'array', 'min:1', 'max:40'],
          'terms.*.h': ['nullable', 'string', 'max:120'],
          'terms.*.b': ['required', 'string', 'max:3000'],
          'form': ['nullable', 'prohibited'],
          'includes_plan': ['boolean'],
          'includes_amount': ['boolean'],
          'default_amount': ['nullable', 'numeric', 'decimal:0,3', 'min:0', 'max:1000000'],
          'default_amount_label': ['nullable', 'string', 'max:190'],
          'amount_rule': ['nullable', 'in:"fixed","min"'],
        },
        attributes: {
          ar: {
            'name': 'اسم القالب',
            'service': 'الخدمة',
            'title': 'عنوان المستند',
            'terms': 'البنود',
            'terms.*.b': 'نص البند',
            'form': 'النموذج',
            'default_amount': 'المبلغ المقترح',
            'amount_rule': 'قاعدة المبلغ',
          },
          en: {
            'name': 'Template name',
            'service': 'Service',
            'title': 'Document title',
            'terms': 'Items',
            'terms.*.b': 'Clause text',
            'form': 'Form',
            'default_amount': 'suggested amount',
            'amount_rule': 'Amount rule',
          },
        },
      }
    case 'form':
      return {
        rules: {
          'name': ['required', 'string', 'max:120'],
          'service': ['nullable', 'string', 'max:120'],
          'title': ['required', 'string', 'max:120'],
          'title_en': ['nullable', 'string', 'max:120'],
          'terms': ['nullable', 'array', 'max:40'],
          'terms.*.h': ['nullable', 'string', 'max:120'],
          'terms.*.b': ['nullable'],
          'form': ['required', 'array'],
          'includes_plan': ['boolean'],
          'includes_amount': ['boolean'],
          'default_amount': ['nullable', 'numeric', 'decimal:0,3', 'min:0', 'max:1000000'],
          'default_amount_label': ['nullable', 'string', 'max:190'],
          'amount_rule': ['nullable', 'in:"fixed","min"'],
        },
        attributes: {
          ar: {
            'name': 'اسم القالب',
            'service': 'الخدمة',
            'title': 'عنوان المستند',
            'terms': 'البنود',
            'terms.*.b': 'نص البند',
            'form': 'النموذج',
            'default_amount': 'المبلغ المقترح',
            'amount_rule': 'قاعدة المبلغ',
          },
          en: {
            'name': 'Template name',
            'service': 'Service',
            'title': 'Document title',
            'terms': 'Items',
            'terms.*.b': 'Clause text',
            'form': 'Form',
            'default_amount': 'suggested amount',
            'amount_rule': 'Amount rule',
          },
        },
      }
  }
}
