/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\SettingController@update#1 — app/Http/Controllers/Admin/SettingController.php:334
 * في المصدر: self::rules، self::labels */
export const update = (): RuleSet => ({
  rules: {
    shop_name: ['sometimes', 'required', 'string', 'max:120'],
    shop_name_en: ['sometimes', 'nullable', 'string', 'max:120'],
    cr_number: ['sometimes', 'nullable', 'string', 'max:30'],
    email: ['sometimes', 'nullable', 'email', 'max:120'],
    phone: ['sometimes', 'nullable', 'string', 'max:40'],
    address: ['sometimes', 'nullable', 'string', 'max:500'],
    vat_enabled: ['sometimes', 'boolean'],
    vat_rate: ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
    vat_number: ['sometimes', 'nullable', 'string', 'max:30'],
    vat_filed_through: ['sometimes', 'nullable', 'date', 'before:today'],
    books_closed_through: ['sometimes', 'nullable', 'date', 'before:today'],
    tax_mode: ['sometimes', 'nullable', 'in:inclusive,exclusive'],
    currency: ['sometimes', 'nullable', 'string', 'size:3', 'alpha'],
    decimals: ['sometimes', 'nullable', 'integer', 'min:0', 'max:4'],
    symbol_pos: ['sometimes', 'nullable', 'in:before,after'],
    pay_cash: ['sometimes', 'boolean'],
    pay_card: ['sometimes', 'boolean'],
    pay_transfer: ['sometimes', 'boolean'],
    pay_credit: ['sometimes', 'boolean'],
    customer_alerts_enabled: ['sometimes', 'boolean'],
    show_customer_notes_in_pos: ['sometimes', 'boolean'],
    customer_sale_blocking_enabled: ['sometimes', 'boolean'],
    customer_block_manager_override: ['sometimes', 'boolean'],
    customer_birthdays_enabled: ['sometimes', 'boolean'],
    customer_birthday_pos_reminder: ['sometimes', 'boolean'],
    customer_birthday_reminder_days: ['sometimes', 'integer', 'min:0', 'max:30'],
    inv_prefix: ['sometimes', 'nullable', 'string', 'max:12', 'not_regex:/[%_\\\\]/'],
    inv_start: ['sometimes', 'nullable', 'integer', 'min:1'],
    staff_sees_performance: ['sometimes', 'boolean'],
    dual_approval_corrections: ['sometimes', 'boolean'],
    notify_new_order: ['sometimes', 'boolean'],
    notify_smart_alerts: ['sometimes', 'boolean'],
    notify_daily_summary: ['sometimes', 'boolean'],
    notify_dormant_customers: ['sometimes', 'boolean'],
  },
  messages: {
    ar: { 'inv_prefix.not_regex': 'لا تصلح الرموز % و _ و \\ في بادئة رقم الفاتورة', 'currency.size': 'رمز العملة ثلاثة أحرف مثل OMR', 'vat_rate.max': 'نسبة الضريبة مئة بالمئة على الأكثر', 'vat_filed_through.before': 'لا يُقفل إقرارُ فترةٍ لم تنتهِ بعد — اختر تاريخًا مضى.', 'books_closed_through.before': 'لا تُقفل دفاترُ يومٍ لم ينتهِ — اختر يومًا مضى.' },
    en: { 'inv_prefix.not_regex': 'لا تصلح الرموز % و _ و \\ في بادئة رقم الفاتورة', 'currency.size': 'The currency code is three letters, e.g. OMR', 'vat_rate.max': 'The tax rate may not exceed one hundred percent', 'vat_filed_through.before': 'A period that has not ended cannot be filed — choose a date in the past.', 'books_closed_through.before': 'You cannot close the books for a day that has not ended — choose a past day.' },
  },
  attributes: {
    ar: { shop_name: 'اسم المتجر', shop_name_en: 'اسم المتجر بالإنجليزية', cr_number: 'رقم السجل التجاري', email: 'البريد الإلكتروني', phone: 'رقم الهاتف', address: 'العنوان', vat_enabled: 'تفعيل ضريبة القيمة المضافة', vat_rate: 'نسبة الضريبة', vat_number: 'الرقم الضريبي', vat_filed_through: 'آخر إقرار قُدِّم', books_closed_through: 'الدفاتر مقفلة حتى', tax_mode: 'طريقة الاحتساب', currency: 'العملة', decimals: 'عدد الخانات العشرية', symbol_pos: 'موضع الرمز', pay_cash: 'الدفع نقدًا', pay_card: 'الدفع بالبطاقة', pay_transfer: 'الدفع بالتحويل', pay_credit: 'البيع الآجل', customer_alerts_enabled: 'تفعيل تنبيهات العملاء', show_customer_notes_in_pos: 'إظهار ملاحظة العميل عند البيع', customer_sale_blocking_enabled: 'السماح بحظر البيع لعميل', customer_block_manager_override: 'السماح للمدير بتجاوز حظر البيع', customer_birthdays_enabled: 'تفعيل أعياد ميلاد العملاء', customer_birthday_pos_reminder: 'إظهار تنبيه عيد الميلاد في نقطة البيع', customer_birthday_reminder_days: 'التنبيه قبل عيد الميلاد بـ', inv_prefix: 'بادئة رقم الفاتورة', inv_start: 'رقم البداية', staff_sees_performance: 'إظهار أدائه للموظّف', dual_approval_corrections: 'الاعتماد الثنائي للتصحيحات المالية', notify_new_order: 'بريدٌ عند كل طلب جديد', notify_smart_alerts: 'التنبيهات الذكية', notify_daily_summary: 'ملخّص الأداء اليومي', notify_dormant_customers: 'تنبيه العملاء الراكدين' },
    en: { shop_name: 'Shop name', shop_name_en: 'Shop name in English', cr_number: 'Commercial registration number', email: 'Email', phone: 'Phone number', address: 'Address', vat_enabled: 'Enable VAT', vat_rate: 'Tax rate', vat_number: 'Tax number', vat_filed_through: 'Last filed return', books_closed_through: 'Books closed through', tax_mode: 'Calculation method', currency: 'Currency', decimals: 'Decimal places', symbol_pos: 'Symbol position', pay_cash: 'الدفع نقدًا', pay_card: 'Card payment', pay_transfer: 'الدفع بالتحويل', pay_credit: 'Credit sales', customer_alerts_enabled: 'Enable customer alerts', show_customer_notes_in_pos: 'Show the customer\'s note at the till', customer_sale_blocking_enabled: 'Allow blocking sales to a customer', customer_block_manager_override: 'Allow a manager to override a sale block', customer_birthdays_enabled: 'Enable customer birthdays', customer_birthday_pos_reminder: 'Show the birthday reminder at the till', customer_birthday_reminder_days: 'Remind before the birthday by', inv_prefix: 'Invoice number prefix', inv_start: 'Starting number', staff_sees_performance: 'إظهار أدائه للموظّف', dual_approval_corrections: 'Dual approval for financial corrections', notify_new_order: 'بريدٌ عند كل طلب جديد', notify_smart_alerts: 'Smart alerts', notify_daily_summary: 'Daily performance summary', notify_dormant_customers: 'Dormant customer alerts' },
  },
})

/** Admin\SettingController@logo#1 — app/Http/Controllers/Admin/SettingController.php:585 */
export const logo = (): RuleSet => ({
  rules: {
    logo: ['nullable', 'image', 'max:2048'],
  },
  messages: {
    ar: { 'logo.image': 'الشعار صورة — PNG أو JPG أو WEBP', 'logo.max': 'أقصى حجمٍ للشعار ٢ ميغابايت' },
    en: { 'logo.image': 'The logo must be an image — PNG, JPG or WEBP', 'logo.max': 'The logo may not exceed 2 MB' },
  },
})
