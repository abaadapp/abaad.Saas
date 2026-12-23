/**
 * C5 — البيعُ الآجل: حدُّ الائتمان (CreditSales وReceivables)، وفاتورةُ العميل المولودة من الطلب (CustomerInvoices::fromOrder ثمّ issue)، وسندُ ما دُفع الآن
 * (CustomerPayments::record). المسودّةُ وحسابُ بنودها من C6. فاتورةٌ تغطّي طلبًا لا تُرحَّل ولا تمسّ مخزونًا: بيعتُها رُحّلت من قبل.
 */
import { ValidationException } from '../../core/validation/index.js'
import { day, now, parse, stamp } from '../../console/clock.js'
import { bankLeaf, post } from '../../console/support/ledger.js'
import { create } from '../../invoices/create.js'
import { nextNumber } from '../../invoices/kit.js'
import { OUTSTANDING_SQL } from '../../orders/support/invoice_sql.js'
import { filled, fl, r3 } from '../../reports/php.js'
import * as P from '../../settings/permissions.js'
import { float14 } from '../../t3/money.js'
import { NotPorted } from '../../t3/sale.js'
import { phpTrim } from '../../t5/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { view } from './custom.js'
import { json } from './json.js'
import { settingsOf, taxRate, vatOf } from './shop.js'
import type { Row, Work } from './work.js'

const text = (v: unknown) => json(v) // cast ‎array‎ في Eloquent: json_encode بلا رايات
const OPEN_STATUS = 'غير مدفوع'
/** Receivables::customerOutstanding */
async function outstanding(x: Work, bid: number, customerId: number): Promise<number> {
  const open = await x.q(`select ${OUTSTANDING_SQL} as owed from customer_invoices where business_id = $1 and status = 'صادرة' and customer_id = $2 order by due_at, id`, [bid, customerId])
  const invoices = open.map((r) => r3(Math.max(0, fl(r.owed)))).filter((v) => v > 0).reduce((s, v) => s + v, 0)
  const orders = await x.q(
    `select total from orders o where business_id = $1 and payment_status = $3 and customer_id = $2 and status != $4
        and not exists (select 1 from customer_invoice_orders l join customer_invoices i on i.id = l.customer_invoice_id where l.order_id = o.id and i.status != 'ملغاة') order by ordered_at, id`,
    [bid, customerId, OPEN_STATUS, C.CANCELLED]
  )
  const due = await x.one(`select sum(balance_due) as s from orders where business_id = $1 and payment_status != $3 and status != $4 and balance_due > 0 and customer_id = $2`, [bid, customerId, OPEN_STATUS, C.CANCELLED])
  return r3(invoices + r3(orders.reduce((s, o) => s + fl(o.total), 0) + r3(fl(due!.s))))
}
/** CreditSales::assertAllowed */
export async function assertAllowed(x: Work, c: Ctx, customer: Row | null, amount: number, reason: string | null): Promise<void> {
  const refuse = (key: string, msg: string) => ValidationException.withMessages({ [key]: msg }, c.locale)
  if (!customer) throw refuse('customer_id', c.t('اختر العميل لاستخدام البيع الآجل.'))
  if (!customer.allow_credit_sales) throw refuse('credit', c.t('البيع الآجل غير مفعّل لهذا العميل — يُفعَّل من صفحة العميل.'))
  if (amount <= 0 || customer.credit_limit === null) return
  const headroom = r3(fl(customer.credit_limit) - (await outstanding(x, c.bid, customer.id)))
  if (amount <= headroom) return
  const over = float14(r3(amount - headroom))
  const may = P.may(c.user, C.CREDIT_OVERRIDE)
  if (may && phpTrim(reason ?? '') !== '') return x.log('updated', `تجاوز حدَّ ائتمان «${customer.name}» بمقدار ${over} — ${reason}`, { subjectId: customer.id, subjectType: 'customer' })
  throw refuse('credit', c.t(may ? 'سيتجاوز العميل حدَّ الائتمان بمقدار :n — اكتب سببَ التجاوز للمتابعة.' : 'سيتجاوز العميل حدَّ الائتمان بمقدار :n — يلزم إذنُ صاحب المتجر.', { n: over }))
}

