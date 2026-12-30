/** C6 — تحصيلُ العملاء: ‎CustomerPayments::record/cancel‎ و‎CollectionRows::record‎ وبابا ‎CustomerInvoiceController::pay/cancelPayment‎ */
import { cancelPayment as cancelRules, pay as payRules } from '../core/validation/generated/admin_customer_invoice_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { day, now, parse, stamp } from '../console/clock.js'
import { amount3, baisa } from '../t3/money.js'
import { Abort } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { ISSUED, outstanding, SUMS } from './figures.js'
import { action, blank, dateOf, empty, filled, guarded, key, Missing, num, Refused, refusal, round3, sha, type Api, type Row } from './kit.js'
import { bankLeaf, post, reverse } from './ledger.js'
import { clearingEntry } from '../finance/cheques.js'
import { award } from '../console/support/loyalty.js'
import { reversePayment } from './loyalty.js'
import { enabled, ENTRY, PARTIAL, register, returned } from '../finance/support/paymob_refunds.js'
import { afterPayment, assertPortable } from './preparation.js'
import { syncDues } from './render/dues.js'

export const PAYMOB = 'Paymob'
const MODEL = 'App\\Models\\CustomerPayment', SOURCE = 'تحصيل عميل'
const CASH = 'نقدي', CHEQUE = 'شيك', TRANSFER = 'تحويل', PENDING = 'تحت التحصيل', BOUNCED = 'مرتجع', BANK_TRANSFER = 'تحويل بنكي'
const NEAR = 0.0005, REPEAT_WINDOW = 600

/** ‎CollectionLooksRepeated‎ — يُسأل الموظّف قبل أن يُكتب ثانيةً */
class LooksRepeated extends Refused {}

/** ما يعرّف المحاولة كاملةً، وما يعرّف «المطابق» وحده */
function prints(a: Api, customer: Row, amount: number, data: Row, invoiceId: number | null, leaveExcess: boolean, confirmed: boolean) {
  const text = (k: string) => String(data[k] ?? '').trim()
  const signature = sha({ business: a.bid, customer: customer.id, invoices: invoiceId === null ? [] : [invoiceId], amount: baisa(amount), method: data.method })
  const fingerprint = sha({
    business: a.bid, customer: customer.id, amount: baisa(amount), method: data.method, bank_account: blank(data.bank_account_id) ? null : key(data.bank_account_id),
    occurred_at: text('occurred_at'), cheque_due_at: text('cheque_due_at'), external_reference: text('external_reference'), notes: text('notes'),
    invoices: invoiceId === null ? [] : { [invoiceId]: baisa(num(data.amount)) }, auto: true, leave_excess: leaveExcess, user: a.c.user.id, confirmed_new: confirmed,
  })
  return { signature, fingerprint }
}

