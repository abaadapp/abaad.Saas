/** C2 — ملفّا الطلبات والمصروفات (OrdersList::export وExpensesList::export) ومعهما سنداتُ الموردين (SupplierBillRows). */
import { C } from './constants.js'
import * as P from '../t4/permissions.js'
import { addDays, at, endOfDay, fl, M, parse, r3, stamp, startOfDay, t, Y, ymd } from './php.js'
import { filled, sum, truthy, type T } from './php.js'
import { customerLabel, one, q, type Ctx } from './context.js'
import { moneyLabel, searchTerm, type Dataset } from './lists.js'
import { paidLinks, paymentLinksReady, type LinkRow } from './payment_links.js'
export { paymentLinksReady } from './payment_links.js' // يستورده C6 وC8 من هنا
import { Period, type Query } from './period.js'
import { channelLabel } from './report_data.js'
import { list, NONE, raw, sql, when, type Frag, type Row } from './sql.js'

const { BILLS, SALE, STR } = C
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const clock = (c: Ctx) => ({ now: c.now, locale: c.locale })
/** Sort::apply ثمّ المعرّف تنازليًّا */
function orderBy(query: Query, allowed: Record<string, string>, fallback: string): Frag {
  const column = Object.hasOwn(allowed, str(query.sort)) ? allowed[str(query.sort)] : null
  const first = column ? `${column} ${query.dir === 'asc' ? 'asc' : 'desc'}` : fallback
  return raw(`${first}, id desc`)
}
function searchIn(query: Query, columns: string[]): Frag {
  const term = searchTerm(query)
  if (!truthy(term)) return NONE
  const any = columns.reduce<Frag>(
    (all, column, i) => sql`${all}${raw(i ? ' or ' : '')}${raw(column)}::text ilike ${`%${term}%`}`,
    NONE
  )
  return sql` and (${any})`
}

