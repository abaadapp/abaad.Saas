// C6 — سجلُّ عمليات البيع: 260 طلبًا مولَّدًا بكلّ حالٍ (قناة، سداد، تجهيز، غطاءُ فاتورةٍ بتحصيلٍ وإشعارٍ وشيك) فوق العالم المبذور؛ الشاشاتُ الثلاث × المرشّحات × الفترات × الفروع × الفاعلين، وملفّا CSV (بايتًا بايتًا) وXLSX (جزءًا جزءًا) وسطرُ السجلّ.
//   node c6/register.mjs [--quick | --mutants[=جزء]]     والطفرات: كلُّ and وor وترتيبٍ وحدٍّ في sales_register.ts يُقلب ثمّ تُقارَن صفحاتٌ مختارة بجواب Laravel المحفوظ (≈ 4 ثوانٍ للطفرة)
import { compareResponses, gaps } from '../auto/lib.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { xlsxDiff } from '../c2/unzip.mjs'
import { POC } from './lib.mjs'
import { restart } from './node.mjs'
import { actor, fetchPage, id, L, N, patch, q, world } from './world.mjs'
const ACTORS = ['admin_a', 'manager_a', 'cashier_a', 'inventory_a', 'admin_b', 'c6_view', 'c6_none', 'c6_finance', 'support:admin_a'], QUICK = process.argv.includes('--quick'), gp = gaps()
export const PATHS = ['/admin/customer-invoices/sales', '/admin/customer-invoices/pos-sales', '/admin/customer-invoices/website-orders']
export const FILTERS = ['', 'per_page=50', 'per_page=100', 'per_page=7', 'page=2', 'page=3&per_page=50', 'page=999', 'page=x', 'q=C6R-1', 'q=موظف', 'q=%25_', 'q=0', 'q=  ', 'q=لا شيء', 'q[]=a', 'source[]=pos', 'q=سالم&source=pos', 'zz=1&q=',
  ...['pos', 'website', 'invoice', 'unknown', 'zz'].flatMap((s) => [`source=${s}`, `source=${s}&per_page=100&state=live`]), ...['website', 'none', '3', '9', '999', 'x', '3x', '03'].map((s) => `seller=${s}`), 'seller=none&source=unknown',
  ...['مدفوع', 'مدفوع جزئيًا', 'غير مدفوع', 'ملغى', 'x'].flatMap((s) => [`payment_state=${s}`, `payment_state=${s}&source=invoice&per_page=50`]), ...['none', 'waiting', 'active', 'done', 'failed', 'x', 'constructor'].map((s) => `prep=${s}&per_page=50`),
  'state=cancelled', 'state=live', 'state=x', 'state=live&payment_state=مدفوع جزئيًا&source=pos', 'range=month', 'range=today', 'range=all', 'range=zz', 'period=year', 'period=custom&from=2026-11-01&to=2026-12-31', 'from=2026-12-10', 'to=2026-12-01', 'from=2026-12-31&to=2026-01-01', 'period=month&month=2026-11']