/** ‎nextNumber‎ — بعد آخر صفٍّ لا أكبر رقم، تحت قفل المتجر */
export async function receiptNumber({ x, bid }: Api): Promise<string> {
  await x.q('select id from businesses where id = $1 for update', [bid])
  const last = (await x.one("select number from customer_payments where business_id = $1 and number like 'RCPT-%' order by id desc limit 1", [bid]))?.number
  return 'RCPT-' + String((last ? Math.trunc(num(last.slice(5))) : 0) + 1).padStart(6, '0')
}
/** ‎allocate‎ — ما سُمّي بنصيبه، وإلّا فالأقدمُ استحقاقًا أوّلًا. `exact` يرفض ما لا يُطابق؛ وبلاه يُتخطّى ما لا يُخصَّص له ويبقى المالُ رصيدًا */
async function allocate({ x, bid }: Api, payment: Row, { amount, shares, auto = true, exact = false, leaveExcess = false }: Collection): Promise<number[]> {
  const named = new Map(shares)
  if (!named.size && !auto) return []
  const ids = named.size ? [...named.keys()]
    : (await x.q('select id from customer_invoices where business_id = $1 and customer_id = $2 and status = $3 order by due_at, id', [bid, payment.customer_id, ISSUED])).map((r) => r.id as number)
  let left = amount
  const paid: number[] = []
  for (const id of ids) {
    if (left <= 0) break
    await x.q('select id from customer_invoices where business_id = $1 and id = $2 for update', [bid, id])
    const invoice = await x.one(`select i.*, ${SUMS} from customer_invoices i where i.business_id = $1 and i.id = $2`, [bid, id])
    if (!invoice || invoice.status !== ISSUED) {
      if (!exact) continue
      throw new Refused(invoice ? x.__('الفاتورة :n ليست صادرة — لا يُحصَّل عليها.', { n: invoice.number || invoice.id }) : x.__('هذه الفاتورة ليست من فواتير متجرك.'))
    }
    const n = invoice.number
    if (invoice.customer_id !== payment.customer_id) throw new Refused(x.__('الفاتورة :n ليست على هذا العميل.', { n }))
    const due = outstanding(invoice), wanted = named.has(id) ? round3(named.get(id)!) : due
    if (leaveExcess && due <= NEAR) throw new Refused(x.__('الفاتورة :n مدفوعة بالكامل — لا يُترك عليها زائدٌ رصيدًا. لدفعةٍ مقدّمة سجّل «تحصيلًا على حساب العميل».', { n }))
    if (exact && !leaveExcess && wanted > due + NEAR)
      throw new Refused(due <= NEAR ? x.__('الفاتورة :n مدفوعة بالكامل — لا يُحصَّل عليها شيء.', { n }) : x.__('المتبقي على الفاتورة :n هو :left — لا يُحصَّل عليها أكثر منه.', { n, left: amount3(due) }))
    const share = round3(Math.min(wanted, due, left))
    if (share <= 0) continue
    await x.insert('customer_payment_allocations', { customer_payment_id: payment.id, customer_invoice_id: id, amount: share })
    paid.push(id)
    left = round3(left - share)
  }
  return paid
}
/** ‎CollectionRows::record‎ — دخلٌ في «الحركات» لما ليس بيعَ طلبٍ سبق أن دخل؛ والشيكُ يدخل يومَ يُحصَّل */
export async function incomeRow(a: Api, payment: Row, entryId: number): Promise<void> {
  const { x, bid } = a
  if (payment.method === CHEQUE) return
  const direct = await x.q(
    `select a.amount, i.number from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id
      where a.customer_payment_id = $1 and i.business_id = $2 and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id) order by i.id`, [payment.id, bid])
  const amount = round3(Math.min(direct.reduce((sum, r) => sum + num(r.amount), 0), num(payment.amount)))
  if (amount <= 0) return
  const name = (await x.one('select name from customers where business_id = $1 and id = $2 and deleted_at is null', [bid, payment.customer_id]))?.name
  const reference = payment.external_reference
  const description = `${a.t('تحصيل فاتورة')} ${[...new Set(direct.map((r) => r.number).filter(Boolean))].join('، ')}${name ? ' — ' + name : ''}${empty(reference) ? '' : ` — ${a.t('مرجع')} ${reference}`}`
  await x.insert('transactions', {
    business_id: bid, customer_payment_id: payment.id, reference: payment.number, description: [...description].slice(0, 255).join(''), kind: 'customer_collection', type: 'دخل',
    method: payment.method === TRANSFER ? BANK_TRANSFER : payment.method, bank_account_id: payment.bank_account_id, amount, tax_amount: 0, employee_name: a.c.user.id === null ? null : a.c.user.name,
    // يومُ اليوم يأخذ ساعتَه، وما قبله منتصفُ ليله
    occurred_at: payment.occurred_at === day(now()) ? stamp() : payment.occurred_at, journal_entry_id: entryId,
  })
}

/** ما يأخذه ‎CustomerPayments::record‎ */
export type Collection = {
  customer: Row
  amount: number
  /** نقدي، بطاقة، تحويل (أو «تحويل بنكي» كما يسمّيها الطلب)، شيك، Paymob — وما سواها «نقدي» */
  method: string
  bankAccountId?: number | null
  /** اليومُ إن لم يُذكر */
  occurredAt?: string | null
  chequeDueAt?: string | null
  reference?: string | null
  notes?: string | null
  /** [الفاتورة، نصيبُها]؛ وفارغةً مع `auto` يُوزَّع على الأقدم */
  shares: [number, number][]
  auto?: boolean
  exact?: boolean
  leaveExcess?: boolean
  userId: number | null
  attempt?: { key: string; fingerprint: string; signature: string }
  /** يُسأل قبل تكرار تحصيلٍ مطابقٍ قريب */
  askIfRepeated?: boolean
}
/**
 * ‎CustomerPayments::write‎ — التحصيلُ وتخصيصُه وقيدُه ودخلُه وسجلُّه في معاملةٍ واحدة (نقطةُ حفظٍ إن كان المنادي في معاملة).
 * **على المنادي** `afterPayment(a, payment.id)` من preparation.ts بعد تثبيت معاملته هو (‎DB::afterCommit‎).
 */
