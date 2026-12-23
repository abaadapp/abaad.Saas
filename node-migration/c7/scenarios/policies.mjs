// C7 — سيناريوهاتُ السياسات المفتوحة (c7/policies.mjs وحدَه يشغّلها). السلفةُ تُصرف في أوّل خطوةٍ من كلّ سيناريو يحتاجها
import { q } from '../../auto/lib.mjs'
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
const advance = (o = {}) => post(`${P}/advances`, { user_id: '{{uAcc}}', amount: '100.250', granted_on: '2026-12-02', note: 'ضرورة', ...o })
const edit = (who, items, more = {}) => put(`${P}/lines/{{${who}}}`, { basic: '350.500', allowances: '40.250', overtime: '0', items, ...more })
const part = (amount, id = '{{adv}}') => ({ type: 'advance_installment', amount, employee_advance_id: id })
const fine = (o = {}) => ({ type: 'penalty', amount: '10', penalty_notice_on: '2026-12-03', penalty_hearing_on: '2026-12-05', penalty_days: '1', ...o })
const approve = (r = '{{dec}}') => post(`${P}/${r}/approve`)
const pay = (o) => post(`${P}/{{nov}}/pay`, { lines: ['{{nAcc}}', '{{nCash}}', '{{nMan}}'], paid_at: '2026-12-20', from: 'cash', ...o })
const settle = (o) => post(`${P}/end-of-service`, { user_id: '{{uAcc}}', amount: '20', paid_on: '2026-12-20', method: 'نقدي', ...o })
const sp = (o) => post(SP, { branch_code: 'jobs', party: 'employee', rate_percent: '0.5', wage_basis: 'basic', effective_from: '2026-06-01', ...o })
export default [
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
