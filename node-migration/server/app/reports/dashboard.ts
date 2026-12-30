/** C2 — إحصاءاتُ لوحة المتجر (DashboardMetrics::snapshot): البطاقاتُ ومنحنى المبيعات ووسائلُ الدفع، بفرع الجلسة وفترة الرابط. */
import { C } from './constants.js'
import * as P from '../t4/permissions.js'
import { books } from './branches.js'
import { one, q, type Ctx } from './context.js'
import {
  cogsFor,
  netRevenue,
  operatingExpenses,
  salesSides,
  salesSidesByBucket,
  SOLD,
  uncostedSales,
  undoneFromBefore,
  unpostedExpenses,
} from './ledger.js'
import { displayMoney } from './money.js'
import { addMonths, at, DAY, fl, fY, r3, round, stamp, startOfMonth } from './php.js'
import { t, truthy, Y, ym, ymd, type T } from './php.js'
import { Period, type Query } from './period.js'
import { capabilities } from './reports.js'
import { awaitingLinks, awaitingRefunds, hasLiveLinks, paymentLinksReady } from './payment_links.js'
import { paymentDistribution, salesTrend } from './sales.js'
import { type Frag, list, pluck, raw, sql, when } from './sql.js'

const { DASHBOARD, STR, CLASS } = C
const EPOCH = at(1970, 1, 1)
type Card = Record<string, unknown>
type Trend = { trend?: string; up?: boolean }
type Range = { from: T; to: T | null }

/** Permissions::seesDashboardMoney */
export function seesMoney(c: Ctx): boolean {
  const u = c.user
  if (u === null) return false
  return u.role === 'super_admin' || P.isOwner(u) || (u as any).dashboard_money !== false
}

// ── بيعُ فواتير العملاء المستقلّة (StandaloneInvoiceSales): ضريبتُها وإيرادُها من الدفتر
const INVOICE_SOURCES = list([STR.INV_SOURCE, STR.INV_CREDIT, STR.INV_DEBIT])
const invoiceLines = (c: Ctx, { from, to }: Range, branch: number | null): Frag => sql`
  from journal_lines
  inner join journal_entries as je on je.id = journal_lines.journal_entry_id
  inner join accounts as a on a.id = journal_lines.account_id
  left join journal_entries as orig on orig.id = je.reverses_id
  where je.business_id = ${c.bid} and a.business_id = ${c.bid} and je.posted = true
  and ((je.reverses_id is null and je.source in (${INVOICE_SOURCES})) or orig.source in (${INVOICE_SOURCES}))
  and (a.system_key = 'tax_payable' or a.type = ${STR.REVENUE_TYPE})
  and not exists (select 1 from customer_credit_note_orders as cn
    inner join orders as co on co.id = cn.order_id
    where cn.customer_credit_note_id = je.sourceable_id
    and je.sourceable_type = ${CLASS.CustomerCreditNote} and co.status = ${STR.CANCELLED})
  and je.entry_date >= ${ymd(from)}${when(to !== null, () => sql` and je.entry_date < ${ymd(to!)}`)}${when(
    branch !== null,
    () => sql` and je.branch_id = ${branch}`
  )}`
const NET_CREDIT = raw('sum(journal_lines.credit - journal_lines.debit)')
// ما بِيع وما رُدَّ من السطور نفسِها: الفاتورةُ وإشعارُها المدين بيعٌ، وما سواهما — إشعارٌ دائن أو عكسُ قيدٍ بإلغاء — ردٌّ.
// والعكسُ يؤرَّخ بيوم الإلغاء لا بيوم الفاتورة، فيومٌ أُلغيت فيه فواتيرُ قديمة كان يقرأ بيعَه سالبًا؛ والصافي هو هو.
const SOLD_SOURCES = list([STR.INV_SOURCE, STR.INV_DEBIT])
const SOLD_CREDIT = sql`sum(journal_lines.credit - journal_lines.debit) filter (where je.reverses_id is null and je.source in (${SOLD_SOURCES}))`
export type SalesSides = { gross: number; undone: number; net: number }
export const invoiceSides = async (
  c: Ctx,
  range: Range,
  branch: number | null
): Promise<SalesSides> => {
  const r = await one(
    c,
    sql`select ${SOLD_CREDIT} as gross, ${NET_CREDIT} as net${invoiceLines(c, range, branch)}`
  )
  const gross = r3(fl(r?.gross))
  const net = r3(fl(r?.net))
  return { gross, undone: r3(gross - net), net }
}