// ── أوقاتُ خلايا البيع (SaleCells وShopClock)
function shopTime(c: Ctx, moment: T): string {
  const [hour, minute] = stamp(moment).slice(11, 16).split(':').map(Number)
  const [am, pm] = c.locale === 'en' ? ['AM', 'PM'] : ['ص', 'م']
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? pm : am}`
}
const comma = (c: Ctx) => (c.locale === 'en' ? ', ' : '، ')
function shopMoment(c: Ctx, moment: T): string {
  const [year, month, day] = ymd(moment).split('-')
  return `${day}/${month}/${year}${comma(c)}${shopTime(c, moment)}`
}
function deliveryWindow(c: Ctx, from: T, until: T | null): string {
  const start = shopMoment(c, from)
  if (until === null || until <= from) return start
  const sameDay = startOfDay(until) === startOfDay(from)
  return `${start} – ${sameDay ? shopTime(c, until) : shopMoment(c, until)}`
}
const moment = (v: string | null): T | null => (v === null ? null : parse(v))
const minute = (v: string | null) => (v === null ? '—' : v.slice(0, 16))

const FULFILLMENT: Record<string, string> = {
  [C.FULFILLMENT.PICKUP]: 'استلام من المحل',
  [C.FULFILLMENT.DELIVERY]: 'توصيل',
}
/** SaleCells::handover — نوعُ التنفيذ وموعدُه في سطر */
function handover(c: Ctx, o: Row): string {
  const kind = Object.hasOwn(FULFILLMENT, String(o.fulfillment_type))
    ? t(c.locale, FULFILLMENT[o.fulfillment_type])
    : null
  const from = moment(o.scheduled_for)
  if (kind === null && from === null) return '—'
  const span = from === null ? null : deliveryWindow(c, from, moment(o.scheduled_until))
  if (kind === null) return String(span)
  return `${kind} — ${span ?? t(c.locale, 'لم يُحدد موعد')}`
}
/** SaleCells::confirmation — [المؤكِّد، وقتُ التأكيد] */
function confirmation(c: Ctx, o: Row): [string, string] {
  const l = c.locale
  const pending = o.status === SALE.PENDING
  if (o.confirmed_at === null) {
    if (!pending && o.channel !== SALE.WEBSITE) return ['—', '—']
    if (pending) return [t(l, 'بانتظار التأكيد'), '—']
    const cancelled = o.status === STR.CANCELLED
    return [t(l, cancelled ? 'لا تأكيد مسجَّل' : 'مؤكّد — الموظف غير معروف'), '—']
  }
  const confirmed = parse(o.confirmed_at)
  const by = filled(o.confirmed_by_name) ? o.confirmed_by_name : null
  if (by !== null) return [by, minute(o.confirmed_at)]
  const ordered = moment(o.ordered_at)
  const sameDay = ordered !== null && startOfDay(ordered) === startOfDay(confirmed)
  const [, month, day] = ymd(confirmed).split('-')
  const time = shopTime(c, confirmed)
  const label = t(l, 'مؤكّد — :when، الموظف غير معروف', {
    when: sameDay ? time : `${day}/${month}${comma(c)}${time}`,
  })
  return [label, minute(o.confirmed_at)]
}
/** Order::sellerForViewer */
export function seller(c: Ctx, o: Row): string {
  if (o.attribution !== SALE.UNVERIFIED) return o.employee_name ?? '—'
  return P.isOwner(c.user!) ? t(c.locale, 'بائع غير معروف — للمراجعة') : '—'
}

const orderPeriod = (c: Ctx, query: Query) =>
  Period.fromQuery(clock(c), query, Period.all(clock(c)), ['dates'])
const SCHEDULE: Record<string, { label: string; where: (c: Ctx) => Frag }> = {
  overdue: {
    label: 'متأخّر',
    where: (c) =>
      sql` and scheduled_for < ${stamp(c.now)} and status not in (${list(SALE.CLOSED)})`,
  },
  today: {
    label: 'اليوم',
    where: (c) =>
      sql` and scheduled_for between ${stamp(startOfDay(c.now))} and ${stamp(endOfDay(c.now))}`,
  },
  tomorrow: {
    label: 'غدًا',
    where: (c) => {
      const day = addDays(c.now, 1)
      return sql` and scheduled_for between ${stamp(startOfDay(day))} and ${stamp(endOfDay(day))}`
    },
  },
  upcoming: {
    label: 'قادم',
    where: (c) => sql` and scheduled_for > ${stamp(endOfDay(addDays(c.now, 1)))}`,
  },
}
const ORDER_SORTS = {
  id: 'number',
  customer: 'customer_name',
  employee: 'employee_name',
  items_count: 'items_count',
  total: 'total',
  payment: 'payment_method',
  date: 'ordered_at',
  scheduled: 'scheduled_for',
}
/** ListFilters::orders على طلبات الفرع المفتوح */
function ordersFrom(c: Ctx, query: Query, branch: number | null): Frag {
  const channel = str(query.channel)
  const schedule = Object.hasOwn(SCHEDULE, str(query.when)) ? SCHEDULE[str(query.when)] : null
  const bySource =
    channel === SALE.UNKNOWN ? raw(' and channel is null') : sql` and channel = ${channel}`
  return sql`
    from orders
    where business_id = ${c.bid} and is_held = false${when(
      branch !== null,
      () => sql` and branch_id = ${branch}`
    )}${searchIn(query, ['number', 'customer_name', 'employee_name'])}${when(
      truthy(query.payment),
      () => sql` and payment_method = ${query.payment}`
    )}${when(truthy(query.status), () => sql` and status = ${query.status}`)}${
      channel === '' ? NONE : bySource
    }${orderPeriod(c, query).bound('ordered_at')}${schedule ? schedule.where(c) : NONE}`
}
function orderFileParts(c: Ctx, period: Period): string[] {
  if (period.kind === 'all') return [ymd(c.now)]
  if (period.kind === 'custom' && period.end === null)
    return [String(period.fromDate()), 'to', 'today']
  return period.fileParts()
}

/** OrdersList::export */
export async function ordersList(
  c: Ctx,
  query: Query,
  till: { branch: number | null; name: string }
): Promise<Dataset> {
  const l = c.locale
  const merges = ['channel', 'status', 'payment', 'when'].every((k) => str(query[k]) === '')
  if (query.channel === SALE.LINK_SOURCE) return linksList(c, query, till)
  const money = await moneyLabel(c)
  const period = orderPeriod(c, query)
  const from = ordersFrom(c, query, till.branch)
  const lines = (what: string, only = '') =>
    raw(`(select ${what} from order_items where orders.id = order_items.order_id${only})`)
  const product = ' and standalone_addon_id is null'
  const orders = await q(
    c,
    sql`select *, ${lines('count(*)')} as items_count, ${lines('count(*)', product)} as product_lines,
    ${lines('sum(quantity)', product)} as pieces,
    ${lines('count(*)', ' and standalone_addon_id is not null')} as addon_lines${from}
    order by ${orderBy(query, ORDER_SORTS, 'ordered_at desc')}`
  )
  const totals = await one(
    c,
    sql`select count(*) as n, sum(total) filter (where status <> ${STR.CANCELLED}) as amount,
    count(*) filter (where status = ${STR.CANCELLED}) as cancelled${from}`
  )
  const chosen = (v: unknown) => (str(v) === '' ? null : t(l, str(v)))
  const schedule = Object.hasOwn(SCHEDULE, str(query.when)) ? SCHEDULE[str(query.when)] : null
  const orderFile: Dataset = {
    title: t(l, 'الطلبات'),
    file: 'orders',
    fileParts: orderFileParts(c, period),
    filters: [
      [t(l, 'البحث'), searchTerm(query)],
      [t(l, 'الحالة'), chosen(query.status)],
      [t(l, 'الدفع'), chosen(query.payment)],
      [t(l, 'المصدر'), str(query.channel) === '' ? null : channelLabel(c, str(query.channel))],
      [t(l, 'الفترة'), period.kind === 'all' ? null : period.label()],
      [t(l, 'موعد التسليم'), schedule ? t(l, schedule.label) : null],
    ],
    branch: till.name,
    columns: [
      { label: t(l, 'رقم الطلب'), kind: 'text' },
      { label: t(l, 'العميل'), kind: 'text' },
      { label: t(l, 'المصدر'), kind: 'text' },
      { label: t(l, 'الموظف'), kind: 'text' },
      { label: t(l, 'الفرع'), kind: 'text' },
      { label: t(l, 'عدد المنتجات'), kind: 'int' },
      { label: money('الإجمالي'), kind: 'money' },
      { label: t(l, 'الدفع'), kind: 'text' },
      { label: t(l, 'الحالة'), kind: 'text' },
      { label: t(l, 'التاريخ'), kind: 'datetime' },
      { label: t(l, 'موعد التسليم'), kind: 'datetime' },
      { label: t(l, 'نوع التنفيذ'), kind: 'text' },
      { label: t(l, 'عدد القطع'), kind: 'int' },
      { label: t(l, 'الإضافات'), kind: 'int' },
      { label: t(l, 'التسليم / الاستلام'), kind: 'text' },
      { label: t(l, 'المؤكِّد'), kind: 'text' },
      { label: t(l, 'وقت التأكيد'), kind: 'datetime' },
    ],
    rows: orders.map((o) => ({
      cells: [
        o.number,
        customerLabel(l, o.customer_name),
        channelLabel(c, o.channel),
        seller(c, o),
        o.branch,
        o.product_lines,
        fl(o.total),
        t(l, o.payment_method === 'بطاقة' ? 'فيزا' : String(o.payment_method ?? '')),
        t(l, String(o.status ?? '')),
        minute(o.ordered_at),
        minute(o.scheduled_for),
        Object.hasOwn(FULFILLMENT, String(o.fulfillment_type))
          ? t(l, FULFILLMENT[o.fulfillment_type])
          : '—',
        Math.round(fl(o.pieces)),
        o.addon_lines,
        handover(c, o),
        ...confirmation(c, o),
      ],
      fill: o.status === STR.CANCELLED ? 'FEF3C7' : null,
    })),
    totals: [
      [t(l, 'عدد الطلبات'), totals.n, 'int'],
      [money('إجمالي القيمة'), fl(totals.amount)],
      [t(l, 'منها ملغاة'), totals.cancelled, 'int'],
    ],
  }
  return merges && (await paymentLinksReady(c)) ? withLinks(c, query, till, orderFile) : orderFile
}

/** AllSalesList::export — الطلباتُ وتحصيلاتُ روابط الدفع في ملفٍّ واحد بترتيبٍ واحد */
async function withLinks(
  c: Ctx,
  query: Query,
  till: { branch: number | null },
  file: Dataset
): Promise<Dataset> {
  const l = c.locale
  const money = await moneyLabel(c)
  const source = paidLinks()
  const totals = await source.totals(c, query, till.branch)
  const orders = new Map(file.rows.map((r) => [r.cells[0], r]))
  const [first, ...columns] = file.columns
  const sale = columns.slice(0, 11)
  const detail = columns.slice(11)
  const linkCells = (r: LinkRow) => [
    r.id,
    r.customer,
    t(l, 'رابط دفع'),
    r.creator ?? '—',
    r.branchCell,
    r.products?.lines ?? null,
    null,
    'Paymob',
    t(l, r.review ? 'مدفوع — يحتاج مراجعة' : r.status),
    r.date,
    '—',
    r.handover?.type ?? '—',
    r.amount,
    r.reference,
    r.invoice?.number ?? t(l, 'دون فاتورة'),
    r.products?.pieces ?? null,
    r.products?.addons ?? null,
    r.handoverCell,
    '—',
    '—',
    r.creator ?? '—',
  ]
  const rows = await source.sales(c, query, till.branch)
  return {
    ...file,
    columns: [
      { ...first, label: t(l, 'رقم الطلب أو السند') },
      ...sale,
      { label: money('المحصّل عبر رابط دفع'), kind: 'money' },
      { label: t(l, 'مرجع Paymob'), kind: 'text' },
      { label: t(l, 'الفاتورة'), kind: 'text' },
      ...detail,
      { label: t(l, 'منشئ رابط الدفع'), kind: 'text' },
    ],
    rows: rows.map((r) => {
      if (r.kind === 'link') return { cells: linkCells(r) }
      const order = orders.get(r.id)!
      const cells = [...order.cells.slice(0, 12), null, null, null, ...order.cells.slice(12), '—']
      return { ...order, cells }
    }),
    totals: [
      ...file.totals,
      [t(l, 'عدد التحصيلات عبر روابط الدفع'), totals.count, 'int'],
      [money('مجموع التحصيلات عبر روابط الدفع (ليس من المبيعات)'), totals.amount],
    ],
  }
}
/** PaidLinksList::export */
async function linksList(
  c: Ctx,
  query: Query,
  till: { branch: number | null; name: string }
): Promise<Dataset> {
  const l = c.locale
  const money = await moneyLabel(c)
  const period = orderPeriod(c, query)
  const source = paidLinks()
  const totals = await source.totals(c, query, till.branch)
  const rows = await source.links(c, query, till.branch)
  return {
    title: t(l, 'تحصيلات روابط الدفع'),
    file: 'payment-link-collections',
    fileParts: [ymd(c.now)],
    filters: [
      [t(l, 'البحث'), searchTerm(query)],
      [t(l, 'الفترة'), period.kind === 'all' ? null : period.label()],
    ],
    branch: till.name,
    columns: [
      { label: t(l, 'رقم السند'), kind: 'text' },
      { label: t(l, 'مرجع Paymob'), kind: 'text' },
      { label: t(l, 'العميل'), kind: 'text' },
      { label: t(l, 'النوع'), kind: 'text' },
      { label: t(l, 'الفاتورة'), kind: 'text' },
      { label: money('المبلغ'), kind: 'money' },
      { label: t(l, 'تاريخ الدفع'), kind: 'datetime' },
      { label: t(l, 'الحالة'), kind: 'text' },
      { label: t(l, 'منشئ رابط الدفع'), kind: 'text' },
      { label: t(l, 'الفرع'), kind: 'text' },
      { label: t(l, 'المنتجات'), kind: 'text' },
      { label: t(l, 'التسليم / الاستلام'), kind: 'text' },
    ],
    rows: rows.map((r) => ({
      cells: [
        r.id,
        r.reference,
        r.customer,
        t(l, r.type),
        r.invoice?.number ?? '—',
        r.amount,
        r.date,
        t(l, r.review ? 'مدفوع — يحتاج مراجعة' : r.status),
        r.creator ?? '—',
        r.branchCell,
        r.products?.label ?? t(l, 'لا توجد منتجات مرتبطة'),
        r.handoverCell,
      ],
    })),
    totals: [
      [t(l, 'عدد التحصيلات'), totals.count, 'int'],
      [money('المحصّل'), totals.amount],
      [money('منه على فواتير'), totals.onInvoices],
      [money('منه دون فاتورة'), totals.standalone],
    ],
  }
}

// ── المصروفات
const expensePeriod = (c: Ctx, query: Query) =>
  Period.fromQuery(clock(c), query, Period.month(clock(c), ymd(c.now).slice(0, 7)), [
    'dates',
    'month',
  ])
/** ExpensesList::month — لسطر سجلّ النشاط */
export function expensesMonth(c: Ctx, query: Query): string | null {
  const p = expensePeriod(c, query)
  return ['month', 'previous_month'].includes(p.kind) ? ymd(p.start!).slice(0, 7) : null
}
const NOT_PAYROLL = raw(' and expenses.payroll_key is null')
const PAID = sql`(status is null or status = ${STR.PAID})`
const UNPAID = sql`(status is not null and status <> ${STR.PAID})`
const seesPayroll = (c: Ctx) => P.may(c.user!, C.PAYROLL_VIEW)

/** SupplierBillMode::chosen */
async function billMode(c: Ctx): Promise<string | null> {
  if (!BILLS.ENABLED) return null
  const row = await one(
    c,
    sql`select value from settings where business_id = ${c.bid} and key = ${BILLS.KEY} order by id desc limit 1`
  )
  try {
    const mode = JSON.parse(row?.value ?? 'null')?.mode
    return mode === BILLS.MONTHLY || mode === BILLS.DIRECT ? mode : null
  } catch {
    return null
  }
}
type Money = { count: number; total: number; paid: number; outstanding: number }
const addUp = (rows: Money[]): Money => ({
  count: sum(rows, (r) => r.count),
  total: r3(sum(rows, (r) => r.total)),
  paid: r3(sum(rows, (r) => r.paid)),
  outstanding: r3(sum(rows, (r) => r.outstanding)),
})
/** SupplierBillRows::totals — ما يدخل الربح (تشغيليّةٌ ومباشرة) وما هو مخزون */
async function billTotals(c: Ctx, period: Period) {
  const groups = await q(
    c,
    sql`select purchase_nature as nature, count(*) as count, coalesce(sum(total), 0) as total,
    coalesce(sum(paid), 0) as paid,
    coalesce(sum(case when total > paid then total - paid else 0 end), 0) as outstanding
    from supplier_invoices
    where business_id = ${c.bid} and approval_status = ${STR.APPROVED}
    and approved_at is not null${period.bound('issued_at', true)}
    group by purchase_nature`
  )
  const entersProfit = (g: Row) =>
    g.nature === BILLS.NATURE.OPERATING || g.nature === BILLS.NATURE.DIRECT
  const read = (rows: Row[]) =>
    addUp(
      rows.map((g) => ({
        count: g.count,
        total: fl(g.total),
        paid: fl(g.paid),
        outstanding: fl(g.outstanding),
      }))
    )
  return {
    all: read(groups),
    profit: read(groups.filter(entersProfit)),
    stock: read(groups.filter((g) => !entersProfit(g))),
  }
}
/** PayrollAccruals::summary */
async function salaries(c: Ctx, period: Period) {
  const r = await one(
    c,
    sql`select count(*) as count, coalesce(sum(amount), 0) as due, coalesce(sum(payroll_paid), 0) as paid
    from expenses
    where business_id = ${c.bid} and payroll_key is not null${period.bound('spent_at', true)}
    and expenses.deleted_at is null`
  )
  const [due, paid] = [r3(fl(r.due)), r3(fl(r.paid))]
  return { count: r.count as number, paid, remaining: r3(Math.max(0, due - paid)) }
}
/** ExpenseTotals::of ثمّ exportLines — مجاميعُ الفترة كلِّها، لا ما صُفّي في الجدول */
async function periodTotals(
  c: Ctx,
  period: Period,
  withBills: boolean,
  money: (label: string) => string
): Promise<Dataset['totals']> {
  const recorded = await one(
    c,
    sql`select count(*) as count, sum(amount) filter (where ${PAID}) as paid, sum(amount) filter (where ${UNPAID}) as unpaid
    from expenses
    where business_id = ${c.bid}${NOT_PAYROLL}${period.bound('spent_at', true)}
    and expenses.deleted_at is null`
  )
  const [paid, unpaid] = [r3(fl(recorded.paid)), r3(fl(recorded.unpaid))]
  const wages = seesPayroll(c) ? await salaries(c, period) : null
  const linked = withBills || (BILLS.SAUD as readonly number[]).includes(c.bid)
  const bills = linked ? await billTotals(c, period) : null
  const inProfit = withBills ? bills?.profit : bills?.all
  const allPaid = r3(paid + (wages?.paid ?? 0) + (inProfit?.paid ?? 0))
  const allDue = r3(unpaid + (wages?.remaining ?? 0) + (inProfit?.outstanding ?? 0))
  const out: Dataset['totals'] = [
    [money('المصروفات المسجلة: المدفوع'), paid],
    [money('المصروفات المسجلة: المستحق'), unpaid],
  ]
  if (wages)
    out.push(
      [money('رواتب الموظفين: المدفوع'), wages.paid],
      [money('رواتب الموظفين: المتبقي'), wages.remaining]
    )
  if (bills && withBills)
    out.push(
      [money('مشتريات تدخل الربح (تشغيلية ومباشرة): المدفوع'), bills.profit.paid],
      [money('مشتريات تدخل الربح (تشغيلية ومباشرة): المتبقي'), bills.profit.outstanding],
      [money('مشتريات مخزونية (لا تدخل الربح حتى البيع): الإجمالي'), bills.stock.total],
      [money('مشتريات مخزونية (لا تدخل الربح حتى البيع): المدفوع'), bills.stock.paid],
      [money('مشتريات مخزونية (لا تدخل الربح حتى البيع): المتبقي'), bills.stock.outstanding],
      [money('إجمالي المدفوع في الفترة (يدخل الربح)'), allPaid],
      [money('إجمالي المستحق في الفترة (يدخل الربح)'), allDue]
    )
  else {
    if (bills)
      out.push(
        [money('مشتريات الموردين: المدفوع'), bills.all.paid],
        [money('مشتريات الموردين: المتبقي'), bills.all.outstanding]
      )
    out.push(
      [money('إجمالي المدفوع في الفترة'), allPaid],
      [money('إجمالي المستحق في الفترة'), allDue]
    )
  }
  const count = recorded.count + (wages?.count ?? 0) + (bills?.all.count ?? 0)
  out.push([t(c.locale, 'عدد السجلات في الفترة'), count, 'int'])
  return out
}

// ── سنداتُ الموردين في الملفّ (SupplierBillRows::exportRows وSupplierBillView::rows وSupplierBillState::of)
const natureLabel = (c: Ctx, nature: string | null) =>
  t(
    c.locale,
    {
      [BILLS.NATURE.STOCK]: 'مشتريات مخزونية',
      [BILLS.NATURE.OPERATING]: 'مصروفات تشغيلية',
      [BILLS.NATURE.DIRECT]: 'مشتريات مباشرة غير مخزونية',
    }[String(nature)] ?? 'غير مصنَّف (مخزون)'
  )
const outstanding = (bill: Row) => r3(Math.max(0, fl(bill.total) - fl(bill.paid)))
function billState(c: Ctx, bill: Row): string {
  const { STATE } = BILLS
  if (bill.approval_status === BILLS.CANCELLED) return STATE.CANCELLED
  if (outstanding(bill) <= 0.0005) return STATE.PAID
  if (fl(bill.paid) > 0.0005) return STATE.PARTLY_PAID
  if (bill.settlement_mode === BILLS.MONTHLY && bill.settlement_id !== null) {
    const month = parse(`${bill.settlement_month}-01`)
    return c.now >= at(Y(month), M(month) + 1, 1) ? STATE.DUE : STATE.IN_SETTLEMENT
  }
  return bill.due_at !== null && bill.due_at <= ymd(c.now) ? STATE.DUE : STATE.APPROVED
}
function bankName(c: Ctx, bank: Row): string {
  if (truthy(bank.label)) return bank.label
  if (truthy(bank.bank_name))
    return truthy(bank.iban) ? `${bank.bank_name} ••${bank.iban.slice(-4)}` : bank.bank_name
  return truthy(bank.account_name) ? bank.account_name : t(c.locale, 'حساب بنكي')
}
async function billRows(c: Ctx, period: Period): Promise<unknown[][]> {
  const l = c.locale
  const bills = await q(
    c,
    sql`select supplier_invoices.*,
    (select name from suppliers where suppliers.id = supplier_invoices.supplier_id) as supplier_name,
    (select name from branches where branches.id = supplier_invoices.branch_id and branches.deleted_at is null) as branch_name,
    (select month from supplier_settlements where supplier_settlements.id = supplier_invoices.settlement_id) as settlement_month
    from supplier_invoices
    where business_id = ${c.bid} and approval_status in (${list([STR.APPROVED, BILLS.CANCELLED])})
    and approved_at is not null${period.bound('issued_at', true)}
    order by issued_at desc, id desc`
  )
  if (!bills.length) return []
  const banks = await q(
    c,
    sql`select * from bank_accounts where business_id = ${c.bid} order by id`
  )
  const byLeaf = new Map(banks.map((b) => [b.account_id, bankName(c, b)]))
  const byId = new Map(banks.map((b) => [b.id, bankName(c, b)]))
  const cash = t(l, 'الصندوق')
  // الحسابُ الذي خرج منه كلُّ سدادٍ حيّ: أوّلُ طرفٍ دائن في قيده
  const payments = await q(
    c,
    sql`select e.sourceable_id as bill, a.id as account, a.system_key, a.name
    from journal_entries e
    join lateral (select account_id from journal_lines where journal_entry_id = e.id and credit > 0 order by id limit 1) l on true
    left join accounts a on a.id = l.account_id
    where e.business_id = ${c.bid} and e.sourceable_type = ${C.CLASS.SupplierInvoice}
    and e.sourceable_id in (${list(bills.map((b) => b.id))}) and e.source = ${BILLS.PAYMENT_SOURCE}
    and e.reverses_id is null and e.reversed_at is null
    order by e.entry_date, e.id`
  )
  const accountOf = (bill: Row): string | null => {
    const names = payments
      .filter((p) => p.bill === bill.id)
      .map((p) => byLeaf.get(p.account) ?? (p.system_key === 'cash' ? cash : p.name))
    const used = [...new Set(names.filter(truthy))]
    if (used.length) return used.join(' + ')
    return byId.get(bill.bank_account_id) ?? (bill.paid_from === 'cash' ? cash : null)
  }
  return bills.map((bill) => {
    const state = billState(c, bill)
    const label = t(l, state === BILLS.STATE.CANCELLED ? 'ملغي' : state)
    return [
      String(bill.supplier_ref ?? ''),
      bill.issued_at,
      bill.due_at,
      t(l, BILLS.CATEGORY),
      bill.branch_name,
      fl(bill.total),
      label,
      null,
      null,
      bill.supplier_name,
      natureLabel(c, bill.purchase_nature),
      label,
      bill.branch_name,
      accountOf(bill),
      fl(bill.paid),
      bill.approval_status === STR.APPROVED ? outstanding(bill) : 0,
    ]
  })
}

const EXPENSE_SORTS = {
  reference: 'reference',
  due_date: 'due_date',
  type: 'type',
  amount: 'amount',
  status: 'status',
}
/** ExpensesList::export */
export async function expensesList(c: Ctx, query: Query): Promise<Dataset> {
  const l = c.locale
  const money = await moneyLabel(c)
  const period = expensePeriod(c, query)
  const withBills = (await billMode(c)) !== null
  const from = sql`
    from expenses
    where business_id = ${c.bid}${period.bound('spent_at', true)}${seesPayroll(c) ? NONE : NOT_PAYROLL}${searchIn(
      query,
      ['reference', 'description', 'type']
    )}${when(truthy(query.type), () => sql` and type = ${query.type}`)}${when(
      truthy(query.status),
      () => sql` and status = ${query.status}`
    )} and expenses.deleted_at is null`
  const expenses = await q(
    c,
    sql`select *, (select name from branches where branches.id = expenses.branch_id) as branch_name,
    exists (select 1 from expense_branch_allocations a where a.expense_id = expenses.id) as split${from}
    order by ${orderBy(query, EXPENSE_SORTS, 'spent_at desc')}`
  )
  const shown = await one(
    c,
    sql`select count(*) as n,
    sum(amount) filter (where payroll_key is null and ${PAID}) as paid,
    sum(amount) filter (where payroll_key is null and ${UNPAID}) as unpaid,
    sum(amount) filter (where payroll_key is not null) as payroll${from}`
  )
  const totals: Dataset['totals'] = [
    [money('إجمالي المصروفات المسجلة والمدفوعة'), r3(fl(shown.paid))],
  ]
  if (fl(shown.unpaid) > 0) totals.push([money('إجمالي غير المدفوع'), r3(fl(shown.unpaid))])
  if (fl(shown.payroll) > 0)
    totals.push([money('رواتب الموظفين في الصفوف (مستحقة ومدفوعة)'), r3(fl(shown.payroll))])
  totals.push([t(l, 'عدد السجلات'), shown.n, 'int'])
  totals.push(...(await periodTotals(c, period, withBills, money)))

  const scope = (e: Row) => {
    if (e.branch_id !== null) return String(e.branch_name ?? '')
    return t(l, e.split ? 'موزع على عدة فروع' : 'النشاط بالكامل')
  }
  const rows: unknown[][] = expenses.map((e) => [
    e.reference,
    e.spent_at,
    e.due_date,
    e.type,
    scope(e),
    fl(e.amount),
    t(l, String(e.status ?? '')),
    e.method,
    e.employee_name,
    e.description,
    ...(withBills ? [null, null, null, null, null, null] : []),
  ])
  const unfiltered = ['q', 'type', 'status'].every((k) => str(query[k]) === '')
  if (withBills && unfiltered) rows.push(...(await billRows(c, period)))
  return {
    title: t(l, 'المصروفات المسجلة'),
    file: 'expenses',
    fileParts: period.fileParts(),
    filters: [
      [t(l, 'الفترة'), period.label()],
      [t(l, 'البحث'), searchTerm(query)],
      [t(l, 'النوع'), str(query.type)],
      [t(l, 'الحالة'), str(query.status) === '' ? null : t(l, str(query.status))],
    ],
    branch: null,
    columns: [
      { label: t(l, 'المرجع'), kind: 'text' },
      { label: t(l, 'تاريخ الصرف'), kind: 'date' },
      { label: t(l, 'تاريخ الإستحقاق'), kind: 'date' },
      { label: t(l, 'النوع'), kind: 'text' },
      { label: t(l, 'نطاق المصروف'), kind: 'text' },
      { label: money('المبلغ'), kind: 'money' },
      { label: t(l, 'الحالة'), kind: 'text' },
      { label: t(l, 'الطريقة'), kind: 'text' },
      { label: t(l, 'الموظف'), kind: 'text' },
      { label: t(l, 'ملاحظات'), kind: 'text' },
      ...(withBills
        ? [
            { label: t(l, 'طبيعة الشراء'), kind: 'text' as const },
            { label: t(l, 'حالة السند'), kind: 'text' as const },
            { label: t(l, 'الفرع'), kind: 'text' as const },
            { label: t(l, 'الحساب المالي'), kind: 'text' as const },
            { label: money('المدفوع'), kind: 'money' as const },
            { label: money('المتبقي'), kind: 'money' as const },
          ]
        : []),
    ],
    rows: rows.map((cells) => ({ cells })),
    totals,
    totalsColumn: 5,
  }
}
