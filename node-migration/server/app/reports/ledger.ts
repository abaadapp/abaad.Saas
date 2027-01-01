/** C2 — جانبُ القراءة من Ledger وProfitability وتكلفةُ البضاعة (Demo::cogsByBucket): كلُّ رقمٍ من سطور الدفتر المرحَّلة. */
import { C } from './constants.js'
import { K } from '../purchases/constants.js'
import {
  addDays,
  addMonths,
  DAY,
  endOfMonth,
  fl,
  fY,
  his,
  int,
  ljF,
  parse,
  r3,
  round,
  stamp,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  at,
  Y,
  ym,
  ymd,
  type T,
} from './php.js'
import { q, one, type Ctx } from './context.js'
import { compile, type Frag, list, NONE, pluck, raw, sql, when } from './sql.js'
import type { Period } from './period.js'

const { STR, CLASS } = C
const { LOSS_METHOD } = K.EXPENSES
const SALE_SOURCE = 'مبيعات'
export type Unit = 'hour' | 'day' | 'month'
const FMT: Record<Unit, string> = { hour: 'HH24', day: 'YYYY-MM-DD', month: 'YYYY-MM' }
/** Demo::bucketSql */
export const bucketSql = (col: string, u: Unit): Frag => raw(`to_char(${col}, '${FMT[u]}')`)

// ── سطورُ الدفتر المرحَّلة. الشكلُ: from … where … (يُضاف إليه شرطٌ أو تجميع)
type Win = { start: T | null; end: T | null; branch: number | null }
const JOINS = raw(
  ' from journal_lines inner join journal_entries on journal_entries.id = journal_lines.journal_entry_id inner join accounts on accounts.id = journal_lines.account_id'
)
const between = (col: string, w: Win): Frag =>
  sql`${when(w.start !== null, () => sql` and ${raw(col)} >= ${ymd(w.start!)}`)}${when(w.end !== null, () => sql` and ${raw(col)} < ${ymd(w.end!)}`)}`
const onEntry = (w: Win): Frag => between('journal_entries.entry_date', w)
export const posted = (c: Ctx, w: Win, extra: Frag, join: Frag = NONE): Frag =>
  sql`${JOINS}${join}
    where journal_entries.business_id = ${c.bid}
    and accounts.business_id = ${c.bid}
    and journal_entries.posted = true${onEntry(w)}${when(w.branch !== null, () => sql` and journal_entries.branch_id = ${w.branch}`)}${extra}`
export const REVENUE = sql` and accounts.type = ${STR.REVENUE_TYPE}`
export const OPERATING = sql`
  and accounts.type = ${STR.EXPENSE_TYPE}
  and (accounts.system_key is null or accounts.system_key not in ('cogs', 'consigned_cogs'))`
export const SHARES = sql` and accounts.system_key = 'boutique_shares'`
export const OUTPUT_TAX = sql`
  and accounts.system_key = 'tax_payable'
  and exists (select 1 from journal_lines as rl
  inner join accounts as ra on ra.id = rl.account_id where rl.journal_entry_id = journal_entries.id
  and ra.type = ${STR.REVENUE_TYPE})`
const CREDIT = raw('journal_lines.credit - journal_lines.debit')
const DEBIT = raw('journal_lines.debit - journal_lines.credit')
/** المجموعُ نفسُه يُسأل مرّاتٍ في الصفحة الواحدة (البطاقة والربح والتنبيه): يُقرأ مرّةً لكلّ سياق، والسياقُ طلبُ صفحةٍ يقرأ ولا يكتب */
const sums = new WeakMap<Ctx, Map<string, Promise<number>>>()
const total = (c: Ctx, what: Frag, from: Frag): Promise<number> => {
  const ask = sql`select sum(${what}) as aggregate${from}`
  const { text, values } = compile(ask)
  const key = text + JSON.stringify(values)
  const known = sums.get(c) ?? new Map<string, Promise<number>>()
  sums.set(c, known)
  if (!known.has(key)) known.set(key, pluck(one(c, ask), 'aggregate').then(fl))
  return known.get(key)!
}

export const netRevenue = async (c: Ctx, w: Win) =>
  r3(await total(c, CREDIT, posted(c, w, REVENUE)))
export const outputTax = async (c: Ctx, w: Win) =>
  r3(await total(c, CREDIT, posted(c, w, OUTPUT_TAX)))
export const OTHER_INCOME = sql` and accounts.system_key = 'other_income'`
/** دخلٌ ليس بيعًا: يدخل صافي الإيراد والربح، ولا يدخل المبيعات */
export const otherIncome = async (c: Ctx, w: Win) =>
  r3(await total(c, CREDIT, posted(c, w, OTHER_INCOME)))
export const boutiqueShares = async (c: Ctx, w: Win) =>
  r3(await total(c, DEBIT, posted(c, w, SHARES)))
export const operatingExpenses = async (c: Ctx, w: Omit<Win, 'branch'>) =>
  r3(await total(c, DEBIT, posted(c, { ...w, branch: null }, OPERATING)))