const soldOrders = (c: Ctx, branch: number | null): Frag => sql`
  from orders
  where business_id = ${c.bid}${SOLD}${when(branch !== null, () => sql` and branch_id = ${branch}`)}`

/** DashboardMetrics::salesYear — اثنا عشر شهرًا، وما لم يأتِ فراغٌ لا صفر */
async function salesYear(c: Ctx, branch: number | null) {
  const start = at(Y(c.now), 1, 1)
  const thisMonth = startOfMonth(c.now)
  const rows = await q(
    c,
    sql`select to_char(ordered_at, 'YYYY-MM') as bucket, sum(total) as s, count(*) as c${soldOrders(c, branch)}
    and ordered_at between ${stamp(start)} and ${stamp(c.now)}
    group by bucket`
  )
  const sold = new Map(rows.map((r) => [r.bucket, r]))
  const invoiced = await salesSidesByBucket(
    c,
    { start, end: addMonths(thisMonth, 1), branch },
    'month'
  )
  const months = Array.from({ length: 12 }, (_, i) => addMonths(start, i))
  const upTo = <A>(value: (key: string) => A) =>
    months.map((m) => (m > thisMonth ? null : value(ym(m))))
  return {
    labels: months.map((_, i) => C.SHORT_MONTHS[c.locale][i]),
    full: months.map((m) => fY(c.locale, m)),
    data: upTo((key) => invoiced.get(key)?.gross ?? 0),
    counts: upTo((key) => (sold.get(key)?.c as number | undefined) ?? 0),
    range: 'year',
    unit: 'month',
  }
}

/** DashboardMetrics::paymentDistribution — وفواتيرُ العملاء شريحةٌ معها */
async function distribution(c: Ctx, p: Period, branch: number | null) {
  const { labels, series } = await paymentDistribution(c, p, null, branch)
  const { gross: invoices } = await invoiceSides(c, { from: p.start ?? EPOCH, to: p.end }, branch)
  const slices = labels.map((label, i) => ({ label, amount: series[i] }))
  if (invoices !== 0) {
    slices.push({ label: t(c.locale, 'فواتير العملاء'), amount: invoices })
    slices.sort((a, b) => b.amount - a.amount)
  }
  return { labels: slices.map((s) => s.label), series: slices.map((s) => s.amount) }
}

