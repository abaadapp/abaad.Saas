// T3B — العميل المسجَّل والبيع الآجل والولاء على الصندوق: Laravel ↔ AdonisJS على القاعدة المعزولة نفسها.
//
// الطريقة طريقة T3: لكلّ حالة — تُنفَّذ على Laravel وتُلتقط كلّ كتابةٍ في القاعدة كلّها، ثمّ تُعاد القاعدة إلى ما كانت، ثمّ تُنفَّذ الحالة
// نفسها على AdonisJS من الحال نفسها، وتُقارَن الكتابتان صفًّا بصفّ وعمودًا بعمود والردّان حرفًا بحرف. تبقى كتابة AdonisJS فيتراكم التاريخ.
// ما لم يُنقل (501) يُفحص أنّه رُدّ صراحةً ولم يكتب شيئًا — ويُعدّ في مجموعة «N» لا في النجاح.
import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path'
import { login, q, db, L, N, POC } from '../t2/lib.mjs'
import { snapshot, changes } from '../t3/lib.mjs'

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
  const order = ['journal_lines', 'journal_entries', 'transactions', 'inventory_movements', 'order_items', 'coupon_redemptions', 'point_transactions', 'customer_payments', 'activity_logs', 'branch_stocks', 'orders']
  for (const t of [...Object.keys(ch).filter((t) => !order.includes(t)), ...order]) if (ch[t]?.added.length) await q(`delete from "${t}" where id = any($1)`, [ch[t].added.map((r) => r.id)])
}

const ACCOUNTS = new Map((await q('select id, business_id, system_key, code from accounts')).map((a) => [Number(a.id), `${a.system_key ?? a.code}`]))
/** صورةٌ قابلة للمقارنة: بلا معرّفات متسلسلة ولا طوابع؛ المفاتيح الأجنبيّة لما كُتب للتوّ تصير ترتيبًا */
function shape(ch) {
  const ord = {}; for (const t of ['orders', 'journal_entries', 'transactions', 'customer_payments']) ord[t] = new Map((ch[t]?.added ?? []).map((r) => r.id).sort((a, b) => a - b).map((id, i) => [id, `${t}#${i + 1}`]))
  const row = (t, r) => {
    const o = {}
    for (const [k, v] of Object.entries(r)) {
      if (k === 'id' || k === 'created_at' || k === 'updated_at') continue
      if (/_at$/.test(k)) o[k] = v === null ? null : 'SET'
      else if (k === 'account_id') o[k] = ACCOUNTS.get(Number(v)) ?? v
      else if (k === 'order_id' && v !== null) o[k] = ord.orders.get(v) ?? v
      else if (k === 'journal_entry_id' && v !== null) o[k] = ord.journal_entries.get(v) ?? v
      else if (k === 'sourceable_id' && v !== null) o[k] = (String(r.sourceable_type).endsWith('CustomerPayment') ? ord.customer_payments : ord.orders).get(v) ?? v
      else if (k === 'subject_id' && v !== null) o[k] = r.subject_type === 'customer_payment' ? ord.customer_payments.get(v) ?? v : r.subject_type === 'customer' ? v : ord.orders.get(v) ?? v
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
function diff(a, b, path = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return null
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return { path, laravel: a, node: b }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], path + '/' + k); if (d) return d }
  return { path, laravel: a, node: b }
}
const rawSnapshot = async (ch) => ch.orders?.added.length ? (await q('select document_snapshot::text t from orders where id = $1', [ch.orders.added[0].id]))[0].t : null
const rawBasis = async (ch) => ch.orders?.added.length ? (await q('select loyalty_basis::text t from orders where id = $1', [ch.orders.added[0].id]))[0].t : null

/**
 * حالةٌ واحدة على النظامين من الحال نفسها.
 * keep: 'node' (الافتراضيّ) تبقى كتابة AdonisJS؛ 'none' تُردّ الكتابتان. notPorted: يُنتظر من AdonisJS 501 بلا كتابة.
 */
async function both(group, name, jar, body, { keep = 'node', opts = {}, expect, notPorted = false } = {}) {
  const b0 = await snapshot()
  const lr = await post(L, jar, body, opts); const lch = await changes(b0); const lsnap = await rawSnapshot(lch); const lbasis = await rawBasis(lch)
  await undo(lch)
  const clean = await changes(b0)
  check(group, name + ' — undo restores the database exactly', Object.keys(clean).length === 0, clean)
  const nr = await post(N, jar, body, opts); const nch = await changes(b0); const nsnap = await rawSnapshot(nch); const nbasis = await rawBasis(nch)
  if (keep === 'none') await undo(nch)

  // notPorted: 501 مسمّى بلا كتابة حيث المسار ما زال غير منقول على هذا الفرع؛ وحيث نُقل (الشجرة المدموجة) لا يُقبل «أيّ شيء» بل تُقارَن الحالة بـLaravel كاملةً كأيّ حالة منقولة
  if (notPorted && nr.status === 501) {
    check('N', name + ' — refused as not ported (501) and nothing written', nr.status === 501 && Object.keys(nch).length === 0, { status: nr.status, text: nr.text.slice(0, 200), wrote: Object.keys(nch) })
    if (keep !== 'none' && Object.keys(nch).length) await undo(nch)
    return { lr, nr, lch, nch }
  }
  if (nr.status === 501) { check(group, name + ' — ported', false, nr.text); return { lr, nr, lch, nch } }
  check(group, name + ' — same status', lr.status === nr.status, { laravel: lr.status, node: nr.status, lt: lr.text.slice(0, 300), nt: nr.text.slice(0, 300) })
  if (nr.generic) check(group, name + ' — same failing fields', JSON.stringify(Object.keys(lr.json?.errors ?? {}).sort()) === JSON.stringify(Object.keys(nr.json?.errors ?? {}).sort()), { laravel: lr.json?.errors, node: nr.json?.errors })
  else if (lr.status === 302) check(group, name + ' — same redirect', lr.location === nr.location, { laravel: lr.location, node: nr.location })
  else if (lr.status !== 419 && lr.status !== 403 && lr.status !== 500) check(group, name + ' — same response body, byte for byte', lr.text === nr.text, { laravel: lr.text.slice(0, 700), node: nr.text.slice(0, 700) })
  const d = diff(shape(lch), shape(nch))
  check(group, name + ' — same rows written, column for column', d === null, d)
  if (lsnap !== null || nsnap !== null) check(group, name + ' — same document snapshot text', lsnap === nsnap, { laravel: lsnap, node: nsnap })
  if (lbasis !== null || nbasis !== null) check(group, name + ' — same loyalty basis text', lbasis === nbasis, { laravel: lbasis, node: nbasis })
  if (expect) expect({ lr, nr, lch, nch })
  return { lr, nr, lch, nch }
}

