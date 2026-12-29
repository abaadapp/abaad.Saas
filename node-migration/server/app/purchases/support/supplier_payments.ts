/** C11 — App\Support\SupplierPayments: السدادُ من الصندوق أو من بنكٍ يُختار، وعكسُه، وأثرُه في المعاملات */
import { createHash, timingSafeEqual } from 'node:crypto'
import { bankLeaf, fit, post } from '../../console/support/ledger.js'
import { stamp } from '../../console/clock.js'
import { amount3, float14, round3 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { K } from '../constants.js'
import { type DateTime, float, int, key as idKey, lockShop, now, num, parseDate, PERM, phpTrim, Refused, type Row, type Tx } from '../ctx.js'
import { canReversePayments, paysFromChosenAccount, unreceivedStock } from './bill_mode.js'
import { INVOICE, reverse } from './ledger.js'
import { type Ack, clearBill, deskOf, NO_ACK } from './overlap.js'
import * as Invoices from './supplier_invoices.js'

export const SOURCE = K.SUPPLIER_SOURCE
export type From = 'cash' | 'bank'
const given = (v: unknown) => v !== null && v !== undefined && v !== ''

/** BankAccount::displayName */
export function displayName(x: Pick<Tx, '__'>, b: Row): string {
  const has = (v: unknown) => given(v) && v !== '0'
  if (has(b.label)) return b.label
  if (has(b.bank_name)) return has(b.iban) ? `${b.bank_name} ••${Buffer.from(b.iban).subarray(-4).toString()}` : b.bank_name
  return has(b.account_name) ? b.account_name : x.__('حساب بنكي')
}
export const bankOptions = async (x: Tx) =>
  (await x.q('select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id asc', [x.bid])).map((b) => ({
    value: String(b.id),
    label: displayName(x, b),
    primary: Boolean(b.is_primary),
  }))
/** البنكُ المسمّى، أو الرئيسيُّ حين لا يُسمّى */
export async function bankAccount(x: Tx, id: unknown): Promise<Row> {
  const row = given(id)
    ? await x.one('select * from bank_accounts where business_id = $1 and id = $2 limit 1', [x.bid, idKey(id)])
    : await x.one('select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id asc limit 1', [x.bid])
  if (!row) throw new Refused(given(id) ? x.__('هذا الحساب البنكي ليس من حسابات متجرك.') : x.__('لا حساب بنكيًّا للمتجر — أضفه من «المالية» أوّلًا.'))
  return row
}

export const sha256 = (parts: unknown[]) => createHash('sha256').update(parts.join('|')).digest('hex')
export const milli = (amount: number) => Math.trunc(roundN(amount * 1000, 0))
export const fingerprint = (bid: number, invoiceId: number, amount: number, paidAt: DateTime, from: string, bank: unknown): string =>
  sha256([bid, invoiceId, milli(amount), paidAt.toFormat('yyyy-MM-dd'), from, from === 'cash' ? '' : int(bank)])
export function sameHash(a: unknown, b: string): boolean {
  const [x, y] = [Buffer.from(String(a ?? '')), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}
/** السدادُ الذي كُتب بهذا المفتاح من قبل: null إن لم يُكتب، وfalse إن كان لغير هذا الطلب */
export async function replayed(x: Tx, requestKey: string | null, print: string): Promise<Row | false | null> {
  if (requestKey === null) return null
  const prior = await x.one('select * from journal_entries where business_id = $1 and request_key = $2 limit 1', [x.bid, requestKey])
  return prior === null ? null : sameHash(prior.request_fingerprint, print) ? prior : false
}
const cleanKey = (v: unknown) => phpTrim(v) || null
const stale = (x: Tx) => new Refused(x.__('حدّث الصفحة ثم أعد تسجيل السداد.'))

export type PayNow = { now?: boolean; from?: string; bank_account_id?: number | null; amount?: string | null; request_key?: string | null; paid_at?: unknown }
/** اعتمادُ السند ومعه سدادُه إن طُلب، في معاملةٍ واحدة */
export async function approve(x: Tx, invoice: Row, overrideReason: string | null, pay: PayNow = {}, ack: Ack = NO_ACK): Promise<{ invoice: Row; replayed: boolean }> {
  if (!(await paysFromChosenAccount(x))) throw new Refused(x.__('هذا الباب ليس لمتجرك.'))
  const from: From = (pay.from ?? 'bank') === 'cash' ? 'cash' : 'bank'
  const settle = Boolean(pay.now)
  if (settle && !x.may(PERM.INVOICE_PAY)) throw new Refused(x.__('السداد يحتاج صلاحية سداد السندات — اعتمد السند بلا سداد أو اطلبه ممن يملكها.'))
  const bank = from === 'bank' && (given(pay.bank_account_id) || settle) ? await bankAccount(x, pay.bank_account_id) : null
  const amount = settle ? round3(given(pay.amount) ? float(pay.amount) : num(invoice.total)) : 0
  const requestKey = settle ? cleanKey(pay.request_key) : null
  const paidAt = given(pay.paid_at) ? parseDate(pay.paid_at) : now()
  return x.tx(async () => {
    await lockShop(x)
    const prior = await replayed(x, requestKey, fingerprint(x.bid, invoice.id, amount, paidAt, from, bank?.id ?? null))
    if (prior === false) throw stale(x)
    if (prior) return { invoice, replayed: true }
    const approved = await Invoices.approve(x, invoice, overrideReason, ack)
    await Invoices.update(x, approved, { paid_from: settle ? from : bank ? 'bank' : null, ...(bank ? { bank_account_id: bank.id } : {}) })
    if (settle) await payInvoice(x, approved, amount, paidAt, from, bank?.id ?? null, requestKey, ack)
    return { invoice: approved, replayed: false }
  })
}

export async function assertPayable(x: Tx, invoice: Row): Promise<void> {
  if (await unreceivedStock(x, invoice))
    throw new Refused(x.__('بضاعةُ هذا السند لم تُستلم بعد — لا يُسدَّد قبل اعتماد الاستلام (الدفعات المقدَّمة للمورّدين غير مدعومة).'))
}
export const tooMuch = (x: Tx, invoice: Row) => new Refused(x.__('المستحقّ على هذا السند :v فقط', { v: amount3(Invoices.outstanding(invoice)) }))

export async function payInvoice(x: Tx, invoice: Row, given_: number, paidAt: DateTime, from: From, bankId: unknown, requestKey: string | null, ack: Ack = NO_ACK): Promise<{ entry: Row; replayed: boolean }> {
  if (!(await paysFromChosenAccount(x))) throw new Refused(x.__('هذا الباب ليس لمتجرك.'))
  const amount = round3(given_)
  if (amount <= 0) throw new Refused(x.__('مبلغ السداد يجب أن يكون أكبر من صفر'))
  const print = fingerprint(x.bid, invoice.id, amount, paidAt, from, bankId)
  const name = cleanKey(requestKey)
  return x.tx(async () => {
    await lockShop(x)
    const locked = await Invoices.lockInvoice(x, invoice.id)
    const prior = await replayed(x, name, print)
    if (prior === false) throw stale(x)
    if (prior) return { entry: prior, replayed: true }
    return { entry: await postPayment(x, locked, amount, paidAt, from, bankId, name, print, ack), replayed: false }
  })
}

/** قيدُ السداد على سندٍ مقفل، وصفُّه في «المعاملات» */
export async function postPayment(x: Tx, i: Row, amount: number, paidAt: DateTime, from: From, bankId: unknown, requestKey: string | null, print: string, ack: Ack = NO_ACK): Promise<Row> {
  if (i.approval_status !== K.INVOICES.APPROVED) throw new Refused(x.__('لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.'))
  await assertPayable(x, i)
  if (amount - Invoices.outstanding(i) > 0.0005) throw tooMuch(x, i)
  // مصروفٌ يدويٌّ أخرج الثمنَ من قبل: هذا السدادُ يُخرجه ثانيةً
  await clearBill(deskOf(x), i, ack)
  const bank = from === 'cash' ? null : await bankAccount(x, bankId ?? i.bank_account_id)
  const leaf = bank && (await bankLeaf(x, x.bid, bank.id))
  if (bank && !leaf) throw new Refused(x.__('البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك.'))
  const supplier: string | null = await x.scalar('select name from suppliers where id = $1', [i.supplier_id])
  const entry = await post(x, {
    bid: x.bid,
    description: x.__('سداد سند مورّد: ') + i.supplier_ref,
    lines: [
      { account: 'payable', debit: amount, memo: supplier },
      { account: leaf ?? 'cash', credit: amount },
    ],
    date: paidAt,
    source: SOURCE,
    userId: x.user.id,
    from: { type: INVOICE, id: i.id, business_id: x.bid },
  })
  if (requestKey !== null) await stampKey(x, entry, requestKey, print)
  await Invoices.update(x, i, { paid: round3(num(i.paid) + amount) })
  await Invoices.syncStatus(x, i)

  const midnightToday = paidAt.toFormat('yyyy-MM-dd') === now().setZone(paidAt.zone).toFormat('yyyy-MM-dd') && paidAt.toFormat('HH:mm:ss') === '00:00:00'
  const reference = await nextReference(x)
  const seen = await x.one('select id from transactions where business_id = $1 and kind = $2 and journal_entry_id = $3 and deleted_at is null limit 1', [x.bid, K.SUPPLIER_PAYMENT, entry.id])
  if (!seen)
    await x.insert('transactions', {
      business_id: x.bid,
      kind: K.SUPPLIER_PAYMENT,
      journal_entry_id: entry.id,
      reference,
      description: fit(`${x.__('سداد سند مورّد')} ${i.supplier_ref}${supplier ? ' — ' + supplier : ''} — ${x.__('قيد')} ${entry.number}`),
      type: 'مصروف',
      method: bank ? K.PAY.TRANSFER : K.PAY.CASH,
      bank_account_id: bank?.id ?? null,
      amount,
      tax_amount: 0,
      employee_name: x.user.name,
      occurred_at: midnightToday ? stamp() : paidAt.toFormat('yyyy-MM-dd HH:mm:ss'),
    })
  await x.log('updated', `سدّد ${float14(amount)} على السند ${i.supplier_ref}${bank ? ' من ' + displayName(x, bank) : ' نقدًا'} — قيد ${entry.number}`, { id: i.id, type: 'supplier_invoice' })
  return entry
}
export async function stampKey(x: Tx, entry: Row, requestKey: string, print: string): Promise<void> {
  await x.q('update journal_entries set request_key = $2, request_fingerprint = $3, updated_at = $4 where id = $1', [entry.id, requestKey, print, stamp()])
}
/** Transaction::nextReference */
export async function nextReference(x: Tx): Promise<string> {
  await lockShop(x)
  const last = await x.scalar(`select reference from transactions where business_id = $1 and reference like 'TRX-%' order by id desc limit 1`, [x.bid])
  return 'TRX-' + String((last ? int(String(last).slice(4)) : 0) + 1).padStart(6, '0')
}

export async function reversePayment(x: Tx, invoice: Row, entryId: number, reason: string): Promise<Row> {
  if (!(await canReversePayments(x))) throw new Refused(x.__('هذا الباب ليس لمتجرك.'))
  return x.tx(async () => {
    await lockShop(x)
    const i = await Invoices.lockInvoice(x, invoice.id)
    const entry = await x.one(
      'select * from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 and reverses_id is null and id = $5 limit 1',
      [x.bid, INVOICE, i.id, SOURCE, idKey(entryId)]
    )
    if (!entry) throw new Refused(x.__('هذه الدفعة ليست على هذا السند.'))
    if (await x.one('select 1 from supplier_settlement_payment_lines where journal_entry_id = $1 limit 1', [entry.id]))
      throw new Refused(x.__('هذه الدفعة من تسويةٍ شهريّة — تُعكس من صفحة التسوية.'))
    const amount = round3(num(await x.scalar('select sum(debit) from journal_lines where journal_entry_id = $1', [entry.id])))
    const back = await reverse(x, entry.id, now(), x.user.id, x.__('عكس سداد: ') + reason)
    if (!back) throw new Refused(x.__('عُكست هذه الدفعة من قبل.'))
    await Invoices.update(x, i, { paid: round3(Math.max(0, num(i.paid) - amount)) })
    await Invoices.syncStatus(x, i)
    await x.log('updated', `عكس دفعة ${float14(amount)} على السند ${i.supplier_ref} (قيد ${entry.number} ← ${back.number}) — ${reason}`, { id: i.id, type: 'supplier_invoice' })
    return back
  })
}

// ───── ما تعرضه الشاشات ─────
export type Payment = { id: number; invoice: number; number: string; at: string; amount: number; from: string | null; reversed: boolean }
/** دفعاتُ السندات بتاريخها، ومن أين خرجت كلٌّ منها */
export async function paymentsOf(x: Tx, invoiceIds: number[]): Promise<Payment[]> {
  if (!invoiceIds.length) return []
  const rows = await x.q(
    `select e.id, e.sourceable_id, e.number, e.entry_date, e.reversed_at, (select sum(debit) from journal_lines where journal_entry_id = e.id) as amount,
            a.id as account_id, a.system_key, a.name as account_name
       from journal_entries e
       left join lateral (select account_id from journal_lines where journal_entry_id = e.id and credit > 0 order by id limit 1) c on true
       left join accounts a on a.id = c.account_id
      where e.business_id = $1 and e.sourceable_type = $2 and e.sourceable_id = any($3) and e.source = $4 and e.reverses_id is null
      order by e.entry_date asc, e.id asc`,
    [x.bid, INVOICE, invoiceIds, SOURCE]
  )
  const banks = new Map(
    (await x.q('select * from bank_accounts where business_id = $1 and account_id is not null', [x.bid])).map((b) => [Number(b.account_id), displayName(x, b)])
  )
  return rows.map((e) => ({
    id: Number(e.id),
    invoice: Number(e.sourceable_id),
    number: String(e.number),
    at: e.entry_date,
    amount: round3(num(e.amount)),
    from: e.account_id === null ? null : (banks.get(Number(e.account_id)) ?? (e.system_key === 'cash' ? x.__('الصندوق') : e.account_name)),
    reversed: e.reversed_at !== null,
  }))
}
export const payments = async (x: Tx, invoice: Row) => (await paymentsOf(x, [invoice.id])).map(({ invoice: _, ...p }) => p)
