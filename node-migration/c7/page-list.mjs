// C7 — روابطُ القراءة: ‎[الرابط، الفاعلون]‎ بمعرّفاتٍ من القاعدة المبذورة، ومُسوّي الفرز بلا كاسر تعادل
import { q } from '../auto/lib.mjs'
import { unordered } from './unordered.mjs'
const ids = async (sql) => (await q(sql)).map((r) => Object.values(r)[0])
const banks = await ids('select id from bank_accounts order by id'), runs = await ids('select id from payroll_runs order by id')
const customers = await ids('select id from customers where business_id = 1 order by id limit 6'), foreign = await ids('select id from customers where business_id = 2 order by id limit 1')
const cheap = ['admin_a'], some = ['admin_a', 'accountant_a'], none = ['cashier_a']
const U = []
const add = (actors, ...uris) => { for (const u of uris) U.push([u, actors]) }
add(['admin_a', 'admin_b'], ...banks.map((b) => `/admin/finance/statement/${b}`), '/admin/finance/statement/0', '/admin/finance/statement')
const J = '/admin/finance/journal'
add(cheap, `${J}?per_page=1`, `${J}?per_page=`, `${J}?page=2`, `${J}?page=0`, `${J}?page=abc`, `${J}?page=99`, `${J}?per_page=5&page=3`, `${J}?per_page=0`, `${J}?per_page=1e1`, `${J}?per_page=500`, `${J}?per_page=x`, `${J}?q=${encodeURIComponent('تسوية')}`,
  `${J}?q=JV-00001&sort=number&dir=asc`, `${J}?q=%25`, `${J}?q=0`, `${J}?q=${encodeURIComponent('100%')}`, `${J}?q=_`, `${J}?source=${encodeURIComponent('رواتب')}`, `${J}?source=0`, `${J}?from=2026-11-01&to=2026-11-30`, `${J}?from=٢٠٢٦-١١-٠١`,
  `${J}?sort=number&dir=asc&per_page=7`, `${J}?sort=date&dir=asc&per_page=100&from=2026-10-01&to=2026-11-30`, `${J}?sort=description&per_page=100&from=2026-10-01&to=2026-11-30`, `${J}?sort=source&dir=desc&per_page=100&from=2026-10-01&to=2026-11-30`, `${J}?sort=evil&dir=asc`, `${J}?sort=&q=&source=`, `${J}?x=1&page=2&q=${encodeURIComponent('قيد')}`)
add(some, J)
add(none, J, '/admin/finance', '/admin/finance/chart', '/admin/finance/assets')
const F = '/admin/finance/assets'
add(cheap, F, `${F}?month=2026-10`, `${F}?month=2026-11`, `${F}?month=2027-06`, `${F}?month=2026-07`, `${F}?month=2026-13`, `${F}?month=2026-00`, `${F}?month=bad`, `${F}?month=2025-02`)
const B = '/admin/finance/balance-sheet'
add(cheap, B, `${B}?as_of=2026-10-31`, `${B}?as_of=2026-11-02`, `${B}?as_of=2026-02-30`, `${B}?as_of=2025-01-01`, `${B}?as_of=x`, `${B}?as_of=2026/10/31`, `${B}?as_of=2030-01-01`)
const P = '/admin/payroll'
add(some, ...runs.map((r) => `${P}?run=${r}`), ...runs.map((r) => `${P}/payments?run=${r}`), `${P}?run=0`, `${P}?run=abc`)
add(cheap, `${P}?period=month&month=2026-11`, `${P}?period=year&year=2026`, `${P}?period=year&year=2025`, `${P}?period=all`, `${P}?range=month`, `${P}?range=today`, `${P}?range=year`, `${P}?period=month_range&month_from=2026-10&month_to=2026-11`,
  `${P}?period=custom&from=2026-10-01&to=2026-11-15`, `${P}?period=previous_month&run=${runs[1]}`)