export function collect(a: Api, ask: Collection): Promise<Row> {
  const { x, bid } = a, { customer, amount, userId, attempt } = ask
  const asked = ask.method === BANK_TRANSFER ? TRANSFER : ask.method, method = [CASH, 'بطاقة', TRANSFER, CHEQUE, PAYMOB].includes(asked) ? asked : CASH, cheque = method === CHEQUE
  return x.tx(async () => {
    if (ask.askIfRepeated) {
      await x.q('select id from businesses where id = $1 for update', [bid])
      await x.q('select id from customers where id = $1 and business_id = $2 for update', [customer.id, bid])
    }
    const bank = method === CASH || method === PAYMOB ? null
      : (ask.bankAccountId ?? (await x.one('select id from bank_accounts where business_id = $1 and active = true and is_primary = true limit 1', [bid]))?.id ?? null)
    const payment = await x.insert('customer_payments', {
      business_id: bid, customer_id: customer.id, request_key: attempt?.key ?? null, request_fingerprint: attempt?.fingerprint ?? null, request_signature: attempt?.signature ?? null, number: await receiptNumber(a), amount, method,
      bank_account_id: bank, occurred_at: ask.occurredAt ?? day(now()), external_reference: ask.reference ?? null, notes: ask.notes ?? null, created_by: userId, cheque_status: cheque ? PENDING : null, cheque_due_at: cheque ? (ask.chequeDueAt ?? null) : null,
    })
    const paid = await allocate(a, payment, ask)
    if (ask.askIfRepeated && attempt) {
      const earlier = await x.one(
        `select p.number, p.created_at, p.created_by, u.name from customer_payments p left join users u on u.id = p.created_by and u.deleted_at is null
          where p.business_id = $1 and p.customer_id = $2 and p.request_signature = $3 and p.id <> $4 and p.cancelled_at is null
            and (p.cheque_status is null or p.cheque_status <> $5) and p.created_at >= $6 order by p.id desc limit 1`,
        [bid, customer.id, attempt.signature, payment.id, BOUNCED, stamp(now().minus({ seconds: REPEAT_WINDOW }))])
      if (earlier)
        throw new LooksRepeated(x.__('سُجّل قبل قليل تحصيلٌ مطابق: :n الساعة :time بيد :who — بالمبلغ والوسيلة نفسيهما. لم يُكتب شيء. إن كان هذا تحصيلًا جديدًا فاختر «هذا تحصيل جديد».', {
          n: earlier.number, time: earlier.created_at.slice(11, 16), who: earlier.name ?? x.__('مستخدم'),
        }))
    }
    await assertPortable(x, bid, paid)
    const account = method === CASH ? 'cash' : cheque ? 'cheques_receivable' : method === PAYMOB ? 'paymob_clearing' : ((await bankLeaf(x, bid, bank)) ?? 'bank')
    const entry = await post(x, {
      bid, description: x.__('تحصيل ') + payment.number, lines: [{ account, debit: amount }, { account: 'receivable', credit: amount }], date: parse(payment.occurred_at), source: SOURCE,
      userId, from: { type: MODEL, id: payment.id, business_id: bid },
    })
    await incomeRow(a, payment, entry.id)
    await syncDues(a, payment.id, paid)
    await a.log('created', `سجّل تحصيلًا ${payment.number} من ${customer.name} بمبلغ ${amount}`, payment.id, 'customer_payment')
    return payment
  })
}
/** ‎written‎ — المفتاحُ نفسُه: إعادةُ إرسالٍ تعيد ما كُتب، أو محاولةٌ أخرى تُردّ */
async function written({ x, bid, c }: Api, requestKey: string, fingerprint: string): Promise<Row | null> {
  const p = await x.one('select * from customer_payments where business_id = $1 and request_key = $2 limit 1', [bid, requestKey])
  if (!p) return null
  if (p.created_by !== null && p.created_by !== c.user.id) throw new Refused(x.__('مفتاح هذا التحصيل يخصّ محاولةً سجّلها غيرك — افتح نافذة التحصيل من جديد.'))
  if (p.request_fingerprint !== null && p.request_fingerprint !== fingerprint) throw new Refused(x.__('مفتاح هذا التحصيل استُعمل لتحصيلٍ بتفاصيل أخرى — لم يُكتب شيء. افتح نافذة التحصيل من جديد.'))
  return p
}
type Ask = { customer: Row; amount: number; data: Row; invoiceId: number | null; leaveExcess: boolean; confirmed: boolean }
async function record(a: Api, ask: Ask): Promise<{ payment: Row; replayed: boolean }> {
  if (ask.amount <= 0) throw new Refused(a.t('مبلغ التحصيل يجب أن يكون أكبر من صفر.'))
  const requestKey = String(ask.data.request_key).trim()
  const both = prints(a, ask.customer, ask.amount, ask.data, ask.invoiceId, ask.leaveExcess, ask.confirmed)
  const before = await written(a, requestKey, both.fingerprint)
  if (before) return { payment: before, replayed: true }
  let payment: Row
  try {
    const { data, amount, invoiceId } = ask
    payment = await collect(a, {
      customer: ask.customer, amount, method: data.method, bankAccountId: filled(data.bank_account_id) ? key(data.bank_account_id) : null, occurredAt: (data.occurred_at ?? null) === null ? null : dateOf(data.occurred_at),
      chequeDueAt: filled(data.cheque_due_at) ? dateOf(data.cheque_due_at) : null, reference: data.external_reference, notes: data.notes, shares: invoiceId === null ? [] : [[invoiceId, amount]], exact: invoiceId !== null,
      leaveExcess: ask.leaveExcess, userId: a.c.user.id, attempt: { key: requestKey, ...both }, askIfRepeated: !ask.confirmed,
    })
  } catch (e: any) {
    if (e?.code !== '23505') throw e
    // سبقه توأمُه بالمفتاح نفسه وهو ينتظر
    const twin = await written(a, requestKey, both.fingerprint)
    if (twin) return { payment: twin, replayed: true }
    throw new Refused(a.t('تعذّر تسجيل التحصيل الآن — أعد المحاولة.'))
  }
  await afterPayment(a, payment.id)
  return { payment, replayed: false }
}

