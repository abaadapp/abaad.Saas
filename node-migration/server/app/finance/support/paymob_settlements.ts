/**
 * C7 — تسوياتُ Paymob: App\Support\PaymobSettlements. كلُّه في القاعدة، ولا نداءَ لبوّابةِ الدفع هنا.
 * كلُّ تحويلٍ يسمّي مدفوعاته، والمدفوعةُ في تسويةٍ واحدة (فهرسٌ فريد)، ولا يُرحَّل ما لم يتأكّد أين مالُه: «معلّقة» أو «مسوّدة» حتى يُراجَع.
 */
import { enabled as vatOn } from '../../invoices/vat.js'
import { env, num, type Row } from '../../console/ctx.js'
import { parse, stamp, type DateTime } from '../../console/clock.js'
import { assertOpen, bankLeaf, LedgerRefused } from '../../console/support/ledger.js'
import { trim } from '../../core/validation/php.js'
import { amount3, round3 } from '../../t3/money.js'
import type { F } from '../core.js'
import { displayName } from './bank.js'
import { carbon } from './dates.js'
import { account, balance, cut, post as postEntry } from './ledger.js'

import { BANK_MATCH, COUNTED, enabled, ENTRY, FEE_TAX, LEFT, OFFERED, SETTLE, widened } from './paymob_refunds.js'
import { payments, unexplained, type Paid } from './paymob_position.js'
import { follow } from './paymob_entries.js'
import { matches } from './paymob_bank.js'

export const SETTLEMENT = 'App\\Models\\PaymobSettlement'
const ORDER = 'App\\Models\\Order'
const TRANSACTION = 'App\\Models\\Transaction'
const PAYMENT = 'App\\Models\\CustomerPayment'
export const POSTED = 'posted'
export const HELD = 'held'
const CANCELLED = 'cancelled'
const DRAFT = 'draft'
export const LEGACY = 'legacy'
const UNSURE = 'unknown'
const CLEARING = 'clearing'
const BANK = 'bank'
export const CHUNK = 500
const BATCH = 300
const SUBJECT = 'paymob_settlement'
const CASTS = { gross: 'dec3', fee: 'dec3', net: 'dec3', settled_on: 'date' } as const

type Picked = { type: string; id: number }
export type Payment = Picked & { key: string; amount: number; label: string; paid_at: string | null; paid_ts: string | null; booked: string; account_id: number | null; reason: string | null; legacy: number[] }
const refuse = (message: string) => new LedgerRefused(message)
const same = (a: number, b: number) => Math.round(round3(a) * 1000) === Math.round(round3(b) * 1000)
/** الاسترجاعُ سطرٌ في التسوية: لمن فُتح له */
const refunds = (f: F) => enabled(SETTLE, f.bid)
const column = (type: string) => (type === 'refund' ? 'paymob_refund_id' : type === 'intent' ? 'store_payment_intent_id' : 'customer_payment_link_id')
const filled = (v: unknown): v is string => v !== null && v !== undefined && trim(String(v)) !== ''
const lockShop = async (f: F) => {
  await f.x.q('select id from businesses where id = $1 for update', [f.bid])
  // تسويةٌ ألغاها الإصدارُ السابق (بعد رجوعٍ إليه) حرّر المدفوعةَ وبقي استرجاعُها محجوزًا: لا يعرفه. يُحرَّر هنا قبل أيّ كتابة
  if (enabled(SETTLE, f.bid)) await f.x.q(`update paymob_settlement_items i set paymob_refund_id = null from paymob_settlements s where s.id = i.paymob_settlement_id and s.business_id = $1 and s.status = 'cancelled' and i.paymob_refund_id is not null`, [f.bid])
  // وما عولج هناك أو سقط إثباتُه: يُكتب فرقُه قبل أن يُحكم على المدفوعات
  await follow(f, f.uid)
}
const accountOf = async (f: F, key: string): Promise<Row> => {
  const a = await account(f.x, f.bid, key)
  if (!a) throw refuse(f.t('حسابٌ غير موجود في الشجرة: :key', { key }))
  return a
}

/** ‎(bool) env(…)‎: كلُّ قيمةٍ صدقٌ إلّا ما تقرؤه Laravel كذبًا أو فراغًا */
export const paused = () => !['', '0', 'false', '(false)', 'null', '(null)', 'empty', '(empty)'].includes((env('PAYMOB_SETTLEMENTS_PAUSED') ?? '').toLowerCase())
const refuseWhilePaused = (f: F) => {
  if (paused()) throw refuse(f.t('تسجيلُ تسويات Paymob موقوفٌ مؤقّتًا من المنصّة — لم يُكتب شيء.'))
}
export const clearing = (f: F) => balance(f.x, f.bid, 'paymob_clearing')

// ── ما ينتظر التسوية
const open = (table: string, type: string, live: string) =>
  `select '${type}' as type, p.id as id, coalesce(p.paid_at, p.created_at) as at from ${table} p where p.business_id = $1 and p.status = 'paid'${live}
     and not exists (select 1 from paymob_settlement_items s where s.${column(type)} = p.id)`
const PAID = `${open('store_payment_intents', 'intent', '')} union all ${open('customer_payment_links', 'link', ' and p.is_live = true')}`
const BACK = `select 'refund' as type, r.id as id, coalesce(r.refunded_at, r.created_at) as at from paymob_refunds r left join store_payment_intents i on i.id = r.store_payment_intent_id left join customer_payment_links k on k.id = r.customer_payment_link_id
     where r.business_id = $1 and ${COUNTED} and (i.status = 'paid' or (k.status = 'paid' and k.is_live = true)) and not exists (select 1 from paymob_settlement_items s join paymob_settlements t on t.id = s.paymob_settlement_id where s.paymob_refund_id = r.id and t.status <> 'cancelled') and ${OFFERED}`
const WAITING = (f: F) => `from (${PAID}${refunds(f) ? ' union all ' + BACK : ''}) c`
const IN_ORDER = 'order by at asc, type asc, id asc'
export const waiting = (f: F) => f.x.count(`select count(*) as n ${WAITING(f)}`, [f.bid])

