/** C11 — App\Support\GoodsReceipts: إذنُ الاستلام واعتمادُه (الرفُّ والدفتر معًا) ورفضُه، وما يقابله من السند */
import { assertOpen, account, post } from '../../console/support/ledger.js'
import { parse, stamp } from '../../console/clock.js'
import { round3 } from '../../t3/money.js'
import { purchaseUnit, weightedCost } from '../../t5/round.js'
import { adjust, ensureAllocated, lockShelves, note as movement } from '../../t5/stock.js'
import { K } from '../constants.js'
import { columnDate, int, lockShop, now, num, ReceiveRefused, today, notFound, type Row, type Tx } from '../ctx.js'
import { INVOICE, NOTE, ORDER } from './ledger.js'
import { line as lineOf, netUnitCost } from './totals.js'
import { vatEnabled } from './settings.js'

const { PENDING, APPROVED, REJECTED, SOURCE, REBOOK_SOURCE } = K.RECEIPTS
export const NOTE_CASTS = { received_at: 'date', approved_at: 'datetime', rejected_at: 'datetime' } as const
const ORDER_CASTS = { received_at: 'datetime' } as const

export const remaining = (i: Row): number => Math.max(0, int(i.quantity) - int(i.received_quantity))
const orderItems = (x: Tx, orderId: number, lock = false) =>
  x.q(`select * from purchase_order_items where purchase_order_id = $1 order by id asc${lock ? ' for update' : ''}`, [orderId])

/** GoodsReceiptNote::nextNumber */
async function nextNumber(x: Tx): Promise<string> {
  const last = await x.scalar('select number from goods_receipt_notes where business_id = $1 order by id desc limit 1', [x.bid])
  return 'GRN-' + String(last ? int(String(last).slice(4)) + 1 : 1).padStart(6, '0')
}

export type Attached = { attachment?: string | null; attachment_name?: string | null }
export async function record(
  x: Tx,
  po: Row,
  lines: Map<number, number>,
  data: Attached & { received_at?: unknown; receiver?: string | null; notes?: string | null }
): Promise<Row> {
  return x.tx(async () => {
    await lockShelves(x.conn, x.bid, (await orderItems(x, po.id)).map((i) => i.product_id))
    await lockShop(x)
    const locked = await x.one('select * from purchase_orders where business_id = $1 and id = $2 limit 1 for update', [x.bid, po.id])
    if (!locked) throw notFound('PurchaseOrder', po.id)
    const items = await orderItems(x, locked.id, true)
    if (locked.status === K.ORDERS.RECEIVED) throw new ReceiveRefused(x.__('أمر الشراء مستلم مسبقًا'), 'info')
    const pending = await pendingQuantities(x, locked.id)
    const noteItems: Row[] = []
    const over: string[] = []
    for (const item of items) {
      const qty = lines.get(item.id) ?? 0
      if (qty <= 0) continue
      const room = remaining(item) - Math.trunc(pending.get(item.id) ?? 0)
      if (qty > room) {
        over.push(`${item.name} (${x.__('المتاح')} ${Math.max(0, room)})`)
        continue
      }
      noteItems.push({
        purchase_order_item_id: item.id,
        product_id: item.product_id,
        name: item.name,
        quantity: qty,
        units_per_purchase_unit: num(item.units_per_purchase_unit),
        cost: netUnitCost(num(item.cost), int(item.quantity), item.discount !== null ? num(item.discount) : null),
      })
    }
    if (over.length) throw new ReceiveRefused(x.__('الكمية المستلمة أكبر من المتاح: :items', { items: over.join('، ') }))
    if (!noteItems.length) throw new ReceiveRefused(x.__('لا كميةَ لاستلامها — اكتب ما وصلك من كل صنف.'))
    const note = await x.insert('goods_receipt_notes', {
      business_id: x.bid,
      branch_id: locked.branch_id,
      supplier_id: locked.supplier_id,
      purchase_order_id: locked.id,
      number: await nextNumber(x),
      status: PENDING,
      received_at: columnDate(data.received_at ?? today()),
      receiver: data.receiver ?? x.user.name,
      notes: data.notes ?? null,
      attachment: data.attachment ?? null,
      attachment_name: data.attachment_name ?? null,
      submitted_by: x.user.id,
    })
    for (const line of noteItems) await x.insert('goods_receipt_note_items', { ...line, goods_receipt_note_id: note.id })
    await x.log('created', `سجّل استلامًا بانتظار الاعتماد ${note.number} على ${locked.number}`, { id: note.id, type: 'goods_receipt_note' })
    return note
  })
}