export const pay = action(async (a) => {
  const { x, bid, c, t } = a
  const user = c.user
  if (!may(user, 'customerPayment.create')) throw new Abort(403)
  const data = await a.request.validateSet(payRules({ bid }))
  const invalid = (field: string, message: string) => ValidationException.withMessages({ [field]: message }, c.locale)
  const customer = await x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [bid, key(data.customer_id)])
  if (!customer) throw invalid('customer_id', t('هذا العميل ليس من عملاء متجرك.'))
  const invoiceId = empty(data.customer_invoice_id) ? null : key(data.customer_invoice_id)
  if (invoiceId !== null) {
    // من أُسند إلى فروعٍ بعينها لا يحصّل على فرعٍ سواها
    const branch = (await x.one('select branch_id from customer_invoices where business_id = $1 and id = $2', [bid, invoiceId]))?.branch_id ?? null
    const mine = branch === null ? [] : (await x.q('select u.branch_id as id, b.deleted_at from branch_user u join branches b on b.id = u.branch_id where u.user_id = $1', [user.id]))
    if (mine.length && !mine.some((b) => b.id === branch && b.deleted_at === null)) throw invalid('amount', t('هذه الفاتورة على فرعٍ لست مُسنَدًا إليه — لا تُحصَّل منك.'))
  }
  const yes = (v: unknown) => !empty(v) && v !== false
  let done: { payment: Row; replayed: boolean }
  try {
    done = await record(a, { customer, amount: round3(num(data.amount)), data, invoiceId, leaveExcess: invoiceId !== null && yes(data.leave_excess), confirmed: yes(data.confirm_new) })
  } catch (e) {
    const message = refusal(e)
    if (message === null) throw e
    const out = invalid(e instanceof LooksRepeated ? 'duplicate' : 'amount', message)
    if (e instanceof LooksRepeated) out.status = 409
    throw out
  }
  const { payment, replayed } = done
  const n = payment.number
  if (replayed) return { back: true, toast: { msg: t('هذا التحصيل سُجّل من قبل (:n) — ولم يُكتب ثانيةً.', { n }), type: 'info' } }
  const shares = await x.q('select a.amount, i.number from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id where a.customer_payment_id = $1 order by a.id', [payment.id])
  const left = round3(num(payment.amount) - round3(shares.reduce((sum, s) => sum + num(s.amount), 0)))
  const spread = shares.map((s) => `${s.number}: ${s.amount}`).join('، ')
  return {
    back: true,
    toast: { msg: t('سُجّل التحصيل :n', { n }) + (spread ? ' — ' + spread : '') + (left > 0 ? ' — ' + t('وبقي :n رصيدًا للعميل', { n: left }) : ''), type: 'success' },
  }
})

