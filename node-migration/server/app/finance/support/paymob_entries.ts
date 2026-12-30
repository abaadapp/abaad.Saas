/**
 * استرجاعُ Paymob في الدفتر خطوتان لا تُخلطان:
 *   ١ أكّدته Paymob      مدين 1365 استرجاعات بانتظار المعالجة / دائن 1360 Paymob تحت التسوية. بتاريخه الفعليّ، أو اليومَ إن أُقفلت فترتُه.
 *                        المالُ خرج من عند Paymob وهذا وحدَه المعلوم: لا دينَ على العميل، ولا مبيعاتَ ولا ضريبةَ ولا مخزونَ ولا حركةَ بنك.
 *   ٢ قرّر التاجرُ سببَه  يخرج من 1365 إلى مكانه (invoices/refund_treatment.ts). ولا يدخل 1300 إلّا إن قال إنّ العميل ما زال مطالبًا به.
 *
 * وما عولج من باب الطلب أو التحصيل يخرج من 1360 بقيده هو، فيُردّ من 1365 قدرُه: المالُ يخرج من 1360 مرّةً واحدة أيًّا كان الباب.
 * الدفترُ هو الذاكرة: يُقرأ كم أُثبت ويُكتب الفرقُ وحدَه.
 */
import { num, type Ctx, type Row } from '../../console/ctx.js'
import { day, now, parse, stamp } from '../../console/clock.js'
import { ClosedPeriod, ensureSystemAccounts, openOr, post } from '../../console/support/ledger.js'
import { reverse } from '../../console/support/ledger_reverse.js'
import { round3 } from '../../t3/money.js'
import { lockShelves, move } from '../../t5/stock.js'
import { payments, type Paid } from './paymob_position.js'
import { column, COUNTED, enabled, ENTRY, type Of } from './paymob_refunds.js'

const CLASS: Record<Of, string> = { intent: 'App\\Models\\StorePaymentIntent', link: 'App\\Models\\CustomerPaymentLink' }
export const SOURCE = 'استرجاع Paymob'
/** أيُثبت من تلقاء نفسه؟ ما وصل بعد فتح المفتاح؛ وما بُني من إشعاراتٍ قديمة لا يُكتب له قيدٌ إلّا بطلب صاحبه. SQL على `r` */
export const RECOGNISED = `coalesce(r.recognise, r.source <> 'backfill')`
/** معالجاتٌ يقابلها ما أُثبت: يبقى الإثباتُ ما بقيت. والدينُ ليس منها: يخرج من 1360 بقيدٍ على الطلب نفسه أو بإلغاء التحصيل */
const OFFSETS = `t.undone_at is null and t.kind in ('compensation', 'reduction')`

/** الحسابُ المؤقّت: يُفتح مع أوّل استرجاعٍ يُثبت، لمن فُتح له المفتاح وحدَه. ليس في الدليل الافتراضيّ، فلا يظهر لمتجرٍ لا يحتاجه */
export const PENDING = { key: 'paymob_refunds_pending', code: '1365', name: 'استرجاعات Paymob بانتظار المعالجة' }
export async function pending(x: Ctx, bid: number): Promise<Row> {
  const find = () => x.one('select * from accounts where business_id = $1 and system_key = $2 limit 1', [bid, PENDING.key])
  const had = await find()
  if (had) return had
  await x.q('select id from businesses where id = $1 for update', [bid])
  const made = await find()
  if (made) return made
  await ensureSystemAccounts(x, bid)
  const beside = (await x.one("select parent_id from accounts where business_id = $1 and system_key = 'paymob_clearing' limit 1", [bid]))!
  let code = PENDING.code
  for (let n = 1; await x.one('select 1 from accounts where business_id = $1 and code = $2 limit 1', [bid, code]); n++) code = `${PENDING.code}-${n}`
  return x.insert('accounts', { active: true, business_id: bid, parent_id: beside.parent_id, code, name: PENDING.name, type: 'أصل', normal_side: 'debit', system_key: PENDING.key })
}

