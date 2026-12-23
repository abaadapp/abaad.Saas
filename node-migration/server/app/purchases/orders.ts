/** C11 — أوامرُ الشراء: Admin\PurchaseOrderController وPageController::purchasesCreate */
import { MISSING, get as arrGet } from '../core/validation/arr.js'
import * as rules from '../core/validation/generated/admin_purchase_order_controller.js'
import { displayMoney, moneyOf } from '../reports/money.js'
import { Period } from '../reports/period.js'
import { round3 } from '../t3/money.js'
import { NotPorted } from '../t3/sale.js'
import { randomUUID } from 'node:crypto'
import * as P from '../settings/permissions.js'
import { branchesRows, currentBranchId } from '../t5/shared.js'
import { K } from './constants.js'
import { columnDate, find, float, int, key, num, PERM, ReceiveRefused, runtimeMessage, today, type Row, type Tx } from './ctx.js'
import { Abort, allow, back, forgetFile, query, reading, routeUrl, storeFile, streamFile, text, type LaravelRequest, type Reply } from './http.js'
import { screenOf } from './period.js'
import { productRows } from './products.js'
import * as Receipts from './support/goods_receipts.js'
import { chosen } from './support/bill_mode.js'
import * as Settings from './support/settings.js'
import { nextNumber } from './support/purchase_orders.js'
import { compute, line } from './support/totals.js'
import { suppliers } from './suppliers.js'

const O = K.ORDERS
const PENDING = [O.DRAFT, O.SENT, O.PARTIAL]
const mayRead = (x: Tx) => x.may(PERM.ATTACHMENT_VIEW)
const DATES = { ordered_at: 'datetime', expected_delivery_at: 'date', received_at: 'datetime' } as const

export async function index(x: Tx, request: LaravelRequest): Promise<Reply> {
  const c = reading(x)
  const period = Period.fromQuery(c, query(x), 'all')
  const bound = periodSql(period, 'ordered_at')
  const stats = (await x.one(
    `select count(*) filter (where true${bound}) as total, count(*) filter (where status = any($2)) as pending,
            count(*) filter (where status = $3${bound}) as received, coalesce(sum(total) filter (where status = any($2)), 0) as value
       from purchase_orders where business_id = $1`,
    [x.bid, PENDING, O.RECEIVED]
  ))!
  const rows = await x.q(
    `select o.*, s.name as own_supplier, b.name as branch_name from purchase_orders o left join suppliers s on s.id = o.supplier_id
       left join branches b on b.id = o.branch_id and b.business_id = o.business_id and b.deleted_at is null
      where o.business_id = $1${periodSql(period, 'o.ordered_at')} order by o.id desc`,
    [x.bid]
  )
  const items = groupBy(await x.q('select * from purchase_order_items where purchase_order_id = any($1) order by id asc', [rows.map((r) => r.id)]), 'purchase_order_id')
  const read = mayRead(x)
  const money = await displayMoney(c, x.http.session.display_currency ?? null)
  const span = period.start === null && period.end === null ? 'منذ البداية' : 'خلال الفترة'
  const stat = (label: string, value: string, icon: string, color: string, hint: string) => ({ label: x.__(label), value, icon, color, hint })
  return {
    page: 'Admin/Purchases/Index',
    props: {
      stats: [
        stat('إجمالي الأوامر', String(stats.total), 'clipboard-list', 'primary', span),
        stat('قيد التنفيذ', String(stats.pending), 'clock', 'warning', 'رصيد حالي'),
        stat('مستلمة', String(stats.received), 'package-check', 'success', span),
        stat('قيمة قيد الاستلام', money(num(stats.value)), 'wallet', 'info', 'رصيد حالي'),
      ],
      orders: rows.map((p) => {
        const own = items.get(Number(p.id)) ?? []
        return {
          id: p.id,
          number: p.number,
          items:
            p.status === O.RECEIVED
              ? []
              : own.map((i) => ({ id: i.id, name: i.name, quantity: int(i.quantity), received: int(i.received_quantity), remaining: Receipts.remaining(i), cost: num(i.cost) })),
          branch: p.branch_name ?? '—',
          supplier: p.supplier_name ?? p.own_supplier ?? '—',
          status: p.status,
          total: num(p.total),
          items_count: own.length,
          receipt: p.receipt && read ? routeUrl('admin.purchases.receiptFile', { id: p.id }) : null,
          receipt_name: p.receipt_name,
          has_receipt: p.receipt !== null,
          ordered: day(p.ordered_at) ?? '—',
          received: day(p.received_at),
        }
      }),
      period: await screenOf(period, c),
      filters: params(period),
      reorder: await reorderSuggestions(x),
      q: term(request) || null,
      ...((await chosen(x)) !== null
        ? { directOrderIds: (await x.q('select id from purchase_orders where business_id = $1 and origin = $2', [x.bid, K.STOCK_PURCHASES.ORIGIN])).map((r) => Number(r.id)) }
        : {}),
    },
  }
}
const day = (v: string | null) => (v === null ? null : v.slice(0, 10))
export const groupBy = (rows: Row[], column: string): Map<number, Row[]> => {
  const out = new Map<number, Row[]>()
  for (const r of rows) out.set(Number(r[column]), [...(out.get(Number(r[column])) ?? []), r])
  return out
}
/** حدّا الفترة نصًّا في الاستعلام: الشهرُ والتاريخ من Period وحدها فلا مدخلَ يدخل القاعدة */
export function periodSql(period: Period, column: string): string {
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
  return `${period.start === null ? '' : ` and ${column} >= '${iso(period.start)}'`}${period.end === null ? '' : ` and ${column} < '${iso(period.end)}'`}`
}
export const params = (period: Period) => (Object.keys(period.params).length ? period.params : [])
/** Search::term */
export const term = (request: LaravelRequest): string => (text(request, 'q') ?? '').replaceAll('%', '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')