// ── ما بِيع، وما رُدَّ وأُلغي، والصافي: تعريفٌ واحدٌ للبطاقات والرسوم والتقارير والتنبيهات والبريد، كلُّه من الدفتر.
// الصافي إيرادُ البيع وضريبتُه. والمردودُ: كلُّ قيدِ عكسٍ (إلغاءُ فاتورةٍ أو طلب) وكلُّ إشعارٍ دائن وكلُّ قيدٍ يدويٍّ يُنقص البيع. وما بِيع = الصافي + المردود.
// وبيعٌ قائمٌ لا قيدَ حيًّا له يدخل من طلبه: رفض الدفترُ قيدَه (فترةٌ مقفلة) فأُتمّ البيعُ بلاه، أو مبيعاتُ متجرٍ رُحّلت ملخَّصةً شهريًّا — وعندها لا يُقرأ
// الملخّصُ نفسُه، فلا يومَ له ولا قناة. لا يُخفى بيعٌ تمّ: يُقال في اللوحة ما لم يُرحَّل منه (`unpostedSales`).
// وتصحيحُ الطلب (في يوم بيعه وحدَه) عكسٌ يليه قيدُ بيعٍ ثانٍ له: فرقُهما هو ما جرى — إن نقص فهو مردود، وإن زاد فهو بيعٌ زاد. يُقرأ كلُّ عكسٍ مع ما يليه، لا مجموعُ الطلب،
// فأيّامُ الشهر تجمع شهرَها مهما قُسمت. وليس كلُّ إيرادٍ بيعًا: «إيرادات أخرى» (خصوماتُ مسيرة الرواتب، ربحُ بيع أصل) في الربح لا في المبيعات،
// و«حصص البوتيك» تُطرح من الإيراد لا من المبيعات.
const NOT_A_SALE = list(['other_income', 'boutique_shares'])
const SOLD_ACCOUNT = sql`(accounts.type = ${STR.REVENUE_TYPE} and (accounts.system_key is null or accounts.system_key not in (${NOT_A_SALE})))`
/** قيدُ مبيعات شهرٍ ملخَّصة (لا طلبَ له)، أو عكسُه — وطلباتُ ذلك الشهر في النظام بلا قيود، فتُقرأ بدلَه. وشهرٌ لا طلباتِ له هنا (قبل الانضمام) يبقى بقيده */
const SUMMARISED = sql`(journal_entries.sourceable_id is null and exists (select 1 from journal_entries as month_entry
  where month_entry.id = coalesce(journal_entries.reverses_id, journal_entries.id) and month_entry.source = ${SALE_SOURCE}
  and exists (select 1 from orders as sold_then where sold_then.business_id = month_entry.business_id and sold_then.is_held = false and sold_then.status <> ${STR.CANCELLED} and sold_then.total <> 0
  and sold_then.ordered_at >= date_trunc('month', month_entry.entry_date) and sold_then.ordered_at < date_trunc('month', month_entry.entry_date) + interval '1 month'
  and not exists (select 1 from journal_entries as its_own where its_own.sourceable_type = ${CLASS.Order} and its_own.sourceable_id = sold_then.id and its_own.source = ${SALE_SOURCE} and its_own.posted = true and its_own.reverses_id is null and its_own.reversed_at is null))))`
const SALES = sql`
  and (${SOLD_ACCOUNT}
  or (accounts.system_key = 'tax_payable'
  and exists (select 1 from journal_lines as rl
  inner join accounts as ra on ra.id = rl.account_id where rl.journal_entry_id = journal_entries.id
  and ra.type = ${STR.REVENUE_TYPE})))`
export type Sides = { gross: number; undone: number; net: number }
const sides = (net: unknown, back: unknown): Sides => ({
  gross: r3(fl(net) - fl(back)),
  undone: r3(-fl(back)),
  net: r3(fl(net)),
})
/**
 * قيدُ الطلب يحمل طلبَه: منه قناةُ البيع وساعتُه وطريقةُ دفعه. وإشعارُ فاتورةٍ تغطّي طلبات يُحسب على باب ما بِيع: الطلبُ الذي رُبط به الإشعار،
 * وإلّا أوّلُ طلبٍ قائمٍ تغطّيه الفاتورة (بالترتيب الذي يوزّع به السجلُّ الإشعار). وما عداهما من فواتير العملاء لا طلبَ له.
 */
const ORDER_OF_ENTRY = sql`
    left join orders on orders.id = case when journal_entries.sourceable_type = ${CLASS.Order} then journal_entries.sourceable_id
    when journal_entries.sourceable_type = ${CLASS.CustomerCreditNote} then coalesce(
      (select noted.order_id from customer_credit_note_orders as noted where noted.customer_credit_note_id = journal_entries.sourceable_id order by noted.id limit 1),
      (select covered.order_id from customer_credit_notes as note
      inner join customer_invoice_orders as covered on covered.customer_invoice_id = note.customer_invoice_id
      inner join orders as held on held.id = covered.order_id and held.status <> ${STR.CANCELLED}
      where note.id = journal_entries.sourceable_id order by held.ordered_at, held.id limit 1)) end`
const byChannel = (channel: string | null): boolean => channel !== null && channel !== ''
/** «invoice» بابُ فواتير العملاء في سجلّ المبيعات: قيودُها وإشعاراتُها وعكسُها، لا قيودُ الطلبات */
export const INVOICE_DOOR = 'invoice'
const INVOICE_ENTRIES = list([STR.INV_SOURCE, STR.INV_CREDIT, STR.INV_DEBIT])
const OF_INVOICE = sql`(orders.id is null and (journal_entries.source in (${INVOICE_ENTRIES}) or exists (select 1 from journal_entries as undone_of
        where undone_of.id = journal_entries.reverses_id and undone_of.source in (${INVOICE_ENTRIES}))))`
const onChannel = (channel: string | null): Frag =>
  !byChannel(channel)
    ? NONE
    : channel === INVOICE_DOOR
      ? sql` and ${OF_INVOICE}`
      : sql` and orders.id is not null${channelScope(channel)}`
/**
 * المردودُ في الفترة، قيدًا قيدًا (`back`، سالبًا): قيودُ العكس والإشعاراتُ الدائنة وحدَها، فلا يُمرّ على سطور البيع كلِّها.
 * و`again` قيدُ البيع الذي أُعيد بعد عكسٍ لتصحيح: يُقرأ معه، فما زاد به ليس مردودًا. `key` ما يُجمع عليه.
 * وقيمةُ القيد إيرادُ بيعه، وضريبتُه إن كان فيه إيراد.
 */
