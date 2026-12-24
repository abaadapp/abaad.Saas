// C7 — سيناريوهاتُ السياسات المفتوحة (c7/policies.mjs وحدَه يشغّلها). السلفةُ تُصرف في أوّل خطوةٍ من كلّ سيناريو يحتاجها
import { q } from '../../auto/lib.mjs'
import { lineEdges, PAGES, world } from './payroll.mjs'
const line = (month, who) => `select l.id from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id join users u on u.id = l.user_id where r.business_id = 1 and r.period = '${month}-01' and u.email = '${who}@poc.test'`
const run = (month) => `select id from payroll_runs where business_id = 1 and period = '${month}-01'`, user = (w) => `select id from users where email = '${w}@poc.test'`
const next = (t) => `select last_value + (case when is_called then 1 else 0 end) as v from ${t}_id_seq`
const v = { nov: run('2026-11'), dec: run('2026-12'), dAcc: line('2026-12', 'accountant_a'), dSales: line('2026-12', 'sales_a'), dCash: line('2026-12', 'cashier_a'), nAcc: line('2026-11', 'accountant_a'), nCash: line('2026-11', 'cashier_a'), nMan: line('2026-11', 'manager_a'),
  uAcc: user('accountant_a'), uSales: user('sales_a'), uMan: user('manager_a'), uB: user('cashier_b'), adv: next('employee_advances'), adv2: `select last_value + (case when is_called then 2 else 1 end) as v from employee_advances_id_seq`, runNext: next('payroll_runs'), lineNext: next('payroll_lines'),
  b2: `select id from bank_accounts where bank_name = 'NBO'`, b3: `select id from bank_accounts where account_name = 'حساب قديم'`, bx: `select id from bank_accounts where business_id = 2` }