/** بيعةٌ كما تجريها الشاشة: إن رُدّت بـ422 ومعها المجموع الصحيح أُعيدت به */
async function sell(group, name, jar, body, extra = {}) {
  const first = await both(group, name, jar, body, extra)
  const totals = first.lr.json?.totals
  if (first.lr.status === 422 && totals && first.nr.status === 422) return await both(group, name + ' (with screen total)', jar, { ...body, expected_total: totals.total }, extra)
  return first
}
/** استبدالٌ كما تجريه الشاشة: طلبٌ بمبلغٍ غير متّفق عليه يُردّ بعرض النظام (422 + loyalty)، ثمّ يُعاد بالعرض نفسه */
async function redeem(group, name, jar, body, extra = {}) {
  const ask = await both(group, name + ' — stale offer is refused with the current one', jar, { ...body, redeem_points: 1, redeem_discount: 999999 }, { keep: 'none', expect: nothing(group) })
  const offer = ask.lr.json?.loyalty
  check(group, name + ' — the refusal carries an offer', ask.lr.status === 422 && offer !== undefined && ask.nr.status === 422, { lr: ask.lr.text.slice(0, 300), nr: ask.nr.text.slice(0, 300) })
  if (!offer || !(offer.points > 0)) return { offer, sale: null }
  const sale = await sell(group, name + ` — redeeming ${offer.points} points for ${offer.discount}`, jar, { ...body, redeem_points: offer.points, redeem_discount: offer.discount }, extra)
  return { offer, sale }
}
const nothing = (group) => ({ lch, nch }) => check(group, 'refusal writes nothing on either system', Object.keys(lch).length === 0 && Object.keys(nch).length === 0, { laravel: Object.keys(lch), node: Object.keys(nch) })
const ok200 = (group, name) => ({ lr, nr }) => check(group, name + ' — the sale went through on both', lr.status === 200 && nr.status === 200 && lr.json?.ok === true, { lr: lr.text.slice(0, 300), nr: nr.text.slice(0, 300) })
const refused = (group, name, key) => (r) => { nothing(group)(r); check(group, name + ` — refused on «${key}»`, r.lr.status === 422 && r.nr.status === 422 && r.lr.json?.errors?.[key] !== undefined, { lr: r.lr.text.slice(0, 300), nr: r.nr.text.slice(0, 300) }) }

const setting = async (bid, key, value) => { await q('delete from settings where business_id = $1 and key = $2', [bid, key]); if (value !== null) await q(`insert into settings (business_id, key, value, created_at, updated_at) values ($1,$2,$3,now(),now())`, [bid, key, value]) }
const vat = async (mode) => { for (const bid of [1, 2]) { await setting(bid, 'vat_enabled', mode === 'off' ? null : '1'); await setting(bid, 'tax_mode', mode.startsWith('inclusive') ? 'inclusive' : mode === 'off' ? null : 'exclusive'); await setting(bid, 'vat_rate', mode.endsWith('7.5') ? '7.5' : null) } }
const LOYALTY_KEYS = ['loyalty_enabled', 'loyalty_earn_rate', 'loyalty_redeem_enabled', 'loyalty_redeem_min', 'loyalty_redeem_mode', 'loyalty_redeem_points', 'loyalty_redeem_value', 'loyalty_redeem_percent', 'loyalty_redeem_min_invoice', 'loyalty_redeem_max_pct', 'loyalty_redeem_max_amount']
const loyalty = async (set = {}) => { for (const bid of [1, 2]) for (const k of LOYALTY_KEYS) await setting(bid, k, set[k.replace('loyalty_', '')] ?? null) }
const P = {}; for (const r of await q(`select id, business_id, sku from products where sku like 'T3-%'`)) (P[r.business_id] = P[r.business_id] ?? {})[r.sku.slice(3)] = Number(r.id)
const C = {}; for (const r of await q(`select id, business_id, customer_reference ref, name, name_en, phone, points from customers where customer_reference like 'T3B-%'`)) (C[r.business_id] = C[r.business_id] ?? {})[r.ref.slice(4)] = r
const item = (bid, sku, qty, extra = {}) => ({ id: P[bid][sku], name: sku, qty, ...extra })
const points = async (id) => Number((await q('select points from customers where id = $1', [id]))[0].points)
const setPoints = async (id, n) => q('update customers set points = $2 where id = $1', [id, n])

const cashier = { 1: await login('cashier_a'), 2: await login('cashier_b') }
const admin = { 1: await login('admin_a'), 2: await login('admin_b') }
const t0 = Date.now()
const start = await snapshot()
const seeded = Object.fromEntries((await q(`select id, points from customers where customer_reference like 'T3B-%'`)).map((r) => [r.id, Number(r.points)]))
await vat('exclusive'); await loyalty()

