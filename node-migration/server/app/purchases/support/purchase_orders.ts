/** C11 — رقمُ أمر الشراء (PurchaseOrders::nextNumber) وأمرُ الشراء الذي يولد من سندٍ مخزونيّ (StockPurchases::create) */
import { round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { columnDate, float, int, key, lockShop, Refused, type Row, type Tx } from '../ctx.js'
import { chosen } from './bill_mode.js'
import { vatRate } from './settings.js'
import * as Invoices from './supplier_invoices.js'
import { compute, line } from './totals.js'

/** أعلى رقمٍ لا آخرُ رقم: الأوامرُ تُستورد بأرقامها */
export async function nextNumber(x: Tx): Promise<string> {
  return x.tx(async () => {
    await lockShop(x)
    const numbers = await x.q(`select number from purchase_orders where business_id = $1 and number like 'PO-%' order by id desc`, [x.bid])
    const highest = numbers.reduce((max, r) => Math.max(max, int(String(r.number).slice(3))), numbers.length ? -Infinity : 0)
    const last = numbers.length ? int(String(numbers[0].number).slice(3)) : 0
    return 'PO-' + String(Math.max(highest, last) + 1).padStart(6, '0')
  })
}

export type StockBill = Row & { items?: Row[] }
export async function createStockBill(x: Tx, d: StockBill): Promise<Row> {
  const refuse = (text: string): never => {
    throw new Refused(x.__(text))
  }
  return x.tx(async () => {
    await lockShop(x)
    if ((await chosen(x)) === null) refuse('اختر طريقة سندات الموردين من «إعدادات المشتريات» أوّلًا قبل تحديد طبيعة الشراء.')
    const supplier = await x.one('select * from suppliers where business_id = $1 and id = $2 limit 1', [x.bid, key(d.supplier_id)])
    const branch = await x.one('select * from branches where business_id = $1 and id = $2 and deleted_at is null limit 1', [x.bid, key(d.branch_id)])
    if (!supplier) return refuse('المورّد المحدد غير صالح.')
    if (!branch) return refuse('الفرع المحدد غير صالح.')
    const wanted = d.items ?? []
    if (!wanted.length) refuse('أضف صنفًا واحدًا على الأقل')
    const products = new Map(
      (await x.q('select * from products where business_id = $1 and id = any($2::bigint[]) and deleted_at is null', [x.bid, wanted.map((r) => key(r.product_id))])).map((p) => [Number(p.id), p])
    )
    const items = wanted.map((r) => {
      const product = products.get(int(r.product_id))
      const quantity = int(r.quantity)
      const cost = round3(float(r.cost))
      const discount = round3(Math.max(0, float(r.discount)))
      if (!product) return refuse('الصنف المحدد غير صالح.')
      if (product.boutique_id) refuse('بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.')
      if (quantity < 1) refuse('الكمية يجب أن تكون أكبر من صفر')
      if (cost <= 0) refuse('تكلفة الوحدة غير صحيحة')
      if (discount - round3(cost * quantity) > 0.0005) refuse('خصم البند أكبر من قيمته')
      return {
        product_id: product.id,
        name: product.name,
        cost,
        quantity,
        discount: discount > 0 ? discount : null,
        units_per_purchase_unit: 1,
        line_total: line({ cost, quantity, discount }),
      }
    })
    const rate = d.tax_rate !== undefined && d.tax_rate !== null && d.tax_rate !== '' ? float(d.tax_rate) : await vatRate(x)
    const totals = compute(items, 0, 0, rate)
    if (totals.total <= 0) refuse('السند بلا مبلغ لا يُسجَّل')
    if (await x.one('select 1 from supplier_invoices where business_id = $1 and supplier_id = $2 and supplier_ref = $3 limit 1', [x.bid, supplier.id, d.supplier_ref]))
      refuse('سندٌ بهذا الرقم مسجَّل لهذا المورّد أصلًا')
    const po = await x.insert('purchase_orders', {
      business_id: x.bid,
      branch_id: branch.id,
      number: await nextNumber(x),
      supplier_id: supplier.id,
      supplier_name: supplier.name,
      supplier_reference: d.supplier_ref,
      status: K.ORDERS.SENT,
      origin: K.STOCK_PURCHASES.ORIGIN,
      items_subtotal: totals.items_subtotal,
      supplier_discount: 0,
      shipping_cost: 0,
      tax: totals.tax,
      tax_rate: totals.tax_rate,
      total: totals.total,
      payment_method: K.ORDERS.CREDIT,
      ordered_at: columnDate(d.issued_at),
    })
    for (const item of items) await x.insert('purchase_order_items', { ...item, purchase_order_id: po.id })
    return Invoices.create(x, {
      supplier_id: supplier.id,
      purchase_order_id: po.id,
      supplier_ref: d.supplier_ref,
      issued_at: d.issued_at,
      due_at: d.due_at ?? null,
      subtotal: round3(totals.total - totals.tax),
      tax: totals.tax,
      notes: d.notes ?? null,
      purchase_nature: K.NATURE.STOCK,
      branch_id: branch.id,
    })
  })
}
