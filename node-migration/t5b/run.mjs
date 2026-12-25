// T5B — كتابة المخزون: تعديلات المخزون، الجرد الفوريّ، الحركة اليدويّة (والمنتج بلا صور/وصفات/مقاسات في T5B-2): Laravel ↔ AdonisJS صفًّا بصفّ وقيدًا بقيد.
// الطريقة طريقة T3C (t3c/lib.mjs): كلّ حالةٍ على Laravel ثمّ تُردّ القاعدة ثمّ على AdonisJS من الحال نفسها. T5B_GROUPS=A,S يقصر التشغيل (للطفرات).
import { resolve } from 'node:path'
import { login, q, db, L, N, POC, check, both, nothing, setting, finish, results, sleep, api, page, snapshot, changes } from './lib.mjs'
import { setLocale, REF, send, today, dayShift } from './lib.mjs'

const t0 = Date.now()
const want = (g) => !process.env.T5B_GROUPS || process.env.T5B_GROUPS.split(',').includes(g)
const sku = async (bid) => Object.fromEntries((await q(`select sku, id from products where business_id = $1 and sku like 'T5-%' and deleted_at is null`, [bid])).map((r) => [r.sku.slice(3).replaceAll('-', '_'), Number(r.id)]))
const P1 = await sku(1); const P2 = await sku(2)
const DELETED = Number((await q(`select id from products where business_id = 1 and sku = 'T5-DELETED'`))[0].id)
const F = Number((await q(`select id from businesses where name = 'متجر و — باقة محدودة'`))[0].id)
const PF = await sku(F)
const br = async (bid) => (await q('select id from branches where business_id = $1 and deleted_at is null order by id', [bid])).map((r) => Number(r.id))
const [b1, b2, b3] = await br(1); const [c1] = await br(2); const [f1] = await br(F)
const A = await login('admin_a'); const B = await login('admin_b'); const INV = await login('inventory_a'); const MGR = await login('manager_a'); const SALES = await login('sales_a'); const DEL = await login('delivery_a'); const FA = await login('admin_f')
const TODAY = await today()
const adj = (jar, body, o) => send(jar, 'POST', REF.adjust, body, o)
const count = (jar, body, o) => send(jar, 'POST', REF.stocktake, body, { referer: '/admin/inventory/stocktake', ...o })
const move = (jar, body, o) => send(jar, 'POST', REF.movements, body, { referer: '/admin/inventory', ...o })
const base = (o = {}) => ({ branch_id: b1, product_id: P1.NORMAL, quantity_delta: -2, reason: 'تلف', adjusted_at: '2026-12-10', ...o })
const trial = async (group, what, bid) => {
  const tb = (await q(`select coalesce(sum(l.debit),0)::text d, coalesce(sum(l.credit),0)::text c from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted`, [bid]))[0]
  check(group, `${what} — trial balance balances to the baisa`, tb.d === tb.c, tb)
}
const invariant = async (group, what, bid) => {
  const bad = await q(`select p.id, p.quantity, s.sum from products p join (select product_id, sum(quantity)::int sum from branch_stocks group by 1) s on s.product_id = p.id where p.business_id = $1 and p.quantity <> s.sum`, [bid])
  check(group, `${what} — products.quantity equals the sum of branch_stocks`, bad.length === 0, bad.slice(0, 5))
}
const refusedOn = (group, name, field) => (r) => { nothing(group)(r); check(group, name + ` — refused on «${field}» on both`, r.lr.flash?.errorKeys?.join() === field && r.nr.flash?.errorKeys?.join() === field, { lr: r.lr.flash, nr: r.nr.flash }) }
const nothingN = (g, n) => ({ lch, nch }) => check(g, n + ' — refusal writes nothing on either system', Object.keys(lch).length === 0 && Object.keys(nch).length === 0, { laravel: Object.keys(lch), node: Object.keys(nch) })
const keep = { keep: 'none' }
const np = { keep: 'none', notPorted: true }

// ══════════ A) تعديلات المخزون POST /admin/inventory/adjustments ══════════
if (want('A')) {
  // الأسباب الخمسة بإشارتين على فرعٍ فيه رصيد
  for (const [reason, d] of [['تلف', 5], ['تلف', -5], ['فقد', 3], ['فقد', -3], ['جرد', -4], ['جرد', 6], ['إهداء', -2], ['إهداء', 2], ['تصحيح', 7], ['تصحيح', -7]])
    await both('A', `reason ${reason} delta ${d} on branch 1`, adj(A, base({ reason, quantity_delta: d, notes: 'ملاحظة ' + reason })), keep)
  // كلّ فرع، وكلّ نوع صنف
  for (const [name, b] of [['branch 2', b2], ['branch 3', b3]]) await both('A', `loss of 3 on ${name}`, adj(A, base({ branch_id: b, quantity_delta: 3 })), keep)
  for (const k of ['NORMAL', 'LOW', 'OUT', 'NEG', 'SERVICE', 'NOBRANCH', 'ZEROCOST', 'ALERT0', 'ARABIC'])
    for (const d of [-1, 4]) await both('A', `product ${k} delta ${d}`, adj(A, base({ product_id: P1[k], quantity_delta: d, reason: 'تصحيح' })), keep)
  await both('A', 'a fractional cost times quantity rounds to the baisa', adj(A, base({ product_id: P1.ALERT0, quantity_delta: -2, reason: 'فقد' })), keep)
  await both('A', 'gift with shop_bears_loss true on a plain product (ignored)', adj(A, base({ reason: 'إهداء', shop_bears_loss: true })), keep)
  await both('A', 'shop_bears_loss false', adj(A, base({ reason: 'إهداء', shop_bears_loss: false })), keep)
  await both('A', 'notes at the 500 limit', adj(A, base({ notes: 'ط'.repeat(500) })), keep)
  await both('A', 'future date', adj(A, base({ adjusted_at: dayShift(TODAY, 30) })), keep)
  await both('A', 'today', adj(A, base({ adjusted_at: TODAY })), keep)
  await both('A', 'Arabic-Indic digits in delta and date', adj(A, base({ quantity_delta: '٣', adjusted_at: '٢٠٢٦-١٢-١٠' })), keep)
  // رفض الرصيد: لا يُتلَف في فرعٍ ما ليس فيه
  for (const [name, body] of [['empty branch', base({ product_id: P1.LOW, branch_id: b3, quantity_delta: -1 })], ['more than the branch holds', base({ branch_id: b3, quantity_delta: -999 })], ['negative-stock shelf', base({ product_id: P1.NEG, quantity_delta: -1 })], ['one more than the shelf', base({ product_id: P1.LOW, branch_id: b1, quantity_delta: -4 })], ['waste with a positive number against a small shelf', base({ product_id: P1.LOW, branch_id: b2, quantity_delta: 5 })]])
    await both('A-overdraw', name, adj(A, body), { ...keep, expect: refusedOn('A-overdraw', name, 'quantity_delta') })
  // الفرع الأوّل يوزَّع قبل الرفض (ensureAllocated تبقى بعد رفضٍ بلا استثناء — Laravel يلتزم بالمعاملة)
  await both('A-overdraw', 'exactly the whole shelf is allowed', adj(A, base({ product_id: P1.LOW, branch_id: b1, quantity_delta: -3 })), keep)
  await both('A-overdraw', 'unallocated product refused: the whole transaction rolls back, allocation included', adj(A, base({ product_id: P1.NOBRANCH, branch_id: b2, quantity_delta: -1 })), keep)
  // التحقّق
  const bad = [['empty body', {}], ['no branch', base({ branch_id: null })], ['no product', base({ product_id: null })], ['zero delta', base({ quantity_delta: 0 })], ['zero as text', base({ quantity_delta: '0' })], ['double zero', base({ quantity_delta: '00' })],
    ['fractional delta', base({ quantity_delta: '1.5' })], ['text delta', base({ quantity_delta: 'abc' })], ['no delta', base({ quantity_delta: null })], ['bad reason', base({ reason: 'x' })], ['no reason', base({ reason: null })], ['notes too long', base({ notes: 'x'.repeat(501) })],
    ['bad date', base({ adjusted_at: 'bad' })], ['no date', base({ adjusted_at: null })], ['non-boolean flag', base({ shop_bears_loss: 'maybe' })], ['text branch', base({ branch_id: 'abc' })],
    ['other shop product', base({ product_id: P2.B_ONE })], ['unknown product', base({ product_id: 99999999 })], ['other shop branch', base({ branch_id: c1 })], ['unknown branch', base({ branch_id: 99999999 })], ['array notes', base({ notes: ['x'] })]]
  for (const [name, body] of bad) await both('A-validation', name, adj(A, body), { ...keep, expect: nothingN('A-validation', name) })
  await both('A-validation', 'a soft-deleted product passes exists then 404s', adj(A, base({ product_id: DELETED })), { ...keep, expect: nothingN('A-validation', 'a soft-deleted product passes exists then 404s') })
  // تاريخٌ بكلّ صيغةٍ تقبلها قاعدة date، والأعدادُ على أطرافها
  for (const d of ['2026-12-10 10:30:00', '2026-12-10T10:30', '2026-12-10T10:30:00Z', '2026-12-10T10:30:00+09:00', '2026-12', '10 December 2026', '20261210', '2026-1-5', '12/10/2026', '10-12-2026', 'tomorrow', '2026-02-30', '0000-00-00', 1796900000])
    await both('A-date', `date ${d}`, adj(A, base({ adjusted_at: d })), keep)
  for (const [k, v] of [['quantity_delta', true], ['quantity_delta', '+3'], ['quantity_delta', '-0'], ['quantity_delta', 1.0], ['quantity_delta', '9223372036854775807'], ['quantity_delta', '9223372036854775808'], ['quantity_delta', '3000000000'], ['quantity_delta', '-3000000000'],
    ['branch_id', '9223372036854775807'], ['branch_id', true], ['branch_id', -1], ['product_id', String(P1.LOW)], ['product_id', [P1.LOW]], ['notes', ''], ['notes', '  طرفان  '], ['reason', ['تلف']], ['shop_bears_loss', ''], ['shop_bears_loss', null], ['shop_bears_loss', '1'], ['shop_bears_loss', 2]])
    await both('A-edge', `${k} = ${JSON.stringify(v)}`, adj(A, base({ reason: 'تصحيح', [k]: v })), keep)
  // قطعةُ الأمانة: شرطُ البوتيك، ثمّ اختيارُ الموظّف فوقه، ثمّ شجرةُ حساباتٍ ينقصها حساباها
  const piece = (o) => base({ branch_id: f1, product_id: PF.F_CONSIGNED, quantity_delta: -1, ...o })
  const bearing = async (v) => q(`update boutiques set shop_bears_loss = $2 where business_id = $1 and name = 'T5 بوتيك الورد'`, [F, v])
  try {
    for (const term of [false, true]) {
      await bearing(term)
      for (const [name, o] of [['one lost', {}], ['two lost', { quantity_delta: -2, reason: 'فقد' }], ['gain', { quantity_delta: 2, reason: 'تصحيح' }], ['the shop bears', { shop_bears_loss: true }], ['the shop does not bear', { shop_bears_loss: false }], ['bears = null', { shop_bears_loss: null }], ['bears = "0"', { shop_bears_loss: '0' }], ['more than the shelf', { quantity_delta: -99 }]])
        await both('A-boutique', `term ${term}: ${name}`, adj(FA, piece(o)), keep)
    }
    await setting(F, 'books_closed_through', TODAY)
    await both('A-boutique', 'closed period: a borne loss is refused', adj(FA, piece()), keep)
    await setting(F, 'books_closed_through', null)
    const kept = await q(`select * from accounts where business_id = $1 and system_key in ('stock_loss', 'boutique_payable', 'other_expenses')`, [F])
    if (!(await q(`select 1 from journal_lines where account_id = any($1) limit 1`, [kept.map((a) => a.id)])).length) {
      await q('delete from accounts where id = any($1)', [kept.map((a) => a.id)])
      try {
        await both('A-chart', 'a borne loss creates the missing system accounts', adj(FA, piece()), keep)
        await both('A-chart', 'an own-stock loss creates the missing system accounts', adj(FA, base({ branch_id: f1, product_id: PF.F_OWN, quantity_delta: -1 })), keep)
      } finally { for (const a of kept) await q(`insert into accounts select * from jsonb_populate_record(null::accounts, $1::jsonb)`, [JSON.stringify(a)]) }
    }
  } finally { await bearing(false); await setting(F, 'books_closed_through', null) }
  // الفترة المقفلة
  for (const [k, v, label] of [['books_closed_through', TODAY, 'books closed through today'], ['books_closed_through', '2026-12-10', 'books closed through the adjustment date'], ['books_closed_through', '2026-12-09', 'books closed the day before'], ['vat_filed_through', '2026-12-10', 'VAT filed through the adjustment date'], ['vat_filed_through', dayShift(TODAY, 3), 'VAT filed through the future']]) {
    await setting(1, k, v)
    await both('A-closed', label + ' (loss)', adj(A, base({ quantity_delta: -2 })), keep)
    await both('A-closed', label + ' (gain)', adj(A, base({ quantity_delta: 2, reason: 'تصحيح' })), keep)
    await both('A-closed', label + ' (zero cost writes no entry)', adj(A, base({ product_id: P1.ZEROCOST, quantity_delta: -2 })), keep)
    await setting(1, k, null)
  }
  await trial('A', 'after the adjustments', 1); await invariant('A', 'after the adjustments', 1)
}


