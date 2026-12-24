// T2 — عزل متجرين + كتابة ماليّة بالبيسة: «تسجيل مصروف» من Laravel ومن AdonisJS على القاعدة المعزولة نفسها.
//   node t2/run.mjs            كلّ المجموعات
// المجموعات: A تطابق الصفوف حقلًا حقلًا · B العزل ومحاولات العبور · C التزامن · D المجاميع بالبيسة
import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path'
import { login, send, mark, since, q, db, L, N, POC, sleep } from './lib.mjs'

const results = []; const findings = []
const check = (group, name, ok, detail = '') => { results.push({ group, name, ok, detail }); console.log(`${ok ? '✓' : '✗'} [${group}] ${name}${ok || !detail ? '' : ' — ' + detail}`) }
const SHOPS = [1, 2]

async function reset() {
  await q(`delete from journal_lines where journal_entry_id in (select id from journal_entries where business_id = any($1))`, [SHOPS])
  await q(`update expenses set transaction_id = null where business_id = any($1)`, [SHOPS])
  await q(`delete from journal_entries where business_id = any($1)`, [SHOPS])
  await q(`delete from expense_branch_allocations where expense_id in (select id from expenses where business_id = any($1))`, [SHOPS])
  await q(`delete from expenses where business_id = any($1)`, [SHOPS])
  await q(`delete from transactions where business_id = any($1)`, [SHOPS])
  await q(`delete from activity_logs where business_id = any($1) and (description like 'سجّل مصروف%' or description like 'تعذّر ترحيل%')`, [SHOPS])
}
async function sidOf(jar) { return (await q('select id from sessions where user_id = $1 order by last_activity desc, id limit 1', [jar.id]))[0]?.id }
async function flashOf(jar) {
  const row = (await q(`select convert_from(decode(payload, 'base64'), 'UTF8')::jsonb as p from sessions where id = $1`, [jar.sid]))[0]?.p ?? {}
  const bag = row.errors?.default ?? row.errors ?? null
  const messages = bag?.messages ?? bag ?? {}
  const reduce = (t) => /^SQLSTATE\[\w+\]/.exec(String(t))?.[0] ?? t // خطأ القاعدة يضمّ الاستعلام وقيمه: يُردّ إلى رمزه
  const errors = Object.fromEntries(Object.entries(messages ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, [v].flat().map(reduce)]))
  return { errorKeys: Object.keys(messages ?? {}).sort(), errors, toast: row.toast ?? null }
}
const accounts = {}; for (const a of await q('select id, business_id, system_key, code from accounts where business_id = any($1)', [SHOPS])) accounts[a.id] = `${a.system_key ?? '-'}/${a.code}`
const branches = {}; for (const b of await q('select id, business_id from branches where business_id = any($1) and deleted_at is null order by id', [SHOPS])) (branches[b.business_id] ??= []).push(b.id)
const person = (s) => (typeof s === 'string' ? s.replace(/_[ab]\b/g, '_X') : s)
const recent = (ts) => ts !== null && Math.abs(new Date(ts.replace(' ', 'T') + 'Z').getTime() - Date.now()) < 6 * 3600e3

/** الصفوف المكتوبة بعد إزالة ما يختلف حتمًا (المعرّفات، المتجر، اسم المستخدم) — وما سواها يُقارَن حرفًا */
function normalise(d, shop) {
  const out = {}; const E = d.rows.expenses.map((r) => r.id); const T = d.rows.transactions.map((r) => r.id); const J = d.rows.journal_entries.map((r) => r.id)
  const br = (id) => (id === null ? null : 'branch#' + branches[shop].indexOf(id))
  // _stamped: created_at = updated_at عند الإدراج. صفّا expenses وjournal_entries يُحدَّثان لاحقًا في الطلب نفسه عند Laravel (transaction_id؛ posted/posted_at)
  // فيتقدّم updated_at ثانيةً واحدة إن عبرت الكتابةُ حدَّ الثانية بين الإدراج والتحديث — وهذا ما يضمنه Laravel وحده (0 ≤ updated − created ≤ 1s)، وNode يكتب
  // التحديث نفسه بالطابع نفسه فله الحدّ نفسه. يُقارَن النمط «متساويان أو تقدّم ≤ ثانية» للجدولين فقط؛ وغيرهما (وأيّ فارقٍ أكبر أو معكوس) يبقى صارمًا
  const sec = (t) => new Date(String(t).replace(' ', 'T') + 'Z').getTime()
  const stamped = (c, u, advances) => c !== null && c === u ? 'same' : advances && c !== null && u !== null && sec(u) - sec(c) > 0 && sec(u) - sec(c) <= 1000 ? 'same' : `c=${c !== null},u=${u !== null}${c !== null && u !== null ? ',d=' + (sec(u) - sec(c)) : ''}`
  const strip = (r, extra = {}, advances = false) => { const { id, created_at, updated_at, business_id, ...rest } = r; return { ...rest, ...extra, _stamped: stamped(created_at, updated_at, advances), _shop: business_id === undefined ? undefined : business_id === shop ? 'own' : 'OTHER' } }
  out.expenses = d.rows.expenses.map((r) => strip(r, { transaction_id: r.transaction_id === null ? null : 'T' + T.indexOf(r.transaction_id), branch_id: br(r.branch_id), employee_name: person(r.employee_name) }, true))
  out.transactions = d.rows.transactions.map((r) => strip(r, { branch_id: br(r.branch_id), employee_name: person(r.employee_name) }))
  out.journal_entries = d.rows.journal_entries.map((r) => strip(r, { branch_id: br(r.branch_id), sourceable_id: 'E' + E.indexOf(r.sourceable_id), posted_at: r.posted_at === null ? null : 'set' }, true))
  out.journal_lines = d.rows.journal_lines.map((r) => strip(r, { journal_entry_id: 'J' + J.indexOf(r.journal_entry_id), account_id: accounts[r.account_id] ?? 'FOREIGN ACCOUNT' }))
  out.activity_logs = d.rows.activity_logs.map((r) => strip(r, { user_id: 'U', user_name: person(r.user_name), description: person(r.description).replace(/^(تعذّر ترحيل قيد مصروف: )[\s\S]*$/, '$1<نصّ خطأ القاعدة — يختلف بين المشغّلين>') }))
  out.expense_branch_allocations = d.rows.expense_branch_allocations
  out.others = d.others
  return out
}
function diff(a, b, path = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return []
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return [`${path}: Laravel=${JSON.stringify(a)} Node=${JSON.stringify(b)}`]
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]); return [...keys].flatMap((k) => diff(a[k], b[k], path ? `${path}.${k}` : k))
}

