/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { addDays, type RuleSet } from '../rule_set.js'

/** Support\Store\WebCheckout@validated#1 — app/Support/Store/WebCheckout.php:1341
 * في المصدر: $rules، $phoneWhy، EnglishCheckout::messages، NotesAndEdits::checkoutMessages */
export const validated = (p: { context: 'default' | 'all-required' | 'all-off' | 'english' | 'settling'; today: string }): RuleSet => {
  switch (p.context) {
    case 'default': return {
      rules: {
        name: ['required', 'string', 'max:120'],
        phone: ['required', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        fulfil: ['required', 'in:pickup,delivery'],
        area: ['nullable', 'string', 'max:120'],
        address: ['nullable', 'string', 'max:500'],
        date: ['required', 'date', 'after_or_equal:today', `before_or_equal:${addDays(p.today, 60)}`],
        slot: ['nullable', 'string', 'max:60'],
        card: ['nullable', 'string', 'max:500'],
        pay: ['required', 'in:cod'],
        pickup_branch: ['nullable', 'integer', 'min:1'],
        recipient_name: ['nullable', 'string', 'max:120'],
        recipient_phone: ['nullable', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        agreed_total: ['nullable', 'numeric', 'min:0'],
        gift_card: ['nullable', 'boolean'],
        card_align: ['nullable', 'in:right,center,left'],
        card_file: ['nullable', 'string', 'max:64'],
        card_file_name: ['nullable', 'string', 'max:160'],
      },
      messages: {
        ar: { 'name.required': 'اكتب اسمك.', 'phone.required': 'اكتب رقم هاتفك.', 'phone.regex': 'رقم الهاتف العُماني يجب أن يتكون من 8 أرقام.', 'date.required': 'اختر موعد التسليم.', 'date.after_or_equal': 'الموعد لا يكون في الماضي.', 'pay.in': 'اختر وسيلة الدفع.', 'name.regex': 'اكتب الاسم بالإنجليزية فقط.', 'recipient_name.regex': 'اكتب اسم المستلم بالإنجليزية فقط.', 'address.regex': 'اكتب العنوان بالإنجليزية فقط.', 'notes.not_regex': 'يرجى كتابة الملاحظة باللغة الإنجليزية فقط.', 'notes.max': 'ملاحظات الطلب أطول من 1000 حرفًا.' },
        en: { 'name.required': 'Enter your name.', 'phone.required': 'Enter your phone number.', 'phone.regex': 'Omani phone numbers must contain exactly 8 digits.', 'date.required': 'Choose a delivery date.', 'date.after_or_equal': 'The date cannot be in the past.', 'pay.in': 'Choose a payment method.', 'name.regex': 'Write the name in English only.', 'recipient_name.regex': 'Write the recipient\'s name in English only.', 'address.regex': 'Write the address in English only.', 'notes.not_regex': 'Please enter your note in English only.', 'notes.max': 'The order notes are longer than 1000 characters.' },
      },
    }
    case 'all-required': return {
      rules: {
        name: ['required', 'string', 'max:120'],
        phone: ['required', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        fulfil: ['required', 'in:pickup,delivery'],
        area: ['nullable', 'string', 'max:120'],
        address: ['nullable', 'string', 'max:500'],
        date: ['required', 'date', 'after_or_equal:today', `before_or_equal:${addDays(p.today, 60)}`],
        slot: ['required', 'string', 'max:60'],
        card: ['nullable', 'string', 'max:500'],
        pay: ['required', 'in:cod'],
        pickup_branch: ['nullable', 'integer', 'min:1'],
        recipient_name: ['required', 'string', 'max:120'],
        recipient_phone: ['required', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        agreed_total: ['nullable', 'numeric', 'min:0'],
        gift_card: ['nullable', 'boolean'],
        card_align: ['nullable', 'in:right,center,left'],
        card_file: ['nullable', 'string', 'max:64'],
        card_file_name: ['nullable', 'string', 'max:160'],
      },
      messages: {
        ar: { 'name.required': 'اكتب اسمك.', 'phone.required': 'اكتب رقم هاتفك.', 'phone.regex': 'رقم الهاتف العُماني يجب أن يتكون من 8 أرقام.', 'date.required': 'اختر موعد التسليم.', 'date.after_or_equal': 'الموعد لا يكون في الماضي.', 'pay.in': 'اختر وسيلة الدفع.', 'name.regex': 'اكتب الاسم بالإنجليزية فقط.', 'recipient_name.regex': 'اكتب اسم المستلم بالإنجليزية فقط.', 'address.regex': 'اكتب العنوان بالإنجليزية فقط.', 'notes.not_regex': 'يرجى كتابة الملاحظة باللغة الإنجليزية فقط.', 'notes.max': 'ملاحظات الطلب أطول من 1000 حرفًا.' },
        en: { 'name.required': 'Enter your name.', 'phone.required': 'Enter your phone number.', 'phone.regex': 'Omani phone numbers must contain exactly 8 digits.', 'date.required': 'Choose a delivery date.', 'date.after_or_equal': 'The date cannot be in the past.', 'pay.in': 'Choose a payment method.', 'name.regex': 'Write the name in English only.', 'recipient_name.regex': 'Write the recipient\'s name in English only.', 'address.regex': 'Write the address in English only.', 'notes.not_regex': 'Please enter your note in English only.', 'notes.max': 'The order notes are longer than 1000 characters.' },
      },
    }
    case 'all-off': return {
      rules: {
        name: ['required', 'string', 'max:120'],
        phone: ['required', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        fulfil: ['required', 'in:pickup,delivery'],
        card: ['nullable', 'string', 'max:500'],
        pay: ['required', 'in:cod'],
        pickup_branch: ['nullable', 'integer', 'min:1'],
        agreed_total: ['nullable', 'numeric', 'min:0'],
        gift_card: ['nullable', 'boolean'],
        card_align: ['nullable', 'in:right,center,left'],
        card_file: ['nullable', 'string', 'max:64'],
        card_file_name: ['nullable', 'string', 'max:160'],
      },
      messages: {
        ar: { 'name.required': 'اكتب اسمك.', 'phone.required': 'اكتب رقم هاتفك.', 'phone.regex': 'رقم الهاتف العُماني يجب أن يتكون من 8 أرقام.', 'date.required': 'اختر موعد التسليم.', 'date.after_or_equal': 'الموعد لا يكون في الماضي.', 'pay.in': 'اختر وسيلة الدفع.', 'name.regex': 'اكتب الاسم بالإنجليزية فقط.', 'recipient_name.regex': 'اكتب اسم المستلم بالإنجليزية فقط.', 'address.regex': 'اكتب العنوان بالإنجليزية فقط.', 'notes.not_regex': 'يرجى كتابة الملاحظة باللغة الإنجليزية فقط.', 'notes.max': 'ملاحظات الطلب أطول من 1000 حرفًا.' },
        en: { 'name.required': 'Enter your name.', 'phone.required': 'Enter your phone number.', 'phone.regex': 'Omani phone numbers must contain exactly 8 digits.', 'date.required': 'Choose a delivery date.', 'date.after_or_equal': 'The date cannot be in the past.', 'pay.in': 'Choose a payment method.', 'name.regex': 'Write the name in English only.', 'recipient_name.regex': 'Write the recipient\'s name in English only.', 'address.regex': 'Write the address in English only.', 'notes.not_regex': 'Please enter your note in English only.', 'notes.max': 'The order notes are longer than 1000 characters.' },
      },
    }
    case 'english': return {
      rules: {
        name: ['required', 'string', 'max:120', 'regex:/^[A-Za-z .\'’\\-]+$/u'],
        phone: ['required', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        fulfil: ['required', 'in:pickup,delivery'],
        card: ['nullable', 'string', 'max:500'],
        pay: ['required', 'in:cod'],
        pickup_branch: ['nullable', 'integer', 'min:1'],
        agreed_total: ['nullable', 'numeric', 'min:0'],
        gift_card: ['nullable', 'boolean'],
        card_align: ['nullable', 'in:right,center,left'],
        card_file: ['nullable', 'string', 'max:64'],
        card_file_name: ['nullable', 'string', 'max:160'],
      },
      messages: {
        ar: { 'name.required': 'اكتب اسمك.', 'phone.required': 'اكتب رقم هاتفك.', 'phone.regex': 'رقم الهاتف العُماني يجب أن يتكون من 8 أرقام.', 'date.required': 'اختر موعد التسليم.', 'date.after_or_equal': 'الموعد لا يكون في الماضي.', 'pay.in': 'اختر وسيلة الدفع.', 'name.regex': 'اكتب الاسم بالإنجليزية فقط.', 'recipient_name.regex': 'اكتب اسم المستلم بالإنجليزية فقط.', 'address.regex': 'اكتب العنوان بالإنجليزية فقط.', 'notes.not_regex': 'يرجى كتابة الملاحظة باللغة الإنجليزية فقط.', 'notes.max': 'ملاحظات الطلب أطول من 1000 حرفًا.' },
        en: { 'name.required': 'Enter your name.', 'phone.required': 'Enter your phone number.', 'phone.regex': 'Omani phone numbers must contain exactly 8 digits.', 'date.required': 'Choose a delivery date.', 'date.after_or_equal': 'The date cannot be in the past.', 'pay.in': 'Choose a payment method.', 'name.regex': 'Write the name in English only.', 'recipient_name.regex': 'Write the recipient\'s name in English only.', 'address.regex': 'Write the address in English only.', 'notes.not_regex': 'Please enter your note in English only.', 'notes.max': 'The order notes are longer than 1000 characters.' },
      },
    }
    case 'settling': return {
      rules: {
        name: ['required', 'string', 'max:120', 'regex:/^[A-Za-z .\'’\\-]+$/u'],
        phone: ['required', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
        fulfil: ['required', 'in:pickup,delivery'],
        date: ['nullable', 'date'],
        slot: ['nullable', 'string', 'max:60'],
        card: ['nullable', 'string', 'max:500'],
        pay: ['required', 'in:cod'],
        pickup_branch: ['nullable', 'integer', 'min:1'],
        agreed_total: ['nullable', 'numeric', 'min:0'],
        gift_card: ['nullable', 'boolean'],
        card_align: ['nullable', 'in:right,center,left'],
        card_file: ['nullable', 'string', 'max:64'],
        card_file_name: ['nullable', 'string', 'max:160'],
      },
      messages: {
        ar: { 'name.required': 'اكتب اسمك.', 'phone.required': 'اكتب رقم هاتفك.', 'phone.regex': 'رقم الهاتف غير صحيح.', 'date.required': 'اختر موعد التسليم.', 'date.after_or_equal': 'الموعد لا يكون في الماضي.', 'pay.in': 'اختر وسيلة الدفع.', 'name.regex': 'اكتب الاسم بالإنجليزية فقط.', 'recipient_name.regex': 'اكتب اسم المستلم بالإنجليزية فقط.', 'address.regex': 'اكتب العنوان بالإنجليزية فقط.', 'notes.not_regex': 'يرجى كتابة الملاحظة باللغة الإنجليزية فقط.', 'notes.max': 'ملاحظات الطلب أطول من 1000 حرفًا.' },
        en: { 'name.required': 'Enter your name.', 'phone.required': 'Enter your phone number.', 'phone.regex': 'Invalid phone number.', 'date.required': 'Choose a delivery date.', 'date.after_or_equal': 'The date cannot be in the past.', 'pay.in': 'Choose a payment method.', 'name.regex': 'Write the name in English only.', 'recipient_name.regex': 'Write the recipient\'s name in English only.', 'address.regex': 'Write the address in English only.', 'notes.not_regex': 'Please enter your note in English only.', 'notes.max': 'The order notes are longer than 1000 characters.' },
      },
    }
  }
}