// ══════════ S) الجرد الفوريّ POST /admin/inventory/stocktake ══════════
if (want('S')) {
  const cs = (o) => ({ branch_id: b1, counts: o })
  const N_ = P1.NORMAL; const L_ = P1.LOW; const O_ = P1.OUT; const G_ = P1.NEG; const Z_ = P1.ZEROCOST; const NB = P1.NOBRANCH; const S_ = P1.SERVICE
  await both('S', 'count mode: shortage and surplus mixed on branch 1', count(A, cs({ [N_]: 25, [L_]: 7, [Z_]: 40, [P1.ARABIC]: 30 })), keep)
  await both('S', 'count mode on branch 2', count(A, { branch_id: b2, counts: { [N_]: 5, [L_]: 0, [NB]: 3 } }), keep)
  await both('S', 'count mode on branch 3 with an unallocated product', count(A, { branch_id: b3, counts: { [NB]: 9, [N_]: 10 } }), keep)
  await both('S', 'every count equals the book (nothing written, no entries)', count(A, cs({ [N_]: 30, [Z_]: 40 })), keep)
  await both('S', 'counts of null and empty are skipped', count(A, cs({ [N_]: null, [L_]: '', [Z_]: 41 })), keep)
  await both('S', 'negative-stock shelf counted at zero', count(A, cs({ [G_]: 0 })), keep)
  await both('S', 'untracked service counted', count(A, cs({ [S_]: 20 })), keep)
  await both('S', 'unknown, other-shop and deleted products are skipped', count(A, cs({ 99999999: 5, [P2.B_ONE]: 7, [DELETED]: 3, [N_]: 29 })), keep)
  await both('S', 'surplus only (gain entry, no expense row)', count(A, cs({ [N_]: 35 })), keep)
  await both('S', 'shortage only (loss entry and expense row)', count(A, cs({ [N_]: 10 })), keep)
  await both('S', 'many lines in ascending order', count(A, cs({ [N_]: 1, [L_]: 9, [Z_]: 2, [P1.ARABIC]: 1, [P1.ALERT0]: 5 })), keep)
  await both('S-loss', 'loss mode: written-off quantities', count(A, { ...cs({ [N_]: 3, [Z_]: 4, [P1.ARABIC]: 2 }), mode: 'loss' }), keep)
  await both('S-loss', 'loss mode with a zero count writes nothing', count(A, { ...cs({ [N_]: 0 }), mode: 'loss' }), keep)
  await both('S-loss', 'loss mode on a product without branch rows', count(A, { ...cs({ [NB]: 4 }), mode: 'loss' }), keep)
  await both('S-loss', 'loss mode beyond the shelf drives it negative on both (allowed by design)', count(A, { ...cs({ [L_]: 20 }), mode: 'loss' }), keep)
  await both('S-loss', 'explicit mode count', count(A, { ...cs({ [N_]: 28 }), mode: 'count' }), keep)
  for (const [name, body] of [['no branch', { counts: { [N_]: 1 } }], ['no counts', { branch_id: b1 }], ['empty counts', { branch_id: b1, counts: {} }], ['empty list of counts', { branch_id: b1, counts: [] }], ['bad mode', { ...cs({ [N_]: 1 }), mode: 'x' }], ['negative count', cs({ [N_]: -1 })], ['fractional count', cs({ [N_]: '2.5' })], ['text count', cs({ [N_]: 'abc' })], ['counts is text', { branch_id: b1, counts: 'abc' }], ['other shop branch', { branch_id: c1, counts: { [N_]: 1 } }], ['unknown branch', { branch_id: 99999999, counts: { [N_]: 1 } }], ['text branch', { branch_id: 'abc', counts: { [N_]: 1 } }]])
    await both('S-validation', name, count(A, body), { ...keep, expect: nothingN('S-validation', name) })
  for (const term of [false, true]) {
    await q(`update boutiques set shop_bears_loss = $2 where business_id = $1 and name = 'T5 بوتيك الورد'`, [F, term])
    for (const [name, counts, mode] of [['shortage of both', { [PF.F_CONSIGNED]: 1, [PF.F_OWN]: 2 }], ['surplus of both', { [PF.F_CONSIGNED]: 8, [PF.F_OWN]: 12 }], ['the consigned piece alone', { [PF.F_CONSIGNED]: 3 }], ['loss mode', { [PF.F_CONSIGNED]: 2, [PF.F_OWN]: 1 }, 'loss']])
      await both('S-boutique', `term ${term}: ${name}`, count(FA, { branch_id: f1, counts, ...(mode && { mode }) }), keep)
  }
  await q(`update boutiques set shop_bears_loss = false where business_id = $1 and name = 'T5 بوتيك الورد'`, [F])
  // أرقامُ SA- بترتيب ما أُرسل: مفاتيحُ JSON العدديّة يرتّبها JavaScript، فيُرسَل النصُّ كما هو
  await both('S', 'lines numbered in the order sent, not by product id', count(A, `{"branch_id":${b1},"counts":{"${Math.max(N_, L_, Z_)}":1,"${Math.min(N_, L_, Z_)}":2}}`), keep)
  for (const [k, v] of [['true', 'true'], ['plus sign', '"+4"'], ['huge', '"9223372036854775807"'], ['over int4', '"3000000000"'], ['array', '[1]']])
    await both('S-edge', 'count ' + k, count(A, `{"branch_id":${b1},"counts":{"${N_}":${v}}}`), keep)
  await both('S-edge', 'keys that are not ids', count(A, `{"branch_id":${b1},"counts":{"abc":3,"${N_}x":4,"-1":2}}`), keep)
  for (const [k, v] of [['books_closed_through', TODAY], ['vat_filed_through', TODAY]]) {
    await setting(1, k, v)
    await both('S-closed', `shortage with ${k} today`, count(A, cs({ [N_]: 10 })), { ...keep, expect: nothingN('S-closed', `shortage with ${k} today`) })
    await both('S-closed', `surplus with ${k} today`, count(A, cs({ [N_]: 35 })), { ...keep, expect: nothingN('S-closed', `surplus with ${k} today`) })
    await setting(1, k, null)
  }
  await trial('S', 'after the stocktake', 1); await invariant('S', 'after the stocktake', 1)
}

