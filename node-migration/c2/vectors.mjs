// C2 — المتّجهات: كلّ تقرير × متاجر × فاعلين × لغتين × فتراتٍ (كلّ نوع، وحدود، ورفض) × مرشِّحات × «الآن» على حدود اليوم/الشهر/السنة/المنطقة الزمنيّة.
import { mulberry32 } from '../auto/fn-lib.mjs'
import { db } from './lib.mjs'
const rng = mulberry32(20261223), pickOf = (a) => a[Math.floor(rng() * a.length)]
const col = async (sql, p = []) => (await db.query({ text: sql, values: p, rowMode: 'array' })).rows.map((r) => String(r[0]))
const REAL = null
export const NOWS = [REAL, '2025-01-01 00:00:00', '2025-02-28 23:59:59', '2025-03-31 02:30:00', '2025-08-31 12:00:00', '2026-01-01 03:59:59', '2026-01-31 23:59:59', '2026-01-03 23:00:00', '2026-01-04 00:00:00', '2026-03-30 10:00:00', '2026-05-12 10:00:00']
const D = ['2025-11-02', '2025-11-08', '2026-03-12', '2026-03-31', '2024-12-31', '2025-01-01', '2025-01-31', '2025-02-01', '2025-02-28', '2025-09-10', '2025-12-31', '2026-01-01', '2026-03-05', '2026-06-30', '2026-12-23', '2027-01-01', '2000-02-29']
const M = ['2024-12', '2025-01', '2025-02', '2025-03', '2025-06', '2025-07', '2025-09', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-11', '2026-12', '1999-12']
/** كلُّ أنواع الفترة، وأزواجٌ عشوائيّة من حدودٍ حقيقيّة */
export function periods(k) {
  const out = [{}, ...['today', 'week', 'month', 'year', 'all', 'bogus'].map((range) => ({ range })), ...['yesterday', 'previous_week', 'previous_month', 'previous_year', 'all'].map((period) => ({ period }))]
  for (let i = 0; i < k; i++) {
    const [a, b] = [pickOf(D), pickOf(D)].sort(), [c, d] = [pickOf(M), pickOf(M)].sort()
    out.push({ period: 'custom', from: a, to: b }, { period: 'month', month: pickOf(M) }, { period: 'month_range', month_from: c, month_to: d }, { period: 'year', year: pickOf(['2024', '2025', '2026']) }, { from: a }, { to: b }, { from: a, to: b })
  }
  return out
}
export const REFUSED = [{ period: 'x' }, { period: 'month' }, { period: 'month', month: '2025-13' }, { period: 'month', month: 'أ' }, { period: 'year' }, { period: 'year', year: '1969' }, { period: 'year', year: '3000' }, { period: 'custom', from: '2025-02-30', to: '2025-03-01' }, { period: 'custom', from: '2025-02-01' }, { period: 'custom', to: '2025-02-01' }, { period: 'custom', from: '2025-03-01', to: '2025-02-01' }, { period: 'month_range', month_from: '2025-03', month_to: '2025-01' }, { period: 'month_range', month_from: '1970-01', month_to: '2999-01' }, { period: 'month_range', month_to: '2025-01' }, { period: 'custom', from: 'لا تاريخ هنا البتّة مهما طال النصّ', to: '2025-01-01' }, { from: '2025-05-05', to: '2025-01-01' }, { from: 'zz' }, { period: ' month ', month: ' 2025-02 ' }, { range: ' week ' }]
const SHOPS = [[1, 'admin_a@poc.test'], [2, 'admin_b@poc.test'], [6, 'c2-pol@poc.test'], [7, 'c2-big@poc.test'], [5, 'admin_e@poc.test']]
export async function filtersOf(bid) {
  const other = bid === 1 ? 2 : 1, ids = (t, b = bid, n = 3) => col(`select id from ${t} where business_id = $1 order by id limit ${n}`, [b]), vals = (t, c) => col(`select distinct ${c} from ${t} where business_id = $1 and ${c} is not null order by 1 limit 8`, [bid])
  const br = [...await ids('branches'), (await ids('branches', other, 1))[0]], cats = [...await ids('categories', bid, 5), (await ids('categories', other, 1))[0]].filter(Boolean)
  const one = (k, vs) => vs.filter((v) => v !== undefined).map((v) => ({ [k]: v }))
  return {
    profit: [{}, ...one('branch_id', [...br, 'abc', '0', ' 1', '99999999999999999999'])], branches: [{}], branchesWeekly: [{}, ...one('week', ['2025-11-04', '2026-03-10', '2026-05-05', '2025-01-01', '2025-12-31', '2026-02-31', '2026-03-11', 'x', '2026-12-20'])],
    transfers: [{}, ...one('branch_id', [...br, '0', 'x']), ...one('status', [...await vals('branch_transfers', 'status'), 'legacy', 'nope'])], costs: [{}, ...one('branch_id', [...br, 'abc', '-1']), ...one('category', ['cost_of_sales', 'employee', 'operating', 'depreciation', 'inventory_losses', 'asset_disposal_losses', 'other', 'nope'])],
    finance: [{}, ...one('method', await vals('transactions', 'method')), ...one('type', await vals('transactions', 'type')), ...one('q', ['INV', 'إيجار', '%', '_', "'", '\\', '0', 'zzz'])], expenses: [{}, ...one('type', [...await vals('expenses', 'type'), 'لا نوع']), ...one('status', [...await vals('expenses', 'status'), '0'])],
    bank: [{}, ...one('match_status', ['مطابق', 'غير مطابق', 'x'])], orders: [{}, ...one('status', await vals('orders', 'status')), ...one('branch_id', [...br, '0', 'abc']), ...one('payment_method', await vals('orders', 'payment_method')), ...one('fulfillment', ['delivery', 'pickup', 'x'])],
    addons: [{}, ...one('branch_id', br), ...one('channel', ['pos', 'website', 'unknown', 'x'])], products: [{}, ...one('category_id', [...cats, 'abc'])], inventory: [{}, ...one('category_id', cats), { below: '1' }, { below: '2' }], purchases: [{}, ...one('status', await vals('purchase_orders', 'status')), ...one('supplier_id', [...await ids('suppliers'), 'abc'])],
    suppliers: [{}], activity: [{}, ...one('user_id', await ids('users')), ...one('action', await vals('activity_logs', 'action'))], marketing: [{}], seasons: [{}, ...one('status', ['active', 'upcoming', 'ended', 'inactive', 'x'])], stocktake: [{}, ...one('branch_id', br), ...one('reason', ['جرد', 'فاقد جرد', 'تلف'])],
    payments: [{}], vat: [{}], staff: [{}], customers: [{}], waste: [{}, ...one('branch_id', [...br, 'abc']), ...one('category_id', cats), ...one('product_id', await ids('products', bid, 2)), ...one('reason', ['تلف', 'فقد', 'فاقد جرد', 'هالك', 'x'])],
  }
}
/** متّجهاتُ تقريرٍ واحد. scale يضاعف الفترات العشوائيّة */
export async function reportVectors(key, scale = 1) {
  const out = []
  for (const [bid, email] of SHOPS) {
    const fs = (await filtersOf(bid))[key], ps = ['inventory', 'seasons', 'branchesWeekly'].includes(key) ? [{}, { range: 'week' }] : periods(scale)
    const push = (query, x = {}) => out.push({ op: 'report', key, bid, email, locale: out.length % 2 ? 'en' : 'ar', query, ...x })
    for (const p of ps) push(p)
    for (const p of ps.slice(0, 12)) push(p, { now: pickOf(NOWS.slice(1)) })
    for (const f of fs) { push({ ...pickOf(ps), ...f }); push({ ...f, range: 'all' }); push({ ...f, period: 'custom', from: '2025-01-01', to: '2026-12-31' }, { uncapped: true }) }
    for (const now of NOWS.slice(1)) push(pickOf(ps), { now })
    // سقفٌ صغير: القصُّ وخبرُه في كلّ تقرير بلا حاجةٍ إلى 500 صفّ
    for (const cap of [1, 3]) for (const locale of ['ar', 'en']) push({ range: 'all' }, { cap, locale })
    if (key === 'waste') for (const p of [{ period: 'month', month: '2025-01' }, { from: '2025-01-31', to: '2025-01-31' }, { period: 'month', month: '2025-11' }]) push(p)
    if (bid === 1) {
      for (const p of REFUSED) push(p)
      // من يقرأ: صاحبُ النشاط، مديرُ فرع، محاسب، مقيَّدٌ بفرع، بلا مستخدم
      for (const who of ['manager_a@poc.test', 'accountant_a@poc.test', 'bound_a@poc.test', 'sales_a@poc.test', null]) for (const f of fs.slice(0, 5)) push({ ...f, range: 'all' }, { email: who })
    }
  }
  return out
}
export function smallVectors() {
  const out = [], words = ['باقات', 'ورد', 'هدايا', 'فاخرة', 'و', 'مع', 'وردة', 'وشموع', 'الزهور', 'زحل', '12', '٣', 'ٱلورد', 'عطور', 'أحمر', 'احمر', 'من', 'هديّة', '«عود»', 'Rose', '', ' ', 'مشكّل', 'وعطر']
  for (let i = 0; i < 1500; i++) { const n = 1 + Math.floor(rng() * 4); out.push({ op: 'category', locale: i % 5 ? 'en' : 'ar', name: Array.from({ length: n }, () => pickOf(words)).join(pickOf([' ', '  ', '\t'])), name_en: pickOf([null, null, null, '', ' ', 'Gifts', 'عطور', 'Roses ورد']) }) }
  for (let i = 0; i < 1500; i++) {
    const a = new Date(Date.UTC(2023 + Math.floor(rng() * 4), Math.floor(rng() * 12), 1 + Math.floor(rng() * 31))), b = new Date(+a + Math.floor(rng() * 90) * 86400000), iso = (d) => d.toISOString().slice(0, 10)
    const y = 2024 + Math.floor(rng() * 4), now = new Date(Date.UTC(y, Math.floor(rng() * 12), 1 + Math.floor(rng() * 31)))
    out.push({ op: 'season', now: iso(now) + pickOf([' 00:00:00', ' 23:59:59']), season: { active: rng() > 0.05, starts_at: iso(a), ends_at: iso(b), repeats: rng() > 0.2, calendar: pickOf(['gregorian', 'hijri']), cycle_overrides: rng() > 0.85 ? { [String(y)]: { starts_at: iso(now), ends_at: iso(b > now ? b : now) } } : null } })
  }
  const bits = ['+', '00', '968', '+968', '971', '290', '676', '9', '92', '12345678', '1234567', '٩٢', '۹۹', ' ', '-', '(', ')', '.', '\u00A0', '\u200F', '\u2028', '\u3000', 'x', '\t', '0', '5012345']
  for (let i = 0; i < 1500; i++) out.push({ op: 'phone', raw: i % 50 ? Array.from({ length: 1 + Math.floor(rng() * 6) }, () => pickOf(bits)).join('') : pickOf([null, '', '  ', '92110001', '+96892110001', '0096892110001', '+971501234567']) })
  for (let i = 0; i < 1500; i++) out.push({ op: 'number', x: pickOf([1, 10, 1000, 1e6]) * (rng() - 0.3) * (i % 7 ? 1 : 0.5), n: i % 4 })
  for (let i = 0; i < 1500; i++) { const r = () => Math.round(rng() * 1e6) / pickOf([1000, 1000, 7, 3000]) * (rng() > 0.8 ? -1 : 1); out.push({ op: 'derive', args: [i % 50 ? r() : 0, r() / 20, r() / 2, r() / 3, i % 3 ? 0 : pickOf([0.0005, 0.0004, -0.0005, r() / 9])] }) }
  for (const [bid, email] of SHOPS) for (let i = 0; i < 300; i++) out.push({ op: 'money', bid, email, display: pickOf([null, 'USD', 'OMR', 'XXX']), locale: i % 2 ? 'en' : 'ar', x: Math.round((rng() - 0.3) * 1e7) / 1000 })
  return out
}
export async function serviceVectors() {
  const out = []
  for (const key of ['sales', 'costs', 'waste', 'suppliers']) for (const [bid, email] of SHOPS) for (const now of NOWS) for (const query of [...periods(2), ...(bid === 1 ? REFUSED : [])]) out.push({ op: 'period', key, bid, email, locale: out.length % 2 ? 'en' : 'ar', now, query })
  // حدودُ السنة المقبولة، ومتجرٌ بلا بيانات (لا سنوات)
  for (const [bid, email] of [[1, 'admin_a@poc.test'], [4, 'admin_d@poc.test']]) for (const query of [{ period: 'year', year: '1970' }, { period: 'year', year: '2999' }, { period: 'year', year: '1969' }, { period: 'custom', from: '1970-01-01', to: '1970-01-02' }, { period: 'custom', from: '2999-12-30', to: '2999-12-31' }, { period: 'custom', from: '1969-12-31', to: '1970-01-02' }, { range: 'all' }]) out.push({ op: 'period', key: 'sales', bid, email, locale: 'ar', query })
  for (const [bid, email] of SHOPS) {
    const F = await filtersOf(bid), accts = await col("select id from accounts where business_id = $1 and type = 'مصروف' order by id", [bid])
    for (const f of F.costs) for (const p of [{ range: 'year' }, { period: 'custom', from: '2024-12-01', to: '2026-12-31' }]) for (const page of [1, 2, 99, 0]) out.push({ op: 'drill', bid, email, locale: out.length % 2 ? 'en' : 'ar', query: { ...p, ...f }, page, account_id: page === 1 ? null : Number(pickOf(accts)) })
    for (const f of F.waste) for (const p of periods(1)) out.push({ op: 'insights', bid, email, locale: out.length % 2 ? 'en' : 'ar', query: { ...p, ...f } })
    if (bid === 1) for (const locale of ['ar', 'en']) out.push({ op: 'insights', bid, email, locale, query: { period: 'month', month: '2024-05' } }) // هالكٌ = 10% من الاستهلاك بالضبط
    // عتباتُ الرؤى (5 و25% و40%) في أشهر 2024
    if (bid === 1) for (const month of ['2024-07', '2024-08', '2024-09', '2024-10', '2024-11']) for (const locale of ['ar', 'en']) out.push({ op: 'insights', bid, email, locale, query: { period: 'month', month } })
    for (const locale of ['ar', 'en']) out.push({ op: 'suspicious', bid, email, locale })
  }
  return out
}
export async function salesVectors(scale = 1) {
  const out = []
  for (const [bid, email] of SHOPS) {
    const br = [null, null, ...(await col('select id from branches where business_id = $1 order by id', [bid])).map(Number), 999999], other = Number((await col('select id from branches where business_id <> $1 order by id limit 1', [bid]))[0])
    const bq = [undefined, undefined, 'own', '', 'x', '0', '999', ...await col('select id from boutiques where business_id = $1 order by id', [bid]), ...await col('select id from boutiques where business_id <> $1 order by id limit 1', [bid]), '99999999999999999999'], ch = [undefined, undefined, 'pos', 'website', 'unknown', 'x']
    const push = (query, x = {}) => out.push({ op: 'sales', bid, email, locale: out.length % 2 ? 'en' : 'ar', query, branch: null, ...x })
    for (const p of periods(scale)) { push(p); push({ ...p, channel: pickOf(ch), boutique: pickOf(bq) }, { branch: pickOf([...br, other]) }) }
    // يومُ فاتورةٍ برقمٍ يساوي رقمَ طلب: ساعةُ الطلب لا تُنسب إلى الفاتورة
    for (const d of await col('select distinct i.issued_at::text from customer_invoices i join orders o on o.id = i.id and o.business_id = i.business_id where i.business_id = $1 order by 1 limit 6', [bid])) push({ period: 'custom', from: d.slice(0, 10), to: d.slice(0, 10) })
    push({ period: 'custom', from: '2024-06-10', to: '2024-06-10' }) // يومٌ كلُّ بيعه بلا ثمن
    for (const boutique of bq) for (const range of ['today', 'week', 'month', 'year', 'all']) push({ range, boutique }, { branch: pickOf(br) })
    for (const boutique of bq) for (const [from, to] of [['2025-01-01', '2026-12-31'], ['2026-03-12', '2026-03-12'], ['2026-03-01', '2026-03-31'], ['2025-11-02', '2025-11-08'], ['2026-05-04', '2026-05-06'], ['2026-06-01', '2026-06-30']]) push({ period: 'custom', from, to, boutique })
    for (const now of NOWS.slice(1)) for (const range of ['today', 'week', 'month', 'year', 'all']) push({ range, channel: pickOf(ch) }, { now, branch: pickOf(br) })
    if (bid === 1) { for (const p of REFUSED) push(p); for (const who of ['manager_a@poc.test', 'accountant_a@poc.test', 'sales_a@poc.test']) for (const boutique of bq) push({ range: 'all', boutique }, { email: who }) }
  }
  return out
}
const TERMS = ['', '', 'INV', 'ورد', 'احمر', 'سالم', 'Sara', '%', '_', '0', "'", 'zzz', 'C2-', '92', 'إيجار']
/** ملفّاتُ القوائم: كلُّ مرشِّحٍ وحدَه ثمّ مخلوطًا بترتيبٍ وفترةٍ وفرعٍ ولغةٍ وزمن */
export const LISTS = ['inventory', 'suppliers', 'transactions', 'products', 'customers', 'orders', 'expenses']
export async function listVectors(only, scale = 1) {
  const out = []
  for (const [bid, email] of SHOPS) {
    const vals = (t, c) => col(`select distinct ${c} from ${t} where business_id = $1 and ${c} is not null order by 1 limit 12`, [bid]), br = [null, ...(await col('select id from branches where business_id = $1 order by id', [bid])).map(Number), 999999], other = Number((await col('select id from branches where business_id <> $1 order by id limit 1', [bid]))[0])
    const stocks = ['نفد المخزون', 'منخفض', 'متوفر', 'راكد', 'x'], boutiques = ['own', 'x', '999', ...await col('select id from boutiques where business_id = $1 order by id', [bid]), ...await col('select id from boutiques where business_id <> $1 order by id limit 1', [bid])]
    const L = {
      inventory: { stock: stocks, sort: ['name', 'qty', 'cost', 'value', 'x'] },
      suppliers: { sort: ['name', 'orders_count', 'x'] },
      transactions: { kind: [...await vals('transactions', 'kind'), 'nope'], sort: ['reference', 'date', 'description', 'amount', 'x'], dated: true },
      products: { category: [...await vals('categories', 'name'), 'nope'], status: ['active', 'inactive', 'x'], stock: stocks, boutique: boutiques, sort: ['name', 'price', 'cost', 'qty', 'active', 'x'] },
      customers: { missing: ['language', 'phone', 'x'], sort: ['name', 'orders', 'total_spent', 'points', 'last_order', 'x'] },
      orders: { status: [...await vals('orders', 'status'), 'nope'], payment: [...await vals('orders', 'payment_method'), '0'], channel: ['pos', 'website', 'unknown', 'payment_link', 'x'], when: ['today', 'tomorrow', 'upcoming', 'overdue', 'x'], sort: ['id', 'customer', 'employee', 'items_count', 'total', 'payment', 'date', 'scheduled', 'x'], dated: true },
      expenses: { type: [...await vals('expenses', 'type'), 'nope'], status: [...await vals('expenses', 'status'), 'nope'], sort: ['reference', 'due_date', 'type', 'amount', 'status', 'x'], dated: true },
    }
    for (const [name, { dated, ...fields }] of Object.entries(L)) {
      if (name !== only) continue
      const push = (query, x = {}) => out.push({ op: 'list', name, bid, email, locale: out.length % 2 ? 'en' : 'ar', query, branch: null, ...x }), all = dated ? { range: 'all' } : {}
      push({}); push(all); for (const b of [...br, other]) push(all, { branch: b })
      for (const q of new Set(TERMS)) push({ ...all, q })
      for (const [k, vs] of Object.entries(fields)) for (const v of vs) { push({ ...all, [k]: v }); push({ ...all, [k]: v, ...(k === 'sort' ? { dir: 'asc' } : { q: pickOf(TERMS) }) }, { branch: pickOf(br) }) }
      const mixed = () => ({ q: pickOf(TERMS), ...Object.fromEntries(Object.entries(fields).filter(() => rng() < 0.35).map(([k, vs]) => [k, pickOf(vs)])), dir: pickOf(['asc', 'desc', 'x']) })
      if (dated) for (const p of periods(scale)) { push(p); push({ ...p, ...mixed() }, { branch: pickOf(br), now: pickOf(NOWS) }) }
      for (const now of NOWS.slice(1)) { push({ ...all, ...mixed() }, { now }); if (name === 'orders') for (const when of ['today', 'tomorrow', 'upcoming', 'overdue']) push({ when }, { now }) }
      // «الآن» على الحدّ نفسه: موعدُ تسليمٍ حلّ بالثانية، وبيعةٌ عمرُها 90 يومًا بالضبط
      // تحصيلاتُ روابط الدفع: بحثُها وترتيبُها وفرعُها وفترتُها
      if (name === 'orders' && bid === 1) { for (const q of ['', 'pay-c2', '700', 'Sara', 'RCV', 'admin_a', 'CI-', 'zzz']) for (const sort of [null, 'id', 'customer', 'total', 'date', 'x']) push({ range: 'all', channel: 'payment_link', q, ...(sort ? { sort, dir: pickOf(['asc', 'desc']) } : {}) }, { branch: pickOf(br) }); for (const p of periods(scale)) push({ ...p, channel: 'payment_link' }); for (const sort of ['id', 'customer', 'employee', 'items_count', 'total', 'payment', 'date', 'scheduled']) for (const dir of ['asc', 'desc']) push({ range: 'all', sort, dir }) }
      if (name === 'orders') for (const now of (await vals('orders', 'scheduled_for::text')).slice(0, 3)) for (const when of ['overdue', 'upcoming', 'today']) push({ when }, { now })
      if (name === 'products') for (const now of await col("select (max(o.ordered_at) + interval '90 days')::text from orders o join order_items i on i.order_id = o.id where o.business_id = $1 group by i.product_id order by 1 limit 12", [bid])) push({ stock: 'راكد' }, { now })
      if (bid === 1) { if (dated) for (const p of REFUSED) push(p); for (const who of ['manager_a@poc.test', 'accountant_a@poc.test', 'sales_a@poc.test']) { push(all, { email: who }); push({ ...all, ...mixed() }, { email: who }) } }
    }
  }
  return out
}
/** إحصاءاتُ اللوحة: كلُّ فترةٍ وفرعٍ وعملةِ عرضٍ وزمن، ومن لا يرى المال */
export async function dashboardVectors(scale = 1) {
  const out = []
  for (const [bid, email] of [...SHOPS, [8, 'c2-one@poc.test']]) {
    const br = (await col('select id from branches where business_id = $1 order by id', [bid])).map(Number), other = Number((await col('select id from branches where business_id <> $1 order by id limit 1', [bid]))[0])
    const push = (query, x = {}) => out.push({ op: 'dashboard', bid, email, locale: out.length % 2 ? 'en' : 'ar', query, branch: null, ...x })
    for (const p of periods(scale * 2)) { push(p); push(p, { branch: pickOf([...br, other]), display: pickOf([null, 'USD', 'XXX']) }) }
    push({ period: 'month', month: '2026-03' }); push({ period: 'month', month: '2026-02' }) // عملاءُ على حدّ الشهر
    for (const branch of [null, ...br, other, 999999]) for (const range of ['today', 'month', 'year', 'all']) push({ range }, { branch })
    for (const now of NOWS.slice(1)) for (const range of ['today', 'week', 'month', 'year', 'all']) push({ range }, { now, branch: pickOf([null, null, ...br]) })
    for (const p of periods(scale)) push(p, { money: false, branch: pickOf([null, ...br]) })
    if (bid === 1) { for (const p of REFUSED) push(p); for (const who of ['manager_a@poc.test', 'accountant_a@poc.test', 'cashier_a@poc.test', 'sales_a@poc.test']) for (const range of ['month', 'year']) push({ range }, { email: who }); push({}, { money: 'owner' }) }
  }
  return out
}
/** صفحةُ اللوحة كاملةً */
export async function dashboardPageVectors(scale = 1) {
  const out = []
  for (const [bid, email] of [...SHOPS, [8, 'c2-one@poc.test']]) {
    const br = (await col('select id from branches where business_id = $1 order by id', [bid])).map(Number)
    const push = (query, x = {}) => out.push({ op: 'dashboard_page', bid, email, locale: out.length % 2 ? 'en' : 'ar', query, branch: null, ...x })
    for (const p of periods(scale)) push(p, { branch: pickOf([null, null, ...br]), display: pickOf([null, 'USD']), dismissed: rng() > 0.7 })
    for (const now of [...NOWS.slice(1), ...await col("select distinct (ordered_at::date + time '15:00')::text from orders where business_id = $1 order by 1 desc limit 6", [bid])]) push({}, { now })
    // آخرُ شراءٍ عمرُه مهلةُ الركود بالضبط (10 أيّام لمتجر أ و60 لغيره)
    for (const now of await col(`select (max(ordered_at) + interval '${bid === 1 ? 10 : 60} days')::text from orders where business_id = $1 and customer_id is not null group by customer_id order by 1 limit 6`, [bid])) push({}, { now })
    for (const branch of br) push({ range: 'all' }, { branch }); push({ range: 'all' }, { money: false })
    if (bid === 1) for (const who of ['manager_a@poc.test', 'accountant_a@poc.test', 'cashier_a@poc.test', 'sales_a@poc.test', 'inventory_a@poc.test', 'manual_a@poc.test', 'bound_a@poc.test']) for (const range of ['month', 'all']) push({ range }, { email: who })
  }
  return out
}
export const KEYS = ['vat', 'payments', 'staff', 'customers', 'waste', 'finance', 'expenses', 'costs', 'profit', 'branches', 'branchesWeekly', 'transfers', 'bank', 'orders', 'addons', 'products', 'inventory', 'purchases', 'suppliers', 'activity', 'stocktake', 'seasons', 'marketing']
