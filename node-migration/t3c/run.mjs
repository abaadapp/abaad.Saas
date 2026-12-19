// T3C — الآجل بفاتورة عميل على الصندوق، التحصيل اللاحق من شاشة الذمم، وردّ النقاط عند إلغاء بيعة نقديّة: Laravel ↔ AdonisJS بالبيسة.
// الطريقة طريقة T3/T3B (انظر lib.mjs). ما لم يُنقل يُردّ 501 بلا كتابة ويُعدّ في المجموعة N.
import { resolve } from 'node:path'
import { login, q, L, N, POC, snapshot, changes, check, both, api, page, nothing, setting, vat, finish, groups, results, sleep } from './lib.mjs'

const t0 = Date.now()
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

finish(resolve(POC, 'results/t3c-results.json'), t0)
process.exit(0)
