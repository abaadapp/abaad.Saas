// T3 — بيعة الصندوق: Laravel ↔ AdonisJS على القاعدة المعزولة نفسها.
//
// الطريقة: لكلّ حالة — تُنفَّذ على Laravel وتُلتقط كلّ كتابةٍ في القاعدة كلّها، ثمّ **تُعاد القاعدة إلى ما كانت** (حذف ما أُضيف وردّ ما
// تبدّل)، ثمّ تُنفَّذ الحالة نفسها على AdonisJS من الحال نفسها بالضبط، وتُقارَن الكتابتان صفًّا بصفّ وعمودًا بعمود والردّان حرفًا بحرف.
// تبقى كتابة AdonisJS في القاعدة فيتراكم التاريخ (أرقام الفواتير، المخزون، الدفتر) وتجري عليه الحالة التالية.
import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path'
import { login, q, db, L, N, POC, sleep } from '../t2/lib.mjs'
import { snapshot, changes } from './lib.mjs'

const results = []; const groups = {}
const check = (group, name, ok, detail) => { results.push({ group, name, ok: !!ok, detail: ok ? undefined : detail }); groups[group] = groups[group] ?? { passed: 0, failed: 0 }; groups[group][ok ? 'passed' : 'failed']++; if (!ok) console.log('  ✗', group, name, JSON.stringify(detail)?.slice(0, 900)) }

async function post(base, jar, body, opts = {}) {
  const headers = { Referer: L + '/pos', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json' }
  if (jar) { headers.Cookie = jar.ck(); if (!opts.noCsrf && jar.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN']) }
  const r = await fetch(base + '/pos/checkout', { method: 'POST', redirect: 'manual', headers, body: JSON.stringify(body) })
  if (jar) jar.ab(r)
  const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
  return { status: r.status, location: r.headers.get('location'), text, json, generic: r.headers.get('x-t3-generic') === '1' }
}

/** ردّ القاعدة إلى ما قبل العمليّة — من الفرق نفسه */
async function undo(ch) {
  for (const [t, d] of Object.entries(ch)) {
    if (d.removed.length) throw new Error('unexpected delete in ' + t)
    for (const c of d.changed) {
      const cols = Object.keys(c.from)
      await q(`update "${t}" x set ${cols.map((k) => `"${k}" = r."${k}"`).join(', ')} from jsonb_populate_record(null::"${t}", $1::jsonb) r where x.id = $2`, [JSON.stringify(c.from), c.id])
    }
  }
  // الأبناء قبل الآباء
  const order = ['journal_lines', 'journal_entries', 'transactions', 'inventory_movements', 'order_items', 'coupon_redemptions', 'activity_logs', 'branch_stocks', 'orders']
  for (const t of [...Object.keys(ch).filter((t) => !order.includes(t)), ...order]) if (ch[t]?.added.length) await q(`delete from "${t}" where id = any($1)`, [ch[t].added.map((r) => r.id)])
}

const ACCOUNTS = new Map((await q('select id, business_id, system_key, code from accounts')).map((a) => [Number(a.id), `${a.system_key ?? a.code}`]))
/** صورةٌ قابلة للمقارنة: بلا معرّفات متسلسلة ولا طوابع؛ المفاتيح الأجنبيّة لما كُتب للتوّ تصير ترتيبًا */
function shape(ch) {
  const ord = {}; for (const t of ['orders', 'journal_entries', 'transactions']) ord[t] = new Map((ch[t]?.added ?? []).map((r) => r.id).sort((a, b) => a - b).map((id, i) => [id, `${t}#${i + 1}`]))
  const fk = { order_id: 'orders', sourceable_id: 'orders', subject_id: 'orders', journal_entry_id: 'journal_entries' }
  const row = (t, r) => {
    const o = {}
    for (const [k, v] of Object.entries(r)) {
      if (k === 'id' || k === 'created_at' || k === 'updated_at') continue
      if (/_at$/.test(k)) o[k] = v === null ? null : 'SET'
      else if (k === 'account_id') o[k] = ACCOUNTS.get(Number(v)) ?? v
      else if (fk[k] && v !== null) o[k] = ord[fk[k]].get(v) ?? v
      else o[k] = v
    }
    return o
  }
  const out = {}
  for (const [t, d] of Object.entries(ch)) {
    out[t] = {
      added: d.added.sort((a, b) => a.id - b.id).map((r) => row(t, r)),
      changed: d.changed.sort((a, b) => Number(a.id) - Number(b.id)).map((c) => ({ id: c.id, from: row(t, c.from), to: row(t, c.to) })),
      removed: d.removed,
    }
  }
  return out
}
/** أوّل اختلافٍ بين صورتين — مسارُه وقيمتاه */
function diff(a, b, path = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return null
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return { path, laravel: a, node: b }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], path + '/' + k); if (d) return d }
  return { path, laravel: a, node: b }
}
const rawSnapshot = async (ch) => ch.orders?.added.length ? (await q('select document_snapshot::text t from orders where id = $1', [ch.orders.added[0].id]))[0].t : null