/** ما سُجّل ولم يُعتمد بعد من كلّ بند */
export async function pendingQuantities(x: Tx, orders: number | number[]): Promise<Map<number, number>> {
  const rows = await x.q(
    `select i.purchase_order_item_id as item_id, sum(i.quantity) as qty from goods_receipt_note_items i
       inner join goods_receipt_notes n on n.id = i.goods_receipt_note_id
      where n.purchase_order_id = any($1) and n.status = $2 and i.purchase_order_item_id is not null group by i.purchase_order_item_id`,
    [[orders].flat(), PENDING]
  )
  return new Map(rows.map((r) => [Number(r.item_id), num(r.qty)]))
}

export async function approve(x: Tx, note: Row): Promise<Row> {
  return x.tx(async () => {
    const ids = await x.q('select product_id from goods_receipt_note_items where goods_receipt_note_id = $1 order by id', [note.id])
    await lockShelves(x.conn, x.bid, ids.map((i) => i.product_id))
    await lockShop(x)
    const locked = await x.one('select * from goods_receipt_notes where business_id = $1 and id = $2 limit 1 for update', [x.bid, note.id])
    if (!locked) throw notFound('GoodsReceiptNote', note.id)
    if (locked.status !== PENDING)
      throw new ReceiveRefused(locked.status === APPROVED ? x.__('هذا الاستلام معتمدٌ مسبقًا') : x.__('هذا الاستلام مرفوض — لا يُعتمد'), 'info')
    const po = locked.purchase_order_id
      ? await x.one('select * from purchase_orders where business_id = $1 and id = $2 limit 1 for update', [x.bid, locked.purchase_order_id])
      : null
    const items = new Map((po ? await orderItems(x, po.id, true) : []).map((i) => [Number(i.id), i]))
    const lines = await x.q('select * from goods_receipt_note_items where goods_receipt_note_id = $1 order by id asc', [locked.id])
    const shares = po ? taxShares(num(po.tax), await vatEnabled(x), items, lines) : new Map<number, number>()
    const prebooked = po ? await prebookedOf(x, po, items) : 0

    let value = 0
    for (const line of lines) {
      const qty = int(line.quantity)
      if (qty <= 0) continue
      const item = line.purchase_order_item_id ? (items.get(line.purchase_order_item_id) ?? null) : null
      if (item && qty > remaining(item))
        throw new ReceiveRefused(x.__('الكمية المستلمة أكبر من المتبقّي: :items', { items: `${line.name} (${x.__('المتبقّي')} ${remaining(item)})` }))
      if (line.product_id) {
        const share = shares.get(line.id) ?? 0
        const unit = share > 0 ? (lineValue(line, items) + share) / qty : num(line.cost)
        const into = purchaseUnit(qty, unit, num(line.units_per_purchase_unit))
        await shelve(x, locked.branch_id, line.product_id, into.qty, into.cost)
        value += lineValue(line, items)
      }
      if (item) {
        await x.q('update purchase_order_items set received_quantity = received_quantity + $2, updated_at = $3 where id = $1', [item.id, qty, stamp()])
        item.received_quantity = int(item.received_quantity) + qty
      }
    }
    const tax = round3([...shares.values()].reduce((s, v) => s + v, 0))
    value = round3(value + tax)
    const covered = Math.min(value, prebooked)
    const booked = round3(value - covered)
    const coveredBy = covered > 0 && po ? await prebookingEntry(x, po.id) : null
    const at = parse(locked.received_at)
    if (booked <= 0 && value > 0) await assertOpen(x, x.bid, at)
    if (booked > 0)
      await post(x, {
        bid: x.bid,
        description: x.__('استلام بضاعة — ') + locked.number,
        lines: [
          { account: 'inventory', debit: booked },
          { account: 'goods_received_not_invoiced', credit: booked, memo: await supplierName(x, locked.supplier_id) },
        ],
        date: at,
        source: SOURCE,
        branchId: locked.branch_id,
        userId: x.user.id,
        from: { type: NOTE, id: locked.id, business_id: x.bid },
      })
    await x.update(
      'goods_receipt_notes',
      locked,
      { status: APPROVED, approved_at: stamp(), approved_by: x.user.id, covered_by_journal_entry_id: coveredBy?.id ?? null, covered_value: round3(covered), capitalised_tax: tax },
      NOTE_CASTS
    )
    if (po) {
      const outstanding = await x.one('select 1 from purchase_order_items where purchase_order_id = $1 and received_quantity < quantity limit 1', [po.id])
      await x.update('purchase_orders', po, { status: outstanding ? K.ORDERS.PARTIAL : K.ORDERS.RECEIVED, received_at: outstanding ? null : stamp() }, ORDER_CASTS)
    }
    await x.log(
      'updated',
      `اعتمد الاستلام ${locked.number}` +
        (covered > 0
          ? ` — قيمتُه ${covered.toFixed(3)} قُيّدت سلفًا بسند المورّد ${coveredBy?.supplier_ref ?? ''} فلا قيدَ مكرّر` + (booked > 0 ? ` (وقُيّد الباقي ${booked.toFixed(3)})` : '')
          : ''),
      { id: locked.id, type: 'goods_receipt_note' }
    )
    return locked
  })
}
export const supplierName = (x: Tx, id: number | null): Promise<string | null> => x.scalar('select name from suppliers where id = $1', [id])

