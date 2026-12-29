/**
 * App\Support\SupplierBillOverlap وOverlapAck: الثمنُ الواحد لا يُكتب مرّتين. مصروفٌ يدويٌّ وسندُ مورّدٍ يغطّي أحدُهما الآخر.
 * في الاتّجاهين (المصروفُ بعد السند، والسندُ بعد المصروف)، ومن كلّ باب، وتحت قفل المتجر داخل المعاملة. والمالُ بالبيسة عددًا صحيحًا.
 */
import type { Ctx, Row } from '../../console/ctx.js'
import { now } from '../../console/clock.js'
import { expenseAccount } from '../../console/support/books.js'
import * as rules from '../../core/validation/generated/support_overlap_ack.js'
import { jsonEncode } from '../../core/validation/php.js'
import type { RuleSet } from '../../core/validation/rule_set.js'
import { amount3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { num, PERM, phpTrim, Refused, type Tx } from '../ctx.js'
import { routeUrl } from '../http.js'
import { modeOf } from './bill_mode.js'

/** App\Exceptions\OverlapRefused — رُدّ قبل أن يُكتب شيء، ويُعاد بإقرار */
export class OverlapRefused extends Refused {}
export type Ack = { given: boolean; reason: string | null }
export type Acknowledged = { invoices: number[]; reason: string; by: number | null; at: string; note: string | null }
/** من يسأل: صاحبُ الفعل وأيملك التجاوز، وسطرُ النشاط بصاحب الطلب */
export type By = { id: number | null; overrides: boolean }
export type Desk = { x: Ctx; bid: number; by: By; log: (description: string, expenseId: number) => Promise<unknown> }

export const NO_ACK: Ack = { given: false, reason: null }
/** بابُ المشتريات والمصروفات: صاحبُ الطلب نفسُه */
export const deskOf = (x: Tx): Desk => ({
  x,
  bid: x.bid,
  by: { id: Number(x.user.id), overrides: x.may(PERM.INVOICE_OVERRIDE) },
  log: (description, id) => x.log('created', description, { id, type: 'expense' }),
})

const O = K.OVERLAP
const EXACT: readonly string[] = O.EXACT
const APPROVED = K.INVOICES.APPROVED
const bs = (v: unknown): number => Math.round(num(v) * 1000)
const outstanding = (i: Row): number => Math.round(Math.max(0, num(i.total) - num(i.paid)) * 1000) / 1000

/** OverlapAck::from */
export async function ackFrom(r: { validateSet: (s: RuleSet) => Promise<Row>; boolean: (k: string) => boolean }): Promise<Ack> {
  const reason = phpTrim((await r.validateSet(rules.from())).overlap_reason)
  return { given: r.boolean('acknowledge_overlap'), reason: reason === '' ? null : reason }
}

// ───── أيّامُ الشهر نصًّا ‎Y-m-d‎ ─────
const firstOf = (day: string, months = 0): string => {
  const at = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + months
  return `${String(Math.floor(at / 12)).padStart(4, '0')}-${String((at % 12) + 1).padStart(2, '0')}-01`
}
const bills = (d: Desk, start: string): Promise<Row[]> =>
  d.x.q(
    `select i.*, s.name as supplier_name from supplier_invoices i left join suppliers s on s.id = i.supplier_id
      where i.business_id = $1 and i.approval_status = $2 and i.approved_at is not null and i.issued_at >= $3 and i.issued_at < $4 order by i.issued_at, i.id`,
    [d.bid, APPROVED, start, firstOf(start, 1)]
  )
const words = O.PURCHASE_WORDS.lastIndexOf('/')
const PURCHASE_WORDS = new RegExp(O.PURCHASE_WORDS.slice(1, words), O.PURCHASE_WORDS.slice(words + 1))
/** «مشتريات» بحسابها، أو نوعٌ لم يُربط بحسابٍ واسمُه يقولها — للفحص وحده، ولا يتغيّر قيدُه. و`unsorted` نوعٌ لا يُعرف ما هو */
async function kindOf(d: Desk, type: string): Promise<{ purchases: boolean; unsorted: boolean }> {
  const account = await expenseAccount(d.x, type, d.bid)
  const other = account === 'other_expenses'
  const purchases = account === 'direct_purchases' || (other && PURCHASE_WORDS.test(type))
  return { purchases, unsorted: other && !purchases }
}
const blocks = async (d: Desk): Promise<boolean> => (await modeOf(d)) !== K.MODE.LEGACY
const total = (g: Row[], of = 'total'): number => g.reduce((s, i) => s + bs(i[of]), 0)
/** أتبلغ مطابقةٌ في سندات شهرٍ مصروفًا من الشهر الذي يليه؟ */
const reaches = (reason: string, purchases: boolean, day: string): boolean => (['single', 'unsorted'].includes(reason) ? Number(day.slice(8, 10)) <= O.GRACE_DAYS : purchases)
const holds = (ids: unknown, id: unknown): boolean => Array.isArray(ids) && ids.includes(Number(id))

type Hit = [reason: string, bills: Row[]]
/** المطابقةُ التامّة: سندٌ بعينه، أو مجموعٌ لسندين فأكثر، أو رقمُ تسوية الشهر */
async function exact(d: Desk, a: number, type: string, { purchases, unsorted }: { purchases: boolean; unsorted: boolean }, start: string, list: Row[]): Promise<Hit | null> {
  const same = list.filter((i) => bs(i.total) === a || bs(i.subtotal) === a)
  const single = same.filter(
    (i) => (purchases || (i.purchase_nature === K.NATURE.OPERATING && phpTrim(i.expense_type) === phpTrim(type)))
  )
  if (single.length) return ['single', single]
  // ‎groupBy‎ يحفظ ترتيبَ أوّل ظهورٍ للمفتاح
  const by = (column: string) => {
    const groups = new Map<string, Row[]>()
    for (const i of list) {
      const k = String(i[column] ?? '')
      groups.set(k, [...(groups.get(k) ?? []), i])
    }
    return [...groups.values()]
  }
  for (const g of [list, ...by('supplier_id'), ...by('purchase_nature')]) if (g.length >= 2 && (total(g) === a || total(g, 'subtotal') === a)) return ['sum', g]
  for (const s of await d.x.q('select id from supplier_settlements where business_id = $1 and month = $2 order by id', [d.bid, start.slice(0, 7)])) {
    const inside = list.filter((i) => Number(i.settlement_id) === Number(s.id))
    if (!inside.length) continue
    // SupplierSettlements::row — مجموعُ أعضائها المعتمَدين كلِّهم، ولو خرج أحدُهم عن الشهر
    const m = await d.x.q('select total, paid from supplier_invoices where business_id = $1 and settlement_id = $2 and approval_status = $3', [d.bid, s.id, APPROVED])
    const sum = (f: (i: Row) => number) => bs(m.reduce((t, i) => t + f(i), 0))
    if ([sum((i) => num(i.total)), sum((i) => Math.min(num(i.paid), num(i.total))), sum(outstanding)].includes(a)) return ['settlement', inside]
  }
  // نوعٌ لا يُعرف ما هو ومبلغُه سندٌ بعينه: يُسأل عنه تنبيهًا
  return unsorted && same.length ? ['unsorted', same] : null
}

// ───── المصروفُ بعد السند ─────
export type Suspects = { reason: string; strict: boolean; ids: number[]; invoices: Row[] }
export async function suspects(d: Desk, type: string, amount: number, spentAt: string): Promise<Suspects | null> {
  const a = bs(amount)
  if (a <= 0) return null
  const kind = await kindOf(d, type)
  const { purchases } = kind
  const month = firstOf(spentAt)
  const list = await bills(d, month)
  // التامّةُ في الشهرين قبل الاشتباه
  let hit = await exact(d, a, type, kind, month, list)
  if (!hit) {
    const before = firstOf(month, -1)
    const previous = await exact(d, a, type, kind, before, await bills(d, before))
    if (previous && reaches(previous[0], purchases, spentAt)) hit = previous
  }
  if (!hit && purchases && list.length && a <= total(list)) hit = ['purchases_type', list]
  if (!hit) return null
  const [reason, found] = hit
  return {
    reason,
    strict: (purchases || reason === 'single') && EXACT.includes(reason) && (await blocks(d)),
    ids: found.map((i) => Number(i.id)),
    invoices: found.slice(0, O.LIMIT).map((i) => ({
      id: Number(i.id),
      reference: String(i.supplier_ref ?? ''),
      supplier: i.supplier_name,
      issued_at: i.issued_at?.slice(0, 10) ?? null,
      nature: i.purchase_nature,
      total: num(i.total),
      remaining: outstanding(i),
      url: routeUrl('admin.purchases.invoices.show', { id: i.id }),
    })),
  }
}
/** قبل كتابة المصروف: لا اشتباهَ ← null، واشتباهٌ أُقرّ عنه ← الإقرارُ ليُحفظ، وغيرُه يُردّ */
export async function clearExpense(d: Desk, type: string, amount: number, spentAt: string, ack: Ack): Promise<Acknowledged | null> {
  const hit = await suspects(d, type, amount, spentAt)
  if (!hit) return null
  const message = hit.strict
    ? 'هذا المبلغ يطابق سندات موردين سُجّلت — تسجيله يخصم الثمن ويحتسبه مرتين.'
    : 'يبدو أن هذا المصروف يغطي سندات موردين سُجّلت وظهرت في المصروفات الشهرية — تسجيله قد يحتسب الثمن مرتين.'
  settle(d, hit.strict, d.x.__(message), ack)
  return acknowledgement(d, hit.ids, hit.reason, ack)
}

// ───── السندُ بعد المصروف ─────
const ackOf = (e: Row): Row | null => {
  const v = typeof e.overlap_ack === 'string' ? JSON.parse(e.overlap_ack) : e.overlap_ack
  return v !== null && typeof v === 'object' ? v : null
}
const settled = (e: Row): boolean => EXACT.includes(ackOf(e)?.reason)
async function coveredBy(d: Desk, bill: Row): Promise<{ expense: Row; reason: string; strict: boolean; ids: number[] } | null> {
  const start = firstOf(String(bill.issued_at))
  const [next, until] = [firstOf(start, 1), firstOf(start, 2)]
  // ومصروفٌ آجلٌ سُدّد ينتقل ‎spent_at‎ إلى يوم سداده: يُسأل عنه بشهر كتابته أيضًا
  const expenses = (
    await d.x.q(
      `select * from expenses where business_id = $1 and payroll_key is null and deleted_at is null
        and ((spent_at >= $2 and spent_at < $3) or (spent_at >= $3 and created_at >= $2 and created_at < $3)) order by id`,
      [d.bid, start, until]
    )
  ).filter((e) => !(settled(e) && holds(ackOf(e)?.invoices, bill.id)))
  if (!expenses.length) return null
  // والسندُ يُعتمد الآن: يُعدّ مع سندات شهره قبل أن يُكتب اعتمادُه
  const list = await bills(d, start)
  if (!list.some((i) => Number(i.id) === Number(bill.id))) list.push(bill)
  for (const expense of expenses) {
    const kind = await kindOf(d, String(expense.type))
    const { purchases } = kind
    const hit = await exact(d, bs(expense.amount), String(expense.type), kind, start, list)
    if (!hit || !hit[1].some((i) => Number(i.id) === Number(bill.id))) continue
    const spent = String(expense.spent_at).slice(0, 10)
    const on = spent >= until ? String(expense.created_at).slice(0, 10) : spent
    if (on >= next && !reaches(hit[0], purchases, on)) continue
    return { expense, reason: hit[0], strict: (purchases || hit[0] === 'single') && (await blocks(d)), ids: hit[1].map((i) => Number(i.id)) }
  }
  return null
}
/** قبل اعتماد السند وقبل كلّ سدادٍ عليه: الإقرارُ يُكتب على المصروف فلا يُسأل عن سنداته ثانيةً. وقد يغطّيه مصروفان */
export async function clearBill(d: Desk, bill: Row, ack: Ack): Promise<void> {
  for (let hit = await coveredBy(d, bill); hit !== null; hit = await coveredBy(d, bill)) {
    const e = hit.expense
    settle(
      d,
      hit.strict,
      d.x.__('المصروف :r بمبلغ :a سُجّل من قبل ويطابق سندات هذا الشهر — المتابعة تخصم الثمن وتحتسبه مرتين.', { r: e.reference ?? '#' + e.id, a: amount3(num(e.amount)) }),
      ack
    )
    const fresh = acknowledgement(d, hit.ids, hit.reason, ack)
    if (settled(e)) fresh.invoices = [...new Set<number>([...ackOf(e)!.invoices, ...fresh.invoices])]
    await d.x.update('expenses', e, { overlap_ack: jsonEncode(fresh) })
    await log(d, `سند المورّد ${bill.supplier_ref} مع المصروف ${e.reference ?? ''}`, fresh, Number(e.id))
  }
}

// ───── ما يشتركان فيه ─────
/** أرقامُ السندات ومرجعُ المصروف لا أسماءُ الموردين */
export const log = (d: Desk, what: string, ack: Acknowledged, expenseId: number) =>
  d.log(`سجّل ${what} رغم تنبيه أنه قد يغطي سندات موردين (معرّفات: ${ack.invoices.slice(0, O.LIMIT).join('، ')})`, expenseId)
function settle(d: Desk, strict: boolean, message: string, ack: Ack): void {
  if (strict && !d.by.overrides) throw new OverlapRefused(message + ' ' + d.x.__('إن كانا عمليتين مختلفتين فاطلب تسجيله ممن يملك صلاحية تجاوز عدم المطابقة.'))
  if (!ack.given) throw new OverlapRefused(message)
  if (strict && ack.reason === null) throw new OverlapRefused(message + ' ' + d.x.__('اكتب سبب المتابعة — يُحفظ في السجل.'))
}
const acknowledgement = (d: Desk, ids: number[], reason: string, ack: Ack): Acknowledged => ({
  invoices: ids,
  reason,
  by: d.by.id,
  at: now().toFormat("yyyy-MM-dd'T'HH:mm:ssZZ"),
  note: ack.reason,
})
