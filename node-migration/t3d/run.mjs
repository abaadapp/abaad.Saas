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

finish(resolve(POC, 'results/t3d-results.json'), t0)
process.exit(0)
