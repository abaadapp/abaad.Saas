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
// ── عالَمٌ مُجهَّز: سلفٌ بأقساطٍ في مسوّدةٍ ومعتمدةٍ ومصروفة، واستحقاقُ نهاية الخدمة وتسوياتُه، ودفعةٌ جزئيّة، وموظّفٌ محذوف (وتقرؤه policies.mjs والسياساتُ مفتوحة)
const L = { oAcc: 1, nAcc: 5, nCash: 6, nMan: 7, dAcc: 9, dCash: 10, dMan: 11, dSales: 12 }, now = `'2026-12-01 10:00:00'`
const rows = (table, cols, ...list) => list.map((r) => `insert into ${table} (${cols}, created_at, updated_at) values (${r}, ${now}, ${now})`)
export const world = [
  `update users set deleted_at = ${now}, covered_by_art61 = true where email = 'removed_a@poc.test'`, `update users set covered_by_art61 = true where email = 'manager_a@poc.test'`,
  ...rows('employee_advances', 'id, business_id, user_id, amount, granted_on, note', `901, 1, 5, 100, '2026-12-01', 'أولى'`, `902, 1, 5, 50, '2026-12-01', null`, `903, 1, 7, 30, '2026-11-01', 'ثالثة'`, `904, 1, 14, 5, '2026-12-15', 'لمحذوف'`, `905, 1, 5, 10, '2026-10-01', 'استُردّت'`),
  ...rows('payroll_deductions', 'business_id, payroll_line_id, type, amount, employee_advance_id, reason, penalty_notice_on, penalty_hearing_on, penalty_days', `1, ${L.dAcc}, 'advance_installment', 10, 901, null, null, null, null`, `1, ${L.nAcc}, 'advance_installment', 20, 901, null, null, null, null`, `1, ${L.dAcc}, 'absence', 5, null, 'غياب', null, null, null`,
    `1, ${L.nAcc}, 'penalty', 1.5, null, 'تأخّر', '2026-11-02', '2026-11-04', 0.5`, `1, ${L.oAcc}, 'advance_installment', 5, 902, null, null, null, null`, `1, ${L.dAcc}, 'advance_installment', 10, 905, null, null, null, null`),
  `update payroll_lines set deductions = 25, net = 365.750 where id = ${L.dAcc}`, `update payroll_runs set deductions = 25, net = 1397.417 where id = 3`,
  `update payroll_lines set eosb_accrued = 10.5, sp_employer = 1.25, sp_employee = 0.75, penalty_held = 2 where id = ${L.oAcc}`, `update payroll_lines set eosb_accrued = 11.25, paid_amount = 100 where id = ${L.nAcc}`, `update payroll_lines set eosb_accrued = 99 where id = ${L.dAcc}`, `update payroll_lines set eosb_accrued = 0 where id = ${L.nCash}`,
  ...rows('eosb_settlements', 'id, business_id, user_id, amount, released, shortfall, paid_on, method, note', `901, 1, 5, 4, 3, 1, '2026-12-01', 'نقدي', 'أ'`, `902, 1, 5, 5, 5, 0, '2026-12-01', 'بنكي', null`, `903, 1, 14, 6, 6, 0, '2026-12-02', 'نقدي', 'لمحذوف'`),
  `insert into eosb_settlements (id, business_id, user_id, amount, released, shortfall, paid_on, method, created_at, updated_at) select 1000 + i, 1, 7, i, 0, i, date '2026-01-01' + i, 'نقدي', ${now}, ${now} from generate_series(1, 100) i`,
]
export const PAGES = ['', '?run=1', '?run=2', '?run=3', '/payments', '/payments?run=1', '/payments?run=2', '/payments?run=3', '/advances', '/end-of-service', '/social-protection'].map((u) => ({ method: 'GET', path: P + u }))
const W = (name, prep, ...steps) => ({ ...S('عالَم/' + name, ...steps), prep: [...world, ...prep] })
const addLate = post(`${P}/{{dec}}/lines`, { user_id: '{{uInv}}', basic: '100.007', allowances: '0', overtime: '0.005' }), LOCK = 'select id from payroll_runs where id = 3 for update'
const WHOLE = `select (select sum(net) from payroll_lines where payroll_run_id = 3) = r.net and (select sum(basic + allowances + overtime) from payroll_lines where payroll_run_id = 3) = r.gross as totals, not exists (select 1 from payroll_lines where payroll_run_id = 3 and net <> basic + allowances + overtime - deductions) as parts,
  (select count(*) from payroll_lines where payroll_run_id = 3) = (select count(distinct user_id) from payroll_lines where payroll_run_id = 3) as once, r.status, e.n as entries, e.due = r.net as payable, e.debit = e.credit as balanced, e.salaries = r.gross as salaries
  from payroll_runs r, (select count(distinct e.id) as n, sum(l.debit) as debit, sum(l.credit) as credit, sum(l.credit) filter (where a.system_key = 'salaries_payable') as due, sum(l.debit) filter (where a.system_key = 'salaries') as salaries from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.sourceable_type = 'App\\Models\\PayrollRun' and e.sourceable_id = 3) e where r.id = 3`