if (customers.length) {
  const S = (c) => `/admin/finance/receivables/${c}/statement`
  add(some, ...customers.map(S)); add(cheap, S(foreign[0] ?? 999999), S('abc'), `${S(customers[0])}?from=2026-10-01&to=2026-11-30`, `${S(customers[0])}?from=2026-10-05`, `${S(customers[0])}?from=2026-10-06&to=2026-11-12`, `${S(customers[0])}?from=2027-01-01`, `${S(customers[0])}?to=2026-10-31`)
}
const T = '/admin/finance/transactions'
add(cheap, T, `${T}?page=2&per_page=4`, `${T}?q=${encodeURIComponent('تعويض')}`, `${T}?q=TRX&sort=amount&dir=asc`, `${T}?kind=expense`, `${T}?kind=zzz`, `${T}?sort=date&dir=asc`, `${T}?sort=reference`, `${T}?sort=description&dir=asc`, `${T}?from=2026-11-01`, `${T}?to=2026-10-31`, `${T}?from=2026-10-01&to=2026-10-31`,
  `${T}?period=month&month=2026-11&kind=expense`, `${T}?range=month`, `${T}?period=all`)
add(cheap, ...['pending', 'تحت التحصيل', 'محصَّل', 'مرتجع', 'x'].map((s) => `/admin/finance/cheques?status=${encodeURIComponent(s)}`))
const M = '/admin/finance/summary'
add(some, M); add(cheap, `${M}?period=month`, `${M}?period=custom`, `${T}?period=month&month=2026-13`, `${P}?period=year&year=x`, `${M}?range=today`, `${M}?range=week`, `${M}?range=year`, `${M}?range=all`, `${M}?period=month&month=2026-10`, `${M}?period=month&month=2026-11`, `${M}?period=custom&from=2026-10-01&to=2026-12-20`, `${M}?period=year&year=2026`, `${M}?period=previous_month`)
add(['admin_a', 'accountant_a', 'admin_b'], '/admin/finance/payment-links', '/admin/finance/payment-links?status=pending', '/admin/finance/payment-links?status=failed', '/admin/finance/payment-links?status=x')
add(['admin_a', 'admin_b'], '/admin/finance/paymob-settlements/candidates', '/admin/finance/paymob-settlements/candidates?after=' + encodeURIComponent('2026-12-12 11:00:00|intent|3'), '/admin/finance/paymob-settlements/candidates?after=x', '/admin/finance/payment-links/invoices', `/admin/finance/payment-links/invoices?customer_id=${customers[0]}`, `/admin/finance/payment-links/invoices?customer_id=${customers[1]}`)
add(['admin_a', 'accountant_a', 'manager_a'], '/admin/finance/dues', '/admin/finance/receivables', '/admin/finance/uncollected')

// فرزٌ بعمودٍ يتكرّر بلا كاسر تعادل: ترتيبُ المتعادلين عند Laravel بحسب خطّة القاعدة (LARAVEL-DIFFERENCES ج٧)، فتُقارَن مجموعاتُهم والصفحةُ تسع الكلّ (شهرا البذور وحدهما: ما كتبته خطواتٌ سابقةٌ بيومه)
const TIES = /\/journal\?sort=(date|description|source)&.*per_page=100/
function settle(r, u) {
  // ‎distinct()->pluck()‎ بلا ORDER BY (LARAVEL-DIFFERENCES C2-2): خياراتُ الترشيح مجموعةٌ لا ترتيب
  unordered(r)
  // فترةٌ لا تُقرأ (422): المرجعُ في وضع التصحيح فجسمُه أثرُ الاستثناء؛ وجسمُ الإنتاج ثابتٌ مولَّد عند C8 (orders/constants.ts ERRORS)
  if (r.status === 422 && !r.page && !r.json) Object.assign(r, { text: '', bytes: 0 })
  const key = TIES.exec(u)?.[1], e = r.page?.props?.entries
  if (!key || !e) return r
  if (e.some((x, i) => i && x[key] !== e[i - 1][key] && e.slice(0, i - 1).some((y) => y[key] === x[key]))) throw new Error('غير مفروز: ' + u)
  const rank = new Map(); for (const x of e) if (!rank.has(x[key])) rank.set(x[key], rank.size)
  e.sort((a, b) => rank.get(a[key]) - rank.get(b[key]) || a.id - b.id)
  return r
}
export { settle }
export const list = U
/** كلُّ رابطٍ × فاعليه × لغتين، وHTML وXHR بالتناوب */
export const jobs = (loc) => U.flatMap(([u, actors], i) => actors.map((a) => ({ u, a, loc, xhr: (i + (loc === 'en' ? 1 : 0)) % 2 === 0 })))