/** إلغاءُ تحصيلٍ داخل معاملة المنادي: قيدٌ عاكسٌ ونقاطُه وذممُه؛ والتحصيلُ نفسُه يبقى ملغًى لا محذوفًا */
async function undo(a: Api, id: number, reason: string): Promise<void> {
  const { x, bid, c, t } = a
  const payment = (await x.one('select * from customer_payments where id = $1 for update', [id]))!
  if (payment.cancelled_at !== null) return
  // شيكٌ دخل البنكَ لا يُلغى قبل أن يخرج منه: عكسُ القبض وحده يعيد الذمّةَ ويُبقي المالَ في البنك
  if (payment.method.trim() === 'شيك' && (await clearingEntry(x, bid, payment.id)))
    throw new Refused(t('هذا الشيك سُجّل صرفُه في البنك — أعِده إلى التحصيل من شاشة «الشيكات» أوّلًا، ثم ألغِه أو سجّل ارتداده.'))
  const entry = await x.one('select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 order by id desc limit 1', [bid, MODEL, payment.id, SOURCE])
  if (entry) await reverse(x, entry.id, { userId: c.user.id, reason: x.__('إلغاء تحصيل ') + payment.number })
  await x.update('customer_payments', payment, { cancelled_at: stamp(), cancelled_by: c.user.id, cancellation_reason: reason }, { cancelled_at: 'datetime' })
  await reversePayment(x, payment)
  await syncDues(a, payment.id, (await x.q('select customer_invoice_id as id from customer_payment_allocations where customer_payment_id = $1', [payment.id])).map((r) => r.id))
  await a.log('deleted', `ألغى تحصيل ${payment.number} — ${reason}`, payment.id, 'customer_payment')
}
export const cancelPayment = action(async (a) => {
  const { x, bid, c, t } = a
  if (!may(c.user, 'customerPayment.cancel')) throw new Abort(403)
  const { reason } = await a.request.validateSet(cancelRules())
  const found = await x.one('select * from customer_payments where business_id = $1 and id = $2', [bid, key(c.http.params.id)])
  if (!found) throw new Missing('CustomerPayment')
  return guarded('reason', async () => {
  await x.tx(async () => {
    await undo(a, found.id, reason)
  })
  return { back: true, toast: { msg: t('أُلغي التحصيل'), type: 'success' } }
  })
})

/**
 * يُنقص تحصيلَ الرابط بقدرٍ رُدّ منه: يُلغى بقيده العاكس ويُكتب ما بقي تحصيلًا جديدًا على الرابط نفسه، أو لا يُكتب إن لم يبقَ شيء.
 * داخل معاملة المنادي، والرابطُ مقفولٌ عنده. والنقاطُ: ما اكتسبه الأوّلُ سُحب بإلغائه، ويكتسب ما بقي حين ينادي المنادي award
 */