// ══════════ M) الحركة اليدويّة POST /admin/inventory/movements ══════════
if (want('M')) {
  const mv = (o) => ({ product_id: P1.NORMAL, branch_id: b1, type: 'إضافة كمية', quantity: 5, ...o })
  for (const [type, qty] of [['إضافة كمية', 5], ['مرتجع', 3], ['خصم كمية', 4], ['بيع', 2], ['تلف', 1], ['تعديل يدوي', 12], ['تعديل يدوي', 30], ['تعديل يدوي', 0], ['تعديل يدوي', -9], ['إضافة كمية', -5], ['خصم كمية', -4]])
    await both('M', `type ${type} quantity ${qty}`, move(A, mv({ type, quantity: qty, note: 'ملاحظة' })), keep)
  await both('M', 'manual set on an unallocated product creates the allocation', move(A, mv({ product_id: P1.NOBRANCH, type: 'تعديل يدوي', quantity: 10 })), keep)
  await both('M', 'addition on an unallocated product, branch 2', move(A, mv({ product_id: P1.NOBRANCH, branch_id: b2, quantity: 3 })), keep)
  await both('M', 'manual set to the same book writes only the allocation', move(A, mv({ product_id: P1.NOBRANCH, type: 'تعديل يدوي', quantity: 25 })), keep)
  await both('M', 'deduction beyond the shelf is refused', move(A, mv({ product_id: P1.LOW, branch_id: b3, type: 'خصم كمية', quantity: 1 })), { ...keep, expect: refusedOn('M', 'deduction beyond the shelf', 'quantity') })
  await both('M', 'deduction of the whole shelf', move(A, mv({ product_id: P1.LOW, branch_id: b1, type: 'خصم كمية', quantity: 3 })), keep)
  await both('M', 'untracked service moves too', move(A, mv({ product_id: P1.SERVICE, quantity: 2 })), keep)
  await both('M', 'negative shelf, manual set to a positive number', move(A, mv({ product_id: P1.NEG, type: 'تعديل يدوي', quantity: 4 })), keep)
  for (const [name, body] of [['no product', mv({ product_id: null })], ['no branch', mv({ branch_id: null })], ['no type', mv({ type: null })], ['type too long', mv({ type: 'x'.repeat(51) })], ['fractional quantity', mv({ quantity: '1.5' })], ['no quantity', mv({ quantity: null })], ['note too long', mv({ note: 'x'.repeat(256) })], ['other shop branch', mv({ branch_id: c1 })], ['unknown branch', mv({ branch_id: 99999999 })], ['other shop product', mv({ product_id: P2.B_ONE })], ['unknown product', mv({ product_id: 99999999 })], ['deleted product', mv({ product_id: DELETED })], ['text product', mv({ product_id: 'abc' })]])
    await both('M-validation', name, move(A, body), { ...keep, expect: nothingN('M-validation', name) })
  await both('M', 'no ledger entry is written by a manual movement', move(A, mv({ type: 'خصم كمية', quantity: 2 })), { ...keep, expect: (r) => check('M', 'a manual movement writes no journal entry on either system', !r.lch.journal_entries && !r.nch.journal_entries, { l: Object.keys(r.lch), n: Object.keys(r.nch) }) })
  for (const [k, v] of [['books_closed_through', TODAY]]) { await setting(1, k, v); await both('M', 'movements are unaffected by a closed period', move(A, mv({ quantity: 2 })), keep); await setting(1, k, null) }
  await invariant('M', 'after the movements', 1)
}