export const reorderSuggestions = async (x: Tx) =>
  (
    await x.q('select * from products where business_id = $1 and active = true and tracks_stock = true and quantity <= alert_qty and deleted_at is null order by quantity asc', [x.bid])
  ).map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    qty: int(p.quantity),
    alert: int(p.alert_qty),
    suggested: Math.max(1, int(p.alert_qty) * 2 - int(p.quantity)),
    cost: num(p.cost),
  }))

export async function createPage(x: Tx, request: LaravelRequest): Promise<Reply> {
  const language = await Settings.setting(x, 'invoice_language')
  return {
    page: 'Admin/Purchases/Create',
    props: {
      suppliers: await suppliers(x),
      products: await productRows(x),
      reorderSuggestions: await reorderSuggestions(x),
      branches: await branchesRows(x.bid),
      currentBranchId: await currentBranchId(x.bid, x.http.session),
      fromReorder: text(request, 'from') === 'reorder',
      today: today(),
      taxRate: await Settings.vatRate(x),
      formToken: randomUUID(),
      units: await Settings.units(x),
      newSupplierId: x.http.session.new_supplier_id ?? null,
      defaultSupplierId: await Settings.defaultSupplierId(x),
      methods: O.METHODS,
      terms: O.TERMS,
      documentLanguage: (K.LANGUAGES as readonly string[]).includes(language ?? '') ? language : x.locale,
      mayBrand: P.allows(x.user, 'settings'),
    },
  }
}

export async function show(x: Tx): Promise<Reply> {
  const po = await find(x, 'purchase_orders', 'PurchaseOrder', x.http.http.params.id)
  throw new NotPorted(`purchase paper (DocumentRenderer::generic) ${po.id}`)
}
export async function preview(): Promise<Reply> {
  throw new NotPorted('purchase paper (DocumentRenderer::generic)')
}

export async function defaultSupplier(x: Tx, request: LaravelRequest): Promise<Reply> {
  if (!P.allows(x.user, 'settings')) throw new Abort(403)
  const data = await request.validateSet(rules.defaultSupplier({ bid: x.bid }))
  const id = data.supplier_id ?? null
  const none = id === null || String(id).trim() === ''
  await Settings.putSetting(x, O.DEFAULT_SUPPLIER, none ? '' : String(id))
  await x.log('settings', none ? 'رفع المورّد الافتراضي لأوامر الشراء' : 'ضبط المورّد الافتراضي لأوامر الشراء')
  return back({ msg: x.__(none ? 'رُفع المورد الافتراضي' : 'حُفظ المورد الافتراضي'), type: 'success' })
}

/** ما كُتب في النموذج يغلب نسبةَ المتجر، ولو صفرًا */
const taxRate = async (x: Tx, request: LaravelRequest): Promise<number> =>
  arrGet(request.all, 'tax_rate', MISSING) === MISSING ? Settings.vatRate(x) : float(request.input('tax_rate'))

export async function lines(x: Tx, rows: Row[]): Promise<Row[]> {
  const ids = rows.map((r) => r.product_id).filter((v) => v !== null && v !== undefined && v !== '' && String(v) !== '0')
  const owned = new Set(
    ids.length ? (await x.q('select id from products where business_id = $1 and id = any($2::bigint[]) and deleted_at is null', [x.bid, ids.map(key)])).map((p) => Number(p.id)) : []
  )
  const out: Row[] = []
  for (const row of rows) {
    const quantity = int(row.quantity)
    const cost = round3(float(row.cost))
    if (quantity < 1) continue
    const per = float(row.units_per_purchase_unit ?? 1)
    out.push({
      product_id: owned.has(int(row.product_id)) ? int(row.product_id) : null,
      name: row.name,
      purchase_unit: row.purchase_unit && row.purchase_unit !== '0' ? row.purchase_unit : null,
      units_per_purchase_unit: per > 0 ? round3(per) : 1,
      cost,
      quantity,
      line_total: line({ cost, quantity }),
    })
  }
  return out
}

