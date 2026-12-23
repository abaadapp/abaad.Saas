/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\BoutiqueController@agree#1 — app/Http/Controllers/Admin/BoutiqueController.php:347
 * في المصدر: $request->input */
export const agree = (p: { context: 'default' | 'product'; id: Id }): RuleSet => {
  switch (p.context) {
    case 'default':
      return {
        rules: {
          product_id: ['required', 'integer'],
          variant_id: ['nullable', 'integer', 'exists:product_variants,id,product_id,"0"'],
          price: ['required', 'numeric', 'gt:0', 'max:1000000'],
          starts_on: ['required', 'date_format:Y-m-d'],
          ends_on: ['nullable', 'date_format:Y-m-d'],
          reference: ['required', 'string', 'max:255'],
        },
        attributes: {
          ar: {
            product_id: 'الصنف',
            variant_id: 'المقاس',
            price: 'السعر المتفق عليه',
            starts_on: 'يسري من',
            ends_on: 'حتى',
            reference: 'مرجع الاتفاق',
          },
          en: {
            product_id: 'Item',
            variant_id: 'Size',
            price: 'Agreed price',
            starts_on: 'Applies from',
            ends_on: 'Until',
            reference: 'Agreement reference',
          },
        },
      }
    case 'product':
      return {
        rules: {
          product_id: ['required', 'integer'],
          variant_id: ['nullable', 'integer', `exists:product_variants,id,product_id,"${p.id}"`],
          price: ['required', 'numeric', 'gt:0', 'max:1000000'],
          starts_on: ['required', 'date_format:Y-m-d'],
          ends_on: ['nullable', 'date_format:Y-m-d'],
          reference: ['required', 'string', 'max:255'],
        },
        attributes: {
          ar: {
            product_id: 'الصنف',
            variant_id: 'المقاس',
            price: 'السعر المتفق عليه',
            starts_on: 'يسري من',
            ends_on: 'حتى',
            reference: 'مرجع الاتفاق',
          },
          en: {
            product_id: 'Item',
            variant_id: 'Size',
            price: 'Agreed price',
            starts_on: 'Applies from',
            ends_on: 'Until',
            reference: 'Agreement reference',
          },
        },
      }
  }
}

/** Admin\BoutiqueController@endAgreement#1 — app/Http/Controllers/Admin/BoutiqueController.php:376 */
export const endAgreement = (): RuleSet => ({
  rules: {
    effective_on: ['required', 'date_format:Y-m-d'],
    reference: ['required', 'string', 'max:255'],
  },
  attributes: {
    ar: { effective_on: 'يسري الإنهاء من', reference: 'مرجع الإنهاء' },
    en: { effective_on: 'Ending takes effect from', reference: 'Ending reference' },
  },
})

/** Admin\BoutiqueController@payComponents#1 — app/Http/Controllers/Admin/BoutiqueController.php:564 */
export const payComponents = (): RuleSet => ({
  rules: {
    method: ['required', 'string', 'in:"نقدي","تحويل","بطاقة","شيك"'],
  },
})

/** Admin\BoutiqueController@refund#1 — app/Http/Controllers/Admin/BoutiqueController.php:584 */
export const refund = (): RuleSet => ({
  rules: {
    method: ['required', 'string', 'in:"نقدي","تحويل","بطاقة","شيك"'],
    amount: ['nullable', 'numeric', 'gt:0', 'max:1000000'],
  },
})

/** Admin\BoutiqueController@reviewReturn#1 — app/Http/Controllers/Admin/BoutiqueController.php:614 */
export const reviewReturn = (): RuleSet => ({
  rules: {
    note: ['required', 'integer'],
    bearer: ['required', 'in:"boutique","shop"'],
    why: ['required', 'string', 'max:500'],
  },
})

/** Admin\BoutiqueController@releaseHold#1 — app/Http/Controllers/Admin/BoutiqueController.php:647 */
export const releaseHold = (): RuleSet => ({
  rules: {
    why: ['required', 'string', 'min:3', 'max:255'],
  },
})

/** Admin\BoutiqueController@reviewHold#1 — app/Http/Controllers/Admin/BoutiqueController.php:664 */
export const reviewHold = (): RuleSet => ({
  rules: {
    why: ['required', 'string', 'min:3', 'max:255'],
  },
})

/** Admin\BoutiqueController@payHold#1 — app/Http/Controllers/Admin/BoutiqueController.php:681 */
export const payHold = (): RuleSet => ({
  rules: {
    method: ['required', 'string', 'in:"نقدي","تحويل","بطاقة","شيك"'],
  },
})

