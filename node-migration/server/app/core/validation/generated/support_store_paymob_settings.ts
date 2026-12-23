/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Support\Store\PaymobSettings@save#1 — app/Support/Store/PaymobSettings.php:155 */
export const save = (): RuleSet => ({
  rules: {
    active: ['sometimes', 'boolean'],
    public_key: ['nullable', 'string', 'max:255'],
    card_integration_id: ['nullable', 'regex:/^[0-9]{1,32}$/'],
    omannet_integration_id: [
      'nullable',
      'regex:/^[0-9]{1,32}$/',
      'not_regex:/^0+$/',
      'different:card_integration_id',
    ],
    apple_pay_integration_id: [
      'nullable',
      'regex:/^[0-9]{1,32}$/',
      'different:card_integration_id',
      'different:omannet_integration_id',
    ],
    secret_key: ['nullable', 'string', 'max:255'],
    hmac_secret: ['nullable', 'string', 'max:255'],
    api_key: ['nullable', 'string', 'max:2000'],
    mode: ['nullable', 'in:test,live'],
  },
  messages: {
    ar: {
      'card_integration_id.regex': 'رقم تكامل البطاقة أرقامٌ فقط — كما يظهر في لوحة Paymob.',
      'omannet_integration_id.regex': 'رقم تكامل OmanNet أرقامٌ فقط — كما يظهر في لوحة Paymob.',
      'omannet_integration_id.not_regex':
        'رقم تكامل OmanNet لا يكون صفرًا — انسخه كما يظهر في لوحة Paymob.',
      'omannet_integration_id.different':
        'رقم تكامل OmanNet غيرُ رقم تكامل البطاقة — لكلٍّ منهما رقمُه في لوحة Paymob.',
      'apple_pay_integration_id.regex': 'رقم تكامل Apple Pay أرقامٌ فقط — كما يظهر في لوحة Paymob.',
      'apple_pay_integration_id.different':
        'رقم تكامل Apple Pay غيرُ رقمَي البطاقة وOmanNet — لكلٍّ منها رقمُه في لوحة Paymob.',
    },
    en: {
      'card_integration_id.regex':
        'The Card Integration ID is digits only — as shown in your Paymob dashboard.',
      'omannet_integration_id.regex':
        'The OmanNet Integration ID is digits only — as shown in your Paymob dashboard.',
      'omannet_integration_id.not_regex':
        'The OmanNet Integration ID cannot be zero — copy it as shown in your Paymob dashboard.',
      'omannet_integration_id.different':
        'The OmanNet Integration ID must differ from the card Integration ID — each has its own ID in Paymob.',
      'apple_pay_integration_id.regex':
        'The Apple Pay Integration ID is digits only — as shown in your Paymob dashboard.',
      'apple_pay_integration_id.different':
        'The Apple Pay Integration ID must differ from the card and OmanNet IDs — each has its own ID in Paymob.',
    },
  },
  attributes: {
    ar: {
      public_key: 'المفتاح العامّ',
      card_integration_id: 'رقم تكامل البطاقة',
      omannet_integration_id: 'رقم تكامل OmanNet',
      apple_pay_integration_id: 'رقم تكامل Apple Pay',
      secret_key: 'المفتاح السرّي',
      hmac_secret: 'سرّ التوقيع',
      api_key: 'مفتاح API',
      mode: 'بيئة الحساب',
    },
    en: {
      public_key: 'Public key',
      card_integration_id: 'Card integration ID',
      omannet_integration_id: 'OmanNet Integration ID',
      apple_pay_integration_id: 'Apple Pay Integration ID',
      secret_key: 'Secret key',
      hmac_secret: 'HMAC secret',
      api_key: 'API key',
      mode: 'Account environment',
    },
  },
})
