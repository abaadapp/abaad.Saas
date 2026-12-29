/** C7 — شيكاتُ العملاء: Admin\ChequeController وApp\Support\Cheques وCollectionRows::record للشيك المحصَّل */
import * as rules from '../core/validation/generated/admin_cheque_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { trim } from '../core/validation/php.js'
import { num, type Row } from '../console/ctx.js'
import { day, now, stamp, type DateTime } from '../console/clock.js'
import { bankLeaf, LedgerRefused } from '../console/support/ledger.js'
import { round3 } from '../t3/money.js'
import { Abort, type Reply } from '../settings/http.js'
import { idParam } from '../settings/rows.js'
import { PAYMENT_CANCEL, PAYMENT_CREATE } from './constants.js'
import { carbon, id, query, runtimeMessage, toast, type F } from './core.js'
import { displayName } from './support/bank.js'
import { assertNoWaiting } from './support/boutique.js'
import { cut, post, reverse } from './support/ledger.js'

export const PAYMENT = 'App\\Models\\CustomerPayment'
const METHOD = 'شيك'
const PENDING = 'تحت التحصيل'
const CLEARED = 'محصَّل'
const BOUNCED = 'مرتجع'
const STATUSES = [PENDING, CLEARED, BOUNCED]
const SOON_DAYS = 7
const LIVE = `business_id = $1 and method = '${METHOD}' and cancelled_at is null`

export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  const asked = query(f, 'status') ?? ''
  const status = STATUSES.includes(asked) ? asked : PENDING
  const rows = await x.q(
    `select p.*, c.name as customer from (select * from customer_payments where ${LIVE} and cheque_status = $2) p left join customers c on c.id = p.customer_id and c.deleted_at is null order by p.cheque_due_at is null, p.cheque_due_at asc, p.id desc limit 300`,
    [bid, status]
  )
  const pending = await x.q(`select amount, cheque_due_at as due from customer_payments where ${LIVE} and cheque_status = $2`, [bid, PENDING])
  const today = day(now())
  const horizon = day(now().plus({ days: SOON_DAYS }))
  const overdue = pending.filter((p) => p.due !== null && p.due < today)
  const sum = (list: Row[]) => round3(list.reduce((t, p) => t + num(p.amount), 0))
  return {
    page: 'Admin/Finance/Cheques',
    props: {
      status,
      statuses: STATUSES,
      summary: {
        pending_count: pending.length,
        pending_total: sum(pending),
        overdue_count: overdue.length,
        overdue_total: sum(overdue),
        soon_count: pending.filter((p) => p.due !== null && p.due >= today && p.due <= horizon).length,
        bounced_count: await x.count(`select count(*) as n from customer_payments where ${LIVE} and cheque_status = $2`, [bid, BOUNCED]),
      },
      soonDays: SOON_DAYS,
      cheques: rows.map((p) => ({
        id: p.id,
        number: p.number,
        customer: p.customer ?? '—',
        amount: num(p.amount),
        reference: p.external_reference,
        received_at: p.occurred_at,
        due_at: p.cheque_due_at,
        overdue: p.cheque_due_at !== null && p.cheque_status === PENDING && p.cheque_due_at < today,
        settled_at: null, // العمودُ بلا تحويلٍ في النموذج، فـoptional(نصّ)->format تعيد null دائمًا (LARAVEL-DIFFERENCES ج٧)
        note: p.cheque_note,
        status: p.cheque_status,
      })),
      bankAccounts: (await x.q('select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id asc', [bid])).map((a) => ({
        value: String(a.id),
        label: displayName(x, a),
      })),
    },
  }
}

const refuse = (f: F, key: string, e: unknown) => ValidationException.withMessages({ [key]: runtimeMessage(e, f.t) }, f.c.locale)
async function chequeOf(f: F): Promise<Row> {
  const p = await f.x.one(`select * from customer_payments where business_id = $1 and method = '${METHOD}' and id = $2 limit 1`, [f.bid, idParam(id(f))])
  if (!p) throw new Abort(404, 'No query results for model [App\\Models\\CustomerPayment].')
  return p
}
function guard(f: F, p: Row, message: string, expected = PENDING) {
  if (trim(p.method) !== METHOD) throw new LedgerRefused(f.t('هذا التحصيل ليس شيكًا.'))
  if (p.cancelled_at !== null) throw new LedgerRefused(f.t('هذا التحصيل ملغًى.'))
  if (p.cheque_status !== expected) throw new LedgerRefused(message)
}
async function lock(f: F, p: Row, message: string, expected = PENDING): Promise<Row> {
  const fresh = await f.x.one('select * from customer_payments where id = $1 limit 1 for update', [p.id])
  if (!fresh) throw new LedgerRefused(f.t('لم يعد هذا التحصيل موجودًا.'))
  guard(f, fresh, message, expected)
  return fresh
}
const SUBJECT = 'customer_payment'

