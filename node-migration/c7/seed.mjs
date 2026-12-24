// C7 — بذورُ القسم: كلُّ مستندٍ وقيدٍ يكتبه Laravel نفسه عبر مساراته (لا صفَّ دفترٍ مُدرَجًا باليد). آمنُ الإعادة.
//   node c7/seed.mjs
import { L, q, db, jarOf, fetchPage } from '../auto/lib.mjs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

async function to(actor, method, path, body, { files, referer = '/admin/finance' } = {}) {
  const jar = await jarOf(actor)
  const headers = { 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), Referer: L + referer }
  let payload
  if (files) { payload = new FormData(); for (const [k, v] of Object.entries(body)) payload.append(k, v); for (const [k, f] of Object.entries(files)) payload.append(k, new Blob([f.data]), f.name) }
  else { payload = JSON.stringify(body ?? {}); headers['Content-Type'] = 'application/json' }
  const r = await fetchPage(L, jar, path, { xhr: true, method, body: payload, headers })
  const [s] = await q(`select convert_from(decode(payload, 'base64'), 'UTF8')::jsonb as p from sessions where user_id = $1 order by last_activity desc limit 1`, [jar.id])
  const bad = s?.p?.errors?.default?.messages ?? (s?.p?.toast?.type === 'danger' ? s.p.toast : null)
  if (![302, 303].includes(r.status) || bad) throw new Error(`${method} ${path} ⇒ ${r.status} ${JSON.stringify(bad)} ${r.text.slice(0, 300)}`)
  await fetchPage(L, jar, '/admin/finance/chart', { xhr: true }) // يستهلك الوميض
  return r
}
const id = async (sql, p = []) => Number(Object.values((await q(sql, p))[0])[0])
const A = 'admin_a', B = 'admin_b'
// الضريبةُ مطفأة (الافتراضيّ): خطواتُ T3 قبلها تتركها مفعَّلة، فتتبدّل مبالغُ الفواتير والإشعارات
for (const b of [1, 2, 5]) { await q(`delete from settings where business_id = $1 and key = 'vat_enabled'`, [b]); await q(`insert into settings (business_id, key, value, created_at, updated_at) values ($1, 'vat_enabled', '0', now(), now())`, [b]) }
if (!(await q(`select 1 from bank_accounts where label = 'بنك مسقط — جارٍ'`)).length) await ledger()
console.log(execFileSync('php', [resolve(import.meta.dirname, 'seed.php')], { encoding: 'utf8' }).trim())
if (!(await q(`select 1 from expenses where description = 'إيجار متأخّر'`)).length) await unpaid()
async function ledger() {
// موظّفون برواتب (جدول المستخدمين ليس دفترًا)
await q(`update users set basic_salary = 350.500, allowances = 40.250 where email = 'accountant_a@poc.test'`)
await q(`update users set basic_salary = 280, allowances = 0 where email = 'sales_a@poc.test'`)
await q(`update users set basic_salary = 233.333, allowances = 16.667 where email = 'cashier_a@poc.test'`)
await q(`update users set basic_salary = 500 where email = 'manager_a@poc.test'`)
await q(`update users set basic_salary = 150 where email = 'cashier_b@poc.test'`)

// البنوك: ثلاثةٌ بأرصدةٍ افتتاحيّة (موجبٌ وسالبٌ وصفر)
await fetchPage(L, await jarOf(A), '/admin/finance', {})
await to(A, 'POST', '/admin/finance/banks', { label: 'بنك مسقط — جارٍ', bank_name: 'Bank Muscat', iban: 'OM810180000001299123456', opening_balance: '1500.750', opening_date: '2026-10-01', active: true })
await to(A, 'POST', '/admin/finance/banks', { bank_name: 'NBO', iban: 'OM12', opening_balance: '-75.125', opening_date: '2026-10-15', active: true })
await to(A, 'POST', '/admin/finance/banks', { account_name: 'حساب قديم', active: false })
await to(B, 'POST', '/admin/finance/banks', { label: 'بنك المتجر الثاني', opening_balance: '99.999', opening_date: '2026-11-01', active: true })

// حركاتٌ من الصندوق والبنك
const move = (actor, kind, amount, side, on, more = {}) => to(actor, 'POST', '/admin/finance/transactions', { kind, amount, side, occurred_at: on, ...more }, { referer: '/admin/finance/transactions' })
await move(A, 'owner_deposit', '2000', 'cash', '2026-10-02', { description: 'رأس مال أوّل' })
await move(A, 'owner_deposit', '650.500', 'bank', '2026-10-05')
await move(A, 'expense', '45.250', 'cash', '2026-10-20', { expense_type: 'كهرباء وماء', description: 'فاتورة كهرباء 100%' })
await move(A, 'expense', '120', 'bank', '2026-11-03', { expense_type: 'إيجار' })
await move(A, 'other_income', '33.335', 'bank', '2026-11-10', { description: 'تعويض _تأمين_' })
await move(A, 'cash_to_bank', '400', null, '2026-11-15')
await move(A, 'bank_to_cash', '150.005', null, '2026-12-01')
await move(A, 'owner_withdrawal', '80', 'cash', '2026-12-12')
await move(B, 'owner_deposit', '500', 'cash', '2026-12-02')

// شجرةُ الحسابات وقيودٌ يدويّة
await to(A, 'POST', '/admin/finance/chart', { code: '5910', name: 'ضيافة', type: 'مصروف', notes: 'قهوة' })
await to(A, 'POST', '/admin/finance/chart', { code: '19', name: 'أصول أخرى', type: 'أصل' })
await to(A, 'POST', '/admin/finance/chart', { parent_id: await id(`select id from accounts where business_id = 1 and code = '19'`), code: '1910', name: 'تأمينات مستردّة', type: 'أصل' })
await to(A, 'POST', '/admin/finance/chart', { code: '5920', name: 'حساب بلا حركة', type: 'مصروف' })
const acc = (key) => id(`select id from accounts where business_id = 1 and (system_key = $1 or code = $1) limit 1`, [key])
const cash = await acc('cash'), hosp = await acc('5910'), dep = await acc('1910'), other = await acc('other_income'), cap = await acc('capital')
for (let i = 1; i <= 23; i++)
  await to(A, 'POST', '/admin/finance/journal', { entry_date: `2026-${i % 3 === 0 ? '12' : i % 2 ? '10' : '11'}-${String(1 + (i % 27)).padStart(2, '0')}`, description: `قيد يدويّ ${i}${i % 5 === 0 ? ' تسوية' : ''}`,
    lines: i % 4 === 0
      ? [{ account_id: hosp, debit: `${i}.125`, memo: 'ضيافة' }, { account_id: dep, debit: '2.005' }, { account_id: cash, credit: (i + 2.13).toFixed(3) }]
      : [{ account_id: i % 2 ? hosp : cash, debit: `${i}.500`, credit: null }, { account_id: i % 2 ? cash : other, credit: `${i}.500`, memo: i % 3 ? null : 'ملاحظة' }] })
await to(A, 'POST', `/admin/finance/journal/${await id(`select id from journal_entries where description = 'قيد يدويّ 4'`)}/reverse`, { reason: 'كُتب مرّتين' })
await to(A, 'POST', '/admin/finance/chart/' + (await acc('5920')) + '/toggle', {})

// الأصول: خمسةٌ، أُهلك بعضُها، وبيع واحد
const asset = (b) => to(A, 'POST', '/admin/finance/assets', b, { referer: '/admin/finance/assets' })
await asset({ name: 'ثلاجة عرض', code: 'FA-1', category: 'ثلاجات', purchased_at: '2026-08-15', cost: '1200', salvage_value: '100', life_months: 36, paid_from: 'bank' })
await asset({ name: 'سيّارة توصيل', category: 'مركبات', purchased_at: '2026-10-01', cost: '3500.750', life_months: 7, paid_from: 'payable' })
await asset({ name: 'كراسي', category: 'أثاث', purchased_at: '2026-09-10', cost: '99.999', life_months: 3 })
await to(A, 'POST', '/admin/finance/assets/depreciate', { month: '2026-10' }, { referer: '/admin/finance/assets' })
await asset({ name: 'حاسوب', category: 'تصنيف خاصّ', purchased_at: '2026-12-01', cost: '410.005', salvage_value: '10', life_months: 24, paid_from: 'cash' })
await asset({ name: 'مكنسة', purchased_at: '2026-12-20', cost: '15', life_months: 12 })
await to(A, 'POST', `/admin/finance/assets/${await id(`select id from fixed_assets where name = 'كراسي'`)}/dispose`, { disposed_at: '2026-12-05', amount: '40', received_in: 'cash' }, { referer: '/admin/finance/assets' })
await to(A, 'DELETE', '/admin/finance/assets/categories', { category: 'معدات' }, { referer: '/admin/finance/assets' })

// الرواتب: أكتوبر مصروفةٌ كلّها، نوفمبر معتمدةٌ صُرف منها سطر، ديسمبر مسودة
const pay = { referer: '/admin/payroll' }
const runOf = (m) => id(`select id from payroll_runs where business_id = 1 and period = $1`, [m + '-01'])
const lineOf = (run, who) => id(`select l.id from payroll_lines l join users u on u.id = l.user_id where payroll_run_id = $1 and u.email = $2`, [run, who + '@poc.test'])
for (const m of ['2026-10', '2026-11', '2026-12']) await to(A, 'POST', '/admin/payroll', { period: m }, pay)
const [oct, nov, dec] = [await runOf('2026-10'), await runOf('2026-11'), await runOf('2026-12')]
await to(A, 'PUT', `/admin/payroll/lines/${await lineOf(oct, 'accountant_a')}`, { basic: '350.500', allowances: '40.250', overtime: '12.125', notes: 'ساعات', items: [{ type: 'absence', amount: '10.005', reason: 'يوم' }, { type: 'other', amount: '2.500' }] }, pay)
await to(A, 'PUT', `/admin/payroll/lines/${await lineOf(nov, 'sales_a')}`, { basic: '280', allowances: '0', overtime: '0', deductions: '15.750' }, pay)
await to(A, 'PUT', `/admin/payroll/lines/${await lineOf(dec, 'cashier_a')}`, { basic: '233.333', allowances: '16.667', overtime: '5', items: [{ type: 'lateness', amount: '3.333', reason: 'تأخّر' }] }, pay)
await to(A, 'POST', `/admin/payroll/${oct}/approve`, {}, pay)
await to(A, 'POST', `/admin/payroll/${nov}/approve`, {}, pay)
const ids = async (run) => (await q('select id from payroll_lines where payroll_run_id = $1 order by id', [run])).map((r) => Number(r.id))
await to(A, 'POST', `/admin/payroll/${oct}/pay`, { lines: await ids(oct), paid_at: '2026-11-02', from: 'bank' }, { referer: '/admin/payroll/payments' })
await to(A, 'POST', `/admin/payroll/${nov}/pay`, { lines: [await lineOf(nov, 'sales_a')], paid_at: '2026-12-02', from: 'cash' }, { referer: '/admin/payroll/payments' })
await to(B, 'POST', '/admin/payroll', { period: '2026-12' }, pay)
const rate = (b) => to(A, 'POST', '/admin/payroll/social-protection', { party: 'employer', rate_percent: '12.500', wage_basis: 'gross', effective_from: '2026-01-01', ...b }, { referer: '/admin/payroll/social-protection' })
await rate({ branch_code: 'pension', ceiling: '3000' })
await rate({ branch_code: 'pension', party: 'employee', rate_percent: '7.5' })
await rate({ branch_code: 'Injury', rate_percent: '1', wage_basis: 'basic', effective_to: '2026-11-30', notes: 'إصابات العمل' })

// كشفُ بنكٍ مستورد
const csv = 'التاريخ,البيان,المرجع,المبلغ\n2026-10-06,إيداع المالك,R1,650.500\n2026-11-04,إيجار,R2,-120.000\n2026-11-12,تعويض,R3,33.335\n2026-11-17,تحويل,,400\n2026-12-02,سحب,,-150.005\n2026-12-03,رسوم,F9,-2.500\n'
await to(A, 'POST', '/admin/bank/import', { bank_account_id: String(await id(`select id from bank_accounts where label = 'بنك مسقط — جارٍ'`)) }, { files: { statement: { name: 'statement.csv', data: csv } }, referer: '/admin/finance/statement' })
}
/** مصروفاتٌ مستحقّةٌ لم تُدفع: متأخّرٌ، واليوم، وقريبٌ، وبلا أجل */
async function unpaid() {
  for (const [description, amount, due] of [['إيجار متأخّر', '210.500', '2026-12-10'], ['كهرباء اليوم', '18.005', '2026-12-23'], ['ماء', '6', '2026-12-29'], ['بلا أجل', '12', null], ['بعيد', '40', '2027-02-01']])
    await to(A, 'POST', '/admin/expenses', { type: 'إيجار', description, amount, spent_at: '2026-12-05', status: 'غير مدفوع', due_date: due, method: 'نقدي' }, { referer: '/admin/expenses' })
}
await db.end()
