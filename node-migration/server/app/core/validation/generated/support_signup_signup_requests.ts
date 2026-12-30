/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Support\Signup\SignupRequests@clean#1 — app/Support/Signup/SignupRequests.php:181
 * في المصدر: self::rules */
export const clean = (): RuleSet => ({
  rules: {
    'business': ['nullable', 'array'],
    'business.name': ['nullable', 'string', 'max:150'],
    'business.type': ['nullable', 'string', 'max:100'],
    'business.sector_id': ['nullable', 'integer', 'exists:sectors,id'],
    'business.sector_ids': ['nullable', 'array', 'max:10'],
    'business.sector_ids.*': ['integer', 'distinct', 'exists:sectors,id'],
    'business.name_en': ['nullable', 'string', 'max:150'],
    'business.phone': ['nullable', 'string', 'max:50'],
    'business.currency': [
      'nullable',
      'in:"OMR","AED","SAR","KWD","BHD","QAR","JOD","EGP","USD","EUR","GBP"',
    ],
    'business.cr': ['nullable', 'string', 'max:60'],
    'business.vat_number': ['nullable', 'string', 'max:60'],
    'business.country': ['nullable', 'string', 'max:100'],
    'business.city': ['nullable', 'string', 'max:100'],
    'business.address': ['nullable', 'string', 'max:255'],
    'owner': ['nullable', 'array'],
    'owner.name': ['nullable', 'string', 'max:150'],
    'owner.phone': ['nullable', 'string', 'max:50'],
    'owner.email': ['nullable', 'email', 'max:150'],
    'owner.login_username': ['nullable', 'string', 'max:60'],
    'subscription': ['nullable', 'array'],
    'subscription.mode': ['nullable', 'in:"trial","paid","grant"'],
    'subscription.plan_id': ['nullable', 'integer', 'exists:plans,id'],
    'subscription.cycle': ['nullable', 'in:"monthly","semiannual","yearly"'],
    'subscription.grant_until': ['nullable', 'date', 'after_or_equal:today'],
    'subscription.grant_reason': ['nullable', 'string', 'max:255'],
    'subscription.grant_paid_cycle': ['nullable', 'boolean'],
    'agreement': ['nullable', 'array'],
    'agreement.custom': ['nullable', 'boolean'],
    'agreement.reason': ['nullable', 'string', 'max:255'],
    'agreement.internal_notes': ['nullable', 'string', 'max:2000'],
    'agreement.features': ['nullable', 'array'],
    'agreement.limits': ['nullable', 'array'],
    'pricing': ['nullable', 'array'],
    'pricing.plan_price': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'pricing.final_price': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'pricing.setup_fee': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'pricing.renewal_price': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'pricing.custom_lines': ['nullable', 'array', 'max:10'],
    'pricing.custom_lines.*': ['array'],
    'pricing.custom_lines.*.name': ['required', 'string', 'min:2', 'max:120'],
    'pricing.custom_lines.*.quantity': ['required', 'integer', 'min:1', 'max:999'],
    'pricing.custom_lines.*.unit': ['required', 'numeric', 'min:0', 'max:1000000', 'decimal:0,3'],
    'pricing.custom_lines.*.recurring': ['nullable', 'boolean'],
    'pricing.discount': ['nullable', 'array'],
    'pricing.discount.type': ['nullable', 'in:"fixed","percent"'],
    'pricing.discount.value': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'addons': ['nullable', 'array', 'max:20'],
    'addons.*.addon_id': ['required', 'integer', 'exists:subscription_addons,id'],
    'addons.*.quantity': ['nullable', 'integer', 'min:1', 'max:50'],
    'addons.*.unit_price': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'addons.*.setup_fee': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'addons.*.usage_fee': ['nullable', 'numeric', 'min:0', 'max:1000000'],
    'addons.*.usage_unit': ['nullable', 'string', 'max:60'],
    'document': ['nullable', 'array'],
    'document.valid_days': ['nullable', 'integer', 'min:1', 'max:90'],
    'document.public_notes': ['nullable', 'string', 'max:2000'],
    'document.payment_method': ['nullable', 'string', 'max:40'],
    'interests': ['nullable', 'array'],
    'interests.addons': ['nullable', 'array', 'max:40'],
    'interests.addons.*': ['integer', 'distinct', 'exists:subscription_addons,id'],
    'interests.features': ['nullable', 'array', 'max:40'],
    'interests.features.*': [
      'string',
      'in:"reports_advanced","custom_permissions","loyalty","whatsapp","website","marketing_tools","integrations","enterprise_transfers","enterprise_replenishment","enterprise_branch_analytics","enterprise_weekly_report","enterprise_alerts","pos","module_preparation","module_purchases","module_finance","module_payroll","module_reports"',
    ],
    'interests.note': ['nullable', 'string', 'max:500'],
  },
})

/** Support\Signup\SignupRequests@create#1 — app/Support/Signup/SignupRequests.php:665
 * في المصدر: MerchantAccount::usernameRules، MerchantAccount::messages */
export const create = (): RuleSet => ({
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
})