// ══════════ R) المنتج: إنشاء وتعديل وسريع وتفعيل وحذف (بلا صور/وصفات/مقاسات) ══════════
if (want('R')) {
  process.env.T5B_MASK_GENERATED = '1'
  const cat1 = Number((await q(`select id from categories where business_id = 1 and name = 'T5 ورود'`))[0].id)
  const cat2 = Number((await q(`select id from categories where business_id = 2 and name = 'T5 ورود'`))[0].id)
  const pst = (jar, body, o) => send(jar, 'POST', REF.products, body, { referer: '/admin/products/create', ...o })
  const put = (jar, id, body, o) => send(jar, 'PUT', REF.products + '/' + id, body, { referer: `/admin/products/${id}/edit`, ...o })
  const patch = (jar, id, body, o) => send(jar, 'PATCH', REF.products + '/' + id + '/quick', body, { referer: '/admin/products', ...o })
  const tog = (jar, id, o) => send(jar, 'POST', REF.products + '/' + id + '/toggle', undefined, { referer: '/admin/products', ...o })
  const del = (jar, id, body, o) => send(jar, 'DELETE', REF.products + '/' + id, body, { referer: '/admin/products', ...o })
  const row = (o = {}) => ({ name: 'منتج جديد T5B', name_en: 'New T5B', price: '2.500', cost: '1.000', quantity: 7, alert_qty: 3, sku: 'T5B-NEW', barcode: '6280000000001', category_id: cat1, ...o })
  // ── store ──
  await both('R-store', 'minimal: name and price only (generated sku and barcode)', pst(A, { name: 'بسيط', price: '1' }), keep)
  await both('R-store', 'full row with quantity and cost (opening entry)', pst(A, row()), keep)
  await both('R-store', 'quantity without cost (movement but no entry)', pst(A, row({ cost: null, sku: 'T5B-NC', barcode: '6280000000002' })), keep)
  await both('R-store', 'opening balance rounds to the baisa (3 x 1.2345)', pst(A, row({ quantity: 3, cost: '1.2345', sku: 'T5B-R', barcode: '6280000000003' })), keep)
  await both('R-store', 'untracked with a quantity (forced to zero)', pst(A, row({ tracks_stock: false, quantity: 9, sku: 'T5B-U', barcode: '6280000000004' })), keep)
  await both('R-store', 'unvalidated flag text is read as boolean()', pst(A, row({ active: 'x', sku: 'T5B-BF', barcode: '6280000000099' })), keep)
  await both('R-store', 'zero quantity', pst(A, row({ quantity: 0, sku: 'T5B-Z', barcode: '6280000000005' })), keep)
  await both('R-store', 'tax and discount given', pst(A, row({ tax: '5', discount: '12.5', sku: 'T5B-T', barcode: '6280000000006' })), keep)
  await both('R-store', 'flags switched off', pst(A, row({ active: false, published: false, pos_enabled: false, description_web_enabled: false, description_pos_enabled: true, sku: 'T5B-F', barcode: '6280000000007' })), keep)
  await both('R-store', 'descriptions', pst(A, row({ description: 'وصف عربيّ', description_en: 'English text', sku: 'T5B-D', barcode: '6280000000008' })), keep)
  await both('R-store', 'Arabic-Indic digits in price, quantity and cost', pst(A, row({ price: '٣٫٥٠٠', quantity: '٤', cost: '٢٫٧٥٠', sku: 'T5B-H', barcode: '6280000000009' })), keep)
  await both('R-store', 'sku and barcode empty are generated', pst(A, row({ sku: '', barcode: '' })), keep)
  await both('R-store', 'the other shop creates a product', pst(B, row({ category_id: cat2, sku: 'T5B-B', barcode: '6280000000010' })), keep)
  for (const [name, body] of [['no name', row({ name: null })], ['no price', row({ price: null })], ['negative price', row({ price: '-1' })], ['text price', row({ price: 'abc' })], ['negative cost', row({ cost: '-1' })], ['fractional quantity', row({ quantity: '1.5' })], ['negative quantity', row({ quantity: -1 })], ['tax over 100', row({ tax: 101 })], ['discount over 100', row({ discount: 101 })], ['name too long', row({ name: 'ط'.repeat(256) })], ['sku too long', row({ sku: 'x'.repeat(101) })], ['duplicate sku', row({ sku: 'T5-NORMAL' })], ['duplicate barcode', row({ barcode: (await q(`select barcode from products where sku = 'T5-NORMAL'`))[0].barcode })], ['other shop category', row({ category_id: cat2 })], ['unknown category', row({ category_id: 99999999 })], ['text category', row({ category_id: 'x' })]])
    await both('R-store-validation', name, pst(A, body), { ...keep, expect: nothingN('R-store-validation', name) })
  await both('R-store', 'a deleted product frees its sku', pst(A, row({ sku: 'T5-DELETED', barcode: '6280000000011' })), keep)
  for (const [name, body] of [['an image field', row({ image: 'x.png' })], ['a composition draft', row({ composition: { variants: [] } })], ['a boutique link', row({ boutique_id: 1 })]])
    await both('R-501', 'store with ' + name, pst(A, body), np)
  // حدّ الباقة
  await q(`update plans set max_products = (select count(*) from products where business_id = $1 and deleted_at is null) where id = (select plan_id from businesses where id = $1)`, [F])
  await both('R-limit', 'plan product limit reached', pst(FA, { name: 'فوق الحدّ', price: '1' }), { ...keep, expect: refusedOn('R-limit', 'plan limit', 'name') })
  await q(`update plans set max_products = 6 where code = 'poc-lite'`)
  await both('R-limit', 'below the limit', pst(FA, { name: 'تحت الحدّ', price: '1', quantity: 1, cost: '2' }), keep)
  // الفترة المقفلة: Laravel يردّ 500 (استثناء غير ملتقط) وAdonisJS كذلك، بلا كتابة
  await setting(1, 'books_closed_through', TODAY)
  await both('R-closed', 'opening balance in a closed period (500 on both, nothing written)', pst(A, row({ sku: 'T5B-C', barcode: '6280000000012' })), { ...keep, expect: nothingN('R-closed', 'opening balance in a closed period (500 on both, nothing written)') })
  await both('R-closed', 'no cost: nothing to post, the product is created', pst(A, row({ cost: 0, sku: 'T5B-C2', barcode: '6280000000013' })), keep)
  await setting(1, 'books_closed_through', null)

  // ── update ──
  const N0 = P1.NORMAL
  const cur = async (id) => (await q('select * from products where id = $1', [id]))[0]
  const same = async (id, o = {}) => { const p = await cur(id); return { name: p.name, name_en: p.name_en, price: p.price, cost: p.cost, quantity: p.quantity, alert_qty: p.alert_qty, tax: p.tax, discount: p.discount, sku: p.sku, barcode: p.barcode, category_id: p.category_id, tracks_stock: p.tracks_stock, ...o } }
  await both('R-update', 'save unchanged values (what is dirty, and what is not)', put(A, N0, await same(N0)), keep)
  await both('R-update', 'rename and reprice', put(A, N0, await same(N0, { name: 'اسم جديد', price: '9.999', name_en: null })), keep)
  await both('R-update', 'quantity up (manual-edit gain entry at the new cost)', put(A, N0, await same(N0, { quantity: 75, cost: '2.000' })), keep)
  await both('R-update', 'quantity down within the active branch shelf (loss entry and expense)', put(A, N0, await same(N0, { quantity: 45 })), keep)
  await both('R-update', 'quantity down beyond the active branch shelf is refused', put(A, N0, await same(N0, { quantity: 5 })), { ...keep, expect: refusedOn('R-update', 'overdraw', 'quantity') })
  await both('R-update', 'quantity absent means zero', put(A, P1.ZEROCOST, (({ quantity, ...r }) => r)(await same(P1.ZEROCOST))), keep)
  await both('R-update', 'zero cost quantity change: movement but no entry', put(A, P1.ZEROCOST, await same(P1.ZEROCOST, { quantity: 50 })), keep)
  await both('R-update', 'unallocated product, quantity change', put(A, P1.NOBRANCH, await same(P1.NOBRANCH, { quantity: 30 })), keep)
  await both('R-update', 'untracked: quantity is held', put(A, P1.SERVICE, await same(P1.SERVICE, { quantity: 99 })), keep)
  await both('R-update', 'switch tracking off keeps the quantity', put(A, N0, await same(N0, { tracks_stock: false, quantity: 1 })), keep)
  await both('R-update', 'sku emptied becomes null', put(A, N0, await same(N0, { sku: null })), keep)
  await both('R-update', 'tax emptied, discount absent', put(A, P1.VARIANTS, (({ discount, ...r }) => r)(await same(P1.VARIANTS, { tax: '' }))), keep)
  await both('R-update', 'flags and descriptions', put(A, N0, { ...(await same(N0)), active: false, published: false, pos_enabled: false, description_web_enabled: false, description_pos_enabled: true, description: 'نصّ', website_sold_out: true }), keep)
  await both('R-update', 'recategorise to another category of the shop', put(A, N0, await same(N0, { category_id: (await q(`select id from categories where business_id = 1 and name = 'T5 هدايا'`))[0].id })), keep)
  await both('R-update', 'Arabic-Indic digits', put(A, N0, await same(N0, { price: '٤٫٢٥٠', quantity: '٥٠' })), keep)
  for (const [name, body] of [['no name', {}], ['duplicate sku of another product', { sku: 'T5-LOW' }], ['other shop category', { category_id: cat2 }], ['negative cost', { cost: '-3' }], ['fractional quantity', { quantity: '2.5' }]])
    await both('R-update-validation', name, put(A, N0, { ...(await same(N0)), ...body, ...(name === 'no name' ? { name: null } : {}) }), { ...keep, expect: nothingN('R-update-validation', name) })
  await both('R-update-validation', 'own sku is allowed (ignored in uniqueness)', put(A, N0, await same(N0)), keep)
  await both('R-update-validation', 'the other shop product', put(B, N0, await same(N0)), { ...keep, expect: nothingN('R-update-validation', 'the other shop product') })
  await both('R-update-validation', 'a deleted product', put(A, DELETED, { name: 'x', price: 1 }), { ...keep, expect: nothingN('R-update-validation', 'a deleted product') })
  await both('R-update-perm', 'inventory_a: unchanged quantity is allowed', put(INV, N0, await same(N0, { price: '3.600' })), keep)
  await both('R-update-perm', 'inventory_a inherits stock.adjust from the section: quantity change is allowed', put(INV, N0, await same(N0, { quantity: 61 })), keep)
  await q(`update users set permissions = $1, permissions_known = '2027-01' where email = 'inventory_a@poc.test'`, [JSON.stringify(['dashboard', 'products', 'inventory'])])
  try {
    const IM = await login('inventory_a')
    // تشخيص فشلٍ متقطّع (R-update-perm/R-quick: «رُفض» فنجحا على النظامين): حالة الكمّيّة والصلاحيات لحظة الاختبار، تُطبع في السجلّ دائمًا
    const dg = async (w) => console.log('R-diag', w, JSON.stringify({ qty: (await cur(N0)).quantity, shelf: (await q('select branch_id, quantity from branch_stocks where product_id = $1 order by branch_id', [N0])), user: (await q(`select permissions, permissions_known from users where email = 'inventory_a@poc.test'`))[0] }))
    await dg('before-update-perm')
    await both('R-update-perm', 'manual permissions: changed quantity is refused', put(IM, N0, await same(N0, { quantity: 61 })), { ...keep, expect: refusedOn('R-update-perm', 'no stock.adjust', 'quantity') })
    await both('R-update-perm', 'manual permissions: unchanged quantity passes', put(IM, N0, await same(N0, { price: '3.800' })), keep)
    await dg('before-quick')
    await both('R-quick', 'manual permissions: quick quantity refused', patch(IM, N0, { quantity: 61 }), { ...keep, expect: refusedOn('R-quick', 'no stock.adjust', 'quantity') })
    await both('R-quick', 'manual permissions: quick price passes', patch(IM, N0, { price: '3.9' }), keep)
  } finally { await q(`update users set permissions = null, permissions_known = null where email = 'inventory_a@poc.test'`) }
  await both('R-update-perm', 'manager_a inherits too: quantity change is allowed', put(MGR, N0, await same(N0, { quantity: 59 })), keep)
  await both('R-update-perm', 'sales_a has the products section: allowed', put(SALES, N0, await same(N0, { price: '3.300' })), keep)
  await both('R-update-perm', 'delivery_a without the products section', put(DEL, N0, await same(N0)), { ...keep, expect: nothingN('R-update-perm', 'delivery_a without the products section') })
  await both('R-501', 'update of a boutique-linked piece', put(FA, PF.F_CONSIGNED, { name: 'x', price: 1 }), np)
  await both('R-501', 'update with a boutique link', put(A, N0, { ...(await same(N0)), boutique_id: 1 }), np)
  await both('R-501', 'update with an image', put(A, N0, { ...(await same(N0)), image: 'x' }), np)
  await setting(1, 'books_closed_through', TODAY)
  await both('R-closed', 'quantity change in a closed period (500 on both, nothing written)', put(A, N0, await same(N0, { quantity: 45 })), { ...keep, expect: nothingN('R-closed', 'quantity change in a closed period (500 on both, nothing written)') })
  await both('R-closed', 'quick quantity change in a closed period', patch(A, N0, { quantity: 45 }), { ...keep, expect: nothingN('R-closed', 'quick quantity change in a closed period') })
  await both('R-closed', 'a plain edit in a closed period', put(A, N0, await same(N0, { price: '7.000' })), keep)
  await setting(1, 'books_closed_through', null)

  // ── quick ──
  await both('R-quick', 'price only', patch(A, N0, { price: '4.125' }), keep)
  await both('R-quick', 'same price (not dirty)', patch(A, N0, { price: '3.5' }), keep)
  await both('R-quick', 'price below the baisa rounds to the same value (not dirty)', patch(A, N0, { price: '3.5004' }), keep)
  await both('R-quick', 'quantity up', patch(A, N0, { quantity: 70 }), keep)
  await both('R-quick', 'quantity down', patch(A, N0, { quantity: 50 }), keep)
  await both('R-quick', 'quantity beyond the shelf is refused', patch(A, N0, { quantity: 1 }), { ...keep, expect: refusedOn('R-quick', 'overdraw', 'quantity') })
  await both('R-quick', 'same quantity (only the allocation is ensured)', patch(A, P1.NOBRANCH, { quantity: 25 }), keep)
  await both('R-quick', 'price and quantity together', patch(A, N0, { price: '5', quantity: 65 }), keep)
  await both('R-quick', 'untracked quantity is ignored', patch(A, P1.SERVICE, { quantity: 40, price: '2' }), keep)
  await both('R-quick', 'nothing sent', patch(A, N0, {}), keep)
  await both('R-quick', 'inventory_a changes the price only', patch(INV, N0, { price: '3.7' }), keep)
  await both('R-quick', 'inventory_a changes the quantity (inherits stock.adjust)', patch(INV, N0, { quantity: 61 }), keep)
  for (const [name, body] of [['negative price', { price: '-1' }], ['text price', { price: 'x' }], ['fractional quantity', { quantity: '1.5' }], ['negative quantity', { quantity: -2 }]])
    await both('R-quick-validation', name, patch(A, N0, body), { ...keep, expect: nothingN('R-quick-validation', name) })
  await both('R-quick-validation', 'the other shop', patch(B, N0, { price: '1' }), { ...keep, expect: nothingN('R-quick-validation', 'the other shop') })
  await both('R-501', 'quick update of a boutique piece', patch(FA, PF.F_CONSIGNED, { price: '1' }), np)
  // ── toggle ──
  for (const [name, id] of [['active product', N0], ['inactive product', P1.INACTIVE], ['untracked', P1.SERVICE]]) await both('R-toggle', name, tog(A, id), keep)
  await both('R-toggle', 'the other shop', tog(B, N0), { ...keep, expect: nothingN('R-toggle', 'the other shop') })
  await both('R-toggle', 'a deleted product', tog(A, DELETED), { ...keep, expect: nothingN('R-toggle', 'a deleted product') })
  await both('R-toggle', 'inventory_a may toggle (products section)', tog(INV, N0), keep)
  await both('R-toggle', 'sales_a has the products section: allowed', tog(SALES, N0), keep)
  await both('R-toggle', 'delivery_a may not', tog(DEL, N0), { ...keep, expect: nothingN('R-toggle', 'delivery_a may not') })
  // ── destroy ──
  await both('R-destroy', 'a product with stock: warning toast with a confirm action', del(A, N0), { ...keep, expect: nothingN('R-destroy', 'a product with stock: warning toast with a confirm action') })
  await both('R-destroy', 'a product with stock, acknowledged', del(A, N0, { ack_stock: 1 }), keep)
  await both('R-destroy', 'acknowledged as text true', del(A, P1.ARABIC, { ack_stock: 'true' }), keep)
  await both('R-destroy', 'acknowledged as text yes-no', del(A, P1.ARABIC, { ack_stock: 'no' }), { ...keep, expect: nothingN('R-destroy', 'acknowledged as text yes-no') })
  await both('R-destroy', 'a product without stock', del(A, P1.OUT), keep)
  await both('R-destroy', 'a negative-stock product needs the acknowledgement', del(A, P1.NEG), { ...keep, expect: nothingN('R-destroy', 'a negative-stock product needs the acknowledgement') })
  await both('R-destroy', 'the other shop', del(B, N0, { ack_stock: 1 }), { ...keep, expect: nothingN('R-destroy', 'the other shop') })
  await both('R-destroy', 'an already deleted product', del(A, DELETED), { ...keep, expect: nothingN('R-destroy', 'an already deleted product') })
  await both('R-destroy', 'sales_a has the products section: allowed', del(SALES, P1.OUT), keep)
  await both('R-destroy', 'delivery_a may not', del(DEL, P1.OUT), { ...keep, expect: nothingN('R-destroy', 'delivery_a may not') })
  await trial('R', 'after the product writes', 1); await invariant('R', 'after the product writes', 1)
  delete process.env.T5B_MASK_GENERATED
}