/** صفحةٌ من المدفوعات المنتظرة، ومؤشّرُ ما بعدها */
export async function candidatesPage(f: F, after: string | null = null, limit = BATCH) {
  const m = after === null ? null : /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})(?:\.\d+)?\|(intent|link|refund)\|(\d+)\n?$/.exec(after)
  const rows = await f.x.q(
    `select * ${WAITING(f)}${m ? ' where (at > $2 or (at = $2 and type > $3) or (at = $2 and type = $3 and id > $4))' : ''} ${IN_ORDER} limit ${limit + 1}`,
    m ? [f.bid, m[1], m[2], Number(m[3])] : [f.bid]
  )
  const page = rows.slice(0, limit)
  const last = page.at(-1)
  const out: Payment[] = []
  for (const r of page) out.push(await classify(f, r.type, r.id))
  return { rows: out, next: rows.length > limit && last ? `${last.at}|${last.type}|${last.id}` : null }
}

// ── أين مالُ المدفوعة في الدفتر؟
export async function classify(f: F, type: string, id: number): Promise<Payment> {
  if (refunds(f)) {
    if (type === 'refund') return classifyRefund(f, id)
    // دفعةٌ رُدّ منها شيء تُقرأ بما رُدّ؛ وما لم يُردّ منه شيءٌ يمضي كما كان
    const p = type === 'intent' || type === 'link' ? await known(f, `${type}:${id}`) : undefined
    if (p && p.refunds > 0) return orOldPayout(f, await placed(f, p, { key: p.key, type, id, amount: p.amount, label: p.label, ...at(p.paid_ts) }))
  }
  if (type === 'intent') return classifyIntent(f, id)
  if (type === 'link') return classifyLink(f, id)
  throw refuse(f.t('مدفوعةٌ ليست من مدفوعات Paymob المقبوضة في متجرك.'))
}
/** مدفوعاتُ المتجر بما في دفترها وما رُدّ منها: مرّةً لكلّ طلب، بعد قفل المتجر حيث يُكتب */
const read = new WeakMap<F, Promise<Map<string, Paid>>>()
const known = async (f: F, key: string) => {
  if (!read.has(f)) read.set(f, payments(f).then((all) => new Map(all.map((p) => [p.key, p]))))
  return (await read.get(f)!).get(key)
}
/**
 * الدفترُ يقول ما تقوله Paymob: ما بقي للدفعة في 1360 (قبل التسويات) = المدفوعُ ناقصًا ما رُدّ. حينئذٍ تُسوّى الدفعةُ بكاملها والردُّ بمبلغه سالبًا،
 * معًا أو في تحويلين. وإن اختلفا فالطلبُ لم يُعالَج، ولا تُصلحه التسوية: لا تكتب في مبيعاتٍ ولا ضريبة.
 */
async function placed(f: F, p: Paid, row: Base): Promise<Placed> {
  const back = p.returned
  // مالٌ دخل Paymob وخرج كلُّه قبل أن يصير طلبًا: لا أثرَ له في الدفتر، والدفعةُ وردُّها يتعادلان
  const nothing = p.type === 'intent' && p.number === null && same(p.entered, 0) && back !== null && same(back, p.amount)
  if (nothing || (back !== null && back <= p.amount + 0.0005 && p.came > 0.0005 && same(p.entered - p.recognised, p.amount - back))) return { ...row, booked: CLEARING, account_id: (await accountOf(f, 'paymob_clearing')).id, reason: null }
  if (back === null) return unsure(row, f.t('أبلغت Paymob بردٍّ لا يُعرف مبلغه أو أصله — أضفه برقمه ومبلغه من لوحتها'))
  if (back > p.amount + 0.0005) return unsure(row, f.t('ما أبلغت Paymob بردّه أكبر من الدفعة'))
  if (p.number === null) return unsure(row, f.t('مالٌ قُبض في Paymob ولا طلبَ له في المتجر'))
  if (p.came < 0.0005) return unsure(row, f.t('قُيّدت في البنك يوم البيع قبل حساب التسوية، ورُدّ منها — تُراجع مع المحاسب'))
  return unsure(row, p.entered - p.recognised > p.amount - back ? f.t('ردّت Paymob :a ولم يُعالَج في الطلب أو الفاتورة بعد', { a: amount3(back) }) : f.t('أُرجع هنا أكثر مما ردّته Paymob (:a)', { a: amount3(back) }))
}
async function classifyRefund(f: F, id: number): Promise<Payment> {
  const r = await f.x.one(`select r.* from paymob_refunds r where r.business_id = $1 and r.id = $2 and ${COUNTED} limit 1`, [f.bid, id])
  const p = r && (await known(f, r.store_payment_intent_id === null ? `link:${r.customer_payment_link_id}` : `intent:${r.store_payment_intent_id}`))
  if (!r || !p) throw refuse(f.t('استرجاعٌ ليس من استرجاعات Paymob في متجرك.'))
  return orOldPayout(f, await placed(f, p, { key: `refund:${id}`, type: 'refund', id, amount: -round3(num(r.amount)), label: f.t('استرجاع: :n', { n: p.label }), ...at(r.refunded_at ?? r.created_at) }))
}
type Base = Omit<Payment, 'booked' | 'account_id' | 'reason' | 'legacy'>
type Placed = Omit<Payment, 'legacy'>
const unsure = (row: Base, reason: string): Placed => ({ ...row, booked: UNSURE, account_id: null, reason })
const at = (v: string | null) => ({ paid_at: v?.slice(0, 10) ?? null, paid_ts: v })