export const seedOrders = async () => {
  await q(`insert into customers (business_id, name, created_at, updated_at) values (1, 'عميلُ الأغطية', now(), now())`)
  const st = `(array['جديد','مؤكّد','بانتظار السداد','قيد التجهيز','جاهز','خرج للتوصيل','تم التسليم','تم الاستلام','مكتمل','تعذّر التوصيل','ملغي','مسترجع'])`
  await q(`insert into orders (business_id, number, total, subtotal, tax, status, payment_status, balance_due, paid_after_sale, channel, customer_name, user_id, employee_name, branch, branch_id, ordered_at, is_held, scheduled_for, fulfillment_type)
    select case when i % 29 = 0 then 2 else 1 end, 'C6R-' || i, (i * 7919 % 90000) / 1000.0, (i * 7919 % 90000) / 1000.0, 0, ${st}[1 + i * 5 % 12], (array['مدفوع','غير مدفوع','مدفوع','مدفوع جزئيًا'])[1 + i / 3 % 4],
      case when i / 3 % 4 = 3 then (i * 7919 % 90000) / 3000.0 else 0 end, 0, (array['pos','website',null,'pos'])[1 + i % 4], (array['سالم','عميل نقدي',null,'','Sara'])[1 + i % 5], case when i % 3 = 0 then null when i % 7 = 0 then ${id.user.cashier_a} else ${id.user.admin_a} end,
      (array['موظف أ',null,'  ','موظف أ'])[1 + i % 4], (array['الفرع الرئيسي','فرع ٢',''])[1 + i % 3], case when i % 3 = 1 then ${id.b2} else ${id.b1} end, now()::timestamp(0) - (i * 5 || ' hours')::interval, i % 23 = 0,
      case when i % 2 = 0 then now()::timestamp(0) else null end, case when i % 5 = 0 then 'pickup' else null end from generate_series(1, 260) i`)
  // أغطية: كلُّ فاتورةٍ (صادرةٌ وملغاةٌ ومسودّة) على طلباتٍ عدّة، منها الملغى
  for (const [n, k] of ['paid', 'part', 'today', 'dead', 'draft', 'noted', 'late'].entries()) await q(`insert into customer_invoice_orders (customer_invoice_id, order_id) select $1, id from orders where business_id = 1 and number like 'C6R-%' and substr(number, 5)::int % 13 = $2 and substr(number, 5)::int < 120`, [id.invoice[k], n])
  // شيكٌ تحت التحصيل يغطّي فاتورةً مباشرة وأخرى مغطّاة
  const cheque = async (inv, amount, method = 'شيك', cancelled = false) => q(`with p as (insert into customer_payments (business_id, customer_id, number, amount, method, occurred_at, cheque_status, cancelled_at) select 1, customer_id, 'C6R-P' || id || $3::text || $4::boolean, $2, $3::text, current_date, case when $3::text = 'شيك' then 'تحت التحصيل' end, case when $4::boolean then now() end from customer_invoices where id = $1 returning id) insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount) select id, $1, $2 from p`, [inv, amount, method, cancelled])
  await cheque(id.invoice.fresh, 9999); await cheque(id.invoice.today, 100); await cheque(id.invoice.asked, 5)
  await cheque(id.invoice.gone, 9999, 'نقدي'); await cheque(id.invoice.gone, 9999, 'شيك', true) // مدفوعةٌ نقدًا وشيكُها ملغى
  await q(`insert into customer_invoice_preparations (business_id, customer_invoice_id, fulfillment_type, scheduled_for, status, activated_at) values (1, ${id.invoice.fresh}, 'delivery', now(), null, null), (1, ${id.invoice.bounced}, 'pickup', now(), 'جاهز', now()), (1, ${id.invoice.asked}, 'pickup', now(), 'تم الاستلام', now())`)
  await q(`insert into activity_logs (business_id, user_id, user_name, action, subject_id, description, created_at, updated_at) select 1, case when i % 2 = 0 then ${id.user.manager_a} else ${id.user.admin_a} end, 'مدير #' || i, 'checkout', id, 'بيع', now(), now() from (select id, row_number() over (order by id) i from orders where business_id = 1) o where i % 3 <> 0`)
}
let n = 0
const bad = [], note = (who, path, diffs) => { n++; if (diffs.length) bad.push({ who, path, diffs: diffs.slice(0, 4) }) }
const pool = async (tasks, size = 6) => { let i = 0; await Promise.all(Array.from({ length: size }, async () => { while (i < tasks.length) await tasks[i++]() })) }
// ── الطفرات ──
const only = process.argv.find((a) => a.startsWith('--mutants'))
const FILE = resolve(POC, 'server/app/invoices/sales_register.ts')
const MANUAL = [
  ['if (!covered.has(id)) continue', ''], ['credited += share.credited', ''], ['paid += share.paid', ''], ['due += share.due', ''], ["door(covered.get(id)!).sales -= share.credited", ''], ['pool.credit -= credited', ''], ['pool.paid -= paid', ''],
  ['Math.min(pool.credit, total)', 'pool.credit'], ['Math.min(pool.paid, total - credited)', 'Math.min(pool.paid, total)'], ['[20, 50, 100].includes(asked) ? asked : 20', 'asked || 20'], ['a.subject_id), a]', 'a.subject_id), null]'], ['Number(account.user_id) !== seller', 'true'],
  ["web ? 'website' : named", "named"], ["order ? 16 : 10", '16'], ['debited > 0', 'true'], ['x.pay_state === REG.PAID && cheques', 'cheques'], ['having sum(a.amount) > 0.0005', ''], ['by[k] ?? by.unknown', 'by[k] ?? by.pos'],
  ["if (k !== 'source' || fixed === null) strict", 'if (false) strict'], ["ext === 'xlsx') await logActivity", "ext === 'csv') await logActivity"], ['/^[A-Za-z0-9]{6,40}$/', '/x{99}/'], ["fill: v.cancelled ? 'FEF3C7' : null", 'fill: null'], ["period.kind === 'all' ? [ymd(r.now)] : period.fileParts()", 'period.fileParts()'],
  ["u.deleted_at !== null || u.status !== 'نشط'", 'false'], ['live > 0 ? r3(sales / live) : 0', 'r3(sales / Math.max(1, all.n))'], ["Number(all.n) - voided", 'Number(all.n)'], ['branch: await currentBranchId(r.bid, c.session)', 'branch: null'],
]
async function mutants(ask) {
  const s = readFileSync(FILE, 'utf8'), all = [], want = only.split('=')[1] ?? ''
  const auto = (re, to) => { for (const m of s.matchAll(re)) all.push([m.index, m[0].length, typeof to === 'function' ? to(m[0]) : to]) }
  auto(/\band\b(?=[^`\n]*[\w)])/g, 'or'); auto(/(?<=\w )(desc|asc)\b(?=[ ,`])/g, (x) => (x === 'asc' ? 'desc' : 'asc')); auto(/ 0\.0005/g, ' 5'); auto(/(?<=\w )<> /g, '= ')
  for (const [from, to] of MANUAL) { const at = s.indexOf(from); if (at < 0 || s.indexOf(from, at + 1) >= 0) throw new Error('ليس في موضعٍ واحد: ' + from); all.push([at, from.length, to]) }
  const alive = [], t0 = Date.now()
  try {
    for (const [at, len, to] of all) {
      const label = `:${s.slice(0, at).split('\n').length} «…${s.slice(Math.max(0, at - 45), at + len + 30).replace(/\s+/g, ' ')}…» ⇒ ${to}`
      if (!label.includes(want)) continue
      writeFileSync(FILE, s.slice(0, at) + to + s.slice(at + len))
      const dead = (await restart()) ? await ask() : 'لم يُقلع'
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${label} ${dead ? '← ' + dead : ''} ${Math.round((Date.now() - t0) / 1000)}s`)
      n++; if (!dead) alive.push(label)
    }
  } finally { writeFileSync(FILE, s); await restart() }
  console.log(`${alive.length ? 'FAIL' : 'PASS'} [c6] طفراتُ سجلّ البيع — ${n}: ناجية ${alive.length}`)
  process.exitCode = alive.length ? 1 : 0
}
if (import.meta.main) {
await world([...ACTORS], async () => {
  await seedOrders()
  const jars = {}; for (const k of ACTORS) jars[k] = await actor(k)
  // جسمُ 422 و500 هنا صفحةُ تنقيح Laravel (APP_DEBUG)؛ وفي الإنتاج صفحةُ Symfony العامّة التي ولّدها C8
  const page = (who, path, xhr) => async () => { const [l, m] = await Promise.all([L, N].map((b) => fetchPage(b, jars[who], path, { xhr }))); note(who, path, compareResponses(l, m, gp).diffs.filter((d) => !(l.status >= 422 && d.path === 'body-html'))) }
  const rowsOf = async (from) => { const r = await q('select business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip from activity_logs where id > $1 order by id', [from]); await q('delete from activity_logs where id > $1', [from]); return JSON.stringify(r) }
  const minute = () => Math.floor(Date.now() / 60000)
  const file = async (who, path, left = 2) => {
    const began = minute()
    const top = (await q('select max(id) m from activity_logs'))[0].m, out = []
    for (const b of [L, N]) { const r = await fetch(b + path, { redirect: 'manual', headers: { Cookie: jars[who].ck() } }); out.push({ status: r.status, h: ['content-type', 'content-disposition', 'location'].map((k) => (r.headers.get(k) ?? '').replace(b, '')).join('|'), cookie: r.headers.getSetCookie().filter((c) => c.startsWith('download_token')).join().replace(/expires=[^;]+; /i, '').toLowerCase(), body: Buffer.from(await r.arrayBuffer()), log: await rowsOf(top) }) }
    const [l, m] = out, d = []
    for (const k of ['status', 'h', 'cookie', 'log']) if (k === 'h' && l.status >= 400 ? l.h.toLowerCase() !== m.h.toLowerCase() : l[k] !== m[k]) d.push({ path: k, laravel: l[k], node: m[k] })
    if (l.status === 200 && m.status === 200) { const x = path.includes('xlsx') ? xlsxDiff(l.body, m.body) : l.body.equals(m.body) ? null : 'csv ' + [...l.body.toString().split('\n').entries()].filter(([i, s]) => s !== m.body.toString().split('\n')[i]).slice(0, 2).map(([i, s]) => `${s} ≠ ${m.body.toString().split('\n')[i]}`).join(' ¶ '); if (x) d.push({ path: 'body', x }) }
    // الورقةُ تكتب دقيقةَ تصديرها: دقيقةٌ انقلبت بين الطلبين يُعاد الزوجُ كلُّه، ولا يُقبل فرق
    if (left && d.length && d.every((x) => x.path === 'body') && minute() !== began) return file(who, path, left - 1)
    note(who, path, d)
    return l
  }
  if (only) { // جوابُ Laravel مرّةً، ثمّ Node لكلّ طفرة
    const set = (b) => patch(jars.admin_a.sid, { current_branch: b }), kept = new Map()
    const ASK = [[null, `${PATHS[0]}?per_page=100`], [null, `${PATHS[1]}?per_page=100&page=2`], [null, `${PATHS[2]}?q=C6R-1`], ...['source=unknown&per_page=100', 'q=مشروع', 'q=سالم', 'q=INV', 'seller=none&per_page=50', 'seller=website', 'seller=3', 'payment_state=مدفوع&per_page=100', 'payment_state=مدفوع جزئيًا&per_page=100', 'source=invoice&per_page=100', 'prep=none', 'prep=active&per_page=50', 'state=cancelled&per_page=100', 'state=live', 'range=month&per_page=100', 'q[]=a', 'per_page=7'].map((f) => [null, `${PATHS[0]}?${f}`]), [id.b2, `${PATHS[0]}?per_page=100`],
      [null, 'csv?download_token=abc123'], [null, 'xlsx?range=month']]
    const answer = async (b, path) => {
      if (path.startsWith('/')) return fetchPage(b, jars.admin_a, path, { xhr: true })
      const top = (await q('select max(id) m from activity_logs'))[0].m, r = await fetch(`${b}/admin/customer-invoices/sales/export-${path}&expected_business_id=1`, { headers: { Cookie: jars.admin_a.ck() } })
      return { status: r.status, name: r.headers.get('content-disposition'), token: r.headers.getSetCookie().some((c) => c.startsWith('download_token')), body: Buffer.from(await r.arrayBuffer()), log: await rowsOf(top) }
    }
    const differ = (l, m, path) => (path.startsWith('/') ? compareResponses(l, m, gp).diffs.some((d) => d.path !== 'body-html') : l.status !== m.status || l.name !== m.name || l.token !== m.token || l.log !== m.log || (path.startsWith('xlsx') ? xlsxDiff(l.body, m.body) !== null : !l.body.equals(m.body)))
    await q('update users set locale = $1', ['ar'])
    for (const [b, path] of ASK) { await set(b); kept.set(b + path, await answer(L, path)); if (differ(kept.get(b + path), await answer(N, path), path)) throw new Error('يختلف قبل الطفرات: ' + path) }
    return mutants(async () => { for (const [b, path] of ASK) { await set(b); if (differ(kept.get(b + path), await answer(N, path), path)) return path } return false })
  }
  for (const [locale, branch] of [['ar', null], ['en', id.b2]]) {
    await q('update users set locale = $1', [locale])
    for (const k of ACTORS) await patch(jars[k].sid, { current_branch: branch })
    await pool([...(QUICK ? FILTERS.filter((_, i) => i % 5 === 0) : FILTERS).flatMap((f) => PATHS.map((p) => page('admin_a', `${p}?${f}`, locale === 'en'))), ...ACTORS.slice(1).flatMap((k) => PATHS.map((p) => page(k, p, locale === 'en')))])
    const base = { csv: '/admin/customer-invoices/sales/export-csv', xlsx: '/admin/customer-invoices/sales/export-xlsx' }
    for (const [ext, u] of Object.entries(base)) {
      for (const f of (QUICK ? ['', 'source=pos'] : ['', 'source=pos&download_token=abc123', 'download_token=x', 'source=unknown', 'source=invoice&state=live', 'seller=website', 'seller=none', 'seller=3&payment_state=مدفوع', 'seller=999', 'prep=active', 'prep=none&q=C6R', 'state=cancelled&range=month', 'q=لا شيء', 'from=2026-12-01&to=2026-12-20'])) await file('admin_a', `${u}?expected_business_id=1&${f}`)
      for (const f of ['', 'expected_business_id=2']) await file('admin_a', `${u}?${f}`)
      for (const k of ACTORS.slice(1)) await file(k, `${u}?expected_business_id=${k === 'admin_b' ? 2 : 1}`)
    }
  }
  if (!QUICK) { // متجرٌ بلا عمليّات
    await q('delete from customer_invoice_orders'); await q('update orders set is_held = true')
    await pool(PATHS.map((p) => page('admin_a', p, true))); await file('admin_a', '/admin/customer-invoices/sales/export-csv?expected_business_id=1&source=pos')
  }
})
if (only) process.exit()
const kinds = {}
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.split('?')[0]} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 30)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 700))
console.log(`${bad.length ? 'FAIL' : 'PASS'} c6/register: ${n} مقارنة، ${bad.length} بفروق`)
process.exit(bad.length ? 1 : 0)
}