// ══════════ P) الصلاحيّات والعزل ══════════
if (want('P')) {
  const guest = { ck: () => '', c: {}, ab: () => {}, id: null, sid: null }
  // الدور inventory يرث stock.adjust/stock.count من القسم (Permissions::inheritsFromSections) فيمضي؛ وsales_a بلا قسم المخزون يُردّ 403
  for (const [who, jar, refused] of [['inventory_a (inherits from the section)', INV, false], ['manager_a (inherits from the section)', MGR, false], ['sales_a (no inventory section)', SALES, true]]) {
    const o = refused ? { ...keep, expect: nothing('P') } : keep
    await both('P', `${who}: adjustment`, adj(jar, base()), o)
    await both('P', `${who}: stocktake`, count(jar, { branch_id: b1, counts: { [P1.NORMAL]: 10 } }), o)
    await both('P', `${who}: movement`, move(jar, { product_id: P1.NORMAL, branch_id: b1, type: 'إضافة كمية', quantity: 1 }), o)
  }
  // صلاحيّات مخصّصة محفوظة بلا stock.adjust ولا stock.count: الفعل نفسه يُردّ 403 (الحفظ اليدويّ يوقف الوراثة)
  await q(`update users set permissions = $1, permissions_known = '2027-01' where email = 'inventory_a@poc.test'`, [JSON.stringify(['dashboard', 'products', 'inventory'])])
  try {
    const IM = await login('inventory_a')
    await both('P-manual', 'manual permissions without stock.adjust: adjustment', adj(IM, base()), { ...keep, expect: nothingN('P-manual', 'manual permissions without stock.adjust: adjustment') })
    await both('P-manual', 'manual permissions without stock.count: stocktake', count(IM, { branch_id: b1, counts: { [P1.NORMAL]: 10 } }), { ...keep, expect: nothingN('P-manual', 'manual permissions without stock.count: stocktake') })
    await both('P-manual', 'manual permissions without stock.adjust: movement', move(IM, { product_id: P1.NORMAL, branch_id: b1, type: 'إضافة كمية', quantity: 1 }), { ...keep, expect: nothingN('P-manual', 'manual permissions without stock.adjust: movement') })
  } finally { await q(`update users set permissions = null, permissions_known = null where email = 'inventory_a@poc.test'`) }
  await both('P', 'guest: adjustment', adj(guest, base(), { noCsrf: true }), { ...keep, expect: nothingN('P', 'guest: adjustment') })
  // جلسة دعم (impersonator_id في الجلسة): ينفّذ النظامان ويسجّلان المنتحِل
  // جلستان خاصّتان بالحالة تُنشآن خارج نافذة اللقطة (الدخول يكتب activity_logs وusers). منذ #470 يُنهي Laravel أيّ جلسة دعمٍ بلا بصمةٍ صحيحة
  // (impersonator_fp = HMAC-SHA256(app.key، "<id>|<remember_token>") — UserSessions::supportFingerprint) فتُحقَن بصمةٌ صحيحة؛ التوقّع يبقى ما يفعله Laravel
  {
    const { createHmac } = await import('node:crypto')
    const { readFileSync } = await import('node:fs')
    const key = readFileSync(new URL('../laravel-ref/.env', import.meta.url), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
    const who = (await q('select id, remember_token from users order by id limit 1'))[0]
    const fp = createHmac('sha256', key).update(`${who.id}|${who.remember_token ?? ''}`).digest('hex')
    const sess = []
    for (let i = 0; i < 2; i++) {
      if (i) await sleep(1100) // sidOf يحدّد الجلسة بأحدث last_activity (بالثانية): دخولان في الثانية نفسها يعيدان الجلسة الأولى فتُحقَن مرّتين وتبقى الثانية بلا انتحال
      const S = await login('admin_a')
      if (sess.some((x) => x.sid === S.sid)) throw new Error('t5b: two support-case logins resolved to one session id')
      await q(`update sessions set payload = encode(convert_to(((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb) || jsonb_build_object('impersonator_id', ${Number(who.id)}, 'impersonator_fp', '${fp}'))::text, 'UTF8'), 'base64') where id = $1`, [S.sid])
      sess.push(S)
    }
    let n = 0
    await both('P', 'a support (impersonation) session writes, and the log names who wrote', async (b0) => adj(sess[n++], base())(b0), keep)
  }

  await both('P', 'valid session without a CSRF token', adj(A, base(), { noCsrf: true }), { ...keep, expect: nothingN('P', 'valid session without a CSRF token') })
  await both('P', 'wrong CSRF token', adj(A, base(), { headers: { 'X-XSRF-TOKEN': 'bad' }, noCsrf: true }), { ...keep, expect: nothingN('P', 'wrong CSRF token') })
  // العزل بين المتاجر: متجر ب لا يمسّ صنف متجر أ ولا فرعه، ولا العكس
  await both('P-isolation', 'shop B adjusts shop A product', adj(B, base({ branch_id: c1 })), { ...keep, expect: nothingN('P-isolation', 'shop B adjusts shop A product') })
  await both('P-isolation', 'shop B adjusts its own product on shop A branch', adj(B, base({ product_id: P2.B_ONE })), { ...keep, expect: nothingN('P-isolation', 'shop B adjusts its own product on shop A branch') })
  await both('P-isolation', 'shop B own product and branch (allowed)', adj(B, base({ product_id: P2.B_ONE, branch_id: c1, quantity_delta: -1 })), keep)
  await both('P-isolation', 'shop A adjusts shop B product', adj(A, base({ product_id: P2.B_ONE })), { ...keep, expect: nothingN('P-isolation', 'shop A adjusts shop B product') })
  await both('P-isolation', 'shop B stocktake of shop A branch', count(B, { branch_id: b1, counts: { [P2.B_ONE]: 1 } }), { ...keep, expect: nothingN('P-isolation', 'shop B stocktake of shop A branch') })
  await both('P-isolation', 'shop B moves shop A product', move(B, { product_id: P1.NORMAL, branch_id: c1, type: 'إضافة كمية', quantity: 1 }), { ...keep, expect: nothingN('P-isolation', 'shop B moves shop A product') })
  await both('P-isolation', 'the shop-F owner adjusts a shop-1 product', adj(FA, base({ branch_id: f1 })), { ...keep, expect: nothingN('P-isolation', 'the shop-F owner adjusts a shop-1 product') })
  // الفروع: أيّ فرعٍ من المتجر نفسه مقبول بغضّ النظر عن فرع الجلسة (لا عزل بالفرع في هذه الأبواب)
  await both('P-branch', 'adjustment on a branch other than the session branch', adj(A, base({ branch_id: b3, quantity_delta: -1 })), keep)
}

// ══════════ L) الإنجليزيّة ══════════
if (want('L')) {
  await setLocale('admin_a@poc.test', 'en'); const AE = await login('admin_a')
  try {
    await both('L', 'en: adjustment succeeds', adj(AE, base()), keep)
    await both('L', 'en: gain', adj(AE, base({ quantity_delta: 2, reason: 'تصحيح' })), keep)
    for (const [name, body] of [['zero', base({ quantity_delta: 0 })], ['fraction', base({ quantity_delta: '1.5' })], ['no branch', base({ branch_id: null })], ['bad date', base({ adjusted_at: 'x' })], ['bad reason', base({ reason: 'x' })], ['overdraw', base({ product_id: P1.LOW, branch_id: b3, quantity_delta: -1 })], ['other shop product', base({ product_id: P2.B_ONE })], ['other shop branch', base({ branch_id: c1 })]])
      await both('L', 'en: ' + name, adj(AE, body), { ...keep, expect: nothing('L') })
    await setting(1, 'books_closed_through', TODAY); await both('L', 'en: closed period', adj(AE, base()), keep); await setting(1, 'books_closed_through', null)
    await both('L', 'en: stocktake count', count(AE, { branch_id: b1, counts: { [P1.NORMAL]: 25, [P1.LOW]: 7 } }), keep)
    await both('L', 'en: stocktake loss', count(AE, { branch_id: b1, counts: { [P1.NORMAL]: 3 }, mode: 'loss' }), keep)
    await both('L', 'en: stocktake without branch', count(AE, { counts: { [P1.NORMAL]: 3 } }), { ...keep, expect: nothingN('L', 'en: stocktake without branch') })
    await both('L', 'en: movement', move(AE, { product_id: P1.NORMAL, branch_id: b1, type: 'خصم كمية', quantity: 2 }), keep)
    await both('L', 'en: movement no diff', move(AE, { product_id: P1.NORMAL, branch_id: b1, type: 'تعديل يدوي', quantity: 30 }), keep)
    await both('L', 'en: movement overdraw', move(AE, { product_id: P1.LOW, branch_id: b3, type: 'خصم كمية', quantity: 5 }), { ...keep, expect: nothingN('L', 'en: movement overdraw') })
  } finally { await setLocale('admin_a@poc.test', 'ar') }
}

// ══════════ C) التزامن (على AdonisJS ثمّ على Laravel بالنتيجة نفسها) ══════════
if (want('C')) {
  const dup = async (what) => { const d = await q(`select number from stock_adjustments where business_id = 1 group by number having count(*) > 1`); check('C', what + ' — no duplicate SA numbers', d.length === 0, d) }
  const reset = async () => { await q(`delete from branch_stocks where product_id = $1`, [P1.ZEROCOST]); await q(`update products set quantity = 6 where id = $1`, [P1.ZEROCOST]); await q(`insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) values (1,$1,$2,6,now(),now())`, [b1, P1.ZEROCOST]) }
  const seedShelf = async (pid, qty) => { await q(`delete from branch_stocks where product_id = $1`, [pid]); await q(`update products set quantity = $2 where id = $1`, [pid, qty]); await q(`insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) values (1,$1,$2,$3,now(),now())`, [b1, pid, qty]) }
  for (const [label, base0] of [['AdonisJS', N], ['Laravel', L]]) {
    const b0 = await snapshot()
    // ثمانية تلفٍ متزامنٍ على رفّ فيه خمسة: يمرّ خمسةٌ بالضبط ويُرفض ثلاثة، والرفّ صفر لا سالب
    await seedShelf(P1.NORMAL, 5)
    const n0 = Number((await q('select count(*)::int c from stock_adjustments where product_id = $1', [P1.NORMAL]))[0].c)
    const rs = await Promise.all(Array.from({ length: 8 }, () => send(A, 'POST', REF.adjust, base({ quantity_delta: -1, product_id: P1.NORMAL }), {})(base0)))
    // عدد الناجحة من صفوف stock_adjustments لا من وميض الاستجابات: الطلبات الثمانية تتشارك جلسةً واحدة فيضيع وميضُ بعضها (قياسٌ لا سلوك)
    const ok = Number((await q('select count(*)::int c from stock_adjustments where product_id = $1', [P1.NORMAL]))[0].c) - n0
    const shelf = (await q('select quantity from branch_stocks where product_id = $1 and branch_id = $2', [P1.NORMAL, b1]))[0].quantity
    const prod = (await q('select quantity from products where id = $1', [P1.NORMAL]))[0].quantity
    check('C', `${label}: eight parallel losses on a shelf of five — exactly five pass`, ok === 5 && Number(shelf) === 0 && Number(prod) === 0, { ok, shelf, prod, statuses: rs.map((r) => r.status) })
    await dup(label + ' parallel losses'); await trial('C', label + ' parallel losses', 1)
    // تعديلات متزامنة من الاتّجاهين على صنف واحد
    await seedShelf(P1.NORMAL, 20)
    await Promise.all(Array.from({ length: 10 }, (_, i) => send(A, 'POST', REF.adjust, base({ quantity_delta: i % 2 ? -2 : 3, reason: 'تصحيح' }), {})(base0)))
    const after = (await q('select quantity from products where id = $1', [P1.NORMAL]))[0].quantity
    check('C', `${label}: ten mixed parallel adjustments add up exactly`, Number(after) === 20 + 5 * 3 - 5 * 2, { after })
    await invariant('C', label + ' mixed', 1); await dup(label + ' mixed'); await trial('C', label + ' mixed', 1)
    // جردٌ متزامن مع تعديلٍ على الرفّ نفسه
    await seedShelf(P1.NORMAL, 10)
    await Promise.all([count(A, { branch_id: b1, counts: { [P1.NORMAL]: 4 } }, {})(base0), send(A, 'POST', REF.adjust, base({ quantity_delta: -2 }), {})(base0), move(A, { product_id: P1.NORMAL, branch_id: b1, type: 'إضافة كمية', quantity: 3 })(base0)])
    await invariant('C', label + ' stocktake + adjustment + movement', 1); await dup(label + ' stocktake race'); await trial('C', label + ' stocktake race', 1)
    // تعديلاتٌ متزامنة على ستّة أصناف مختلفة: أرقام SA- فريدة (رقمٌ يُحسب تحت قفل المتجر لا قفل الرفّ وحده)
    await seedShelf(P1.NORMAL, 20)
    const six = [P1.NORMAL, P1.LOW, P1.ARABIC, P1.ALERT0, P1.VARIANTS, P1.ZEROCOST]
    const before = Number((await q('select count(*) c from stock_adjustments where business_id = 1'))[0].c)
    await Promise.all(six.map((pid) => send(A, 'POST', REF.adjust, base({ product_id: pid, quantity_delta: 1, reason: 'تصحيح' }), {})(base0)))
    const added = Number((await q('select count(*) c from stock_adjustments where business_id = 1'))[0].c) - before
    check('C', `${label}: six parallel adjustments on six products all write, one number each`, added === 6, { added })
    await dup(label + ' six products'); await trial('C', label + ' six products', 1)
    // ومثلُها ستّةُ جردٍ معًا: لا يفصل بينها إلّا صفُّ المتجر
    const counted = Number((await q('select count(*) c from stock_adjustments where business_id = 1'))[0].c)
    await Promise.all(six.map((pid) => count(A, { branch_id: b1, counts: { [pid]: 7 } }, {})(base0)))
    const wrote = await q('select number from stock_adjustments where business_id = 1 order by id offset $1', [counted])
    check('C', `${label}: six parallel stocktakes on six products, one number each`, wrote.length === 6 && new Set(wrote.map((r) => r.number)).size === 6, { wrote: wrote.map((r) => r.number) })
    // نقلٌ يُنفَّذ فورًا مع تعديلٍ على الرفّ نفسه: كلاهما يقفل الرفَّ ثمّ المتجر، فلا تعانق ولا كتابةَ تضيع
    await q(`update plans set capabilities = '["enterprise_transfers"]' where id = (select plan_id from businesses where id = 1)`)
    await seedShelf(P1.NORMAL, 50)
    const other = (await q('select id from branches where business_id = 1 and deleted_at is null and id <> $1 order by id limit 1', [b1]))[0].id
    const was = (await q(`select (select count(*) from stock_adjustments where business_id = 1)::int a, (select count(*) from branch_transfers where business_id = 1 and status = 'in_transit')::int t`))[0]
    const mix = await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? send(A, 'POST', REF.adjust, base({ quantity_delta: -1 }), {}) : send(A, 'POST', '/admin/inventory/transfers', { from_branch_id: b1, to_branch_id: other, items: [{ product_id: P1.NORMAL, quantity: 1 }], execute: true, self_approve: true }, { referer: '/admin/inventory/transfers' }))(base0)))
    const now = (await q(`select (select count(*) from stock_adjustments where business_id = 1)::int a, (select count(*) from branch_transfers where business_id = 1 and status = 'in_transit')::int t, (select quantity from branch_stocks where product_id = $1 and branch_id = $2)::int left`, [P1.NORMAL, b1]))[0]
    check('C', `${label}: six transfers sent at once with six adjustments on one shelf — all write, no deadlock`, now.a - was.a === 6 && now.t - was.t === 6 && now.left === 38 && mix.every((r) => r.status === 302), { was, now, statuses: mix.map((r) => r.status) })
    // الاستعادة
    const ch = await changes(b0); const { undo } = await import('../t3c/lib.mjs'); await undo(ch, b0)
  }
  // تعديلٌ متزامنٌ مع بيعةٍ من الصندوق على الرفّ نفسه (AdonisJS)
  const CASH = await login('cashier_a')
  const sale = (n) => api(N, CASH, 'POST', '/pos/checkout', { items: [{ id: P1.ZEROCOST, name: 'x', qty: n }], payment_method: 'نقدي', client_uuid: crypto.randomUUID?.() }).catch((e) => ({ status: 0, text: String(e) }))
  const b0 = await snapshot()
  // البيع من الصندوق على AdonisJS يردّ 501 ما دامت إضافات المتجر موجودة (T3): تُزال داخل اللقطة فتُستعاد بعدها
  await q(`delete from product_addons where product_id in (select id from products where business_id = 1)`)
  await q(`delete from addons where business_id = 1`)
  await reset()
  const rs = await Promise.all([sale(1), sale(1), send(A, 'POST', REF.adjust, base({ product_id: P1.ZEROCOST, quantity_delta: -2 }), {})(N), send(A, 'POST', REF.adjust, base({ product_id: P1.ZEROCOST, quantity_delta: 3, reason: 'تصحيح' }), {})(N), count(A, { branch_id: b1, counts: { [P1.ZEROCOST]: 5 } }, {})(N)])
  check('C', 'sale + adjustments + stocktake on one shelf: no deadlock or server error', rs.every((r) => r.status > 0 && r.status < 500), rs.map((r) => r.status))
  await invariant('C', 'sale race', 1); await trial('C', 'sale race', 1)
  const ch = await changes(b0); const { undo } = await import('../t3c/lib.mjs'); await undo(ch, b0)
}