/** أوراقُ البيع: ما سواها يمسّ المبيعاتِ بيدٍ */
const SALE_PAPERS = list([CLASS.Order, CLASS.CustomerInvoice, CLASS.CustomerCreditNote, CLASS.CustomerDebitNote])
const undoneEntries = async (c: Ctx, w: Win, key: Frag | null, channel: string | null, { taxed = true, ordered = false } = {}): Promise<Frag> => {
  const months = await summarised(c)
  const keyed = when(key, () => raw(', key'))
  return sql`(select id, reverses_id, sourceable_type, sourceable_id, again${keyed}, by_hand,
    case when again is not null or by_hand then least(sum(worth), 0) else sum(worth) end as back
    from (select u.id, u.reverses_id, u.sourceable_type, u.sourceable_id, u.again, u.by_hand${when(key, () => raw(', u.key'))},
    coalesce(sum(${CREDIT}) filter (where ${SOLD_ACCOUNT}), 0)
    ${taxed ? sql`+ case when bool_or(accounts.type = ${STR.REVENUE_TYPE}) then coalesce(sum(${CREDIT}) filter (where accounts.system_key = 'tax_payable'), 0) else 0 end` : NONE} as worth
    from (with picked as materialized (select journal_entries.* from journal_entries
    where journal_entries.business_id = ${c.bid} and journal_entries.posted = true
    and (journal_entries.reverses_id is not null or journal_entries.source = ${STR.INV_CREDIT} or journal_entries.sourceable_type is null or journal_entries.sourceable_type not in (${SALE_PAPERS}))${when(months, () => sql` and not ${SUMMARISED}`)}${onEntry(w)}${when(w.branch !== null, () => sql` and journal_entries.branch_id = ${w.branch}`)})
    select journal_entries.id, journal_entries.reverses_id, journal_entries.sourceable_type, journal_entries.sourceable_id${when(key, () => sql`, ${key!} as key`)},
    (journal_entries.reverses_id is null and journal_entries.source <> ${STR.INV_CREDIT}) as by_hand,
    case when undone_sale.id is not null then (select min(p.id) from journal_entries as p
      where p.sourceable_type = journal_entries.sourceable_type and p.sourceable_id = journal_entries.sourceable_id and p.business_id = journal_entries.business_id
      and p.source = ${SALE_SOURCE} and p.reverses_id is null and p.posted = true and p.id > journal_entries.id) end as again
    from picked as journal_entries${ordered || byChannel(channel) ? ORDER_OF_ENTRY : NONE}
    left join journal_entries as undone_sale on undone_sale.id = journal_entries.reverses_id and undone_sale.source = ${SALE_SOURCE}
    and undone_sale.sourceable_type = ${CLASS.Order}
    where true${onChannel(channel)}) as u
    cross join lateral (values (u.id), (u.again)) as both_of(entry_id)
    inner join journal_lines on journal_lines.journal_entry_id = both_of.entry_id
    inner join accounts on accounts.id = journal_lines.account_id and (accounts.type = ${STR.REVENUE_TYPE} or accounts.system_key = 'tax_payable')
    group by u.id, u.reverses_id, u.sourceable_type, u.sourceable_id, u.again, u.by_hand${when(key, () => raw(', u.key'))}, both_of.entry_id) as entries
    group by id, reverses_id, sourceable_type, sourceable_id, again, by_hand${keyed}) as undone`
}
/**
 * حالتان نادرتان يُسأل عنهما مرّةً لكلّ طلبِ صفحة، فلا يدفع ثمنَهما كلُّ استعلام: أللمتجر قيودُ شهرٍ ملخَّصة؟ وأفي الفترة بيعٌ بلا قيد؟
 */
const asked = new WeakMap<Ctx, Map<string, Promise<boolean>>>()
function once(c: Ctx, key: string, ask: () => Promise<boolean>): Promise<boolean> {
  const known = asked.get(c) ?? new Map<string, Promise<boolean>>()
  asked.set(c, known)
  if (!known.has(key)) known.set(key, ask())
  return known.get(key)!
}
const summarised = (c: Ctx) =>
  once(c, 'summarised', async () =>
    (await one(c, sql`select exists (select 1 from journal_entries where business_id = ${c.bid} and sourceable_type is null and sourceable_id is null and source = ${SALE_SOURCE}) as yes`)).yes === true)
const waits = (c: Ctx, w: Win) =>
  once(c, `waits ${w.start} ${w.end} ${w.branch}`, async () => (await one(c, sql`select exists (select 1${unposted(c, w, null)}) as yes`)).yes === true)
const salesOf = async (c: Ctx): Promise<Frag> => ((await summarised(c)) ? sql`${SALES} and not ${SUMMARISED}` : SALES)
/** بيعٌ قائمٌ في الفترة لا قيدَ حيًّا له */
const unposted = (c: Ctx, w: Win, channel: string | null): Frag =>
  byChannel(channel) && channel === INVOICE_DOOR
    ? sql` from orders where false`
    : sql`${soldOrders(c, w)}${channelScope(channel)} and orders.total <> 0
    and not exists (select 1 from journal_entries as booked where booked.sourceable_type = ${CLASS.Order} and booked.sourceable_id = orders.id
    and booked.business_id = orders.business_id and booked.source = ${SALE_SOURCE} and booked.posted = true and booked.reverses_id is null and booked.reversed_at is null)`
/** ما بِيع ولم يُرحَّل بعد: في المبيعات لا في الإيراد ولا الربح. ومتجرٌ مبيعاتُه ملخَّصةٌ رُحّلت كلُّها، فلا شيءَ يُقال فيه */
export async function unpostedSales(c: Ctx, w: Win): Promise<{ count: number; amount: number }> {
  if (!(await waits(c, w)) || (await summarised(c))) return { count: 0, amount: 0 }
  const r = await one(c, sql`select count(*) as n, sum(orders.total) as s${unposted(c, w, null)}`)
  return { count: int(r?.n), amount: r3(fl(r?.s)) }
}
/** `sold` المفتاحُ نفسُه لطلبٍ بلا قيد */
async function sidesBy(c: Ctx, w: Win, key: Frag, sold: Frag, channel: string | null, ordered: boolean): Promise<Map<string, Sides>> {
  const join = ordered || byChannel(channel) ? ORDER_OF_ENTRY : NONE
  const net = await buckets(c, sql`select ${key} as bucket, sum(${CREDIT}) as v${posted(c, w, sql`${await salesOf(c)}${onChannel(channel)}`, join)} group by bucket`)
  const back = await buckets(c, sql`select key as bucket, sum(back) as v from ${await undoneEntries(c, w, key, channel, { ordered })} group by key`)
  if (await waits(c, w))
    for (const [k, v] of await buckets(c, sql`select ${sold} as bucket, sum(orders.total) as v${unposted(c, w, channel)} group by bucket`)) net.set(k, (net.get(k) ?? 0) + v)
  return new Map([...new Set([...net.keys(), ...back.keys()])].map((k) => [k, sides(net.get(k) ?? 0, back.get(k) ?? 0)]))
}
/** ما رُدَّ وأُلغي في الفترة، موجبًا */
export const undoneSales = async (c: Ctx, w: Win, channel: string | null = null) =>
  r3(-fl((await one(c, sql`select sum(back) as back from ${await undoneEntries(c, w, null, channel)}`))?.back))
