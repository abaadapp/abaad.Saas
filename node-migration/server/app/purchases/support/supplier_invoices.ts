/** C11 — App\Support\SupplierInvoices ونموذجُ SupplierInvoice: السندُ من تسجيله إلى قيده وعكسِه */
import { post, type Line } from '../../console/support/ledger.js'
import { expenseAccount } from '../../console/support/books.js'
import { parse, stamp } from '../../console/clock.js'
import { amount3, float14, round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { columnDate, DateTime, float, lockShop, now, num, notFound, PERM, phpTrim, Refused, type Row, type Tx } from '../ctx.js'
import { assertNature, chosen } from './bill_mode.js'
import * as Receipts from './goods_receipts.js'
import { INVOICE, reverse } from './ledger.js'
import { type Ack, clearBill, deskOf, NO_ACK } from './overlap.js'
import { openFor } from './settlement_open.js'
import { vatEnabled } from './settings.js'

const { PENDING, APPROVED, REJECTED, CANCELLED, MATCHED, WARNING, BLOCKED, TOLERANCE } = K.INVOICES
const N = K.NATURE
export const CASTS = { issued_at: 'date', due_at: 'date', subtotal: 'dec3', tax: 'dec3', total: 'dec3', paid: 'dec3', approved_at: 'datetime', rejected_at: 'datetime', override_at: 'datetime' } as const

// ───── النموذج ─────
export const outstanding = (i: Row): number => round3(Math.max(0, num(i.total) - num(i.paid)))
export const owed = (i: Row): boolean => i.approval_status === APPROVED
export const isOverdue = (i: Row): boolean => owed(i) && i.due_at !== null && outstanding(i) > 0 && parse(i.due_at) < DateTime.now()
export const update = (x: Tx, invoice: Row, changes: Row) => x.update('supplier_invoices', invoice, changes, CASTS)
export function syncStatus(x: Tx, i: Row) {
  return update(x, i, { status: outstanding(i) <= 0.0005 ? 'مدفوع' : num(i.paid) > 0 ? 'جزئي' : 'غير مدفوع' })
}
const lock = async (x: Tx, id: number): Promise<Row> => {
  const row = await x.one('select * from supplier_invoices where business_id = $1 and id = $2 limit 1 for update', [x.bid, id])
  if (!row) throw notFound('SupplierInvoice', id)
  return row
}
export { lock as lockInvoice }
const subject = (i: Row) => ({ id: Number(i.id), type: 'supplier_invoice' })

export async function create(x: Tx, d: Row): Promise<Row> {
  const subtotal = round3(float(d.subtotal))
  const tax = round3(float(d.tax))
  const total = round3(subtotal + tax)
  if (total <= 0) throw new Refused(x.__('السند بلا مبلغ لا يُسجَّل'))
  return x.tx(async () => {
    const invoice = await x.insert('supplier_invoices', {
      business_id: x.bid,
      supplier_id: d.supplier_id,
      purchase_order_id: d.purchase_order_id ?? null,
      supplier_ref: d.supplier_ref,
      issued_at: columnDate(d.issued_at),
      due_at: columnDate(d.due_at),
      subtotal,
      tax,
      total,
      notes: d.notes ?? null,
      attachment: d.attachment ?? null,
      attachment_name: d.attachment_name ?? null,
      purchase_nature: d.purchase_nature ?? null,
      branch_id: d.branch_id ?? null,
      expense_type: (d.purchase_nature ?? null) === N.OPERATING ? (d.expense_type ?? null) : null,
      product_id: d.product_id ?? null,
      approval_status: PENDING,
      submitted_by: x.user.id,
    })
    const found = await match(x, invoice)
    await update(x, invoice, { match_status: found.status, match_notes: found.notes.join('\n') })
    await x.log('created', `سجّل سند مورّد ${invoice.supplier_ref} بقيمة ${float14(total)} — بانتظار الاعتماد`, subject(invoice))
    return invoice
  })
}

/** المقابلة الثلاثيّة: السندُ بأمره وبما استُلم منه */
export async function match(x: Tx, invoice: Row): Promise<{ status: string; notes: string[] }> {
  const po = invoice.purchase_order_id
    ? await x.one(
        `select o.*, (select sum(quantity) from purchase_order_items where purchase_order_id = o.id) as ordered,
                (select sum(received_quantity) from purchase_order_items where purchase_order_id = o.id) as received
           from purchase_orders o where o.business_id = $1 and o.id = $2`,
        [invoice.business_id, invoice.purchase_order_id]
      )
    : null
  if (!po && invoice.purchase_nature === N.STOCK) return { status: BLOCKED, notes: [x.__('مشتريات مخزونية لم يُعتمد لها استلام بعد')] }
  if (!po) return { status: MATCHED, notes: [] }
  const notes: string[] = []
  let blocked = false
  const block = (note: string) => {
    notes.push(note)
    blocked = true
  }
  if (Number(po.supplier_id ?? 0) !== Number(invoice.supplier_id)) block(x.__('السند لمورّدٍ غير مورّد أمر الشراء'))
  const diff = round3(round3(num(invoice.total)) - round3(num(po.total)))
  if (diff > TOLERANCE) block(x.__('فاتورة المورد أعلى من أمر الشراء بـ :v', { v: amount3(diff) }))
  else if (diff < -TOLERANCE) notes.push(x.__('فاتورة المورد أقلّ من أمر الشراء بـ :v', { v: amount3(Math.abs(diff)) }))
  const ordered = num(po.ordered)
  const received = num(po.received)
  const units = (n: number) => amount3(n).replace(/0+$/, '').replace(/\.+$/, '')
  if (ordered > 0 && received + TOLERANCE < ordered) {
    notes.push(x.__('تم استلام :got من :want وحدة فقط', { got: units(received), want: units(ordered) }))
    if (diff >= -TOLERANCE) block(x.__('والسند بقيمة أمر الشراء كاملًا'))
  }
  if (ordered > 0 && received <= 0) block(x.__('لم يُعتمد أيُّ استلامٍ على هذا الأمر بعد'))
  return { status: blocked ? BLOCKED : notes.length ? WARNING : MATCHED, notes }
}

export async function approve(x: Tx, given: Row, overrideReason: string | null, ack: Ack = NO_ACK): Promise<Row> {
  return x.tx(async () => {
    await lockShop(x)
    const i = await lock(x, given.id)
    if (i.approval_status === APPROVED) throw new Refused(x.__('هذا السند معتمدٌ مسبقًا'))
    if ([REJECTED, CANCELLED].includes(i.approval_status)) throw new Refused(x.__('هذا السند مرفوضٌ أو ملغًى — لا يُعتمد'))
    const total = round3(num(i.subtotal) + num(i.tax))
    if (Math.abs(total - num(i.total)) > TOLERANCE) throw new Refused(x.__('إجمالي السند لا يساوي مجموعه — لا يُعتمد'))
    if (total <= 0) throw new Refused(x.__('السند بلا مبلغ لا يُعتمد'))
    const nature = i.purchase_nature
    await assertNature(x, i)
    // مصروفٌ يدويٌّ سبقه بالثمن نفسِه: اعتمادُه يكتب التكلفةَ ثانيةً
    await clearBill(deskOf(x), i, ack)
    const found = await match(x, i)
    if (found.status === BLOCKED) {
      const reason = phpTrim(overrideReason)
      if (reason === '') throw new Refused(x.__('السند لا يطابق أمره: :why — اكتب سبب التجاوز إن أردت اعتماده.', { why: found.notes.join('، ') }))
      if (!x.may(PERM.INVOICE_OVERRIDE)) throw new Refused(x.__('تجاوزُ عدم المطابقة ليس من صلاحياتك — اطلبه ممّن يملكه.'))
      await update(x, i, { override_by: x.user.id, override_at: stamp(), override_reason: reason })
      await x.log('updated', `تجاوز عدم مطابقة السند ${i.supplier_ref} — ${reason}`, subject(i))
    }

    // ضريبةُ غير المسجَّل من تكلفته، وضريبةُ المسجَّل تُستردّ
    const tax = round3(num(i.tax))
    const registered = await vatEnabled(x)
    const cost = registered ? round3(total - tax) : total
    const waiting = i.purchase_order_id ? Math.max(0, await Receipts.holdingBalance(x, i.purchase_order_id)) : 0
    const clear = round3(Math.min(cost, waiting))
    const memo = await Receipts.supplierName(x, i.supplier_id)
    const lines: Line[] = []
    if (nature === N.OPERATING || nature === N.DIRECT_NONSTOCK)
      lines.push({ account: nature === N.OPERATING ? await expenseAccount(x, i.expense_type, x.bid) : 'direct_purchases', debit: cost, memo })
    else {
      if (clear > 0) lines.push({ account: 'goods_received_not_invoiced', debit: clear, memo })
      const rest = round3(cost - clear)
      if (rest > 0) lines.push({ account: 'inventory', debit: rest, memo })
    }
    if (registered && tax > 0) lines.push({ account: 'tax_input', debit: tax })
    lines.push({ account: 'payable', credit: total })
    await post(x, {
      bid: x.bid,
      description: x.__('سند مورّد: ') + i.supplier_ref,
      lines,
      date: parse(i.issued_at),
      source: 'سند مورّد',
      branchId: i.branch_id,
      userId: x.user.id,
      from: { type: INVOICE, id: i.id, business_id: x.bid },
    })
    const mode = await chosen(x)
    await update(x, i, {
      settlement_mode: mode,
      settlement_id: mode === K.MODE.MONTHLY ? (await openFor(x, i)).id : null,
      approval_status: APPROVED,
      approved_at: stamp(),
      approved_by: x.user.id,
      match_status: found.status,
      match_notes: found.notes.join('\n'),
    })
    await syncStatus(x, i)
    await x.log('updated', `اعتمد سند المورّد ${i.supplier_ref} بقيمة ${float14(total)}`, subject(i))
    return i
  })
}

export async function reject(x: Tx, given: Row, reason: string): Promise<Row> {
  return x.tx(async () => {
    const i = await lock(x, given.id)
    if (i.approval_status === APPROVED) throw new Refused(x.__('هذا السند معتمَد — قيدُه في الدفتر، ولا يُرفض بعده'))
    if (i.approval_status === REJECTED) throw new Refused(x.__('هذا السند مرفوضٌ مسبقًا'))
    await update(x, i, { approval_status: REJECTED, rejected_at: stamp(), rejected_by: x.user.id, rejection_reason: reason })
    await x.log('updated', `رفض سند المورّد ${i.supplier_ref} — ${reason}`, subject(i))
    return i
  })
}

/** إلغاءُ المعتمَد: يُعكس قيدُه، وما كان على الرفّ بقيده يعود إلى «بلا فاتورة» */
export async function cancel(x: Tx, given: Row, reason: string): Promise<Row> {
  return x.tx(async () => {
    await lockShop(x)
    const i = await lock(x, given.id)
    if (i.approval_status !== APPROVED) throw new Refused(x.__('لا يُلغى إلّا سندٌ معتمَد — وغيرُ المعتمَد يُرفض أو يُحذف'))
    if (num(i.paid) > 0) throw new Refused(x.__('سُدّد من هذا السند — لا يُلغى بعد أن خرج مقابله مال'))
    const live = await x.q(
      `select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = 'سند مورّد' and reversed_at is null order by id asc`,
      [x.bid, INVOICE, i.id]
    )
    for (const e of live) await reverse(x, e.id, now(), x.user.id, x.__('إلغاء سند مورّد: ') + reason)
    if (i.purchase_order_id) await Receipts.rebookAfterCancel(x, i.purchase_order_id)
    await update(x, i, { approval_status: CANCELLED, rejection_reason: reason, rejected_at: stamp(), rejected_by: x.user.id })
    await x.log('updated', `ألغى سند المورّد ${i.supplier_ref} — ${reason}`, subject(i))
    return i
  })
}
export const receivedValue = async (x: Tx, orderId: number): Promise<number> =>
  round3(
    num(
      await x.scalar(
        `select sum(i.quantity * i.cost) from goods_receipt_notes n inner join goods_receipt_note_items i on i.goods_receipt_note_id = n.id where n.purchase_order_id = $1 and n.status = $2`,
        [orderId, K.RECEIPTS.APPROVED]
      )
    )
  )