async function classifyIntent(f: F, id: number): Promise<Payment> {
  const { x, bid } = f
  const intent = await x.one(`select * from store_payment_intents where business_id = $1 and id = $2 and status = 'paid' limit 1`, [bid, id])
  if (!intent) throw refuse(f.t('مدفوعةٌ ليست من مدفوعات Paymob المقبوضة في متجرك.'))
  const order = intent.order_id ? await x.one('select id, number, status from orders where business_id = $1 and id = $2 limit 1', [bid, intent.order_id]) : null
  const row: Base = {
    key: `intent:${id}`,
    type: 'intent',
    id,
    amount: round3(num(intent.amount)),
    label: order ? f.t('طلب الموقع :n', { n: order.number }) : f.t('دفعٌ من الموقع بلا طلب'),
    ...at(intent.paid_at),
  }
  if (intent.refund_status !== null) return orOldPayout(f, unsure(row, f.t('طُلب ردُّها عند Paymob')))
  if (!order) return orOldPayout(f, unsure(row, f.t('مالٌ قُبض في Paymob ولا طلبَ له في المتجر')))
  if (order.status === 'ملغي') return orOldPayout(f, unsure(row, f.t('الطلب ملغى')))
  const moves = await x.q('select id, kind, method, amount from transactions where business_id = $1 and order_id = $2 and deleted_at is null', [bid, order.id])
  const refunded = round3(moves.filter((m) => m.kind === 'order_refund' && m.method === 'بطاقة').reduce((t, m) => t + num(m.amount), 0))
  return orOldPayout(f, await whereIs(f, { [ORDER]: [order.id], [TRANSACTION]: moves.map((m) => m.id) }, row, refunded))
}
async function classifyLink(f: F, id: number): Promise<Payment> {
  const { x, bid } = f
  const link = await x.one(`select * from customer_payment_links where business_id = $1 and id = $2 and status = 'paid' limit 1`, [bid, id])
  if (!link) throw refuse(f.t('مدفوعةٌ ليست من مدفوعات Paymob المقبوضة في متجرك.'))
  if (!link.is_live) throw refuse(f.t('رابط دفعٍ تجريبيّ (Test) — دُفع ببطاقة تجربة فلا تحوّل Paymob عنه شيئًا، ولا يُسوّى.'))
  const payment = link.customer_payment_id
    ? await x.one('select id, number, amount, cancelled_at from customer_payments where business_id = $1 and id = $2 limit 1', [bid, link.customer_payment_id])
    : null
  const row: Base = {
    key: `link:${id}`,
    type: 'link',
    id,
    amount: round3(num(payment?.amount ?? link.amount)),
    label: payment ? f.t('رابط دفع — تحصيل :n', { n: payment.number }) : f.t('رابط دفع'),
    ...at(link.paid_at),
  }
  if (!payment) return orOldPayout(f, unsure(row, f.t('دُفع الرابط ولم يُسجَّل تحصيلُه')))
  if (payment.cancelled_at !== null) return orOldPayout(f, unsure(row, f.t('التحصيل ملغى')))
  return orOldPayout(f, await whereIs(f, { [PAYMENT]: [payment.id] }, row, 0))
}
/** في حساب التسوية بقدر ما تنتظر؟ أو في البنك مباشرةً (بيعةٌ من قبل حساب التسوية)؟ وإلّا فلا يُعرف */
async function whereIs(f: F, sources: Record<string, number[]>, row: Base, refunded: number): Promise<Placed> {
  const { x, bid } = f
  const clear = await accountOf(f, 'paymob_clearing')
  const values: any[] = [bid, clear.id]
  const any = Object.entries(sources).map(([type, ids]) => `(e.sourceable_type = $${values.push(type)} and e.sourceable_id = any($${values.push(ids)}))`)
  const inClearing = round3(
    num(
      await x.value(
        `select sum(l.debit - l.credit) from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted = true and l.account_id = $2 and (${any.join(' or ')})`,
        values
      )
    )
  )
  const waits = round3(row.amount - refunded)
  if (waits > 0 && same(inClearing, waits)) return { ...row, amount: waits, booked: CLEARING, account_id: clear.id, reason: null }
  const orderId = sources[ORDER]?.[0]
  if (orderId !== undefined && same(inClearing, 0) && same(refunded, 0)) {
    const sale = await x.one(
      `select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = 'مبيعات' and posted = true and reverses_id is null and reversed_at is null order by id desc limit 1`,
      [bid, ORDER, orderId]
    )
    const banks = await bankLeaves(f)
    const money = sale
      ? await x.q(
          `select l.account_id, l.debit from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = $1 and l.debit > 0 and (l.account_id = any($2) or a.system_key in ('cash', 'receivable', 'paymob_clearing'))`,
          [sale.id, banks]
        )
      : []
    if (money.length === 1 && banks.includes(money[0].account_id) && same(num(money[0].debit), row.amount)) return { ...row, booked: BANK, account_id: money[0].account_id, reason: null }
  }
  return unsure(row, f.t('في الدفتر :c منها في التسوية، وينتظر منها :a', { c: amount3(inClearing), a: amount3(waits) }))
}
/** تحويلٌ قديمٌ لا يسمّي مدفوعاته قد يكون حملها: لا تُسوّى حتى يُحدَّد ما حمله */
async function orOldPayout(f: F, row: Placed): Promise<Payment> {
  const old = await openLegacy(f, row.paid_ts)
  const legacy = old.map((s) => s.id as number)
  if (!old.length || row.booked === UNSURE) return { ...row, legacy }
  return {
    ...row,
    legacy,
    booked: UNSURE,
    account_id: null,
    reason: f.t('ربما حملها تحويلٌ سُجّل قبل التحديث (:d) ولا يسمّي مدفوعاته — حدّد ما حمله ذاك التحويل', { d: String(old[0].settled_on).slice(0, 10) }),
  }
}
async function openLegacy(f: F, paidAt: string | null): Promise<Row[]> {
  const rows = await f.x.q(
    `select id, settled_on, gross, created_at from paymob_settlements where business_id = $1 and status = 'legacy'${paidAt === null ? '' : ' and (created_at is null or created_at >= $2)'} order by created_at asc, id asc`,
    paidAt === null ? [f.bid] : [f.bid, paidAt]
  )
  const out = []
  for (const s of rows) if ((await unattributed(f, s)) > 0.0005) out.push(s)
  return out
}
const unattributed = async (f: F, s: Row) => round3(num(s.gross) - num(await f.x.value('select sum(amount) from paymob_settlement_items where paymob_settlement_id = $1', [s.id])))
const bankLeaves = async (f: F): Promise<number[]> => [
  ...new Set(
    (
      await f.x.q(`select id from accounts where business_id = $1 and system_key = 'bank' union all select account_id as id from bank_accounts where business_id = $1 and account_id is not null`, [f.bid])
    ).map((r) => Number(r.id))
  ),
]