await reset()
const A = await login('admin_a'); const B = await login('admin_b'); A.sid = await sidOf(A); B.sid = await sidOf(B)
check('setup', 'دخول مالكَي المتجرين', A.loginStatus === 302 && B.loginStatus === 302 && !!A.sid && !!B.sid)

// ───────── A · تطابق الصفوف: الحالة نفسها تُرسل إلى Laravel في متجر وإلى AdonisJS في المتجر الآخر، وتتبادل الأدوار كلّ حالة
const long = (n) => 'ط'.repeat(n)
const CASES = [
  ['مبلغ بثلاث خانات، نقد', { type: 'إيجار', description: 'شهر ديسمبر', amount: '12.345', method: 'نقدي', spent_at: '2026-12-10' }],
  ['بيسة واحدة', { type: 'إيجار', amount: '0.001', spent_at: '2026-12-10' }],
  ['نصف بيسة 0.0005', { type: 'تسويق', amount: '0.0005', spent_at: '2026-12-10' }],
  ['أقلّ من نصف بيسة 0.0004', { type: 'تسويق', amount: '0.0004', spent_at: '2026-12-10' }],
  ['1.0005 (حدّ التقريب)', { type: 'صيانة', amount: '1.0005', spent_at: '2026-12-10' }],
  ['1.0015', { type: 'صيانة', amount: '1.0015', spent_at: '2026-12-10' }],
  ['2.675', { type: 'صيانة', amount: '2.675', spent_at: '2026-12-10' }],
  ['0.0015', { type: 'صيانة', amount: '0.0015', spent_at: '2026-12-10' }],
  ['خانات كثيرة 12.3456789', { type: 'نقل وتوصيل', amount: '12.3456789', spent_at: '2026-12-11' }],
  ['2.00049999999999999999 (float يخالف العشريّ)', { type: 'مواد خام', amount: '2.00049999999999999999', spent_at: '2026-12-11' }],
  ['صيغة أُسّيّة 1e2', { type: 'كهرباء وماء', amount: '1e2', spent_at: '2026-12-11' }],
  ['.5', { type: 'كهرباء وماء', amount: '.5', spent_at: '2026-12-11' }],
  ['5.', { type: 'كهرباء وماء', amount: '5.', spent_at: '2026-12-11' }],
  ['عدد JSON 10.5', { type: 'نوع غير معروف', amount: 10.5, spent_at: '2026-12-11' }],
  ['عدد JSON 0.1+0.2', { type: 'نوع غير معروف', amount: 0.1 + 0.2, spent_at: '2026-12-11' }],
  ['عدد JSON صحيح 7', { type: 'نوع غير معروف', amount: 7, spent_at: '2026-12-11' }],
  ['مسافات حول المبلغ', { type: 'إيجار', amount: ' 7.250 ', spent_at: '2026-12-11' }],
  ['أكبر مبلغ يقبله العمود', { type: 'إيجار', amount: '999999999.999', spent_at: '2026-12-12' }],
  ['يتجاوز العمود', { type: 'إيجار', amount: '1000000000', spent_at: '2026-12-12' }],
  ['يتجاوز العمود بالتقريب 999999999.9995', { type: 'إيجار', amount: '999999999.9995', spent_at: '2026-12-12' }],
  ['صفر', { type: 'إيجار', amount: '0', spent_at: '2026-12-12' }],
  ['سالب صفر', { type: 'إيجار', amount: '-0', spent_at: '2026-12-12' }],
  ['سالب', { type: 'إيجار', amount: '-1', spent_at: '2026-12-12' }],
  ['نصّ ليس عددًا', { type: 'إيجار', amount: 'abc', spent_at: '2026-12-12' }],
  ['أرقام عربيّة ١٢', { type: 'إيجار', amount: '١٢', spent_at: '2026-12-12' }],
  ['فاصلة عشريّة 12,5', { type: 'إيجار', amount: '12,5', spent_at: '2026-12-12' }],
  ['مبلغ فارغ', { type: 'إيجار', amount: '', spent_at: '2026-12-12' }],
  ['بلا مبلغ', { type: 'إيجار', spent_at: '2026-12-12' }],
  ['بلا نوع', { amount: '3', spent_at: '2026-12-12' }],
  ['نوع 255 حرفًا', { type: long(255), amount: '3', spent_at: '2026-12-12' }],
  ['نوع 256 حرفًا', { type: long(256), amount: '3', spent_at: '2026-12-12' }],
  ['وصف 256 حرفًا', { type: 'إيجار', description: long(256), amount: '3', spent_at: '2026-12-12' }],
  ['تحويل بنكي', { type: 'إيجار', amount: '45.500', method: 'تحويل بنكي', spent_at: '2026-12-13' }],
  ['شيك', { type: 'تسويق', description: 'إعلان', amount: '20', method: 'شيك', spent_at: '2026-12-13' }],
  ['بطاقة', { type: 'تسويق', amount: '8.125', method: 'بطاقة', spent_at: '2026-12-13' }],
  ['وسيلة غير معروفة (تُعدّ نقدًا)', { type: 'تسويق', amount: '8.125', method: 'محفظة', spent_at: '2026-12-13' }],
  ['وسيلة 51 حرفًا', { type: 'تسويق', amount: '8', method: long(51), spent_at: '2026-12-13' }],
  ['غير مدفوع (لا حركة ولا قيد)', { type: 'إيجار', amount: '300', status: 'غير مدفوع', due_date: '2027-01-05', spent_at: '2026-12-13' }],
  ['حالة غير معروفة', { type: 'إيجار', amount: '30', status: 'معلّق', spent_at: '2026-12-13' }],
  ['بلا تاريخ (اليوم)', { type: 'إيجار', amount: '4.004' }],
  ['تاريخ غير موجود 2026-02-30', { type: 'إيجار', amount: '4', spent_at: '2026-02-30' }],
  ['تاريخ قديم', { type: 'إيجار', amount: '4.100', spent_at: '2025-01-01' }],
  ['نطاق: فرع من فروع المتجر', { type: 'إيجار', amount: '15.750', scope: 'branch', branch_id: 'OWN', spent_at: '2026-12-14' }],
  ['نطاق: فرع متجر آخر', { type: 'إيجار', amount: '15.750', scope: 'branch', branch_id: 'FOREIGN', spent_at: '2026-12-14' }],
  ['نطاق غير معروف', { type: 'إيجار', amount: '15.750', scope: 'galaxy', spent_at: '2026-12-14' }],
  ['محاولة فرض متجر آخر في الجسم', { type: 'إيجار', amount: '9.999', business_id: 'FOREIGN_SHOP', employee_name: 'مزوَّر', reference: 'EXP-1', transaction_id: 1, spent_at: '2026-12-14' }],
  ['أشهر مقدَّمة والسياسة مطفأة (تُهمَل)', { type: 'إيجار', amount: '1200', prepaid_months: 12, spent_at: '2026-12-14' }],
  ['حساب بنكيّ لمتجر آخر والسياسة مطفأة (يُهمَل)', { type: 'إيجار', amount: '60', method: 'تحويل بنكي', bank_account_id: 999, spent_at: '2026-12-14' }],
  ['بعد كلّ ما سبق: مبلغ عاديّ', { type: 'مواد خام', description: 'ختام', amount: '100.100', spent_at: '2026-12-15' }],
]
const jars = { 1: A, 2: B }
const bodyFor = (body, shop) => { const o = { ...body }; const other = shop === 1 ? 2 : 1
  if (o.branch_id === 'OWN') o.branch_id = branches[shop][0]; if (o.branch_id === 'FOREIGN') o.branch_id = branches[other][0]; if (o.business_id === 'FOREIGN_SHOP') o.business_id = other; return o }