export async function salesSides(c: Ctx, w: Win, channel: string | null = null): Promise<Sides> {
  const net = await total(c, CREDIT, posted(c, w, sql`${await salesOf(c)}${onChannel(channel)}`, byChannel(channel) ? ORDER_OF_ENTRY : NONE))
  const waiting = (await waits(c, w)) ? await total(c, raw('orders.total'), unposted(c, w, channel)) : 0
  return sides(net + waiting, -(await undoneSales(c, w, channel)))
}
/** أبوابُ سجلّ المبيعات في قراءةٍ واحدة. وما ليس من بابٍ (قيدُ إيرادٍ يدويّ) بمفتاحٍ فارغ: في مجموع المتجر وحدَه */
export const salesSidesByDoor = async (c: Ctx, w: Win) =>
  sidesBy(
    c,
    w,
    sql`case when orders.id is not null then case when orders.channel in ('pos', 'website') then orders.channel else 'unknown' end
    when ${OF_INVOICE} then ${raw(`'${INVOICE_DOOR}'`)} end`,
    sql`case when orders.channel in ('pos', 'website') then orders.channel else 'unknown' end`,
    null,
    true
  )
/** ضريبةُ المخرجات لقناةٍ بعينها — من قيود طلباتها، ومن الطلب نفسِه إن لم يكن له قيد: مبيعاتُها تضمّه، فضريبتُه منها لا ربح */
export const channelTax = async (c: Ctx, w: Win, channel: string) =>
  r3((await total(c, CREDIT, posted(c, w, sql`${OUTPUT_TAX}${onChannel(channel)}`, ORDER_OF_ENTRY)))
    + ((await waits(c, w)) ? await total(c, raw('orders.tax'), unposted(c, w, channel)) : 0))
/** والساعةُ من لحظة الطلب كما في `creditByBucket`؛ وما لا طلبَ له في أوّل اليوم */
export async function salesSidesByBucket(
  c: Ctx,
  w: Win,
  u: Unit,
  channel: string | null = null
): Promise<Map<string, Sides>> {
  const key =
    u === 'hour'
      ? sql`case when journal_entries.sourceable_type = ${CLASS.Order} then COALESCE(${bucketSql('COALESCE(orders.ordered_at, orders.created_at)', 'hour')}, '00') else '00' end`
      : bucketSql('journal_entries.entry_date', u)
  const sold = bucketSql(u === 'hour' ? 'COALESCE(orders.ordered_at, orders.created_at)' : 'orders.ordered_at', u)
  return sidesBy(c, w, key, sold, channel, u === 'hour')
}
/**
 * ما بِيع في الفترة موزَّعًا على طرق الدفع: مجموعُه «إجمالي المبيعات» نفسُه، لأنّه يُقرأ من قيوده.
 * طلبٌ بطريقة دفعه، وفاتورةُ عميلٍ في شريحتها، وما سواهما (قيدُ إيرادٍ يدويّ) في «أخرى».
 */
export const PAID_BY_INVOICE = '__invoices'
export const PAID_OTHERWISE = '__other'
export async function soldByPayment(
  c: Ctx,
  w: Win,
  channel: string | null = null
): Promise<{ method: string; total: number; count: number }[]> {
  const method = sql`case when orders.id is not null then coalesce(orders.payment_method, ${raw(`'${PAID_OTHERWISE}'`)})
    when ${OF_INVOICE} then ${raw(`'${PAID_BY_INVOICE}'`)} else ${raw(`'${PAID_OTHERWISE}'`)} end`
  const sold = await q(
    c,
    sql`select ${method} as method, sum(${CREDIT}) as s, count(distinct journal_entries.id) filter (where journal_entries.reverses_id is null and journal_entries.source <> ${STR.INV_CREDIT}) as n
    ${posted(c, w, sql`${await salesOf(c)}${onChannel(channel)}`, ORDER_OF_ENTRY)} group by method`
  )
  const back = new Map(
    (await q(c, sql`select key, sum(back) as s, count(again) as n from ${await undoneEntries(c, w, method, channel, { ordered: true })} group by key`)).map((r) => [String(r.key), r])
  )
  const late = (await waits(c, w)) ? await q(
    c,
    sql`select coalesce(orders.payment_method, ${raw(`'${PAID_OTHERWISE}'`)}) as method, sum(orders.total) as s, count(*) as n${unposted(c, w, channel)} group by method`
  ) : []
  for (const r of late) {
    const same = sold.find((x) => String(x.method) === String(r.method))
    if (same) Object.assign(same, { s: fl(same.s) + fl(r.s), n: int(same.n) + int(r.n) })
    else sold.push(r)
  }
  return sold
    .map((r) => {
      const undone = back.get(String(r.method))
      return { method: String(r.method), total: r3(fl(r.s) - fl(undone?.s)), count: int(r.n) - int(undone?.n ?? 0) }
    })
    .filter((r) => Math.abs(r.total) > 0.0005)
    .sort((a, b) => b.total - a.total)
}
/** ما رُدَّ في الفترة من بيعِ ما قبلها: عكسٌ أصلُه قبل بدايتها، أو إشعارٌ دائن على فاتورةٍ صدرت قبلها — بلا الضريبة، كما يقرؤه الربح */
export async function undoneFromBefore(c: Ctx, w: Win): Promise<number> {
  if (w.start === null) return 0
  const r = await one(
    c,
    sql`select sum(undone.back) as back from ${await undoneEntries(c, w, null, null, { taxed: false })}
    left join journal_entries as original on original.id = undone.reverses_id
    left join customer_credit_notes as note on note.id = undone.sourceable_id and undone.sourceable_type = ${CLASS.CustomerCreditNote} and undone.reverses_id is null
    left join customer_invoices as invoice on invoice.id = note.customer_invoice_id
    where original.entry_date < ${ymd(w.start)} or invoice.issued_at < ${ymd(w.start)}`
  )
  return r3(-fl(r?.back))
}

export type Buckets = Map<string, number>
const buckets = async (c: Ctx, f: Frag): Promise<Buckets> =>
  new Map(await q(c, f).then((found) => found.map((r) => [String(r.bucket ?? ''), fl(r.v)])))
/** Ledger::creditByBucket — والساعةُ من لحظة الطلب نفسه (القيدُ تاريخٌ بلا ساعة) */
export function creditByBucket(c: Ctx, w: Win, extra: Frag, u: Unit): Promise<Buckets> {
  if (u !== 'hour')
    return buckets(
      c,
      sql`select ${bucketSql('journal_entries.entry_date', u)} as bucket, SUM(${CREDIT}) as v${posted(c, w, extra)}
    group by bucket`
    )
  const join = sql`
    left join orders on orders.id = journal_entries.sourceable_id
    and journal_entries.sourceable_type = ${CLASS.Order}`
  return buckets(
    c,
    sql`select COALESCE(${bucketSql('COALESCE(orders.ordered_at, orders.created_at)', 'hour')}, '00') as bucket, SUM(${CREDIT}) as v${posted(c, w, extra, join)}
    group by bucket`
  )
}