// ── المقبوضات (Receipts::between): ما دخل حساباتِ المال من جهة العميل
async function receipts(c: Ctx, from: T, to: T, branch: number | null) {
  const accounts = await q(
    c,
    sql`select id, parent_id, system_key from accounts where business_id = ${c.bid}`
  )
  const roots = accounts.filter((a) =>
    (DASHBOARD.MONEY as readonly string[]).includes(a.system_key)
  )
  if (!roots.length) return { total: 0, out: 0, paymob: 0, unattributed: 0 }
  const rootIds = new Set(roots.map((a) => a.id))
  const banks = await q(
    c,
    sql`select account_id from bank_accounts where business_id = ${c.bid} and account_id is not null`
  )
  const money = new Set<number>([
    ...rootIds,
    ...accounts.filter((a) => rootIds.has(a.parent_id)).map((a) => a.id),
    ...banks.map((b) => b.account_id),
  ])
  const lines = sql`
    from journal_lines as l
    inner join journal_entries as e on e.id = l.journal_entry_id
    left join journal_entries as orig on orig.id = e.reverses_id and orig.business_id = e.business_id
    where e.business_id = ${c.bid} and l.account_id in (${list([...money])})
    and e.entry_date >= ${ymd(from)} and e.entry_date < ${ymd(to)}
    and exists (select 1 from journal_lines as c
      inner join accounts as ca on ca.id = c.account_id
      where c.journal_entry_id = e.id and ca.business_id = ${c.bid}
      and ca.system_key in (${list(DASHBOARD.CUSTOMER_SIDE)}))`
  // نصيبُ الفرع: من القيد نفسه، وإلّا فممّا وُزّع من التحصيل على فواتير ذلك الفرع
  const share = (isBranch: Frag) => sql`case
    when e.branch_id is not null then case when e.branch_id ${isBranch} then l.debit - l.credit else 0 end
    when coalesce(orig.sourceable_type, e.sourceable_type) = ${DASHBOARD.PAYMENT_CLASS} then
      (case when l.debit > l.credit then 1 else -1 end)
      * (select coalesce(sum(a.amount), 0) from customer_payment_allocations a
        join customer_invoices ci on ci.id = a.customer_invoice_id
        where a.customer_payment_id = coalesce(orig.sourceable_id, e.sourceable_id)
        and ci.business_id = ${c.bid} and ci.branch_id ${isBranch})
    else 0 end`
  const value = branch === null ? raw('l.debit - l.credit') : share(sql`= ${branch}`)
  const paymob = roots.filter((a) => a.system_key === 'paymob_clearing').map((a) => a.id)
  const viaPaymob = paymob.length ? sql`l.account_id in (${list(paymob)})` : raw('false')
  const row = await one(
    c,
    sql`select sum(v) as total, sum(case when v < 0 then -v else 0 end) as returned,
    sum(case when is_paymob then v else 0 end) as paymob
    from (select (${value}) as v, ${viaPaymob} as is_paymob${lines}) t`
  )
  const total = r3(fl(row.total))
  const attributed =
    branch === null
      ? fl(await pluck(one(c, sql`select sum(${share(raw('is not null'))}) as v${lines}`), 'v'))
      : total
  return {
    total,
    out: r3(fl(row.returned)),
    paymob: r3(fl(row.paymob)),
    unattributed: r3(total - attributed),
  }
}

// ── المستحقات (Receivables)
const OWED = raw(DASHBOARD.OWED)
const issued = (c: Ctx, extra: Frag): Frag => sql`
  from customer_invoices
  where business_id = ${c.bid} and status = ${STR.INVOICE_ISSUED}${extra}`
async function owed(c: Ctx, branch: number | null): Promise<number> {
  const ofBranch = when(branch !== null, () => sql` and branch_id = ${branch}`)
  const invoices = await one(
    c,
    sql`select sum(${OWED}) as v${issued(c, sql`${ofBranch} and ${OWED} > 0.0005`)}`
  )
  const orders = await one(
    c,
    sql`select sum(total) filter (where payment_status = 'غير مدفوع' and customer_id is not null
      and not exists (select 1 from customer_invoice_orders x
        inner join customer_invoices i on i.id = x.customer_invoice_id
        where x.order_id = orders.id and i.status <> ${STR.INVOICE_CANCELLED})) as unpaid,
    sum(balance_due) filter (where payment_status <> 'غير مدفوع' and balance_due > 0) as remaining
    from orders
    where business_id = ${c.bid} and status <> ${STR.CANCELLED}${ofBranch}`
  )
  return r3(fl(invoices.v) + r3(fl(orders.unpaid) + r3(fl(orders.remaining))))
}
async function customerCredit(c: Ctx): Promise<number> {
  const live = sql`p.business_id = ${c.bid} and p.cancelled_at is null
    and (p.cheque_status is null or p.cheque_status <> ${DASHBOARD.BOUNCED})`
  const r = await one(
    c,
    sql`select (select sum(p.amount) from customer_payments p where ${live}) as paid,
    (select sum(a.amount) from customer_payment_allocations a
      inner join customer_payments p on p.id = a.customer_payment_id where ${live}) as allocated,
    (select sum(0 - ${OWED})${issued(c, sql` and ${OWED} < -0.0005`)}) as over_credited`
  )
  return r3(fl(r.paid) - fl(r.allocated) + fl(r.over_credited))
}
const unattributedOwed = async (c: Ctx) =>
  r3(
    fl(
      await pluck(
        one(
          c,
          sql`select sum(${OWED}) as v${issued(c, sql` and branch_id is null and ${OWED} > 0.0005`)}`
        ),
        'v'
      )
    )
  )