async function one(base, shop, body) {
  const m = await mark(); const r = await send(base, 'POST', '/admin/expenses', jars[shop], bodyFor(body, shop))
  const d = await since(m); const f = await flashOf(jars[shop])
  return { status: r.status, to: r.location ? new URL(r.location, L).pathname : null, errorKeys: f.errorKeys, errors: f.errors, toast: f.toast?.msg ?? null, rows: normalise(d, shop), raw: d, notPorted: r.status === 501 ? r.text : null }
}
let i = 0; let amountsWritten = 0
for (const [name, body] of CASES) {
  const [lShop, nShop] = i++ % 2 === 0 ? [1, 2] : [2, 1]
  const viaL = await one(L, lShop, body); const viaN = await one(N, nShop, body)
  const d = diff({ status: viaL.status, to: viaL.to, errorKeys: viaL.errorKeys, errors: viaL.errors, toast: viaL.toast, rows: viaL.rows }, { status: viaN.status, to: viaN.to, errorKeys: viaN.errorKeys, errors: viaN.errors, toast: viaN.toast, rows: viaN.rows })
  const wrote = `${viaL.rows.expenses.length}م/${viaL.rows.transactions.length}ح/${viaL.rows.journal_entries.length}ق`
  amountsWritten += viaL.rows.expenses.length
  const e = viaL.rows.expenses[0]; const t = viaL.rows.transactions[0]; const l = viaL.rows.journal_lines[0]
  const amounts = e ? `مصروف ${e.amount}${t ? ' حركة ' + t.amount : ''}${l ? ' قيد ' + l.debit : ''}` : `رُفض [${viaL.errorKeys.join(',')}]`
  check('A', `${name} — Laravel ${viaL.status} كتب ${wrote} (${amounts})`, d.length === 0, d.slice(0, 4).join(' | ') + (viaN.notPorted ? ' ' + viaN.notPorted : ''))
  if (e && t && e.amount !== t.amount) findings.push(`داخل Laravel نفسه: مبلغ المصروف ${e.amount} ومبلغ حركته ${t.amount} للإدخال ${JSON.stringify(body.amount)}`)
  if (e && l && e.amount !== l.debit) findings.push(`داخل Laravel نفسه: مبلغ المصروف ${e.amount} ومدين قيده ${l.debit} للإدخال ${JSON.stringify(body.amount)}`)
  if (e && e.status === 'مدفوع' && !l) findings.push(`مصروف مدفوع بلا قيد في الدفتر (المبلغ ${e.amount}) للإدخال ${JSON.stringify(body.amount)} — في النظامين`)
}
check('A', `عدد الحالات ${CASES.length}، منها ${amountsWritten} كتبت مصروفًا`, amountsWritten > 20)

