/**
 * إثباتُ استرجاع Paymob في الدفتر حين يُعرف، قبل أن يقرّر التاجرُ ماذا كان:
 *   مدين 1300 ذمم العملاء / دائن 1360 Paymob تحت التسوية، بتاريخه الفعليّ، أو اليومَ إن أُقفلت فترتُه.
 * البيعُ قائمٌ والمالُ عاد، فالعميلُ مدينٌ به حتى يُقرَّر. لا يمسّ مبيعاتٍ ولا ضريبةً ولا مخزونًا، ولا يُنشئ حركةَ بنك.
 *
 * ثمّ يُقرَّر: عاد دينًا، أو أُلغي البيعُ أو خُفّض، أو كان تعويضًا (invoices/refund_treatment.ts). وما عولج من باب الطلب أو التحصيل يخرج من 1360 بقيده
 * هو، فيُردّ من الإثبات قدرُه: المالُ يخرج من 1360 مرّةً واحدة أيًّا كان الباب. الدفترُ هو الذاكرة: يُقرأ كم أُثبت ويُكتب الفرقُ وحدَه.
 */
import { num, type Ctx } from '../../console/ctx.js'
import { day, now, parse, stamp } from '../../console/clock.js'
import { ClosedPeriod, openOr, post } from '../../console/support/ledger.js'
import { reverse } from '../../console/support/ledger_reverse.js'
import { round3 } from '../../t3/money.js'
import { payments, type Paid } from './paymob_position.js'
import { column, COUNTED, enabled, ENTRY, type Of } from './paymob_refunds.js'

const CLASS: Record<Of, string> = { intent: 'App\\Models\\StorePaymentIntent', link: 'App\\Models\\CustomerPaymentLink' }
export const SOURCE = 'استرجاع Paymob'
/** أيُثبت من تلقاء نفسه؟ ما وصل بعد فتح المفتاح؛ وما بُني من إشعاراتٍ قديمة لا يُكتب له قيدٌ إلّا بطلب صاحبه. SQL على `r` */
export const RECOGNISED = `coalesce(r.recognise, r.source <> 'backfill')`
/** معالجاتٌ يقابلها ما أُثبت: يبقى الإثباتُ ما بقيت. والدينُ ليس منها: يخرج من 1360 بقيدٍ على الطلب نفسه أو بإلغاء التحصيل */
const OFFSETS = `t.undone_at is null and t.kind in ('compensation', 'reduction')`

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
/** أُلغي الطلبُ كلُّه أو التحصيلُ كلُّه: ما قُرّر فيه من قبلُ سقط معه، فلا يبقى مردودٌ وضريبتُه لبيعٍ لم يعد. يُعكس بقيده ويبقى مكتوبًا أنّه أُلغي */
async function dropWithSale(s: Shop, all: Paid[], userId: number | null): Promise<boolean> {
  const { x, bid } = s, gone = all.filter((p) => p.came > 0.0005 && Math.abs(p.entered) < 0.0005 && (p.state === 'ملغي' || p.state === 'ملغى'))
  if (!gone.length) return false
  const rows = await x.q(`select t.* from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id where t.business_id = $1 and ${OFFSETS} and (r.store_payment_intent_id = any($2) or r.customer_payment_link_id = any($3)) order by t.id`,
    [bid, gone.filter((p) => p.type === 'intent').map((p) => p.id), gone.filter((p) => p.type === 'link').map((p) => p.id)])
  for (const t of rows) {
    if (!(await x.one('select 1 from journal_entries where id = $1 and business_id = $2', [t.journal_entry_id, bid]))) continue
    await reverse(x, t.journal_entry_id, null, userId, 'أُلغي البيع نفسه')
    await x.q('update paymob_refund_treatments set undone_at = $2, undone_by = $3, updated_at = $2 where id = $1', [t.id, stamp(), userId])
  }
  return rows.length > 0
}
/** يكتب ما بين المُثبت وما ينبغي. يُعاد بلا أثر. يُسأل بلا قفلٍ أوّلًا، ويُكتب تحت قفل المتجر بعد أن يُقرأ ثانيةً */
export async function rebalance(s: Shop, userId: number | null = null): Promise<number> {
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
  if (!(await read()).plan.length) return 0
  return x.tx(async () => {
    await x.q('select id from businesses where id = $1 for update', [bid])
    let now_ = await read(), wrote = 0
    if (await dropWithSale(s, now_.all, userId)) now_ = await read()
    for (const { p, mine, gap: whole } of now_.plan) {
      let gap = whole
      if (Math.abs(gap) < 0.0005) continue
      const write = (amount: number, back: boolean, description: string, date = now()) =>
        post(x, { bid, description: [...description].slice(0, 255).join(''), date, source: back ? 'عكس ' + SOURCE : SOURCE, userId, from: { type: CLASS[p.type], id: p.id, business_id: bid },
          lines: back ? [{ account: 'paymob_clearing', debit: amount }, { account: 'receivable', credit: amount }] : [{ account: 'receivable', debit: amount }, { account: 'paymob_clearing', credit: amount }] })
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
/** باقي الطلب يُحصَّل من صفحته حيث فُتح للمتجر تعديلُ فواتيره (NotesAndEdits)؛ وإلّا فلا يُجعل عليه دينٌ لا بابَ لتحصيله */
export const ordersOwe = async (x: Ctx, bid: number): Promise<boolean> => (await x.one('select 1 from businesses where id = $1 and order_notes_and_edits_enabled = true', [bid])) !== null
/** ما بقي بلا قرار من استرجاعات الدفعة */
export const undecided = (p: Paid, offset: number): number => round3(Math.max(0, p.recognised - offset))
/** كم استرجاعًا مُثبتًا ينتظر قرارَ التاجر */
export async function waiting(x: Ctx, bid: number): Promise<number> {
  const off = await offsets(x, bid)
  return round3((await payments(as({ x, bid }))).reduce((t, p) => t + undecided(p, off.get(p.key) ?? 0), 0))
}