/** ذمّةُ «بضاعة مستلمة بلا فاتورة» الباقية على الأمر */
export async function holdingBalance(x: Tx, orderId: number): Promise<number> {
  const [debit, credit] = await ledgerSums(x, orderId, 'goods_received_not_invoiced')
  return round3(credit - debit)
}
/** ما دخل حسابَ المخزون من هذا الأمر، بالاستلام أو بالسند */
export async function recognizedStock(x: Tx, orderId: number): Promise<number> {
  const [debit, credit] = await ledgerSums(x, orderId, 'inventory')
  return round3(debit - credit)
}
export const receivedOnOrder = async (x: Tx, orderId: number): Promise<number> => receivedValueBefore(await orderItems(x, orderId))

/** قيمةُ ما استُلم من بند، وخصمُه موزَّعٌ على كمّيّته */
export function itemValue(item: Row, received: number): number {
  const discount = item.discount !== null ? num(item.discount) : 0
  const quantity = num(item.quantity)
  if (discount <= 0 || quantity <= 0) return round3(received * num(item.cost))
  const net = lineOf({ cost: num(item.cost), quantity, discount })
  return round3((net * Math.min(received, quantity)) / quantity)
}
export function lineValue(line: Row, items: Map<number, Row>): number {
  const item = line.purchase_order_item_id ? items.get(line.purchase_order_item_id) : undefined
  if (item && item.discount !== null && num(item.discount) > 0)
    return round3(itemValue(item, num(item.received_quantity) + int(line.quantity)) - itemValue(item, num(item.received_quantity)))
  return round3(int(line.quantity) * num(line.cost))
}
export const receivedValueBefore = (items: Iterable<Row>): number =>
  round3([...items].filter((i) => i.product_id).reduce((s, i) => s + itemValue(i, num(i.received_quantity)), 0))

async function prebookedOf(x: Tx, po: Row, items: Map<number, Row>): Promise<number> {
  const before = num(await capitalisedTax(x, po.id))
  return Math.max(0, round3((await recognizedStock(x, po.id)) - receivedValueBefore(items.values()) - before))
}
const capitalisedTax = (x: Tx, orderId: number) =>
  x.scalar('select sum(capitalised_tax) from goods_receipt_notes where purchase_order_id = $1 and status = $2', [orderId, APPROVED])

/** قيدُ السند الذي سبق الاستلامَ إلى المخزون */
async function prebookingEntry(x: Tx, orderId: number): Promise<Row | null> {
  const inventory = await account(x, x.bid, 'inventory')
  if (!inventory) return null
  return x.one(
    `select e.*, i.supplier_ref from journal_entries e left join supplier_invoices i on i.id = e.sourceable_id
      where e.business_id = $1 and e.sourceable_type = $2 and e.sourceable_id in (select id from supplier_invoices where purchase_order_id = $3)
        and e.source = 'سند مورّد' and e.reversed_at is null and e.reverses_id is null
        and exists (select 1 from journal_lines l where l.journal_entry_id = e.id and l.account_id = $4 and l.debit > 0)
      order by e.id asc limit 1`,
    [x.bid, INVOICE, orderId, inventory.id]
  )
}

/** ضريبةُ الأمر لغير المسجَّل تكلفةٌ: تُوزَّع على بضاعة هذا الاستلام بنسبة ما وصل، والباقي للسطر الأخير فلا تضيع بيسة */
export function taxShares(orderTax: number, registered: boolean, items: Map<number, Row>, lines: Row[]): Map<number, number> {
  const none = new Map<number, number>()
  const poTax = round3(orderTax)
  if (poTax <= 0 || registered) return none
  const base = round3([...items.values()].reduce((s, i) => s + itemValue(i, num(i.quantity)), 0))
  const mine = lines.filter((l) => l.product_id && int(l.quantity) > 0).map((l) => [Number(l.id), lineValue(l, items)] as const)
  const current = round3(mine.reduce((s, [, v]) => s + v, 0))
  if (base <= 0 || current <= 0) return none
  const before = receivedValueBefore(items.values())
  const cumulative = (v: number) => round3((poTax * Math.min(v, base)) / base)
  const total = round3(cumulative(before + current) - cumulative(before))
  if (total <= 0) return none
  const shares = new Map<number, number>()
  let given = 0
  for (const [id, v] of mine) {
    const share = id === mine[mine.length - 1][0] ? round3(total - given) : round3((total * v) / current)
    shares.set(id, share)
    given = round3(given + share)
  }
  return shares
}

