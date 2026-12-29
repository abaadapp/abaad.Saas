/** C11 — App\Support\SupplierSettlements: تسويةُ الشهر — اعتمادُها، وسدادُها موزَّعًا على سنداتها، وعكسُه */
import { createHash } from 'node:crypto'
import { DateTime, stamp } from '../../console/clock.js'
import { amount3, float14, round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { columnDate, float, Forbidden, int, key as idKey, lockShop, notFound, now, num, parseDate, PERM, phpTrim, Refused, type Row, type Tx } from '../ctx.js'
import { hasSettlements, unreceivedStock } from './bill_mode.js'
import { reverse } from './ledger.js'
import { type Ack, NO_ACK } from './overlap.js'
import * as Invoices from './supplier_invoices.js'
import { bankAccount, bankOptions, displayName, milli, postPayment, sameHash, sha256 } from './supplier_payments.js'

const S = K.SETTLEMENTS
const APPROVED = K.INVOICES.APPROVED
export const enabled = hasSettlements

/** أوّلُ الشهر التالي بتوقيت مسقط */
export const readyAt = (month: string): DateTime => DateTime.fromISO(`${month.trim()}-01T00:00:00`, { zone: S.TZ }).plus({ months: 1 })
export const isReady = (s: Row): boolean => DateTime.now() >= readyAt(s.month)
export const today = (): string => now().setZone(S.TZ).toFormat('yyyy-MM-dd')
const iso = (d: DateTime) => d.toFormat("yyyy-MM-dd'T'HH:mm:ssZZ")
const isoStamp = (v: string | null) => (v === null ? null : iso(DateTime.fromSQL(v, { zone: now().zone })))

export const members = (x: Tx, s: Row, lock = false) =>
  x.q(`select * from supplier_invoices where business_id = $1 and settlement_id = $2 and approval_status = $3 order by id asc${lock ? ' for update' : ''}`, [
    s.business_id,
    s.id,
    APPROVED,
  ])
const sum = (rows: Row[], f: (r: Row) => number) => round3(rows.reduce((t, r) => t + f(r), 0))
export type Totals = { count: number; total: number; paid: number; due: number }
export const totalsOf = (m: Row[]): Totals => ({
  count: m.length,
  total: sum(m, (i) => num(i.total)),
  paid: sum(m, (i) => Math.min(num(i.paid), num(i.total))),
  due: sum(m, Invoices.outstanding),
})
export function stateOf(status: string, t: Totals): string {
  if (status !== S.APPROVED) return S.OPEN
  if (t.count === 0) return S.CANCELLED
  if (t.due <= 0.0005) return S.PAID
  return t.paid > 0 ? S.PARTLY_PAID : S.APPROVED
}
async function find(x: Tx, id: unknown): Promise<Row> {
  const s = await x.one('select * from supplier_settlements where business_id = $1 and id = $2 limit 1 for update', [x.bid, idKey(id)])
  if (!s) throw notFound('SupplierSettlement', id)
  return s
}
const subject = (s: Row) => ({ id: Number(s.id), type: 'supplier_settlement' })

export async function approve(x: Tx, id: number): Promise<Row> {
  if (!x.may(PERM.INVOICE_VIEW) || !x.may(PERM.INVOICE_APPROVE)) throw new Forbidden(x.__('اعتمادُ التسوية يحتاج صلاحية اعتماد السندات.'))
  return x.tx(async () => {
    await lockShop(x)
    const s = await find(x, id)
    if (s.status === S.APPROVED) throw new Refused(x.__('هذه التسوية معتمَدةٌ من قبل.'))
    if (!isReady(s)) throw new Refused(x.__('لم يحنْ موعدُ اعتماد هذه التسوية — تُعتمد من بداية الشهر التالي.'))
    const m = await members(x, s, true)
    if (!m.length) throw new Refused(x.__('لا سنداتٍ معتمَدةً في هذه التسوية.'))
    const total = sum(m, (i) => num(i.total))
    await x.update('supplier_settlements', s, { status: S.APPROVED, approved_at: stamp(), approved_by: x.user.id, approved_total: total, approved_count: m.length }, {
      approved_at: 'datetime',
      approved_total: 'dec3',
    })
    await x.log(
      'updated',
      `اعتمد تسوية سندات الموردين ${s.month}${Number(s.sequence) > 1 ? ` (تكميليّة ${s.sequence})` : ''} — ${m.length} سندًا بقيمة ${total.toFixed(3)}`,
      subject(s)
    )
    return s
  })
}

/** الأقدمُ استحقاقًا فإصدارًا؛ وما لا استحقاقَ له بعدها */
export const oldestFirst = (m: Row[]): Row[] => {
  const keys = (i: Row) => [i.due_at === null ? '1' : '0', i.due_at ?? '', i.issued_at]
  return [...m].sort((a, b) => {
    const [p, q] = [keys(a), keys(b)]
    for (let n = 0; n < 3; n++) if (p[n] !== q[n]) return p[n] < q[n] ? -1 : 1
    return Number(a.id) - Number(b.id)
  })
}
/** المبلغُ على السندات القابلة للسداد، الأقدمَ فالأقدم */
export function allocate(payable: Row[], amount: number): { parts: Map<number, number>; left: number } {
  let left = round3(amount)
  const parts = new Map<number, number>()
  for (const i of oldestFirst(payable.filter((p) => Invoices.outstanding(p) > 0.0005))) {
    if (left <= 0.0005) break
    const take = round3(Math.min(left, Invoices.outstanding(i)))
    parts.set(Number(i.id), take)
    left = round3(left - take)
  }
  return { parts, left }
}
async function payable(x: Tx, m: Row[]): Promise<Row[]> {
  const out: Row[] = []
  for (const i of m) if (!(await unreceivedStock(x, i))) out.push(i)
  return out
}
async function custom(x: Tx, m: Row[], parts: Map<number, number>, amount: number) {
  let total = 0
  for (const [id, part] of parts) {
    const i = m.find((r) => Number(r.id) === id)
    if (!i) throw new Refused(x.__('سندٌ ليس من هذه التسوية في التوزيع.'))
    if (part <= 0) throw new Refused(x.__('مبلغُ كلّ سندٍ في التوزيع أكبر من صفر.'))
    if (await unreceivedStock(x, i))
      throw new Refused(x.__('بضاعةُ هذا السند لم تُستلم بعد — لا يُسدَّد قبل اعتماد الاستلام (الدفعات المقدَّمة للمورّدين غير مدعومة).'))
    const due = Invoices.outstanding(i)
    if (part - due > 0.0005) throw new Refused(x.__('المستحقّ على السند :n :v فقط', { n: i.supplier_ref, v: amount3(due) }))
    total += part
  }
  if (Math.abs(round3(total) - amount) > 0.0005) throw new Refused(x.__('مجموعُ التوزيع يجب أن يساوي مبلغ السداد.'))
  return parts
}
/** json_encode لخريطةٍ من معرّفٍ إلى مبلغ، بترتيبها */
export const jsonParts = (parts: Map<number, number>) => `{${[...parts].map(([k, v]) => `"${k}":${v}`).join(',')}}`
export const lineKey = (key: string, invoiceId: number) =>
  `${Buffer.byteLength(key) <= 40 ? key : createHash('sha256').update(key).digest('hex').slice(0, 40)}:${invoiceId}`

export type PayInput = { amount: unknown; request_key: unknown; from?: unknown; bank_account_id?: unknown; paid_at?: unknown; allocations: Map<number, number> }
export async function pay(x: Tx, settlementId: number, input: PayInput, ack: Ack = NO_ACK): Promise<{ replayed: boolean }> {
  if (!x.may(PERM.INVOICE_PAY)) throw new Forbidden(x.__('السداد يحتاج صلاحية سداد السندات.'))
  const amount = round3(float(input.amount))
  if (amount <= 0) throw new Refused(x.__('مبلغ السداد يجب أن يكون أكبر من صفر'))
  const key = phpTrim(input.request_key)
  if (key === '' || Buffer.byteLength(key) > 64) throw new Refused(x.__('حدّث الصفحة ثم أعد تسجيل السداد.'))
  const from = (input.from ?? 'bank') === 'cash' ? 'cash' : 'bank'
  const bank = from === 'bank' ? await bankAccount(x, input.bank_account_id ?? null) : null
  const paidAt = input.paid_at ? parseDate(input.paid_at).startOf('day') : parseDate(today())
  const chosen = input.allocations.size ? new Map([...input.allocations].map(([id, v]) => [id, round3(v)] as const).sort((a, b) => a[0] - b[0])) : null
  const print = sha256([x.bid, settlementId, milli(amount), paidAt.toFormat('yyyy-MM-dd'), from, bank?.id ?? '', chosen === null ? 'oldest' : jsonParts(chosen)])
  return x.tx(async () => {
    await lockShop(x)
    const prior = await x.one('select * from supplier_settlement_payments where business_id = $1 and request_key = $2 limit 1', [x.bid, key])
    if (prior) {
      if (Number(prior.settlement_id) !== settlementId || !sameHash(prior.request_fingerprint, print)) throw new Refused(x.__('حدّث الصفحة ثم أعد تسجيل السداد.'))
      return { replayed: true }
    }
    const s = await find(x, settlementId)
    if (s.status !== S.APPROVED) throw new Refused(x.__('لا يُسدَّد من تسويةٍ لم تُعتمد — اعتمدها أوّلًا.'))
    const m = await members(x, s, true)
    let parts: Map<number, number>
    if (chosen) parts = await custom(x, m, chosen, amount)
    else {
      const got = allocate(await payable(x, m), amount)
      if (got.left > 0.0005) throw new Refused(x.__('المستحقّ القابل للسداد في هذه التسوية :v فقط', { v: amount3(round3(amount - got.left)) }))
      parts = got.parts
    }
    const payment = await x.insert('supplier_settlement_payments', {
      business_id: x.bid,
      settlement_id: s.id,
      request_key: key,
      request_fingerprint: print,
      paid_from: from,
      bank_account_id: bank?.id ?? null,
      amount,
      paid_at: columnDate(paidAt.toFormat('yyyy-MM-dd')),
      paid_by: x.user.id,
    })
    for (const [id, part] of parts) {
      const i = m.find((r) => Number(r.id) === id)!
      const entry = await postPayment(x, i, part, paidAt, from, bank?.id ?? null, lineKey(key, id), print, ack)
      await x.insert('supplier_settlement_payment_lines', { payment_id: payment.id, supplier_invoice_id: id, journal_entry_id: entry.id, amount: part })
    }
    await x.log('updated', `سدّد ${float14(amount)} من تسوية سندات الموردين ${s.month}${bank ? ' من ' + displayName(x, bank) : ' نقدًا'} على ${parts.size} سندًا`, subject(s))
    return { replayed: false }
  })
}

export async function reversePayment(x: Tx, settlementId: number, paymentId: number, reason: string): Promise<void> {
  if (!x.may(PERM.INVOICE_PAY) || !x.may(PERM.JOURNAL_REVERSE)) throw new Forbidden(x.__('عكسُ الدفعة يحتاج صلاحيتَي السداد وعكس القيود معًا.'))
  await x.tx(async () => {
    await lockShop(x)
    const s = await find(x, settlementId)
    const p = await x.one('select * from supplier_settlement_payments where business_id = $1 and settlement_id = $2 and id = $3 limit 1 for update', [x.bid, s.id, idKey(paymentId)])
    if (!p) throw notFound('SupplierSettlementPayment', paymentId)
    if (p.reversed_at !== null) throw new Refused(x.__('عُكست هذه الدفعة من قبل.'))
    const lines = await x.q('select * from supplier_settlement_payment_lines where payment_id = $1 order by supplier_invoice_id asc', [p.id])
    const invoices = new Map(
      (await x.q('select * from supplier_invoices where business_id = $1 and id = any($2) order by id asc for update', [x.bid, lines.map((l) => l.supplier_invoice_id)])).map((i) => [
        Number(i.id),
        i,
      ])
    )
    for (const line of lines) {
      if (!(await reverse(x, line.journal_entry_id, now(), x.user.id, x.__('عكس سداد: ') + reason))) throw new Refused(x.__('عُكست هذه الدفعة من قبل.'))
      const i = invoices.get(Number(line.supplier_invoice_id))!
      await Invoices.update(x, i, { paid: round3(Math.max(0, num(i.paid) - num(line.amount))) })
      await Invoices.syncStatus(x, i)
    }
    await x.update('supplier_settlement_payments', p, { reversed_at: stamp(), reversed_by: x.user.id }, { reversed_at: 'datetime' })
    await x.log('updated', `عكس دفعة ${num(p.amount).toFixed(3)} من تسوية سندات الموردين ${s.month} — ${reason}`, subject(s))
  })
}

// ───── ما تعرضه الشاشات ─────
export async function row(x: Tx, s: Row) {
  const t = totalsOf(await members(x, s))
  const ready = isReady(s)
  return {
    id: Number(s.id),
    month: String(s.month),
    sequence: Number(s.sequence),
    supplementary: Number(s.sequence) > 1,
    status: stateOf(s.status, t),
    stored_status: String(s.status),
    ready,
    ready_at: iso(readyAt(s.month)),
    needs_approval: s.status === S.OPEN && ready && t.count > 0,
    count: t.count,
    total: t.total,
    paid: t.paid,
    due: t.due,
    approved_at: isoStamp(s.approved_at),
    approved_total: s.approved_total !== null ? num(s.approved_total) : null,
    approved_count: s.approved_count === null ? null : int(s.approved_count),
  }
}
export async function detail(x: Tx, s: Row) {
  const invoices = await x.q(
    `select i.*, s.name as supplier_name, b.name as branch_name from supplier_invoices i left join suppliers s on s.id = i.supplier_id
       left join branches b on b.id = i.branch_id and b.deleted_at is null
      where i.business_id = $1 and i.settlement_id = $2 order by i.issued_at asc, i.id asc`,
    [x.bid, s.id]
  )
  const live = invoices.filter((i) => i.approval_status === APPROVED)
  const names = new Map((await x.q('select * from bank_accounts where business_id = $1', [x.bid])).map((b) => [Number(b.id), displayName(x, b)]))
  const paid = await x.q('select * from supplier_settlement_payments where business_id = $1 and settlement_id = $2 order by id asc', [x.bid, s.id])
  const lines = await x.q('select * from supplier_settlement_payment_lines where payment_id = any($1) order by id asc', [paid.map((p) => p.id)])
  const shown = []
  for (const i of invoices)
    shown.push({
      id: Number(i.id),
      supplier: i.supplier_name,
      supplier_ref: String(i.supplier_ref),
      issued_at: i.issued_at,
      due_at: i.due_at,
      nature: i.purchase_nature,
      branch: i.branch_name,
      total: num(i.total),
      paid: num(i.paid),
      remaining: i.approval_status === APPROVED ? Invoices.outstanding(i) : 0,
      cancelled: i.approval_status !== APPROVED,
      status: String(i.status),
      payable: i.approval_status === APPROVED && !(await unreceivedStock(x, i)),
    })
  return {
    ...(await row(x, s)),
    invoices: shown,
    oldest_first: oldestFirst(live).map((i) => Number(i.id)),
    payments: paid.map((p) => ({
      id: Number(p.id),
      paid_at: p.paid_at,
      amount: num(p.amount),
      from: p.paid_from === 'cash' ? x.__('الصندوق') : (names.get(Number(p.bank_account_id)) ?? null),
      reversed: p.reversed_at !== null,
      lines: lines
        .filter((l) => Number(l.payment_id) === Number(p.id))
        .map((l) => ({ invoice_id: Number(l.supplier_invoice_id), amount: num(l.amount), entry_id: Number(l.journal_entry_id) })),
    })),
    banks: await bankOptions(x),
  }
}
