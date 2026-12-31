// حُرّر بيدٍ لقسم «صفحة الروابط» (bio) على Node وحده: لا يُعاد توليدُه، فتُمحى (.claude/rules/node.md)
/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\EmployeeController@store#1 — app/Http/Controllers/Admin/EmployeeController.php:36
 * في المصدر: MerchantAccount::usernameRules، $request->filled، $request->boolean، Permissions::sections، Permissions::actions، MerchantAccount::messages */
export const store = (p: { context: 'no-hire-date' | 'hire-date' }): RuleSet => {
  switch (p.context) {
    case 'no-hire-date':
      return {
        rules: {
          'name': ['required', 'string', 'max:255'],
          'login_username': [
            'required',
            'string',
            'min:3',
            'max:40',
            'regex:/^[a-z0-9][a-z0-9._-]*$/i',
          ],
          'phone': ['nullable', 'string', 'max:50'],
          'job_title': ['required', 'string', 'max:100'],
          'branch': ['nullable', 'string', 'max:100'],
          'branches': ['nullable', 'array'],
          'branches.*': ['integer'],
          'password': [
            'nullable',
            'string',
            'min:8',
            'max:72',
            'regex:/[A-Za-z]/',
            'regex:/[0-9]/',
          ],
          'basic_salary': ['nullable', 'numeric', 'min:0'],
          'allowances': ['nullable', 'numeric', 'min:0'],
          'hired_on': ['nullable', 'date'],
          'left_on': ['nullable', 'date'],
          'covered_by_art61': ['sometimes', 'boolean'],
          'social_protection_covered': ['sometimes', 'boolean'],
          'permissions': ['required_if_accepted:manual_permissions', 'array'],
          'permissions.*': [
            'string',
            'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","bio","integrations","suppliers","purchases","employees","pos","reports","preparation","order.edit","website.configure","bio.configure","order.websiteNotify","preparation.cancel","customerInvoice.preparation.edit","pos.movement","credit.override","customer.block_override","receipt.view","receipt.create","receipt.approve","receipt.reject","invoice.view","invoice.create","invoice.approve","invoice.reject","invoice.override","invoice.pay","payroll.view","payroll.approve","payroll.pay","business.export","customerInvoice.issue","customerInvoice.cancel","customerInvoice.editDraft","customerInvoice.editIssued","customerInvoice.editPaid","customerInvoice.correctPeriod","customerInvoice.history","financialCorrection.approve","customerCreditNote.create","customerCreditNote.link","customerPoints.adjust","accountingPolicy.toggle","boutique.movements","boutique.invoiceMoney","boutique.holds","boutique.agreements","customerPayment.create","customerPayment.cancel","paymentLink.create","attachment.view","transfer.view","transfer.viewAll","transfer.create","transfer.approve","transfer.dispatch","transfer.receive","transfer.resolve","supply.create","journal.reverse","books.close","bank.reconcile","paymob.settle","expense.delete","purchase.delete","stock.adjust","stock.count","stock.countApprove","boutique.view","boutique.manage","boutique.terms","boutique.products","boutique.dues","boutique.settle","boutique.pay","boutique.returns","receivables.uncollected.view"',
          ],
        },
        messages: {
          ar: {
            'permissions.required_if_accepted': 'حدّد صلاحيات الموظف — قسمٌ واحد على الأقل.',
            'login_username.required': 'اسم المستخدم مطلوب — وبه يدخل الموظف إلى النظام.',
            'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
            'login_username.regex': 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.',
            'login_username.min': 'اسم المستخدم ثلاثة أحرف على الأقل.',
          },
          en: {
            'permissions.required_if_accepted': 'Select at least one permission for this employee.',
            'login_username.required': 'A username is required — the employee signs in with it.',
            'password.regex': 'The password needs at least one letter and one number.',
            'password.min': 'Password must be at least 8 characters.',
            'login_username.regex':
              'The username may contain Latin letters, digits, dots and dashes only.',
            'login_username.min': 'The username must be at least 3 characters.',
          },
        },
      }
    case 'hire-date':
      return {
        rules: {
          'name': ['required', 'string', 'max:255'],
          'login_username': [
            'required',
            'string',
            'min:3',
            'max:40',
            'regex:/^[a-z0-9][a-z0-9._-]*$/i',
          ],
          'phone': ['nullable', 'string', 'max:50'],
          'job_title': ['required', 'string', 'max:100'],
          'branch': ['nullable', 'string', 'max:100'],
          'branches': ['nullable', 'array'],
          'branches.*': ['integer'],
          'password': [
            'nullable',
            'string',
            'min:8',
            'max:72',
            'regex:/[A-Za-z]/',
            'regex:/[0-9]/',
          ],
          'basic_salary': ['nullable', 'numeric', 'min:0'],
          'allowances': ['nullable', 'numeric', 'min:0'],
          'hired_on': ['nullable', 'date'],
          'left_on': ['nullable', 'date', 'after_or_equal:hired_on'],
          'covered_by_art61': ['sometimes', 'boolean'],
          'social_protection_covered': ['sometimes', 'boolean'],
          'permissions': ['required_if_accepted:manual_permissions', 'array'],
          'permissions.*': [
            'string',
            'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","bio","integrations","suppliers","purchases","employees","pos","reports","preparation","order.edit","website.configure","bio.configure","order.websiteNotify","preparation.cancel","customerInvoice.preparation.edit","pos.movement","credit.override","customer.block_override","receipt.view","receipt.create","receipt.approve","receipt.reject","invoice.view","invoice.create","invoice.approve","invoice.reject","invoice.override","invoice.pay","payroll.view","payroll.approve","payroll.pay","business.export","customerInvoice.issue","customerInvoice.cancel","customerInvoice.editDraft","customerInvoice.editIssued","customerInvoice.editPaid","customerInvoice.correctPeriod","customerInvoice.history","financialCorrection.approve","customerCreditNote.create","customerCreditNote.link","customerPoints.adjust","accountingPolicy.toggle","boutique.movements","boutique.invoiceMoney","boutique.holds","boutique.agreements","customerPayment.create","customerPayment.cancel","paymentLink.create","attachment.view","transfer.view","transfer.viewAll","transfer.create","transfer.approve","transfer.dispatch","transfer.receive","transfer.resolve","supply.create","journal.reverse","books.close","bank.reconcile","paymob.settle","expense.delete","purchase.delete","stock.adjust","stock.count","stock.countApprove","boutique.view","boutique.manage","boutique.terms","boutique.products","boutique.dues","boutique.settle","boutique.pay","boutique.returns","receivables.uncollected.view"',
          ],
        },
        messages: {
          ar: {
            'permissions.required_if_accepted': 'حدّد صلاحيات الموظف — قسمٌ واحد على الأقل.',
            'login_username.required': 'اسم المستخدم مطلوب — وبه يدخل الموظف إلى النظام.',
            'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
            'login_username.regex': 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.',
            'login_username.min': 'اسم المستخدم ثلاثة أحرف على الأقل.',
          },
          en: {
            'permissions.required_if_accepted': 'Select at least one permission for this employee.',
            'login_username.required': 'A username is required — the employee signs in with it.',
            'password.regex': 'The password needs at least one letter and one number.',
            'password.min': 'Password must be at least 8 characters.',
            'login_username.regex':
              'The username may contain Latin letters, digits, dots and dashes only.',
            'login_username.min': 'The username must be at least 3 characters.',
          },
        },
      }
  }
}

