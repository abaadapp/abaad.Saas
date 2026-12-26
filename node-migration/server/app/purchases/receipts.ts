/** C11 — سنداتُ الاستلام: Admin\Inventory\GoodsReceiptNoteController. واعتمادُها ورفضُها في orders.ts كما هما في PurchaseOrderController */
import { round3 } from '../t3/money.js'
import { K } from './constants.js'
import { find, num, PERM, type Row, type Tx } from './ctx.js'
import { allow, meta, only, pageNumber, perPage, routeUrl, text, type LaravelRequest, type Reply } from './http.js'
import { groupBy, term } from './orders.js'
import { forGrn, generic } from './paper/documents.js'
import { remaining } from './support/goods_receipts.js'

const SORTS: Record<string, string> = { number: 'number', receiver: 'receiver', date: 'received_at' }
const day = (v: string | null) => (v === null ? null : v.slice(0, 10))
const paperName = (x: Tx, n: Row) => (n.attachment ? n.attachment_name || x.__('ورقة المورّد') : null)
const value = (items: Row[]) => round3(items.reduce((s, i) => s + num(i.quantity) * num(i.cost), 0))
const itemsOf = async (x: Tx, ids: number[]) =>
  groupBy(
    await x.q(
      `select i.*, l.id as line_id, l.quantity as line_quantity, l.received_quantity as line_received from goods_receipt_note_items i
         left join purchase_order_items l on l.id = i.purchase_order_item_id where i.goods_receipt_note_id = any($1) order by i.id asc`,
      [ids]
    ),
    'goods_receipt_note_id'
  )
/** البندُ وما بقي من سطره في الأمر الآن */
const line = (i: Row) => {
  const own = i.line_id !== null
  return {
    name: i.name,
    quantity: num(i.quantity),
    cost: num(i.cost),
    ordered: own ? num(i.line_quantity) : null,
    received_before: own ? num(i.line_received) : null,
    remaining: own ? remaining({ quantity: i.line_quantity, received_quantity: i.line_received }) : null,
  }
}
const NAMES = `(select name from suppliers s where s.id = n.supplier_id) as supplier,
  (select name from branches b where b.id = n.branch_id and b.deleted_at is null) as branch,
  (select number from purchase_orders o where o.id = n.purchase_order_id) as order_number`

export async function index(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'RECEIPT_VIEW')
  const values: any[] = [x.bid]
  const bind = (v: unknown) => `$${values.push(v)}`
  const where = ['business_id = $1']
  const status = text(request, 'status')
  if (status !== null && status !== '0') where.push(`status = ${bind(status)}`)
  const search = term(request)
  if (search !== '' && search !== '0') {
    const like = bind(`%${search}%`)
    where.push(`(number::text ilike ${like} or receiver::text ilike ${like}
      or exists (select 1 from suppliers s where s.id = n.supplier_id and s.name::text ilike ${like})
      or exists (select 1 from purchase_orders o where o.id = n.purchase_order_id and o.number::text ilike ${like}))`)
  }
  const sort = text(request, 'sort') ?? ''
  const sorted = Object.hasOwn(SORTS, sort)
  const dir = text(request, 'dir') === 'asc' ? 'asc' : 'desc'
  const order = sorted ? `n.${SORTS[sort]} ${dir}` : 'n.received_at desc, n.id desc'
  const per = perPage(request, 20)
  const page = pageNumber(request)
  const filter = where.join(' and ')
  const total = Number(await x.scalar(`select count(*) from goods_receipt_notes n where ${filter}`, values))
  const list = await x.q(`select * from goods_receipt_notes n where ${filter} order by ${order} limit ${per} offset ${(page - 1) * per}`, values)
  const named = new Map((await x.q(`select n.id, ${NAMES} from goods_receipt_notes n where n.id = any($1)`, [list.map((n) => n.id)])).map((n) => [Number(n.id), n]))
  for (const n of list) Object.assign(n, named.get(Number(n.id)))
  const items = await itemsOf(
    x,
    list.map((n) => n.id)
  )
  const pending = await x.scalar('select count(*) from goods_receipt_notes where business_id = $1 and status = $2', [x.bid, K.RECEIPTS.PENDING])
  return {
    page: 'Admin/Inventory/Receipts',
    props: {
      notes: list.map((n) => {
        const own = items.get(Number(n.id)) ?? []
        return {
          id: n.id,
          number: n.number,
          supplier: n.supplier,
          order: n.order_number,
          order_id: n.purchase_order_id,
          branch: n.branch,
          received_at: day(n.received_at),
          receiver: n.receiver,
          notes: n.notes,
          status: n.status,
          approved_at: day(n.approved_at),
          rejected_at: day(n.rejected_at),
          rejection_reason: n.rejection_reason,
          attachment: paperName(x, n),
          value: value(own),
          items: own.map(line),
        }
      }),
      pagination: meta(x, request, total, per, page, list.length),
      filters: { ...only(request, ['q', 'status']), sort: sorted ? sort : null, dir },
      sorts: Object.keys(SORTS),
      pendingCount: Number(pending),
      canApprove: x.may(PERM.RECEIPT_APPROVE),
      canReject: x.may(PERM.RECEIPT_REJECT),
    },
  }
}

export async function show(x: Tx): Promise<Reply> {
  allow(x, 'RECEIPT_VIEW')
  const { id } = await find(x, 'goods_receipt_notes', 'GoodsReceiptNote', x.http.http.params.id)
  const n = (await x.one(`select n.*, ${NAMES} from goods_receipt_notes n where n.id = $1`, [id]))!
  const own = (await itemsOf(x, [id])).get(Number(id)) ?? []
  const ids = [n.submitted_by, n.approved_by, n.rejected_by].filter(Boolean)
  const people = new Map((await x.q('select id, name from users where id = any($1) and deleted_at is null', [ids])).map((u) => [Number(u.id), u.name]))
  const who = (user: unknown) => people.get(Number(user)) ?? null
  return {
    page: 'Admin/Inventory/ReceiptShow',
    props: {
      note: {
        id: n.id,
        number: n.number,
        status: n.status,
        supplier: n.supplier,
        branch: n.branch,
        received_at: day(n.received_at),
        receiver: n.receiver,
        notes: n.notes,
        approved_at: day(n.approved_at),
        rejected_at: day(n.rejected_at),
        rejection_reason: n.rejection_reason,
        submitted_by: who(n.submitted_by),
        approved_by: who(n.approved_by),
        rejected_by: who(n.rejected_by),
        value: value(own),
        has_attachment: n.attachment !== null,
        attachment: n.attachment && x.may(PERM.ATTACHMENT_VIEW) ? routeUrl('admin.inventory.receipts.attachment', { id: n.id }) : null,
        attachment_name: paperName(x, n),
        items: own.map((i) => ({ ...line(i), total: round3(num(i.quantity) * num(i.cost)) })),
      },
      order: n.order_number === null ? null : { id: n.purchase_order_id, number: n.order_number },
      can: { approve: x.may(PERM.RECEIPT_APPROVE), reject: x.may(PERM.RECEIPT_REJECT) },
      paper: {
        html: await generic(x, 'grn', forGrn(n, own, { supplier: n.supplier, branch: n.branch, order: n.order_number })),
        size: 'A4',
      },
    },
  }
}
