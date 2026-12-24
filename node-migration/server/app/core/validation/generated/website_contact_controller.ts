/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** WebsiteContactController@store#1 — app/Http/Controllers/WebsiteContactController.php:68 */
export const store = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'min:2', 'max:150'],
    business_name: ['required', 'string', 'min:2', 'max:150'],
    phone: ['required', 'string', 'max:40'],
    email: ['required', 'string', 'max:190', 'email:rfc'],
    activity_type: [
      'required',
      'string',
      'in:"retail","ecommerce","services","subscriptions","other"',
    ],
    message: ['required', 'string', 'min:5', 'max:3000'],
    locale: ['required', 'string', 'in:"ar","en"'],
  },
  attributes: {
    ar: {
      name: 'الاسم',
      business_name: 'اسم النشاط',
      phone: 'رقم الهاتف',
      email: 'البريد الإلكتروني',
      activity_type: 'نوع النشاط',
      message: 'الرسالة',
      locale: 'اللغة',
    },
    en: {
      name: 'Name',
      business_name: 'Business name',
      phone: 'Phone number',
      email: 'Email',
      activity_type: 'Business type',
      message: 'Message',
      locale: 'Language',
    },
  },
})
