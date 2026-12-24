/** C7 — فاتورةٌ واحدةٌ لطلباتٍ آجلة: ReceivablesController::bill وCustomerInvoices::consolidate/orderItemLines وInvoiceLineDetails::fromOrderItem.
 *  المسودّةُ والإصدارُ والرفُّ من C6، والطلبُ المخصَّص من C8. القيدُ وُلد مع كلّ طلبٍ عند بيعه، فلا قيدَ مع الفاتورة */
import * as rules from '../core/validation/generated/admin_receivables_controller.js'
import { strLimit } from '../console/support/str.js'
import { action, guarded, key, Missing, num, Refused, round3, type Api, type Row } from '../invoices/kit.js'
import { create } from '../invoices/create.js'
import { issue } from '../invoices/issue.js'
import type { Line } from '../invoices/lines.js'
import { lockShelves } from '../invoices/stock.js'
import { view } from '../orders/support/arrangement.js'
import type { Locale } from '../reports/php.js'
import { may } from '../settings/permissions.js'
import { Abort, routeUrl } from '../settings/http.js'
import { INVOICE_ISSUE } from './constants.js'

const filled = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== ''
/** InvoiceLineDetails::fromOrderItem — الملاحظةُ وخياراتُ الطلب المخصَّص */
function details(a: Api, i: Row): Row | null {
  const out: Row = {}
  const note = String(i.note ?? '').trim()
  if (note !== '') out.note = note
  const custom = typeof i.custom_details === 'string' ? JSON.parse(i.custom_details) : i.custom_details
  if (i.product_id === null && custom !== null && typeof custom === 'object') {
    const options = view(a.c.locale as Locale, custom)
      .fields.map((f) => ({ label: f.label, value: f.values.filter((v) => String(v).trim() !== '').join(' + '), internal: f.internal }))
      .filter((o) => o.value !== '')
    if (options.length) out.options = options
  }
  return Object.keys(out).length ? out : null
}
/** CustomerInvoices::orderItemLines — البندُ ثمّ إضافاتُه: كلٌّ بثمنه، أو سطرًا واحدًا حين لا تطابق لقطتُها ما حُصّل، أو في وصفه حين لم يُحصَّل لها شيء */
function linesOf(a: Api, i: Row, addons: Row[], suffix: string): Line[] {
  const name = (filled(i.name) && i.name !== '0' ? i.name : 'بند') + (filled(i.variant_name) ? ' — ' + i.variant_name : '')
  const main: Line = {
    product_id: i.product_id,
    addon_id: i.product_id === null ? i.standalone_addon_id : null,
    order_item_id: i.id,
    description: name + suffix,
    quantity: num(i.quantity),
    unit_price: num(i.price),
    details: details(a, i),
    group: 'oi' + i.id,
  }
  if (!addons.length) return [main]
  const charged = round3(num(i.addons_total))
  const snapshots = round3(addons.reduce((t, x) => t + num(x.total), 0))
  const times = (label: string, x: Row) => (x.quantity > 1 ? `${label} ×${x.quantity}` : label)
  const names = addons.map((x) => times(x.name, x)).join('، ')
  const child = { product_id: null, order_item_id: i.id, parent: 'oi' + i.id }
  if (charged > 0 && Math.abs(charged - snapshots) < 0.0005)
    return [
      main,
      ...addons.map((x) => ({ ...child, addon_id: x.addon_id, description: x.name + suffix, quantity: num(x.quantity), unit_price: num(x.unit_price), details: filled(x.name_en) ? { label_en: x.name_en } : null })),
    ]
  if (charged > 0) {
    const label = 'Add-ons: ' + addons.map((x) => times(x.name_en || x.name, x)).join(', ') + suffix
    return [
      main,
      {
        ...child,
        addon_id: null,
        description: strLimit(`إضافات: ${names}${suffix}`, 255, ''),
        details: addons.some((x) => filled(x.name_en)) ? { label_en: strLimit(label, 255, '') } : null,
        quantity: 1,
        unit_price: charged,
      },
    ]
  }
  return [{ ...main, description: strLimit(`${name} (تشمل: ${names})${suffix}`, 255, '') }]
}

async function consolidate(a: Api, customer: Row, ids: number[], data: Row): Promise<Row> {
  const { x, bid, t } = a
  return x.tx(async () => {
    const orders = await x.q('select * from orders where business_id = $1 and customer_id = $2 and id = any($3) order by ordered_at asc, id asc for update', [bid, customer.id, ids])
    if (!orders.length) throw new Refused(t('لا طلبات لفوترتها.'))
    for (const o of orders) {
      if (o.payment_status !== 'غير مدفوع') throw new Refused(t('الطلب :n مدفوعٌ — ولا يُفوتَر إلّا البيعُ الآجل.', { n: o.number }))
      if (await x.one(`select 1 from customer_invoice_orders l join customer_invoices i on i.id = l.customer_invoice_id where l.order_id = $1 and i.status != 'ملغاة' limit 1`, [o.id])) throw new Refused(t('الطلب :n مفوتَرٌ سلفًا.', { n: o.number }))
    }
    const items = await x.q('select * from order_items where order_id = any($1) order by id asc', [orders.map((o) => o.id)])
    const addons = await x.q('select * from order_item_addons where order_item_id = any($1) order by id asc', [items.map((i) => i.id)])
    const lines = orders.flatMap((o) => items.filter((i) => i.order_id === o.id).flatMap((i) => linesOf(a, i, addons.filter((d) => d.order_item_id === i.id), ' — ' + o.number)))
    await lockShelves(x, bid, lines.map((l) => l.product_id))
    await x.q('select id from businesses where id = $1 for update', [bid])
    const invoice = await create(a, customer, data, lines)
    for (const o of orders) await x.q('insert into customer_invoice_orders (customer_invoice_id, order_id) values ($1, $2)', [invoice.id, o.id])
    // أرقامُ الفاتورة أرقامُ طلباتها كما بيعت، لا ما تحسبه البنود
    const sum = (of: (o: Row) => number) => round3(orders.reduce((s, o) => s + of(o), 0))
    await x.update('customer_invoices', invoice, {
      subtotal: sum((o) => num(o.subtotal) + num(o.delivery_fee)),
      discount_total: sum((o) => num(o.discount)),
      tax_total: sum((o) => num(o.tax)),
      total: sum((o) => num(o.total)),
    })
    return issue(a, invoice.id)
  })
}
export const bill = action(async (a) => {
  if (!may(a.c.user, INVOICE_ISSUE)) throw new Abort(403)
  const data = await a.request.validateSet(rules.bill())
  const customer = await a.x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null limit 1', [a.bid, key(a.c.http.params.customer)])
  if (!customer) throw new Missing('Customer')
  const ids = Object.values(data.order_ids as Row)
  return guarded(a.t, 'order_ids', async () => {
    const i = await consolidate(a, customer, ids.map(num), data)
    const number = (await a.x.one('select number from customer_invoices where id = $1', [i.id]))!.number
    return { to: routeUrl('admin.customerInvoices.show', { id: i.id }), toast: { msg: a.t('صدرت الفاتورة :n على :c طلبات', { n: number, c: ids.length }), type: 'success' } }
  })
})
