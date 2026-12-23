/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Auth\RegisterController@store#1 — app/Http/Controllers/Auth/RegisterController.php:98 */
export const store = (): RuleSet => ({
  rules: {
    name: ['required', 'string', 'min:2', 'max:80'],
    phone: ['required', 'string', 'min:7', 'max:20'],
    type: [
      'required',
      'in:"محل ورود","مطعم","كافيه","بقالة","صيدلية","متجر ملابس","مواد كيميائية"',
    ],
    shop: ['required', 'string', 'min:2', 'max:80'],
    team_size: ['nullable', 'in:"أنا فقط","2–5 موظفين","6–10 موظفين","أكثر من 10 موظفين"'],
    address: ['nullable', 'string', 'max:180'],
    email: ['required', 'email:rfc', 'max:120', 'unique:users,email'],
    password: ['required', 'string', 'min:8', 'max:72', 'regex:/[A-Za-z]/', 'regex:/[0-9]/'],
  },
  messages: {
    ar: {
      'email.unique': 'هذا البريد مسجَّل من قبل — سجّل الدخول به.',
      'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
      'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
    },
    en: {
      'email.unique': 'This email is already registered — sign in with it.',
      'password.regex': 'The password needs at least one letter and one number.',
      'password.min': 'Password must be at least 8 characters.',
    },
  },
})