// ══════════ K) #466: تكلفة البيع تُقرأ بعد قفل الرفّ (سباق: التكلفة تتغيّر بعد قراءة البيع وقبل قفله) ══════════
if (want('G')) {
  // ن١/ن٢ (حارس T4 المشترك): ضيفٌ على مسارات التاجر — عميل JSON ⇒ 401 {"message":"Unauthenticated."}؛ والتحويل لا يحمل استعلام الطلب
  const raw = async (base, path, headers) => { const r = await fetch(base + path, { redirect: 'manual', headers }); return { status: r.status, loc: (r.headers.get('location') ?? '').replace(/^https?:\/\/127\.0\.0\.1:\d+/, '') || '/', ct: r.status === 401 ? (r.headers.get('content-type') ?? '').split(';')[0] : '', body: r.status === 401 ? await r.text() : '' } }
  const hs = { html: { accept: 'text/html' }, json: { accept: 'application/json' }, plusjson: { accept: 'application/vnd.api+json' }, xhr: { 'x-requested-with': 'XMLHttpRequest' }, 'xhr+html': { 'x-requested-with': 'XMLHttpRequest', accept: 'text/html, application/xhtml+xml' }, any: {} }
  for (const path of ['/admin/products', '/admin/products?x=1&page=2', '/admin/inventory/adjustments?sort=reason', '/admin/branches?q=1', '/admin/inventory']) {
    for (const [k, h] of Object.entries(hs)) {
      const l = await raw(L, path, h), n = await raw(N, path, h)
      check('G', `guest ${path} [${k}] — same status, redirect target, content type and body`, JSON.stringify(l) === JSON.stringify(n), { laravel: l, node: n })
    }
  }
}