// ══════════ ز) العميل المسجَّل: كيف يُعرف، وأعلامه، ولغته، وكوبونه ══════════
for (const bid of [1, 2]) {
  const o = bid === 1 ? 2 : 1; const j = cashier[bid]; const c = C[bid]; const cash = { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي' }
  const named = (name, want) => ({ nch, lch }) => check('G', `shop ${bid} — ${name}: the invoice is on ${want === null ? 'no customer' : 'the customer'}`, (nch.orders?.added[0]?.customer_id ?? null) === want && (lch.orders?.added[0]?.customer_id ?? null) === want, { node: nch.orders?.added[0]?.customer_id, laravel: lch.orders?.added[0]?.customer_id })
  await sell('G', `shop ${bid} — customer by id`, j, { ...cash, customer_id: c.ZERO.id }, { expect: named('by id', c.ZERO.id) })
  await sell('G', `shop ${bid} — customer by phone`, j, { ...cash, customer_phone: c.ZERO.phone }, { expect: named('by phone', c.ZERO.id) })
  await sell('G', `shop ${bid} — customer by Arabic name`, j, { ...cash, customer: c.ZERO.name }, { expect: named('by name', c.ZERO.id) })
  await sell('G', `shop ${bid} — customer by English name`, j, { ...cash, customer: c.PTS.name_en }, { expect: named('by English name', c.PTS.id) })
  await sell('G', `shop ${bid} — a name two customers share is a cash sale under that name`, j, { ...cash, customer: c.TWIN.name }, { expect: named('shared name', null) })
  await sell('G', `shop ${bid} — a typed name nobody has`, j, { ...cash, customer: 'زبون عابر' }, { expect: named('unknown name', null) })
  await sell('G', `shop ${bid} — id wins over phone and name`, j, { ...cash, customer_id: c.FEW.id, customer_phone: c.ZERO.phone, customer: c.PTS.name }, { expect: named('id first', c.FEW.id) })
  await sell('G', `shop ${bid} — unknown customer id is a cash sale`, j, { ...cash, customer_id: 99999999 }, { expect: named('unknown id', null) })
  await sell('G', `shop ${bid} — another shop's customer id is not found here`, j, { ...cash, customer_id: C[o].PTS.id }, { expect: named("other shop's id", null) })
  await sell('G', `shop ${bid} — another shop's customer phone is not found here`, j, { ...cash, customer_phone: C[o].PTS.phone }, { expect: named("other shop's phone", null) })
  await sell('G', `shop ${bid} — customer without a phone`, j, { ...cash, customer_id: c.NOPHONE.id }, { expect: named('no phone', c.NOPHONE.id) })
  await sell('G', `shop ${bid} — card + delivery + two lines for a customer`, j, { items: [item(bid, 'DISC', 2), item(bid, 'THIRD', 7)], payment_method: 'بطاقة', delivery_fee: 0.75, customer_id: c.ZERO.id })

  // أعلام العميل
  await sell('G', `shop ${bid} — customer with a warning still buys`, j, { ...cash, customer_id: c.WARN.id }, { expect: ok200('G', `shop ${bid} — warning`) })
  await both('G', `shop ${bid} — blocked customer is refused`, j, { ...cash, customer_id: c.BLOCK.id }, { keep: 'none', expect: refused('G', `shop ${bid} — blocked`, 'customer_block') })
  await both('G', `shop ${bid} — blocked: a cashier's reason does not override`, j, { ...cash, customer_id: c.BLOCK.id, block_override_reason: 'أريد' }, { keep: 'none', expect: refused('G', `shop ${bid} — cashier override`, 'customer_block') })
  await both('G', `shop ${bid} — blocked: the owner without a reason is asked for one`, admin[bid], { ...cash, customer_id: c.BLOCK.id }, { keep: 'none', expect: refused('G', `shop ${bid} — owner, no reason`, 'customer_block') })
  await both('G', `shop ${bid} — blocked: the owner with a blank reason`, admin[bid], { ...cash, customer_id: c.BLOCK.id, block_override_reason: '   ' }, { keep: 'none', expect: refused('G', `shop ${bid} — owner, blank reason`, 'customer_block') })
  await sell('G', `shop ${bid} — blocked: the owner overrides with a reason (logged)`, admin[bid], { ...cash, customer_id: c.BLOCK.id, block_override_reason: 'دفع نقدًا مقدّمًا' }, { expect: ({ nch }) => check('G', `shop ${bid} — the override is in the activity log`, (nch.activity_logs?.added ?? []).some((a) => a.subject_type === 'customer' && a.subject_id === c.BLOCK.id), nch.activity_logs?.added) })
  await setting(bid, 'customer_block_manager_override', '0')
  await both('G', `shop ${bid} — blocked: override switched off refuses the owner too`, admin[bid], { ...cash, customer_id: c.BLOCK.id, block_override_reason: 'سبب' }, { keep: 'none', expect: refused('G', `shop ${bid} — override off`, 'customer_block') })
  await setting(bid, 'customer_block_manager_override', null)
  await setting(bid, 'customer_sale_blocking_enabled', '0')
  await sell('G', `shop ${bid} — blocking switched off: the blocked customer buys`, j, { ...cash, customer_id: c.BLOCK.id }, { expect: ok200('G', `shop ${bid} — blocking off`) })
  await setting(bid, 'customer_sale_blocking_enabled', null)
  await setting(bid, 'customer_alerts_enabled', '0')
  await sell('G', `shop ${bid} — alerts switched off: the blocked customer buys`, j, { ...cash, customer_id: c.BLOCK.id }, { expect: ok200('G', `shop ${bid} — alerts off`) })
  await setting(bid, 'customer_alerts_enabled', null)

  // لغة رسائل العميل
  await both('G', `shop ${bid} — customer without a language needs one`, j, { ...cash, customer_id: c.NOLANG.id }, { keep: 'none', expect: refused('G', `shop ${bid} — no language`, 'customer_language') })
  await both('G', `shop ${bid} — an unknown language is invalid`, j, { ...cash, customer_id: c.NOLANG.id, customer_language: 'fr' }, { keep: 'none', expect: nothing('G') })
  await sell('G', `shop ${bid} — the chosen language is saved on the customer`, j, { ...cash, customer_id: c.NOLANG.id, customer_language: 'en' }, { expect: async () => check('G', `shop ${bid} — language saved`, (await q('select language from customers where id = $1', [c.NOLANG.id]))[0].language === 'en') })
  await sell('G', `shop ${bid} — next sale needs no language`, j, { ...cash, customer_id: c.NOLANG.id }, { expect: ok200('G', `shop ${bid} — language kept`) })

  // كوبون مرّةً لكلّ عميل
  const once = { ...cash, items: [item(bid, 'ROSE', 2)], coupon_code: 'T3BONCE' }
  await both('G', `shop ${bid} — per-customer coupon needs a customer or a phone`, j, once, { keep: 'none', expect: refused('G', `shop ${bid} — coupon, nobody`, 'coupon_code') })
  await sell('G', `shop ${bid} — per-customer coupon: first use by a card`, j, { ...once, customer_id: c.ZERO.id }, { expect: ok200('G', `shop ${bid} — coupon first use`) })
  await both('G', `shop ${bid} — per-customer coupon: second use by the same card`, j, { ...once, customer_id: c.ZERO.id, expected_total: 4.725 }, { keep: 'none', expect: refused('G', `shop ${bid} — coupon second use`, 'coupon_code') })
  await both('G', `shop ${bid} — per-customer coupon: same person by phone only`, j, { ...once, customer_phone: c.ZERO.phone, expected_total: 4.725 }, { keep: 'none', expect: refused('G', `shop ${bid} — coupon by phone`, 'coupon_code') })
  await sell('G', `shop ${bid} — per-customer coupon: another customer`, j, { ...once, customer_id: c.FEW.id }, { expect: ok200('G', `shop ${bid} — coupon other customer`) })
  await sell('G', `shop ${bid} — per-customer coupon: a walk-in by typed phone`, j, { ...once, customer_phone: '9' + bid + '777123' }, { expect: ok200('G', `shop ${bid} — coupon walk-in`) })
  await both('G', `shop ${bid} — per-customer coupon: the same walk-in phone with a country code`, j, { ...once, customer_phone: '+968 9' + bid + '777123', expected_total: 4.725 }, { keep: 'none', expect: refused('G', `shop ${bid} — coupon walk-in again`, 'coupon_code') })
  await sell('G', `shop ${bid} — per-customer coupon: customer without a phone, first use`, j, { ...once, customer_id: c.NOPHONE.id }, { expect: ok200('G', `shop ${bid} — coupon no-phone`) })
  await both('G', `shop ${bid} — per-customer coupon: customer without a phone, second use`, j, { ...once, customer_id: c.NOPHONE.id, expected_total: 4.725 }, { keep: 'none', expect: refused('G', `shop ${bid} — coupon no-phone again`, 'coupon_code') })
  await sell('G', `shop ${bid} — an ordinary coupon for a customer records who used it`, j, { ...cash, items: [item(bid, 'ROSE', 2), item(bid, 'BAISA', 3)], coupon_code: 'T3PCT10', customer_id: c.WARN.id }, { expect: ({ nch }) => check('G', `shop ${bid} — redemption row written`, (nch.coupon_redemptions?.added ?? []).length === 1, nch.coupon_redemptions) })
}

// ══════════ ح) الولاء: اكتساب واستبدال ورفض، بالوضعين وبكلّ الحدود ══════════
const carts = (bid) => [
  ['one item', [item(bid, 'ROSE', 4)]],
  ['baisa prices', [item(bid, 'ROSE', 1), item(bid, 'BAISA', 7), item(bid, 'THIRD', 11)]],
  ['mixed rates', [item(bid, 'EXEMPT', 2), item(bid, 'TEN', 3), item(bid, 'DISC', 1)]],
]
for (const mode of ['off', 'exclusive', 'inclusive', 'inclusive-7.5']) {
  await vat(mode); await loyalty()
  for (const bid of [1, 2]) for (const [name, items] of carts(bid)) {
    await sell(`H:${mode}`, `shop ${bid} — earn only, ${name}`, cashier[bid], { items, payment_method: 'نقدي', customer_id: C[bid].ZERO.id })
    await redeem(`H:${mode}`, `shop ${bid} — redeem the most allowed, ${name}`, cashier[bid], { items, payment_method: 'نقدي', customer_id: C[bid].PTS.id })
    await setPoints(C[bid].PTS.id, 1000)
  }
}
await vat('exclusive')
const variants = [
  ['fixed: 100 points = 1.000, cap 50%', {}],
  ['fixed: 10 points = 0.335', { redeem_points: '10', redeem_value: '0.335' }],
  ['fixed: no percentage cap', { redeem_max_pct: '' }],
  ['fixed: amount cap 1.250', { redeem_max_amount: '1.250' }],
  ['fixed: minimum invoice 5', { redeem_min_invoice: '5' }],
  ['fixed: minimum 300 points', { redeem_min: '300' }],
  ['percent: 100 points = 10%', { redeem_mode: 'percent' }],
  ['percent: 7 points = 2.5%, cap 33.333%', { redeem_mode: 'percent', redeem_points: '7', redeem_percent: '2.5', redeem_max_pct: '33.333' }],
  ['percent: amount cap 0.777', { redeem_mode: 'percent', redeem_max_amount: '0.777' }],
  ['earn rate 2.5', { earn_rate: '2.5' }],
  ['earn rate 0', { earn_rate: '0' }],
  ['redemption switched off', { redeem_enabled: '0' }],
  ['loyalty switched off', { enabled: '0' }],
]
for (const [vname, set] of variants) {
  await loyalty(set)
  for (const bid of [1, 2]) {
    const j = cashier[bid]; const c = C[bid]; const base = { items: [item(bid, 'ROSE', 3), item(bid, 'BAISA', 5)], payment_method: 'نقدي' }
    await setPoints(c.PTS.id, 1000); await setPoints(c.FEW.id, 150)
    await sell('H:rules', `shop ${bid} — ${vname}: earn`, j, { ...base, customer_id: c.ZERO.id })
    await redeem('H:rules', `shop ${bid} — ${vname}: redeem (1000 points)`, j, { ...base, customer_id: c.PTS.id })
    await redeem('H:rules', `shop ${bid} — ${vname}: redeem (150 points)`, j, { ...base, customer_id: c.FEW.id })
    await redeem('H:rules', `shop ${bid} — ${vname}: redeem on a small sale`, j, { items: [item(bid, 'BAISA', 2)], payment_method: 'نقدي', customer_id: c.PTS.id })
    await redeem('H:rules', `shop ${bid} — ${vname}: redeem after a coupon`, j, { ...base, coupon_code: 'T3PCT33', customer_id: c.PTS.id })
  }
}
await loyalty()
for (const bid of [1, 2]) {
  const j = cashier[bid]; const c = C[bid]; const base = { items: [item(bid, 'ROSE', 4)], payment_method: 'نقدي' }
  await setPoints(c.PTS.id, 1000)
  await sell('H', `shop ${bid} — part redemption: 200 of 1000 points for 2.000`, j, { ...base, customer_id: c.PTS.id, redeem_points: 200, redeem_discount: 2 })
  await sell('H', `shop ${bid} — redemption agreed as text numbers`, j, { ...base, customer_id: c.PTS.id, redeem_points: '100', redeem_discount: '1.000' })
  const stale = (name, body, key = 'redeem_points') => both('H', `shop ${bid} — ${name}`, j, { ...base, ...body }, { keep: 'none', expect: refused('H', `shop ${bid} — ${name}`, key) })
  await stale('more points than the cap allows', { customer_id: c.PTS.id, redeem_points: 900, redeem_discount: 9 })
  await stale('the agreed discount is one baisa off', { customer_id: c.PTS.id, redeem_points: 200, redeem_discount: 2.001 })
  await stale('more points than the balance', { customer_id: c.FEW.id, redeem_points: 400, redeem_discount: 4 })
  await setPoints(c.ZERO.id, 0)
  await stale('customer with no points', { customer_id: c.ZERO.id, redeem_points: 100, redeem_discount: 1 })
  await setPoints(c.FEW.id, 99)
  await stale('balance below the minimum', { customer_id: c.FEW.id, redeem_points: 99, redeem_discount: 0.99 })
  await setPoints(c.FEW.id, 150)
  await sell('H', `shop ${bid} — points asked for a cash sale are ignored`, j, { ...base, redeem_points: 200, redeem_discount: 2 }, { expect: ({ nch }) => check('H', `shop ${bid} — no points row for a cash sale`, !nch.point_transactions, nch.point_transactions) })
  await sell('H', `shop ${bid} — zero points asked`, j, { ...base, customer_id: c.PTS.id, redeem_points: 0, redeem_discount: 0 })
  await both('H', `shop ${bid} — negative points are invalid`, j, { ...base, customer_id: c.PTS.id, redeem_points: -5, redeem_discount: 0 }, { keep: 'none', expect: nothing('H') })
  await sell('H', `shop ${bid} — a coupon that makes the sale free earns nothing`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', coupon_code: 'T3BIG', customer_id: c.ZERO.id }, { expect: ({ nr }) => check('H', `shop ${bid} — nothing earned on a free sale`, nr.json?.points_earned === 0, nr.json) })
  // بيعة طابورٍ بلا مبلغٍ متّفق عليه: غير منقولة
  await both('H', `shop ${bid} — points without an agreed discount (offline queue)`, j, { ...base, customer_id: c.PTS.id, redeem_points: 100 }, { keep: 'none', notPorted: true })
}

// ══════════ ط) البيع الآجل ══════════
for (const bid of [1, 2]) {
  const o = bid === 1 ? 2 : 1; const j = cashier[bid]; const c = C[bid]; const base = { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', credit: true }   // 5.250
  const no = (name, body, key, jar = j) => both('I', `shop ${bid} — ${name}`, jar, { ...base, ...body }, { keep: 'none', expect: refused('I', `shop ${bid} — ${name}`, key) })
  await no('credit without a customer', {}, 'customer_id')
  await no("credit for another shop's customer", { customer_id: C[o].MONTH.id }, 'customer_id')
  await no('credit for a customer not allowed credit', { customer_id: c.NOCREDIT.id }, 'credit')
  await setting(bid, 'pay_credit', '0')
  await no('credit switched off by the shop', { customer_id: c.MONTH.id }, 'credit')
  await setting(bid, 'pay_credit', null)
  await both('I', `shop ${bid} — credit flag is not a boolean`, j, { ...base, credit: 'yes', customer_id: c.MONTH.id }, { keep: 'none', expect: nothing('I') })
  const unpaid = (name) => ({ nch, lch }) => check('I', `shop ${bid} — ${name}: unpaid invoice debits receivables`, nch.orders?.added[0]?.payment_status === 'غير مدفوع' && lch.orders?.added[0]?.payment_status === 'غير مدفوع' && (nch.journal_lines?.added ?? []).some((l) => ACCOUNTS.get(Number(l.account_id)) === 'receivable' && Number(l.debit) > 0), { status: nch.orders?.added[0]?.payment_status })
  await sell('I', `shop ${bid} — monthly-billing customer buys on credit (5.250 of 20.000)`, j, { ...base, customer_id: c.MONTH.id }, { expect: unpaid('first credit sale') })
  await sell('I', `shop ${bid} — second credit sale with a coupon`, j, { ...base, items: [item(bid, 'DISC', 1)], coupon_code: 'T3PCT10', customer_id: c.MONTH.id }, { expect: unpaid('second credit sale') })
  await no('credit sale that would pass the limit', { items: [item(bid, 'ROSE', 4)], customer_id: c.MONTH.id }, 'credit')
  await no("credit over the limit: a cashier's reason does not override", { items: [item(bid, 'ROSE', 4)], customer_id: c.MONTH.id, credit_override_reason: 'أريد' }, 'credit')
  await no('credit over the limit: the owner without a reason is asked for one', { items: [item(bid, 'ROSE', 4)], customer_id: c.MONTH.id }, 'credit', admin[bid])
  await sell('I', `shop ${bid} — credit over the limit: the owner overrides with a reason (logged)`, admin[bid], { ...base, items: [item(bid, 'ROSE', 4)], customer_id: c.MONTH.id, credit_override_reason: 'عميل قديم — بموافقتي' }, { expect: ({ nch }) => check('I', `shop ${bid} — the credit override is in the activity log`, (nch.activity_logs?.added ?? []).some((a) => a.subject_type === 'customer' && a.subject_id === c.MONTH.id), nch.activity_logs?.added) })
  await sell('I', `shop ${bid} — credit with part paid now in cash`, j, { ...base, items: [item(bid, 'BAISA', 4)], customer_id: c.MONTHNL.id, paid_now: 1.005 }, { expect: ({ nch }) => check('I', `shop ${bid} — a receipt was written for the part paid`, (nch.customer_payments?.added ?? []).length === 1 && nch.customer_payments.added[0].amount === 1.005, nch.customer_payments) })
  await sell('I', `shop ${bid} — credit with more paid now than the total (nothing left on credit)`, j, { ...base, items: [item(bid, 'BAISA', 1)], customer_id: c.MONTHNL.id, paid_now: 50 })
  await sell('I', `shop ${bid} — customer without a limit buys a large sale on credit`, j, { ...base, items: [item(bid, 'DISC', 3), item(bid, 'TEN', 2)], customer_id: c.MONTHNL.id }, { expect: unpaid('no limit') })
  await sell('I', `shop ${bid} — credit by card with part paid by card`, j, { ...base, payment_method: 'بطاقة', customer_id: c.MONTHNL.id, paid_now: '2.500' })
  await sell('I', `shop ${bid} — credit by bank transfer with part paid`, j, { ...base, payment_method: 'تحويل بنكي', customer_id: c.MONTHNL.id, paid_now: 0.5, delivery_fee: 1 })
  await sell('I', `shop ${bid} — paid_now without credit is an ordinary paid sale`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', customer_id: c.MONTHNL.id, paid_now: 1 }, { expect: ({ nch }) => check('I', `shop ${bid} — paid, no receipt`, nch.orders?.added[0]?.payment_status === 'مدفوع' && !nch.customer_payments, nch.orders?.added[0]?.payment_status) })
  await setPoints(c.MONTH.id, 1000)
  await redeem('I', `shop ${bid} — credit sale that also redeems points`, admin[bid], { ...base, items: [item(bid, 'ROSE', 1)], customer_id: c.MONTH.id, credit_override_reason: 'مع استبدال' })
  // عميل آجل بفاتورة (غير الفوترة الشهريّة): مسار CustomerInvoices لم يُنقل
}

// ══════════ ي) الأدوار: من يبيع لعميل، ومن يبيع آجلًا، ومن يتجاوز ══════════
await loyalty()
for (const key of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'super', 'psales', 'admin_e']) {
  const jar = await login(key); const bid = key.endsWith('_b') ? 2 : 1; const c = C[bid]
  await sell('J', `role ${key} — sale to a registered customer`, jar, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', customer_id: c.ZERO.id })
  await sell('J', `role ${key} — credit sale`, jar, { items: [item(bid, 'BAISA', 1)], payment_method: 'نقدي', customer_id: c.MONTHNL.id, credit: true })
  await sell('J', `role ${key} — blocked customer with a reason`, jar, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', customer_id: c.BLOCK.id, block_override_reason: 'سبب الدور' }, { keep: 'none' })
  await sell('J', `role ${key} — credit over the limit with a reason`, jar, { items: [item(bid, 'DISC', 10)], payment_method: 'نقدي', customer_id: c.MONTH.id, credit: true, credit_override_reason: 'سبب الدور' }, { keep: 'none' })
}

// ══════════ ك) مفتاح منع التكرار مع نقاطٍ وآجل ══════════
for (const bid of [1, 2]) {
  const c = C[bid]; await setPoints(c.PTS.id, 1000)
  const uuid = `t3b-${bid}-${Date.now()}`; const body = { items: [item(bid, 'ROSE', 4)], payment_method: 'نقدي', client_uuid: uuid, expected_total: 8.4, customer_id: c.PTS.id, redeem_points: 200, redeem_discount: 2 }
  const first = await both('K', `shop ${bid} — first redemption sale with a client key`, cashier[bid], body)
  const after = await points(c.PTS.id)
  const again = await both('K', `shop ${bid} — the same key again is the same invoice`, cashier[bid], body, { keep: 'none', expect: nothing('K') })
  check('K', `shop ${bid} — the repeat names the first invoice and spends no points`, again.nr.json?.duplicate === true && again.lr.json?.duplicate === true && again.nr.json?.invoice === first.nr.json?.invoice && (await points(c.PTS.id)) === after && after === 1000 - 200 + 42, { first: first.nr.json, again: again.nr.json, points: await points(c.PTS.id) })
  const cu = `t3b-credit-${bid}-${Date.now()}`; const cbody = { items: [item(bid, 'BAISA', 2)], payment_method: 'نقدي', client_uuid: cu, customer_id: c.MONTHNL.id, credit: true, paid_now: 0.2, expected_total: 0.704 }
  const cf = await both('K', `shop ${bid} — first credit sale with a client key`, cashier[bid], cbody)
  const ca = await both('K', `shop ${bid} — the same credit key again writes no second receipt`, cashier[bid], cbody, { keep: 'none', expect: nothing('K') })
  check('K', `shop ${bid} — the credit repeat names the first invoice`, ca.nr.json?.duplicate === true && ca.nr.json?.invoice === cf.nr.json?.invoice, { cf: cf.nr.json, ca: ca.nr.json })
}

// ══════════ ل) التزامن — على كلٍّ من النظامين وعليهما معًا ══════════
await vat('exclusive'); await loyalty()
const timing = {}
const RACE_PAID = []   // فواتير آجلة عُدّت «مدفوعة» ليبدأ سباق الحدّ من حدٍّ كامل — بلا قيد تحصيل، فتبقى في ذمم الدفتر
async function race(name, bid, plan, prepare, verify) {
  await prepare()
  const before = await snapshot(); const t = Date.now()
  const rs = await Promise.all(plan.map(([base, body]) => post(base, cashier[bid], body)))
  timing[name] = Date.now() - t
  const ch = await changes(before)
  await verify(rs, ch)
}
for (const [label, bases] of [['both on AdonisJS', [N, N]], ['both on Laravel', [L, L]], ['one on each', [L, N]]]) for (const bid of [1, 2]) {
  const c = C[bid]
  // استبدالان معًا على رصيدٍ يكفي واحدًا: 250 نقطة، كلٌّ يطلب 200
  const body = { items: [item(bid, 'ROSE', 4)], payment_method: 'نقدي', customer_id: c.PTS.id, redeem_points: 200, redeem_discount: 2, expected_total: 8.4 }
  await race(`two redemptions, ${label}, shop ${bid}`, bid, bases.map((b) => [b, body]), () => setPoints(c.PTS.id, 250), async (rs, ch) => {
    const ok = rs.filter((r) => r.status === 200).length; const changed = rs.filter((r) => r.status === 422 && r.json?.loyalty !== undefined).length
    check('L', `two redemptions on a balance for one, ${label}, shop ${bid} — exactly one goes through, the other is told the balance changed`, ok === 1 && changed === 1, rs.map((r) => [r.status, r.text.slice(0, 160)]))
    const left = await points(c.PTS.id)
    check('L', `two redemptions, ${label}, shop ${bid} — points never go negative and add up (250 − 200 + 42)`, left === 92, { left })
    const pts = (ch.point_transactions?.added ?? []).filter((p) => p.customer_id === c.PTS.id)
    check('L', `two redemptions, ${label}, shop ${bid} — one redeem row and one earn row`, pts.length === 2 && pts.filter((p) => p.type === 'redeem').length === 1 && (ch.orders?.added ?? []).length === 1, pts)
  })
  // بيعتان آجلتان معًا على حدٍّ يكفي واحدة: الحدّ 20.000، وكلٌّ 13.125
  const cbody = { items: [item(bid, 'ROSE', 5)], payment_method: 'نقدي', customer_id: c.MONTH.id, credit: true, expected_total: 13.125 }
  await race(`two credit sales, ${label}, shop ${bid}`, bid, bases.map((b) => [b, cbody]), async () => {
    const ids = (await q(`select id from orders where customer_id = $1 and payment_status = 'غير مدفوع'`, [c.MONTH.id])).map((r) => r.id)
    RACE_PAID.push(...ids); await q(`update orders set payment_status = 'مدفوع' where id = any($1)`, [ids])   // يُصفَّر ما على العميل ليبدأ السباق من حدٍّ كامل
  }, async (rs, ch) => {
    const ok = rs.filter((r) => r.status === 200).length; const over = rs.filter((r) => r.status === 422 && r.json?.errors?.credit !== undefined).length
    check('L', `two credit sales on a limit for one, ${label}, shop ${bid} — exactly one goes through, the other is over the limit`, ok === 1 && over === 1, rs.map((r) => [r.status, r.text.slice(0, 160)]))
    const owed = (await q(`select coalesce(sum(total),0)::text s from orders where customer_id = $1 and payment_status = 'غير مدفوع'`, [c.MONTH.id]))[0].s
    check('L', `two credit sales, ${label}, shop ${bid} — the customer owes one sale, within the limit`, owed === '13.125', { owed })
  })
  // المفتاح نفسه مرّتين معًا: فاتورة واحدة
  const uuid = `t3b-race-${bid}-${label.length}-${Date.now()}`
  const ubody = { items: [item(bid, 'BAISA', 3)], payment_method: 'نقدي', customer_id: c.ZERO.id, client_uuid: uuid, expected_total: 1.055 }
  await race(`same key twice, ${label}, shop ${bid}`, bid, bases.map((b) => [b, ubody]), async () => {}, async (rs, ch) => {
    const orders = (ch.orders?.added ?? []).filter((o) => o.client_uuid === uuid)
    check('L', `the same client key twice at once, ${label}, shop ${bid} — both answer ok with one invoice, written once`, rs.every((r) => r.status === 200 && r.json?.ok) && orders.length === 1 && new Set(rs.map((r) => r.json?.invoice)).size === 1 && rs.filter((r) => r.json?.duplicate === true).length === 1, rs.map((r) => [r.status, r.text.slice(0, 160)]))
    check('L', `the same client key twice, ${label}, shop ${bid} — points earned once`, (ch.point_transactions?.added ?? []).filter((p) => p.order_id === orders[0]?.id).length === 1, ch.point_transactions?.added)
  })
}
for (const bid of [1, 2]) {
  // ستّ بيعات معًا لعميلٍ واحد على النظامين: النقاط تتسلسل بلا ضياع
  const c = C[bid]; const body = { items: [item(bid, 'ROSE', 1), item(bid, 'BAISA', 2)], payment_method: 'نقدي', customer_id: c.FEW.id, expected_total: 3.329 }
  await race(`six earning sales, shop ${bid}`, bid, Array.from({ length: 6 }, (_, i) => [i % 2 ? N : L, body]), () => setPoints(c.FEW.id, 150), async (rs, ch) => {
    check('L', `six sales at once for one customer on both systems, shop ${bid} — all finish`, rs.every((r) => r.status === 200 && r.json?.ok), rs.map((r) => [r.status, r.text.slice(0, 120)]))
    const pts = (ch.point_transactions?.added ?? []).filter((p) => p.customer_id === c.FEW.id).sort((a, b) => a.id - b.id)
    const chain = pts.every((p, i) => p.balance_after === 150 + 16 * (i + 1))
    check('L', `six sales at once, shop ${bid} — points: 150 + 6 × 16, and every row's balance follows the one before`, (await points(c.FEW.id)) === 150 + 96 && pts.length === 6 && chain, { points: await points(c.FEW.id), balances: pts.map((p) => p.balance_after) })
    const nums = (ch.orders?.added ?? []).map((o) => Number(o.number.slice(4))).sort((a, b) => a - b)
    check('L', `six sales at once, shop ${bid} — invoice numbers unique and consecutive`, nums.length === 6 && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1), nums)
  })
}

// ══════════ م) العزل والدفاتر بعد كلّ ما جرى ══════════
const all = await changes(start)
const foreign = []
for (const [t, d] of Object.entries(all)) for (const r of [...d.added, ...d.changed.map((c) => ({ ...c.to, _id: c.id }))]) if (r.business_id !== undefined && r.business_id !== null && ![1, 2].includes(r.business_id) && !(t === 'activity_logs' && r.action !== 'checkout')) foreign.push([t, r.business_id, r.action])
check('M', 'no row of any other shop was written or changed', foreign.length === 0, foreign.slice(0, 5))
const crossedCustomers = await q(`select count(*)::int c from orders o join customers c on c.id = o.customer_id where o.business_id <> c.business_id`)
check('M', "no invoice is on another shop's customer", crossedCustomers[0].c === 0, crossedCustomers)
const crossedPoints = await q(`select count(*)::int c from point_transactions p join customers c on c.id = p.customer_id where p.business_id <> c.business_id`)
check('M', "no points row touches another shop's customer", crossedPoints[0].c === 0, crossedPoints)
const crossedCoupons = await q(`select count(*)::int c from coupon_redemptions r join coupons k on k.id = r.coupon_id join orders o on o.id = r.order_id where r.business_id <> k.business_id or r.business_id <> o.business_id`)
check('M', "no coupon redemption crosses shops", crossedCoupons[0].c === 0, crossedCoupons)
const crossedLines = await q(`select count(*)::int c from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id <> a.business_id`)
check('M', "no journal line posts to another shop's account", crossedLines[0].c === 0, crossedLines)
for (const bid of [1, 2]) {
  const tb = (await q(`select coalesce(sum(l.debit),0)::text d, coalesce(sum(l.credit),0)::text c from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted`, [bid]))[0]
  check('M', `shop ${bid}: trial balance balances to the baisa`, tb.d === tb.c, tb)
  const unbalanced = await q(`select e.number from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = $1 group by e.id having sum(l.debit) <> sum(l.credit)`, [bid])
  check('M', `shop ${bid}: every entry balances on its own`, unbalanced.length === 0, unbalanced.slice(0, 5))
  const mismatch = await q(`select o.number, o.total::text, coalesce(d.debit,0)::text debit from orders o left join lateral (select sum(l.debit) debit from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.sourceable_type = 'App\\Models\\Order' and e.sourceable_id = o.id and e.source = 'مبيعات') d on true where o.business_id = $1 and o.total <> coalesce(d.debit,0)`, [bid])
  check('M', `shop ${bid}: every invoice total equals its sale entry`, mismatch.length === 0, mismatch.slice(0, 5))
  const parts = await q(`select number from orders where business_id = $1 and round(subtotal - discount + tax + delivery_fee, 3) <> total`, [bid])
  check('M', `shop ${bid}: subtotal − discount + tax + delivery = total on every invoice`, parts.length === 0, parts.slice(0, 5))
  const trx = await q(`select o.number from orders o left join transactions t on t.order_id = o.id where o.business_id = $1 and (t.id is null or t.amount <> o.total or t.tax_amount <> o.tax or t.business_id <> o.business_id)`, [bid])
  check('M', `shop ${bid}: every invoice has its money movement with the same amount and tax`, trx.length === 0, trx.slice(0, 5))
  const stock = await q(`select p.sku, p.quantity, s.q from products p join (select product_id, sum(quantity) q from branch_stocks group by 1) s on s.product_id = p.id where p.business_id = $1 and p.quantity <> s.q`, [bid])
  check('M', `shop ${bid}: branch shelves add up to the product total`, stock.length === 0, stock)
  const moved = await q(`select p.sku from products p join (select product_id, sum(quantity::int) q from inventory_movements where type = 'بيع' group by 1) m on m.product_id = p.id join (select i.product_id, sum(i.quantity) q from order_items i join orders o on o.id = i.order_id where o.business_id = $1 group by 1) s on s.product_id = p.id where p.business_id = $1 and -m.q <> s.q`, [bid])
  check('M', `shop ${bid}: stock movements equal quantities sold`, moved.length === 0, moved)
  // الخصم على كلّ فاتورة = كوبونها + ما استُبدل من نقاط بالبيسة كما ثُبّت يوم البيع
  const basis = await q(`select number from orders where business_id = $1 and redeemed_points > 0 and (loyalty_basis is null or (loyalty_basis->>'points')::int <> redeemed_points or (loyalty_basis->>'discount_baisa')::int <> round((discount - coupon_discount) * 1000))`, [bid])
  check('M', `shop ${bid}: every redemption's pinned basis equals discount − coupon, to the baisa`, basis.length === 0, basis.slice(0, 5))
  const invoicePts = await q(`select o.number from orders o left join (select order_id, sum(points) filter (where type = 'earn') e, -sum(points) filter (where type = 'redeem') r from point_transactions group by 1) p on p.order_id = o.id where o.business_id = $1 and (o.points_earned <> coalesce(p.e, 0) or o.redeemed_points <> coalesce(p.r, 0))`, [bid])
  check('M', `shop ${bid}: points on every invoice equal its points rows`, invoicePts.length === 0, invoicePts.slice(0, 5))
  // ذمم العملاء في الدفتر = فواتير آجلة غير مدفوعة − ما حُصّل
  const recv = (await q(`select coalesce(sum(l.debit - l.credit),0)::text s from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = $1 and a.system_key = 'receivable' and e.posted`, [bid]))[0].s
  const owed = (await q(`select (coalesce((select sum(total) from orders where business_id = $1 and (payment_status = 'غير مدفوع' or id = any($2))), 0) - coalesce((select sum(amount) from customer_payments where business_id = $1 and cancelled_at is null), 0))::text s`, [bid, RACE_PAID]))[0].s
  check('M', `shop ${bid}: receivables in the ledger = unpaid credit invoices − receipts`, Number(recv) === Number(owed), { ledger: recv, documents: owed })
  const receipts = await q(`select p.number from customer_payments p left join lateral (select sum(l.debit) d from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.sourceable_type = 'App\\Models\\CustomerPayment' and e.sourceable_id = p.id) x on true where p.business_id = $1 and p.amount <> coalesce(x.d, 0)`, [bid])
  check('M', `shop ${bid}: every receipt has its entry with the same amount`, receipts.length === 0, receipts)
  const dupR = await q(`select number from customer_payments where business_id = $1 group by number having count(*) > 1`, [bid])
  check('M', `shop ${bid}: no receipt number repeats`, dupR.length === 0, dupR)
  const dup = await q(`select number, count(*) c from orders where business_id = $1 group by number having count(*) > 1`, [bid])
  check('M', `shop ${bid}: no invoice number repeats`, dup.length === 0, dup)
  const negative = await q(`select customer_reference from customers where business_id = $1 and points < 0`, [bid])
  check('M', `shop ${bid}: no customer has negative points`, negative.length === 0, negative)
}
// رصيد كلّ عميل = آخر «رصيد بعد» في حركاته (حيث لم يضبط الاختبارُ الرصيدَ يدويًّا بعدها)
const lastBalance = await q(`select c.customer_reference ref, c.business_id, c.points, p.balance_after from customers c join lateral (select balance_after from point_transactions where customer_id = c.id order by id desc limit 1) p on true where c.customer_reference like 'T3B-%' and c.points <> p.balance_after`)
check('M', "every customer's points equal the balance on their last points row", lastBalance.length === 0, lastBalance)
const untouched = await q(`select customer_reference ref, business_id from customers where customer_reference in ('T3B-TWIN','T3B-TWIN2','T3B-NOCREDIT','T3B-INVOICE') and id = any($1) and points <> 0`, [Object.keys(seeded).map(Number)])
check('M', 'customers that never bought have no points', untouched.length === 0, untouched)

const total = results.length; const failed = results.filter((r) => !r.ok)
const notPorted = results.filter((r) => r.group === 'N').length
const summary = { ran_at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), total, passed: total - failed.length, failed: failed.length, not_ported_cases: notPorted, groups, timing_ms: timing }
writeFileSync(resolve(POC, 'results/t3b-results.json'), JSON.stringify({ summary, failed, results }, null, 1))
console.log(JSON.stringify(summary, null, 1))
await db.end()
process.exit(failed.length ? 1 : 0)
