// C7 — الرواتب: المسيرةُ وسطورُها والاعتمادُ والصرفُ ومرآةُ المصروف والنسب
const line = (month, who) => `select l.id from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id join users u on u.id = l.user_id where r.business_id = 1 and r.period = '${month}-01' and u.email = '${who}@poc.test'`
const run = (month, b = 1) => `select id from payroll_runs where business_id = ${b} and period = '${month}-01'`
const v = {
  oct: run('2026-10'), nov: run('2026-11'), dec: run('2026-12'), other: run('2026-12', 2), foreignLine: `select l.id from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = 2 limit 1`,
  dAcc: line('2026-12', 'accountant_a'), dSales: line('2026-12', 'sales_a'), dCash: line('2026-12', 'cashier_a'), dMan: line('2026-12', 'manager_a'), nAcc: line('2026-11', 'accountant_a'), nSales: line('2026-11', 'sales_a'), nCash: line('2026-11', 'cashier_a'), nMan: line('2026-11', 'manager_a'), oAcc: line('2026-10', 'accountant_a'),
  uAdmin: `select id from users where email = 'admin_a@poc.test'`, uInv: `select id from users where email = 'inventory_a@poc.test'`, uSales: `select id from users where email = 'sales_a@poc.test'`, uB: `select id from users where email = 'cashier_b@poc.test'`, uMan: `select id from users where email = 'manager_a@poc.test'`,
  pension: `select id from social_protection_rates where branch_code = 'pension' and party = 'employer'`, injury: `select id from social_protection_rates where branch_code = 'Injury'`,
}
const P = '/admin/payroll', SP = `${P}/social-protection`
const step = (method, path, body, o = {}) => ({ method, path, body, referer: P, ...o })
const post = (p, b = {}, o) => step('POST', p, b, o), put = (p, b, o) => step('PUT', p, b, o), del = (p, b, o) => step('DELETE', p, b, o)
const S = (name, ...steps) => ({ name: 'payroll/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` })
const base = { basic: '300', allowances: '20.500', overtime: '0' }
const rate = (b) => ({ branch_code: 'jobs', party: 'employer', rate_percent: '1.5', wage_basis: 'gross', effective_from: '2026-06-01', ...b })
const payNov = (o) => post(`${P}/{{nov}}/pay`, { lines: ['{{nAcc}}', '{{nCash}}', '{{nMan}}'], paid_at: '2026-12-20', from: 'cash', ...o })
export default [
  S('فتح-شهر-سابق', post(P, { period: '2026-09' })),
  S('فتح-شهر-قادم', post(P, { period: '2027-01' })),
  S('فتح-شهر-مفتوح', post(P, { period: '2026-11' })),
  S('فتح-شهر-13', post(P, { period: '2026-13' })),
  S('فتح-سيّئ', post(P, { period: '2026/11' }), post(P, {})),
  as('admin_e', S('فتح-بلا-رواتب', post(P, { period: '2026-11' }))),
  as('manager_a', S('فتح-شهر-سابق', post(P, { period: '2026-09' }))),
  as('accountant_a', S('فتح-شهر-سابق', post(P, { period: '2026-09' }))),
  S('فتح-تزامن', { parallel: [1, 2, 3].map(() => post(P, { period: '2026-08' })) }),

  S('سطر/خصم-واحد', put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '12.0005', notes: 'م' })),
  S('سطر/بنود', put(`${P}/lines/{{dAcc}}`, { ...base, overtime: '7.777', items: [{ type: 'absence', amount: '5.5', reason: 'غياب' }, { type: 'penalty', amount: '1.25', penalty_notice_on: '2026-12-01', penalty_hearing_on: '2026-12-02', penalty_days: '0.5' }, { type: 'other', amount: 0.1 }] })),
  S('سطر/بنود-فارغة', put(`${P}/lines/{{dCash}}`, { ...base, items: [] })),
  S('سطر/بنود-null', put(`${P}/lines/{{dCash}}`, { ...base, deductions: '4', items: null })),
  S('سطر/بلا-تغيير', put(`${P}/lines/{{dSales}}`, { basic: '280.000', allowances: '0', overtime: '0', deductions: '0' })),
  S('سطر/خصم-يساوي-المستحقّ', put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '320.500' })),
  S('سطر/خصم-أكبر', put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '320.501' })),
  S('سطر/سلفة-غير-موجودة', put(`${P}/lines/{{dAcc}}`, { ...base, items: [{ type: 'other', amount: '1' }, { type: 'advance_installment', amount: '5', employee_advance_id: 9999 }] })),
  S('سطر/سلفة-بلا-رقم', put(`${P}/lines/{{dAcc}}`, { ...base, items: [{ type: 'advance_installment', amount: '5' }] })),
  S('سطر/سيّئ', put(`${P}/lines/{{dAcc}}`, { basic: '-1', allowances: 'x', items: [{ type: 'z', amount: '0', penalty_days: '6' }] }), put(`${P}/lines/{{dAcc}}`, { ...base })),
  S('سطر/معتمدة', put(`${P}/lines/{{nAcc}}`, { ...base, deductions: '1' })),
  S('سطر/متجر-آخر', put(`${P}/lines/{{foreignLine}}`, { ...base, deductions: '1' })),
  as('manager_a', S('سطر/راتب-نفسه', put(`${P}/lines/{{dMan}}`, { ...base, deductions: '1' }))),
  as('manager_a', S('سطر/راتب-غيره', put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '1' }))),
  as('sales_a', S('سطر/بلا-إذن', put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '1' }))),
  S('سطر/إضافة', post(`${P}/{{dec}}/lines`, { user_id: '{{uInv}}', basic: '100.0005', allowances: '1', overtime: '0', notes: 'مؤقّت' })),
  S('سطر/إضافة-مكرّر', post(`${P}/{{dec}}/lines`, { user_id: '{{uSales}}', basic: '100', allowances: '1', overtime: '0' })),
  S('سطر/إضافة-صفر', post(`${P}/{{dec}}/lines`, { user_id: '{{uInv}}', basic: '0', allowances: '0', overtime: '0' })),
  S('سطر/إضافة-من-متجر-آخر', post(`${P}/{{dec}}/lines`, { user_id: '{{uB}}', basic: '10', allowances: '0', overtime: '0' })),
  S('سطر/إضافة-لمعتمدة', post(`${P}/{{nov}}/lines`, { user_id: '{{uInv}}', basic: '10', allowances: '0', overtime: '0' })),
  S('سطر/إضافة-لمسيرة-آخر', post(`${P}/{{other}}/lines`, { user_id: '{{uInv}}', basic: '10', allowances: '0', overtime: '0' })),
  S('سطر/إضافة-سيّئة', post(`${P}/{{dec}}/lines`, {})),
  S('سطر/حذف-ثمّ-إضافة-نفسه', del(`${P}/lines/{{dMan}}`), post(`${P}/{{dec}}/lines`, { user_id: '{{uMan}}', basic: '10', allowances: '0', overtime: '0' })),
  as('manager_a', S('سطر/إضافة-نفسه', del(`${P}/lines/{{dMan}}`), post(`${P}/{{dec}}/lines`, { user_id: '{{uMan}}', basic: '10', allowances: '0', overtime: '0' }))),
  S('سطر/حذف-معتمدة', del(`${P}/lines/{{nAcc}}`)),
  S('سطر/حذف-متجر-آخر', del(`${P}/lines/{{foreignLine}}`)),

  S('اعتماد', post(`${P}/{{dec}}/approve`)),
  S('اعتماد-بعد-بنود', put(`${P}/lines/{{dAcc}}`, { ...base, overtime: '3.333', items: [{ type: 'absence', amount: '5.505' }, { type: 'penalty', amount: '2' }] }), post(`${P}/{{dec}}/approve`)),
  S('اعتماد-أكتوبر-جديدة', post(P, { period: '2026-09' }), post(`${P}/{{dec}}/approve`)),
  S('اعتماد-معتمدة', post(`${P}/{{nov}}/approve`)),
  S('اعتماد-فارغة', del(`${P}/lines/{{dAcc}}`), del(`${P}/lines/{{dSales}}`), del(`${P}/lines/{{dCash}}`), del(`${P}/lines/{{dMan}}`), post(`${P}/{{dec}}/approve`)),
  S('اعتماد-متجر-آخر', post(`${P}/{{other}}/approve`)),
  as('accountant_a', S('اعتماد', post(`${P}/{{dec}}/approve`))),
  as('manager_a', S('اعتماد', post(`${P}/{{dec}}/approve`))),
  S('اعتماد-تزامن', { parallel: [1, 2, 3, 4].map(() => post(`${P}/{{dec}}/approve`)) }),

  S('صرف-الباقي-نقدًا', payNov({})),
  S('صرف-من-البنك-وبنكٍ-مسمّى', payNov({ from: 'bank', bank_account_id: 2, amounts: { x: '5' } })),
  S('صرف-سطر-ثمّ-سطر', payNov({ lines: ['{{nAcc}}'] }), payNov({ lines: ['{{nAcc}}', '{{nCash}}'] }), payNov({ lines: ['{{nAcc}}'] })),
  S('صرف-بمبلغ-والسياسة-مغلقة', payNov({ lines: ['{{nAcc}}'], amounts: { 1: '5' } })),
  S('صرف-مدفوع', payNov({ lines: ['{{nSales}}'] })),
  S('صرف-سطر-مسيرةٍ-أخرى', payNov({ lines: ['{{dAcc}}', '{{oAcc}}'] })),
  S('صرف-مسودة', post(`${P}/{{dec}}/pay`, { lines: ['{{dAcc}}'], paid_at: '2026-12-20', from: 'cash' })),
  S('صرف-سيّئ', payNov({ lines: ['x'], paid_at: 'لا', from: 'card', amounts: { 1: '-1' } }), post(`${P}/{{nov}}/pay`, {})),
  S('صرف-بتاريخ-مقفل', payNov({ paid_at: '2026-11-30' })),
  S('صرف-بتاريخٍ-ووقت', payNov({ paid_at: '2026-12-20 14:30:15' })),
  S('صرف-متجر-آخر', post(`${P}/{{other}}/pay`, { lines: [1], paid_at: '2026-12-20', from: 'cash' })),
  as('accountant_a', S('صرف', payNov({}))),
  as('manager_a', S('صرف', payNov({}))),
  S('صرف-تزامن', { parallel: [1, 2, 3, 4].map(() => payNov({})) }),
  { ...S('صرف-تزامن-سطورٍ-متداخلة', { parallel: [payNov({ lines: ['{{nAcc}}', '{{nCash}}'] }), payNov({ lines: ['{{nCash}}', '{{nMan}}'] }), payNov({ lines: ['{{nMan}}', '{{nAcc}}'] })] }),
    invariant: `select l.id, l.paid, l.paid_amount::text, l.net::text, (select sum(p.amount)::text from payroll_payments p where p.payroll_line_id = l.id) as payments, (select sum(j.credit)::text from journal_lines j join journal_entries e on e.id = j.journal_entry_id where e.source = 'صرف رواتب') as cash, r.status from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = 1 and r.period = '2026-11-01' order by l.id` },

  S('حذف-مسودة', del(`${P}/{{dec}}`)),
  S('حذف-معتمدة', del(`${P}/{{nov}}`)),
  S('حذف-متجر-آخر', del(`${P}/{{other}}`)),

  S('سلفة/مغلقة', post(`${P}/advances`, { user_id: '{{uSales}}', amount: '50', granted_on: '2026-12-01', note: 'x' })),
  S('سلفة/سيّئة', post(`${P}/advances`, { amount: '0' }), post(`${P}/advances`, { user_id: '{{uB}}', amount: '5', granted_on: '2026-12-01' })),
  as('accountant_a', S('سلفة/بلا-إذن', post(`${P}/advances`, { user_id: '{{uSales}}', amount: '50', granted_on: '2026-12-01' }))),
  S('نهاية-الخدمة/مغلقة', post(`${P}/end-of-service`, { user_id: '{{uSales}}', amount: '50', paid_on: '2026-12-01', method: 'نقدي' })),
  S('نهاية-الخدمة/سيّئة', post(`${P}/end-of-service`, { method: 'شيك' }), post(`${P}/end-of-service`, { user_id: '{{uB}}', amount: '5', paid_on: '2026-12-01', method: 'بنكي' })),
  as('accountant_a', S('نهاية-الخدمة/بلا-إذن', post(`${P}/end-of-service`, {}))),

  S('نسبة/جديدة', post(SP, rate({ ceiling: '2500.5', notes: 'ن', effective_to: '2027-05-31' }))),
  S('نسبة/متداخلة-بحالة-أحرف', post(SP, rate({ branch_code: ' PENSION ', effective_from: '2027-01-01' }))),
  S('نسبة/غير-متداخلة', post(SP, rate({ branch_code: 'injury', effective_from: '2026-12-01' }))),
  S('نسبة/متداخلة-بآخر-يوم', post(SP, rate({ branch_code: 'injury', effective_from: '2026-11-30' }))),
  S('نسبة/سيّئة', post(SP, { party: 'x', rate_percent: '101', ceiling: '0', effective_from: '2026-06-01', effective_to: '2026-05-01' }), post(SP, {})),
  S('نسبة/تعديل', put(`${SP}/{{pension}}`, rate({ branch_code: 'pension', rate_percent: '13.125' }))),
  S('نسبة/تعديل-بلا-تغيير', put(`${SP}/{{injury}}`, { branch_code: 'Injury', party: 'employer', rate_percent: '1.000', wage_basis: 'basic', effective_from: '2026-01-01', effective_to: '2026-11-30', notes: 'إصابات العمل' })),
  S('نسبة/تعديل-يتداخل', put(`${SP}/{{injury}}`, rate({ branch_code: 'pension' }))),
  S('نسبة/تعديل-غير-موجودة', put(`${SP}/999999`, rate({}))),
  S('نسبة/حذف', del(`${SP}/{{injury}}`), del(`${SP}/{{injury}}`)),
  as('accountant_a', S('نسبة/جديدة', post(SP, rate({})))),
  as('accountant_a', S('نسبة/حذف', del(`${SP}/{{injury}}`))),
]