/** ما دخل البنكَ من الشيك: يخرج من «شيكات تحت التحصيل» إلى ورقة البنك، ثمّ صفُّ الحركة لما لا طلبَ وراءه */
export async function clear(f: F): Promise<Reply> {
  if (!f.may(PAYMENT_CREATE)) throw new Abort(403)
  const { x, bid } = f
  const data = await f.r.validateSet(rules.clear())
  const p = await chequeOf(f)
  const message = f.t('لا يُحصَّل إلّا شيكٌ تحت التحصيل.')
  try {
    guard(f, p, message)
    const at = data.cleared_on ? carbon(data.cleared_on) : now()
    await x.tx(async () => {
      const fresh = await lock(f, p, message)
      const account = (data.bank_account_id ?? null) === null ? p.bank_account_id : await ownBank(f, data.bank_account_id)
      const amount = round3(num(p.amount))
      const entry = await post(x, {
        bid,
        description: f.t('تحصيل شيك ') + p.number,
        lines: [
          { account: (await bankLeaf(x, bid, account)) ?? 'bank', debit: amount },
          { account: 'cheques_receivable', credit: amount },
        ],
        date: at,
        source: 'تحصيل شيك',
        userId: f.uid,
        from: { type: PAYMENT, id: p.id, business_id: bid },
      })
      await x.update('customer_payments', fresh, { cheque_status: CLEARED, cheque_settled_at: stamp(at), bank_account_id: account })
      await recordCollection(f, fresh, entry.id, at)
      await assertNoWaiting(x, p.id)
      await x.log('updated', `حصّل شيك ${p.number} بمبلغ ${p.amount}`, { subjectId: p.id, subjectType: SUBJECT })
    })
  } catch (e) {
    throw refuse(f, 'cleared_on', e)
  }
  return toast(f.t('حُصّل الشيك :n', { n: p.number }))
}
async function ownBank(f: F, asked: unknown): Promise<number> {
  const wanted = Math.trunc(num(asked))
  if (!(await f.x.has('select 1 from bank_accounts where business_id = $1 and id = $2 limit 1', [f.bid, wanted]))) throw new LedgerRefused(f.t('هذا الحساب البنكي ليس من حسابات متجرك.'))
  return wanted
}
/** CollectionRows::record — صفُّ الدخل لفواتيرَ لا طلباتِ وراءها، مرّةً واحدة */
export async function recordCollection(f: F, p: Row, entryId: number, at: DateTime): Promise<void> {
  const { x, bid } = f
  const existing = await x.one('select * from transactions where customer_payment_id = $1 limit 1', [p.id])
  if (existing) {
    // شيكٌ أُعيد إلى التحصيل ثمّ صُرف: صفُّه نفسُه يعود بيوم صرفه الجديد وحسابه وقيده
    if (existing.deleted_at !== null) {
      await x.update('transactions', existing, { deleted_at: null })
      await x.update('transactions', existing, { occurred_at: stamp(at), bank_account_id: p.bank_account_id, journal_entry_id: entryId }, { occurred_at: 'datetime' })
    }
    return
  }
  const from = `from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id where a.customer_payment_id = $1 and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id)`
  const income = round3(Math.max(0, Math.min(num(await x.value(`select sum(a.amount) ${from} and i.business_id = $2`, [p.id, bid])), num(p.amount))))
  if (income <= 0) return
  const midnight = day(at) === day(now()) && at.toFormat('HH:mm:ss') === '00:00:00'
  const numbers = [...new Set((await x.q(`select i.number ${from} order by i.id asc`, [p.id])).map((r) => r.number).filter(Boolean))]
  const customer = await x.value('select name from customers where business_id = $1 and id = $2 and deleted_at is null limit 1', [bid, p.customer_id])
  const text = `${f.t('تحصيل فاتورة')} ${numbers.join('، ')}${customer ? ' — ' + customer : ''}${p.external_reference ? ` — ${f.t('مرجع')} ${p.external_reference}` : ''}`
  await x.insert('transactions', {
    business_id: bid,
    customer_payment_id: p.id,
    reference: p.number,
    description: cut(text, 255),
    kind: 'customer_collection',
    type: 'دخل',
    method: p.method,
    bank_account_id: p.bank_account_id,
    amount: income,
    tax_amount: 0,
    employee_name: f.c.user.name,
    occurred_at: stamp(midnight ? now() : at),
    journal_entry_id: entryId,
  })
}
const CLEARING = 'تحصيل شيك'
/** Cheques::clearingEntry — قيدُ صرف الشيك القائم ما لم يُعكس */
export const clearingEntry = (x: Pick<F['x'], 'one'>, bid: number, paymentId: number): Promise<Row | null> =>
  x.one(
    'select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 and reverses_id is null and reversed_at is null order by id desc limit 1',
    [bid, PAYMENT, paymentId, CLEARING]
  )