const zero = `update users set basic_salary = 0, allowances = 0 where business_id = 1`
export const lineEdges = (approve) => [
  W('اعتماد/أقساطٌ-بقدر-الباقي', [], approve), W('اعتماد/قسطٌ-فوق-الباقي', [`update payroll_deductions set amount = 10.001 where employee_advance_id = 905`], approve),
  W('اعتماد/خصمٌ-يساوي-المستحقّ', [`update payroll_lines set deductions = basic + allowances + overtime, net = 0 where id = ${L.dCash}`], approve), W('اعتماد/خصمٌ-فوق-المستحقّ', [`update payroll_lines set deductions = basic + allowances + overtime + 0.001, net = 0 where id = ${L.dCash}`], approve),
  W('اعتماد/سطرٌ-بأصفار', [`update payroll_lines set basic = 0, allowances = 0, overtime = 0, deductions = 0, net = 0 where id = ${L.dCash}`], approve), W('اعتماد/صافٍ-صفر', [`update payroll_runs set net = 0 where id = 3`], approve),
]
export default [
  W('صفحات', [], ...PAGES), as('accountant_a', W('صفحات', [], ...PAGES)), W('صفحات/لا-معتمدة', [`update payroll_runs set status = 'مصروفة' where id = 2`], { method: 'GET', path: P + '/payments' }),
  ...lineEdges(post(`${P}/{{dec}}/approve`)),
  W('صرف/سطرٌ-لا-باقيَ-له', [`update payroll_lines set paid_amount = net where id = ${L.nCash}`], payNov({ lines: ['{{nCash}}'] }), payNov({ lines: ['{{nCash}}', '{{nAcc}}'] }), payNov({ lines: ['{{nMan}}'] })),
  W('سطر/معتمدةٌ-ومدخلٌ-سيّئ', [], put(`${P}/lines/{{nAcc}}`, { basic: 'x' })), W('سطر/وعليه-حصّةٌ-مقيَّدة', [`update payroll_lines set sp_employee = 1.5 where id = ${L.dAcc}`], put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '2' })),
  W('صفحات/سلفةٌ-استُردّت-كلُّها', rows('payroll_deductions', 'business_id, payroll_line_id, type, amount, employee_advance_id', `1, 8, 'advance_installment', 30, 903`), { method: 'GET', path: P + '?run=3' }),
  // سباقاتٌ حتميّة: تبدّل الصفُّ والطلبُ ينتظر القفل
  W('سباق/سطرٌ-واعتُمدت-مسيرتُه', [], { ...put(`${P}/lines/{{dAcc}}`, { ...base, deductions: '1' }), hold: [`update payroll_runs set status = 'معتمدة' where id = 3`] }), W('سباق/اعتمادٌ-واعتُمدت', [], { ...post(`${P}/{{dec}}/approve`), hold: [`update payroll_runs set status = 'معتمدة' where id = 3`] }),
  // ج٧-١ — من يمسّ السطورَ يقفل المسيرةَ ويعيد السؤال: يسبقه الاعتمادُ فلا يكتب، ويسبق الاعتمادَ فيدخل قيدَه
  ...[['إضافةٌ', addLate], ['حذفُ-سطر', del(`${P}/lines/{{dCash}}`)], ['حذفُ-المسيرة', del(`${P}/{{dec}}`)]].flatMap(([n, s]) => [W(`سباق/${n}-واعتُمدت`, [], { ...s, hold: [`update payroll_runs set status = 'معتمدة' where id = 3`] }), W(`سباق/${n}-وحُذفت-المسيرة`, [], { ...s, hold: ['delete from payroll_runs where id = 3'] })]),
  W('سباق/سطرٌ-وحُذفت-مسيرتُه', [], { ...put(`${P}/lines/{{dCash}}`, base), hold: ['delete from payroll_runs where id = 3'] }),
  W('سباق/إضافةٌ-وأُضيف', [], { ...addLate, hold: [LOCK, `insert into payroll_lines (payroll_run_id, user_id, employee_name, basic, allowances, overtime, deductions, net, created_at, updated_at) select 3, id, name, 1, 0, 0, 0, 1, ${now}, ${now} from users where email = 'inventory_a@poc.test'`] }),
  W('سباق/سطرٌ-وحُذف', [], { ...put(`${P}/lines/{{dCash}}`, base), hold: [LOCK, `delete from payroll_lines where id = ${L.dCash}`] }), W('سباق/حذفُ-سطرٍ-وحُذف', [], { ...del(`${P}/lines/{{dCash}}`), hold: [LOCK, `delete from payroll_lines where id = ${L.dCash}`] }),
  // نسخةُ السطر أو المسيرة المقروءةُ قبل القفل: المكتوبُ يعود إلى ما قرأته، فلا يُسقَط من الكتابة
  W('سباق/سطرٌ-وعُدّل', [`update payroll_lines set basic = 300, allowances = 20.5, overtime = 0, deductions = 0, net = 320.5 where id = ${L.dCash}`], { ...put(`${P}/lines/{{dCash}}`, { ...base, deductions: '0.001' }), hold: [LOCK, `update payroll_lines set basic = 400.001, net = 420.501 where id = ${L.dCash}`] }),
  W('سباق/حذفُ-سطرٍ-وتبدّل-المجموع', [], { ...del(`${P}/lines/{{dCash}}`), hold: [LOCK, `insert into payroll_lines (payroll_run_id, user_id, employee_name, basic, allowances, overtime, deductions, net, created_at, updated_at) select 3, 14, 'بديل', basic, allowances, overtime, deductions, net, ${now}, ${now} from payroll_lines where id = ${L.dCash}`, 'update payroll_runs set gross = gross + 1, net = net + 1 where id = 3'] }),
  W('سباق/إضافةٌ-وتبدّل-المجموع', [], { ...addLate, hold: [LOCK, `delete from payroll_lines where id = ${L.dMan}`, 'update payroll_runs set gross = 0, deductions = 0, net = 0 where id = 3'] }),
  W('سباق/اعتمادٌ-وأُفرغت', [], { ...post(`${P}/{{dec}}/approve`), hold: [LOCK, 'delete from payroll_lines where payroll_run_id = 3', 'update payroll_runs set gross = 0, deductions = 0, net = 0 where id = 3'] }), W('سباق/اعتمادٌ-وصار-الصافي-صفرًا', [], { ...post(`${P}/{{dec}}/approve`), hold: [LOCK, 'update payroll_runs set net = 0 where id = 3'] }),
  W('سباق/اعتمادٌ-وحُذفت', [], { ...post(`${P}/{{dec}}/approve`), hold: ['delete from payroll_runs where id = 3'] }), W('سباق/اعتمادٌ-وأُضيف-سطر', [], { ...post(`${P}/{{dec}}/approve`), hold: [LOCK, `insert into payroll_lines (payroll_run_id, user_id, employee_name, basic, allowances, overtime, deductions, net, created_at, updated_at) values (3, 14, 'لاحق', 7.003, 0, 0.002, 0, 7.005, ${now}, ${now})`, 'update payroll_runs set gross = gross + 7.005, net = net + 7.005 where id = 3'] }),
  // الفحصُ المبكّر باقٍ لترتيب الرسائل: ما يُقال قبل التحقّق من المدخل وقبل فحص السطور
  W('إضافة/معتمدةٌ-ومدخلٌ-سيّئ', [], post(`${P}/{{nov}}/lines`, { basic: 'x' })), W('إضافة/له-سطرٌ-وبلا-مبلغ', [], post(`${P}/{{dec}}/lines`, { user_id: '{{uMan}}', basic: '0', allowances: '0', overtime: '0' })),
  W('اعتماد/صافٍ-صفر-وخصمٌ-فوق-المستحقّ', [`update payroll_lines set deductions = basic + allowances + overtime + 1, net = 0 where id = ${L.dCash}`, 'update payroll_runs set net = 0 where id = 3'], post(`${P}/{{dec}}/approve`)), W('اعتماد/بلا-سطورٍ-وله-صافٍ', ['delete from payroll_lines where payroll_run_id = 3'], post(`${P}/{{dec}}/approve`)),
  // وتزامنٌ حقيقيٌّ من ثلاثة طلبات: من سبق لا يُعرف، والخاصّيّةُ واحدة — السطورُ والمجاميعُ والقيدُ رقمٌ واحد، وقيدٌ واحد، ولا موظّفَ بسطرين
  ...[['إضافةٌ-واعتماد', () => [addLate, post(`${P}/{{dec}}/approve`), addLate]], ['حذفٌ-واعتماد', () => [del(`${P}/lines/{{dCash}}`), post(`${P}/{{dec}}/approve`), del(`${P}/lines/{{dMan}}`)]], ['تعديلٌ-واعتماد', () => [put(`${P}/lines/{{dCash}}`, base), post(`${P}/{{dec}}/approve`), post(`${P}/{{dec}}/approve`)]]].map(([n, steps]) => ({ ...W(`سباق/معًا-${n}`, [], { parallel: steps() }), invariant: WHOLE })),
  W('سباق/صرفٌ-وصُرف', [], { ...payNov({ lines: ['{{nCash}}'] }), hold: [`update payroll_lines set paid = true, paid_amount = net where id = ${L.nCash}`] }),
  S('نسبة/تزامن', { parallel: [1, 2, 3].map(() => post(SP, rate({}))) }), S('نسبة/تنتهي-يومَ-بدء-غيرها', post(SP, rate({ branch_code: 'injury', effective_from: '2025-06-01', effective_to: '2026-01-01' })), post(SP, rate({ branch_code: 'injury', effective_from: '2025-06-01', effective_to: '2025-12-31' }))),
  W('حذف-سطرٍ-له-بنود', [], del(`${P}/lines/{{dAcc}}`)), W('سطر/قسطٌ-بقدر-الباقي', [], put(`${P}/lines/{{dAcc}}`, { ...base, items: [{ type: 'advance_installment', amount: '80', employee_advance_id: 901, penalty_days: '2', reason: 'ق' }] })),
  W('سطر/قسطٌ-فوق-الباقي', [], put(`${P}/lines/{{dAcc}}`, { ...base, items: [{ type: 'other', amount: '1' }, { type: 'advance_installment', amount: '80.001', employee_advance_id: 901 }] })),
  W('سطر/قسطان-لسلفة', [], put(`${P}/lines/{{dAcc}}`, { ...base, items: [{ type: 'advance_installment', amount: '1', employee_advance_id: 901 }, { type: 'advance_installment', amount: '1', employee_advance_id: 901 }] })),
  W('سطر/سلفةُ-غيره', [], put(`${P}/lines/{{dAcc}}`, { ...base, items: [{ type: 'advance_installment', amount: '1', employee_advance_id: 903 }] })),
  W('سطر/إضافةُ-محذوف', [`update users set basic_salary = 5 where email = 'removed_a@poc.test'`], post(`${P}/{{dec}}/lines`, { user_id: 14, basic: '10', allowances: '0', overtime: '0' })),
  ...[['بلا-رواتب', []], ['بدلاتٌ-وحدها', [`update users set allowances = 5 where email = 'sales_a@poc.test'`]], ['عُيّن-بعده-والسياسةُ-مغلقة', [`update users set basic_salary = 5, hired_on = '2026-10-15' where email = 'sales_a@poc.test'`]], ['لمحذوفٍ-وحده', [`update users set basic_salary = 5 where email = 'removed_a@poc.test'`]], ['لموقوفٍ-وحده', [`update users set basic_salary = 5 where email = 'suspended_a@poc.test'`]]].map(([n, p]) => W('فتح/' + n, [zero, ...p], post(P, { period: '2026-09' }))),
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
