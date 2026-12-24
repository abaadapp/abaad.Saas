// C7 — حكمٌ مطلق لا مقارنة: أرقامُ القسم تُحسب هنا من صفوف القاعدة أعدادًا صحيحةً بالبيسة، ويُسأل النظامان كلٌّ وحدَه.
//   node c7/baisa.mjs      المسيرةُ وقيدُها وصرفُها، والمصروفُ الشهريّ، والذممُ والبنوكُ كما تعرضها الشاشات، وعكسُ القيد، وعزلُ متجرٍ عن آخر في كلّ مسارٍ له معرّف
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, fetchPage, gaps, jarOf, L, N, q } from '../auto/lib.mjs'
import { ids, SAUD, saud } from './together_world.mjs'
import { createBaseline, deltaOf, dropBaseline, dumpState, restoreBaseline } from './runner.mjs'
let bad = 0, n = 0
const say = (side, name, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} [${side}] ${name}: ${JSON.stringify(got)}${ok ? '' : ` ≠ ${JSON.stringify(want)}`}`) }
/** مبلغُ الشاشة بالبيسة — وما له كسرٌ دونها يُعرض كما هو فيسقط */
const B = (v) => { const b = Math.round(v * 1000); return Math.abs(v * 1000 - b) < 1e-6 ? b : v }
const one = async (sql, args) => Object.fromEntries(Object.entries((await q(sql, args))[0]).map(([k, v]) => [k, typeof v === 'string' && /^-?\d+$/.test(v) ? Number(v) : v]))
const val = async (sql, args) => Object.values(await one(sql, args))[0]
/** رصيدُ حسابٍ للمتجر 1 (مدينٌ ناقص دائن) — بالبيسة من سطور القيود */
const balance = (key) => val(`select coalesce(sum(((l.debit - l.credit) * 1000)::bigint), 0)::text from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 1 and a.system_key = $1`, [key])
const ledger = () => q(`select l.account_id as a, sum(((l.debit - l.credit) * 1000)::bigint)::text as b from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = 1 group by 1 having sum(l.debit - l.credit) <> 0 order by 1`)
const id = (table, b = 1, where = 'true') => val(`select id::text from ${table} where business_id = ${b} and ${where} order by id limit 1`)

async function check(side, base) {
  const jar = await jarOf('admin_a')
  const go = async (method, path, body, who = jar) => { const r = await fetchPage(base, who, path, { method, xhr: true, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(who.c['XSRF-TOKEN'] ?? ''), 'Referer': L + '/admin/finance' } }); if (r.status >= 500) say(side, `${method} ${path}`, r.status, '<500'); return r }
  const props = async (path) => (await go('GET', path)).page.props

  // ── الرواتب: مسوّدةُ ديسمبر بسطرٍ يُضاف وسطرٍ يُعدَّل بالبيسة، ثمّ تُعتمد مرّتين ويُصرف سطران
  const run = await id('payroll_runs', 1, `period = '2026-12-01'`), user = (e) => val(`select id::text from users where email = '${e}@poc.test'`), line = async (e) => val(`select id::text from payroll_lines where payroll_run_id = ${run} and user_id = ${await user(e)}`)
  const before = { due: await balance('salaries_payable'), cost: await balance('salaries'), cash: await balance('cash') }
  await go('POST', `/admin/payroll/${run}/lines`, { user_id: await user('inventory_a'), basic: '100.007', allowances: '0', overtime: '0.005' })
  await go('PUT', `/admin/payroll/lines/${await line('cashier_a')}`, { basic: '333.333', allowances: '0.001', overtime: '0.001', deductions: '0.002' })
  await go('POST', `/admin/payroll/${run}/approve`); await go('POST', `/admin/payroll/${run}/approve`)
  await go('POST', `/admin/payroll/${run}/lines`, { user_id: await user('admin_a'), basic: '1', allowances: '0', overtime: '0' }); await go('PUT', `/admin/payroll/lines/${await line('cashier_a')}`, { basic: '1', allowances: '0', overtime: '0', deductions: '0' }); await go('DELETE', `/admin/payroll/lines/${await line('cashier_a')}`); await go('DELETE', `/admin/payroll/${run}`)
  const pay = { lines: [await line('cashier_a'), await line('inventory_a')], paid_at: '2026-12-20', from: 'cash' }
  await go('POST', `/admin/payroll/${run}/pay`, pay); await go('POST', `/admin/payroll/${run}/pay`, pay)
  const s = await one(`select count(*)::text as lines, sum(((basic + allowances + overtime) * 1000)::bigint)::text as gross, sum((deductions * 1000)::bigint)::text as ded, sum((net * 1000)::bigint)::text as net, sum(((basic + allowances + overtime - deductions) * 1000)::bigint)::text as parts, coalesce(sum((net * 1000)::bigint) filter (where paid), 0)::text as paid from payroll_lines where payroll_run_id = ${run}`)
  say(side, 'المسيرة: صافي السطور من أجزائها', s.net, s.parts); say(side, 'المسيرة: المدفوعُ سطران', s.paid, 333333 + 100012)
  say(side, 'المسيرة: مجاميعُها من سطورها، ولم تُمسّ بعد الاعتماد', await one(`select status, (gross * 1000)::bigint::text as gross, (deductions * 1000)::bigint::text as ded, (net * 1000)::bigint::text as net from payroll_runs where id = ${run}`), { status: 'معتمدة', gross: s.gross, ded: s.ded, net: s.net })
  say(side, 'المسيرة: قيدُ استحقاقٍ واحد', await val(`select count(*)::text from journal_entries where sourceable_type = 'App\\Models\\PayrollRun' and sourceable_id = ${run} and source = 'رواتب'`), 1)
  say(side, 'الرواتب: المصروفُ والمستحقُّ والصندوقُ تحرّكت بقدرها', [await balance('salaries') - before.cost, await balance('salaries_payable') - before.due, await balance('cash') - before.cash], [s.gross, -(s.net - s.paid), -s.paid])
  say(side, 'المصروفُ الشهريّ: صفٌّ لكلّ سطرٍ بصافيه ومدفوعه', await one(`select count(*)::text as n, sum((amount * 1000)::bigint)::text as due, sum((coalesce(payroll_paid, 0) * 1000)::bigint)::text as paid from expenses where payroll_run_id = ${run} and deleted_at is null`), { n: s.lines, due: s.net, paid: s.paid })
  const shown = (await props(`/admin/payroll?run=${run}`)).current
  say(side, 'شاشةُ المسيرة', [B(shown.gross), B(shown.deductions), B(shown.net), shown.lines.reduce((t, l) => t + B(l.net), 0)], [s.gross, s.ded, s.net, s.net])

  // ── المصروفُ الشهريّ في الملخّص من الدفتر
  const was = B((await props('/admin/finance/summary?range=month')).period.expenses), cash = await balance('cash')
  for (const [i, a] of ['0.001', '12.345', '1.999'].entries()) await go('POST', '/admin/finance/transactions', { kind: 'expense', amount: a, side: 'cash', expense_type: 'إيجار', description: 'بيسة', occurred_at: '2026-12-15', client_uuid: 'c7-baisa-' + i })
  await go('POST', '/admin/finance/transactions', { kind: 'expense', amount: '1.999', side: 'cash', expense_type: 'إيجار', description: 'بيسة', occurred_at: '2026-12-15', client_uuid: 'c7-baisa-2' })
  const month = await val(`select sum(((l.debit - l.credit) * 1000)::bigint)::text from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 1 and a.type = 'مصروف' and coalesce(a.system_key, '') not in ('cogs') and e.entry_date between '2026-12-01' and '2026-12-31'`)
  const summary = await props('/admin/finance/summary?range=month')
  say(side, 'مصروفُ الشهر زاد بما كُتب، والمكرَّرُ مرّةً', [B(summary.period.expenses) - was, await balance('cash') - cash], [14345, -14345]); say(side, 'مصروفُ الشهر على الشاشة هو الدفتر', B(summary.period.expenses), month)
  say(side, 'الربحُ = المبيعات − الكلفة − المصروف', B(summary.period.profit), B(summary.period.sales) - B(summary.period.cogs) - B(summary.period.expenses))

  // ── عكسُ القيد: كلُّ حسابٍ يعود كما كان، والعكسُ مرّةً واحدة
  const [a, b] = (await q(`select id from accounts where business_id = 1 and system_key in ('cash', 'capital') order by id`)).map((r) => Number(r.id)), start = await ledger()
  await go('POST', '/admin/finance/journal', { entry_date: '2026-12-10', description: 'بيسة', lines: [{ account_id: a, debit: '7.777', credit: '' }, { account_id: b, debit: '', credit: '7.777' }] })
  const entry = await val(`select max(id)::text from journal_entries where business_id = 1`), moved = await ledger()
  say(side, 'القيدُ حرّك حسابين بمقداره', moved.filter((r) => !start.some((o) => o.a === r.a && o.b === r.b)).length, 2)
  for (let i = 0; i < 2; i++) await go('POST', `/admin/finance/journal/${entry}/reverse`, { reason: 'خطأ' })
  say(side, 'العكس: كلُّ حسابٍ في الدفتر كما كان', (await ledger()).filter((r, i) => r.a !== start[i]?.a || r.b !== start[i]?.b), []); say(side, 'العكس: مرّةً واحدة، والأصلُ باقٍ مختومًا', await one(`select (select count(*)::text from journal_entries where reverses_id = ${entry}) as n, reversed_at is not null as stamped from journal_entries where id = ${entry}`), { n: 1, stamped: true })

  // ── البنوك: رصيدُ كلّ حسابٍ على الشاشة من سطور حسابه
  const banks = (await props('/admin/finance')).accounts
  for (const bank of banks) say(side, `رصيدُ البنك ${bank.id}`, B(bank.balance), await val(`select coalesce(sum(((l.debit - l.credit) * 1000)::bigint), 0)::text from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 1 and a.business_id = 1 and a.code = $1`, [bank.account_code]))
  const total = await props('/admin/finance/summary?range=month'); say(side, 'مجموعُ البنوك على الملخّص', B(total.bank), banks.reduce((t, k) => t + B(k.balance), 0)); say(side, 'الصندوقُ على الملخّص', B(total.cash), await balance('cash'))

  // ── الذمم: باقي كلّ فاتورةٍ = إجماليُّها − ما خُصّص لها ممّا لم يُلغَ ولم يرتدّ شيكُه − إشعاراتُها الدائنة + المدينة
  const R = await props('/admin/finance/receivables')
  const due = await q(`select i.id::int, ((i.total - coalesce((select sum(x.amount) from customer_payment_allocations x join customer_payments p on p.id = x.customer_payment_id where x.customer_invoice_id = i.id and p.cancelled_at is null and p.cheque_status is distinct from 'مرتجع'), 0) - coalesce((select sum(c.amount) from customer_credit_notes c where c.customer_invoice_id = i.id), 0) + coalesce((select sum(d.amount) from customer_debit_notes d where d.customer_invoice_id = i.id), 0)) * 1000)::bigint::text as b from customer_invoices i where i.business_id = 1 and i.status = 'صادرة'`)
  const left = new Map(due.map((r) => [r.id, Number(r.b)])), invoiced = [...left.values()].filter((v) => v > 0).reduce((t, v) => t + v, 0)
  say(side, 'الذمم: باقي كلّ فاتورة', R.invoices.map((i) => [i.id, B(i.outstanding)]), R.invoices.map((i) => [i.id, left.get(i.id)]))
  say(side, 'الذمم: مجموعُ الفواتير، والإجماليُّ بغير المفوتَر', [R.invoices.reduce((t, i) => t + B(i.outstanding), 0), B(R.totals.total)], [invoiced, invoiced + B(R.totals.uninvoiced)]); say(side, 'الذمم: أعمارُها تجمع المفوتَر', R.aging.buckets.reduce((t, k) => t + B(k.amount ?? k.total ?? 0), 0), invoiced)

  // ── الدفترُ كلُّه: لا قيدَ مختلٌّ ولا كسرَ دون البيسة
  say(side, 'الدفتر: لا قيدَ غيرُ متوازن', await val(`select count(*)::text from (select 1 from journal_lines group by journal_entry_id having sum(debit) <> sum(credit)) x`), 0)
}

/** متجرُ سعود: الأقسامُ الأربعة على بنكين وصندوق. كلُّ رقمٍ متوقَّعٍ هنا مكتوبٌ بيدٍ بالبيسة لا مقروءٌ من النظام */
async function together(side, base) {
  for (const p of saud) await q(p)
  const jar = await jarOf(SAUD), key = (k) => 'c7-saud-' + k
  const go = async (method, path, body) => { const r = await fetchPage(base, jar, path, { method, xhr: true, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? ''), 'Referer': L + '/admin/finance' } }); if (r.status >= 500) say(side, `سعود: ${method} ${path}`, r.status, '<500'); return r }
  const post = (path, body = {}) => go('POST', path, body), together = (n, path, body) => Promise.all(Array.from({ length: n }, () => post(path, body)))
  const sum = (key) => val(`select coalesce(sum(((l.debit - l.credit) * 1000)::bigint), 0)::text from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 5 and a.system_key = $1`, [key])
  const entries = (type, at, source) => val(`select count(*)::text from journal_entries where business_id = 5 and sourceable_type = $1 and sourceable_id = $2 and ($3::text is null or source = $3)`, ['App\\Models\\' + type, at, source ?? null])
  for (const [name, opening] of [['بنك سعود', '5000'], ['بنك ثانٍ', '1000.5']]) await post('/admin/finance/banks', { bank_name: name, opening_balance: opening, opening_date: '2026-01-01' })
  const [b1, b2] = (await q('select id::int as id from bank_accounts where business_id = 5 order by id')).map((r) => r.id)
  await post('/admin/finance/transactions', { kind: 'owner_deposit', amount: '700.007', side: 'cash', description: 'إيداع', occurred_at: '2026-12-01' })
  // سندان: 315.006 يُدفع كلُّه من الثاني لحظةَ اعتماده (ثلاثُ ضغطاتٍ معًا)، و105.110 على دفعتين من الأوّل والصندوق
  const bills = []; for (const [ref, subtotal, tax] of [['Z-1', '300.005', '15.001'], ['Z-2', '100.105', '5.005']]) { await post('/admin/purchases/invoices', { supplier_id: ids.supplier, supplier_ref: ref, issued_at: '2026-12-03', subtotal, tax }); bills.push(await val(`select id::text from supplier_invoices where business_id = 5 and supplier_ref = $1`, [ref])) }
  const U = (i, what) => `/admin/purchases/invoices/${bills[i]}/${what}`
  await together(3, U(0, 'approve'), { pay_now: 1, pay_from: 'bank', bank_account_id: b2 }); await together(3, U(1, 'approve'), { pay_now: 0 })
  await together(3, U(1, 'pay'), { request_key: key('pay-1'), amount: '40.001', paid_at: '2026-12-14', from: 'bank', bank_account_id: b1 }); await post(U(1, 'pay'), { request_key: key('pay-2'), amount: '0.001', paid_at: '2026-12-14', from: 'cash' }); await together(2, U(1, 'pay'), { request_key: key('pay-3'), amount: '999', paid_at: '2026-12-14', from: 'cash' })
  say(side, 'سعود: السندان — المدفوعُ وحالُ الاعتماد', (await q(`select (total * 1000)::bigint::int as total, (paid * 1000)::bigint::int as paid, approval_status as st from supplier_invoices where business_id = 5 order by id`)).map((x) => [x.total, x.paid, x.st]), [[315006, 315006, 'معتمد'], [105110, 40002, 'معتمد']])
  // مصروفان: 45.505 تحويلًا من البنك الرئيسيّ (أربعُ ضغطاتٍ بمفتاحٍ واحد)، و3.001 من الصندوق
  await together(4, '/admin/expenses', { type: 'إيجار', amount: '45.505', method: 'تحويل بنكي', spent_at: '2026-12-13', request_key: key('exp-1') }); await post('/admin/expenses', { type: 'صيانة', amount: '3.001', method: 'نقدي', spent_at: '2026-12-13' })
  const spent = await q(`select id::int as id, (amount * 1000)::bigint::int as a from expenses where business_id = 5 and payroll_key is null and deleted_at is null order by id`)
  say(side, 'سعود: مصروفان لا ستّة', spent.map((x) => x.a), [45505, 3001]); say(side, 'سعود: لكلّ مصروفٍ قيدٌ واحد', await Promise.all(spent.map((x) => entries('Expense', x.id))), [1, 1])
  // الرواتب: 333.334 + 260.115، تُعتمد ثلاثًا وتُصرف ثلاثًا معًا من البنك
  await post('/admin/payroll', { period: '2026-12' }); const run = await val(`select id::text from payroll_runs where business_id = 5`), staff = (await q(`select id::int as id from payroll_lines where payroll_run_id = ${run} order by id`)).map((x) => x.id)
  await together(3, `/admin/payroll/${run}/approve`); await together(3, `/admin/payroll/${run}/pay`, { lines: staff, paid_at: '2026-12-20', from: 'bank' })
  say(side, 'سعود: قيدُ استحقاقٍ واحدٌ وصرفٌ لا يتكرّر', [await entries('PayrollRun', run, 'رواتب'), await val(`select sum((paid_amount * 1000)::bigint)::text from payroll_lines where payroll_run_id = ${run}`), await sum('salaries_payable')], [1, 593449, 0])
  const shown = async () => { const p = (await go('GET', '/admin/finance')).page.props.accounts, sm = (await go('GET', '/admin/finance/summary?range=month')).page.props; return { banks: p.map((x) => B(x.balance)), bank: B(sm.bank), cash: B(sm.cash), expenses: B(sm.period.expenses), dues: B(sm.dues.invoices) } }
  const all = { banks: [5000000 - 40001 - 45505 - 593449, 1000500 - 315006], cash: 700007 - 1 - 3001, dues: 105110 - 40002 }
  say(side, 'سعود: البنكان والصندوقُ والمستحقُّ على الشاشة', await shown(), { banks: all.banks, bank: all.banks[0] + all.banks[1], cash: all.cash, expenses: await val(`select sum(((l.debit - l.credit) * 1000)::bigint)::text from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 5 and a.type = 'مصروف' and coalesce(a.system_key, '') <> 'cogs' and e.entry_date between '2026-12-01' and '2026-12-31'`), dues: all.dues })
  say(side, 'سعود: ذمّةُ الموردين في الدفتر = باقي السندات، والرواتبُ والإيجارُ في حسابيهما', [await sum('payables'), await sum('salaries'), await sum('rent')], [-all.dues, 593449, 45505])
  // عكسُ دفعةٍ مرّتين معًا: يعود المالُ إلى بنكه وتعود الذمّة، ومرّةً واحدة
  const paidEntry = await val(`select min(id)::text from journal_entries where business_id = 5 and sourceable_type = 'App\\Models\\SupplierInvoice' and sourceable_id = ${bills[0]} and exists (select 1 from journal_lines l join bank_accounts b on b.account_id = l.account_id where l.journal_entry_id = journal_entries.id)`)
  await together(2, `/admin/purchases/invoices/${bills[0]}/payments/${paidEntry}/reverse`, { reason: 'دُفع خطأً' })
  const after = await shown(); say(side, 'سعود: بعد عكس الدفعة', [after.banks, after.dues, await sum('payables'), await val(`select count(*)::text from journal_entries where reverses_id = ${paidEntry}`)], [[all.banks[0], 1000500], all.dues + 315006, -(all.dues + 315006), 1])
  say(side, 'سعود: الدفترُ متوازن قيدًا قيدًا', await val(`select count(*)::text from (select 1 from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = 5 group by e.id having sum(l.debit) <> sum(l.credit)) x`), 0)
  say(side, 'سعود: لم يتحرّك دفترُ متجرٍ آخر', await val(`select count(*)::text from journal_entries e where e.business_id <> 5 and not exists (select 1 from fnd_base.journal_entries b where b.id = e.id)`), 0)
}
/** كلُّ مسارٍ له معرّف: صاحبُ المتجر 2 يطلبه بمعرّفٍ من المتجر 1 بمدخلٍ سليم، فلا يُجاب ولا يتبدّل صفّ */
async function isolation(side, base) {
  await q(`insert into paymob_settlement_items (business_id, paymob_settlement_id, source, amount, booked, created_at, updated_at) select 1, id, 'link', 1, 1, now(), now() from paymob_settlements where business_id = 1 order by id limit 1`)
  const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
  const own = { 'finance/assets': 'fixed_assets', 'finance/banks': 'bank_accounts', 'finance/chart': 'accounts', 'finance/cheques': 'customer_payments', 'finance/journal': 'journal_entries', 'finance/payment-links': 'customer_payment_links', 'finance/paymob-settlement-items': null, 'finance/paymob-settlements': 'paymob_settlements', 'finance/receivables': 'customers', 'finance/statement': 'bank_accounts', 'finance/transactions': 'transactions', 'payroll/lines': null, 'payroll/social-protection': 'social_protection_rates', 'payroll': 'payroll_runs' }
  const odd = { 'finance/paymob-settlement-items': 'select i.id::text from paymob_settlement_items i join paymob_settlements s on s.id = i.paymob_settlement_id where s.business_id = 1 limit 1', 'payroll/lines': 'select l.id::text from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = 1 limit 1' }
  const mine = await id('customers', 2), body = { basic: 1, allowances: 0, overtime: 0, deductions: 0, amount: 1, reason: 'خطأ', items: ['link:1'], note: 'كشف رقم 7', through: '2026-12-31', order_ids: [1], allow_credit_sales: true, credit_limit: 5, payment_terms_days: 5, name: 'اسم', code: '9999', type: 'مصروف', bank_name: 'بنك', opening_balance: 1, opening_date: '2026-01-01', user_id: await val(`select id::text from users where email = 'cashier_b@poc.test'`), lines: [1], paid_at: '2026-12-20', from: 'cash', branch_code: 'x', party: 'employer', rate_percent: 1, wage_basis: 'gross', effective_from: '2026-06-01', disposed_at: '2026-12-20', proceeds: 1, occurred_at: '2026-12-20', settled_on: '2026-12-20', side: 'cash', customer_id: mine }
  const routes = [...readFileSync(resolve(import.meta.dirname, 'routes.md'), 'utf8').matchAll(/^\| (\w+) (\/admin\/\S*\{\S*)/gm)].map((m) => [m[1], m[2]]), jar = await jarOf('admin_b'), got = {}; let asked = 0
  for (const [method, uri] of routes) {
    const key = Object.keys(own).filter((k) => uri.startsWith(`/admin/${k}/`)).sort((x, y) => y.length - x.length)[0], sql = odd[key]
    const at = sql ? (await q(sql))[0]?.id : await id(own[key]).catch(() => null)
    if (at === null || at === undefined) { say(side, `عزل: لا صفَّ يُطلب لـ${uri}`, null, 'صفّ'); continue }
    const r = await fetchPage(base, jar, uri.replace(/\{\w+\??\}/, at), { method, xhr: true, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? ''), 'Referer': L + '/admin/finance' } })
    asked++; (got[r.status] ??= []).push(`${method} ${uri}`)
  }
  // كشفُ بنكٍ بمعرّفٍ غريب يفتح حسابَ صاحبه (كما في Laravel) — والمفحوصُ أنّه لا يعرض حسابًا لغيره
  say(side, `عزل: ${asked} مسارًا بمعرّفٍ من متجرٍ آخر — ما لم يُجب بـ404`, Object.entries(got).filter(([s]) => s !== '404').flatMap(([s, u]) => u.map((x) => `${s} ${x}`)), ['200 GET /admin/finance/statement/{id?}'])
  const delta = await deltaOf(baseDump, await dumpState(gaps().db_noise.map((x) => x.table)))
  say(side, 'عزل: لم يتبدّل صفٌّ في القاعدة كلّها', Object.keys(delta), [])
  // ولا اسمَ من المتجر 1 في صفحات المتجر 2
  const names = (await q(`select distinct name as n from customers where business_id = 1 and length(name) > 3 and name not in (select name from customers where business_id = 2) union select reference from transactions where business_id = 1 and reference not in (select reference from transactions where business_id = 2) union select bank_name from bank_accounts where business_id = 1 and bank_name is not null and bank_name not in (select coalesce(bank_name, '') from bank_accounts where business_id = 2) union select iban from bank_accounts where business_id = 1 and iban is not null`)).map((r) => r.n).filter(Boolean)
  const pages = ['/admin/finance', '/admin/finance/statement', '/admin/finance/chart', '/admin/finance/journal', '/admin/finance/assets', '/admin/finance/summary', '/admin/finance/dues', '/admin/finance/transactions', '/admin/finance/receivables', '/admin/finance/cheques', '/admin/finance/uncollected', '/admin/finance/payment-links', '/admin/payroll', '/admin/payroll/payments', '/admin/payroll/advances', '/admin/payroll/end-of-service', '/admin/payroll/social-protection']
  const leaks = []
  for (const u of pages) { const r = await fetchPage(base, jar, u, { xhr: true }), text = JSON.stringify(r.page?.props ?? r.json ?? r.text ?? ''); for (const x of names) if (text.includes(JSON.stringify(x).slice(1, -1))) leaks.push(`${u}: ${x}`) }
  say(side, `عزل: ${names.length} اسمًا ومرجعًا من المتجر 1 في ${pages.length} صفحةً للمتجر 2`, leaks, [])
}
for (const a of ['admin_a', 'admin_b', SAUD]) await jarOf(a)
await createBaseline()
try {
  for (const [side, base] of [['Laravel', L], ['Node', N]]) { await restoreBaseline(); await check(side, base); await restoreBaseline(); await together(side, base); await restoreBaseline(); await isolation(side, base) }
} finally { await restoreBaseline().finally(dropBaseline) }
console.log(`${bad ? 'FAIL' : 'ok'} baisa: ${n} حكمًا على النظامين، ${bad} ساقط`)
await db.end(); process.exit(bad ? 1 : 0)
