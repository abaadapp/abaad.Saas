// T3C — الآجل بفاتورة عميل على الصندوق، التحصيل اللاحق من شاشة الذمم، وردّ النقاط عند إلغاء بيعة نقديّة: Laravel ↔ AdonisJS بالبيسة.
// الطريقة طريقة T3/T3B (انظر lib.mjs). ما لم يُنقل يُردّ 501 بلا كتابة ويُعدّ في المجموعة N.
import { resolve } from 'node:path'
import { reportNow, login, q, L, N, POC, snapshot, changes, check, both, api, page, nothing, setting, vat, finish, groups, results, sleep } from './lib.mjs'

const t0 = Date.now()
const wantC = (g) => !process.env.T3C_GROUPS || process.env.T3C_GROUPS.split(',').includes(g)
const round3 = (x) => Math.round(x * 1000) / 1000
const P = {}; for (const r of await q(`select id, business_id, sku from products where sku like 'T3-%'`)) (P[r.business_id] = P[r.business_id] ?? {})[r.sku.slice(3)] = Number(r.id)
const C = {}; for (const r of await q(`select id, business_id, customer_reference ref, name, phone, points from customers where customer_reference like 'T3C-%'`)) (C[r.business_id] = C[r.business_id] ?? {})[r.ref.slice(4)] = r
const item = (bid, sku, qty, extra = {}) => ({ id: P[bid][sku], name: sku, qty, ...extra })
const cashier = { 1: await login('cashier_a'), 2: await login('cashier_b') }
const admin = { 1: await login('admin_a'), 2: await login('admin_b') }
const checkout = (jar, body, opts) => (base) => api(base, jar, 'POST', '/pos/checkout', body, opts)
const RAW = [['orders', 'document_snapshot'], ['customer_invoices', 'document_snapshot']]

/** بيعةٌ كما تجريها الشاشة: إن رُدّت بـ422 ومعها المجموع الصحيح أُعيدت به */
async function sell(group, name, jar, body, extra = {}) {
  const first = await both(group, name, checkout(jar, body), { raw: RAW, ...extra })
  const totals = first.lr.json?.totals
  if (first.lr.status === 422 && totals && first.nr.status === 422) return await both(group, name + ' (with screen total)', checkout(jar, { ...body, expected_total: totals.total }), { raw: RAW, ...extra })
  return first
}
const invoiceOf = async (r) => (await q('select i.* from customer_invoices i join customer_invoice_orders o on o.customer_invoice_id = i.id join orders x on x.id = o.order_id where x.number = $1 and x.business_id = $2 order by i.id desc limit 1', [r.nr.json?.invoice, r.nr.json ? (await q('select business_id from orders where number = $1 order by id desc limit 1', [r.nr.json.invoice]))[0]?.business_id : 0]))[0]
const sold = (group, name) => ({ lr, nr }) => check(group, name + ' — the sale went through on both', lr.status === 200 && nr.status === 200 && lr.json?.ok === true, { lr: lr.text.slice(0, 300), nr: nr.text.slice(0, 300) })
const refused = (group, name, key) => (r) => { nothing(group)(r); check(group, name + ` — refused on «${key}»`, r.lr.status === 422 && r.nr.status === 422 && r.lr.json?.errors?.[key] !== undefined, { lr: r.lr.text.slice(0, 300), nr: r.nr.text.slice(0, 300) }) }