// ── شاشةُ التسويات
export async function panel(f: F) {
  const { x, bid } = f
  const rows = await x.q(
    `select s.*, (select count(*) from paymob_settlement_items i where i.paymob_settlement_id = s.id) as items from paymob_settlements s where s.business_id = $1 order by s.settled_on desc, s.id desc limit 50`,
    [bid]
  )
  const banks = new Map((await x.q('select * from bank_accounts where id = any($1)', [rows.map((s) => s.bank_account_id).filter(Boolean)])).map((b) => [b.id, displayName(x, b)]))
  const out = []
  const split = refunds(f) ? new Map((await x.q('select paymob_settlement_id as id, coalesce(sum(amount) filter (where amount > 0), 0) as paid, coalesce(sum(amount) filter (where amount < 0), 0) as back from paymob_settlement_items where paymob_settlement_id = any($1) group by 1', [rows.map((s) => s.id)])).map((r) => [r.id, r])) : null
  const found = enabled(BANK_MATCH, bid) ? await matches(x, bid, rows) : null
  for (const s of rows)
    out.push({
      ...(split ? { paid: num(split.get(s.id)?.paid ?? s.gross), refunded: num(split.get(s.id)?.back ?? 0), fee_tax: s.fee_tax === null ? null : num(s.fee_tax), fee_returned: s.fee_returned ? num(s.fee_returned) : null } : {}),
      ...(found ? { bank_line: found.get(s.id) ?? null } : {}),
      id: s.id,
      settled_on: s.settled_on,
      gross: num(s.gross),
      fee: num(s.fee),
      net: num(s.net),
      bank: banks.get(s.bank_account_id) ?? null,
      reference: s.reference,
      notes: s.notes,
      status: s.status,
      hold_reason: s.hold_reason,
      items: Number(s.items),
      ...(s.status === LEGACY ? await legacyPanel(f, s) : {}),
    })
  return out
}
async function legacyPanel(f: F, s: Row) {
  const items = await f.x.q(`select * from paymob_settlement_items where paymob_settlement_id = $1 and booked = 'legacy' order by id asc`, [s.id])
  const names = new Map((await f.x.q('select id, name from users where business_id = $1 and id = any($2)', [f.bid, items.map((i) => i.decided_by).filter(Boolean)])).map((u) => [u.id, u.name]))
  const attributed = []
  for (const i of items) {
    const [type, id] = String(i.source).split(':')
    let label = i.source
    try {
      label = (await classify(f, type, Number(id))).label
    } catch (e) {
      if (!(e instanceof LedgerRefused)) throw e
    }
    attributed.push({ id: i.id, label, amount: num(i.amount), reason: i.reason, by: names.get(i.decided_by) ?? null, at: i.created_at?.slice(0, 16) ?? null })
  }
  return { open: await unattributed(f, s), attributed }
}

// ── المدخل
function amounts(f: F, data: Row): [number, number] {
  // ما أعادته Paymob من رسومٍ سابقة يُنقص مصروفَ هذه التسوية
  const fee = round3(num(data.fee) - (refunds(f) && filled(data.fee_returned) ? num(data.fee_returned) : 0))
  const net = round3(num(data.net))
  if (refunds(f)) return [fee, net] // الصفرُ والسالبُ يُحكم فيهما ببنود التسوية: sensible
  if (net <= 0 || fee < 0) throw refuse(f.t('الصافي أكبر من صفر، والرسوم لا تكون سالبة.'))
  return [fee, net]
}
/** صافٍ غيرُ موجب لا معنى له بلا استرجاعٍ في البنود. ورسومٌ سالبةٌ ليست إلّا ما أعادته Paymob وكُتب كم هو */
const sensible = (net: number, fee: number, sources: string[], returned = 0) => (net > 0 && fee + returned >= -0.0005) || sources.some((k) => k.startsWith('refund:'))
const NOT_SENSIBLE = 'الصافي أكبر من صفر، والرسوم لا تكون سالبة.'
/**
 * ما في كشف Paymob وفاتورتها عن الرسوم، كما هو ولا يُحسب بنسبة. الرسومُ هنا صافيةٌ ممّا أُعيد (يُكتب معها كم أُعيد)، فالمصروفُ ينقص حين تعود فعلًا.
 * وضريبتُها: برقم الفاتورة الضريبيّة وتاريخها. ولا تُفصل في 1250 إلّا لمتجرٍ مسجَّلٍ أكّد أنّ له خصمَها؛ وإلّا بقيت ضمن المصروف.
 */