/** بعد إلغاء سندٍ سبق الاستلام: ما على الرفّ يعود قيدُه */
export async function rebookAfterCancel(x: Tx, orderId: number): Promise<void> {
  const po = await x.one('select * from purchase_orders where business_id = $1 and id = $2 limit 1', [x.bid, orderId])
  if (!po) return
  const covered = num(await x.scalar('select sum(covered_value) from goods_receipt_notes where purchase_order_id = $1 and status = $2', [po.id, APPROVED]))
  if (covered <= 0) return
  const tax = num(await capitalisedTax(x, po.id))
  const gap = Math.min(covered, Math.max(0, round3((await receivedOnOrder(x, po.id)) + tax - (await recognizedStock(x, po.id)))))
  if (gap <= 0) return
  await post(x, {
    bid: x.bid,
    description: x.__('إعادة قيد استلام بعد إلغاء السند — أمر ') + po.number,
    lines: [
      { account: 'inventory', debit: gap },
      { account: 'goods_received_not_invoiced', credit: gap, memo: po.supplier_name || (await supplierName(x, po.supplier_id)) },
    ],
    date: now(),
    source: REBOOK_SOURCE,
    branchId: po.branch_id,
    userId: x.user.id,
    from: { type: ORDER, id: po.id, business_id: x.bid },
  })
}
/** مدينُ الحساب ودائنُه من قيود الأمر: استلاماتِه وسنداتِه وما أُعيد قيدُه باسمه */
async function ledgerSums(x: Tx, orderId: number, key: string): Promise<[number, number]> {
  const acc = await account(x, x.bid, key)
  if (!acc) return [0, 0]
  const row = await x.one(
    `select coalesce(sum(l.debit), 0) as d, coalesce(sum(l.credit), 0) as c from journal_lines l inner join journal_entries j on j.id = l.journal_entry_id
      where l.account_id = $1 and j.business_id = $2
        and ((j.sourceable_type = $3 and j.sourceable_id in (select id from goods_receipt_notes where purchase_order_id = $6))
          or (j.sourceable_type = $4 and j.sourceable_id in (select id from supplier_invoices where purchase_order_id = $6))
          or (j.sourceable_type = $5 and j.sourceable_id = $6))`,
    [acc.id, x.bid, NOTE, INVOICE, ORDER, orderId]
  )
  return [num(row!.d), num(row!.c)]
}

export async function reject(x: Tx, note: Row, reason: string): Promise<Row> {
  return x.tx(async () => {
    const locked = await x.one('select * from goods_receipt_notes where business_id = $1 and id = $2 limit 1 for update', [x.bid, note.id])
    if (!locked) throw notFound('GoodsReceiptNote', note.id)
    if (locked.status !== PENDING)
      throw new ReceiveRefused(locked.status === APPROVED ? x.__('هذا الاستلام معتمَد — دخلت بضاعتُه الرفّ، ولا يُرفض بعدها') : x.__('هذا الاستلام مرفوضٌ مسبقًا'), 'info')
    await x.update('goods_receipt_notes', locked, { status: REJECTED, rejected_at: stamp(), rejected_by: x.user.id, rejection_reason: reason }, NOTE_CASTS)
    await x.log('updated', `رفض الاستلام ${locked.number} — ${reason}`, { id: locked.id, type: 'goods_receipt_note' })
    return locked
  })
}

/** يدخل الرفَّ بتكلفته: المتوسّطُ المرجّح على ما كان؛ وغيرُ المرتبط بالمخزون تتبدّل تكلفتُه وحدها */
async function shelve(x: Tx, branchId: number | null, productId: number, qty: number, cost: number): Promise<void> {
  const p = await x.one('select * from products where business_id = $1 and id = $2 and deleted_at is null limit 1', [x.bid, productId])
  if (!p) return
  const casts = { cost: 'dec3' } as const
  if (!(p.tracks_stock ?? true)) return void (await x.update('products', p, { cost: round3(cost) }, casts))
  await ensureAllocated(x.conn, x.bid, p.id, p.quantity)
  const onHand = int(p.quantity)
  await x.q('update products set quantity = quantity + $2, updated_at = $3 where id = $1', [p.id, qty, stamp()])
  await adjust(x.conn, x.bid, branchId, p.id, qty)
  await x.update('products', p, { cost: weightedCost(onHand, num(p.cost), qty, cost) }, casts)
  await movement(x.conn, { bid: x.bid, branchId, product: p as { id: any; name: any; sku: any }, type: 'إضافة كمية', delta: qty, employee: x.user.name as string | null })
}