export async function store(x: Tx, request: LaravelRequest): Promise<Reply> {
  if (!request.filled('ordered_at') || request.input('ordered_at') === '0') request.all.set('ordered_at', today())
  const data = await request.validateSet(rules.store())
  const refuse = (field: string, message: string): Reply => ({ back: true, errors: { [field]: x.__(message) } })
  const branch = await x.one('select * from branches where business_id = $1 and id = $2 and deleted_at is null limit 1', [x.bid, key(data.branch_id)])
  const supplier = await x.one('select * from suppliers where business_id = $1 and id = $2 limit 1', [x.bid, key(data.supplier_id)])
  if (!branch) return refuse('branch_id', 'الفرع المحدد غير صالح.')
  if (!supplier) return refuse('supplier_id', 'المورّد المحدد غير صالح.')
  const items = await lines(x, data.items)
  if (!items.length) return refuse('items', 'أضف صنفًا واحدًا على الأقل')
  const totals = compute(items, float(data.supplier_discount), float(data.shipping_cost), await taxRate(x, request))
  if (float(data.supplier_discount) - totals.items_subtotal > 0.0005) return refuse('supplier_discount', 'خصم المورد أكبر من قيمة الأصناف')

  const file = request.file('attachment')
  const stored = file ? storeFile(file, `purchase-orders/${x.bid}`) : null
  let po: Row
  try {
    po = await x.tx(async () => {
      const token = data.form_token || null
      const seen = token && (await x.one('select * from purchase_orders where business_id = $1 and form_token = $2 limit 1 for update', [x.bid, token]))
      if (seen) return seen
      const made = await x.insert('purchase_orders', {
        business_id: x.bid,
        branch_id: branch.id,
        number: await nextNumber(x),
        supplier_id: supplier.id,
        supplier_name: supplier.name,
        supplier_reference: data.supplier_reference ?? null,
        status: request.boolean('draft') ? O.DRAFT : O.SENT,
        items_subtotal: totals.items_subtotal,
        supplier_discount: totals.supplier_discount,
        shipping_cost: totals.shipping_cost,
        tax: totals.tax,
        tax_rate: totals.tax_rate,
        total: totals.total,
        notes: data.notes ?? null,
        internal_notes: data.internal_notes ?? null,
        payment_method: data.payment_method,
        payment_terms_days: data.payment_terms_days ?? null,
        payment_reference: data.payment_reference ?? null,
        ordered_at: columnDate(data.ordered_at),
        expected_delivery_at: columnDate(data.expected_delivery_at),
        attachment: stored,
        attachment_name: file?.name ?? null,
        form_token: data.form_token ?? null,
      })
      for (const item of items) await x.insert('purchase_order_items', { ...item, purchase_order_id: made.id })
      await Settings.unhideUnits(x, items.map((i) => i.purchase_unit))
      return made
    })
  } catch (e) {
    forgetFile(stored)
    throw e
  }
  if (stored && po.attachment !== stored) forgetFile(stored)
  const money = await moneyOf(reading(x))
  await x.log('created', `أنشأ أمر شراء ${po.number} لفرع ${branch.name} بقيمة ${money(num(po.total))}`, { id: po.id })
  return {
    to: routeUrl('admin.purchases.orders') + '?q=' + encodeURIComponent(po.number),
    toast: { msg: x.__(po.status === O.DRAFT ? 'حُفظ أمر الشراء :number مسودّة' : 'أُنشئ أمر الشراء :number', { number: po.number }), type: 'success' },
  }
}

export async function hideUnit(x: Tx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.hideUnit())
  await Settings.hideUnit(x, data.unit)
  await x.log('updated', `رفع وحدة الشراء «${String(data.unit).replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')}» من قائمته`)
  return { back: true }
}

/** ReceiveRefused: خبرٌ يُقال، أو خطأٌ على النموذج */
const refused = (e: unknown): Reply =>
  e instanceof ReceiveRefused && e.tone === 'info' ? back({ msg: e.message, type: 'info' }) : { back: true, errors: { receive: runtimeMessage(e) }, input: false }