/** حدّا العمود الزمنيّ بالطابع كاملًا (`ordered_at`) */
const stamped = (col: string, w: Win): Frag =>
  sql`${when(w.start !== null, () => sql` and ${raw(col)} >= ${stamp(w.start!)}`)}${when(w.end !== null, () => sql` and ${raw(col)} < ${stamp(w.end!)}`)}`
export const SOLD = sql` and is_held = false and status != ${STR.CANCELLED}`
/** Profitability::orders */
export const soldOrders = (c: Ctx, w: Win): Frag => sql`
  from orders
  where business_id = ${c.bid}${SOLD}${stamped('ordered_at', w)}${when(w.branch, () => sql` and branch_id = ${w.branch}`)}`

/** SalesChannel::scope */
export const channelScope = (channel: string | null): Frag =>
  channel === null || channel === ''
    ? NONE
    : channel === 'unknown'
      ? raw(' and channel is null')
      : sql` and channel = ${channel}`

/** ما أُلغي بعد قيد بيعه ويمسّ الفترة: بِيع فيها أو رُدَّ فيها. يُبلغ من القيود المعكوسة في الفترة ومن طلباتها الملغاة، لا بالمرور على كلّ ما أُلغي يومًا */
type Undone = { id: number; ordered: string; undone: string; sold: boolean; back: boolean }
async function undoneOrders(c: Ctx, w: Win, channel: string | null): Promise<Undone[]> {
  const sale = sql`s.business_id = ${c.bid} and s.sourceable_type = ${CLASS.Order} and s.source = ${SALE_SOURCE}`
  const found = await q(
    c,
    sql`select o.id, o.ordered_at::text as ordered, max(r.entry_date)::text as undone
    from orders as o
    inner join journal_entries as s on ${sale} and s.sourceable_id = o.id
    inner join journal_entries as r on r.reverses_id = s.id and r.posted = true
    where o.id in (select orders.id from orders where orders.business_id = ${c.bid} and orders.status = ${STR.CANCELLED}${stamped('orders.ordered_at', w)}
    union select s.sourceable_id from journal_entries as r inner join journal_entries as s on s.id = r.reverses_id and ${sale}
    where r.business_id = ${c.bid} and r.reverses_id is not null${between('r.entry_date', w)})
    and o.business_id = ${c.bid} and o.is_held = false and o.status = ${STR.CANCELLED}${when(w.branch, () => sql` and o.branch_id = ${w.branch}`)}${byChannel(channel) ? (channel === 'unknown' ? raw(' and o.channel is null') : sql` and o.channel = ${channel}`) : NONE}
    group by o.id, o.ordered_at`
  )
  const holds = (d: string, from: string | null, to: string | null) => (from === null || d >= from) && (to === null || d < to)
  const [from, to] = [w.start, w.end]
  return found.map((r) => ({
    id: r.id,
    ordered: r.ordered,
    undone: r.undone,
    sold: holds(r.ordered, from === null ? null : stamp(from), to === null ? null : stamp(to)),
    back: holds(r.undone, from === null ? null : ymd(from), to === null ? null : ymd(to)),
  }))
}
/** خانةُ لحظةٍ مكتوبة، بصيغة `bucketSql` نفسِها */
const slot = (written: string, u: Unit | null): string =>
  u === null ? 'all' : u === 'hour' ? written.slice(11, 13) : written.slice(0, u === 'month' ? 7 : 10)