async function feeDetails(f: F, data: Row, fee: number): Promise<Row> {
  if (!refunds(f)) return {}
  const tax = filled(data.fee_tax) ? round3(num(data.fee_tax)) : null, returned = filled(data.fee_returned) ? round3(num(data.fee_returned)) : null, own = !!data.fee_tax_deductible && enabled(FEE_TAX, f.bid)
  if (tax !== null && tax > Math.max(fee + (returned ?? 0), 0) + 0.0005) throw refuse(f.t('ضريبةُ الرسوم أكبر من الرسوم.'))
  if (tax && !filled(data.fee_invoice)) throw refuse(f.t('اكتب رقم فاتورة Paymob الضريبية لتُسجَّل ضريبةُ رسومها.'))
  if (returned && !filled(data.reference)) throw refuse(f.t('اكتب مرجع كشف Paymob الذي أعاد الرسوم.'))
  if (own && tax) {
    if (!(await vatOn(f.x, f.bid))) throw refuse(f.t('المتجر غير مسجّل في ضريبة القيمة المضافة — لا تُفصل ضريبةُ الرسوم.'))
    if (!filled(data.fee_invoice_date)) throw refuse(f.t('اكتب تاريخ فاتورة Paymob الضريبية.'))
    const twin = await f.x.one("select 1 from paymob_settlements where business_id = $1 and fee_invoice = $2 and fee_tax_deductible = true and status <> 'cancelled' and fee_tax = $3 limit 1", [f.bid, cut(trim(data.fee_invoice), 80), tax])
    if (twin) throw refuse(f.t('ضريبةُ هذه الفاتورة مسجّلة في تسوية أخرى بالمبلغ نفسه — لا تُخصم مرّتين.'))
  }
  return { fee_tax: tax, fee_invoice: filled(data.fee_invoice) ? cut(trim(data.fee_invoice), 80) : null, ...(enabled(ENTRY, f.bid) || enabled(FEE_TAX, f.bid) ? { fee_returned: returned, fee_invoice_date: filled(data.fee_invoice_date) ? String(data.fee_invoice_date).slice(0, 10) : null, fee_tax_deductible: Boolean(own && tax) } : {}) }
}
/** فرقٌ يساوي استرجاعًا ينتظر ولم يُختر: يُسمّى، ولا يُضاف من تلقاء نفسه */
async function hint(f: F, off: number, chosen: string[]): Promise<string> {
  if (!refunds(f) || off < 0.0005) return ''
  for (const r of await f.x.q(`${BACK} order by 3 desc limit 200`, [f.bid])) {
    if (chosen.includes(`refund:${r.id}`)) continue
    const row = await f.x.one('select amount from paymob_refunds where id = $1', [r.id])
    if (row && same(num(row.amount), off)) return ' ' + f.t('الفرق يساوي «:n» ولم تختره — هل خصمته Paymob؟', { n: (await classify(f, 'refund', r.id)).label })
  }
  return ''
}
function picked(f: F, items: unknown): Picked[] {
  const seen = new Set<string>()
  const out: Picked[] = []
  for (const item of Object.values(items as Record<string, string>)) {
    const [type, raw] = String(item).split(':')
    const id = Number(raw)
    const key = `${type}:${id}`
    if (id <= 0 || seen.has(key)) continue
    seen.add(key)
    out.push({ type, id })
  }
  if (!out.length) throw refuse(f.t('اختر مدفوعات Paymob التي حملها هذا التحويل.'))
  return out
}
async function payoutBank(f: F, asked: unknown): Promise<number | null> {
  if (asked !== null && asked !== undefined && asked !== '') {
    if (!(await f.x.has('select 1 from bank_accounts where business_id = $1 and id = $2 limit 1', [f.bid, asked]))) throw refuse(f.t('هذا الحساب البنكي ليس من حسابات متجرك.'))
    return Number(asked)
  }
  return f.x.value('select id from bank_accounts where business_id = $1 and active = true and is_primary = true limit 1', [f.bid])
}
const header = (f: F, data: Row, more: Row): Row => ({
  business_id: f.bid,
  ...more,
  settled_on: carbon(data.settled_on).toFormat('yyyy-MM-dd'),
  reference: filled(data.reference) ? cut(trim(data.reference), 80) : null,
  notes: filled(data.notes) ? cut(trim(data.notes), 500) : null,
  created_by: f.uid,
})
const itemFields = (r: Placed) => ({ amount: r.amount, booked: r.booked, account_id: r.account_id, reason: r.reason ? cut(r.reason, 255) : null })
const isTaken = (f: F, p: Picked) => f.x.value(`select paymob_settlement_id from paymob_settlement_items where ${column(p.type)} = $1 limit 1`, [p.id]) as Promise<number | null>
const takenAlready = (f: F, what: string) => refuse(f.t(':what سبقت تسويتُها — لا تُسوّى مدفوعةٌ مرّتين.', { what }))
/** الفهرسُ الفريد آخرُ الحرّاس: مدفوعةٌ حُجزت للتوّ من نافذةٍ أخرى */
async function once(f: F, write: () => Promise<unknown>): Promise<void> {
  try {
    await write()
  } catch (e) {
    if ((e as any)?.code === '23505') throw refuse(f.t('مدفوعةٌ هنا حُجزت للتوّ من نافذةٍ أخرى — لا تُسوّى مدفوعةٌ مرّتين.'))
    throw e
  }
}
const log = (f: F, action: string, text: string, id: number) => f.x.log(action, text, { subjectId: id, subjectType: SUBJECT })
const byId = (f: F, id: number) => f.x.one('select * from paymob_settlements where business_id = $1 and id = $2 limit 1', [f.bid, id]) as Promise<Row>

