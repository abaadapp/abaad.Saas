/** C6 — مذكّراتُ التسليم من الفواتير: ‎App\Support\InvoiceDeliveries‎ و‎Admin\DeliveryNoteController‎ (الورقةُ PDF خارجه) */
import { store as rules } from '../core/validation/generated/admin_delivery_note_controller.js'
import { isArr } from '../core/validation/php.js'
import { day, now, parse } from '../console/clock.js'
import { ISSUED } from './figures.js'
import { action, any, binds, words, dateOf, done, guarded, key, Missing, nextNumber, num, only, paginate, qty, Refused, round3, type Api, type Books, type Row } from './kit.js'
import { liveOf, post, reverse } from './ledger.js'
import { ensureAllocated, lockShelves, move } from './stock.js'

const DELIVERED = 'مُسلَّم', CANCELLED = 'ملغى', MOVEMENT = 'تسليم فاتورة'
const MODEL = 'App\\Models\\DeliveryNote', SOURCE = 'delivery_note'

export const index = action(async (a) => {
  const [p, values] = binds()
  let where = `where n.business_id = ${p(a.bid)} and n.customer_invoice_id is not null`
  for (const word of words(a.request)) where += ` and (${any(['n.number', 'i.number', 'i.customer_name'], word, p)})`
  const { rows, meta } = await paginate(
    a,
    `n.*, i.number as invoice_number, i.customer_name as invoice_customer, p.name as project_name, c.name as customer_label, (select sum(d.quantity) from delivery_note_items d where d.delivery_note_id = n.id) as quantity`,
    `from delivery_notes n join customer_invoices i on i.id = n.customer_invoice_id left join projects p on p.id = n.project_id left join customers c on c.id = n.customer_id and c.deleted_at is null ${where}`,
    'n.id desc', values, 20
  )
  return {
    page: 'Admin/DeliveryNotes/Index',
    props: {
      notes: rows.map((n) => ({
        id: n.id, number: n.number, status: n.status, delivered_at: n.delivered_at, customer: n.customer_label ?? n.invoice_customer ?? '—',
        invoice: { id: n.customer_invoice_id, number: n.invoice_number }, project: n.project_id === null ? null : { id: n.project_id, name: n.project_name },
        recipient: n.recipient, driver: n.driver, quantity: round3(num(n.quantity)),
      })),
      pagination: meta, filters: only(a.request, 'q'),
    },
  }
})

/** ‎InvoiceDeliveries::remaining‎ — الباقي للتسليم من كلّ بند */
export async function remaining(x: Books, invoiceId: number, items: Row[]): Promise<Map<number, number>> {
  const given = new Map((await x.q(
    `select d.customer_invoice_item_id as id, sum(d.quantity) as qty from delivery_note_items d join delivery_notes n on n.id = d.delivery_note_id
      where n.customer_invoice_id = $1 and n.status <> $2 group by d.customer_invoice_item_id`, [invoiceId, CANCELLED])).map((r) => [r.id, num(r.qty)]))
  return new Map(items.map((i) => [i.id, round3(Math.max(0, num(i.quantity) - (given.get(i.id) ?? 0)))]))
}
/** أخرجت الفاتورةُ بضاعتَها يومَ صدرت؟ */
const tookStock = async (x: Books, i: Row): Promise<boolean> =>
  (await x.one("select 1 from inventory_movements where business_id = $1 and source_type = 'customer_invoice' and source_id = $2 and source_event = 'issue' limit 1", [i.business_id, i.id])) !== null

async function onShelf(x: Books, bid: number, branchId: number | null, p: Row): Promise<number> {
  await ensureAllocated(x, bid, p.id, p.quantity)
  if (branchId === null) return Number(p.quantity)
  return Number((await x.one('select quantity from branch_stocks where branch_id = $1 and product_id = $2', [branchId, p.id]))?.quantity ?? 0)
}

