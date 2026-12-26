/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\TemplateController@update#1 — app/Http/Controllers/Admin/TemplateController.php:53
 * في المصدر: DocumentTemplates::rules، $type */
export const update = (p: {
  context:
    | 'sale'
    | 'customer_invoice'
    | 'delivery'
    | 'purchase'
    | 'grn'
    | 'supplier_invoice'
    | 'credit_note'
    | 'quotation'
    | 'customer_receipt'
}): RuleSet => {
  switch (p.context) {
    case 'sale':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_employee: ['sometimes', 'boolean'],
          show_customer: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_qr: ['sometimes', 'boolean'],
          show_phone: ['sometimes', 'boolean'],
          show_website: ['sometimes', 'boolean'],
          show_payment_status: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
          header_en: ['sometimes', 'nullable', 'string', 'max:120'],
          footer_en: ['sometimes', 'nullable', 'string', 'max:500'],
          paper: ['sometimes', 'in:A4,A5'],
          strip: ['sometimes', 'in:80mm,58mm'],
        },
      }
    case 'customer_invoice':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'delivery':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_employee: ['sometimes', 'boolean'],
          show_customer: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_prices: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'purchase':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_supplier: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_prices: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'grn':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_supplier: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_employee: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_prices: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'supplier_invoice':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_supplier: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'credit_note':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'quotation':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'customer_receipt':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
  }
}

/** Admin\TemplateController@brand#1 — app/Http/Controllers/Admin/TemplateController.php:82 */
export const brand = (): RuleSet => ({
  rules: {
    primary: ['sometimes', 'nullable', 'string', 'max:9'],
    accent: ['sometimes', 'nullable', 'string', 'max:9'],
  },
})

/** Admin\TemplateController@cover#1 — app/Http/Controllers/Admin/TemplateController.php:106 */
export const cover = (): RuleSet => ({
  rules: {
    cover: ['nullable', 'image', 'max:4096'],
  },
  messages: {
    ar: {
      'cover.image': 'الغلاف صورة — PNG أو JPG أو WEBP',
      'cover.max': 'أقصى حجمٍ للغلاف ٤ ميغابايت',
    },
    en: {
      'cover.image': 'The cover must be an image — PNG, JPG or WEBP',
      'cover.max': 'Maximum cover size is 4 MB',
    },
  },
})

/** Admin\TemplateController@preview#1 — app/Http/Controllers/Admin/TemplateController.php:137
 * في المصدر: DocumentTemplates::rules، $type */
export const preview = (p: {
  context:
    | 'sale'
    | 'customer_invoice'
    | 'delivery'
    | 'purchase'
    | 'grn'
    | 'supplier_invoice'
    | 'credit_note'
    | 'quotation'
    | 'customer_receipt'
}): RuleSet => {
  switch (p.context) {
    case 'sale':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_employee: ['sometimes', 'boolean'],
          show_customer: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_qr: ['sometimes', 'boolean'],
          show_phone: ['sometimes', 'boolean'],
          show_website: ['sometimes', 'boolean'],
          show_payment_status: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
          header_en: ['sometimes', 'nullable', 'string', 'max:120'],
          footer_en: ['sometimes', 'nullable', 'string', 'max:500'],
          paper: ['sometimes', 'in:A4,A5'],
          strip: ['sometimes', 'in:80mm,58mm'],
        },
      }
    case 'customer_invoice':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'delivery':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_employee: ['sometimes', 'boolean'],
          show_customer: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_prices: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'purchase':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_supplier: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_prices: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'grn':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_supplier: ['sometimes', 'boolean'],
          show_branch: ['sometimes', 'boolean'],
          show_employee: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_items_count: ['sometimes', 'boolean'],
          show_prices: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'supplier_invoice':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_supplier: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'credit_note':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'quotation':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
    case 'customer_receipt':
      return {
        rules: {
          show_logo: ['sometimes', 'boolean'],
          show_datetime: ['sometimes', 'boolean'],
          show_vat_no: ['sometimes', 'boolean'],
          show_notes: ['sometimes', 'boolean'],
          show_signature: ['sometimes', 'boolean'],
          header: ['sometimes', 'nullable', 'string', 'max:120'],
          footer: ['sometimes', 'nullable', 'string', 'max:500'],
          font: ['sometimes', 'in:صغير,عادي,كبير'],
        },
      }
  }
}