export type Shop = { x: Ctx; bid: number; t?: (key: string, replace?: any) => string }
const as = (s: Shop) => ({ x: s.x, bid: s.bid, t: s.t ?? ((k: string) => k) }) as any
/** ما عولج بقيدٍ يقابل الإثبات، لكلّ دفعة */
export async function offsets(x: Ctx, bid: number): Promise<Map<string, number>> {
  const rows = await x.q(`select r.store_payment_intent_id as intent, r.customer_payment_link_id as link, sum(t.amount) as v from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id where t.business_id = $1 and ${OFFSETS} group by 1, 2`, [bid])
  return new Map(rows.map((r) => [r.intent === null ? `link:${r.link}` : `intent:${r.intent}`, round3(num(r.v))]))
}
/** ما ينبغي أن يكون مُثبتًا: المردودُ الذي لم يخرج من 1360 بباب الطلب أو التحصيل */
function wanted(p: Paid, eligible: number, offset: number): number {
  if (p.returned === null || p.returned > p.amount + 0.0005 || p.came < 0.0005) return round3(offset)
  const handled = Math.max(0, round3(p.amount - p.entered))
  return round3(Math.max(offset, Math.min(eligible, Math.max(0, p.returned - handled))))
}
/** متاجرُ لم يُثبت فيها شيءٌ قطّ: يُسأل عنها مرّةً لكلّ عمليّة، فلا كلفةَ على من لم يُفتح له المفتاح */
const never = new Set<number>()
export const untouched = (bid: number): boolean => !enabled(ENTRY, bid) && never.has(bid)
/** من أُطفئ مفتاحُه بعد أن أُثبت له: لا يُثبت جديد، ويبقى ما أُثبت يُردّ حين يُعالَج — وإلّا خرج المالُ من 1360 مرّتين */
async function working(x: Ctx, bid: number): Promise<'full' | 'release' | null> {
  if (enabled(ENTRY, bid)) { never.delete(bid); return 'full' }
  if (never.has(bid)) return null
  if (await x.one(`select 1 from journal_entries where business_id = $1 and source = '${SOURCE}' limit 1`, [bid])) return 'release'
  never.add(bid)
  return null
}
/** قطعٌ أعادها إشعارٌ إلى الرفّ ثمّ أُلغي الإشعار، أو أُلغي طلبُها كلُّه فأعادها ثانيةً: تخرج بقدر ما دخلت */
export async function unshelve(x: Ctx, bid: number, t: Row): Promise<void> {
  const moved = (typeof t.stock === 'string' ? JSON.parse(t.stock) : t.stock) as { branch: number | null; rows: [number, number][] } | null
  if (!moved?.rows.length) return
  const pg: any = { query: async (sql: string, values: unknown[] = []) => { const { rows, count } = await x.exec(sql, values as any[]); return { rows, rowCount: count } } }
  for (const [id, delta] of moved.rows) {
    const product = await x.one('select * from products where business_id = $1 and id = $2 for update', [bid, id])
    await move(pg, { bid, branchId: moved.branch, product, delta: -delta, type: 'تعديل فاتورة', employee: null, note: t.number })
  }
}
/** أُلغي الطلبُ كلُّه أو التحصيلُ كلُّه: ما قُرّر فيه من قبلُ سقط معه، فلا يبقى مردودٌ وضريبتُه لبيعٍ لم يعد. يُعكس بقيده ويبقى مكتوبًا أنّه أُلغي */
const dropped = async (x: Ctx, bid: number, all: Paid[]): Promise<Row[]> => {
  const gone = all.filter((p) => p.came > 0.0005 && Math.abs(p.entered) < 0.0005 && (p.state === 'ملغي' || p.state === 'ملغى'))
  return gone.length ? x.q(`select t.* from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id where t.business_id = $1 and ${OFFSETS} and (r.store_payment_intent_id = any($2) or r.customer_payment_link_id = any($3)) order by t.id`,
    [bid, gone.filter((p) => p.type === 'intent').map((p) => p.id), gone.filter((p) => p.type === 'link').map((p) => p.id)]) : []
}
export const movedBy = (t: Row): number[] => ((typeof t.stock === 'string' ? JSON.parse(t.stock) : t.stock)?.rows ?? []).map((m: [number, number]) => m[0])
const shelvesOfDropped = async (x: Ctx, bid: number, all: Paid[]): Promise<number[]> => (await dropped(x, bid, all)).flatMap(movedBy)
async function dropWithSale(s: Shop, all: Paid[], userId: number | null): Promise<boolean> {
  const { x, bid } = s, rows = await dropped(x, bid, all)
  for (const t of rows) {
    if (!(await x.one('select 1 from journal_entries where id = $1 and business_id = $2', [t.journal_entry_id, bid]))) continue
    await reverse(x, t.journal_entry_id, null, userId, 'أُلغي البيع نفسه')
    await unshelve(x, bid, t)
    await x.q('update paymob_refund_treatments set undone_at = $2, undone_by = $3, updated_at = $2 where id = $1', [t.id, stamp(), userId])
  }
  return rows.length > 0
}
/** يكتب ما بين المُثبت وما ينبغي. يُعاد بلا أثر. يُسأل بلا قفلٍ أوّلًا، ويُكتب تحت قفل المتجر بعد أن يُقرأ ثانيةً */
export async function rebalance(s: Shop, userId: number | null = null, inside = false): Promise<number> {
  const { x, bid } = s, mode = await working(x, bid)
  if (mode === null) return 0
  const read = async () => {
    const off = await offsets(x, bid), refunds = await x.q(`select r.* from paymob_refunds r where r.business_id = $1 and ${COUNTED} and ${RECOGNISED} order by r.id`, [bid]), all = await payments(as(s), true)
    const plan = all.map((p) => {
      const mine = refunds.filter((r) => Number(r[column(p.type)]) === p.id), want = wanted(p, round3(mine.reduce((t, r) => t + num(r.amount), 0)), off.get(p.key) ?? 0)
      return { p, mine, off: off.get(p.key) ?? 0, gap: round3(want - p.recognised) }
    })
    return { all, plan: plan.filter((q) => q.gap < -0.0005 || (q.gap > 0.0005 && mode === 'full') || (q.off > 0.0005 && Math.abs(q.p.entered) < 0.0005)) }
  }
  const seen = await read()
  if (!seen.plan.length) return 0
  return x.tx(async () => {
    // الرفوفُ قبل المتجر، كما تقفلهما كلُّ بيعة. ومن داخل قرارٍ يمسك المتجرَ أصلًا لا يُلمس رفّ: يُترك لما بعده
    if (!inside) await lockShelves({ query: (q: string, v: unknown[]) => x.exec(q, v as any[]) } as any, bid, await shelvesOfDropped(x, bid, seen.all))
    await x.q('select id from businesses where id = $1 for update', [bid])
    const held = await pending(x, bid)
    let now_ = await read(), wrote = 0
    if (!inside && (await dropWithSale(s, now_.all, userId))) now_ = await read()
    for (const { p, mine, gap: whole } of now_.plan) {
      let gap = whole
      if (Math.abs(gap) < 0.0005) continue
      const write = (amount: number, back: boolean, description: string, date = now()) =>
        post(x, { bid, description: [...description].slice(0, 255).join(''), date, source: back ? 'عكس ' + SOURCE : SOURCE, userId, from: { type: CLASS[p.type], id: p.id, business_id: bid },
          lines: back ? [{ account: 'paymob_clearing', debit: amount }, { account: held, credit: amount }] : [{ account: held, debit: amount }, { account: 'paymob_clearing', credit: amount }] })
      if (gap < 0) { await write(-gap, true, `عولج استرجاع Paymob — ${p.number ?? ''} ${p.invoice ?? ''}`); wrote++; continue }
      if (mode !== 'full') continue
      for (const r of mine) {
        if (gap < 0.0005) break
        if (r.entry_id !== null) continue
        const amount = round3(Math.min(gap, num(r.amount))), real = parse(r.refunded_at ?? r.created_at), date = await openOr(x, bid, real)
        const entry = await write(amount, false, `استرجاع Paymob ${r.provider_refund_id} — ${p.number ?? ''} ${p.invoice ?? ''}${day(date) === day(real) ? '' : ` — وقع في ${day(real)} وفترتُه مقفلة`}`, date)
        await x.update('paymob_refunds', r, { entry_id: entry.id, entered_on: day(date) }, { entered_on: 'date' })
        gap = round3(gap - amount); wrote++
      }
      // عاد الطلبُ غيرَ معالَجٍ بعد أن عولج: يُثبت ما نقص من جديد
      if (gap > 0.0005) { await write(gap, false, `استرجاع Paymob — ${p.number ?? ''} ${p.invoice ?? ''}`); wrote++ }
    }
    return wrote
  })
}
/** بعد كلّ كتابةٍ قد تكون معالجة: الطلبُ وتحصيلُه وتعديلُه. سقوطُها لا يردّ ما كُتب؛ وتُعاد عند الإشعار التالي وعند التسوية */
export async function follow(s: Shop, userId: number | null = null): Promise<void> {
  try { await rebalance(s, userId) } catch (e) {
    // فترةُ اليوم نفسُها مقفلة: يبقى غيرَ مُثبتٍ ويُقال على الشاشة، ولا تُفتح فترةٌ من تلقاء نفسها
    if (!(e instanceof ClosedPeriod)) s.x.report(e, { paymob: 'refund entries', business: s.bid })
  }
}
/** ما بقي بلا قرار من استرجاعات الدفعة */
export const undecided = (p: Paid, offset: number): number => round3(Math.max(0, p.recognised - offset))
/** أعولج استرجاعُ هذا الطلب بتخفيضٍ أو تعويضٍ أو قطعٍ عادت؟ فتصحيحُ بنوده بعدها يردّ المالَ نفسَه مرّةً ثانية: يُتراجع عن المعالجة أوّلًا */
export const TREATED_FIRST = 'عولج استرجاع Paymob لهذا الطلب من قبل. تراجع عن معالجته من «روابط الدفع» أولًا، ثم صحّح الطلب، حتى لا يُخصم المبلغ مرتين.'
export async function treatedRefund(q: (sql: string, v?: any[]) => Promise<Row[]>, bid: number, orderId: number): Promise<boolean> {
  if (!(await q("select 1 from information_schema.tables where table_schema = current_schema() and table_name = 'paymob_refund_treatments'")).length) return false
  return (await q(`select 1 from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id join store_payment_intents i on i.id = r.store_payment_intent_id where t.business_id = $1 and i.order_id = $2 and ${OFFSETS} limit 1`, [bid, orderId])).length > 0
}
/** دينٌ عاد باسترجاعٍ على هذا الطلب ولم يُسدَّد: يُحصَّل ولو لم يُفتح للمتجر تعديلُ فواتيره، ولو أُطفئ المفتاحُ بعده */
export async function refundDebt(x: Pick<Ctx, 'one'>, bid: number, where: { order?: string; id?: number }): Promise<Row | null> {
  if (!(await x.one("select 1 from information_schema.tables where table_schema = current_schema() and table_name = 'paymob_refund_treatments'"))) return null
  return x.one(`select t.id, o.number, o.branch_id, o.balance_due from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id join store_payment_intents i on i.id = r.store_payment_intent_id join orders o on o.id = i.order_id
    where t.business_id = $1 and o.business_id = $1 and t.kind = 'debt' and t.undone_at is null and o.balance_due > 0 and o.status <> 'ملغي' and ${where.id === undefined ? 'o.number = $2' : 't.id = $2'} order by t.id limit 1`, [bid, where.id ?? where.order])
}