async function deliver(a: Api, invoice: Row, items: Row[], wanted: Map<number, number>, data: Row): Promise<Row> {
  const { x, bid } = a
  const user = a.c.user
  const byId = new Map(items.map((i) => [i.id, i]))
  const productIds = [...new Set([...wanted.keys()].map((id) => byId.get(id)?.product_id).filter(Boolean))]
  return x.tx(async () => {
    await lockShelves(x, bid, productIds)
    const left = await remaining(x, invoice.id, items)
    const moves = !(await tookStock(x, invoice))
    const products = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [bid, productIds])).map((p) => [p.id, p]))
    const branchId: number | null = invoice.branch_id ?? (await x.one('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid]))?.id ?? null
    /** الصنفُ الذي يخرج من الرفّ مع هذا البند، إن كان له */
    const shelved = (item: Row): Row | null => {
      const p = moves && item.product_id ? products.get(item.product_id) : null
      return p && (p.tracks_stock ?? true) ? p : null
    }
    // المطلوبُ من الصنف في كلّ بنوده معًا، لا في كلّ بندٍ وحدَه
    const asked = new Map<number, number>()
    for (const [id, n] of wanted) {
      const item = byId.get(id)
      if (!item) throw new Refused(x.__('هذا البند ليس من بنود الفاتورة.'))
      if (n > left.get(id)!) throw new Refused(x.__('«:item»: الباقي للتسليم :left فقط.', { item: item.description, left: qty(left.get(id)!) }))
      const product = shelved(item)
      if (!product) continue
      if (!Number.isInteger(n)) throw new Refused(x.__('«:item» يُعدّ في المخزون بالوحدة الكاملة — اكتب كميةً صحيحة.', { item: item.description }))
      const have = await onShelf(x, bid, branchId, product)
      asked.set(product.id, (asked.get(product.id) ?? 0) + n)
      if (have < asked.get(product.id)!) throw new Refused(x.__('«:item»: المتاح في المخزن :have فقط.', { item: item.description, have }))
    }
    const number = await x.tx(() => nextNumber(x, bid, 'delivery_notes', 'DN-'))
    const note = await x.insert('delivery_notes', {
      business_id: bid, branch_id: branchId, customer_id: invoice.customer_id, customer_invoice_id: invoice.id, project_id: invoice.project_id, number,
      delivered_at: (data.delivered_at ?? null) === null ? day(now()) : dateOf(data.delivered_at),
      recipient: data.recipient ?? invoice.attention_to, driver: data.driver ?? null, address: data.address ?? invoice.customer_address, status: DELIVERED, notes: data.notes ?? null, created_by: user.id,
    })
    const deltas = new Map<number, number>()
    let cost = 0
    for (const [id, n] of wanted) {
      const item = byId.get(id)!
      await x.insert('delivery_note_items', { delivery_note_id: note.id, product_id: item.product_id, customer_invoice_item_id: id, name: item.description, quantity: n })
      const product = shelved(item)
      if (!product) continue
      deltas.set(product.id, (deltas.get(product.id) ?? 0) - n)
      cost += round3(n * num(product.cost))
    }
    await move(x, { bid, branchId, deltas, type: MOVEMENT, employee: user.name, note: `${number} — ${invoice.number}`, source: { type: SOURCE, id: note.id, event: 'deliver' } })
    cost = round3(cost)
    if (cost > 0)
      await post(x, {
        bid, description: x.__('تكلفة تسليم — :note (فاتورة :invoice)', { note: number, invoice: invoice.number }), lines: [{ account: 'cogs', debit: cost }, { account: 'inventory', credit: cost }],
        date: parse(note.delivered_at), source: 'تسليم', branchId, userId: user.id, from: { type: MODEL, id: note.id, business_id: bid },
      })
    await a.log('created', `كتب مذكّرة تسليم ${number} من الفاتورة ${invoice.number}`, note.id, SOURCE)
    return note
  })
}
export const store = action(async (a) => {
  const { x, bid, request, t } = a
  const invoice = await x.one('select * from customer_invoices where business_id = $1 and id = $2', [bid, key(a.c.http.params.invoice)])
  if (!invoice) throw new Missing('CustomerInvoice')
  const items = await x.q('select * from customer_invoice_items where customer_invoice_id = $1 order by sort_order, id', [invoice.id])
  const data = await request.validateSet(rules())
  return guarded('quantities', async () => {
    if (invoice.status !== ISSUED) throw new Refused(t('يُسلَّم من فاتورةٍ صادرة — لا من مسودّةٍ ولا ملغاة.'))
    // بترتيب ما أُرسل لا بترتيب المعرّفات: أوّلُ مخالفٍ هو المرفوض، وبه تُكتب البنود
    const given = request.input('quantities'), wanted = new Map<number, number>()
    if (isArr(given)) for (const k of given.keys()) wanted.set(key(k), round3(num(given.get(k))))
    for (const [id, n] of wanted) if (n <= 0) wanted.delete(id)
    if (!wanted.size) throw new Refused(t('اكتب كميةً لبندٍ واحدٍ على الأقل.'))
    const note = await deliver(a, invoice, items, wanted, data)
    return done(t('كُتبت مذكّرة التسليم :n', { n: note.number }))
  })
})

export const cancel = action(async (a) => {
  const { x, bid, c } = a
  const note = await x.one('select * from delivery_notes where business_id = $1 and customer_invoice_id is not null and id = $2', [bid, key(c.http.params.id)])
  if (!note) throw new Missing('DeliveryNote')
  const said = done(a.t('أُلغيت مذكّرة التسليم وعادت البضاعة إلى المخزن'))
  await x.tx(async () => {
    await lockShelves(x, bid, (await x.q('select product_id from delivery_note_items where delivery_note_id = $1', [note.id])).map((i) => i.product_id))
    const locked = (await x.one('select * from delivery_notes where id = $1 for update', [note.id]))!
    if (locked.status === CANCELLED) return
    const moved = (event: string) => x.q('select product_id, quantity from inventory_movements where business_id = $1 and source_type = $2 and source_id = $3 and source_event = $4', [bid, SOURCE, note.id, event])
    const deltas = new Map<number, number>()
    for (const m of await moved('deliver')) deltas.set(m.product_id, (deltas.get(m.product_id) ?? 0) + Math.abs(Math.trunc(num(m.quantity))))
    if (!(await moved('cancel')).length)
      await move(x, { bid, branchId: locked.branch_id, deltas, type: MOVEMENT, employee: c.user.name, note: x.__('إلغاء :note', { note: locked.number }), source: { type: SOURCE, id: note.id, event: 'cancel' } })
    const entry = await liveOf(x, bid, MODEL, note.id)
    if (entry) await reverse(x, entry.id, { userId: c.user.id, reason: x.__('إلغاء مذكّرة التسليم :note', { note: locked.number }) })
    await x.update('delivery_notes', locked, { status: CANCELLED })
    await a.log('updated', 'ألغى مذكّرة التسليم ' + locked.number, note.id, SOURCE)
  })
  return said
})