/**
 * حالةٌ واحدة على النظامين من الحال نفسها. تعيد ردّ Laravel وكتابته.
 * keep: 'node' (الافتراضيّ) تبقى كتابة AdonisJS؛ 'none' تُردّ الكتابتان.
 */
async function both(group, name, jar, body, { keep = 'node', opts = {}, expect } = {}) {
  const b0 = await snapshot()
  const lr = await post(L, jar, body, opts); const lch = await changes(b0); const lsnap = await rawSnapshot(lch)
  await undo(lch)
  const clean = await changes(b0)
  check(group, name + ' — undo restores the database exactly', Object.keys(clean).length === 0, clean)
  const nr = await post(N, jar, body, opts); const nch = await changes(b0); const nsnap = await rawSnapshot(nch)
  if (keep === 'none') await undo(nch)

  if (nr.status === 501) { check(group, name + ' — ported', false, nr.text); return { lr, nr, lch, nch } }
  check(group, name + ' — same status', lr.status === nr.status, { laravel: lr.status, node: nr.status, lt: lr.text.slice(0, 300), nt: nr.text.slice(0, 300) })
  if (nr.generic) check(group, name + ' — same failing fields', JSON.stringify(Object.keys(lr.json?.errors ?? {}).sort()) === JSON.stringify(Object.keys(nr.json?.errors ?? {}).sort()), { laravel: lr.json?.errors, node: nr.json?.errors })
  else if (lr.status === 302) check(group, name + ' — same redirect', lr.location === nr.location, { laravel: lr.location, node: nr.location })
  else if (lr.status !== 419 && lr.status !== 403 && lr.status !== 500) check(group, name + ' — same response body, byte for byte', lr.text === nr.text, { laravel: lr.text.slice(0, 500), node: nr.text.slice(0, 500) })
  const d = diff(shape(lch), shape(nch))
  check(group, name + ' — same rows written, column for column', d === null, d)
  if (lsnap !== null || nsnap !== null) check(group, name + ' — same document snapshot text', lsnap === nsnap, { laravel: lsnap, node: nsnap })
  if (expect) expect({ lr, nr, lch, nch })
  return { lr, nr, lch, nch }
}

/** بيعةٌ كما تجريها الشاشة: أوّلًا بلا مجموع الشاشة (تُحسب بالطريقة القديمة)؛ فإن رُدّت بـ422 ومعها المجموع الصحيح أُعيدت به */
async function sell(group, name, jar, body, extra = {}) {
  const first = await both(group, name, jar, body, extra)
  const totals = first.lr.json?.totals
  if (first.lr.status === 422 && totals && first.nr.status === 422) {
    return await both(group, name + ' (with screen total)', jar, { ...body, expected_total: totals.total }, extra)
  }
  return first
}