// ── البطاقات (Demo::adminStats)
function trend(now: number, before: number | null): Trend {
  if (before === null) return {}
  if (before <= 0) {
    const change = now > before ? '+100%' : now < before ? '−100%' : '0%'
    return { trend: change, up: now >= before }
  }
  const percent = ((now - before) / before) * 100
  const up = percent >= 0
  return { trend: `${up ? '+' : '−'}${round(Math.abs(percent))}%`, up }
}
const SALES_LABEL: Record<string, string> = {
  today: 'مبيعات اليوم',
  yesterday: 'مبيعات أمس',
  week: 'مبيعات الأسبوع',
  previous_week: 'مبيعات الأسبوع السابق',
  month: 'مبيعات الشهر',
  previous_month: 'مبيعات الشهر السابق',
  year: 'مبيعات السنة',
  previous_year: 'مبيعات السنة السابقة',
  all: 'مبيعات كل الفترات',
}
const RECEIPTS_LABEL: Record<string, string> = {
  today: 'مقبوضات اليوم',
  yesterday: 'مقبوضات أمس',
  week: 'مقبوضات الأسبوع',
  previous_week: 'مقبوضات الأسبوع السابق',
  month: 'مقبوضات الشهر',
  previous_month: 'مقبوضات الشهر السابق',
  year: 'مقبوضات السنة',
  previous_year: 'مقبوضات السنة السابقة',
  all: 'مقبوضات كل الفترات',
}
/** Demo::periodLabel — شهرٌ أو سنةٌ بعينهما (لا «هذا الشهر») يُقال لهما «الفترة» */
function periodLabel(c: Ctx, labels: Record<string, string>, other: string, p: Period): string {
  const named = p.range() === null && ['month', 'year'].includes(p.kind)
  return t(c.locale, (named ? null : labels[p.range() ?? p.kind]) ?? other)
}
/** Demo::versusNote */
function versusNote(c: Ctx, p: Period): string | null {
  const previous = p.previous()
  if (previous === null) return null
  const known: Record<string, string> = {
    today: 'مقارنة بأمس',
    week: 'مقارنة بالأسبوع السابق',
    month: 'مقارنة بالشهر السابق',
    year: 'مقارنة بالسنة السابقة',
  }
  const key = known[p.range() ?? '']
  if (key) return t(c.locale, key)
  return t(c.locale, 'مقارنة بـ :from – :to', {
    from: ymd(previous[0]),
    to: ymd(previous[1] - DAY),
  })
}
const keyed = (card: Card, key: string, aliases: string[] = []): Card => ({
  ...card,
  key,
  aliases: [...new Set([...aliases, String(card.label)])],
})
const joined = (parts: (string | null)[], otherwise = '') =>
  parts.filter(truthy).join('\n') || otherwise