/** Demo::cogsByBucket — من لقطة كلفة البند، ومن بطاقة الصنف لما لا لقطةَ له؛ ثمّ الإضافاتُ وقيودُ الأمانة وقطعِ الفواتير وبضاعتِها */
export async function cogsByBucket(
  c: Ctx,
  w: Win,
  channel: string | null = null,
  unit: Unit | null = null
): Promise<Buckets> {
  const costs = new Map<number, number>(
    await q(c, sql`select cost, id from products where business_id = ${c.bid}`).then((found) =>
      found.map((r) => [r.id, fl(r.cost)])
    )
  )
  const cogs: Buckets = new Map()
  const add = (k: string, v: number) => cogs.set(k, (cogs.get(k) ?? 0) + v)
  const bucket =
    unit === null
      ? raw("'all'")
      : sql`(select ${bucketSql('ordered_at', unit)} from orders where orders.id = order_items.order_id)`
  const items = await q(
    c,
    sql`select ${bucket} as bucket, product_id, SUM(quantity) as qty, SUM(cost * quantity) as cost_snapshot,
    SUM(CASE WHEN cost > 0 OR boutique_id IS NOT NULL THEN quantity ELSE 0
    END) as costed_qty
    from order_items
    where exists (select *${soldOrders(c, w)}${channelScope(channel)} and order_items.order_id = orders.id)
    group by bucket, product_id`
  )
  for (const r of items)
    add(
      String(r.bucket ?? ''),
      fl(r.cost_snapshot) + (costs.get(r.product_id) ?? 0) * (int(r.qty) - int(r.costed_qty))
    )
  const whole = !byChannel(channel)
  // طلبٌ أُلغي بعد أن قُيّد بيعُه: إيرادُه باقٍ في يومه ومعكوسٌ في يوم الإلغاء، فتكلفتُه كذلك — تُطرح في يومه وتُردّ يومَ عُكس قيدُه.
  // وكان يُسقَط من التكلفة كلِّها، فيقرأ يومُ الإلغاء خسارةَ البيع كاملًا ويومُ البيع ربحًا بلا تكلفة. وما لم يُقيَّد بيعُه لا يدخل.
  const turns = (await undoneOrders(c, w, channel)).flatMap((o) => [
    ...(o.sold ? [{ id: o.id, sign: 1, key: slot(o.ordered, unit) }] : []),
    ...(o.back ? [{ id: o.id, sign: -1, key: slot(unit === 'hour' ? o.ordered : o.undone, unit) }] : []),
  ])
  if (turns.length) {
    const turned = sql`unnest(${turns.map((x) => x.id)}::bigint[], ${turns.map((x) => x.sign)}::int[], ${turns.map((x) => x.key)}::text[]) as u(id, sign, key)
      inner join order_items on order_items.order_id = u.id`
    for (const r of await q(
      c,
      sql`select u.key as bucket, product_id, SUM(u.sign * quantity) as qty, SUM(u.sign * cost * quantity) as cost_snapshot,
      SUM(CASE WHEN cost > 0 OR boutique_id IS NOT NULL THEN u.sign * quantity ELSE 0 END) as costed_qty
      from ${turned} group by bucket, product_id`
    ))
      add(
        String(r.bucket ?? ''),
        fl(r.cost_snapshot) + (costs.get(r.product_id) ?? 0) * (int(r.qty) - int(r.costed_qty))
      )
    if (whole)
      for (const r of await q(
        c,
        sql`select u.key as bucket, SUM(u.sign * COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost
        from ${turned} inner join order_item_addons on order_item_addons.order_item_id = order_items.id group by bucket`
      ))
        add(String(r.bucket ?? ''), fl(r.cost))
  }

  if (!whole) return cogs

  for (const r of await q(
    c,
    sql`select ${bucket} as bucket, SUM(COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost
    from order_item_addons
    inner join order_items on order_items.id = order_item_addons.order_item_id
    where order_items.order_id in (select id${soldOrders(c, w)})
    group by bucket`
  ))
    add(String(r.bucket ?? ''), fl(r.cost))
  const entry = unit === null ? raw("'all'") : bucketSql('journal_entries.entry_date', unit)
  const byBranch = when(w.branch, () => sql` and journal_entries.branch_id = ${w.branch}`)
  const sources: Frag[] = [
    posted(c, w, raw(" and accounts.system_key = 'consigned_cogs'")),
    sql`${JOINS}
      where journal_entries.business_id = ${c.bid}
      and journal_entries.posted = true
      and accounts.system_key = 'cogs'
      and journal_entries.source in (${list([STR.BQ_PIECE_ACCRUAL, STR.BQ_RETURN_SOURCE])})${onEntry(w)}${byBranch}`,
    sql`${JOINS}
      left join journal_entries as cost_original on cost_original.id = journal_entries.reverses_id
      where journal_entries.business_id = ${c.bid}
      and journal_entries.posted = true
      and accounts.system_key = 'cogs'
      and ((journal_entries.reverses_id is null and journal_entries.source = ${STR.INVOICE_COST}) or cost_original.source = ${STR.INVOICE_COST})${onEntry(w)}${byBranch}`,
  ]
  for (const from of sources)
    for (const r of await q(
      c,
      sql`select ${entry} as bucket, SUM(${DEBIT}) as cost${from} group by bucket`
    ))
      add(String(r.bucket ?? ''), fl(r.cost))
  return cogs
}
/**
 * ما بِيع في الفترة ولا تكلفةَ له في الحساب: بندُ طلبٍ بلا لقطةِ تكلفةٍ وصنفُه بلا تكلفة، وبندُ صنفٍ على فاتورة عميلٍ لم يُقيَّد لها قيدُ تكلفة.
 * لا تكلفةَ تُخترع: الرقمُ يُقال للتاجر ليعلم أنّ الربح المعروض لا يطرحها.
 */
export async function uncostedSales(c: Ctx, w: Win): Promise<{ count: number; amount: number }> {
  const lines = await one(
    c,
    sql`select count(*) as n, sum(order_items.total) as s
    from order_items
    left join products on products.id = order_items.product_id
    where exists (select *${soldOrders(c, w)} and order_items.order_id = orders.id)
    and order_items.cost <= 0 and order_items.boutique_id is null and coalesce(products.cost, 0) <= 0`
  )
  const invoiced = await one(
    c,
    sql`select count(*) as n, sum(ii.line_total) as s
    from customer_invoice_items as ii
    inner join journal_entries on journal_entries.sourceable_type = ${CLASS.CustomerInvoice}
    and journal_entries.sourceable_id = ii.customer_invoice_id
    where journal_entries.business_id = ${c.bid} and journal_entries.source = ${STR.INV_SOURCE}
    and journal_entries.posted = true and journal_entries.reverses_id is null and journal_entries.reversed_at is null
    and ii.product_id is not null${onEntry(w)}${when(w.branch, () => sql` and journal_entries.branch_id = ${w.branch}`)}
    and not exists (select 1 from journal_entries as cost
    where cost.business_id = journal_entries.business_id and cost.sourceable_type = journal_entries.sourceable_type
    and cost.sourceable_id = journal_entries.sourceable_id and cost.source = ${STR.INVOICE_COST}
    and cost.posted = true and cost.reversed_at is null)`
  )
  return {
    count: int(lines?.n) + int(invoiced?.n),
    amount: r3(fl(lines?.s) + fl(invoiced?.s)),
  }
}
/** مصروفٌ أو راتبٌ مسجَّلٌ في الفترة ولا قيدَ حيًّا له في الدفتر — لا عليه ولا على حركته (الدرج والماليّة) ولا على المخزون (الهالك) ولا على كشف البوتيك (postedElsewhere في purchases/expenses/posting.ts): لا يدخل المصروفاتِ ولا الربح. لا يُرحَّل هنا شيء — يُقال فقط */
export async function unpostedExpenses(
  c: Ctx,
  w: Omit<Win, 'branch'>
): Promise<{ count: number; amount: number }> {
  const r = await one(
    c,
    sql`select count(*) as n, sum(amount) as s
    from expenses
    where expenses.business_id = ${c.bid} and expenses.deleted_at is null and expenses.amount > 0
    and expenses.payroll_run_id is null and expenses.payroll_key is null and expenses.method <> ${LOSS_METHOD}${between('expenses.spent_at', { ...w, branch: null })}
    and not exists (select 1 from transactions as moved inner join journal_entries as je on je.id = moved.journal_entry_id
    where moved.id = expenses.transaction_id and je.posted = true and je.reversed_at is null)
    and not exists (select 1 from (${ACCRUED(c)}) as accrued(expense_id) where accrued.expense_id = expenses.id)
    and not exists (select 1 from journal_entries as je
    where je.business_id = expenses.business_id and je.sourceable_type = ${CLASS.Expense}
    and je.sourceable_id = expenses.id and je.posted = true
    and je.reversed_at is null and je.reverses_id is null)`
  )
  return { count: int(r?.n), amount: r3(fl(r?.s)) }
}
/** Demo::cogsFor */
export const cogsFor = async (c: Ctx, w: Win, channel: string | null = null) =>
  [...(await cogsByBucket(c, w, channel).then((found) => found.values()))].reduce(
    (s, v) => s + v,
    0
  )