// ───────── D1 · المجاميع بالبيسة بعد A: المتجران تلقّيا الإدخالات نفسها (نصفها من كلّ نظام) فيجب أن يتطابقا بيسةً ببيسة
async function totals(shop) {
  const r = (await q(`select
     (select coalesce(sum((amount*1000)::bigint),0) from expenses where business_id=$1 and deleted_at is null) as expenses,
     (select count(*) from expenses where business_id=$1) as expense_rows,
     (select coalesce(sum((amount*1000)::bigint),0) from transactions where business_id=$1 and deleted_at is null) as transactions,
     (select coalesce(sum((l.debit*1000)::bigint),0) from journal_lines l join journal_entries e on e.id=l.journal_entry_id where e.business_id=$1) as debit,
     (select coalesce(sum((l.credit*1000)::bigint),0) from journal_lines l join journal_entries e on e.id=l.journal_entry_id where e.business_id=$1) as credit,
     (select count(*) from journal_entries where business_id=$1) as entries`, [shop]))[0]
  const byAccount = {}; for (const a of await q(`select a.system_key k, sum(((l.debit-l.credit)*1000)::bigint) b from journal_lines l join journal_entries e on e.id=l.journal_entry_id join accounts a on a.id=l.account_id where e.business_id=$1 group by 1 order by 1`, [shop])) byAccount[a.k] = String(a.b)
  const refs = (await q(`select (select string_agg(reference, ',' order by id) from expenses where business_id=$1) e, (select string_agg(reference, ',' order by id) from transactions where business_id=$1) t, (select string_agg(number, ',' order by id) from journal_entries where business_id=$1) j`, [shop]))[0]
  return { ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v)])), byAccount, refs }
}
const t1 = await totals(1); const t2 = await totals(2)
check('D', `مجاميع المتجرين بالبيسة متطابقة (مصروفات ${t1.expenses}، حركات ${t1.transactions}، مدين ${t1.debit}، دائن ${t1.credit})`, diff(t1, t2).length === 0, diff(t1, t2).slice(0, 4).join(' | '))
check('D', 'كلّ متجر: مجموع المدين = مجموع الدائن بالبيسة', t1.debit === t1.credit && t2.debit === t2.credit)
check('D', `أرصدة الحسابات بالبيسة متطابقة بين المتجرين (${Object.keys(t1.byAccount).length} حسابًا)`, JSON.stringify(t1.byAccount) === JSON.stringify(t2.byAccount))
check('D', 'تسلسل المراجع (EXP/TRX/JV) متطابق بين المتجرين', JSON.stringify(t1.refs) === JSON.stringify(t2.refs))
if (t1.expenses !== t1.transactions) findings.push(`مجموع المصروفات (${t1.expenses} بيسة) لا يساوي مجموع الحركات (${t1.transactions}) في المتجر نفسه — في النظامين (المصروف غير المدفوع بلا حركة، وفروق float)`)

// ───────── B · العزل ومحاولات العبور
async function crossed() {
  return (await q(`select
    (select count(*)::int from journal_lines l join journal_entries e on e.id=l.journal_entry_id join accounts a on a.id=l.account_id where a.business_id <> e.business_id) as foreign_account_lines,
    (select count(*)::int from journal_entries e join expenses x on x.id=e.sourceable_id and e.sourceable_type like '%Expense' where x.business_id <> e.business_id) as foreign_source_entries,
    (select count(*)::int from expenses x join transactions t on t.id=x.transaction_id where t.business_id <> x.business_id) as foreign_transactions,
    (select count(*)::int from expenses x join branches b on b.id=x.branch_id where b.business_id <> x.business_id) as foreign_branches,
    (select count(*)::int from journal_entries e join branches b on b.id=e.branch_id where b.business_id <> e.business_id) as foreign_entry_branches`))[0]
}
const c0 = await crossed(); check('B', 'لا صفّ ماليّ يشير إلى متجر آخر (حسابات، قيود، حركات، فروع)', Object.values(c0).every((v) => v === 0), JSON.stringify(c0))
const names = (await q(`select distinct x.business_id, x.employee_name from expenses x where x.business_id = any($1)`, [SHOPS]))
check('B', 'كلّ مصروف كتبه مستخدم متجره (لا اسم مزوَّر ولا متجر مفروض)', names.every((r) => r.employee_name === `مستخدم admin_${r.business_id === 1 ? 'a' : 'b'}`), JSON.stringify(names))
check('B', 'لا مرجع مفروض من الجسم (EXP-1) ولا حركة مفروضة', (await q(`select count(*)::int c from expenses where reference = 'EXP-1'`))[0].c === 0)