/** Admin\BoutiqueController@returnReceipt#1 — app/Http/Controllers/Admin/BoutiqueController.php:699 */
export const returnReceipt = (): RuleSet => ({
  rules: {
    amount: ['required', 'numeric', 'gt:0', 'max:1000000'],
    method: ['required', 'string', 'in:"نقدي","تحويل","بطاقة","شيك"'],
    reference: ['required', 'string', 'max:120'],
  },
})

/** Admin\BoutiqueController@returnOffset#1 — app/Http/Controllers/Admin/BoutiqueController.php:721 */
export const returnOffset = (): RuleSet => ({
  rules: {
    settlement: ['required', 'integer'],
  },
})

/** Admin\BoutiqueController@attach#1 — app/Http/Controllers/Admin/BoutiqueController.php:814 */
export const attach = (): RuleSet => ({
  rules: {
    'product_ids': ['required', 'array', 'min:1'],
    'product_ids.*': ['integer'],
    'detach': ['nullable', 'boolean'],
  },
})

/** Admin\BoutiqueController@validated#1 — app/Http/Controllers/Admin/BoutiqueController.php:1146
 * في المصدر: $terms */
export const validated = (p: { context: 'terms' | 'no-terms' }): RuleSet => {
  switch (p.context) {
    case 'terms':
      return {
        rules: {
          name: ['required', 'string', 'max:120'],
          name_en: ['nullable', 'string', 'max:120'],
          phone: ['nullable', 'string', 'max:32'],
          contact_person: ['nullable', 'string', 'max:120'],
          commission_rate: ['required', 'numeric', 'min:0', 'max:100'],
          active: ['nullable', 'boolean'],
          notes: ['nullable', 'string', 'max:2000'],
          returns_terms: ['nullable', 'in:"sellable","all"'],
          returns_terms_ref: ['nullable', 'required_with:returns_terms', 'string', 'max:255'],
          contract_ref: ['nullable', 'string', 'max:190'],
          accrual_q1: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q2: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q3: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q4: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q5: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q6: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q7: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q8: ['nullable', 'in:"yes","no","unknown"'],
          tax_registration_no: ['nullable', 'string', 'max:60'],
          tax_registered_on: ['nullable', 'date'],
          accrual_signoff_ref: ['nullable', 'string', 'max:190'],
          classification_reason: ['nullable', 'string', 'max:500'],
          sold_in_name: ['nullable', 'in:"shop","boutique"'],
        },
        messages: {
          ar: {
            'name.required': 'اسم البوتيك مطلوب',
            'commission_rate.max': 'النسبة لا تتجاوز ١٠٠٪ — وإلا صار الصافي دَينًا على البوتيك.',
          },
          en: {
            'name.required': 'Boutique name is required',
            'commission_rate.max':
              'The share cannot exceed 100% — otherwise the net becomes a debt owed by the boutique.',
          },
        },
      }
    case 'no-terms':
      return {
        rules: {
          name: ['required', 'string', 'max:120'],
          name_en: ['nullable', 'string', 'max:120'],
          phone: ['nullable', 'string', 'max:32'],
          contact_person: ['nullable', 'string', 'max:120'],
          commission_rate: ['nullable', 'numeric', 'min:0', 'max:100'],
          active: ['nullable', 'boolean'],
          notes: ['nullable', 'string', 'max:2000'],
          returns_terms: ['nullable', 'in:"sellable","all"'],
          returns_terms_ref: ['nullable', 'required_with:returns_terms', 'string', 'max:255'],
          contract_ref: ['nullable', 'string', 'max:190'],
          accrual_q1: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q2: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q3: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q4: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q5: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q6: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q7: ['nullable', 'in:"yes","no","unknown"'],
          accrual_q8: ['nullable', 'in:"yes","no","unknown"'],
          tax_registration_no: ['nullable', 'string', 'max:60'],
          tax_registered_on: ['nullable', 'date'],
          accrual_signoff_ref: ['nullable', 'string', 'max:190'],
          classification_reason: ['nullable', 'string', 'max:500'],
          sold_in_name: ['nullable', 'in:"shop","boutique"'],
        },
        messages: {
          ar: {
            'name.required': 'اسم البوتيك مطلوب',
            'commission_rate.max': 'النسبة لا تتجاوز ١٠٠٪ — وإلا صار الصافي دَينًا على البوتيك.',
          },
          en: {
            'name.required': 'Boutique name is required',
            'commission_rate.max':
              'The share cannot exceed 100% — otherwise the net becomes a debt owed by the boutique.',
          },
        },
      }
  }
}