// ── مصروفاتُ الفرع (Profitability): ما خرج من المال أو استُحقّ على ورقة بوتيك
const ACCRUED = (c: Ctx) => sql`select boutique_settlements.expense_id
  from boutique_settlements
  inner join journal_entries as je on je.sourceable_id = boutique_settlements.id
  and je.sourceable_type = ${CLASS.BoutiqueSettlement}
  where boutique_settlements.business_id = ${c.bid}
  and je.business_id = ${c.bid}
  and boutique_settlements.expense_id is not null
  and je.source = ${STR.BQ_ACCRUAL}
  and je.posted = true
  and je.reverses_id is null
  and je.reversed_at is null`
const spentCond = (c: Ctx, w: Win) => sql`
  where expenses.business_id = ${c.bid}
  and expenses.payroll_key is null
  and ((expenses.status is null or expenses.status = ${STR.PAID}) or expenses.id in (${ACCRUED(c)}))${between('spent_at', w)}
  and expenses.deleted_at is null`
const SCOPED = raw(
  '(expenses.branch_id is not null or exists (select 1 from expense_branch_allocations as eba where eba.expense_id = expenses.id))'
)

const onBranch = (col: string, b: number | null) =>
  b !== null ? sql` and ${raw(col)} = ${b}` : sql` and ${raw(col)} is null`
const direct = (c: Ctx, w: Win) =>
  sql` from expenses${spentCond(c, w)} and expenses.branch_id = ${w.branch}`
const shares = (c: Ctx, w: Win) => sql`
  from expenses
  inner join expense_branch_allocations as a on a.expense_id = expenses.id${spentCond(c, w)}
  and a.branch_id = ${w.branch}`
const returned = (c: Ctx, w: Win) => sql`
  from boutique_returns
  where boutique_returns.business_id = ${c.bid}
  and boutique_returns.status in (${list(C.BORNE)})
  and booked_at is not null${between('booked_at', w)}${onBranch('branch_id', w.branch)}`
const atSale = (c: Ctx, w: Win) => sql`${JOINS}
  where journal_entries.business_id = ${c.bid}
  and journal_entries.posted = true
  and journal_entries.source = ${STR.BQ_INVOICE_ACCRUAL}
  and accounts.system_key = 'boutique_payable'
  and not exists (select 1 from journal_lines as pl
  inner join accounts as pa on pa.id = pl.account_id where pl.journal_entry_id = journal_entries.id
  and pa.system_key in ('boutique_shares', 'consigned_cogs'))${onEntry(w)}${onBranch('journal_entries.branch_id', w.branch)}`
const onSheets = (c: Ctx, w: Win) => sql`
  from expenses
  inner join boutique_settlements as bs on bs.expense_id = expenses.id
  inner join boutique_invoice_lines as l on l.boutique_settlement_id = bs.id${spentCond(c, w)}
  and l.accrued_on is not null${w.branch !== null ? sql` and l.branch_id = ${w.branch} and ${SCOPED}` : sql` and not ${SCOPED}`}`
const itemsOnSheets = (c: Ctx, w: Win) => sql`
  from expenses
  inner join boutique_settlements as bs on bs.expense_id = expenses.id
  inner join order_items as oi on oi.boutique_settlement_id = bs.id${spentCond(c, w)}
  and oi.boutique_accrued is not null${
    w.branch !== null
      ? sql`
  and oi.order_id in (select id from orders where business_id = ${c.bid}
  and branch_id = ${w.branch})
  and ${SCOPED}`
      : sql` and not ${SCOPED}`
  }`

/** Profitability::attributed */
export async function attributed(c: Ctx, w: Win): Promise<number> {
  const d = await total(c, raw('amount'), direct(c, w))
  const back = await total(c, raw('amount'), returned(c, w))
  return r3(
    d +
      (await total(c, raw('a.amount'), shares(c, w))) -
      back +
      (await total(c, CREDIT, atSale(c, w))) -
      (await total(c, raw('l.settled_net'), onSheets(c, w))) -
      (await total(c, raw('oi.boutique_accrued'), itemsOnSheets(c, w)))
  )
}
/** Profitability::unallocated — المصروفُ العامُّ الذي لا فرعَ له ولم يُوزَّع */
export async function unallocated(
  c: Ctx,
  start: T | null,
  end: T | null
): Promise<{ amount: number; count: number }> {
  const w: Win = { start, end, branch: null }
  const base = sql`
    from expenses${spentCond(c, w)}
    and expenses.branch_id is null
    and not exists (select * from expense_branch_allocations where expenses.id = expense_branch_allocations.expense_id)`
  const back = await total(c, raw('amount'), returned(c, w))
  const sale =
    (await total(c, CREDIT, atSale(c, w))) -
    (await total(c, raw('l.settled_net'), onSheets(c, w))) -
    (await total(c, raw('oi.boutique_accrued'), itemsOnSheets(c, w)))
  const r = await one(c, sql`select sum(amount) as s, count(*) as n${base}`)
  return { amount: r3(fl(r.s) - back + sale), count: r.n }
}