if (want('LO')) {
  // ترتيب الأقفال حتميًّا (لا بحظّ التوقيت): نمسك قفل صفّ المتجر من اتصالٍ خارجيّ، ونُطلق الطلب، وننتظر حتى يقف على قفلٍ، ثمّ نجرّب قفل صفّ الصنف بـNOWAIT:
  // الترتيب الصحيح (الرفوف ثمّ المتجر) يعني أنّ الطلب يمسك الرفّ فعلًا وهو واقفٌ على المتجر ⇒ NOWAIT يفشل (55P03)؛ والمعكوس يقف على المتجر قبل أن يمسك الرفّ ⇒ NOWAIT ينجح
  const hold = async (label, fire, productId) => {
    const holder = await db.connect()
    let probeErr = 'no-probe', p
    try {
      await holder.query('begin')
      await holder.query('select id from businesses where id = 1 for update')
      const pid = (await holder.query('select pg_backend_pid() p')).rows[0].p
      p = fire()
      let waiting = 0
      for (let i = 0; i < 100 && !waiting; i++) { await sleep(50); waiting = Number((await q(`select count(*)::int c from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and pid <> $1`, [pid]))[0].c) }
      const probe = await db.connect()
      try { await probe.query('begin'); await probe.query('select id from products where id = $1 for update nowait', [productId]); probeErr = 'acquired' } catch (e) { probeErr = e.code } finally { await probe.query('rollback').catch(() => {}); probe.release() }
      check('LO', `${label}: the request is waiting on the shop lock while holding the product shelf lock`, waiting > 0 && probeErr === '55P03', { waiting, probe: probeErr })
    } finally { await holder.query('rollback').catch(() => {}); holder.release() }
    const r = await p
    check('LO', `${label}: completes after the shop lock is released`, r && r.status === 302, { status: r?.status })
  }
  for (const [label, base0] of [['AdonisJS', N], ['Laravel', L]]) {
    const b0 = await snapshot()
    await hold(`${label} adjustment`, () => adj(A, base({ quantity_delta: -1 }))(base0), P1.NORMAL)
    await hold(`${label} stocktake`, () => count(A, { branch_id: b1, counts: { [P1.NORMAL]: 7 } })(base0), P1.NORMAL)
    const ch = await changes(b0); const { undo } = await import('../t3c/lib.mjs'); await undo(ch, b0)
  }
}

if (want('CR')) {
  // ف١ (أُصلح في Laravel #473): التكلفة والكمّيّة تُقرآن بعد قفل الرفّ لا قبله. حتميًّا: نمسك قفل رفّ الصنف من اتصالٍ خارجيّ، نُطلق التعديل، وننتظر حتى يقف على القفل
  // (يكون قد قرأ البطاقة بتكلفتها القديمة)، ثمّ نغيّر التكلفة كما يفعل اعتماد استلام ونُودِع، فيُمضي الطلب. الصحيح: cost_at_time وقيمة قيد الفاقد بالتكلفة الجديدة على النظامين.
  for (const [label, base0] of [['AdonisJS', N], ['Laravel', L]]) {
    const b0 = await snapshot()
    const oldCost = Number((await q(`select cost from products where id = $1`, [P1.NORMAL]))[0].cost)
    const newCost = oldCost + 1.25
    const holder = await db.connect()
    let p, waiting = 0
    try {
      await holder.query('begin')
      await holder.query('select id from products where id = $1 for update', [P1.NORMAL])
      const pid = (await holder.query('select pg_backend_pid() p')).rows[0].p
      p = adj(A, base({ quantity_delta: -2 }))(base0)
      for (let i = 0; i < 200 && !waiting; i++) { await sleep(50); waiting = Number((await q(`select count(*)::int c from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and pid <> $1`, [pid]))[0].c) }
      await holder.query('update products set cost = $2 where id = $1', [P1.NORMAL, String(newCost)])
      await holder.query('commit')
    } catch (e) { await holder.query('rollback').catch(() => {}); throw e } finally { holder.release() }
    const r = await p
    check('CR', `${label}: the adjustment was waiting on the shelf lock when the cost changed`, waiting > 0 && r?.status === 302, { waiting, status: r?.status })
    const row = (await q(`select cost_at_time, quantity_delta from stock_adjustments where product_id = $1 order by id desc limit 1`, [P1.NORMAL]))[0]
    check('CR', `${label}: cost_at_time is the cost read after the lock (${newCost})`, Number(row?.cost_at_time) === newCost, { row, newCost })
    const loss = Number((await q(`select coalesce(sum(debit),0) d from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.sourceable_type like '%StockAdjustment%' and e.sourceable_id = (select id from stock_adjustments where product_id = $1 order by id desc limit 1)`, [P1.NORMAL]))[0].d)
    check('CR', `${label}: the loss entry equals 2 × the new cost (${2 * newCost})`, Math.abs(loss - 2 * newCost) < 0.0005, { loss, expected: 2 * newCost })
    const ch = await changes(b0); const { undo } = await import('../t3c/lib.mjs'); await undo(ch, b0)
  }
}

