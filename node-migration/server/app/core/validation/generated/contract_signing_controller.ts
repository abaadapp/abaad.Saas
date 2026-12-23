/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** ContractSigningController@sign#1 — app/Http/Controllers/ContractSigningController.php:87
 * في المصدر: $doc->kind */
export const sign = (p: { context: 'plain' | 'form' }): RuleSet => {
  switch (p.context) {
    case 'plain':
      return {
        rules: {
          'client': ['nullable', 'array'],
          'client.*': ['nullable', 'string', 'max:190'],
          'answers': ['nullable', 'array'],
          'signer_role': ['nullable', 'string', 'max:120'],
          'agree': ['accepted'],
          'signature': ['required', 'string', 'max:560000'],
        },
        messages: {
          ar: {
            'agree.accepted': 'وافق على الشروط والأحكام',
            'signature.required': 'أضف توقيعك.',
            'signer_role.required': 'اكتب صفتك في الشركة.',
          },
          en: {
            'agree.accepted': 'Accept the terms and conditions',
            'signature.required': 'Add your signature.',
            'signer_role.required': 'Write your capacity in the company.',
          },
        },
        attributes: {
          ar: {
            client: 'بيانات العميل',
            answers: 'إجابات النموذج',
            agree: 'الموافقة',
            signature: 'التوقيع',
          },
          en: {
            client: 'Customer details',
            answers: 'form answers',
            agree: 'Agreement',
            signature: 'Signature',
          },
        },
      }
    case 'form':
      return {
        rules: {
          'client': ['nullable', 'array'],
          'client.*': ['nullable', 'string', 'max:190'],
          'answers': ['nullable', 'array'],
          'signer_role': ['required', 'string', 'max:120'],
          'agree': ['accepted'],
          'signature': ['required', 'string', 'max:560000'],
        },
        messages: {
          ar: {
            'agree.accepted': 'وافق على الشروط والأحكام',
            'signature.required': 'أضف توقيعك.',
            'signer_role.required': 'اكتب صفتك في الشركة.',
          },
          en: {
            'agree.accepted': 'Accept the terms and conditions',
            'signature.required': 'Add your signature.',
            'signer_role.required': 'Write your capacity in the company.',
          },
        },
        attributes: {
          ar: {
            client: 'بيانات العميل',
            answers: 'إجابات النموذج',
            agree: 'الموافقة',
            signature: 'التوقيع',
          },
          en: {
            client: 'Customer details',
            answers: 'form answers',
            agree: 'Agreement',
            signature: 'Signature',
          },
        },
      }
  }
}
