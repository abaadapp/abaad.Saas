/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\PlatformPaperController@saveDesign#1 — app/Http/Controllers/SuperAdmin/PlatformPaperController.php:62
 * في المصدر: PlatformInvoiceDesign::rules */
export const saveDesign = (): RuleSet => ({
  rules: {
    display_name: ['nullable', 'string', 'max:120'],
    language: ['nullable', 'in:ar,en'],
    primary: ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
    accent: ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
    header: ['nullable', 'string', 'max:200'],
    footer: ['nullable', 'string', 'max:500'],
    font_scale: ['nullable', 'in:صغير,عادي,كبير'],
    show_logo: ['sometimes', 'boolean'],
    show_vat_no: ['sometimes', 'boolean'],
    show_cr: ['sometimes', 'boolean'],
    show_notes: ['sometimes', 'boolean'],
    show_bank: ['sometimes', 'boolean'],
    payment_instructions: ['nullable', 'string', 'max:1000'],
  },
})

/** SuperAdmin\PlatformPaperController@designPreview#1 — app/Http/Controllers/SuperAdmin/PlatformPaperController.php:71
 * في المصدر: PlatformInvoiceDesign::rules */
export const designPreview = (): RuleSet => ({
  rules: {
    display_name: ['nullable', 'string', 'max:120'],
    language: ['nullable', 'in:ar,en'],
    primary: ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
    accent: ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
    header: ['nullable', 'string', 'max:200'],
    footer: ['nullable', 'string', 'max:500'],
    font_scale: ['nullable', 'in:صغير,عادي,كبير'],
    show_logo: ['sometimes', 'boolean'],
    show_vat_no: ['sometimes', 'boolean'],
    show_cr: ['sometimes', 'boolean'],
    show_notes: ['sometimes', 'boolean'],
    show_bank: ['sometimes', 'boolean'],
    payment_instructions: ['nullable', 'string', 'max:1000'],
  },
})