if (want('PQ')) {
  // صلاحيّة stock.adjust لتعديل الكمّيّة (update وquick) — حتميّ لا يعتمد على حالةٍ سابقة: الكمّيّة الحاليّة تُقرأ من القاعدة داخل كلّ طلب،
  // ثمّ تُرسَل (أ) مساويةً لها فلا تغيير مخزون فيُقبل، و(ب) مختلفةً حتمًا (+1) فيُرفض على «quantity». مستخدم بصلاحيّات يدويّة بلا stock.adjust، على النظامين.
  const N0 = P1.NORMAL
  const cur = async () => (await q('select * from products where id = $1', [N0]))[0]
  const same = async (o = {}) => { const p = await cur(); return { name: p.name, name_en: p.name_en, price: p.price, cost: p.cost, quantity: p.quantity, alert_qty: p.alert_qty, tax: p.tax, discount: p.discount, sku: p.sku, barcode: p.barcode, category_id: p.category_id, tracks_stock: p.tracks_stock, ...o } }
  const put = (jar, delta) => async (base) => { const p = await cur(); return send(jar, 'PUT', REF.products + '/' + N0, await same({ quantity: Number(p.quantity) + delta }), { referer: `/admin/products/${N0}/edit` })(base) }
  const patch = (jar, delta) => async (base) => { const p = await cur(); return send(jar, 'PATCH', REF.products + '/' + N0 + '/quick', { quantity: Number(p.quantity) + delta }, { referer: '/admin/products' })(base) }
  const STOCK = ['products', 'branch_stocks', 'inventory_movements', 'stock_adjustments', 'journal_entries', 'journal_lines', 'expenses']
  const noStockEffect = (name) => ({ lch, nch }) => check('PQ', name + ' — no stock, ledger or expense row written on either system', [lch, nch].every((c) => STOCK.every((t) => !c[t])), { laravel: Object.keys(lch), node: Object.keys(nch) })
  const saved = (await q(`select permissions, permissions_known from users where email = 'inventory_a@poc.test'`))[0]
  await q(`update users set permissions = $1, permissions_known = '2027-01' where email = 'inventory_a@poc.test'`, [JSON.stringify(['dashboard', 'products', 'inventory'])])
  try {
    const IM = await login('inventory_a')
    const before = await cur()
    check('PQ', 'the user really lacks stock.adjust (manual permissions without it)', JSON.stringify((await q(`select permissions from users where email = 'inventory_a@poc.test'`))[0].permissions) === JSON.stringify(['dashboard', 'products', 'inventory']), {})
    for (const [kind, fn] of [['update', put], ['quick', patch]]) {
      await both('PQ', `${kind}: quantity equal to the current one is accepted with no stock effect`, fn(IM, 0), { keep: 'none', expect: (r) => { noStockEffect(`${kind} equal`)(r); check('PQ', `${kind} equal — accepted (no refusal) on both`, !r.lr.flash?.errorKeys?.length && !r.nr.flash?.errorKeys?.length, { lr: r.lr.flash, nr: r.nr.flash }) } })
      await both('PQ', `${kind}: quantity different (+1) is refused`, fn(IM, 1), { keep: 'none', expect: refusedOn('PQ', `${kind} +1 without stock.adjust`, 'quantity') })
      await both('PQ', `${kind}: quantity different (-1) is refused`, fn(IM, -1), { keep: 'none', expect: refusedOn('PQ', `${kind} -1 without stock.adjust`, 'quantity') })
    }
    const after = await cur()
    check('PQ', 'the product quantity is exactly as it was before the group', String(before.quantity) === String(after.quantity), { before: before.quantity, after: after.quantity })
  } finally {
    await q(`update users set permissions = $1, permissions_known = $2 where email = 'inventory_a@poc.test'`, [saved.permissions === null ? null : JSON.stringify(saved.permissions), saved.permissions_known])
  }
}

if (want('EP')) {
  // صفحة الخطأ كما يعرضها Laravel (errors::minimal) — بايتًا ببايت على النظامين لكلّ نوع عميل: 404 (مسار غير موجود وقيد معرّف)، 419، 403 (رسالة الصلاحية)
  const DEL = await login('delivery_a'), AA = await login('admin_a')
  const raw = async (base, method, path, jar, headers = {}) => { const r = await fetch(base + path, { method, redirect: 'manual', headers: { ...(jar ? { cookie: jar.ck() } : {}), ...headers } }); return { status: r.status, ct: (r.headers.get('content-type') ?? '').split(';').join(';'), body: await r.text() } }
  const kinds = { html: { accept: 'text/html' }, xhr_html: { accept: 'text/html', 'x-requested-with': 'XMLHttpRequest' } }
  const cases = [['404 unregistered route', 'GET', '/no/such/page', null], ['404 non-numeric id (guest)', 'GET', '/admin/products/abc', null], ['404 non-numeric id (admin)', 'GET', '/admin/products/abc/edit', AA], ['419 POST without a CSRF token', 'POST', '/admin/inventory/adjustments', AA], ['403 section not allowed', 'GET', '/admin/products', DEL]]
  for (const [name, method, path, jar] of cases) for (const [k, h] of Object.entries(kinds)) {
    const l = await raw(L, method, path, jar, h), n = await raw(N, method, path, jar, h)
    check('EP', `${name} [${k}] — same status, content type and page bytes`, l.status === n.status && l.ct === n.ct && l.body === n.body, { laravel: { status: l.status, ct: l.ct, len: l.body.length, head: l.body.slice(0, 120) }, node: { status: n.status, ct: n.ct, len: n.body.length, head: n.body.slice(0, 120) } })
  }
}

if (want('K')) {
  const CASH2 = await login('cashier_a')
  await q(`delete from product_addons where product_id in (select id from products where business_id = 1)`)
  await q(`delete from addons where business_id = 1`)
  const costRace = (pid, newCost, qty, uuid) => async (base) => {
    const c = await db.connect()
    try {
      await c.query('begin'); await c.query('select id from products where id = $1 for update', [pid])
      const sale = api(base, CASH2, 'POST', '/pos/checkout', { items: [{ id: pid, name: 'x', qty }], payment_method: 'نقدي', client_uuid: crypto.randomUUID() }).catch((e) => ({ status: 0, text: String(e) }))
      await sleep(1500)
      await c.query('update products set cost = $2 where id = $1', [pid, newCost]); await c.query('commit')
      return await sale
    } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
  }
  const usedNew = (what, amount) => ({ lch, nch }) => {
    const has = (ch) => JSON.stringify(ch.journal_lines?.added ?? []).includes(`"debit":${amount}`) || JSON.stringify(ch.journal_lines?.added ?? []).includes(`"credit":${amount}`) || JSON.stringify(ch.journal_lines?.added ?? []).includes(`"${amount}"`)
    check('K', what + ' — the cost-of-goods entry uses the cost read after the lock, on both', has(lch) && has(nch), { laravel: JSON.stringify(lch.journal_lines?.added ?? []).slice(0, 300), node: JSON.stringify(nch.journal_lines?.added ?? []).slice(0, 300) })
  }
  await both('K', 'sale of 3 while the cost changes 2.000 → 3.250 between its read and the shelf lock', costRace(P1.NORMAL, '3.250', 3, '00000000-0000-4000-8000-000000000461'), { ...keep, expect: usedNew('3 × 3.250', 9.75) })
  await both('K', 'sale of 2 while the cost changes 2.000 → 0.500', costRace(P1.NORMAL, '0.500', 2, '00000000-0000-4000-8000-000000000462'), { ...keep, expect: usedNew('2 × 0.500', 1) })
  await both('K', 'sale of 1 with no change (control)', costRace(P1.NORMAL, '2.000', 1, '00000000-0000-4000-8000-000000000463'), { ...keep, expect: usedNew('1 × 2.000', 2) })
}

finish(resolve(POC, 'results', process.env.T5B_OUT ?? 't5b-results.json'), t0)
process.exit(results.some((r) => !r.ok) ? 1 : 0)
