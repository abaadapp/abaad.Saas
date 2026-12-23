/** C11 — سجلُّ المشتريات: Admin\Purchasing\PurchaseRegisterController. الأوامرُ، والسنداتُ التي بلا أمر */
import { Period } from '../reports/period.js'
import { round3 } from '../t3/money.js'
import { ln } from '../t5/shared.js'
import { K } from './constants.js'
import { num, PERM, type Tx } from './ctx.js'
import { query, reading, text, type LaravelRequest, type Reply } from './http.js'
import { params, periodSql } from './orders.js'
import { screenOf } from './period.js'

export async function index(x: Tx, request: LaravelRequest): Promise<Reply> {
  const c = reading(x)
  const period = Period.fromQuery(c, query(x), 'month', ['month'])
  const supplier = text(request, 'supplier')
  const mine = supplier !== null && supplier !== '0' ? [supplier] : []
  const by = mine.length ? ' and t.supplier_id = $2' : ''
  // بلا وصلٍ ولا كاسر تعادل كما في Laravel: المتساوون في اليوم يخرجون بترتيب الخطّة نفسه
  const suppliers = await x.q('select id, name, name_en from suppliers where business_id = $1 order by name asc', [x.bid])
  const names = new Map(suppliers.map((s) => [Number(s.id), s.name as string]))
  const orders = (
    await x.q(
      `select t.*, (select count(*) from purchase_order_items i where t.id = i.purchase_order_id) as items_count from purchase_orders t where t.business_id = $1${periodSql(period, 't.ordered_at')}${by} order by t.ordered_at desc`,
      [x.bid, ...mine]
    )
  ).map((o) => ({
    key: `po-${o.id}`,
    id: o.id,
    type: 'order',
    date: o.ordered_at === null ? null : String(o.ordered_at).slice(0, 10),
    reference: o.number,
    supplier: names.get(Number(o.supplier_id)) ?? o.supplier_name ?? '—',
    source: 'أمر شراء',
    total: num(o.total),
    status: o.status,
    items: Number(o.items_count),
  }))
  const reads = x.may(PERM.INVOICE_VIEW)
  const invoices = !reads
    ? []
    : (
        await x.q(
          `select * from supplier_invoices t where t.business_id = $1 and t.purchase_order_id is null${periodSql(period, 't.issued_at')}${by} order by t.issued_at desc`,
          [x.bid, ...mine]
        )
      ).map((i) => ({
        key: `si-${i.id}`,
        id: i.id,
        type: 'invoice',
        date: i.issued_at,
        reference: i.supplier_ref,
        supplier: names.get(Number(i.supplier_id)) ?? '—',
        source: 'سند مورّد',
        total: num(i.total),
        status: i.status,
        items: 0,
      }))
  const rows = [...orders, ...invoices].sort((a, b) => ((a.date ?? '') === (b.date ?? '') ? 0 : (a.date ?? '') < (b.date ?? '') ? 1 : -1))
  const owed = await x.one('select sum(total) as t, sum(paid) as p from supplier_invoices where business_id = $1 and approval_status = $2', [x.bid, K.INVOICES.APPROVED])
  const filters = { ...(supplier !== null && supplier !== '' ? { supplier } : {}), ...period.params }
  return {
    page: 'Admin/Purchases/Register',
    props: {
      rows,
      summary: { count: rows.length, total: round3(rows.reduce((s, r) => s + r.total, 0)), outstanding: reads ? round3(num(owed!.t) - num(owed!.p)) : null },
      period: await screenOf(period, c),
      suppliers: suppliers.map((s) => ({ value: s.id, label: ln(x.locale, s.name, s.name_en) })),
      filters: Object.keys(filters).length ? filters : params(period),
    },
  }
}