// ── تسويةٌ في خطوةٍ واحدة
export async function record(f: F, data: Row): Promise<Row> {
  const { x, bid } = f
  refuseWhilePaused(f)
  const [fee, net] = amounts(f, data)
  const chosen = picked(f, data.items)
  const bank = await payoutBank(f, data.bank_account_id)
  return x.tx(async () => {
    await lockShop(f)
    const rows: Payment[] = []
    for (const p of chosen) {
      const row = await classify(f, p.type, p.id)
      if ((await isTaken(f, p)) !== null) throw takenAlready(f, row.label)
      rows.push(row)
    }
    const gross = round3(rows.reduce((t, r) => t + r.amount, 0))
    if (!same(gross, net + fee)) throw refuse(f.t('مجموعُ المدفوعات المختارة (:g) لا يساوي الصافيَ والرسوم (:s).', { g: amount3(gross), s: amount3(net + fee) }) + (await hint(f, round3(gross - net - fee), rows.map((r) => r.key))))
    if (!sensible(net, fee, rows.map((r) => r.key), filled(data.fee_returned) ? num(data.fee_returned) : 0)) throw refuse(f.t(NOT_SENSIBLE))
    const s = await x.insert('paymob_settlements', header(f, data, { bank_account_id: bank, gross, fee, net, status: HELD, ...(await feeDetails(f, data, fee)) }))
    for (const r of rows) await once(f, () => x.insert('paymob_settlement_items', { business_id: bid, paymob_settlement_id: s.id, [column(r.type)]: r.id, source: r.key, ...itemFields(r) }))
    await settle(f, s, rows)
    await log(f, 'created', `سجّل تسوية Paymob: إجمالي ${amount3(gross)} — رسوم ${amount3(fee)} — صافي ${amount3(net)}${s.status === HELD ? ' — معلّقة للمراجعة' : ''}`, s.id)
    return s
  })
}
/** إن بقي ما يُراجَع فالتسويةُ معلّقةٌ بسببها، وإلّا فقيدُها */
async function settle(f: F, s: Row, rows: Placed[]): Promise<void> {
  const why = rows.filter((r) => r.booked === UNSURE).map((r) => `${r.label}: ${r.reason}`)
  const sum = (list: Placed[]) => list.reduce((t, r) => t + r.amount, 0)
  const due = round3(num(s.net)) + round3(num(s.fee))
  if (!same(sum(rows), due)) why.push(f.t('تغيّر مبلغُ مدفوعةٍ: مجموعُها :g والصافي والرسوم :s', { g: amount3(sum(rows)), s: amount3(due) }))
  const fromClearing = round3(sum(rows.filter((r) => r.booked === CLEARING)))
  why.push(...(await clearingShort(f, fromClearing)), ...(await overDeducted(f, s.id)))
  if (why.length) {
    await f.x.update('paymob_settlements', s, { status: HELD, hold_reason: cut(why.join(' · '), 500) }, CASTS)
    return
  }
  const inBank = new Map<number, number>()
  for (const r of rows) if (r.booked === BANK) inBank.set(r.account_id!, round3((inBank.get(r.account_id!) ?? 0) + r.amount))
  await postSettlement(f, s, fromClearing, inBank)
}
/** بعد أن كُتبت البنود وقبل القيد: لا يُخصم من دفعةٍ أكثرُ ممّا رُدّ منها، في سطرها أو في صافيها، هنا أو في تسويةٍ قبلها */
async function overDeducted(f: F, id: number): Promise<string[]> {
  if (!refunds(f)) return []
  const rows = await f.x.q(`select r.id from paymob_settlement_items s join paymob_refunds r on r.id = s.paymob_refund_id where s.paymob_settlement_id = $1 and ${LEFT} < -0.0005`, [id])
  const out: string[] = []
  for (const r of rows) out.push(f.t('«:n» خُصم من قبل ضمن صافي دفعته — لا يُخصم مرّتين', { n: (await classify(f, 'refund', r.id)).label }))
  return out
}
async function clearingShort(f: F, wanted: number): Promise<string[]> {
  const there = await clearing(f)
  // رصيدٌ أقلُّ من المدفوعات لأنّ Paymob ردّت: مفسَّرٌ ولا يوقف. ويوقفها ما سحبته حركةٌ لا تملكها دفعة
  if (refunds(f) && wanted > there + 0.0005 && (await unexplained(f, there)) > -0.0005) return []
  return wanted > there + 0.0005 ? [f.t('في التسوية :w وتقول المدفوعاتُ إنّ فيها :c', { w: amount3(there), c: amount3(wanted) })] : []
}
/** الصافي إلى البنك والرسومُ مصروفًا، ومقابلُهما ما في حساب التسوية وما سبق قيدُه في البنك — والحسابُ الواحد سطرٌ واحد بصافيه */
async function postSettlement(f: F, s: Row, fromClearing: number, inBank: Map<number, number>): Promise<void> {
  const { x, bid } = f
  const move = new Map<number, number>()
  const add = (id: number, value: number) => move.set(id, round3((move.get(id) ?? 0) + value))
  add(((await bankLeaf(x, bid, s.bank_account_id)) ?? (await accountOf(f, 'bank'))).id, round3(num(s.net)))
  const tax = s.fee_tax_deductible === true ? round3(num(s.fee_tax ?? 0)) : 0
  add((await accountOf(f, 'payment_gateway_fees')).id, round3(num(s.fee) - tax))
  if (tax) add((await accountOf(f, 'tax_input')).id, tax)
  add((await accountOf(f, 'paymob_clearing')).id, -fromClearing)
  for (const [id, value] of inBank) add(id, -value)
  const lines = []
  for (const [id, value] of [...move].filter(([, v]) => Math.abs(v) >= 0.0005).sort(([, a], [, b]) => b - a))
    lines.push({ account: (await x.one('select * from accounts where business_id = $1 and id = $2 limit 1', [bid, id]))!, [value > 0 ? 'debit' : 'credit']: Math.abs(value) })
  const entry = lines.length
    ? await postEntry(x, {
        bid,
        description: f.t('تسوية Paymob') + (s.reference ? ' — ' + s.reference : ''),
        lines,
        date: parse(s.settled_on),
        source: 'تسوية Paymob',
        userId: f.uid,
        from: { type: SETTLEMENT, id: s.id, business_id: bid },
      })
    : null
  await x.update('paymob_settlements', s, { status: POSTED, hold_reason: null, journal_entry_id: entry?.id ?? null }, CASTS)
}

/** يُعاد تصنيفُ المدفوعة ويُكتب ما تبدّل؛ وما لم يعد مدفوعًا لا يُعرف أين مالُه */
async function reclassify(f: F, item: Row): Promise<Placed> {
  const [type, raw] = String(item.source).split(':')
  let row: Placed
  try {
    row = await classify(f, type, Number(raw))
  } catch (e) {
    if (!(e instanceof LedgerRefused)) throw e
    row = unsure({ key: item.source, type, id: Number(raw), amount: num(item.amount), label: item.source, paid_at: null, paid_ts: null }, f.t('لم تعد مدفوعةً مقبوضة'))
  }
  await f.x.update('paymob_settlement_items', item, itemFields(row), { amount: 'dec3' })
  return row
}
const itemsOf = (f: F, id: number) => f.x.q('select * from paymob_settlement_items where paymob_settlement_id = $1 order by id asc', [id])

export async function retry(f: F, id: number): Promise<Row> {
  refuseWhilePaused(f)
  return f.x.tx(async () => {
    await lockShop(f)
    const s = await byId(f, id)
    if (s.status !== HELD) throw refuse(f.t('هذه التسوية ليست معلّقة.'))
    const rows: Placed[] = []
    for (const item of await itemsOf(f, id)) rows.push(await reclassify(f, item))
    await settle(f, s, rows)
    await log(f, 'updated', `أعاد فحص تسوية Paymob معلّقة: ${s.status === POSTED ? 'رُحّلت' : 'ما زالت معلّقة'}`, id)
    return s
  })
}
export async function cancel(f: F, id: number): Promise<void> {
  await f.x.tx(async () => {
    await lockShop(f)
    const s = await byId(f, id)
    if (![HELD, DRAFT].includes(s.status)) throw refuse(f.t('لا تُلغى إلّا تسويةٌ معلّقةٌ لم تُرحَّل.'))
    await f.x.q(`update paymob_settlement_items set ${(await widened(f.x)) ? 'paymob_refund_id = null, ' : ''}store_payment_intent_id = null, customer_payment_link_id = null, updated_at = $2 where paymob_settlement_id = $1`, [id, stamp()])
    await f.x.update('paymob_settlements', s, { status: CANCELLED }, CASTS)
    await log(f, 'updated', `ألغى تسوية Paymob معلّقة قبل ترحيلها: إجمالي ${amount3(num(s.gross))}`, id)
  })
}