/** Cheques::unclear — صرفٌ سُجّل ولم يثبت: يعود الشيكُ «تحت التحصيل» بعكس قيد صرفه، وصفُّه في الحركة يُخفى ولا يُمحى */
export async function unclear(f: F): Promise<Reply> {
  if (!f.may(PAYMENT_CANCEL)) throw new Abort(403)
  const { x, bid } = f
  const data = await f.r.validateSet(rules.unclear())
  const p = await chequeOf(f)
  const message = f.t('لا يُعاد إلى التحصيل إلّا شيكٌ سُجّل صرفُه.')
  try {
    guard(f, p, message, CLEARED)
    const reason = trim(data.reason)
    if (reason === '') throw new LedgerRefused(f.t('اكتب سبب إعادة الشيك إلى التحصيل.'))
    await x.tx(async () => {
      await x.q('select id from businesses where id = $1 for update', [bid])
      const fresh = await lock(f, p, message, CLEARED)
      const entry = await clearingEntry(x, bid, p.id)
      if (!entry) throw new LedgerRefused(f.t('لا قيدَ صرفٍ قائمًا لهذا الشيك — راجع المحاسب.'))
      await reverse(x, entry.id, now(), f.uid, reason)
      await x.update('customer_payments', fresh, { cheque_status: PENDING, cheque_settled_at: null })
      const row = await x.one('select * from transactions where customer_payment_id = $1 and deleted_at is null limit 1', [p.id])
      if (row) await x.update('transactions', row, { deleted_at: stamp() })
      await assertNoWaiting(x, p.id)
      await x.log('updated', `أعاد الشيك ${p.number} إلى التحصيل — ${reason}`, { subjectId: p.id, subjectType: SUBJECT })
    })
  } catch (e) {
    throw refuse(f, 'reason', e)
  }
  return toast(f.t('عاد الشيك :n إلى التحصيل وخرج مبلغه من البنك في الدفتر', { n: p.number }), 'warning')
}
export async function bounce(f: F): Promise<Reply> {
  if (!f.may(PAYMENT_CANCEL)) throw new Abort(403)
  const { x, bid } = f
  const data = await f.r.validateSet(rules.bounce())
  const p = await chequeOf(f)
  const message = f.t('لا يرتدّ إلّا شيكٌ تحت التحصيل.')
  try {
    guard(f, p, message)
    const reason = trim(data.reason)
    await x.tx(async () => {
      const fresh = await lock(f, p, message)
      const entry = await x.one('select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 order by id desc limit 1', [bid, PAYMENT, p.id, 'تحصيل عميل'])
      if (entry) await reverse(x, entry.id, now(), f.uid, f.t('ارتداد شيك ') + p.number)
      await x.update('customer_payments', fresh, { cheque_status: BOUNCED, cheque_settled_at: stamp(), cheque_note: cut(reason, 200) })
      await assertNoWaiting(x, p.id)
      await x.log('updated', `شيك مرتجع ${p.number} — ${reason}`, { subjectId: p.id, subjectType: SUBJECT })
    })
  } catch (e) {
    throw refuse(f, 'reason', e)
  }
  return toast(f.t('سُجّل ارتداد الشيك :n — وعادت الذمّة على العميل', { n: p.number }), 'warning')
}