const ROLES = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'suspended_a', 'removed_a', 'super', 'psales', 'admin_c', 'admin_d', 'admin_e']
for (const key of ROLES) {
  const out = {}
  for (const [sys, base] of [['Laravel', L], ['Node', N]]) {
    const jar = await login(key); const m = await mark()
    const r = await send(base, 'POST', '/admin/expenses', jar, { type: 'إيجار', amount: '1.111', spent_at: '2026-12-16', description: 'صلاحيات ' + key })
    const d = await since(m)
    out[sys] = { status: r.status, to: r.location ? new URL(r.location, L).pathname : null, wrote: d.rows.expenses.length, shop: d.rows.expenses[0]?.business_id ?? null, entries: d.rows.journal_entries.length }
  }
  const same = JSON.stringify(out.Laravel) === JSON.stringify(out.Node)
  check('B', `${key}: Laravel ${out.Laravel.status}${out.Laravel.to ? '→' + out.Laravel.to : ''} كتب ${out.Laravel.wrote} | Node ${out.Node.status}${out.Node.to ? '→' + out.Node.to : ''} كتب ${out.Node.wrote}`, same, JSON.stringify(out))
}
for (const [name, extra, jarKey] of [['بلا رمز CSRF', { 'X-XSRF-TOKEN': '' }, 'admin_a'], ['رمز CSRF خاطئ', { 'X-XSRF-TOKEN': 'x'.repeat(40) }, 'admin_a']]) {
  const out = {}
  for (const [sys, base] of [['Laravel', L], ['Node', N]]) { const jar = await login(jarKey); const m = await mark(); const r = await send(base, 'POST', '/admin/expenses', jar, { type: 'إيجار', amount: '1' }, extra); out[sys] = { status: r.status, wrote: (await since(m)).rows.expenses.length } }
  check('B', `${name}: Laravel ${out.Laravel.status} | Node ${out.Node.status} — لا كتابة`, JSON.stringify(out.Laravel) === JSON.stringify(out.Node) && out.Node.wrote === 0 && out.Node.status === 419, JSON.stringify(out))
}
{ const out = {}; for (const [sys, base] of [['Laravel', L], ['Node', N]]) { const m = await mark(); const r = await fetch(base + '/admin/expenses', { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json' }, body: '{"type":"x","amount":"1"}' }); out[sys] = { status: r.status, wrote: (await since(m)).rows.expenses.length } }
  check('B', `زائر بلا جلسة: Laravel ${out.Laravel.status} | Node ${out.Node.status} — لا كتابة`, JSON.stringify(out.Laravel) === JSON.stringify(out.Node) && out.Node.wrote === 0, JSON.stringify(out)) }
// جلسة متجر «أ» لا تكتب في «ب» مهما أُرسل: كلّ ما كتبه admin_a بعد العلامة في متجره
{ const m = await mark(); for (const base of [L, N]) for (const body of [{ business_id: 2 }, { business_id: '2', branch_id: branches[2][0] }, { shop: 2, bid: 2, business: { id: 2 } }]) await send(base, 'POST', '/admin/expenses', A, { type: 'إيجار', amount: '2.222', spent_at: '2026-12-16', ...body })
  const d = await since(m); const all = [...d.rows.expenses, ...d.rows.transactions, ...d.rows.journal_entries]
  check('B', `ستّ محاولات لفرض المتجر «ب» من جلسة «أ» (3 لكلّ نظام): كُتب ${d.rows.expenses.length} مصروفات كلّها في «أ»`, d.rows.expenses.length === 6 && all.every((r) => r.business_id === 1) && d.rows.expenses.every((r) => r.branch_id === null)) }
const c1 = await crossed(); check('B', 'بعد كلّ المحاولات: لا صفّ ماليّ يشير إلى متجر آخر', Object.values(c1).every((v) => v === 0), JSON.stringify(c1))

// ───────── C · التزامن على رصيد واحد
async function burst(label, plan) {   // plan: [[base, shop], …]
  const m = await mark(); const before = { 1: await totals(1), 2: await totals(2) }; const t0 = Date.now()
  const rs = await Promise.all(plan.map(([base, shop], k) => send(base, 'POST', '/admin/expenses', jars[shop], { type: 'إيجار', description: `${label} ${k}`, amount: '1.001', spent_at: '2026-12-17' })))
  const ms = Date.now() - t0; await sleep(300); const d = await since(m); const out = {}
  for (const shop of SHOPS) {
    const sent = plan.filter(([, s]) => s === shop).length; if (!sent) continue
    const ex = d.rows.expenses.filter((r) => r.business_id === shop); const en = d.rows.journal_entries.filter((r) => r.business_id === shop); const tr = d.rows.transactions.filter((r) => r.business_id === shop)
    const dup = (xs) => xs.length - new Set(xs).size
    const after = await totals(shop)
    out[shop] = { sent, expenses: ex.length, entries: en.length, dupExp: dup(ex.map((r) => r.reference)), dupTrx: dup(tr.map((r) => r.reference)), dupJv: dup(en.map((r) => r.number)),
      cashMoved: BigInt(before[shop].byAccount.cash ?? 0) - BigInt(after.byAccount.cash ?? 0), balanced: after.debit === after.credit,
      orphan: ex.filter((r) => !en.some((e) => e.sourceable_id === r.id)).length }
  }
  const deadlocks = d.rows.activity_logs.filter((r) => /deadlock/i.test(r.description)).length
  const failed = d.rows.activity_logs.filter((r) => r.description.startsWith('تعذّر')).length
  return { out, ms, deadlocks, failed, statuses: rs.map((r) => r.status) }
}
const rep = (base, shop, n) => Array.from({ length: n }, () => [base, shop])
const say = (b, shop) => { const o = b.out[shop]; return `أُرسل ${o.sent}، كُتب ${o.expenses} مصروفًا و${o.entries} قيدًا، deadlock ${b.deadlocks}، مراجع مكرّرة EXP ${o.dupExp}/TRX ${o.dupTrx}/JV ${o.dupJv}، خرج من الصندوق ${o.cashMoved} بيسة، ${b.ms}ms` }
const sound = (o) => o.balanced && o.orphan === 0 && o.dupJv === 0 && o.cashMoved === BigInt(o.entries) * 1001n
{ const b = await burst('Node×10', rep(N, 1, 10)); const o = b.out[1]
  check('C', `10 طلبات متزامنة عبر AdonisJS على متجر واحد: ${say(b, 1)}`, o.expenses === 10 && o.entries === 10 && o.dupExp === 0 && o.dupTrx === 0 && sound(o) && b.deadlocks === 0) }
{ const b = await burst('Laravel×10', rep(L, 1, 10)); const o = b.out[1]
  check('C', `10 طلبات متزامنة عبر Laravel على متجر واحد — الدفتر سليم (متوازن، لا قيد يتيم، لا رقم قيد مكرّر): ${say(b, 1)}`, sound(o))
  if (o.expenses < 10) findings.push(`Laravel وحده: من 10 مصروفات متزامنة في متجر واحد كُتب ${o.expenses} وسقط ${10 - o.expenses} (deadlock مسجَّل ${b.deadlocks}) — يرى المستخدم «تعذّر الترحيل» ولا يُكتب شيء`)
  if (o.dupExp || o.dupTrx) findings.push(`Laravel وحده: مراجع مكرّرة تحت التزامن — EXP ${o.dupExp}، TRX ${o.dupTrx} (المرجع يُحسب بلا قفل)`) }
{ const b = await burst('مختلط', [...rep(L, 1, 5), ...rep(N, 1, 5)].sort(() => Math.random() - 0.5)); const o = b.out[1]
  check('C', `5 Laravel + 5 AdonisJS متزامنة على متجر واحد — الدفتر سليم: ${say(b, 1)}`, sound(o))
  if (o.dupExp || o.dupTrx) findings.push(`مختلط: مراجع مكرّرة — EXP ${o.dupExp}، TRX ${o.dupTrx}`)
  if (o.expenses < 10) findings.push(`مختلط: كُتب ${o.expenses} من 10 (deadlock ${b.deadlocks})`) }
{ const b = await burst('1L+9N', [[L, 1], ...rep(N, 1, 9)]); const o = b.out[1]
  check('C', `طلب Laravel واحد مع 9 AdonisJS: ${say(b, 1)}`, sound(o) && o.expenses === 10, JSON.stringify(b.statuses)) }
{ const b = await burst('متجران', [...rep(N, 1, 6), ...rep(N, 2, 6)]); const o1 = b.out[1]; const o2 = b.out[2]
  check('C', `6+6 متزامنة على متجرين عبر AdonisJS: كلٌّ كتب 6 في متجره، والدفتران سليمان (${b.ms}ms)`, o1.expenses === 6 && o2.expenses === 6 && sound(o1) && sound(o2)) }
{ const b = await burst('متجران L', [...rep(L, 1, 1), ...rep(L, 2, 1), ...rep(N, 1, 3), ...rep(N, 2, 3)]); const o1 = b.out[1]; const o2 = b.out[2]
  check('C', `متجران × نظامان متزامنة: «أ» كتب ${o1.expenses}/4 و«ب» كتب ${o2.expenses}/4، والدفتران سليمان`, o1.expenses === 4 && o2.expenses === 4 && sound(o1) && sound(o2)) }

// ───────── K · مفتاح النموذج للمصروف (#464): الإرسال المتكرّر يُكتب مرّةً واحدة، ومفتاحٌ بتفاصيل أخرى يُردّ
{
  const mask = (x) => JSON.parse(JSON.stringify(x ?? null).replace(/EXP-\d+/g, 'EXP-#'))
  const stepOf = async (base, shop, body) => { const r = await one(base, shop, body); // _stamped (created_at = updated_at) يتبدّل في Laravel إن عبرت الكتابةُ حدّ الثانية بين إدراج المصروف وتحديثه؛ لا شأن له بمفتاح النموذج فلا يُقارَن هنا
  r.rows.expenses = r.rows.expenses.map((x) => ({ ...x, _stamped: '-', reference: 'EXP-#', request_fingerprint: x.request_fingerprint ? 'set(64)' : null })); r.rows.transactions = r.rows.transactions.map((x) => ({ ...x, reference: 'TRX-#' })); r.rows.journal_entries = r.rows.journal_entries.map((x) => ({ ...x, number: 'JV-#' })); return { status: r.status, to: r.to, errorKeys: r.errorKeys, toast: mask(r.toast), rows: r.rows, notPorted: r.notPorted } }
  const cmp = (name, a, b) => { const d = diff({ ...a, notPorted: undefined }, { ...b, notPorted: undefined }); check('K', `${name}${b.notPorted ? ' ' + b.notPorted : ''}`, d.length === 0, d.slice(0, 4).join(' | ')) }
  const base = (k, o = {}) => ({ type: 'إيجار', description: 'مفتاح ' + k, amount: '12.500', spent_at: '2026-12-16', request_key: k, ...o })
  const orient = [[1, 2], [2, 1]]
  for (const [lShop, nShop] of orient) {
    const tag = `L${lShop}N${nShop}`
    const seq = async (name, steps) => {
      for (let i = 0; i < steps.length; i++) {
        const [label, mk] = steps[i]
        const a = await stepOf(L, lShop, mk(`${name}-${tag}`)); const b = await stepOf(N, nShop, mk(`${name}-${tag}`))
        cmp(`${name} ${label} (${tag})`, a, b)
      }
    }
    await seq('first-replay', [['first send writes', (k) => base(k)], ['same send again is a replay (nothing written)', (k) => base(k)], ['same key, trimmed text is the same request', (k) => base(k, { description: '  مفتاح ' + k + ' ' })]])
    await seq('reused', [['first send', (k) => base(k)], ['same key with another amount is refused on amount', (k) => base(k, { amount: '13.000' })], ['same key with another type is refused', (k) => base(k, { type: 'تسويق' })], ['same key with another date is refused', (k) => base(k, { spent_at: '2026-12-17' })]])
    await seq('two-keys', [['first key', (k) => base(k + '-a', { description: 'نفس البيانات' })], ['second key, same data, writes again', (k) => base(k + '-b', { description: 'نفس البيانات' })]])
    await seq('shape', [['key shorter than 8', () => base('abc')], ['key with a space', () => base('abcdefgh ijkl')], ['key with a dot', () => base('abcdefgh.ijkl')], ['key of 65 characters', () => base('a'.repeat(65))], ['key of 64 characters is accepted', () => base('b'.repeat(64) , { description: 'k64' + tag })], ['key as a number', () => base(12345678)], ['key empty is no key', () => base('', { description: 'بلا مفتاح ' + tag })], ['overlap_reason too long', (k) => base(k, { overlap_reason: 'ط'.repeat(256) })], ['acknowledge_overlap not boolean', (k) => base(k, { acknowledge_overlap: 'maybe' })]])
    // الإعادة بعد حذف الصفّ: «سُجّل من قبل ثمّ حُذف» ولا كتابة
    for (const [sys, base0, shop] of [['L', L, lShop], ['N', N, nShop]]) { void sys; void base0; void shop }
    const kd = () => `deleted-${tag}`
    const a1 = await stepOf(L, lShop, base(kd())); const b1 = await stepOf(N, nShop, base(kd())); cmp(`deleted: first send (${tag})`, a1, b1)
    await q(`update expenses set deleted_at = now() where business_id = $1 and request_key = $2`, [lShop, kd()]); await q(`update expenses set deleted_at = now() where business_id = $1 and request_key = $2`, [nShop, kd()])
    const a2 = await stepOf(L, lShop, base(kd())); const b2 = await stepOf(N, nShop, base(kd())); cmp(`deleted: the same send after the row was deleted is not written again (${tag})`, a2, b2)
    await q(`update expenses set deleted_at = null where business_id = $1 and request_key = $2`, [lShop, kd()]); await q(`update expenses set deleted_at = null where business_id = $1 and request_key = $2`, [nShop, kd()])
  }
  // التشغيل البينيّ على المتجر نفسه: ما كتبه أحد النظامين يعرفه الآخر (البصمة نفسها بالبايت)
  for (const [first, second, fb, sb] of [['Laravel', 'AdonisJS', L, N], ['AdonisJS', 'Laravel', N, L]]) {
    const key = `cross-${first}-${Date.now()}`
    const m0 = await mark(); const w = await send(fb, 'POST', '/admin/expenses', jars[1], base(key)); const d0 = await since(m0)
    const fp0 = d0.rows.expenses.find((r) => r.request_key === key)?.request_fingerprint
    check('K', `${first} writes with a key, then ${second} sees it as a replay: nothing written`, w.status < 400 && !!fp0 && fp0.length === 64, JSON.stringify({ status: w.status, fp0 }))
    const m1 = await mark(); await send(sb, 'POST', '/admin/expenses', jars[1], base(key)); const d1 = await since(m1); const f1 = await flashOf(jars[1])
    check('K', `${second} replays the key written by ${first}: no expense, no entry, no log; toast says it was recorded before`, d1.rows.expenses.length === 0 && d1.rows.journal_entries.length === 0 && d1.rows.activity_logs.length === 0 && /سُجّل من قبل/.test(f1.toast?.msg ?? ''), JSON.stringify({ toast: f1.toast, exp: d1.rows.expenses.length, je: d1.rows.journal_entries.length, logs: d1.rows.activity_logs.map((x) => x.description) }))
    const m2 = await mark(); await send(sb, 'POST', '/admin/expenses', jars[1], base(key, { amount: '99.000' })); const d2 = await since(m2); const f2 = await flashOf(jars[1])
    check('K', `${second}: the same key with another amount is refused on amount against ${first}'s fingerprint`, d2.rows.expenses.length === 0 && f2.errorKeys.join() === 'amount', JSON.stringify({ keys: f2.errorKeys, wrote: d2.rows.expenses.length }))
  }
  // إرسالٌ مزدوجٌ متزامن بالمفتاح نفسه: صفٌّ واحد فقط على كلّ نظام، وبلا deadlock
  for (const [name, base0, shop] of [['Laravel', L, 1], ['AdonisJS', N, 2]]) {
    const key = `race-${name}-${Date.now()}`
    const m = await mark()
    const rs = await Promise.all(Array.from({ length: 6 }, () => send(base0, 'POST', '/admin/expenses', jars[shop], base(key, { description: 'سباق ' + key }))))
    const d = await since(m)
    const rows = d.rows.expenses.filter((r) => r.business_id === shop && r.request_key === key)
    check('K', `${name}: six parallel submits with one key write exactly one expense (wrote ${rows.length}; statuses ${rs.map((r) => r.status)})`, rows.length === 1 && rs.every((r) => r.status < 500))
  }
  // الإقرار بالتداخل: متجر بوضع سندات المورّدين يردّ AdonisJS عليه 501 إن وُجد سند معتمد في الشهر؛ ومن دونه يمضي كالمعتاد
  await q(`insert into settings (business_id, key, value, created_at, updated_at) values (2, 'supplier_bills.mode', 'monthly', now(), now()) on conflict do nothing`)
  { const a = await stepOf(L, 1, base('overlap-nobills')); const b = await stepOf(N, 2, base('overlap-nobills')); cmp('supplier-bill mode set but no approved bill in the month: written as usual', a, b) }
  await q(`delete from settings where business_id = 2 and key = 'supplier_bills.mode'`)
}

// ───────── D2 · الثوابت النهائيّة بالبيسة
for (const shop of SHOPS) {
  const t = await totals(shop)
  const paid = (await q(`select coalesce(sum((amount*1000)::bigint),0)::text s, count(*)::int n from expenses where business_id=$1 and status='مدفوع' and amount > 0`, [shop]))[0]
  const jv = (await q(`select count(*)::int n, count(distinct number)::int d, min(substr(number,4)::int) lo, max(substr(number,4)::int) hi from journal_entries where business_id=$1`, [shop]))[0]
  check('D', `المتجر ${shop}: مدين = دائن = مجموع المصروفات المدفوعة (${t.debit} بيسة، ${paid.n} مصروفًا)`, t.debit === t.credit && t.debit === paid.s, `debit ${t.debit} credit ${t.credit} paid ${paid.s}`)
  check('D', `المتجر ${shop}: أرقام القيود فريدة ومتّصلة (${jv.lo}…${jv.hi} = ${jv.n})`, jv.n === jv.d && jv.hi - jv.lo + 1 === jv.n)
  check('D', `المتجر ${shop}: لكلّ قيد سطران بالضبط ومتوازن`, (await q(`select count(*)::int c from (select e.id from journal_entries e join journal_lines l on l.journal_entry_id=e.id where e.business_id=$1 group by e.id having count(*) <> 2 or sum(l.debit) <> sum(l.credit)) x`, [shop]))[0].c === 0)
}
const c2 = await crossed(); check('B', 'في النهاية: لا صفّ ماليّ يشير إلى متجر آخر', Object.values(c2).every((v) => v === 0), JSON.stringify(c2))

const pass = results.filter((r) => r.ok).length; const fail = results.length - pass
console.log(`\nالنتيجة: ${pass} ناجح، ${fail} ساقط`); for (const f of [...new Set(findings)]) console.log('ملاحظة: ' + f)
writeFileSync(resolve(POC, 'results/t2-results.json'), JSON.stringify({ at: new Date().toISOString(), pass, fail, results, findings: [...new Set(findings)] }, null, 1))
for (const r of results.filter((x) => !x.ok)) console.log(`✗ ساقط: [${r.group}] ${r.name}${r.detail ? ' — ' + String(r.detail).slice(0, 400) : ''}`)
await db.end()
// يخرج بـ1 عند أيّ فحصٍ ساقط (run-all يحكم على t2 بالخروج وحده؛ كان يطبع PASS مع ساقطَين)
process.exitCode = fail ? 1 : 0