async function customersCard(c: Ctx, p: Period, sayNew: boolean): Promise<Card> {
  const l = c.locale
  const count = async (extra: Frag) =>
    (await pluck(
      one(
        c,
        sql`select count(*) as n from customers where business_id = ${c.bid}${extra} and deleted_at is null`
      ),
      'n'
    )) as number
  const card = {
    label: t(l, 'عدد العملاء'),
    value: String(await count(sql``)),
    icon: 'users',
    color: 'primary',
    hint: t(l, 'رصيد حالي'),
  }
  const previous = p.previous()
  if (previous === null) return card
  const [from, to] = previous
  const fresh = await count(p.bound('created_at'))
  const before = await count(sql` and created_at >= ${stamp(from)} and created_at < ${stamp(to)}`)
  const news = sayNew ? t(l, 'عملاء جدد في الفترة: :n', { n: fresh }) : null
  return { ...card, hint: joined([card.hint, news]), ...trend(fresh, before) }
}
async function lowStockCard(c: Ctx, branch: number | null): Promise<Card> {
  const products = await q(
    c,
    sql`select id, quantity, alert_qty from products
    where business_id = ${c.bid} and tracks_stock = true and products.deleted_at is null`
  )
  const shelves = branch === null ? null : await books(c)
  const low = products.filter((p) => {
    const quantity = shelves ? (shelves.get(p.id)?.get(branch!) ?? 0) : fl(p.quantity)
    return quantity < fl(p.alert_qty)
  })
  return {
    label: t(c.locale, 'منتجات منخفضة المخزون'),
    value: String(low.length),
    icon: 'alert-triangle',
    trend: t(c.locale, 'تنبيه'),
    up: false,
    color: 'warning',
    hint: t(c.locale, 'رصيد حالي'),
  }
}
/** Demo::refundsHint */
function refundsHint(
  l: Ctx['locale'],
  r: { amount: number; cases: number; unknown: number },
  isolated: (v: number) => string
): string | null {
  if (r.cases === 0) return null
  const a = isolated(r.amount)
  if (r.unknown === 0) return t(l, 'استرجاعٌ من Paymob ينتظر التسوية :a', { a })
  const key =
    r.amount > 0.0005
      ? 'استرجاعٌ من Paymob ينتظر التسوية :a، و:n بمبلغٍ يُراجَع في Paymob'
      : 'استرجاعٌ من Paymob ينتظر التسوية: :n بمبلغٍ يُراجَع في Paymob'
  return t(l, key, { a, n: r.unknown })
}
/** Demo::moneyCards — مقبوضاتٌ ومستحقات، وروابطُ دفعٍ لمن يستعملها */
async function moneyCards(
  c: Ctx,
  p: Period,
  branch: number | null,
  money: (v: number) => string
): Promise<Card[]> {
  const l = c.locale
  const isolated = (v: number) => `\u2068${money(v).replaceAll(' ', '\u00A0')}\u2069`
  const said = (v: number, key: string) => (v > 0.0005 ? t(l, key, { a: isolated(v) }) : null)
  const previous = p.previous()
  const now = await receipts(c, p.start ?? EPOCH, p.end ?? addMonths(c.now, 1200), branch)
  const before = previous
    ? await pluck(receipts(c, previous[0], previous[1], branch), 'total')
    : null
  const branches = await one(
    c,
    sql`select count(*) as n from branches where business_id = ${c.bid} and branches.deleted_at is null`
  )
  const free = (v: number) =>
    branch === null && branches.n > 1 && Math.abs(v) > 0.0005
      ? t(l, 'غير منسوب لفرع :a', { a: isolated(v) })
      : null
  const label = periodLabel(c, RECEIPTS_LABEL, 'مقبوضات الفترة', p)
  const received = keyed(
    {
      label,
      value: money(now.total),
      icon: 'wallet',
      color: 'success',
      ...trend(now.total, before),
      ...(before === null ? {} : { versus: versusNote(c, p) }),
      hint: joined(
        [
          Math.abs(now.paymob) > 0.0005
            ? t(l, 'منه عبر Paymob :a', { a: isolated(now.paymob) })
            : null,
          said(now.out, 'بعد ردّ :a'),
          free(now.unattributed),
          refundsHint(l, await awaitingRefunds(c, branch), isolated),
        ],
        t(l, 'مالٌ وصل فعلًا')
      ),
    },
    'receipts',
    [t(l, 'مقبوضات اليوم')]
  )
  const credit = branch === null ? await customerCredit(c) : 0
  const receivables = keyed(
    {
      label: t(l, 'مستحقات العملاء'),
      value: money(await owed(c, branch)),
      icon: 'banknote',
      color: 'warning',
      hint: joined([
        t(l, 'رصيد حالي'),
        t(l, 'فواتير قائمة وبيع آجل'),
        said(credit, 'رصيدٌ دائن للعملاء :a لا يُطرح منها'),
        branch === null ? free(await unattributedOwed(c)) : null,
      ]),
    },
    'receivables'
  )
  if (!(await paymentLinksReady(c)) && !(await hasLiveLinks(c))) return [received, receivables]
  const wait = await awaitingLinks(c, branch)
  const links = keyed(
    {
      label: t(l, 'روابط بانتظار الدفع'),
      value: money(wait.amount),
      icon: 'hourglass',
      color: 'info',
      hint: joined([
        t(l, 'رصيد حالي'),
        t(l, 'عدد الروابط :n — لا تُجمع مع المستحقات', { n: wait.count }),
        said(wait.capped, 'لم يُعدّ :a فوق باقي فواتيرها'),
        free(wait.unattributed),
      ]),
    },
    'payment_links'
  )
  return [received, receivables, links]
}
async function cards(
  c: Ctx,
  p: Period,
  branch: number | null,
  display: string | null
): Promise<Card[]> {
  const l = c.locale
  const previous = p.previous()
  const ordersIn = async (bound: Frag) => {
    const r = await one(
      c,
      sql`select count(*) as n, sum(total) as s${soldOrders(c, branch)}${bound}`
    )
    return { count: r.n as number, sum: fl(r.s) }
  }
  const now = await ordersIn(p.bound('ordered_at'))
  const before = previous
    ? await ordersIn(
        sql` and ordered_at >= ${stamp(previous[0])} and ordered_at < ${stamp(previous[1])}`
      )
    : null
  const orders: Card = {
    label: t(l, 'عدد الطلبات'),
    value: String(now.count),
    icon: 'receipt',
    color: 'info',
    ...trend(now.count, before?.count ?? null),
  }
  if (!seesMoney(c))
    return [orders, await customersCard(c, p, false), await lowStockCard(c, branch)]

  const money = await displayMoney(c, display)
  const versus = before === null ? {} : { versus: versusNote(c, p) }
  const isolated = (v: number) => `\u2068${money(v).replaceAll(' ', '\u00A0')}\u2069`
  const figures = async (range: Range, start: T | null, sold: { count: number; sum: number }) => {
    const window = { start, end: range.to, branch }
    const expenses = await operatingExpenses(c, window)
    const revenue = await netRevenue(c, window)
    const sides = await salesSides(c, window)
    return {
      sales: sides.gross,
      undone: sides.undone,
      netSales: sides.net,
      average: sold.count ? sold.sum / sold.count : 0,
      expenses,
      net: revenue - (await cogsFor(c, window)) - expenses,
    }
  }
  const current = await figures({ from: p.start ?? EPOCH, to: p.end }, p.start, now)
  const last = previous
    ? await figures({ from: previous[0], to: previous[1] }, previous[0], before!)
    : null
  const compared = (what: keyof typeof current) => ({
    ...trend(current[what], last?.[what] ?? null),
    ...versus,
  })
  // ما يُقال تحت الربح والمصروف حتّى لا يُظنَّ الرقمُ كاملًا: ردُّ بيعِ فتراتٍ سابقة، وبيعٌ بلا تكلفة، ومصروفٌ لم يُرحَّل. لا شيءَ يُخترع ولا يُرحَّل
  const here = { start: p.start, end: p.end, branch }
  const fromBefore = await undoneFromBefore(c, here)
  const bare = await uncostedSales(c, here)
  const waiting = branch === null ? await unpostedExpenses(c, here) : { count: 0, amount: 0 }
  const unposted =
    waiting.count > 0
      ? t(l, 'غير مرحَّل للدفتر: :a (:n) — لا يدخل المصروفات ولا الربح', {
          a: isolated(waiting.amount),
          n: waiting.count,
        })
      : null
  const notes = {
    unposted,
    profit: joined([
      Math.abs(fromBefore) > 0.0005
        ? t(l, 'يشمل ردَّ مبيعاتٍ من فترات سابقة: :a', { a: isolated(fromBefore) })
        : null,
      bare.count > 0
        ? t(l, 'تنبيه: مبيعات بقيمة :a (:n بندًا) بلا تكلفة مسجَّلة — الربح لا يطرح تكلفتها', {
            a: isolated(bare.amount),
            n: bare.count,
          })
        : null,
      waiting.count > 0 ? t(l, 'ومصروفات غير مرحَّلة: :a', { a: isolated(waiting.amount) }) : null,
    ]),
  }
  const spending = compared('expenses')
  if (spending.up !== undefined) spending.up = !spending.up // زيادةُ المصروف سيّئة
  return [
    keyed(
      {
        label: periodLabel(c, SALES_LABEL, 'مبيعات الفترة', p),
        value: money(current.sales),
        icon: 'trending-up',
        color: 'success',
        ...compared('sales'),
        hint: joined([
          t(l, 'نقدًا وآجلًا، يومَ البيع أو صدور الفاتورة'),
          ...(Math.abs(current.undone) > 0.0005
            ? [
                t(l, 'مرتجعات وإلغاءات: :a', { a: isolated(current.undone) }),
                t(l, 'صافي المبيعات: :a', { a: isolated(current.netSales) }),
              ]
            : []),
        ]),
      },
      'sales',
      [t(l, 'مبيعات الشهر'), t(l, 'مبيعات الفترة')]
    ),
    ...(await moneyCards(c, p, branch, money)),
    keyed({ ...orders, ...versus }, 'orders'),
    keyed(
      {
        label: t(l, 'متوسط قيمة الطلب'),
        value: money(current.average),
        icon: 'calculator',
        color: 'secondary',
        ...compared('average'),
      },
      'average_order'
    ),
    keyed(await customersCard(c, p, true), 'customers'),
    keyed(await lowStockCard(c, branch), 'low_stock'),
    keyed(
      {
        label: t(l, 'إجمالي المصروفات'),
        value: money(current.expenses),
        icon: 'arrow-down-circle',
        color: 'danger',
        ...spending,
        ...(notes.unposted === null ? {} : { hint: notes.unposted }),
      },
      'expenses'
    ),
    keyed(
      {
        label: t(l, 'صافي الأرباح'),
        value: money(current.net),
        icon: 'piggy-bank',
        color: current.net < 0 ? 'danger' : 'success',
        ...compared('net'),
        ...(notes.profit === '' ? {} : { hint: notes.profit }),
      },
      'net_profit'
    ),
  ]
}

/** DashboardMetrics::snapshot */
export async function snapshot(
  c: Ctx,
  query: Query,
  branch: number | null,
  display: string | null
) {
  const p = Period.fromQuery({ now: c.now, locale: c.locale }, query, 'month')
  const money = seesMoney(c)
  const stats = await cards(c, p, branch, display)
  const series = () =>
    p.range() === 'year' ? salesYear(c, branch) : salesTrend(c, p, null, branch, null)
  return {
    stats,
    salesSeries: money ? await series() : null,
    paymentDistribution: money ? await distribution(c, p, branch) : null,
    moneyHidden: !money,
    period: await p.screen(c, capabilities('sales')),
  }
}
