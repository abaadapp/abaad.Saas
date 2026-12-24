// T3D — المرتجع الجزئيّ للبنود، إلغاء البيعة الآجلة بفاتورة عميل، الفترة المقفلة في كلّ أبواب الكتابة، والتزامن والعزل: Laravel ↔ AdonisJS بالبيسة.
// الطريقة طريقة T3C (انظر t3c/lib.mjs). ما لم يُنقل يُردّ 501 بلا كتابة ويُعدّ في المجموعة N. T3D_GROUPS=P,C يقصر التشغيل على مجموعاتٍ (للطفرات).
import { resolve } from 'node:path'
import { reportNow, login, q, L, N, POC, snapshot, changes, check, both, api, page, nothing, setting, vat, finish, results, sleep } from '../t3c/lib.mjs'

const t0 = Date.now()
const want = (g) => !process.env.T3D_GROUPS || process.env.T3D_GROUPS.split(',').includes(g)
const round3 = (x) => Math.round(x * 1000) / 1000
const P = {}; for (const r of await q(`select id, business_id, sku from products where sku like 'T3-%'`)) (P[r.business_id] = P[r.business_id] ?? {})[r.sku.slice(3)] = Number(r.id)
const C = {}; for (const r of await q(`select id, business_id, customer_reference ref, name, phone, points from customers where customer_reference like 'T3C-%' or customer_reference like 'T3D-%'`)) (C[r.business_id] = C[r.business_id] ?? {})[r.ref.replace(/^T3[CD]-/, '')] = r
const item = (bid, sku, qty, extra = {}) => ({ id: P[bid][sku], name: sku, qty, ...extra })
const cashier = { 1: await login('cashier_a'), 2: await login('cashier_b') }
const admin = { 1: await login('admin_a'), 2: await login('admin_b') }
const checkout = (jar, body, opts) => (base) => api(base, jar, 'POST', '/pos/checkout', body, opts)
const RAW = [['orders', 'document_snapshot'], ['customer_invoices', 'document_snapshot']]
let rk = 0; const key = (p = 'k') => `t3d-${p}-${Date.now()}-${++rk}`
const today = (await q(`select (now() at time zone 'Asia/Muscat')::date::text d`))[0].d
const dayShift = (n) => new Date(Date.parse(today + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)

async function sell(group, name, jar, body, extra = {}) {
  const first = await both(group, name, checkout(jar, body), { raw: RAW, ...extra })
  const totals = first.lr.json?.totals
  if (first.lr.status === 422 && totals && first.nr.status === 422) return await both(group, name + ' (with screen total)', checkout(jar, { ...body, expected_total: totals.total }), { raw: RAW, ...extra })
  return first
}
const okSale = (r) => r.lr.status === 200 && r.nr.status === 200 && r.lr.json?.ok === true
const numberOf = (r) => r.nr.json?.invoice
const cancel = (jar, number, body) => (base) => page(base, jar, 'DELETE', '/admin/orders/' + encodeURIComponent(number), body, { referer: '/admin/orders' })
const pay = (jar, body, opts) => (base) => page(base, jar, 'POST', '/admin/customer-payments', body, opts)
const setQty = (jar, number, itemId, body, opts) => (base) => page(base, jar, 'PUT', `/admin/orders/${encodeURIComponent(number)}/items/${itemId}`, body, { referer: '/admin/orders', ...opts })
const invoiceByOrder = async (bid, number) => (await q(`select i.* from customer_invoices i join customer_invoice_orders o on o.customer_invoice_id = i.id join orders x on x.id = o.order_id where x.number = $1 and x.business_id = $2 order by i.id desc limit 1`, [number, bid]))[0]
const orderOf = async (bid, number) => (await q('select * from orders where business_id = $1 and number = $2', [bid, number]))[0]
const itemsOf = async (orderId) => q('select * from order_items where order_id = $1 order by id', [orderId])
const trialOk = async (group, what, bid) => {
  const tb = (await q(`select coalesce(sum(l.debit),0)::text d, coalesce(sum(l.credit),0)::text c from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted`, [bid]))[0]
  check(group, `${what} — trial balance balances to the baisa`, tb.d === tb.c, tb)
  const bad = await q(`select e.number from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = $1 group by e.id having sum(l.debit) <> sum(l.credit)`, [bid])
  check(group, `${what} — every entry balances on its own`, bad.length === 0, bad.slice(0, 5))
}
const refusedOn = (group, name, field) => (r) => { nothing(group)(r); check(group, name + ` — refused on «${field}» on both`, r.lr.flash?.errorKeys?.join() === field && r.nr.flash?.errorKeys?.join() === field, { lr: r.lr.flash, nr: r.nr.flash }) }
const gone = async (group, name, number, bid) => { const st = (await orderOf(bid, number))?.status; check(group, name + ' — the order is cancelled', st === 'ملغي', st) }

await vat('exclusive')

// ══════════ P) الفترة المقفلة في كلّ باب كتابة ══════════
if (want('P')) for (const bid of [1, 2]) {
  const j = cashier[bid]; const a = admin[bid]; const c = C[bid]
  const closeAt = async (key2, v) => { await setting(bid, key2, v) }
  // البيعة النقديّة: القيد يُرفض والبيعة تمضي (تعذّر الترحيل في سجلّ النشاط)
  for (const [k, v, label] of [['books_closed_through', today, 'books closed through today'], ['books_closed_through', dayShift(1), 'books closed through tomorrow'], ['books_closed_through', dayShift(-1), 'books closed through yesterday (the day is still open)'], ['vat_filed_through', today, 'VAT filed through today'], ['vat_filed_through', dayShift(-1), 'VAT filed through yesterday']]) {
    await closeAt(k, v)
    await sell('P', `shop ${bid} — cash sale with ${label}`, j, { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي' }, { keep: 'none' })
    await sell('P', `shop ${bid} — card sale to the points customer with ${label}`, j, { items: [item(bid, 'THIRD', 3), item(bid, 'TEN', 1)], payment_method: 'بطاقة', customer_id: c.POINTS.id }, { keep: 'none' })
    await sell('P', `shop ${bid} — credit sale with an invoice with ${label}`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id }, { keep: 'none' })
    await sell('P', `shop ${bid} — credit sale with a part paid now with ${label}`, j, { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id, paid_now: 1 }, { keep: 'none' })
    await closeAt(k, null)
  }
  // both closures at once: the later wins (VAT when equal)
  await closeAt('books_closed_through', today); await closeAt('vat_filed_through', today)
  await sell('P', `shop ${bid} — credit sale with a part paid now, books and VAT both closed today`, j, { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id, paid_now: 1 }, { keep: 'none' })
  await closeAt('books_closed_through', dayShift(1)); await closeAt('vat_filed_through', today)
  await sell('P', `shop ${bid} — credit sale with a part paid now, books closed tomorrow and VAT today`, j, { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id, paid_now: 1 }, { keep: 'none' })
  await closeAt('books_closed_through', null); await closeAt('vat_filed_through', null)
  // التحصيل اللاحق: التاريخ هو تاريخ السند المُدخَل
  const mk = async (name) => { const r = await sell('P', `setup shop ${bid} — ${name}`, j, { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id }); return await invoiceByOrder(bid, numberOf(r)) }
  const inv = await mk('invoice to collect on')
  const body = (extra = {}) => ({ customer_id: inv.customer_id, customer_invoice_id: inv.id, amount: 1, method: 'نقدي', request_key: key('p'), ...extra })
  for (const [k, v, at, label] of [['books_closed_through', today, null, 'books closed today, receipt today'], ['books_closed_through', today, dayShift(-3), 'books closed today, receipt backdated'], ['books_closed_through', dayShift(-1), dayShift(-1), 'books closed yesterday, receipt dated yesterday'], ['books_closed_through', dayShift(-1), today, 'books closed yesterday, receipt today (open)'], ['vat_filed_through', today, dayShift(-2), 'VAT filed today, receipt backdated'], ['vat_filed_through', dayShift(-5), dayShift(-5), 'VAT filed five days ago, receipt on that day']]) {
    await closeAt(k, v)
    await both('P', `shop ${bid} — collection: ${label}`, pay(a, body(at ? { occurred_at: at } : {})), { keep: 'none' })
    await closeAt(k, null)
  }
  await closeAt('books_closed_through', today)
  await both('P', `shop ${bid} — on-account collection with books closed today`, pay(a, { customer_id: c.INV.id, amount: 2, method: 'بطاقة', request_key: key('p') }), { keep: 'none' })
  await closeAt('books_closed_through', null)

  // الإلغاء: الإقرار المقدَّم يمنع الإلغاء كلّه (حتى ما أُلغي سلفًا)، وإقفال الدفاتر يمنع عكس اليوم
  const cs = await sell('P', `shop ${bid} — a cash sale to cancel under closure`, j, { items: [item(bid, 'ROSE', 2), item(bid, 'BAISA', 3)], payment_method: 'نقدي', customer_id: c.POINTS.id })
  if (okSale(cs)) {
    const n = numberOf(cs)
    for (const [k, v, label] of [['books_closed_through', today, 'books closed through today'], ['books_closed_through', dayShift(1), 'books closed through tomorrow'], ['books_closed_through', dayShift(-1), 'books closed through yesterday'], ['vat_filed_through', today, 'VAT filed through today'], ['vat_filed_through', dayShift(-1), 'VAT filed through yesterday (before the sale)']]) {
      await closeAt(k, v)
      await both('P', `shop ${bid} — cancelling a sale: ${label}`, cancel(a, n), { keep: 'none' })
      await closeAt(k, null)
    }
    await both('P', `shop ${bid} — cancelling the same sale with nothing closed`, cancel(a, n))
    await closeAt('vat_filed_through', today)
    await both('P', `shop ${bid} — cancelling an already-cancelled sale in a filed period is refused`, cancel(a, n), { keep: 'none' })
    await closeAt('vat_filed_through', null)
    await closeAt('books_closed_through', today)
    await both('P', `shop ${bid} — cancelling an already-cancelled sale with books closed (no-op)`, cancel(a, n), { keep: 'none' })
    await closeAt('books_closed_through', null)
  }
  // بيعةٌ بلا قيدٍ (رُفض ترحيلها يوم البيع): إلغاؤها لا يسأل الدفتر
  await closeAt('books_closed_through', today)
  const nol = await sell('P', `shop ${bid} — a sale whose entry was refused at sale time`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي' })
  if (okSale(nol)) await both('P', `shop ${bid} — cancelling a sale that has no ledger entries while books are closed`, cancel(a, numberOf(nol)), { keep: 'none' })
  await closeAt('books_closed_through', null)
  await trialOk('P', `shop ${bid} after the closed-period cases`, bid)
}

// ══════════ R) المرتجع الجزئيّ: PUT /admin/orders/:number/items/:item ══════════
const itemOf = async (bid, number, k = 0) => (await itemsOf((await orderOf(bid, number)).id))[k]
const fixed = (group, name) => ({ lr, nr }) => check(group, name + ' — corrected with a success toast', lr.status === 303 && nr.status === 303 && lr.flash.toast?.type === 'success' && nr.flash.toast?.type === 'success', { lr: lr.flash, nr: nr.flash })
const REASON = 'ردّ الزبون جزءًا من البضاعة'
const edit = async (group, name, jar, bid, number, k, quantity, extra = {}, opts = {}) => {
  const it = await itemOf(bid, number, k)
  return both(group, name, setQty(jar, number, it.id, { quantity, reason: REASON, ...extra }), opts)
}
if (want('R')) for (const bid of [1, 2]) {
  const j = cashier[bid]; const a = admin[bid]; const c = C[bid]
  // نقديّ: إنقاص ثمّ حذف بند ثمّ آخر بند
  const s1 = await sell('R', `shop ${bid} — a cash sale to return from`, j, { items: [item(bid, 'ROSE', 4), item(bid, 'THIRD', 3), item(bid, 'DISC', 2)], payment_method: 'نقدي' })
  if (okSale(s1)) {
    const n = numberOf(s1)
    await edit('R', `shop ${bid} — return one of four`, a, bid, n, 0, 3, {}, { expect: fixed('R', `shop ${bid} one of four`) })
    await edit('R', `shop ${bid} — return the same quantity again changes nothing (idempotent refusal)`, a, bid, n, 0, 3, {}, { keep: 'none', expect: refusedOn('R', `shop ${bid} same quantity`, 'quantity') })
    await edit('R', `shop ${bid} — return down to one`, a, bid, n, 0, 1, {}, { expect: fixed('R', `shop ${bid} down to one`) })
    await edit('R', `shop ${bid} — delete a whole line`, a, bid, n, 1, 0, {}, { expect: async (r) => { fixed('R', `shop ${bid} delete a line`)(r); check('R', `shop ${bid} — a removal record was written`, (r.nch.order_line_removals?.added ?? []).length === 1 && (r.nch.order_edits?.added ?? []).length === 1, r.nch.order_line_removals) } })
    await edit('R', `shop ${bid} — delete another line`, a, bid, n, 1, 0, {}, { expect: fixed('R', `shop ${bid} delete a second line`) })
    await edit('R', `shop ${bid} — deleting the last line is refused`, a, bid, n, 0, 0, {}, { keep: 'none', expect: refusedOn('R', `shop ${bid} last line`, 'quantity') })
    await both('R', `shop ${bid} — cancelling an order after partial returns`, cancel(a, n), { expect: async (r) => { await gone('R', `shop ${bid} cancel after returns`, n, bid) } })
    await edit('R', `shop ${bid} — correcting a cancelled order is refused`, a, bid, n, 0, 1, {}, { keep: 'none', expect: refusedOn('R', `shop ${bid} cancelled order`, 'quantity') })
  }
  // العميل ونقاطه المكتسبة، وعميلٌ أنفق نقاطه
  const s2 = await sell('R', `shop ${bid} — a sale for the points customer`, j, { items: [item(bid, 'ROSE', 5), item(bid, 'TEN', 2)], payment_method: 'بطاقة', customer_id: c.POINTS.id })
  if (okSale(s2)) {
    const n = numberOf(s2)
    await edit('R', `shop ${bid} — return lowers the earned points by the difference`, a, bid, n, 0, 2, {}, { expect: fixed('R', `shop ${bid} earned points`) })
    await q('update customers set points = 1 where id = $1', [c.POINTS.id])
    await edit('R', `shop ${bid} — the customer spent his points: only what he has is taken back`, a, bid, n, 1, 1, {}, { expect: fixed('R', `shop ${bid} spent points`) })
    await q('update customers set points = 1000 where id = $1', [c.POINTS.id])
  }
  // نقاطٌ مستبدَلة: يعود نصيب ما رُدّ، وإرجاعٌ بعد إرجاع، ثمّ حذف بند، ثمّ إلغاء
  const body = { items: [item(bid, 'ROSE', 5), item(bid, 'THIRD', 6), item(bid, 'TEN', 3)], payment_method: 'نقدي', customer_id: c.POINTS.id }
  const ask = await both('R', `shop ${bid} — redemption offer`, checkout(j, { ...body, redeem_points: 1, redeem_discount: 999999 }), { keep: 'none', expect: nothing('R') })
  const offer = ask.lr.json?.loyalty
  if (offer?.points > 0) {
    const red = await sell('R', `shop ${bid} — a sale redeeming ${offer.points} points`, j, { ...body, redeem_points: offer.points, redeem_discount: offer.discount })
    if (okSale(red)) {
      const n = numberOf(red)
      await edit('R', `shop ${bid} — first return of a redeemed sale pins the basis and gives points back`, a, bid, n, 0, 3, {}, { expect: async (r) => { fixed('R', `shop ${bid} redeemed first`)(r); check('R', `shop ${bid} — the redeemed share came back as points`, (r.nch.point_transactions?.added ?? []).some((x) => /^till-return:/.test(x.source_key ?? '')), r.nch.point_transactions) } })
      await edit('R', `shop ${bid} — a second return of the redeemed sale`, a, bid, n, 1, 2, {}, { expect: fixed('R', `shop ${bid} redeemed second`) })
      await edit('R', `shop ${bid} — deleting a line of the redeemed sale`, a, bid, n, 2, 0, {}, { expect: fixed('R', `shop ${bid} redeemed delete`) })
      await both('R', `shop ${bid} — cancelling the redeemed sale after returns gives back what is left`, cancel(a, n), { expect: () => gone('R', `shop ${bid} cancel redeemed`, n, bid) })
    }
    // أساس الاستبدال غير محفوظ (بيعةٌ قديمة): يُحسب من البنود ما لم تُعدَّل، وإلّا يُرفض
    const red2 = await sell('R', `shop ${bid} — a second redeeming sale (basis erased)`, j, { ...body, redeem_points: offer.points, redeem_discount: offer.discount })
    if (okSale(red2)) {
      const n = numberOf(red2)
      await q('update orders set loyalty_basis = null where business_id = $1 and number = $2', [bid, n])
      await edit('R', `shop ${bid} — no stored basis: it is derived from the lines`, a, bid, n, 0, 2, {}, { expect: fixed('R', `shop ${bid} derived basis`) })
      await q('update orders set loyalty_basis = null where business_id = $1 and number = $2', [bid, n])
      await edit('R', `shop ${bid} — no stored basis and an earlier edit: refused`, a, bid, n, 1, 3, {}, { keep: 'none', expect: refusedOn('R', `shop ${bid} no basis after edit`, 'quantity') })
    }
  }
  // كوبون
  const s4 = await sell('R', `shop ${bid} — a sale with a coupon`, j, { items: [item(bid, 'ROSE', 3), item(bid, 'THIRD', 2)], payment_method: 'بطاقة', customer_id: c.POINTS.id, coupon_code: 'T3PCT33' })
  if (okSale(s4)) {
    await edit('R', `shop ${bid} — return on a sale with a coupon (percentage kept as an amount)`, a, bid, numberOf(s4), 0, 1, {}, { expect: fixed('R', `shop ${bid} coupon`) })
    await edit('R', `shop ${bid} — delete the coupon sale's other line`, a, bid, numberOf(s4), 1, 0, {}, { expect: fixed('R', `shop ${bid} coupon delete`) })
  }
}

// ══════════ R2) رفضٌ وتحقّقٌ وأدوارٌ وضريبةٌ وفترةٌ مقفلة وما لم يُنقل في المرتجع ══════════
if (want('R')) for (const bid of [1, 2]) {
  const j = cashier[bid]; const a = admin[bid]; const c = C[bid]; const other = bid === 1 ? 2 : 1
  const mk = async (name, items, extra = {}) => { const r = await sell('R', `shop ${bid} — ${name}`, j, { items, payment_method: 'نقدي', ...extra }); return okSale(r) ? numberOf(r) : null }
  const base = await mk('a sale kept for the refusal checks', [item(bid, 'ROSE', 4), item(bid, 'THIRD', 3)])
  if (base) {
    const it = await itemOf(bid, base, 0)
    const put = (jar, b, opts) => both('R', opts.name, setQty(jar, base, it.id, b, opts.page), { keep: 'none', expect: opts.expect ?? nothing('R') })
    const reject = (name, b) => put(a, b, { name: `shop ${bid} — ${name}`, expect: (r) => { nothing('R')(r); check('R', `shop ${bid} — ${name}: same failing fields`, JSON.stringify(r.lr.flash.errorKeys) === JSON.stringify(r.nr.flash.errorKeys) && r.lr.flash.errorKeys.length > 0, { lr: r.lr.flash, nr: r.nr.flash }) } })
    await reject('missing quantity', { reason: REASON })
    await reject('negative quantity', { quantity: -1, reason: REASON })
    await reject('quantity above 9999', { quantity: 10000, reason: REASON })
    await reject('fractional quantity', { quantity: 1.5, reason: REASON })
    await reject('non-numeric quantity', { quantity: 'abc', reason: REASON })
    await reject('missing reason', { quantity: 2 })
    await reject('reason too short', { quantity: 2, reason: 'ab' })
    await reject('reason too long', { quantity: 2, reason: 'س'.repeat(256) })
    await reject('reason not a string', { quantity: 2, reason: { x: 1 } })
    await reject('unknown settle', { quantity: 2, reason: REASON, settle: 'maybe' })
    await reject('settle collected without a method', { quantity: 2, reason: REASON, settle: 'collected' })
    await reject('pieces with an unknown key', { quantity: 2, reason: REASON, pieces: { extra: 1 } })
    await reject('pieces count too large', { quantity: 2, reason: REASON, pieces: { sellable: 100000 } })
    await put(a, { quantity: 2, reason: REASON }, { name: `shop ${bid} — without the CSRF token`, page: { noCsrf: true } })
    await put(a, { quantity: 2, reason: '  ' + REASON + '  ' }, { name: `shop ${bid} — a padded reason is trimmed`, expect: () => {} })
    await both('R', `shop ${bid} — an item that is not of this order is 404`, setQty(a, base, (await itemOf(bid, base, 0)).id + 9999999, { quantity: 1, reason: REASON }), { keep: 'none', expect: nothing('R') })
    await both('R', `shop ${bid} — an unknown order number is 404`, setQty(a, 'NO-SUCH-1', it.id, { quantity: 1, reason: REASON }), { keep: 'none', expect: nothing('R') })
    await both('R', `shop ${bid} — the other shop's owner gets 404`, setQty(admin[other], base, it.id, { quantity: 1, reason: REASON }), { keep: 'none', expect: nothing('R') })
    // الأدوار: صلاحية order.edit
    for (const who of bid === 1 ? ['admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'sales_a', 'inventory_a', 'delivery_a', 'manual_a', 'manualempty_a', 'bound_a', 'suspended_a', 'removed_a'] : ['admin_b', 'cashier_b']) {
      const jar = await login(who)
      await both('R', `shop ${bid} — role ${who} returns a line`, setQty(jar, base, it.id, { quantity: 3, reason: REASON }), { keep: 'none' })
    }
    // الحدّ الأعلى: ما لم يُنقل
    await both('N', `shop ${bid} — raising the quantity (not ported)`, setQty(a, base, it.id, { quantity: 9, reason: REASON }), { keep: 'none', notPorted: true })
    await both('N', `shop ${bid} — the till door of the same correction (not ported)`, (b) => page(b, a, 'PUT', `/pos/orders/${base}/items/${it.id}`, { quantity: 1, reason: REASON }, { referer: '/pos' }), { keep: 'none', notPorted: true })
    await q('update businesses set order_notes_and_edits_enabled = true where id = $1', [bid])
    await both('N', `shop ${bid} — the invoice-edits feature is on (settlement of the difference, not ported)`, setQty(a, base, it.id, { quantity: 2, reason: REASON, settle: 'refunded', payment_method: 'نقدي' }), { keep: 'none', notPorted: true })
    await q('update businesses set order_notes_and_edits_enabled = false where id = $1', [bid])
    await setting(bid, 'accounting_policy.loyalty_return_rules', '2026-01-01')
    await both('N', `shop ${bid} — loyalty return rules on (not ported)`, setQty(a, base, it.id, { quantity: 2, reason: REASON }), { keep: 'none', notPorted: true })
    await setting(bid, 'accounting_policy.loyalty_return_rules', null)
    await q('update orders set balance_due = 1 where business_id = $1 and number = $2', [bid, base])
    await both('N', `shop ${bid} — an order with a balance due (not ported)`, setQty(a, base, it.id, { quantity: 2, reason: REASON }), { keep: 'none', notPorted: true })
    await q('update orders set balance_due = 0 where business_id = $1 and number = $2', [bid, base])
    // يوم البيع والضريبة
    await q(`update orders set ordered_at = ordered_at - interval '1 day' where business_id = $1 and number = $2`, [bid, base])
    await both('R', `shop ${bid} — the day of the invoice has ended`, setQty(a, base, it.id, { quantity: 2, reason: REASON }), { keep: 'none', expect: refusedOn('R', `shop ${bid} not same day`, 'quantity') })
    await q(`update orders set ordered_at = ordered_at + interval '1 day' where business_id = $1 and number = $2`, [bid, base])
    await vat('inclusive')
    await both('R', `shop ${bid} — the tax setting changed since the sale`, setQty(a, base, it.id, { quantity: 2, reason: REASON }), { keep: 'none', expect: refusedOn('R', `shop ${bid} tax changed`, 'quantity') })
    await vat('exclusive')
    // الفترة المقفلة
    for (const [k, v, label] of [['books_closed_through', today, 'books closed through today'], ['books_closed_through', dayShift(1), 'books closed through tomorrow'], ['books_closed_through', dayShift(-1), 'books closed through yesterday'], ['vat_filed_through', today, 'VAT filed through today'], ['vat_filed_through', dayShift(-1), 'VAT filed through yesterday']]) {
      await setting(bid, k, v)
      await both('R', `shop ${bid} — a return with ${label}`, setQty(a, base, it.id, { quantity: 2, reason: REASON }), { keep: 'none', expect: (r) => { if (r.lr.flash.errorKeys.length) refusedOn('R', `shop ${bid} ${label}`, 'quantity')(r) } })
      await setting(bid, k, null)
    }
    await both('R', `shop ${bid} — the same return with nothing closed`, setQty(a, base, it.id, { quantity: 2, reason: REASON }), { expect: fixed('R', `shop ${bid} nothing closed`) })
  }
  // فاتورة عميل: لا تُعدَّل بنودها (إشعارٌ دائنٌ لا تعديل)، وبعد إلغاء الفاتورة يُصحَّح الطلب كغيره
  const cr = await mk('a credit sale with an invoice', [item(bid, 'ROSE', 3), item(bid, 'THIRD', 2)], { credit: true, customer_id: c.CREDIT.id })
  if (cr) {
    await edit('R', `shop ${bid} — a return on an order that has a customer invoice is refused`, a, bid, cr, 0, 1, {}, { keep: 'none', expect: refusedOn('R', `shop ${bid} billed`, 'quantity') })
    await edit('R', `shop ${bid} — billed order and an unchanged quantity: the invoice refusal comes first`, a, bid, cr, 0, 3, {}, { keep: 'none', expect: refusedOn('R', `shop ${bid} billed first`, 'quantity') })
    const inv = await invoiceByOrder(bid, cr)
    await q(`update customer_invoices set status = 'مسودة' where id = $1`, [inv.id])
    await edit('R', `shop ${bid} — a return on an order whose invoice is a draft (compared)`, a, bid, cr, 0, 1, {}, { keep: 'none' })
    await q(`update customer_invoices set status = 'ملغاة' where id = $1`, [inv.id])
    await edit('R', `shop ${bid} — a return once the invoice is cancelled (receivable side)`, a, bid, cr, 0, 1, {}, { keep: 'none', expect: fixed('R', `shop ${bid} cancelled invoice`) })
    await q(`update customer_invoices set status = 'صادرة' where id = $1`, [inv.id])
  }
  // وسيلة بطاقة وتحويل، وخصم نسبة، وبند بالبيسة
  for (const method of ['بطاقة', 'تحويل بنكي']) {
    const n = await mk(`a ${method} sale`, [item(bid, 'BAISA', 9), item(bid, 'ROSE', 2)], { payment_method: method })
    if (n) await edit('R', `shop ${bid} — a return on a ${method} sale`, a, bid, n, 0, 4, {}, { expect: fixed('R', `shop ${bid} ${method}`) })
  }
  await trialOk('R', `shop ${bid} after the returns`, bid)
}
for (const mode of ['off', 'inclusive', 'exclusive-7.5', 'inclusive-7.5']) if (want('R')) {
  await vat(mode)
  for (const bid of [1, 2]) {
    const n = await (async () => { const r = await sell('R', `shop ${bid} — vat ${mode}: a sale`, cashier[bid], { items: [item(bid, 'ROSE', 4), item(bid, 'THIRD', 3), item(bid, 'DISC', 2), item(bid, 'BAISA', 7)], payment_method: 'نقدي', customer_id: C[bid].POINTS.id, coupon_code: 'T3PCT33' }); return okSale(r) ? numberOf(r) : null })()
    if (n) {
      await edit('R', `shop ${bid} — vat ${mode}: return one`, admin[bid], bid, n, 0, 3, {}, { expect: fixed('R', `shop ${bid} vat ${mode} one`) })
      await edit('R', `shop ${bid} — vat ${mode}: return of the odd baisa line`, admin[bid], bid, n, 3, 2, {}, { expect: fixed('R', `shop ${bid} vat ${mode} baisa`) })
      await edit('R', `shop ${bid} — vat ${mode}: delete a line`, admin[bid], bid, n, 2, 0, {}, { expect: fixed('R', `shop ${bid} vat ${mode} delete`) })
    }
  }
}
await vat('exclusive')

// ══════════ C) إلغاء البيعة الآجلة بفاتورة عميل ══════════
if (want('C')) for (const bid of [1, 2]) {
  const j = cashier[bid]; const a = admin[bid]; const c = C[bid]
  const credit = async (name, items, extra = {}) => { const r = await sell('C', `shop ${bid} — ${name}`, j, { items, payment_method: 'نقدي', credit: true, customer_id: c.CREDIT.id, ...extra }); return { r, n: numberOf(r), inv: okSale(r) ? await invoiceByOrder(bid, numberOf(r)) : null } }
  const done = (name) => ({ lr, nr }) => check('C', name + ' — cancelled with a success toast', lr.status === 303 && nr.status === 303 && lr.flash.toast?.type === 'success', { lr: lr.flash, nr: nr.flash })
  // بلا تحصيل
  const s1 = await credit('credit sale, nothing collected', [item(bid, 'ROSE', 3), item(bid, 'THIRD', 2)])
  if (s1.inv) {
    await both('C', `shop ${bid} — cancel a credit sale with an invoice, no collection`, cancel(a, s1.n), { expect: async (r) => {
      done(`shop ${bid} no collection`)(r)
      check('C', `shop ${bid} — a credit note was issued for the whole order`, (r.nch.customer_credit_notes?.added ?? []).length === 1 && (r.nch.journal_entries?.added ?? []).length === 2, r.nch.customer_credit_notes)
    } })
    await both('C', `shop ${bid} — cancelling again writes nothing`, cancel(a, s1.n), { keep: 'none' })
  }
  // تحصيل جزئيّ ثمّ إلغاء
  const s2 = await credit('credit sale, part paid now', [item(bid, 'ROSE', 4), item(bid, 'DISC', 1)], { paid_now: 2 })
  if (s2.inv) await both('C', `shop ${bid} — cancel after a part payment at the till`, cancel(a, s2.n), { expect: done(`shop ${bid} part paid at till`) })
  // تحصيلٌ لاحق جزئيّ من شاشة الذمم
  const s3 = await credit('credit sale, later part collection', [item(bid, 'ROSE', 5)])
  if (s3.inv) {
    await both('C', `shop ${bid} — a later part collection`, pay(a, { customer_id: s3.inv.customer_id, customer_invoice_id: s3.inv.id, amount: 3, method: 'نقدي', request_key: key('c') }))
    await both('C', `shop ${bid} — cancel after a later part collection (customer keeps a credit)`, cancel(a, s3.n), { expect: done(`shop ${bid} later part`) })
    await both('C', `shop ${bid} — collecting on the invoice of a cancelled order`, pay(a, { customer_id: s3.inv.customer_id, customer_invoice_id: s3.inv.id, amount: 0.5, method: 'نقدي', request_key: key('c') }), { keep: 'none' })
  }
  // تحصيلٌ كامل ثمّ إلغاء
  const s4 = await credit('credit sale, fully collected', [item(bid, 'ROSE', 2), item(bid, 'BAISA', 3)])
  if (s4.inv) {
    await both('C', `shop ${bid} — a full collection`, pay(a, { customer_id: s4.inv.customer_id, customer_invoice_id: s4.inv.id, amount: Number(s4.inv.total), method: 'بطاقة', request_key: key('c') }))
    await both('C', `shop ${bid} — cancel after a full collection`, cancel(a, s4.n), { expect: done(`shop ${bid} fully collected`) })
  }
  // دفعٌ على حساب العميل ثمّ إلغاء، وكوبون، وفاتورة بأجلٍ وتاريخ
  const s5 = await credit('credit sale with a coupon', [item(bid, 'ROSE', 3), item(bid, 'THIRD', 2)], { coupon_code: 'T3PCT33', due_at: dayShift(10) })
  if (s5.inv) await both('C', `shop ${bid} — cancel a credit sale that used a coupon`, cancel(a, s5.n), { expect: done(`shop ${bid} coupon`) })
  // عميل النقاط: مكتسبة
  const s6 = await sell('C', `shop ${bid} — a credit sale for the points customer`, j, { items: [item(bid, 'THIRD', 4), item(bid, 'TEN', 1)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id })
  if (okSale(s6)) await both('C', `shop ${bid} — cancel a credit sale: earned points go back`, cancel(a, numberOf(s6)), { expect: done(`shop ${bid} points`) })
  // أدوار وعزل
  const s7 = await credit('credit sale kept for the role checks', [item(bid, 'ROSE', 1)])
  if (s7.inv) {
    for (const who of bid === 1 ? ['manager_a', 'accountant_a', 'cashier_a', 'sales_a'] : ['cashier_b']) await both('C', `shop ${bid} — ${who} cannot cancel an invoiced order`, cancel(await login(who), s7.n), { keep: 'none', expect: nothing('C') })
    const other = bid === 1 ? 2 : 1
    await both('C', `shop ${bid} — the other shop's owner gets 404 for an invoiced order`, cancel(admin[other], s7.n), { keep: 'none', expect: nothing('C') })
    // الفاتورة التي لم يبقَ منها ما يغطي الطلب → رفضٌ برسالة
    await q('update customer_invoices set total = total - 1 where id = $1', [s7.inv.id])
    await both('C', `shop ${bid} — the invoice cannot cover the order: refused with a message`, cancel(a, s7.n), { keep: 'none', expect: (r) => { nothing('C')(r); check('C', `shop ${bid} — danger toast and an error on «order»`, r.lr.flash.toast?.type === 'danger' && r.nr.flash.toast?.type === 'danger' && r.lr.flash.errorKeys.join() === 'order', { lr: r.lr.flash, nr: r.nr.flash }) } })
    await q('update customer_invoices set total = total + 1 where id = $1', [s7.inv.id])
    await q('update customer_invoices set tax_total = tax_total - 0.5 where id = $1', [s7.inv.id])
    await both('C', `shop ${bid} — the invoice tax cannot cover the order tax`, cancel(a, s7.n), { keep: 'none', expect: nothing('C') })
    await q('update customer_invoices set tax_total = tax_total + 0.5 where id = $1', [s7.inv.id])
    // ما لم يُنقل: فاتورةٌ عليها إشعارٌ دائن، أو نقاطٌ مستبدَلة، أو قواعد نقاط الإرجاع
    await q(`insert into customer_credit_notes (business_id, customer_invoice_id, number, amount, tax_amount, issued_at, source, created_at, updated_at) values ($1,$2,'CN-900001',0.1,0,now(),'يدوي',now(),now())`, [bid, s7.inv.id])
    await both('N', `shop ${bid} — cancelling an invoiced order whose invoice carries a credit note (not ported)`, cancel(a, s7.n), { keep: 'none', notPorted: true })
    await q(`delete from customer_credit_notes where number = 'CN-900001' and business_id = $1`, [bid])
    await q('update customer_invoices set loyalty_points = 10 where id = $1', [s7.inv.id])
    await both('N', `shop ${bid} — cancelling an invoiced order whose invoice carried redeemed points (not ported)`, cancel(a, s7.n), { keep: 'none', notPorted: true })
    await q('update customer_invoices set loyalty_points = 0 where id = $1', [s7.inv.id])
    await setting(bid, 'accounting_policy.loyalty_return_rules', '2026-01-01')
    await both('N', `shop ${bid} — cancelling an invoiced order with loyalty return rules on (not ported)`, cancel(a, s7.n), { keep: 'none', notPorted: true })
    await setting(bid, 'accounting_policy.loyalty_return_rules', null)
    await both('C', `shop ${bid} — finally the role-check order is cancelled`, cancel(a, s7.n), { expect: done(`shop ${bid} final`) })
  }
  // فاتورةٌ ملغاة لا تُسأل: طلبٌ على فاتورةٍ أُلغيت يُلغى كأيّ طلبٍ نقديّ
  const s8 = await credit('credit sale whose invoice is cancelled first', [item(bid, 'ROSE', 1)])
  if (s8.inv) {
    await q(`update customer_invoices set status = 'ملغاة' where id = $1`, [s8.inv.id])
    await both('C', `shop ${bid} — an order on a cancelled invoice is cancelled without a note`, cancel(a, s8.n), { keep: 'none' })
    await q(`update customer_invoices set status = 'صادرة' where id = $1`, [s8.inv.id])
  }
  await trialOk('C', `shop ${bid} after the credit-sale cancels`, bid)
  const rep = JSON.parse(reportNow())
  check('C', `shop ${bid} — the receivables reconciliation ties out`, rep[bid].reconcile.balanced === true, rep[bid].reconcile)
}

// ══════════ X) التزامن والتكرار والعزل: على كلٍّ من النظامين وعليهما معًا ══════════
const timing = {}
const stockOf = async (bid, sku) => Number((await q('select quantity::text from products where id = $1', [P[bid][sku]]))[0].quantity)
const live = async (bid, number) => Number((await q(`select count(*)::int n from journal_entries e join orders o on o.id = e.sourceable_id and e.sourceable_type = 'App\\Models\\Order' where o.business_id = $1 and o.number = $2 and e.reversed_at is null and e.reverses_id is null`, [bid, number]))[0].n)
const noServerError = (rs) => rs.every((r) => r.status < 500)
if (want('X')) for (const [label, bases] of [['both on AdonisJS', [N, N]], ['both on Laravel', [L, L]], ['one on each', [L, N]]]) for (const bid of [1, 2]) {
  console.error('race', label, bid)
  const what = `${label}, shop ${bid}`; const c = C[bid]
  const A = [await login(bid === 1 ? 'admin_a' : 'admin_b'), await login(bid === 1 ? 'admin_a' : 'admin_b')]
  const mkSale = async (name, items, extra = {}) => { const r = await sell('X', `${name} (${what})`, cashier[bid], { items, payment_method: 'نقدي', ...extra }); return okSale(r) ? numberOf(r) : null }
  const race = async (name, fns) => { const t = Date.now(); const rs = await Promise.all(fns.map((fn, i) => fn(bases[i]))); timing[`${name}, ${what}`] = Date.now() - t; return rs }
  // 1) تصحيحان لبندٍ واحد معًا بكمّيّتين مختلفتين: يقع واحدٌ فقط
  {
    const s0 = await stockOf(bid, 'ROSE')
    const n = await mkSale('race sale 1', [item(bid, 'ROSE', 4), item(bid, 'THIRD', 2)])
    if (n) {
      const it = await itemOf(bid, n, 0)
      const rs = await race('two returns of one line', [setQty(A[0], n, it.id, { quantity: 3, reason: REASON }), setQty(A[1], n, it.id, { quantity: 2, reason: REASON })])
      check('X', `two returns of one line, ${what} — no server error`, noServerError(rs), rs.map((r) => [r.status, r.flash.errorKeys]))
      const chain = await q('select qty_before, qty_after from order_edits where order_id = $1 order by id', [(await orderOf(bid, n)).id])
      const left = Number((await itemOf(bid, n, 0)).quantity)
      // كلّ تصحيحٍ يبني على ما تركه الذي قبله (لا يُكتب أحدٌ فوق ما لم يقرأه): سلسلة الكمّيّات متّصلة وتنتهي بما في البند
      check('X', `two returns of one line, ${what} — every correction builds on the one before it (no lost update)`, chain.length >= 1 && chain.length <= 2 && chain[0].qty_before === 4 && chain.every((e, i) => i === 0 || e.qty_before === chain[i - 1].qty_after) && chain[chain.length - 1].qty_after === left, { chain, left })
      check('X', `two returns of one line, ${what} — the shelf got back exactly what was returned`, (await stockOf(bid, 'ROSE')) - (s0 - 4) === 4 - left, { s0, now: await stockOf(bid, 'ROSE'), left })
      check('X', `two returns of one line, ${what} — the ledger holds one live pair of entries`, (await live(bid, n)) === 2, await live(bid, n))
      await trialOk('X', `two returns of one line, ${what}`, bid)
      // 2) الإرسال المزدوج للطلب نفسه
      const it2 = await itemOf(bid, n, 1); const same = { quantity: 1, reason: REASON }
      const ds = await race('double submit', [setQty(A[0], n, it2.id, same), setQty(A[1], n, it2.id, same)])
      const e2 = Number((await q(`select count(*)::int n from order_edits where order_id = $1 and order_item_id = $2`, [(await orderOf(bid, n)).id, it2.id]))[0].n)
      check('X', `double submit of the same return, ${what} — written once, no server error`, e2 === 1 && noServerError(ds), { e2, st: ds.map((r) => [r.status, r.flash.errorKeys]) })
      // 3) تصحيحٌ مع إلغاء الطلب معًا
      const cs = await race('return with cancel', [setQty(A[0], n, it.id, { quantity: 1, reason: REASON }), cancel(A[1], n)])
      check('X', `a return and a cancel together, ${what} — no server error`, noServerError(cs), cs.map((r) => [r.status, r.flash.errorKeys, r.flash.toast]))
      const st = (await orderOf(bid, n)).status
      check('X', `a return and a cancel together, ${what} — the order ends cancelled with the shelf whole again`, st === 'ملغي' && (await stockOf(bid, 'ROSE')) === s0 && (await live(bid, n)) === 0, { st, s0, now: await stockOf(bid, 'ROSE'), live: await live(bid, n) })
      await trialOk('X', `a return and a cancel together, ${what}`, bid)
    }
  }
  // 4) تصحيحان لبندين مختلفين من الفاتورة نفسها: يقعان معًا
  {
    const s0 = await stockOf(bid, 'ROSE'); const t0 = await stockOf(bid, 'THIRD')
    const n = await mkSale('race sale 2', [item(bid, 'ROSE', 5), item(bid, 'THIRD', 5)])
    if (n) {
      const i0 = await itemOf(bid, n, 0); const i1 = await itemOf(bid, n, 1)
      const rs = await race('two lines of one order', [setQty(A[0], n, i0.id, { quantity: 3, reason: REASON }), setQty(A[1], n, i1.id, { quantity: 2, reason: REASON })])
      const o = await orderOf(bid, n)
      const [x0, x1] = [Number((await itemOf(bid, n, 0)).quantity), Number((await itemOf(bid, n, 1)).quantity)]
      check('X', `two lines of one order together, ${what} — both are written from the true total`, noServerError(rs) && x0 === 3 && x1 === 2 && Math.abs(Number(o.total) - (3 * 2.5 + 2 * 0.333 + 0.001) ) < 5 && (await live(bid, n)) === 2, { rs: rs.map((r) => [r.status, r.flash.errorKeys]), x0, x1, total: o.total })
      check('X', `two lines of one order together, ${what} — the shelves took back 2 and 3`, (await stockOf(bid, 'ROSE')) === s0 - 3 && (await stockOf(bid, 'THIRD')) === t0 - 2, { s0, t0 })
      await trialOk('X', `two lines of one order together, ${what}`, bid)
    }
  }
  // 5) تصحيحٌ مع بيعٍ على الرفّ نفسه: لا جمود
  {
    const n = await mkSale('race sale 3', [item(bid, 'ROSE', 3), item(bid, 'TEN', 1)], { customer_id: c.POINTS.id })
    if (n) {
      const it = await itemOf(bid, n, 0)
      const rs = await race('return with a sale on the same shelf', [setQty(A[0], n, it.id, { quantity: 1, reason: REASON }), (b) => api(b, cashier[bid], 'POST', '/pos/checkout', { items: [item(bid, 'ROSE', 1), item(bid, 'TEN', 1)], payment_method: 'نقدي', customer_id: c.POINTS.id })])
      check('X', `a return with a sale on the same shelf, ${what} — both finish`, noServerError(rs) && rs[1].status === 200, rs.map((r) => [r.status, r.text.slice(0, 80)]))
      await trialOk('X', `a return with a sale on the same shelf, ${what}`, bid)
    }
  }
  // 6) إلغاء بيعةٍ آجلةٍ بفاتورة: إلغاءان معًا، وإلغاءٌ مع تحصيل
  {
    const mkCredit = async (name) => { const n = await mkSale(name, [item(bid, 'ROSE', 2), item(bid, 'THIRD', 1)], { credit: true, customer_id: c.CREDIT.id }); return n ? { n, inv: await invoiceByOrder(bid, n) } : null }
    const k1 = await mkCredit('race credit sale 1')
    if (k1) {
      const rs = await race('two cancels of an invoiced order', [cancel(A[0], k1.n), cancel(A[1], k1.n)])
      const notes = Number((await q('select count(*)::int n from customer_credit_notes where customer_invoice_id = $1', [k1.inv.id]))[0].n)
      check('X', `two cancels of an invoiced order, ${what} — one credit note and no server error`, notes === 1 && noServerError(rs), { notes, rs: rs.map((r) => [r.status, r.flash.errorKeys]) })
      await trialOk('X', `two cancels of an invoiced order, ${what}`, bid)
    }
    const k2 = await mkCredit('race credit sale 2')
    if (k2) {
      const left = Number(k2.inv.total)
      const rs = await race('cancel with a collection', [cancel(A[0], k2.n), pay(A[1], { customer_id: k2.inv.customer_id, customer_invoice_id: k2.inv.id, amount: left / 2, method: 'نقدي', request_key: key('x') })])
      check('X', `a cancel and a collection on the same invoice, ${what} — both finish without a server error`, noServerError(rs) && rs.every((r) => [302, 303].includes(r.status)), rs.map((r) => [r.status, r.flash.errorKeys, r.flash.toast]))
      check('X', `a cancel and a collection on the same invoice, ${what} — the order is cancelled once`, (await orderOf(bid, k2.n)).status === 'ملغي' && Number((await q('select count(*)::int n from customer_credit_notes where customer_invoice_id = $1', [k2.inv.id]))[0].n) === 1, null)
      await trialOk('X', `a cancel and a collection on the same invoice, ${what}`, bid)
    }
  }
}
if (want('X')) {
  const rep = JSON.parse(reportNow())
  for (const bid of [1, 2]) check('X', `after the races, shop ${bid}: the receivables reconciliation ties out`, rep[bid].reconcile.balanced === true, rep[bid].reconcile)
  console.error('timings', JSON.stringify(timing))
  check('X', 'timings recorded', true, timing)
}

finish(resolve(POC, 'results/t3d-results.json'), t0)
process.exit(0)
