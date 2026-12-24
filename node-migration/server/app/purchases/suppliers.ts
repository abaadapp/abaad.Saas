/** C11 — الموردون: PageController::suppliersIndex وAdmin\SupplierController */
import * as rules from '../core/validation/generated/admin_supplier_controller.js'
import { Period } from '../reports/period.js'
import { ln } from '../t5/shared.js'
import { phpInt } from '../t5/php.js'
import { find, phpTrim, today, type Row, type Tx } from './ctx.js'
import { back, download, meta, query, reading, text, type LaravelRequest, type Reply } from './http.js'
import { periodSql, term } from './orders.js'
import { screenOf } from './period.js'
import { plainSheet } from './support/plain_sheet.js'
import { localName } from './support/names.js'

/** Demo::suppliers */
export const suppliers = async (x: Tx) =>
  (
    await x.q(
      `select s.*, (select count(*) from purchase_orders o where o.supplier_id = s.id) as orders_count, (select count(*) from supplier_invoices i where i.supplier_id = s.id) as invoices_count
         from suppliers s where s.business_id = $1 order by s.name asc`,
      [x.bid]
    )
  ).map((s) => ({
    id: Number(s.id),
    name: s.name,
    name_en: s.name_en,
    label: ln(x.locale, s.name, s.name_en),
    phone: s.phone,
    email: s.email,
    contact: s.contact_person,
    notes: s.notes,
    orders_count: Number(s.orders_count),
    can_delete: Number(s.orders_count) === 0 && Number(s.invoices_count) === 0,
  }))
export type Supplier = Awaited<ReturnType<typeof suppliers>>[number]
export const SORTS = ['name', 'orders_count']
const collator = new Intl.Collator('ar')
const byBytes = process.env.T5_SORT_ORDER === 'bytes'
const numeric = (v: string) => /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v)
function compare(a: string, b: string): number {
  if (numeric(a) && numeric(b)) return Number(a) - Number(b)
  return byBytes ? Buffer.compare(Buffer.from(a), Buffer.from(b)) : collator.compare(a, b)
}
/** SuppliersList::rows */
export function listed(all: Supplier[], request: LaravelRequest): Supplier[] {
  const needle = phpTrim(term(request)).toLowerCase()
  const rows = needle === '' ? all : all.filter((s) => [s.name, s.name_en, s.phone, s.email, s.contact].map((v) => v ?? '').join(' ').toLowerCase().includes(needle))
  const sort = text(request, 'sort') ?? ''
  if (!SORTS.includes(sort)) return rows
  const dir = text(request, 'dir') === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => (sort === 'name' ? compare(a.label, b.label) : a.orders_count - b.orders_count) * dir)
}

export async function index(x: Tx, request: LaravelRequest): Promise<Reply> {
  const all = await suppliers(x)
  const c = reading(x)
  const period = Period.fromQuery(c, query(x), 'all')
  const rows = listed(all, request)
  const page = Math.max(1, phpInt(text(request, 'page') ?? 1))
  const shown = rows.slice((page - 1) * 25, page * 25)
  const sort = text(request, 'sort') ?? ''
  return {
    page: 'Admin/Suppliers/Index',
    props: {
      suppliers: shown,
      pagination: meta(x, request, rows.length, 25, page, shown.length),
      filters: { q: term(request), sort: SORTS.includes(sort) ? sort : null, dir: text(request, 'dir') === 'asc' ? 'asc' : 'desc', ...period.params },
      sorts: SORTS,
      summary: await summary(x, all, period),
      period: await screenOf(period, c),
    },
  }
}
async function summary(x: Tx, all: Supplier[], period: Period) {
  if (period.start === null && period.end === null)
    return { count: all.length, withOrders: all.filter((s) => s.orders_count > 0).length, orders: all.reduce((s, r) => s + r.orders_count, 0) }
  const n = await x.one(
    `select count(distinct supplier_id) as suppliers, count(*) as orders from purchase_orders where business_id = $1 and supplier_id is not null${periodSql(period, 'ordered_at')}`,
    [x.bid]
  )
  return { count: all.length, withOrders: Number(n!.suppliers), orders: Number(n!.orders) }
}

/** SupplierExportController::xlsx — القائمةُ كما رُشّحت ورُتّبت، بصيغةٍ يعيد الاستيرادُ قراءتها */
export async function xlsx(x: Tx, request: LaravelRequest): Promise<Reply> {
  const t = (s: string) => x.__(s)
  const heads = [t('الاسم'), t('الهاتف'), t('البريد'), t('مسؤول التواصل'), t('أوامر الشراء'), t('ملاحظات')]
  const rows = listed(await suppliers(x), request).map((s) => [s.name, s.phone ?? '', s.email ?? '', s.contact ?? '', s.orders_count, s.notes ?? ''])
  await x.log('report', 'صدّر قائمة الموردين (Excel)')
  return download(x, plainSheet(t('الموردين'), heads, rows), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `suppliers-import-${today()}.xlsx`)
}

export async function store(x: Tx, request: LaravelRequest): Promise<Reply> {
  const data = localName(await request.validateSet(rules.store()))
  const supplier = await x.insert('suppliers', { ...data, business_id: x.bid })
  await x.log('created', `أضاف مورّدًا: ${data.name}`)
  return back({ msg: x.__('تم إضافة المورّد بنجاح'), type: 'success' }, { new_supplier_id: Number(supplier.id) })
}
const one = (x: Tx): Promise<Row> => find(x, 'suppliers', 'Supplier', x.http.http.params.id)
export async function update(x: Tx, request: LaravelRequest): Promise<Reply> {
  const supplier = await one(x)
  await x.update('suppliers', supplier, localName(await request.validateSet(rules.update())))
  await x.log('updated', `عدّل المورّد: ${supplier.name}`, { id: supplier.id })
  return back({ msg: x.__('تم تحديث بيانات المورّد'), type: 'success' })
}
export async function destroy(x: Tx): Promise<Reply> {
  const supplier = await one(x)
  const count = async (table: string) => Number(await x.scalar(`select count(*) from ${table} where supplier_id = $1`, [supplier.id]))
  const o = await count('purchase_orders')
  const i = await count('supplier_invoices')
  if (o || i) {
    const why =
      o && i
        ? 'لهذا المورّد :o أمر شراء و:i سند — لا يُحذف، وإلّا بقيت أوراقُه بلا من أصدرها.'
        : o
          ? 'لهذا المورّد :o أمر شراء — لا يُحذف، وإلّا بقيت أوامرُه بلا من ورّدها.'
          : 'لهذا المورّد :i سند — لا يُحذف، وإلّا بقيت سنداتُه بلا من أصدرها.'
    return back({ msg: x.__(why, { o, i }), type: 'warning' })
  }
  await x.q('delete from suppliers where id = $1', [supplier.id])
  await x.log('deleted', `حذف المورّد: ${supplier.name}`)
  return back({ msg: x.__('تم حذف المورّد'), type: 'warning' })
}