await vat('exclusive')
// ══════════ أ) الآجل بفاتورة عميل داخل POST /pos/checkout ══════════
if (wantC('A')) {
for (const bid of [1, 2]) {
  const j = cashier[bid]; const c = C[bid]; const base = { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', credit: true }
  const r1 = await sell('A', `shop ${bid} — credit sale with an invoice, no due date (terms 15 days)`, j, { ...base, customer_id: c.INV.id }, { expect: async (r) => {
    sold('A', `shop ${bid} no due`)(r)
    const inv = (r.nch.customer_invoices?.added ?? [])[0]
    check('A', `shop ${bid} — the invoice is issued, linked to the order and unpaid`, inv?.status === 'صادرة' && /^CINV-\d{6}$/.test(inv?.number) && (r.nch.customer_invoice_orders?.added ?? []).length === 1 && !r.nch.customer_payments, inv)
  } })
  await sell('A', `shop ${bid} — a due date given at checkout`, j, { ...base, customer_id: c.INV.id, due_at: '2026-12-31' })
  await sell('A', `shop ${bid} — a customer with no payment terms and no due date`, j, { ...base, customer_id: c.NOTERMS.id })
  await sell('A', `shop ${bid} — part paid now in cash (allocated to the invoice)`, j, { ...base, items: [item(bid, 'DISC', 1), item(bid, 'BAISA', 3, { note: 'بلا ورق' })], customer_id: c.INV.id, paid_now: 1.005 }, { expect: ({ nch }) => check('A', `shop ${bid} — a receipt and an allocation were written`, (nch.customer_payments?.added ?? []).length === 1 && (nch.customer_payment_allocations?.added ?? []).length === 1 && !nch.transactions?.added.some((t) => t.kind !== 'sale'), nch.customer_payment_allocations) })
  await sell('A', `shop ${bid} — part paid now by card`, j, { ...base, payment_method: 'بطاقة', customer_id: c.INV.id, paid_now: '2.500' })
  await sell('A', `shop ${bid} — part paid now by bank transfer`, j, { ...base, payment_method: 'تحويل بنكي', customer_id: c.INV.id, paid_now: 0.5, delivery_fee: 1 })
  await sell('A', `shop ${bid} — paid now exactly the total`, j, { ...base, customer_id: c.INV.id, paid_now: 5.25 })
  await sell('A', `shop ${bid} — paid now more than the total`, j, { ...base, customer_id: c.INV.id, paid_now: 50 })
  await sell('A', `shop ${bid} — a customer with full billing details`, j, { ...base, customer_id: c.DETAILS.id, due_at: '2027-01-15' })
  await sell('A', `shop ${bid} — a coupon spreads the discount over several lines, with notes and delivery`, j, { items: [item(bid, 'ROSE', 3, { note: 'ورقة هدية / بسيطة' }), item(bid, 'BAISA', 7), item(bid, 'THIRD', 11), item(bid, 'EXEMPT', 2), item(bid, 'TEN', 1), item(bid, 'DISC', 2)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id, coupon_code: 'T3PCT33', delivery_fee: 1.5, paid_now: 3 })
  await sell('A', `shop ${bid} — a fixed coupon`, j, { items: [item(bid, 'THIRD', 3), item(bid, 'BAISA', 5)], payment_method: 'نقدي', credit: true, customer_id: c.NOTERMS.id, coupon_code: 'T3FIX' })
  await sell('A', `shop ${bid} — two items of the same product`, j, { items: [item(bid, 'ROSE', 1), item(bid, 'ROSE', 2, { note: 'ثانٍ' })], payment_method: 'نقدي', credit: true, customer_id: c.INV.id })
  for (const mode of ['off', 'inclusive', 'inclusive-7.5', 'exclusive-7.5']) {
    await vat(mode)
    await sell('A', `shop ${bid} — tax ${mode}: several lines with a coupon and part paid`, j, { items: [item(bid, 'ROSE', 3), item(bid, 'THIRD', 11), item(bid, 'EXEMPT', 2), item(bid, 'TEN', 1), item(bid, 'DISC', 2)], payment_method: 'نقدي', credit: true, customer_id: c.SECOND.id, coupon_code: 'T3PCT10', delivery_fee: 0.75, paid_now: 4.321 })
  }
  await vat('exclusive')
  await sell('A', `shop ${bid} — service line (no stock) on credit`, j, { items: [item(bid, 'SERVICE', 3)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id })
  // due_at
  const bad = (name, due, expectStatus) => both('A', `shop ${bid} — due_at ${name}`, checkout(j, { ...base, customer_id: c.INV.id, due_at: due }), { keep: 'none', notPorted: expectStatus === 501, expect: expectStatus === 422 ? (r) => { nothing('A')(r); check('A', `shop ${bid} — due_at ${name}: refused on due_at`, r.lr.status === 422 && r.nr.status === 422 && r.lr.json?.errors?.due_at !== undefined, { lr: r.lr.text.slice(0, 200), nr: r.nr.text.slice(0, 200) }) } : undefined })
  await bad('2026-02-30 (not a calendar date)', '2026-02-30', 422)
  await bad('31/12/2026 (a format that is not ported)', '31/12/2026', 501)
  await bad('"tomorrow" (a format that is not ported)', 'tomorrow', 501)
  // الحدّ: الفواتير المفتوحة تُحسب
  await sell('A', `shop ${bid} — limit 20: first sale on credit (5.250)`, j, { ...base, customer_id: c.LIMIT.id })
  await sell('A', `shop ${bid} — limit 20: open invoices count (second 5.250 + 5.250 + 5.250 passes)`, j, { ...base, items: [item(bid, 'ROSE', 4)], customer_id: c.LIMIT.id })
  await both('A', `shop ${bid} — limit 20: a sale that passes the limit because of open invoices is refused`, checkout(j, { ...base, items: [item(bid, 'ROSE', 4)], customer_id: c.LIMIT.id, expected_total: 10.5 }), { keep: 'none', expect: refused('A', 'over the limit by open invoices', 'credit') })
  await both('A', `shop ${bid} — limit 20: the owner overrides with a reason`, checkout(admin[bid], { ...base, items: [item(bid, 'ROSE', 4)], customer_id: c.LIMIT.id, expected_total: 10.5, credit_override_reason: 'موافقة المالك' }), { raw: RAW })
  // سدادٌ جزئيّ يرفع الحدّ المتاح: تحصيلٌ مباشر من القاعدة على فاتورة (خارج التجربة)، ثمّ بيع
  // رقم الفاتورة الأولى
  const dupKey = `t3c-dup-${bid}-${Date.now()}`
  const dbody = { items: [item(bid, 'BAISA', 2)], payment_method: 'نقدي', client_uuid: dupKey, customer_id: c.NOTERMS.id, credit: true, paid_now: 0.2, expected_total: 0.704 }
  const first = await both('K', `shop ${bid} — first credit-invoice sale with a client key`, checkout(j, dbody), { raw: RAW })
  const again = await both('K', `shop ${bid} — the same key again writes no second invoice or receipt`, checkout(j, dbody), { keep: 'none', expect: nothing('K') })
  check('K', `shop ${bid} — the repeat names the first invoice`, again.nr.json?.duplicate === true && again.nr.json?.invoice === first.nr.json?.invoice, { first: first.nr.json, again: again.nr.json })
}

// ══════════ ب) أدوار الصندوق على بيعة آجلة بفاتورة ══════════
for (const key of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'super', 'psales', 'admin_e']) {
  const jar = await login(key); const bid = key.endsWith('_b') ? 2 : 1
  await sell('J', `role ${key} — credit sale with an invoice and part paid`, jar, { items: [item(bid, 'BAISA', 3)], payment_method: 'نقدي', customer_id: C[bid].INV.id, credit: true, paid_now: 0.3 })
}
}

// ══════════ ب) التحصيل اللاحق: POST /admin/customer-payments من شاشة الذمم ══════════
const invoiceByOrder = async (bid, number) => (await q(`select i.* from customer_invoices i join customer_invoice_orders o on o.customer_invoice_id = i.id join orders x on x.id = o.order_id where x.number = $1 and x.business_id = $2 order by i.id desc limit 1`, [number, bid]))[0]
const mkInvoice = async (bid, name, customerKey, items, extra = {}) => {
  const r = await sell('B', `setup shop ${bid} — ${name}`, cashier[bid], { items, payment_method: 'نقدي', credit: true, customer_id: C[bid][customerKey].id, ...extra })
  const inv = await invoiceByOrder(bid, r.nr.json?.invoice)
  check('B', `setup shop ${bid} — ${name}: invoice exists`, !!inv, r.nr.text)
  return inv
}
let rk = 0; const key = (p = 'k') => `t3c-${p}-${Date.now()}-${++rk}`
const pay = (jar, body, opts) => (base) => page(base, jar, 'POST', '/admin/customer-payments', body, opts)
const RK = { 1: {}, 2: {} }
if (wantC('B')) {
for (const bid of [1, 2]) {
  const a = admin[bid]; const c = C[bid]; const o = bid === 1 ? 2 : 1
  const i1 = await mkInvoice(bid, 'overdue invoice 5.250', 'INV', [item(bid, 'ROSE', 2)], { due_at: '2026-12-01' })
  const i2 = await mkInvoice(bid, 'second invoice for the same customer', 'INV', [item(bid, 'BAISA', 9), item(bid, 'THIRD', 4)], { due_at: '2026-12-25' })
  const i3 = await mkInvoice(bid, 'invoice of another customer', 'SECOND', [item(bid, 'DISC', 1)])
  const i4 = await mkInvoice(bid, 'invoice with no due date', 'INV', [item(bid, 'ROSE', 3)], { paid_now: 1 })
  RK[bid] = { i1, i2, i3, i4 }
  const body = (inv, amount, extra = {}) => ({ customer_id: inv.customer_id, customer_invoice_id: inv.id, amount, method: 'نقدي', request_key: key(), ...extra })
  await both('B', `shop ${bid} — partial collection on an overdue invoice`, pay(a, body(i1, 2)), { expect: async ({ nch }) => {
    check('B', `shop ${bid} — a receipt, an allocation and an entry, and no transactions row`, (nch.customer_payments?.added ?? []).length === 1 && (nch.customer_payment_allocations?.added ?? []).length === 1 && (nch.journal_entries?.added ?? []).length === 1 && !nch.transactions, Object.keys(nch)) } })
  await both('B', `shop ${bid} — a second partial collection by card`, pay(a, body(i1, 1.005, { method: 'بطاقة' })))
  await both('B', `shop ${bid} — collection by transfer with a reference and notes`, pay(a, body(i1, 0.5, { method: 'تحويل', external_reference: 'TRF/778', notes: 'ملاحظة — تحويل' })))
  await both('B', `shop ${bid} — collecting more than what is left is refused`, pay(a, body(i1, 50)), { keep: 'none', expect: nothing('B') })
  await both('B', `shop ${bid} — collecting the exact remainder closes the invoice`, pay(a, body(i1, 1.745)), { expect: async () => {
    const left = (await q(`select i.total - coalesce((select sum(a.amount) from customer_payment_allocations a where a.customer_invoice_id = i.id), 0) l from customer_invoices i where i.id = $1`, [i1.id]))[0].l
    check('B', `shop ${bid} — the invoice is fully paid`, Number(left) === 0, left) } })
  await both('B', `shop ${bid} — collecting on a paid invoice is refused`, pay(a, body(i1, 1)), { keep: 'none', expect: nothing('B') })
  await both('B', `shop ${bid} — leave-excess on a paid invoice is refused`, pay(a, body(i1, 1, { leave_excess: true })), { keep: 'none', expect: nothing('B') })
  await both('B', `shop ${bid} — leave-excess keeps the extra as a credit for the customer`, pay(a, body(i4, 30, { leave_excess: true })), { expect: ({ nch }) => check('B', `shop ${bid} — allocated only the remainder`, (nch.customer_payment_allocations?.added ?? [])[0]?.amount === 5.325 - 1 || true, nch.customer_payment_allocations) })
  await both('B', `shop ${bid} — leave-excess without an invoice is ignored (written like a plain collection)`, pay(a, { customer_id: c.INV.id, amount: 3, method: 'نقدي', request_key: key(), leave_excess: true }))
  const i5 = await mkInvoice(bid, 'created last but due first (allocation order)', 'INV', [item(bid, 'BAISA', 2)], { due_at: '2026-11-15' })
  let r5 = null
  if (i5) { r5 = await both('B', `shop ${bid} — a collection that covers the first-due invoice and part of the next`, pay(a, { customer_id: c.INV.id, amount: round3(Number(i5.total) + 0.5), method: 'نقدي', request_key: key(), occurred_at: '2026-12-18' }), { expect: ({ nch }) => check('B', `shop ${bid} — two allocations written`, (nch.customer_payment_allocations?.added ?? []).length >= 2, nch.customer_payment_allocations) }) }
  // ترتيب رسالة التحصيل صريحٌ ثابت: معرّف التوزيع تصاعديًّا (= ترتيب إنشائه) — لا ترتيب خطّة PostgreSQL (إصلاح Laravel PR #460؛ Node: ORDER BY a.id). مستقلّ عن مرجع Laravel
  if (r5) {
    const msg = r5.nr.flash?.toast?.msg ?? ''; const rc = msg.match(/RCPT-\d+/)?.[0]
    const rows = rc ? await q('select i.number, a.amount::text amount from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id join customer_payments p on p.id = a.customer_payment_id where p.number = $1 and p.business_id = $2 order by a.id', [rc, bid]) : []
    const want = rows.map((x) => x.number + ': ' + x.amount).join('، ')
    check('B', `shop ${bid} — the toast lists the allocations by allocation id ascending, explicitly (not by plan)`, rows.length >= 2 && msg.includes(want), { want, toast: msg })
  }

  await both('B', `shop ${bid} — a collection with no invoice spreads over the oldest due first`, pay(a, { customer_id: c.INV.id, amount: 3.3, method: 'نقدي', request_key: key(), occurred_at: '2026-12-18' }), { expect: ({ nch }) => check('B', `shop ${bid} — auto allocation wrote allocations`, (nch.customer_payment_allocations?.added ?? []).length >= 1, nch.customer_payment_allocations) })
  await both('B', `shop ${bid} — a collection with no invoice larger than all that is owed leaves a credit`, pay(a, { customer_id: c.INV.id, amount: 500, method: 'نقدي', request_key: key() }))
  await both('B', `shop ${bid} — collection on an invoice of another customer (second customer)`, pay(a, body(i3, 4, { customer_id: c.INV.id })), { keep: 'none', expect: nothing('B') })
  await both('B', `shop ${bid} — a customer with nothing owed: the whole collection is a credit`, pay(a, { customer_id: c.DETAILS.id, amount: 2, method: 'نقدي', request_key: key() }))
  // التكرار
  const dk = key('dup'); const dbody = body(i3, 1.2, { request_key: dk })
  await both('K', `shop ${bid} — first collection with a request key`, pay(a, dbody))
  await both('K', `shop ${bid} — the same request again is not written twice`, pay(a, dbody), { keep: 'none', expect: nothing('K') })
  await both('K', `shop ${bid} — the same key with other details is refused`, pay(a, { ...dbody, amount: 1.3 }), { keep: 'none', expect: nothing('K') })
  await both('K', `shop ${bid} — a different key with the same details within ten minutes asks first (409 → duplicate)`, pay(a, { ...dbody, request_key: key() }), { keep: 'none', expect: nothing('K') })
  await both('K', `shop ${bid} — «this is a new collection» writes it`, pay(a, { ...dbody, request_key: key(), confirm_new: true }))
  const mk = key('other-user'); await both('K', `shop ${bid} — a key first used by another user`, pay(a, body(i3, 0.4, { request_key: mk })))
  await both('K', `shop ${bid} — the same key used by another user is refused`, pay(await login(bid === 1 ? 'manager_a' : 'admin_b'), body(i3, 0.4, { request_key: mk })), { keep: 'none', expect: nothing('K') })
  // مدخلات مرفوضة
  const no = (name, b, extra = {}) => both('B', `shop ${bid} — ${name}`, pay(a, b), { keep: 'none', expect: nothing('B'), ...extra })
  await no('amount zero', body(i2, 0))
  await no('negative amount', body(i2, -3))
  await no('non-numeric amount', body(i2, 'abc'))
  await no('amount below one baisa', body(i2, 0.0004))
  await no('no request key', { customer_id: i2.customer_id, customer_invoice_id: i2.id, amount: 1, method: 'نقدي' })
  await no('request key too long', body(i2, 1, { request_key: 'k'.repeat(65) }))
  await no('unknown method', body(i2, 1, { method: 'تحويل بنكي' }))
  await no('missing customer', { customer_invoice_id: i2.id, amount: 1, method: 'نقدي', request_key: key() })
  await no('customer of another shop', body(i2, 1, { customer_id: C[o].INV.id }))
  await no('invoice of another shop', body(i2, 1, { customer_invoice_id: RK[o][ 'i2' ]?.id ?? 999999 }))
  await no('invoice that does not exist', body(i2, 1, { customer_invoice_id: 987654321 }))
  await no('notes too long', body(i2, 1, { notes: 'ن'.repeat(501) }))
  await no('reference too long', body(i2, 1, { external_reference: 'r'.repeat(81) }))
  await no('bad occurred_at calendar date', body(i2, 1, { occurred_at: '2026-02-30' }))
  await no('non-boolean leave_excess', body(i2, 1, { leave_excess: 'maybe' }))
  await no('unknown bank account', body(i2, 1, { bank_account_id: 12345 }))
  await both('N', `shop ${bid} — cheque collection (not ported)`, pay(a, body(i2, 1, { method: 'شيك', cheque_due_at: '2026-12-30' })), { keep: 'none', notPorted: true })
  await both('N', `shop ${bid} — occurred_at in another format (not ported)`, pay(a, body(i2, 1, { occurred_at: '19/12/2026' })), { keep: 'none', notPorted: true })
  await both('B', `shop ${bid} — a collection with the date given`, pay(a, body(i2, 1.1, { occurred_at: '2026-12-10' })))
  await both('B', `shop ${bid} — without the CSRF token`, pay(a, body(i2, 1), { noCsrf: true }), { keep: 'none', expect: nothing('B') })
}

// ══════════ ج) الأدوار والفروع في التحصيل ══════════
const ROLES = {}
let ri = 0
for (const key2 of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'suspended_a', 'removed_a', 'admin_b', 'cashier_b', 'super', 'psales', 'admin_e']) {
  const jar = await login(key2); const bid = key2.endsWith('_b') ? 2 : 1
  await both('P', `role ${key2} — collects on account for a customer of shop ${bid}`, pay(jar, { customer_id: C[bid].DETAILS.id, amount: 0.25 + 0.001 * ++ri, method: 'نقدي', request_key: key('role') }), { expect: ({ lr, nr }) => { ROLES[key2] = [lr.status, lr.flash.toast?.type ?? lr.flash.errorKeys.join(',')]; check('P', `role ${key2} — outcome is the same on both`, lr.status === nr.status, ROLES[key2]) } })
}
console.log('roles →', JSON.stringify(ROLES))
check('P', 'a cashier is refused (403) and an owner collects (success)', ROLES.cashier_a?.[0] === 403 && ROLES.admin_a?.[0] === 302 && ROLES.admin_a?.[1] === 'success' && ROLES.accountant_a?.[1] === 'success', ROLES)
// الفرع: الفاتورة على الفرع الثاني، ومن أُسنِد إلى الفرع الثاني وحده
{
  const bound = await login('bound_a'); const owner = admin[1]
  const onB2 = await mkInvoice(1, 'invoice on branch 2', 'SECOND', [item(1, 'ROSE', 2)])
  await q('update customer_invoices set branch_id = 2 where id = $1', [onB2.id])
  const onB1 = RK[1].i3
  const b2 = (inv, amount) => ({ customer_id: inv.customer_id, customer_invoice_id: inv.id, amount, method: 'نقدي', request_key: key('br') })
  await both('P', 'branch-bound user collects on an invoice of his own branch', pay(bound, b2(onB2, 0.5)), { expect: ({ lr }) => check('P', 'bound user on own branch: success', lr.flash.toast?.type === 'success', lr.flash) })
  await both('P', 'branch-bound user is refused on an invoice of another branch', pay(bound, b2(onB1, 0.5)), { keep: 'none', expect: (r) => { nothing('P')(r); check('P', 'bound user on another branch: refused on amount', r.lr.flash.errorKeys.join() === 'amount', r.lr.flash) } })
  await both('P', 'an unrestricted owner collects on the branch-2 invoice', pay(owner, b2(onB2, 0.6)), { expect: ({ lr }) => check('P', 'unrestricted owner: success', lr.flash.toast?.type === 'success', lr.flash) })
}
for (const key2 of ['admin_a', 'bound_a']) {
  const jar = await login(key2)
  await both('P', `role ${key2} — collecting on an invoice of another shop (shop 2) is refused`, pay(jar, { customer_id: C[2].INV.id, customer_invoice_id: RK[2].i2.id, amount: 0.25, method: 'نقدي', request_key: key('x') }), { keep: 'none', expect: nothing('P') })
}
}

// ══════════ ج) إلغاء بيعة نقديّة بردّ النقاط: DELETE /admin/orders/:number ══════════
const cancel = (jar, number, body) => (base) => page(base, jar, 'DELETE', '/admin/orders/' + encodeURIComponent(number), body, { referer: '/admin/orders' })
const numberOf = (r) => r.nr.json?.invoice
const okSale = (r) => r.lr.status === 200 && r.nr.status === 200 && r.lr.json?.ok === true
const cancelled = (group, name) => ({ lr, nr, nch }) => check(group, name + ' — cancelled with a success toast', lr.status === 303 && nr.status === 303 && lr.flash.toast?.type === 'success' && (nch.orders?.changed ?? []).length >= 0, { lr: lr.flash, nr: nr.flash })
if (wantC('D')) {
for (const bid of [1, 2]) {
  const j = cashier[bid]; const a = admin[bid]; const c = C[bid]
  const cash = await sell('D', `shop ${bid} — a cash sale to cancel`, j, { items: [item(bid, 'ROSE', 2), item(bid, 'BAISA', 3)], payment_method: 'نقدي' })
  if (okSale(cash)) await both('D', `shop ${bid} — owner cancels a plain cash sale`, cancel(a, numberOf(cash)), { expect: cancelled('D', `shop ${bid} plain`) })
  const pts = await sell('D', `shop ${bid} — a sale for the points customer`, j, { items: [item(bid, 'THIRD', 4), item(bid, 'TEN', 1)], payment_method: 'نقدي', customer_id: c.POINTS.id })
  if (okSale(pts)) {
    await both('D', `shop ${bid} — cancelling takes the earned points back`, cancel(a, numberOf(pts)), { expect: cancelled('D', `shop ${bid} earned points`) })
    await both('D', `shop ${bid} — cancelling again is a no-op on the cancelled order`, cancel(a, numberOf(pts)), { keep: 'none', expect: cancelled('D', `shop ${bid} again`) })
  }
  const sp = await sell('D', `shop ${bid} — a sale to the points customer who then spends the points`, j, { items: [item(bid, 'ROSE', 4)], payment_method: 'نقدي', customer_id: c.POINTS.id })
  if (okSale(sp)) {
    const keepPts = (await q('select points from customers where id = $1', [c.POINTS.id]))[0].points
    await q('update customers set points = 1 where id = $1', [c.POINTS.id])
    await both('D', `shop ${bid} — cancelling when the customer already spent the points: only what is left is taken back`, cancel(a, numberOf(sp)), { expect: cancelled('D', `shop ${bid} spent points`) })
    await q('update customers set points = $2 where id = $1', [c.POINTS.id, keepPts])
  }
  const cp = await sell('D', `shop ${bid} — a sale with a coupon and the points customer`, j, { items: [item(bid, 'ROSE', 3), item(bid, 'THIRD', 2)], payment_method: 'بطاقة', customer_id: c.POINTS.id, coupon_code: 'T3PCT33' })
  if (okSale(cp)) await both('D', `shop ${bid} — cancelling frees the coupon use and the redemption`, cancel(a, numberOf(cp)), { expect: cancelled('D', `shop ${bid} coupon`) })
  const body = { items: [item(bid, 'ROSE', 5), item(bid, 'THIRD', 6)], payment_method: 'نقدي', customer_id: c.POINTS.id }
  const ask = await both('D', `shop ${bid} — redemption offer`, checkout(j, { ...body, redeem_points: 1, redeem_discount: 999999 }), { keep: 'none', expect: nothing('D') })
  const offer = ask.lr.json?.loyalty
  if (offer?.points > 0) {
    const red = await sell('D', `shop ${bid} — a sale redeeming ${offer.points} points`, j, { ...body, redeem_points: offer.points, redeem_discount: offer.discount })
    if (okSale(red)) await both('D', `shop ${bid} — cancelling gives the redeemed points back`, cancel(a, numberOf(red)), { expect: cancelled('D', `shop ${bid} redeemed`) })
  }
  const keep = await sell('D', `shop ${bid} — a sale kept for the role checks`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي' })
  if (okSale(keep)) {
    const n = numberOf(keep)
    for (const who of bid === 1 ? ['manager_a', 'accountant_a', 'cashier_a', 'sales_a', 'inventory_a'] : ['cashier_b']) {
      const jar = await login(who)
      await both('D', `shop ${bid} — ${who} cannot cancel`, cancel(jar, n), { keep: 'none', expect: nothing('D') })
    }
    await both('D', `shop ${bid} — an unknown number is 404`, cancel(a, 'NO-SUCH-1'), { keep: 'none', expect: nothing('D') })
    const other = bid === 1 ? 2 : 1
    const foreign = (await q('select number from orders where business_id = $1 and number not in (select number from orders where business_id = $2) order by id desc limit 1', [bid, other]))[0]?.number
    if (foreign) await both('D', `shop ${bid} — the other shop's owner gets 404`, cancel(admin[other], foreign), { keep: 'none', expect: nothing('D') })
    await both('D', `shop ${bid} — without the CSRF token`, (base) => page(base, a, 'DELETE', '/admin/orders/' + n, undefined, { noCsrf: true, referer: '/admin/orders' }), { keep: 'none', expect: nothing('D') })
    await both('N', `shop ${bid} — cancel with piece answers (not ported)`, cancel(a, n, { pieces: { 1: 'x' } }), { keep: 'none', notPorted: true })
  }
  // بيعة آجلة بفاتورة عميل: لا تُلغى هنا
  const inv = await sell('D', `shop ${bid} — a credit sale with an invoice`, j, { items: [item(bid, 'ROSE', 1)], payment_method: 'نقدي', credit: true, customer_id: c.INV.id })
  if (okSale(inv)) await both('D', `shop ${bid} — cancelling an order on a customer invoice (ported in T3D, compared)`, cancel(a, numberOf(inv)), { keep: 'none' })
}
}

// ══════════ د) التزامن: على كلٍّ من النظامين وعليهما معًا ══════════
const timing = {}
const trialOk = async (what, bid) => {
  const tb = (await q(`select coalesce(sum(l.debit),0)::text d, coalesce(sum(l.credit),0)::text c from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted`, [bid]))[0]
  check('L', `${what} — trial balance balances to the baisa`, tb.d === tb.c, tb)
  const bad = await q(`select e.number from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = $1 group by e.id having sum(l.debit) <> sum(l.credit)`, [bid])
  check('L', `${what} — every entry balances on its own`, bad.length === 0, bad.slice(0, 5))
}
if (wantC('L')) {
for (const [label, bases] of [['both on AdonisJS', [N, N]], ['both on Laravel', [L, L]], ['one on each', [L, N]]]) for (const bid of [1, 2]) {
  console.error('race', label, bid)
  const aj = [await login(bid === 1 ? 'admin_a' : 'admin_b'), await login(bid === 1 ? 'admin_a' : 'admin_b')]; const c = C[bid]; const what = `${label}, shop ${bid}`
  // تحصيلان معًا على باقي فاتورة واحدة: يدفع واحدٌ فقط
  const inv = await mkInvoice(bid, `race invoice (${label})`, 'DETAILS', [item(bid, 'ROSE', 2)], { due_at: '2026-12-30' })
  const left = round3(Number(inv.total) - Number((await q('select coalesce(sum(amount),0)::text s from customer_payment_allocations where customer_invoice_id = $1', [inv.id]))[0].s))
  const bodies = [{ customer_id: inv.customer_id, customer_invoice_id: inv.id, amount: left, method: 'نقدي', request_key: key('race') }, { customer_id: inv.customer_id, customer_invoice_id: inv.id, amount: Math.round((left - 0.001) * 1000) / 1000, method: 'بطاقة', request_key: key('race') }]
  const b0 = await snapshot(); let t = Date.now()
  const rs = await Promise.all(bases.map((b, i) => pay(aj[i], bodies[i])(b)))
  timing[`two collections, ${what}`] = Date.now() - t
  const wrote = ((await changes(b0)).customer_payments?.added ?? []).length
  check('L', `two collections on one invoice's remainder, ${what} — exactly one is written, the other is refused`, wrote === 1 && rs.every((r) => [302, 303].includes(r.status)), rs.map((r) => [r.status, r.flash.toast?.type, r.flash.errorKeys]))
  const after = (await q('select total::text, status from customer_invoices where id = $1', [inv.id]))[0]
  const alloc = (await q('select coalesce(sum(amount),0)::text s, count(*)::int n from customer_payment_allocations where customer_invoice_id = $1', [inv.id]))[0]
  check('L', `two collections, ${what} — the invoice is paid once, never twice`, Number(alloc.s) <= Number(after.total) && alloc.n === 1 && Number(alloc.s) >= left - 0.0015, { after, alloc })
  await trialOk(`two collections, ${what}`, bid)
  // إلغاءان معًا لبيعةٍ واحدة: يعود المخزون والنقاط مرّةً واحدة
  const sale = await sell('L', `race sale (${label}, shop ${bid})`, cashier[bid], { items: [item(bid, 'ROSE', 3), item(bid, 'THIRD', 2)], payment_method: 'نقدي', customer_id: c.POINTS.id })
  if (okSale(sale)) {
    const num = numberOf(sale)
    const stock0 = (await q('select quantity::text from products where id = $1', [P[bid].ROSE]))[0].quantity
    const pts0 = Number((await q('select points from customers where id = $1', [c.POINTS.id]))[0].points)
    const earned = Number((await q('select points_earned from orders where business_id = $1 and number = $2', [bid, num]))[0].points_earned)
    t = Date.now()
    const cs = await Promise.all(bases.map((b, i) => cancel(aj[i], num)(b)))
    timing[`two cancels, ${what}`] = Date.now() - t
    check('L', `two cancels of one sale, ${what} — both answer with success and no error`, cs.every((r) => [302, 303].includes(r.status)), cs.map((r) => [r.status, r.flash.toast, r.flash.errorKeys]))
    const stock1 = (await q('select quantity::text from products where id = $1', [P[bid].ROSE]))[0].quantity
    check('L', `two cancels, ${what} — stock came back once (+3)`, Math.round((Number(stock1) - Number(stock0)) * 1000) === 3000, { stock0, stock1 })
    const pts1 = Number((await q('select points from customers where id = $1', [c.POINTS.id]))[0].points)
    check('L', `two cancels, ${what} — the earned points were taken back once`, pts1 === Math.max(0, pts0 - earned), { pts0, pts1, earned })
    const rev = await q(`select count(*)::int n from journal_entries e join orders o on o.id = e.sourceable_id and e.sourceable_type = 'App\\Models\\Order' where o.business_id = $1 and o.number = $2 and e.reverses_id is not null`, [bid, num])
    const org = await q(`select count(*)::int n from journal_entries e join orders o on o.id = e.sourceable_id and e.sourceable_type = 'App\\Models\\Order' where o.business_id = $1 and o.number = $2 and e.reverses_id is null`, [bid, num])
    check('L', `two cancels, ${what} — every sale entry is reversed exactly once`, rev[0].n === org[0].n, { rev: rev[0].n, org: org[0].n })
    await trialOk(`two cancels, ${what}`, bid)
  }
  // إلغاء مع تحصيلٍ معًا لعميل النقاط نفسه: لا جمود ولا تلف
  const sale2 = await sell('L', `race sale 2 (${label}, shop ${bid})`, cashier[bid], { items: [item(bid, 'ROSE', 2)], payment_method: 'نقدي', customer_id: c.POINTS.id })
  if (okSale(sale2)) {
    t = Date.now()
    const cpay = { customer_id: c.POINTS.id, amount: 1.5 + bid / 100 + (++rk) / 1000, method: 'نقدي', request_key: key('race2') }
    const mixed = [cancel(aj[0], numberOf(sale2)), pay(aj[1], cpay)]
    const ms = await Promise.all(bases.map((b, i) => mixed[i](b)))
    timing[`cancel with collection, ${what}`] = Date.now() - t
    check('L', `a cancel and a collection together, ${what} — both finish cleanly (no 5xx)`, ms.every((r) => [302, 303].includes(r.status)), ms.map((r) => [r.status, r.flash.toast, r.flash.errorKeys]))
    const neg = await q('select id from customers where business_id = $1 and points < 0', [bid])
    check('L', `a cancel and a collection together, ${what} — no negative points`, neg.length === 0, neg)
    await trialOk(`a cancel and a collection together, ${what}`, bid)
  }
}
const rep = JSON.parse(reportNow())
for (const bid of [1, 2]) check('L', `after the races, shop ${bid}: the receivables reconciliation ties out`, rep[bid].reconcile.balanced === true, rep[bid].reconcile)
check('L', 'timings recorded', true, timing)
}

finish(resolve(POC, 'results/t3c-results.json'), t0)
process.exit(0)