const limit = (s: string, n: number) => ([...s].length <= n ? s : [...s].slice(0, n).join('').replace(/[ \t\n\r\0\x0B]+$/, ''))
/** CustomerInvoices::orderItemLines — بندُ الطلب ومعه إضافاتُه: مسعَّرةً بنودًا، أو مجمَّلةً، أو مشمولة */
function invoiceLines(c: Ctx, it: Row, addons: Row[]): Row[] {
  const name = (it.name && it.name !== '0' ? it.name : 'بند') + (filled(it.variant_name) ? ' — ' + it.variant_name : '')
  const details: Row = {}
  const note = phpTrim(String(it.note ?? ''))
  if (note !== '') details.note = note
  if (it.product_id === null && it.custom_details !== null) {
    const options = view(c, JSON.parse(it.custom_details)).fields.map((f) => ({ label: f.label, value: f.values.filter((v) => phpTrim(v) !== '').join(' + '), internal: f.internal })).filter((o) => o.value !== '')
    if (options.length) details.options = options
  }
  const main: Row = {
    product_id: it.product_id, addon_id: it.product_id === null ? it.standalone_addon_id : null, order_item_id: it.id, description: name, quantity: fl(it.quantity), unit_price: fl(it.price),
    details: Object.keys(details).length ? details : null, group: 'oi' + it.id,
  }
  if (!addons.length) return [main]
  const charged = r3(fl(it.addons_total))
  const shown = r3(addons.reduce((s, a) => s + fl(a.total), 0))
  const names = addons.map((a) => (a.quantity > 1 ? `${a.name} ×${a.quantity}` : a.name)).join('، ')
  const parent = 'oi' + it.id
  if (charged > 0 && Math.abs(charged - shown) < 0.0005)
    return [main, ...addons.map((a) => ({ product_id: null, addon_id: a.addon_id, order_item_id: it.id, description: a.name, quantity: fl(a.quantity), unit_price: fl(a.unit_price), details: filled(a.name_en) ? { label_en: a.name_en } : null, parent }))]
  return [{ ...main, description: limit(`${name} (تشمل: ${names})`, 255) }]
}
/** عميلٌ له ورقةٌ عن كلّ بيعة: تُكتب مسودّةً من الطلب بأرقامه ثمّ تُصدر */
export async function invoiceFor(x: Work, c: Ctx, order: Row, customer: Row, dueAt: string | null, userId: number | null, snapshot: Row): Promise<number> {
  const items = await x.q('select * from order_items where order_id = $1 order by id', [order.id])
  const addons = await x.q('select * from order_item_addons where order_item_id = any($1)', [items.map((i) => i.id)])
  const taxes = new Map((await x.q('select id, tax from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, items.map((i) => i.product_id).filter(Boolean)])).map((p) => [p.id, p.tax]))
  const vat = await vatOf(c.bid, await settingsOf(c.bid))
  const lines = items.flatMap((it) => invoiceLines(c, it, addons.filter((a) => a.order_item_id === it.id)).map((l): Row => ({ ...l, tax_rate: taxRate(vat, taxes.get(it.product_id) ?? null) })))
  const gross = r3(lines.reduce((s, l) => s + l.unit_price * l.quantity, 0))
  const cut = r3(fl(order.discount))
  const shared = lines.map((l) => ({ ...l, discount: r3(cut * (gross > 0 ? r3(l.unit_price * l.quantity) / gross : 0)) }))
  const api = { c: { ...c, user: { ...c.user, id: userId } }, x, bid: c.bid, t: c.t, request: null, log: (action: string, d: string, id: number, type: string) => x.log(action, d, { subjectId: id, subjectType: type }) }
  const invoice = await create(api as any, customer, { due_at: dueAt, branch_id: order.branch_id, issued_at: order.ordered_at }, shared)
  await x.q('insert into customer_invoice_orders (customer_invoice_id, order_id) values ($1, $2)', [invoice.id, order.id])
  const casts = { subtotal: 'dec3', discount_total: 'dec3', tax_total: 'dec3', total: 'dec3' } as const
  await x.update('customer_invoices', invoice, { subtotal: r3(fl(order.subtotal) + fl(order.delivery_fee)), discount_total: cut, tax_total: r3(fl(order.tax)), total: r3(fl(order.total)) }, casts)
  // issue
  if (fl(invoice.total) <= 0) throw new Error('RuntimeException: ' + c.t('لا تُصدَر فاتورةٌ بلا مبلغ.')) // لا يلتقطها متحكّمُ الصندوق: 500 كما في Laravel
  await x.q('select id from customer_invoices where id = $1 for update', [invoice.id])
  await x.update('customer_invoices', invoice, { number: await nextNumber(x, c.bid, 'customer_invoices', 'CINV-'), status: 'صادرة', issued_by_at: stamp(), document_snapshot: text(snapshot) })
  await x.log('updated', `أصدر فاتورة عميل ${invoice.number} بمبلغ ${invoice.total}`, { subjectId: invoice.id, subjectType: 'customer_invoice' })
  return invoice.id
}

/** CustomerPayments::record لما قُبض مع البيعة الآجلة: على فاتورتها، أو رصيدًا غيرَ مخصَّصٍ لمن يُفوتَر شهريًّا */
export async function collect(x: Work, c: Ctx, customer: Row, amount: number, asked: string, invoiceId: number | null, userId: number | null): Promise<void> {
  const method = asked === C.PAY.TRANSFER ? 'تحويل' : ['نقدي', 'بطاقة', 'تحويل', 'شيك'].includes(asked) ? asked : 'نقدي'
  const side = method === 'نقدي' ? 'cash' : 'bank'
  const bank = side === 'bank' ? ((await x.one('select id from bank_accounts where business_id = $1 and active = true and is_primary = true limit 1', [c.bid]))?.id ?? null) : null
  await x.q('select id from businesses where id = $1 for update', [c.bid])
  const last = (await x.one(`select number from customer_payments where business_id = $1 and number like 'RCPT-%' order by id desc limit 1`, [c.bid]))?.number
  const payment = await x.insert('customer_payments', {
    business_id: c.bid, customer_id: customer.id, request_key: null, request_fingerprint: null, request_signature: null, number: 'RCPT-' + String((last ? Number.parseInt(last.slice(5), 10) || 0 : 0) + 1).padStart(6, '0'),
    amount, method, bank_account_id: bank, occurred_at: day(now()), external_reference: null, notes: null, created_by: userId, cheque_status: null, cheque_due_at: null,
  })
  // بلا فاتورةٍ معيّنة يُوزَّع على أقدم المفتوح (auto_allocate)
  const ids = invoiceId !== null ? [invoiceId] : (await x.q(`select id from customer_invoices where business_id = $1 and customer_id = $2 and status = 'صادرة' order by due_at, id`, [c.bid, customer.id])).map((r) => r.id as number)
  let left = amount
  for (const id of ids) {
    if (left <= 0) break
    await x.q('select id from customer_invoices where id = $1 for update', [id])
    const owed = r3(fl((await x.one(`select ${OUTSTANDING_SQL} as owed from customer_invoices where id = $1`, [id]))!.owed))
    const share = r3(Math.min(invoiceId !== null ? amount : owed, owed, left))
    if (share <= 0) continue
    await x.insert('customer_payment_allocations', { customer_payment_id: payment.id, customer_invoice_id: id, amount: share })
    left = r3(left - share)
  }
  // تجهيزُ ما بعد السداد (CustomerInvoicePreparations) لا يبلغه إلّا من يُفوتَر شهريًّا وله فاتورةٌ مفتوحةٌ عليها تجهيز
  if (invoiceId === null && (await x.one('select 1 from customer_payment_allocations a join customer_invoice_preparations p on p.customer_invoice_id = a.customer_invoice_id where a.customer_payment_id = $1 limit 1', [payment.id])))
    throw new NotPorted('CustomerInvoicePreparations: دفعةٌ مع بيعةٍ آجلة وُزّعت على فاتورةٍ عليها تجهيز')
  const entry = await post(x, {
    bid: c.bid, description: c.t('تحصيل ') + payment.number, lines: [{ account: side === 'bank' ? ((await bankLeaf(x, c.bid, bank)) ?? 'bank') : 'cash', debit: amount }, { account: 'receivable', credit: amount }],
    date: parse(payment.occurred_at), source: C.COLLECTION_SOURCE, branchId: null, userId, from: { type: 'App\\Models\\CustomerPayment', id: payment.id, business_id: c.bid },
  })
  await incomeRow(x, c, payment, customer, Number(entry.id))
  await x.log('created', `سجّل تحصيلًا ${payment.number} من ${customer.name} بمبلغ ${float14(amount)}`, { subjectId: payment.id, subjectType: 'customer_payment' })
}
/** CollectionRows::record — دخلٌ في «الحركات» لما سُدّد من فواتيرَ لم تُولد من طلب (وما وُلد منه دخل ببيعته). نظيرُ incomeRow في invoices/payments.ts (C6) */
async function incomeRow(x: Work, c: Ctx, payment: Row, customer: Row, entryId: number): Promise<void> {
  const direct = await x.q(
    `select a.amount, i.number from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id
      where a.customer_payment_id = $1 and i.business_id = $2 and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id) order by i.id`, [payment.id, c.bid])
  const amount = r3(Math.min(direct.reduce((s, r) => s + fl(r.amount), 0), fl(payment.amount)))
  if (amount <= 0) return
  const numbers = [...new Set(direct.map((r) => r.number).filter(filled))].join('، ')
  await x.insert('transactions', {
    business_id: c.bid, customer_payment_id: payment.id, reference: payment.number, description: [...`${c.t('تحصيل فاتورة')} ${numbers}${customer.name ? ' — ' + customer.name : ''}`].slice(0, 255).join(''), kind: 'customer_collection', type: 'دخل',
    method: payment.method === 'تحويل' ? C.PAY.TRANSFER : payment.method, bank_account_id: payment.bank_account_id, amount, tax_amount: 0, employee_name: c.user.name, occurred_at: stamp(), journal_entry_id: entryId,
  })
}
