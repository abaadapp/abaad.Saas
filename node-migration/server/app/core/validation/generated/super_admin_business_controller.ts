/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** SuperAdmin\BusinessController@validateSubscription#1 — app/Http/Controllers/SuperAdmin/BusinessController.php:207 */
export const validateSubscription = (): RuleSet => ({
  rules: {
    'subscription_mode': ['required', 'in:"trial","paid","grant"'],
    'cycle': [
      'nullable',
      'required_if:subscription_mode,paid',
      'in:"monthly","semiannual","yearly"',
    ],
    'grant_until': [
      'nullable',
      'required_if:subscription_mode,grant',
      'date',
      'after_or_equal:today',
    ],
    'grant_reason': [
      'nullable',
      'required_if:subscription_mode,grant',
      'string',
      'min:5',
      'max:255',
    ],
    'addons': ['nullable', 'array', 'max:20'],
    'addons.*.addon_id': ['required', 'integer', 'distinct', 'exists:subscription_addons,id'],
    'addons.*.quantity': ['nullable', 'integer', 'min:1', 'max:50'],
    'addons.*.unit_price': ['nullable', 'numeric', 'min:0', 'max:100000'],
    'addons.*.note': ['nullable', 'string', 'max:500'],
  },
  attributes: {
    ar: {
      subscription_mode: 'طريقة الاشتراك',
      cycle: 'مدة الاشتراك',
      grant_until: 'نهاية المنحة',
      grant_reason: 'سبب المنحة',
      addons: 'الإضافات',
    },
    en: {
      subscription_mode: 'Subscription method',
      cycle: 'Subscription term',
      grant_until: 'Grant end',
      grant_reason: 'Grant reason',
      addons: 'Add-ons',
    },
  },
})

/** SuperAdmin\BusinessController@update#1 — app/Http/Controllers/SuperAdmin/BusinessController.php:285 */
export const update = (): RuleSet => ({
  rules: {
    grant_reason: ['nullable', 'string', 'min:5', 'max:500'],
  },
})

/** SuperAdmin\BusinessController@classify#1 — app/Http/Controllers/SuperAdmin/BusinessController.php:372 */
export const classify = (): RuleSet => ({
  rules: {
    'type': ['required', 'string', 'max:100'],
    'sector_ids': ['required', 'array', 'min:1', 'max:10'],
    'sector_ids.*': ['integer', 'distinct', 'exists:sectors,id'],
  },
  attributes: {
    ar: { type: 'نوع النشاط', sector_ids: 'القطاع' },
    en: { type: 'Business type', sector_ids: 'Sector' },
  },
})

/** SuperAdmin\BusinessController@syncAccount#1 — app/Http/Controllers/SuperAdmin/BusinessController.php:661
 * في المصدر: MerchantAccount::usernameRules، MerchantAccount::messages */
export const syncAccount = (): RuleSet => ({
  rules: {
    login_username: ['nullable', 'string', 'min:3', 'max:40', 'regex:/^[a-z0-9][a-z0-9._-]*$/i'],
    login_password: ['nullable', 'string', 'min:8'],
  },
  messages: {
    ar: {
      'login_username.regex': 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.',
      'login_username.min': 'اسم المستخدم ثلاثة أحرف على الأقل.',
    },
    en: {
      'login_username.regex':
        'The username may contain Latin letters, digits, dots and dashes only.',
      'login_username.min': 'The username must be at least 3 characters.',
    },
  },
  attributes: {
    ar: { login_username: 'اسم المستخدم', login_password: 'كلمة المرور' },
    en: { login_username: 'Username', login_password: 'Password' },
  },
})

/** SuperAdmin\BusinessController@validateAccount#1 — app/Http/Controllers/SuperAdmin/BusinessController.php:718
 * في المصدر: MerchantAccount::usernameRules، MerchantAccount::messages */
export const validateAccount = (): RuleSet => ({
  rules: {
    login_username: ['required', 'string', 'min:3', 'max:40', 'regex:/^[a-z0-9][a-z0-9._-]*$/i'],
    login_password: ['required', 'string', 'min:8'],
  },
  messages: {
    ar: {
      'login_username.regex': 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.',
      'login_username.min': 'اسم المستخدم ثلاثة أحرف على الأقل.',
    },
    en: {
      'login_username.regex':
        'The username may contain Latin letters, digits, dots and dashes only.',
      'login_username.min': 'The username must be at least 3 characters.',
    },
  },
  attributes: {
    ar: { login_username: 'اسم المستخدم', login_password: 'كلمة المرور' },
    en: { login_username: 'Username', login_password: 'Password' },
  },
})

/** SuperAdmin\BusinessController@validateData#1 — app/Http/Controllers/SuperAdmin/BusinessController.php:762
 * في المصدر: $business->plan */
export const validateData = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    type: ['required', 'string', 'max:100'],
    owner_name: ['nullable', 'string', 'max:255'],
    phone: ['nullable', 'string', 'max:50'],
    email: ['nullable', 'email'],
    country: ['nullable', 'string', 'max:100'],
    city: ['nullable', 'string', 'max:100'],
    address: ['nullable', 'string', 'max:255'],
    plan_id: ['nullable', 'integer', 'exists:plans,id'],
    sector_id: ['nullable', 'integer', 'exists:sectors,id'],
    logo: ['nullable', 'image', 'max:2048'],
    remove_logo: ['nullable', 'boolean'],
    status: ['required', 'in:"نشط","منتهي","معطل","بانتظار السداد"'],
    starts_at: ['nullable', 'date'],
    ends_at: ['nullable', 'date'],
    tier: ['nullable', 'in:"gold"'],
    storefront_theme: ['nullable', 'in:"ribbon"'],
    boutiques_enabled: ['nullable', 'boolean'],
    boutique_components_enabled: ['nullable', 'boolean'],
    gift_orders_enabled: ['nullable', 'boolean'],
    order_notes_and_edits_enabled: ['nullable', 'boolean'],
    thermal_delivery_note_enabled: ['nullable', 'boolean'],
    customer_invoice_preparation_enabled: ['nullable', 'boolean'],
  },
})