/** Admin\EmployeeController@update#1 — app/Http/Controllers/Admin/EmployeeController.php:646
 * في المصدر: MerchantAccount::usernameRules، $request->filled، $request->boolean، Permissions::sections، Permissions::actions، MerchantAccount::messages */
export const update = (p: { context: 'no-hire-date' | 'hire-date' }): RuleSet => {
  switch (p.context) {
    case 'no-hire-date':
      return {
        rules: {
          'name': ['required', 'string', 'max:255'],
          'login_username': [
            'nullable',
            'string',
            'min:3',
            'max:40',
            'regex:/^[a-z0-9][a-z0-9._-]*$/i',
          ],
          'phone': ['nullable', 'string', 'max:50'],
          'job_title': ['required', 'string', 'max:100'],
          'branch': ['nullable', 'string', 'max:100'],
          'branches': ['nullable', 'array'],
          'branches.*': ['integer'],
          'password': [
            'nullable',
            'string',
            'min:8',
            'max:72',
            'regex:/[A-Za-z]/',
            'regex:/[0-9]/',
          ],
          'status': ['nullable', 'boolean'],
          'monthly_target': ['nullable', 'numeric', 'min:0'],
          'basic_salary': ['nullable', 'numeric', 'min:0'],
          'allowances': ['nullable', 'numeric', 'min:0'],
          'hired_on': ['nullable', 'date'],
          'left_on': ['nullable', 'date'],
          'covered_by_art61': ['sometimes', 'boolean'],
          'social_protection_covered': ['sometimes', 'boolean'],
          'permissions': ['required_if_accepted:manual_permissions', 'array'],
          'permissions.*': [
            'string',
            'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","bio","integrations","suppliers","purchases","employees","pos","reports","preparation","order.edit","website.configure","bio.configure","order.websiteNotify","preparation.cancel","customerInvoice.preparation.edit","pos.movement","credit.override","customer.block_override","receipt.view","receipt.create","receipt.approve","receipt.reject","invoice.view","invoice.create","invoice.approve","invoice.reject","invoice.override","invoice.pay","payroll.view","payroll.approve","payroll.pay","business.export","customerInvoice.issue","customerInvoice.cancel","customerInvoice.editDraft","customerInvoice.editIssued","customerInvoice.editPaid","customerInvoice.correctPeriod","customerInvoice.history","financialCorrection.approve","customerCreditNote.create","customerCreditNote.link","customerPoints.adjust","accountingPolicy.toggle","boutique.movements","boutique.invoiceMoney","boutique.holds","boutique.agreements","customerPayment.create","customerPayment.cancel","paymentLink.create","attachment.view","transfer.view","transfer.viewAll","transfer.create","transfer.approve","transfer.dispatch","transfer.receive","transfer.resolve","supply.create","journal.reverse","books.close","bank.reconcile","paymob.settle","expense.delete","purchase.delete","stock.adjust","stock.count","stock.countApprove","boutique.view","boutique.manage","boutique.terms","boutique.products","boutique.dues","boutique.settle","boutique.pay","boutique.returns","receivables.uncollected.view"',
          ],
        },
        messages: {
          ar: {
            'permissions.required_if_accepted': 'حدّد صلاحيات الموظف — قسمٌ واحد على الأقل.',
            'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
            'login_username.regex': 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.',
            'login_username.min': 'اسم المستخدم ثلاثة أحرف على الأقل.',
          },
          en: {
            'permissions.required_if_accepted': 'Select at least one permission for this employee.',
            'password.regex': 'The password needs at least one letter and one number.',
            'password.min': 'Password must be at least 8 characters.',
            'login_username.regex':
              'The username may contain Latin letters, digits, dots and dashes only.',
            'login_username.min': 'The username must be at least 3 characters.',
          },
        },
      }
    case 'hire-date':
      return {
        rules: {
          'name': ['required', 'string', 'max:255'],
          'login_username': [
            'nullable',
            'string',
            'min:3',
            'max:40',
            'regex:/^[a-z0-9][a-z0-9._-]*$/i',
          ],
          'phone': ['nullable', 'string', 'max:50'],
          'job_title': ['required', 'string', 'max:100'],
          'branch': ['nullable', 'string', 'max:100'],
          'branches': ['nullable', 'array'],
          'branches.*': ['integer'],
          'password': [
            'nullable',
            'string',
            'min:8',
            'max:72',
            'regex:/[A-Za-z]/',
            'regex:/[0-9]/',
          ],
          'status': ['nullable', 'boolean'],
          'monthly_target': ['nullable', 'numeric', 'min:0'],
          'basic_salary': ['nullable', 'numeric', 'min:0'],
          'allowances': ['nullable', 'numeric', 'min:0'],
          'hired_on': ['nullable', 'date'],
          'left_on': ['nullable', 'date', 'after_or_equal:hired_on'],
          'covered_by_art61': ['sometimes', 'boolean'],
          'social_protection_covered': ['sometimes', 'boolean'],
          'permissions': ['required_if_accepted:manual_permissions', 'array'],
          'permissions.*': [
            'string',
            'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","bio","integrations","suppliers","purchases","employees","pos","reports","preparation","order.edit","website.configure","bio.configure","order.websiteNotify","preparation.cancel","customerInvoice.preparation.edit","pos.movement","credit.override","customer.block_override","receipt.view","receipt.create","receipt.approve","receipt.reject","invoice.view","invoice.create","invoice.approve","invoice.reject","invoice.override","invoice.pay","payroll.view","payroll.approve","payroll.pay","business.export","customerInvoice.issue","customerInvoice.cancel","customerInvoice.editDraft","customerInvoice.editIssued","customerInvoice.editPaid","customerInvoice.correctPeriod","customerInvoice.history","financialCorrection.approve","customerCreditNote.create","customerCreditNote.link","customerPoints.adjust","accountingPolicy.toggle","boutique.movements","boutique.invoiceMoney","boutique.holds","boutique.agreements","customerPayment.create","customerPayment.cancel","paymentLink.create","attachment.view","transfer.view","transfer.viewAll","transfer.create","transfer.approve","transfer.dispatch","transfer.receive","transfer.resolve","supply.create","journal.reverse","books.close","bank.reconcile","paymob.settle","expense.delete","purchase.delete","stock.adjust","stock.count","stock.countApprove","boutique.view","boutique.manage","boutique.terms","boutique.products","boutique.dues","boutique.settle","boutique.pay","boutique.returns","receivables.uncollected.view"',
          ],
        },
        messages: {
          ar: {
            'permissions.required_if_accepted': 'حدّد صلاحيات الموظف — قسمٌ واحد على الأقل.',
            'password.regex': 'كلمة المرور تحتاج حرفًا ورقمًا على الأقل.',
            'password.min': 'كلمة المرور ثمانية أحرف على الأقل.',
            'login_username.regex': 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.',
            'login_username.min': 'اسم المستخدم ثلاثة أحرف على الأقل.',
          },
          en: {
            'permissions.required_if_accepted': 'Select at least one permission for this employee.',
            'password.regex': 'The password needs at least one letter and one number.',
            'password.min': 'Password must be at least 8 characters.',
            'login_username.regex':
              'The username may contain Latin letters, digits, dots and dashes only.',
            'login_username.min': 'The username must be at least 3 characters.',
          },
        },
      }
  }
}

/** Admin\EmployeeController@inboxGrant#1 — app/Http/Controllers/Admin/EmployeeController.php:1007 */
export const inboxGrant = (): RuleSet => ({
  rules: {
    whatsapp_inbox: ['nullable', 'string', 'in:"none","view","reply"'],
  },
})

/** Admin\EmployeeController@moneyGrant#1 — app/Http/Controllers/Admin/EmployeeController.php:1062 */
export const moneyGrant = (): RuleSet => ({
  rules: {
    dashboard_money: ['boolean'],
  },
})

/** Admin\EmployeeController@inboxAccess#1 — app/Http/Controllers/Admin/EmployeeController.php:1209 */
export const inboxAccess = (): RuleSet => ({
  rules: {
    'levels': ['required', 'array', 'max:500'],
    'levels.*': ['required', 'string', 'in:"none","view","reply"'],
  },
})