// ── الملخّص والجدول
export type Derived = {
  sales: number
  tax: number
  net_revenue: number
  cogs: number
  gross_profit: number
  expenses: number
  net_profit: number
  margin: number | null
  boutique_shares?: number
  /** دخلٌ ليس بيعًا (خصوماتُ رواتب، ربحُ بيع أصل): في صافي الإيراد والربح، خارجَ `sales` */
  other_income?: number
}
export function derive(
  sales: number,
  tax: number,
  cogs: number,
  expenses: number,
  sh = 0,
  other = 0
): Derived {
  const net = r3(sales - tax - sh)
  const gross = r3(net - cogs)
  const profit = r3(gross - expenses)
  return {
    sales: r3(sales - other),
    tax: r3(tax),
    net_revenue: net,
    cogs: r3(cogs),
    gross_profit: gross,
    expenses: r3(expenses),
    net_profit: profit,
    margin: net > 0 ? round((profit / net) * 100, 1) : null,
    ...(Math.abs(sh) >= 0.0005 ? { boutique_shares: r3(sh) } : {}),
    ...(Math.abs(other) >= 0.0005 ? { other_income: r3(other) } : {}),
  }
}
export type Summary = Derived & {
  gross_sales: number
  returns: number
  /** بِيع ولم يُرحَّل للدفتر بعد: في المبيعات، لا في الإيراد ولا الربح */
  unposted_sales?: number
  unallocated: number
  unallocated_count: number
}
export async function summary(
  c: Ctx,
  start: T | null,
  end: T | null,
  branch: number | null = null
): Promise<Summary> {
  const w: Win = { start, end, branch }
  const revenue = await netRevenue(c, w)
  const tax = await outputTax(c, w)
  const sh = await boutiqueShares(c, w)
  const cogs = await cogsFor(c, w)
  const spent = branch === null ? await operatingExpenses(c, w) : await attributed(c, w)
  const un = branch === null ? null : await unallocated(c, start, end)
  const sold = await salesSides(c, w)
  const waiting = await unpostedSales(c, w)
  const other = await otherIncome(c, w)
  return {
    ...derive(revenue + tax + sh, tax, cogs, spent, sh, other),
    sales: sold.net,
    gross_sales: sold.gross,
    returns: sold.undone,
    ...(waiting.count ? { unposted_sales: waiting.amount } : {}),
    unallocated: r3(un?.amount ?? 0),
    unallocated_count: un?.count ?? 0,
  }
}

export async function axis(c: Ctx, p: Period, branch: number | null): Promise<[Unit, T, T]> {
  const n = c.now
  if (!p.preset && p.kind !== 'all' && p.start !== null && p.end !== null) {
    const days = Math.round((p.end - p.start) / DAY)
    const last = p.end - DAY
    if (days <= 1) return ['hour', p.start, p.start + 23 * 3600000]
    if (days <= 62) return ['day', p.start, last]
    return ['month', startOfMonth(p.start), startOfMonth(last)]
  }
  switch (p.kind) {
    case 'today':
      return ['hour', startOfDay(n), startOfDay(n) + 23 * 3600000]
    case 'week':
      return ['day', startOfWeek(n), addDays(startOfWeek(n), 6)]
    case 'year':
      return ['month', startOfYear(n), at(Y(n), 12, 1)]
    case 'all':
      return ['month', await firstMonth(c, branch), startOfMonth(n)]
    default:
      return ['day', startOfMonth(n), startOfDay(endOfMonth(n))]
  }
}
async function firstMonth(c: Ctx, branch: number | null): Promise<T> {
  const w: Win = { start: null, end: null, branch }
  const ds = [
    await pluck(one(c, sql`select min(ordered_at) as d${soldOrders(c, w)}`), 'd'),
    await pluck(
      one(c, sql`select min(journal_entries.entry_date) as d${posted(c, w, REVENUE)}`),
      'd'
    ),
    branch === null
      ? await pluck(
          one(c, sql`select min(journal_entries.entry_date) as d${posted(c, w, OPERATING)}`),
          'd'
        )
      : await pluck(one(c, sql`select min(spent_at) as d from expenses${spentCond(c, w)}`), 'd'),
  ].filter((d) => d) as string[]
  const first = ds.length ? Math.min(...ds.map(parse)) : c.now
  return Math.min(startOfMonth(first), startOfMonth(c.now))
}
/** Profitability::rows — سطرٌ لكلّ ساعةٍ أو يومٍ أو شهر، والفراغُ صفرٌ لا ثقب */
export async function rows(c: Ctx, p: Period, branch: number | null) {
  const [unit, from, to] = await axis(c, p, branch)
  const w: Win = { start: p.start, end: p.end, branch }
  const revenue = await creditByBucket(c, w, REVENUE, unit)
  const taxes = await creditByBucket(c, w, OUTPUT_TAX, unit)
  const sh = await creditByBucket(c, w, SHARES, unit)
  const others = await creditByBucket(c, w, OTHER_INCOME, unit)
  const sold = await salesSidesByBucket(c, w, unit)
  const cogs = await cogsByBucket(c, w, null, unit)
  const at0 = raw("'00'")
  const by = (col: string) => (unit === 'hour' ? at0 : bucketSql(col, unit))
  const grouped = (what: Frag, col: string, base: Frag) =>
    buckets(c, sql`select ${by(col)} as bucket, SUM(${what}) as v${base} group by bucket`)
  let spent: Buckets
  if (branch === null)
    spent = await grouped(
      DEBIT,
      'journal_entries.entry_date',
      posted(c, { ...w, branch: null }, OPERATING)
    )
  else {
    spent = await grouped(raw('amount'), 'spent_at', direct(c, w))
    const mix = async (sign: 1 | -1, more: Promise<Buckets>) => {
      for (const [k, v] of await more) spent.set(k, (spent.get(k) ?? 0) + sign * v)
    }
    await mix(1, grouped(raw('a.amount'), 'spent_at', shares(c, w)))
    await mix(-1, grouped(raw('amount'), 'booked_at', returned(c, w)))
    await mix(1, grouped(CREDIT, 'journal_entries.entry_date', atSale(c, w)))
    await mix(-1, grouped(raw('l.settled_net'), 'expenses.spent_at', onSheets(c, w)))
    await mix(-1, grouped(raw('oi.boutique_accrued'), 'expenses.spent_at', itemsOnSheets(c, w)))
  }
  const out: ({ key: string; period: string } & Derived)[] = []
  for (let cur = from, first = true; cur <= to; first = false) {
    const h = his(cur).slice(0, 2)
    const [key, label] =
      unit === 'hour'
        ? [h, h + ':00']
        : unit === 'month'
          ? [ym(cur), fY(c.locale, cur)]
          : [ymd(cur), ljF(c.locale, cur)]
    const tax = taxes.get(key) ?? 0
    const s = -(sh.get(key) ?? 0)
    // سجلٌّ بلا تاريخ يدخل أوّلَ سطرٍ في «كل الفترات» — كما يدخل الملخّص
    const e = (spent.get(key) ?? 0) + (first && p.kind === 'all' ? (spent.get('') ?? 0) : 0)
    out.push({
      key,
      period: label,
      ...derive((revenue.get(key) ?? 0) + tax + s, tax, cogs.get(key) ?? 0, e, s, others.get(key) ?? 0),
      sales: sold.get(key)?.net ?? 0,
    })
    cur = unit === 'hour' ? cur + 3600000 : unit === 'month' ? addMonths(cur, 1) : cur + DAY
  }
  return out
}
