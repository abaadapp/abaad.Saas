/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\SettingController@update#1 — app/Http/Controllers/SuperAdmin/SettingController.php:125 */
export const update = (): RuleSet => ({
  rules: {
    app_name: ['nullable', 'string', 'max:100'],
    locale: ['nullable', 'in:ar,en'],
    maintenance_mode: ['nullable', 'boolean'],
    company: ['nullable', 'string', 'max:150'],
    official_email: ['nullable', 'email', 'max:150'],
    phone: ['nullable', 'string', 'max:50'],
    website: ['nullable', 'string', 'max:200'],
    legal_name: ['nullable', 'string', 'max:190'],
    legal_trade_name: ['nullable', 'string', 'max:120'],
    legal_cr: ['nullable', 'string', 'max:40'],
    legal_address: ['nullable', 'string', 'max:300'],
    trial_days: ['nullable', 'integer', 'min:0', 'max:365'],
    grace_days: ['nullable', 'integer', 'min:0', 'max:365'],
    default_plan: ['nullable', 'string', 'max:100'],
    auto_suspend: ['nullable', 'boolean'],
    vat_rate: ['nullable', 'numeric', 'min:0', 'max:100'],
    tax_mode: ['nullable', 'in:inclusive,exclusive'],
    from_address: ['nullable', 'email', 'max:150'],
    from_name: ['nullable', 'string', 'max:100'],
    whatsapp_enabled: ['nullable', 'boolean'],
    whatsapp_shared_enabled: ['nullable', 'boolean'],
    whatsapp_shared_default_monthly_limit: ['nullable', 'integer', 'min:-1', 'max:1000000'],
    whatsapp_pack_size: ['nullable', 'integer', 'min:1', 'max:1000000'],
    whatsapp_pack_price: ['nullable', 'numeric', 'min:0', 'max:100000'],
    crm_ai_mode: ['nullable', 'in:disabled,suggestions_only'],
    crm_whatsapp_shared: ['nullable', 'boolean'],
    archive_enabled: ['nullable', 'boolean'],
    archive_manual_enabled: ['nullable', 'boolean'],
    archive_retention_months: ['nullable', 'integer', 'min:0', 'max:120'],
    archive_weekly_enabled: ['nullable', 'boolean'],
    archive_weekly_retention_weeks: ['nullable', 'integer', 'min:0', 'max:520'],
    archive_max_mb: ['nullable', 'integer', 'min:0', 'max:20000'],
    archive_remote_disk: ['nullable', 'string', 'max:40'],
    backup_remote_enabled: ['nullable', 'boolean'],
    platform_vat_rate: ['nullable', 'numeric', 'min:0', 'max:100'],
    billing_vat_number: ['nullable', 'string', 'max:40'],
    invoice_payment_methods: ['nullable', 'string', 'max:1000'],
    billing_bank_name: ['nullable', 'string', 'max:120'],
    billing_bank_account_name: ['nullable', 'string', 'max:150'],
    billing_bank_account_number: ['nullable', 'string', 'max:40'],
    billing_bank_iban: ['nullable', 'string', 'max:40'],
    signup_quote_valid_days: ['nullable', 'integer', 'min:1', 'max:90'],
    signup_quote_language: ['nullable', 'in:ar,en'],
    signup_quote_footer: ['nullable', 'string', 'max:500'],
    signup_agreement_required: ['nullable', 'in:0,1'],
  },
  attributes: {
    ar: { trial_days: 'مدة الفترة التجريبية', grace_days: 'مهلة السماح', vat_rate: 'نسبة الضريبة', official_email: 'البريد الرسمي', from_address: 'بريد المُرسِل', legal_name: 'الاسم القانوني', legal_trade_name: 'الاسم التجاري', legal_cr: 'رقم السجل التجاري', legal_address: 'العنوان القانوني' },
    en: { trial_days: 'Trial period length', grace_days: 'Grace period', vat_rate: 'Tax rate', official_email: 'Official email', from_address: 'Sender email', legal_name: 'Legal name', legal_trade_name: 'Trade name', legal_cr: 'Commercial registration number', legal_address: 'Legal address' },
  },
})

/** SuperAdmin\SettingController@billingLogo#1 — app/Http/Controllers/SuperAdmin/SettingController.php:172 */
export const billingLogo = (): RuleSet => ({
  rules: {
    logo: ['nullable', 'image', 'max:2048'],
    remove: ['nullable', 'boolean'],
  },
  messages: {
    ar: { 'logo.image': 'الشعار صورة — PNG أو JPG أو WEBP', 'logo.max': 'أقصى حجمٍ للشعار ٢ ميغابايت' },
    en: { 'logo.image': 'The logo must be an image — PNG, JPG or WEBP', 'logo.max': 'The logo may not exceed 2 MB' },
  },
})