// ── تحويلٌ كبير على دفعات: مسوّدةٌ تُملأ ثمّ تُرحَّل
export async function openDraft(f: F, data: Row): Promise<Row> {
  refuseWhilePaused(f)
  const [fee, net] = amounts(f, data)
  const bank = await payoutBank(f, data.bank_account_id)
  await assertOpen(f.x, f.bid, carbon(data.settled_on))
  return f.x.tx(async () => {
    await lockShop(f)
    const s = await f.x.insert('paymob_settlements', header(f, data, { bank_account_id: bank, gross: 0, fee, net, status: DRAFT, ...(await feeDetails(f, data, fee)) }))
    await log(f, 'created', `بدأ تسجيل تحويل Paymob على دفعات: رسوم ${amount3(fee)} — صافي ${amount3(net)}`, s.id)
    return s
  })
}
async function draftOf(f: F, id: number): Promise<Row> {
  await lockShop(f)
  const s = await byId(f, id)
  if (s.status !== DRAFT) throw refuse(f.t('هذا التحويل ليس مسوّدةً تُكمَل — رُحّل أو أُلغي.'))
  return s
}
async function regross(f: F, s: Row): Promise<Row> {
  await f.x.update('paymob_settlements', s, { gross: round3(num(await f.x.value('select sum(amount) from paymob_settlement_items where paymob_settlement_id = $1', [s.id]))), hold_reason: null }, CASTS)
  return s
}
async function reserve(f: F, s: Row, chosen: Picked[]): Promise<void> {
  const rows: any[][] = []
  for (const p of chosen) {
    const r = await classify(f, p.type, p.id)
    const holder = await isTaken(f, p)
    if (holder !== null) {
      if (holder === s.id) continue
      throw takenAlready(f, r.label)
    }
    const v = itemFields(r)
    rows.push([f.bid, s.id, r.type === 'intent' ? r.id : null, r.type === 'link' ? r.id : null, r.key, stamp(), stamp(), v.amount, v.booked, v.account_id, v.reason, ...(refunds(f) ? [r.type === 'refund' ? r.id : null] : [])])
  }
  for (let i = 0; i < rows.length; i += 250) {
    const part = rows.slice(i, i + 250)
    await once(f, () =>
      f.x.q(
        `insert into paymob_settlement_items (business_id, paymob_settlement_id, store_payment_intent_id, customer_payment_link_id, source, created_at, updated_at, amount, booked, account_id, reason${refunds(f) ? ', paymob_refund_id' : ''}) values ${part
          .map((r, n) => `(${r.map((_, k) => `$${n * r.length + k + 1}`).join(', ')})`)
          .join(', ')}`,
        part.flat()
      )
    )
  }
}
export async function addToDraft(f: F, id: number, items: unknown): Promise<Row> {
  refuseWhilePaused(f)
  const chosen = picked(f, items)
  return f.x.tx(async () => {
    const s = await draftOf(f, id)
    await reserve(f, s, chosen)
    return regross(f, s)
  })
}
export async function addWaitingToDraft(f: F, id: number, through: unknown): Promise<{ draft: Row; added: number; remaining: number }> {
  refuseWhilePaused(f)
  const until = stamp(carbon(through).endOf('day'))
  return f.x.tx(async () => {
    const s = await draftOf(f, id)
    const next = await f.x.q(`select * ${WAITING(f)} where at <= $2 ${IN_ORDER} limit ${CHUNK}`, [f.bid, until])
    await reserve(f, s, next.map((r) => ({ type: r.type, id: r.id })))
    return { draft: await regross(f, s), added: next.length, remaining: await f.x.count(`select count(*) as n ${WAITING(f)} where at <= $2`, [f.bid, until]) }
  })
}
export async function removeFromDraft(f: F, id: number, items: unknown): Promise<Row> {
  const chosen = picked(f, items)
  return f.x.tx(async () => {
    const s = await draftOf(f, id)
    await f.x.q('delete from paymob_settlement_items where paymob_settlement_id = $1 and source = any($2)', [id, chosen.map((p) => `${p.type}:${p.id}`)])
    return regross(f, s)
  })
}
export async function dropUnsureFromDraft(f: F, id: number): Promise<void> {
  await f.x.tx(async () => {
    const s = await draftOf(f, id)
    await f.x.q('delete from paymob_settlement_items where paymob_settlement_id = $1 and booked = $2', [id, UNSURE])
    await regross(f, s)
  })
}
export async function postDraft(f: F, id: number): Promise<Row> {
  refuseWhilePaused(f)
  const { x } = f
  return x.tx(async () => {
    const s = await draftOf(f, id)
    for (const item of await staleItems(f, s)) await reclassify(f, item)
    const items = await itemsOf(f, id)
    if (!items.length) throw refuse(f.t('لم تُضف إلى هذا التحويل مدفوعاتٌ بعد.'))
    const sum = (list: Row[]) => round3(list.reduce((t, i) => t + num(i.amount), 0))
    const gross = sum(items)
    const fromClearing = sum(items.filter((i) => i.booked === CLEARING))
    const inBank = new Map<number, number>()
    // بترتيب ما تعيده القاعدةُ لمجموعاتها: يُرتَّب السطرُ بقيمته في القيد
    for (const r of await x.q(`select account_id, sum(amount) as amount from paymob_settlement_items where paymob_settlement_id = $1 and booked = $2 group by account_id`, [id, BANK])) inBank.set(r.account_id, round3(num(r.amount)))
    if (!sensible(num(s.net), num(s.fee), items.map((i) => i.source), num(s.fee_returned ?? 0))) throw refuse(f.t(NOT_SENSIBLE))
    const doubtful = items.filter((i) => i.booked === UNSURE)
    const due = round3(num(s.net)) + round3(num(s.fee))
    const why: string[] = []
    if (doubtful.length)
      why.push(f.t(':n مدفوعة لم يتأكّد أين مالُها — منها :list', { n: doubtful.length, list: doubtful.slice(0, 3).map((i) => `${i.source}: ${i.reason}`).join(' · ') }))
    if (!same(gross, due)) why.push(f.t('مجموعُ المدفوعات المختارة (:g) لا يساوي الصافيَ والرسوم (:s).', { g: amount3(gross), s: amount3(due) }))
    why.push(...(await clearingShort(f, fromClearing)), ...(await overDeducted(f, id)))
    await x.update('paymob_settlements', s, { gross, hold_reason: why.length ? cut(why.join(' · '), 500) : null }, CASTS)
    if (why.length) {
      await log(f, 'updated', `لم يُرحَّل تحويل Paymob — بقي مسوّدة: ${items.length} مدفوعة، إجمالي ${amount3(gross)}`, id)
      return s
    }
    await postSettlement(f, s, fromClearing, inBank)
    await log(f, 'created', `سجّل تسوية Paymob على دفعات: ${items.length} مدفوعة — إجمالي ${amount3(gross)} — رسوم ${amount3(num(s.fee))} — صافي ${amount3(num(s.net))}`, id)
    return s
  })
}
/** ما قد يكون تبدّل منذ أُضيف: غيرُ المؤكّد، وما مسّ أصلَه طلبٌ أو حركةٌ أو تحصيلٌ أو قيد — وإن بقي تحويلٌ قديمٌ مفتوحٌ فكلُّها */
async function staleItems(f: F, s: Row): Promise<Row[]> {
  const old = await touchedItems(f, s)
  if (!refunds(f)) return old
  // ومعه ما رُدّ منه شيء، والاسترجاعاتُ نفسُها: حالُها من طلبها
  const out = new Map(old.map((i) => [i.id, i]))
  for (const i of await itemsOf(f, s.id)) if (String(i.source).startsWith('refund:') || ((await known(f, i.source))?.refunds ?? 0) > 0) out.set(i.id, i)
  return [...out.values()]
}
async function touchedItems(f: F, s: Row): Promise<Row[]> {
  if ((await openLegacy(f, null)).length) return itemsOf(f, s.id)
  const since = stamp((parse(s.created_at) as DateTime).minus({ seconds: 5 }))
  const touched = (e: string) => `(${e}.created_at >= $3 or ${e}.reversed_at >= $3)`
  return f.x.q(
    `select i.* from paymob_settlement_items i where i.paymob_settlement_id = $1 and (
        i.booked = 'unknown'
        or (i.booked = 'bank' and not (i.account_id = any($4)))
        or (i.store_payment_intent_id is not null and (
             not exists (select 1 from store_payment_intents p join orders o on o.id = p.order_id where p.id = i.store_payment_intent_id
                 and p.status = 'paid' and p.refund_status is null and p.updated_at < $3 and o.status != 'ملغي' and o.updated_at < $3)
             or exists (select 1 from transactions t join store_payment_intents p on p.order_id = t.order_id where p.id = i.store_payment_intent_id and t.business_id = $2
                 and (t.created_at >= $3 or t.updated_at >= $3 or t.deleted_at >= $3))
             or exists (select 1 from journal_entries e join store_payment_intents p on p.order_id = e.sourceable_id where p.id = i.store_payment_intent_id and e.business_id = $2 and e.sourceable_type = '${ORDER}' and ${touched('e')})
             or exists (select 1 from journal_entries e join transactions t on t.id = e.sourceable_id join store_payment_intents p on p.order_id = t.order_id
                 where p.id = i.store_payment_intent_id and t.business_id = $2 and e.business_id = $2 and e.sourceable_type = '${TRANSACTION}' and ${touched('e')})))
        or (i.customer_payment_link_id is not null and (
             not exists (select 1 from customer_payment_links k join customer_payments cp on cp.id = k.customer_payment_id where k.id = i.customer_payment_link_id
                 and k.status = 'paid' and k.is_live = true and k.updated_at < $3 and cp.cancelled_at is null and cp.amount = i.amount and cp.updated_at < $3)
             or exists (select 1 from journal_entries e join customer_payment_links k on k.customer_payment_id = e.sourceable_id
                 where k.id = i.customer_payment_link_id and e.business_id = $2 and e.sourceable_type = '${PAYMENT}' and ${touched('e')})))
      ) order by i.id asc`,
    [s.id, f.bid, since, await bankLeaves(f)]
  )
}

