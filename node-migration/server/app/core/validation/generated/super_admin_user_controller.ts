/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { PlatformEmailDomain } from '../app_rules.js'
import { Rule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** SuperAdmin\UserController@store#1 — app/Http/Controllers/SuperAdmin/UserController.php:217
 * في المصدر: $this->rules، $request، $this->messages */
export const store = (p: {
  context: 'merchant' | 'platform' | 'trashed-email' | 'platform-trashed-email'
}): RuleSet => {
  switch (p.context) {
    case 'merchant':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            'unique:users,email,NULL,id',
            Rule.when(false, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['required', 'integer', 'exists:businesses,id'],
          password: ['required', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique': 'هذا البريد مستعمل في حساب آخر — اختر غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique': 'This email is used by another account — choose a different one.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'platform':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            'unique:users,email,NULL,id',
            Rule.when(true, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['nullable', 'integer', 'exists:businesses,id'],
          password: ['required', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique': 'هذا البريد مستعمل في حساب آخر — اختر غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique': 'This email is used by another account — choose a different one.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'trashed-email':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            'unique:users,email,NULL,id',
            Rule.when(false, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['required', 'integer', 'exists:businesses,id'],
          password: ['required', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique':
              'هذا البريد يخصّ مستخدمًا محذوفًا — استعِده من مرشّح «المحذوفون» أو اختر بريدًا غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique':
              'This email belongs to a deleted user — restore them from the “Deleted” filter or choose another address.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'platform-trashed-email':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            'unique:users,email,NULL,id',
            Rule.when(true, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['nullable', 'integer', 'exists:businesses,id'],
          password: ['required', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique':
              'هذا البريد يخصّ مستخدمًا محذوفًا — استعِده من مرشّح «المحذوفون» أو اختر بريدًا غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique':
              'This email belongs to a deleted user — restore them from the “Deleted” filter or choose another address.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
  }
}

/** SuperAdmin\UserController@update#1 — app/Http/Controllers/SuperAdmin/UserController.php:252
 * في المصدر: $this->rules، $request، $user، $this->messages */
export const update = (p: {
  context: 'merchant' | 'platform' | 'trashed-email' | 'platform-trashed-email'
  id: Id
}): RuleSet => {
  switch (p.context) {
    case 'merchant':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            `unique:users,email,"${p.id}",id`,
            Rule.when(false, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['required', 'integer', 'exists:businesses,id'],
          password: ['nullable', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique': 'هذا البريد مستعمل في حساب آخر — اختر غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique': 'This email is used by another account — choose a different one.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'platform':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            `unique:users,email,"${p.id}",id`,
            Rule.when(true, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['nullable', 'integer', 'exists:businesses,id'],
          password: ['nullable', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique': 'هذا البريد مستعمل في حساب آخر — اختر غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique': 'This email is used by another account — choose a different one.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'trashed-email':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            `unique:users,email,"${p.id}",id`,
            Rule.when(false, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['required', 'integer', 'exists:businesses,id'],
          password: ['nullable', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique':
              'هذا البريد يخصّ مستخدمًا محذوفًا — استعِده من مرشّح «المحذوفون» أو اختر بريدًا غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique':
              'This email belongs to a deleted user — restore them from the “Deleted” filter or choose another address.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
    case 'platform-trashed-email':
      return {
        rules: {
          name: ['required', 'string', 'max:255'],
          email: [
            'required',
            'email',
            `unique:users,email,"${p.id}",id`,
            Rule.when(true, [new PlatformEmailDomain()]),
          ],
          phone: ['nullable', 'string', 'max:50'],
          role: [
            'required',
            'in:"super_admin","platform_sales","admin","manager","accountant","inventory","sales","delivery","cashier"',
          ],
          business_id: ['nullable', 'integer', 'exists:businesses,id'],
          password: ['nullable', 'string', 'min:8'],
        },
        messages: {
          ar: {
            'email.unique':
              'هذا البريد يخصّ مستخدمًا محذوفًا — استعِده من مرشّح «المحذوفون» أو اختر بريدًا غيره.',
            'role.in': 'هذا الدور غير معروف في النظام.',
            'business_id.required': 'اختر النشاط التجاري — بلا نشاط يدخل الحساب إلى نظام فارغ.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
          },
          en: {
            'email.unique':
              'This email belongs to a deleted user — restore them from the “Deleted” filter or choose another address.',
            'role.in': 'This role is not known to the system.',
            'business_id.required':
              'Choose the business — without one the account lands in an empty system.',
            'password.min': 'Password must be at least 8 characters.',
          },
        },
      }
  }
}