const setting = async (bid, key, value) => { await q('delete from settings where business_id = $1 and key = $2', [bid, key]); if (value !== null) await q(`insert into settings (business_id, key, value, created_at, updated_at) values ($1,$2,$3,now(),now())`, [bid, key, value]) }
const vat = async (mode) => { for (const bid of [1, 2]) { await setting(bid, 'vat_enabled', mode === 'off' ? null : '1'); await setting(bid, 'tax_mode', mode.startsWith('inclusive') ? 'inclusive' : mode === 'off' ? null : 'exclusive'); await setting(bid, 'vat_rate', mode.endsWith('7.5') ? '7.5' : null) } }
const P = {}; for (const r of await q(`select id, business_id, sku from products where sku like 'T3-%'`)) (P[r.business_id] = P[r.business_id] ?? {})[r.sku.slice(3)] = Number(r.id)
const item = (bid, sku, qty, extra = {}) => ({ id: P[bid][sku], name: sku, qty, ...extra })

const cashier = { 1: await login('cashier_a'), 2: await login('cashier_b') }
const t0 = Date.now()
const start = await snapshot()

// ══════════ أ) بيعٌ ناجح — كلّ أوضاع الضريبة × سلال × خصومات × وسائل دفع، في متجرين ══════════
const carts = (bid) => [
  ['one item, cash', { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي' }],
  ['three items with baisa prices', { items: [item(bid, 'ROSE', 1), item(bid, 'BAISA', 7), item(bid, 'THIRD', 11)], payment_method: 'نقدي' }],
  ['product discount 15%', { items: [item(bid, 'DISC', 3)], payment_method: 'نقدي' }],
  ['exempt + 10% + default-rate lines together', { items: [item(bid, 'EXEMPT', 2), item(bid, 'TEN', 3), item(bid, 'ROSE', 1)], payment_method: 'نقدي' }],
  ['same product on two lines, with a note', { items: [item(bid, 'BAISA', 2, { note: 'ملاحظة تجريبيّة' }), item(bid, 'BAISA', 5)], payment_method: 'نقدي' }],
  ['coupon 10%', { items: [item(bid, 'ROSE', 2), item(bid, 'BAISA', 3)], payment_method: 'نقدي', coupon_code: 't3pct10' }],
  ['coupon 33.333% over mixed rates', { items: [item(bid, 'TEN', 1), item(bid, 'THIRD', 7), item(bid, 'EXEMPT', 1)], payment_method: 'نقدي', coupon_code: 'T3PCT33' }],
  ['fixed coupon 1.505', { items: [item(bid, 'DISC', 1), item(bid, 'BAISA', 1)], payment_method: 'نقدي', coupon_code: 'T3FIX' }],
  ['coupon larger than the sale (total zero)', { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', coupon_code: 'T3BIG' }],
  ['delivery fee with four decimals', { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', delivery_fee: '1.2345' }],
  ['card', { items: [item(bid, 'TEN', 2)], payment_method: 'بطاقة' }],
  ['bank transfer + coupon + delivery', { items: [item(bid, 'DISC', 2), item(bid, 'THIRD', 3)], payment_method: 'تحويل بنكي', coupon_code: 'T3PCT10', delivery_fee: 0.5 }],
  ['service without stock', { items: [item(bid, 'SERVICE', 2), item(bid, 'ROSE', 1)], payment_method: 'نقدي' }],
  ['Arabic digits in quantity and fee', { items: [item(bid, 'BAISA', '٣')], payment_method: 'نقدي', delivery_fee: '٠٫٧٥٠' }],
  ['large quantity', { items: [item(bid, 'THIRD', 397), item(bid, 'BAISA', 213)], payment_method: 'نقدي', coupon_code: 'T3PCT33' }],
]
for (const mode of ['off', 'exclusive', 'inclusive', 'exclusive-7.5', 'inclusive-7.5']) {
  await vat(mode)
  for (const bid of [1, 2]) for (const [name, body] of carts(bid)) await sell(`A:${mode}`, `shop ${bid} — ${name}`, cashier[bid], body)
}

// ══════════ ب) الرفض — لا شيء يُكتب، والرسالة نفسها ══════════
await vat('exclusive')
const nothing = ({ lch, nch }) => check('B', 'refusal writes nothing on either system', Object.keys(lch).length === 0 && Object.keys(nch).length === 0, { laravel: Object.keys(lch), node: Object.keys(nch) })
for (const bid of [1, 2]) {
  const other = bid === 1 ? 2 : 1; const j = cashier[bid]; const ok = { payment_method: 'نقدي' }
  const refusals = [
    ['unknown product', { ...ok, items: [{ id: 999999, name: 'x', qty: 1 }] }],
    ["another shop's product", { ...ok, items: [item(other, 'ROSE', 1)] }],
    ["own product mixed with another shop's", { ...ok, items: [item(bid, 'ROSE', 1), item(other, 'BAISA', 1)] }],
    ['stopped product', { ...ok, items: [item(bid, 'STOPPED', 1)] }],
    ['website-only product', { ...ok, items: [item(bid, 'WEBONLY', 1)] }],
    ['item without a product', { ...ok, items: [{ name: 'شيء', qty: 1 }] }],
    ['more than the shelf holds', { ...ok, items: [item(bid, 'LOW', 3)] }],
    ['shelf short across two lines', { ...ok, items: [item(bid, 'LOW', 2), item(bid, 'LOW', 1), item(bid, 'ROSE', 1)] }],
    ['wrong coupon', { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'NOPE' }],
    ["another shop's coupon is unknown here", { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'T3ONLY' + other }],
    ['stopped coupon', { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'T3OFF' }],
    ['expired coupon', { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'T3OLD' }],
    ['used-up coupon', { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'T3USED' }],
    ['coupon below its minimum', { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'T3MIN50' }],
    ['unknown payment method', { items: [item(bid, 'ROSE', 1)], payment_method: 'شيك' }],
    ['screen total is wrong', { ...ok, items: [item(bid, 'ROSE', 2)], expected_total: 4.999 }],
    ['screen total off by one baisa', { ...ok, items: [item(bid, 'ROSE', 2)], expected_total: 5.251 }],
    ['no items', { ...ok, items: [] }],
    ['items missing', { ...ok }],
    ['quantity zero', { ...ok, items: [item(bid, 'ROSE', 0)] }],
    ['quantity not a number', { ...ok, items: [item(bid, 'ROSE', 'abc')] }],
    ['no payment method', { items: [item(bid, 'ROSE', 1)] }],
    ['negative delivery fee', { ...ok, items: [item(bid, 'ROSE', 1)], delivery_fee: -1 }],
    ['coupon code too long', { ...ok, items: [item(bid, 'ROSE', 1)], coupon_code: 'X'.repeat(41) }],
  ]
  for (const [name, body] of refusals) await both('B', `shop ${bid} — ${name}`, j, body, { keep: 'none', expect: nothing })
  await both('B', `shop ${bid} — no CSRF token`, j, { ...ok, items: [item(bid, 'ROSE', 1)] }, { keep: 'none', opts: { noCsrf: true }, expect: nothing })
  // وسيلة دفعٍ أطفأها المتجر
  await setting(bid, 'pay_card', '0')
  await both('B', `shop ${bid} — payment method switched off by the shop`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'بطاقة', expected_total: 2.625 }, { keep: 'none', expect: nothing })
  await setting(bid, 'pay_card', null)
  // البيع بالسالب حين يسمح به المتجر
  await setting(bid, 'allow_negative_stock', '1')
  await sell('B', `shop ${bid} — selling below zero when the shop allows it`, j, { items: [item(bid, 'LOW', 5)], payment_method: 'نقدي' })
  await setting(bid, 'allow_negative_stock', null)
}
await both('B', 'guest (no session)', null, { items: [item(1, 'ROSE', 1)], payment_method: 'نقدي' }, { keep: 'none', expect: nothing })

// ══════════ ج) الأدوار — من يبيع ومن يُردّ ══════════
for (const key of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'super', 'psales', 'admin_e']) {
  const jar = await login(key); const bid = key.endsWith('_b') ? 2 : 1
  await sell('C', `role ${key}`, jar, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي' })
}

// ══════════ د) مفتاح منع التكرار ══════════
for (const bid of [1, 2]) {
  const uuid = `t3-${bid}-${Date.now()}`; const body = { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', client_uuid: uuid, expected_total: 2.625 }
  const first = await both('D', `shop ${bid} — first sale with a client key`, cashier[bid], body)
  const again = await both('D', `shop ${bid} — same key again is the same invoice`, cashier[bid], body, { keep: 'none', expect: nothing })
  check('D', `shop ${bid} — the repeat names the first invoice`, again.nr.json?.duplicate === true && again.nr.json?.invoice === first.nr.json?.invoice && again.lr.json?.invoice === first.nr.json?.invoice, { first: first.nr.json, again: again.nr.json })
  // والمفتاح نفسه في المتجر الآخر بيعةٌ مستقلّة لا تكرار
  const o = bid === 1 ? 2 : 1
  const cross = await both('D', `shop ${o} — the same key in another shop is a separate sale`, cashier[o], { ...body, items: [item(o, 'ROSE', 1)] })
  check('D', `shop ${o} — not treated as a duplicate`, cross.nr.json?.duplicate === undefined && cross.nr.status === 200, cross.nr.json)
}

// ══════════ هـ) التزامن — عشر بيعات معًا على كلٍّ من النظامين، ثمّ خمسٌ وخمس على المتجر نفسه ══════════
await vat('exclusive')
async function burst(name, plan) {
  const before = await snapshot()
  const stock0 = Object.fromEntries((await q(`select id, quantity from products where sku in ('T3-ROSE','T3-BAISA')`)).map((r) => [r.id, r.quantity]))
  const t = Date.now()
  const rs = await Promise.all(plan.map(([base, bid]) => post(base, cashier[bid], { items: [item(bid, 'ROSE', 1), item(bid, 'BAISA', 2)], payment_method: 'نقدي', expected_total: 3.329 })))
  const ms = Date.now() - t
  const ch = await changes(before)
  const okN = rs.filter((r) => r.status === 200 && r.json?.ok).length
  check('E', `${name} — every sale finished`, okN === plan.length, { ok: okN, of: plan.length, statuses: rs.map((r) => r.status), sample: rs.find((r) => r.status !== 200)?.text.slice(0, 300) })
  const orders = ch.orders?.added ?? []
  for (const bid of [...new Set(plan.map((p) => p[1]))]) {
    const mine = orders.filter((o) => o.business_id === bid); const want = plan.filter((p) => p[1] === bid).length
    const nums = mine.map((o) => Number(o.number.slice(4))).sort((a, b) => a - b)
    check('E', `${name} — shop ${bid}: invoice numbers unique and consecutive`, mine.length === want && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1), nums)
    const jv = (ch.journal_entries?.added ?? []).filter((e) => e.business_id === bid).map((e) => Number(e.number.slice(3))).sort((a, b) => a - b)
    check('E', `${name} — shop ${bid}: journal numbers unique and consecutive`, jv.length === want * 2 && jv.every((n, i) => i === 0 || n === jv[i - 1] + 1), jv)
    const rose = (await q('select quantity from products where id = $1', [P[bid].ROSE]))[0].quantity; const baisa = (await q('select quantity from products where id = $1', [P[bid].BAISA]))[0].quantity
    check('E', `${name} — shop ${bid}: shelf dropped by exactly what was sold`, rose === stock0[P[bid].ROSE] - want && baisa === stock0[P[bid].BAISA] - want * 2, { rose, baisa, want })
  }
  return ms
}
const timing = {}
timing.node10 = await burst('ten at once on AdonisJS, one shop', Array.from({ length: 10 }, () => [N, 1]))
timing.laravel10 = await burst('ten at once on Laravel, one shop', Array.from({ length: 10 }, () => [L, 1]))
timing.mixed10 = await burst('five on Laravel and five on AdonisJS at once, one shop', Array.from({ length: 10 }, (_, i) => [i % 2 ? N : L, 2]))
timing.twoShops = await burst('two shops at once on both systems', Array.from({ length: 12 }, (_, i) => [i % 2 ? N : L, i % 4 < 2 ? 1 : 2]))

// ══════════ و) العزل والدفاتر بعد كلّ ما جرى ══════════
const all = await changes(start)
const foreign = []
for (const [t, d] of Object.entries(all)) for (const r of [...d.added, ...d.changed.map((c) => ({ ...c.to, _id: c.id }))]) if (r.business_id !== undefined && r.business_id !== null && ![1, 2].includes(r.business_id) && !(t === 'activity_logs' && r.action !== 'checkout')) foreign.push([t, r.business_id, r.action])
check('F', 'no row of any other shop was written or changed', foreign.length === 0, foreign.slice(0, 5))
const crossed = await q(`select count(*)::int c from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id where o.business_id <> p.business_id`)
check('F', "no invoice carries another shop's product", crossed[0].c === 0, crossed)
const crossedMoves = await q(`select count(*)::int c from inventory_movements m join products p on p.id = m.product_id where m.business_id <> p.business_id`)
check('F', "no stock movement touches another shop's product", crossedMoves[0].c === 0, crossedMoves)
const crossedLines = await q(`select count(*)::int c from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id <> a.business_id`)
check('F', "no journal line posts to another shop's account", crossedLines[0].c === 0, crossedLines)
for (const bid of [1, 2]) {
  const tb = (await q(`select coalesce(sum(l.debit),0)::text d, coalesce(sum(l.credit),0)::text c from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted`, [bid]))[0]
  check('F', `shop ${bid}: trial balance balances to the baisa`, tb.d === tb.c, tb)
  const unbalanced = await q(`select e.number from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = $1 group by e.id having sum(l.debit) <> sum(l.credit)`, [bid])
  check('F', `shop ${bid}: every entry balances on its own`, unbalanced.length === 0, unbalanced.slice(0, 5))
  const mismatch = await q(`select o.number, o.total::text, coalesce(d.debit,0)::text debit from orders o left join lateral (select sum(l.debit) debit from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.sourceable_type = 'App\\Models\\Order' and e.sourceable_id = o.id and e.source = 'مبيعات') d on true where o.business_id = $1 and o.number like 'INV-%' and o.total <> coalesce(d.debit,0)`, [bid])
  check('F', `shop ${bid}: every invoice total equals its sale entry`, mismatch.length === 0, mismatch.slice(0, 5))
  const parts = await q(`select number from orders where business_id = $1 and round(subtotal - discount + tax + delivery_fee, 3) <> total`, [bid])
  check('F', `shop ${bid}: subtotal − discount + tax + delivery = total on every invoice`, parts.length === 0, parts.slice(0, 5))
  const trx = await q(`select o.number from orders o left join transactions t on t.order_id = o.id where o.business_id = $1 and (t.id is null or t.amount <> o.total or t.tax_amount <> o.tax or t.business_id <> o.business_id)`, [bid])
  check('F', `shop ${bid}: every invoice has its money movement with the same amount and tax`, trx.length === 0, trx.slice(0, 5))
  const dup = await q(`select number, count(*) c from orders where business_id = $1 group by number having count(*) > 1`, [bid])
  check('F', `shop ${bid}: no invoice number repeats`, dup.length === 0, dup)
  const stock = await q(`select p.sku, p.quantity, s.q from products p join (select product_id, sum(quantity) q from branch_stocks group by 1) s on s.product_id = p.id where p.business_id = $1 and p.quantity <> s.q`, [bid])
  check('F', `shop ${bid}: branch shelves add up to the product total`, stock.length === 0, stock)
  const moved = await q(`select p.sku from products p join (select product_id, sum(quantity::int) q from inventory_movements where type = 'بيع' group by 1) m on m.product_id = p.id join (select i.product_id, sum(i.quantity) q from order_items i join orders o on o.id = i.order_id where o.business_id = $1 group by 1) s on s.product_id = p.id where p.business_id = $1 and p.tracks_stock and -m.q <> s.q`, [bid])
  check('F', `shop ${bid}: stock movements equal quantities sold`, moved.length === 0, moved)
}

const total = results.length; const failed = results.filter((r) => !r.ok)
const summary = { ran_at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), total, passed: total - failed.length, failed: failed.length, groups, timing_ms: timing }
writeFileSync(resolve(POC, 'results/t3-results.json'), JSON.stringify({ summary, failed, results }, null, 1))
console.log(JSON.stringify(summary, null, 1))
await db.end()
process.exit(failed.length ? 1 : 0)