export async function receive(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'RECEIPT_CREATE')
  const po = await find(x, 'purchase_orders', 'PurchaseOrder', x.http.http.params.id)
  const data = await request.validateSet(rules.receive({ id: po.id }))
  // ‎keyBy('id')‎: المكرَّرُ يغلب آخرُه
  const asked = new Map((data.items ?? []).map((i: Row) => [int(i.id), int(i.quantity)]))
  const pending = await Receipts.pendingQuantities(x, po.id)
  const wanted = new Map<number, number>()
  for (const item of await x.q('select * from purchase_order_items where purchase_order_id = $1 order by id asc', [po.id])) {
    const id = Number(item.id)
    wanted.set(id, (asked.get(id) as number | undefined) ?? Math.max(0, Receipts.remaining(item) - Math.trunc(pending.get(id) ?? 0)))
  }
  const file = request.file('attachment')
  const stored = file ? storeFile(file, `receipts/${x.bid}`) : null
  try {
    const note = await Receipts.record(x, po, wanted, { ...data, attachment: stored, attachment_name: file?.name ?? null })
    return back({ msg: x.__('سُجّل الاستلام :n — بانتظار الاعتماد', { n: note.number }), type: 'success' })
  } catch (e) {
    if (!(e instanceof ReceiveRefused)) throw e
    forgetFile(stored)
    return refused(e)
  }
}
export async function approveReceipt(x: Tx): Promise<Reply> {
  allow(x, 'RECEIPT_APPROVE')
  const note = await find(x, 'goods_receipt_notes', 'GoodsReceiptNote', x.http.http.params.id)
  try {
    await Receipts.approve(x, note)
  } catch (e) {
    if (!(e instanceof ReceiveRefused)) throw e
    return refused(e)
  }
  return back({ msg: x.__('اعتُمد الاستلام :n — دخلت البضاعة المخزون', { n: note.number }), type: 'success' })
}
export async function rejectReceipt(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'RECEIPT_REJECT')
  const data = await request.validateSet(rules.rejectReceipt())
  const note = await find(x, 'goods_receipt_notes', 'GoodsReceiptNote', x.http.http.params.id)
  try {
    await Receipts.reject(x, note, data.reason)
  } catch (e) {
    if (!(e instanceof ReceiveRefused)) throw e
    return back({ msg: e.message, type: 'info' })
  }
  return back({ msg: x.__('رُفض الاستلام :n', { n: note.number }), type: 'warning' })
}

export async function uploadReceipt(x: Tx, request: LaravelRequest): Promise<Reply> {
  const po = await find(x, 'purchase_orders', 'PurchaseOrder', x.http.http.params.id)
  await request.validateSet(rules.uploadReceipt())
  forgetFile(po.receipt)
  const file = request.file('receipt')!
  await x.update('purchase_orders', po, { receipt: storeFile(file, `purchase-receipts/${x.bid}`), receipt_name: file.name }, DATES)
  await x.log('updated', `أرفق إيصال دفع لأمر الشراء ${po.number}`, { id: po.id })
  return back({ msg: x.__('تم رفع إيصال الدفع'), type: 'success' })
}

export async function destroy(x: Tx): Promise<Reply> {
  if (!x.may(PERM.PURCHASE_DELETE)) throw new Abort(403, x.__('ليس لديك صلاحية لهذا الإجراء.')) // وسيطُ ‎may:purchase.delete‎
  const po = await find(x, 'purchase_orders', 'PurchaseOrder', x.http.http.params.id)
  const kept = (msg: string) => back({ msg: x.__(msg), type: 'warning' })
  if (await x.one('select 1 from goods_receipt_notes where purchase_order_id = $1 limit 1', [po.id])) return kept('استُلمت بضاعةٌ على هذا الأمر — لا يُحذف بعد أن دخلت الرفّ')
  if (await x.one('select 1 from supplier_invoices where purchase_order_id = $1 limit 1', [po.id])) return kept('حُرّر سندُ مورّدٍ على هذا الأمر — لا يُحذف')
  await x.q('delete from purchase_orders where id = $1', [po.id])
  forgetFile(po.attachment)
  forgetFile(po.receipt)
  await x.log('deleted', `حذف أمر الشراء: ${po.number}`)
  return { to: routeUrl('admin.purchases.orders'), toast: { msg: x.__('تم حذف أمر الشراء'), type: 'warning' } }
}

const file = (table: string, model: string, column: string) => async (x: Tx): Promise<Reply> => {
  allow(x, 'ATTACHMENT_VIEW')
  return streamFile(x, (await find(x, table, model, x.http.http.params.id))[column])
}
export const attachment = file('purchase_orders', 'PurchaseOrder', 'attachment')
export const receiptFile = file('purchase_orders', 'PurchaseOrder', 'receipt')
export const invoiceAttachment = file('supplier_invoices', 'SupplierInvoice', 'attachment')
export const noteAttachment = file('goods_receipt_notes', 'GoodsReceiptNote', 'attachment')