export async function lowerLink(a: Api, id: number, by: number, reason: string): Promise<Row | null> {
  const { x, bid, c, t } = a
  const l = (await x.one('select * from customer_payment_links where id = $1 for update', [id]))!, old = l.customer_payment_id === null ? null : await x.one('select * from customer_payments where id = $1 for update', [l.customer_payment_id])
  if (!old || old.cancelled_at !== null) throw new Refused(t('لا تحصيلَ قائمًا على هذا الرابط.'))
  const rest = round3(num(old.amount) - by)
  if (rest < -NEAR) throw new Refused(t('التحصيل القائم أقلُّ ممّا بقي من الدفعة — راجعه.'))
  await undo(a, old.id, reason)
  if (rest < NEAR) return null
  const customer = (await x.one('select * from customers where id = $1 and business_id = $2', [l.customer_id, bid]))!
  const payment = await collect(a, { customer, amount: rest, method: PAYMOB, reference: l.provider_transaction_id, notes: `${t('ما بقي من رابط دفع')} ${l.reference}`, shares: l.customer_invoice_id === null ? [] : [[l.customer_invoice_id, rest]], userId: c.user.id })
  const meta = l.meta === null ? {} : typeof l.meta === 'string' ? JSON.parse(l.meta) : l.meta
  await x.update('customer_payment_links', l, { customer_payment_id: payment.id, ...(meta.loyalty === 'awarded' ? { meta: JSON.stringify({ ...meta, loyalty: 'pending' }) } : {}) }, { meta: 'json' })
  return payment
}

/**
 * رُدّ جزءٌ من دفعة رابطٍ والعميلُ ما زال مدينًا به: يُلغى التحصيلُ بقيده العاكس ويُكتب ما بقي تحصيلًا جديدًا على الرابط نفسه، معًا أو لا شيء.
 * فتعود الفاتورةُ مدينةً بما رُدّ، ولا يُعدَّل قيدٌ قديم. (ولمن أُلغي جزءٌ من فاتورته: إشعارٌ دائن، لا هذا)
 */
export const keepRest = action(async (a) => {
  const { x, bid, c, t } = a
  // حيث فُتحت المعالجةُ المحاسبيّة فبابُه «ماذا كان؟» وحدَه: يعرف ما قُرّر من قبل
  if (!enabled(PARTIAL, bid) || enabled(ENTRY, bid)) throw new Abort(404)
  if (!may(c.user, 'customerPayment.cancel') || !may(c.user, 'customerPayment.create')) throw new Abort(403)
  const id = key(c.http.params.id)
  if (!(await x.one('select id from customer_payment_links where business_id = $1 and id = $2', [bid, id]))) throw new Missing('CustomerPaymentLink')
  return guarded('payment', async () => {
    const kept = await x.tx(async () => {
      // ترتيبُ الأقفال كما في الإشعار والإلغاء: الرابط، ثمّ التحصيل، ثمّ المتجر (عند القيد)
      const l = (await x.one('select * from customer_payment_links where id = $1 for update', [id]))!
      await register(x, 'link', id, 'backfill')
      const back = returned((await x.q('select kind, amount from paymob_refunds where customer_payment_link_id = $1', [id])) as any), old = l.customer_payment_id === null ? null : await x.one('select * from customer_payments where id = $1 for update', [l.customer_payment_id])
      if (l.status !== 'paid' || !l.is_live || !old || old.cancelled_at !== null || back === null || back <= 0) throw new Refused(t('لا استرجاعَ معروفَ المبلغ على تحصيلٍ قائم لهذا الرابط.'))
      const rest = round3(num(l.amount) - back)
      if (rest <= 0) throw new Refused(t('رُدّت الدفعة كلُّها — ألغِ التحصيل.'))
      if (Math.abs(num(old.amount) - rest) < NEAR) return null
      if (Math.abs(num(old.amount) - num(l.amount)) > NEAR && num(old.amount) < rest) throw new Refused(t('التحصيل القائم أقلُّ ممّا بقي من الدفعة — راجعه.'))
      const payment = (await lowerLink(a, id, round3(num(old.amount) - rest), t('ردّت Paymob :a من الدفعة', { a: amount3(back) })))!
      await a.log('updated', `أبقى ${amount3(rest)} من تحصيل ${old.number} بعد أن ردّت Paymob ${amount3(back)} — التحصيل ${payment.number}`, payment.id, 'customer_payment')
      return payment
    })
    if (kept) await award(x, id).catch((e) => x.report(e))
    return { back: true, toast: kept ? { msg: t('بقي التحصيل :n، وعاد ما رُدّ على الفاتورة', { n: kept.number }), type: 'success' } : { msg: t('عولج هذا الاسترجاع من قبل'), type: 'info' } }
  })
})