// مفاتيحُ «المبالغ» أرقامُ السطور نفسُها
const id = async (sql) => String((await q(sql))[0]?.id ?? 0), [nAcc, nCash, nMan] = [await id(v.nAcc), await id(v.nCash), await id(v.nMan)]
const P = '/admin/payroll', SP = `${P}/social-protection`
const step = (method, path, body) => ({ method, path, body, referer: P }), post = (p, b = {}) => step('POST', p, b), put = (p, b) => step('PUT', p, b)
const S = (name, ...steps) => ({ name: 'policies/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` })
const advance = (o = {}) => post(`${P}/advances`, { user_id: '{{uAcc}}', amount: '100.250', granted_on: '2026-12-02', note: 'ضرورة', ...o })
const edit = (who, items, more = {}) => put(`${P}/lines/{{${who}}}`, { basic: '350.500', allowances: '40.250', overtime: '0', items, ...more })
const part = (amount, id = '{{adv}}') => ({ type: 'advance_installment', amount, employee_advance_id: id })
const fine = (o = {}) => ({ type: 'penalty', amount: '10', penalty_notice_on: '2026-12-03', penalty_hearing_on: '2026-12-05', penalty_days: '1', ...o })
const approve = (r = '{{dec}}') => post(`${P}/${r}/approve`)
const pay = (o) => post(`${P}/{{nov}}/pay`, { lines: ['{{nAcc}}', '{{nCash}}', '{{nMan}}'], paid_at: '2026-12-20', from: 'cash', ...o })
const settle = (o) => post(`${P}/end-of-service`, { user_id: '{{uAcc}}', amount: '20', paid_on: '2026-12-20', method: 'نقدي', ...o })
const sp = (o) => post(SP, { branch_code: 'jobs', party: 'employee', rate_percent: '0.5', wage_basis: 'basic', effective_from: '2026-06-01', ...o })
const without = (k) => `delete from settings where business_id = 1 and key = 'accounting_policy.${k}'`
export default [
  // سياسةٌ دون أختها، وأُغلقت والطلبُ ينتظر
  ...['employee_advances_enabled', 'payroll_deduction_treatment'].map((k) => ({ ...S(`سلفة/بلا-${k}`, advance(), { method: 'GET', path: `${P}/advances` }), prep: [without(k)] })), { ...S('سلفة/أُغلقت-والطلبُ-ينتظر', { ...advance(), hold: ['select id from businesses where id = 1 for update', without('employee_advances_enabled')] }), prep: [] },
  ...['payroll_eosb', 'payroll_social_protection'].map((k) => ({ ...S(`اعتماد/بلا-${k}`, approve()), prep: [without(k)] })), { ...S('نهاية-الخدمة/أُغلقت-والطلبُ-ينتظر', { ...settle({}), hold: ['select id from businesses where id = 1 for update', without('payroll_eosb')] }), prep: [] },
  { ...S('اعتماد/موظّفٌ-حُذف', { method: 'GET', path: `${P}?run=3` }, approve()), prep: [`update users set deleted_at = now() where email = 'accountant_a@poc.test'`] },
  { ...S('اعتماد/جزاءٌ-لم-يعد-صالحًا', approve()), prep: [`insert into payroll_deductions (business_id, payroll_line_id, type, amount, penalty_notice_on, penalty_hearing_on, penalty_days, created_at, updated_at) values (1, 9, 'penalty', 100, '2026-12-01', '2026-12-02', 1, now(), now())`, `update payroll_lines set deductions = 100, net = net - 100 where id = 9`] },
  ...[['صفّان-لفرعٍ-واحد', 'pension', '2026-12-01'], ['صفٌّ-يبدأ-آخرَ-الشهر', 'jobs', '2026-12-31'], ['صفٌّ-يبدأ-بعده', 'jobs', '2027-01-01']].map(([n, b, on]) => ({ ...S(`اعتماد/${n}`, { method: 'GET', path: `${P}?run=3` }, approve()), prep: [`insert into social_protection_rates (business_id, branch_code, party, rate_percent, wage_basis, effective_from, created_at, updated_at) values (1, '${b}', 'employer', 2, 'gross', '${on}', now(), now())`] })),
  S('صرف/يُقرَّب-صفرًا-وحدَه', pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '0.0004' } })), S('صرف/يُقرَّب-صفرًا-مع-غيره', pay({ lines: ['{{nAcc}}', '{{nCash}}'], amounts: { [nAcc]: '0.0004', [nCash]: '10' } })), S('صرف/صفرٌ-وحدَه', pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '0' } })), S('صرف/صفرٌ-مع-غيره', pay({ lines: ['{{nAcc}}', '{{nCash}}'], amounts: { [nAcc]: '0', [nCash]: '10' } })),
  { ...S('عالَم/صفحات', ...PAGES), prep: world }, { ...as('accountant_a', S('عالَم/صفحات', ...PAGES)), prep: world }, ...lineEdges(approve()).map((d) => ({ ...d, name: 'policies/' + d.name })),
  { ...S('عالَم/نهاية-الخدمة-برصيد', settle({ amount: '9.75' }), settle({ amount: '4.001' })), prep: world }, { ...S('عالَم/نهاية-الخدمة-فوق-الرصيد', settle({ amount: '13.751', method: 'بنكي' })), prep: world }, { ...S('عالَم/نهاية-الخدمة-لمحذوف', settle({ user_id: '14' }), advance({ user_id: '14' })), prep: world },
  { ...S('بنوك/مرتّبة', { method: 'GET', path: `${P}/payments` }), prep: [`update bank_accounts set is_primary = (id = 2), active = (id != 3) where business_id = 1`] },
  { ...S('صرف/بنكٌ-بلا-ورقة', pay({ from: 'bank', bank_account_id: '{{b2}}' })), prep: [`update bank_accounts set account_id = null where id = 2`] },
  { ...S('صرف/مبلغٌ-يُعاد-بعد-حين', pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '50' } })), prep: [`insert into payroll_payments (business_id, payroll_run_id, payroll_line_id, amount, paid_on, method, created_at, updated_at) values (1, 2, ${nAcc}, 50, '2026-12-20', 'نقدي', now() at time zone 'Asia/Muscat' - interval '1 minute', now())`] },
  ...[['يومَ-آخر-الشهر', `hired_on = '2026-09-30'`], ['بعده', `hired_on = '2026-10-01'`], ['غادر-أوّلَه', `status = 'سابق', left_on = '2026-09-01'`], ['غادر-قبله', `left_on = '2026-08-31'`], ['موقوفٌ-بلا-مغادرة', `status = 'موقوف'`], ['بدلاتٌ-وحدها', `basic_salary = 0, allowances = 3`], ['محذوف', `deleted_at = now()`]].map(([n, set]) => ({ ...S('حصّةُ-الشهر/وحدَه-' + n, post(P, { period: '2026-09' })), prep: [`update users set basic_salary = 0, allowances = 0, hired_on = null, left_on = null where business_id = 1`, `update users set ${set.includes('basic_salary') ? set : 'basic_salary = 90, ' + set} where email = 'sales_a@poc.test'`] })),
  S('سلفة/صرف', advance()), S('سلفة/صفرٌ-بعد-التقريب', advance({ amount: '0.0004' })), S('سلفة/متجر-آخر', advance({ user_id: '{{uB}}' })), S('سلفة/تزامن', { parallel: [1, 2, 3].map((i) => advance({ amount: `${i}.005` })) }),
  S('قسط/ضمن-الرصيد', advance(), edit('dAcc', [part('40.125'), { type: 'absence', amount: '5' }]), approve()),
  S('قسط/كلُّ-الرصيد-ثمّ-شهرٌ-آخر', advance({ granted_on: '2026-08-01' }), edit('dAcc', [part('100.250')]), approve(), post(P, { period: '2026-09' })),
  S('قسط/أكبر-من-الرصيد', advance(), edit('dAcc', [part('100.251')])), S('قسط/مرّتين', advance(), edit('dAcc', [part('10'), part('10')])), S('قسط/سلفةُ-غيره', advance({ user_id: '{{uSales}}' }), edit('dAcc', [part('10')])),
  S('قسط/سلفتان', advance(), advance({ amount: '30' }), edit('dAcc', [part('50'), part('30', '{{adv2}}')]), edit('dAcc', [part('60'), part('5', '{{adv2}}')]), approve()),
  S('اعتماد/كلُّ-السياسات', advance(), edit('dAcc', [part('40'), { type: 'absence', amount: '5.505' }, { type: 'lateness', amount: '1.001' }, fine({ amount: '7.250' }), { type: 'other', amount: '2.5' }], { overtime: '10' }), approve()),
  S('اعتماد/بلا-تعديل', approve()), S('اعتماد/نسبتان', sp({}), approve()), S('اعتماد/حصّةٌ-تستغرق-الصافي', sp({ rate_percent: '95' }), approve()),
  S('اعتماد/تزامن', { parallel: [1, 2, 3].map(() => approve()) }),
  S('جزاء/بلا-تواريخ', edit('dAcc', [{ type: 'penalty', amount: '5' }])), S('جزاء/سماعٌ-قبل-الإخطار', edit('dAcc', [fine({ penalty_hearing_on: '2026-12-01' })])), S('جزاء/فوق-الأجر', edit('dAcc', [fine({ amount: '11.307' })]), edit('dAcc', [fine({ amount: '11.306' })])),
  S('جزاء/أيّامٌ-مجموعها-فوق-الخمسة', edit('dAcc', [fine({ penalty_days: '3' }), { type: 'other', amount: '1' }, fine({ penalty_days: '2.01' })]), edit('dAcc', [fine({ penalty_days: '3' }), fine({ penalty_days: '2' })])),
  S('جزاء/راتبٌ-نقص-بعده', edit('dAcc', [fine()]), step('PUT', `${P}/lines/{{dAcc}}`, { basic: '100', allowances: '300', overtime: '0', items: [fine({ amount: '3' })] }), approve()),
  S('صرف/جزئيّ-ثمّ-الباقي', pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '100.005' } }), pay({ lines: ['{{nAcc}}'] })),
  S('صرف/مبلغٌ-أكبر', pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '390.751' } })), S('صرف/مبلغٌ-يُعاد', pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '50' } }), pay({ lines: ['{{nAcc}}'], amounts: { [nAcc]: '50' } })),
  S('صرف/خليط', pay({ amounts: { [nAcc]: '0.001', [nCash]: null, [nMan]: '499.9999' }, from: 'bank', bank_account_id: '{{b2}}' })),
  S('صرف/بنكٌ-مسمّى', pay({ from: 'bank', bank_account_id: '{{b2}}' })), S('صرف/بنكُ-متجرٍ-آخر', pay({ from: 'bank', bank_account_id: '{{bx}}' })), S('صرف/بنكٌ-والدفعُ-نقدًا', pay({ from: 'cash', bank_account_id: '{{b2}}' })),
  S('نهاية-الخدمة/بلا-رصيد', settle({})), S('نهاية-الخدمة/بعد-استحقاق', approve(), settle({ method: 'بنكي' }), settle({ amount: '3.005' })), S('نهاية-الخدمة/متجر-آخر', settle({ user_id: '{{uB}}' })), S('نهاية-الخدمة/صفرٌ-بعد-التقريب', settle({ amount: '0.0001' })),
  S('حصّةُ-الشهر/تعيينٌ-في-وسطه', post(P, { period: '2026-09' })), S('حصّةُ-الشهر/مغادرة', step('DELETE', `${P}/{{dec}}`), post(P, { period: '2026-12' })), S('حصّةُ-الشهر/بعد-المغادرة', post(P, { period: '2027-01' })),
]