// ── تحويلٌ من قبل التحديث: يُحدَّد ما حمله
export async function attribute(f: F, id: number, items: unknown, given: string): Promise<void> {
  refuseWhilePaused(f)
  const { x, bid } = f
  const note = trim(given)
  if ([...note].length < 5) throw refuse(f.t('اكتب ما استندتَ إليه — رقمَ كشف Paymob أو تاريخَه.'))
  const chosen = picked(f, items)
  await x.tx(async () => {
    await lockShop(f)
    const s = await byId(f, id)
    if (s.status !== LEGACY) throw refuse(f.t('لا يُحدَّد ما حمله إلّا تحويلٌ سُجّل قبل التحديث.'))
    const rows: Payment[] = []
    for (const p of chosen) {
      const row = await classify(f, p.type, p.id)
      if ((await isTaken(f, p)) !== null) throw takenAlready(f, row.label)
      if (row.paid_ts !== null && s.created_at !== null && row.paid_ts > s.created_at) throw refuse(f.t(':what دُفعت بعد ذاك التحويل — لا يمكن أن يكون حملها.', { what: row.label }))
      rows.push(row)
    }
    const left = await unattributed(f, s)
    const sum = round3(rows.reduce((t, r) => t + r.amount, 0))
    if (sum > left + 0.0005) throw refuse(f.t('مجموعُ ما حدّدته (:s) أكبر ممّا بقي غيرَ محدَّد من ذاك التحويل (:o).', { s: amount3(sum), o: amount3(left) }))
    for (const r of rows)
      await once(f, () =>
        x.insert('paymob_settlement_items', { business_id: bid, paymob_settlement_id: id, [column(r.type)]: r.id, source: r.key, amount: r.amount, booked: LEGACY, account_id: null, reason: cut(note, 255), decided_by: f.uid })
      )
    const twice = await overDeducted(f, id)
    if (twice.length) throw refuse(twice[0])
    await log(f, 'updated', `حدّد ما حمله تحويل Paymob سُجّل قبل التحديث: ${rows.length} مدفوعة بـ ${amount3(sum)} — ${cut(note, 120)}`, id)
  })
}
export async function unattribute(f: F, itemId: number): Promise<void> {
  await f.x.tx(async () => {
    await lockShop(f)
    const i = (await f.x.one('select * from paymob_settlement_items where business_id = $1 and id = $2 limit 1', [f.bid, itemId]))!
    if (i.booked !== LEGACY) throw refuse(f.t('لا يُتراجع إلّا عن تحديدِ ما حمله تحويلٌ قديم.'))
    await f.x.q('delete from paymob_settlement_items where id = $1', [itemId])
    await log(f, 'deleted', `تراجع عن أنّ تحويل Paymob قديمًا حمل ${i.source} (${amount3(num(i.amount))}) — وكان المستند: ${cut(String(i.reason ?? ''), 120)}`, i.paymob_settlement_id)
  })
}
