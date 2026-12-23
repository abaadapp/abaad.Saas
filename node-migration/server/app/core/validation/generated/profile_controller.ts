/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { PlatformEmailDomain } from '../app_rules.js'
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** ProfileController@update#1 — app/Http/Controllers/ProfileController.php:59 */
export const update = (): RuleSet => ({
  rules: {
    phone: ['nullable', 'string', 'max:50'],
    avatar: ['nullable', 'image', 'max:2048'],
  },
})

/** ProfileController@update#2 — app/Http/Controllers/ProfileController.php:75
 * في المصدر: $user->id، $user->usesCrm، $request->input، $user->email */
export const update2 = (p: { context: 'merchant' | 'platform-new-email'; userId: Id }): RuleSet => {
  switch (p.context) {
    case 'merchant':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            `unique:users,email,"${p.userId}",id`,
            Rule.when(false, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          avatar: ['nullable', 'image', 'max:2048'],
          current_password: ['nullable', 'required_with:password', 'current_password'],
          password: [
            'nullable',
            'confirmed',
            'string',
            'min:8',
            'max:72',
            'regex:/[A-Za-z]/',
            'regex:/[0-9]/',
          ],
        },
        messages: {
          ar: {
            'current_password.current_password': 'كلمة المرور الحالية غير صحيحة.',
            'email.unique': 'هذا البريد مستعمل في حساب آخر — اختر غيره.',
            'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'current_password.current_password': 'The current password is incorrect.',
            'email.unique': 'This email is used by another account — choose a different one.',
            'password.regex': 'The password needs at least one letter and one number.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'platform-new-email':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            `unique:users,email,"${p.userId}",id`,
            Rule.when(true, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          avatar: ['nullable', 'image', 'max:2048'],
          current_password: ['nullable', 'required_with:password', 'current_password'],
          password: [
            'nullable',
            'confirmed',
            'string',
            'min:8',
            'max:72',
            'regex:/[A-Za-z]/',
            'regex:/[0-9]/',
          ],
        },
        messages: {
          ar: {
            'current_password.current_password': 'كلمة المرور الحالية غير صحيحة.',
            'email.unique': 'هذا البريد مستعمل في حساب آخر — اختر غيره.',
            'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'current_password.current_password': 'The current password is incorrect.',
            'email.unique': 'This email is used by another account — choose a different one.',
            'password.regex': 'The password needs at least one letter and one number.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
  }
}
