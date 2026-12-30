/** C2 — ReportData: بياناتُ كلّ تقرير (مؤشّراتُه وصفوفُه ومنتقياتُه)، دالّةً دالّة من app/Support/ReportData.php. قراءةٌ فقط. */
import { C } from './constants.js'
import * as P from '../t4/permissions.js'
import {
  Abort,
  at,
  D,
  fl,
  filterInt,
  fY,
  int,
  r3,
  round,
  sortDesc,
  spaceship,
  startOfMonth,
  sum,
  t,
  truthy,
  ymd,
} from './php.js'
import { capSql, categoryName, customerLabel, ln, one, q, roleLabel, type Ctx } from './context.js'
import { type Frag, list, NONE, pluck, raw, type Row, sql, when } from './sql.js'
import { activityScope } from './period.js'
import {
  branchOptions,
  capped,
  categoryOptions,
  datesLabel,
  distinct,
  periodOf,
  pick,
  same,
  take,
  type Filters,
  type Report,
} from './common.js'
import { channelScope, hasVatReturns, rows as profitRows, SOLD, summary as profitSummary } from './ledger.js'
import * as Addons from './addons.js'
import * as Branches from './branches.js'
import * as Costs from './costs.js'
import * as Waste from './waste.js'
import { summaries as seasonSummaries, statusOf } from './seasons.js'

const { STR, CLASS } = C
const countOf = async (c: Ctx, base: Frag, extra: Frag = NONE): Promise<number> =>
  await pluck(one(c, sql`select count(*) as aggregate${base}${extra}`), 'aggregate')
const sumOf = async (c: Ctx, col: string, base: Frag, extra: Frag = NONE): Promise<number> =>
  fl(await pluck(one(c, sql`select sum(${raw(col)}) as aggregate${base}${extra}`), 'aggregate'))
const eq = (col: string, v: string | null): Frag =>
  v !== null && truthy(v) ? sql` and ${raw(col)} = ${v}` : NONE
const day = (v: string | null) => (v === null ? null : String(v).slice(0, 10))

// ── ضريبةُ القيمة المضافة
export async function vatEnabled(c: Ctx): Promise<boolean> {
  const v = await pluck(
    one(
      c,
      sql`select value from settings where business_id = ${c.bid} and key = 'vat_enabled' limit 1`
    ),
    'value'
  )
  if (v !== null && v !== undefined) return String(v) === '1'
  const created = await pluck(
    one(c, sql`select created_at from businesses where id = ${c.bid} limit 1`),
    'created_at'
  )
  return created !== null && created !== undefined && created < STR.VAT_OFF_FROM
}
export async function vatSettings(c: Ctx): Promise<{ rate: number; number: string }> {
  if (!(await vatEnabled(c))) return { rate: 0, number: '' }
  const get = async (k: string) =>
    (await pluck(
      one(c, sql`select value from settings where business_id = ${c.bid} and key = ${k} limit 1`),
      'value'
    )) ?? null
  return {
    rate: Number.parseFloat((await get('vat_rate')) ?? '5') || 0,
    number: (await get('vat_number')) ?? '',
  }
}
/** CustomerInvoices::ledgerLines — سطورُ فواتير العملاء اليدويّة وإشعاراتها، والعكسُ يحمل مصدرَ أصله */
export const invoiceLines = (c: Ctx): Frag => {
  const src = list([STR.INV_SOURCE, STR.INV_CREDIT, STR.INV_DEBIT])
  return sql`
    from journal_lines
    inner join journal_entries as je on je.id = journal_lines.journal_entry_id
    inner join accounts as a on a.id = journal_lines.account_id
    left join journal_entries as orig on orig.id = je.reverses_id
    where je.business_id = ${c.bid}
    and a.business_id = ${c.bid}
    and je.posted = true
    and ((je.reverses_id is null and je.source in (${src})) or orig.source in (${src}))`
}
type VatMonth = {
  id: string
  month: string
  taxable: number
  output: number
  delivery: number
  purchases: number
  input: number
  due: number
}
/** createFromFormat('Y-m', …) يأخذ يومَ اليوم: في ٢٩–٣١ يفيض الشهرُ القصير إلى ما بعده — سلوكُ Laravel كما هو (LARAVEL-DIFFERENCES، C2-1) */
function vatMonthName(c: Ctx, key: string): string {
  if (key === '—') return '—'
  return fY(c.locale, at(Number(key.slice(0, 4)), Number(key.slice(5, 7)), D(c.now)))
}
export async function vat(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const sold = await q(
    c,
    sql`select ordered_at, subtotal, discount, tax, delivery_fee
    from orders
    where business_id = ${c.bid}${SOLD}${p.bound('ordered_at')}`
  )
  const invoices = sql` from supplier_invoices where business_id = ${c.bid}${p.bound('issued_at', true)}`
  const bought = await q(
    c,
    sql`select id, issued_at, subtotal, tax${invoices} and approval_status = ${STR.APPROVED}`
  )
  const posted = new Map<number, number>()
  if (bought.length) {
    const ids = await q(
      c,
      sql`select journal_entries.sourceable_id as invoice_id, sum(case when accounts.system_key in ('tax_input',
      'tax_payable') then journal_lines.debit - journal_lines.credit else 0 end) as tax
      from journal_lines
      inner join journal_entries on journal_entries.id = journal_lines.journal_entry_id
      inner join accounts on accounts.id = journal_lines.account_id
      where journal_entries.business_id = ${c.bid}
      and accounts.business_id = ${c.bid}
      and journal_entries.posted = true
      and journal_entries.sourceable_type = ${CLASS.SupplierInvoice}
      and journal_entries.sourceable_id in (${list(bought.map((b) => b.id))})
      group by journal_entries.sourceable_id`
    )
    for (const r of ids) posted.set(r.invoice_id, r3(fl(r.tax)))
  }
  const waiting = (await vatEnabled(c))
    ? await q(c, sql`select tax${invoices} and approval_status = ${STR.PENDING}`)
    : []
  const months = new Map<string, VatMonth>()
  const of = (key: string) => {
    let m = months.get(key)
    if (!m)
      months.set(
        key,
        (m = {
          id: key,
          month: vatMonthName(c, key),
          taxable: 0,
          output: 0,
          delivery: 0,
          purchases: 0,
          input: 0,
          due: 0,
        })
      )
    return m
  }
  const ymOf = (v: string | null) => (v === null ? '—' : v.slice(0, 7))
  for (const o of sold) {
    const m = of(ymOf(o.ordered_at))
    m.taxable += fl(o.subtotal) - fl(o.discount)
    m.output += fl(o.tax)
    m.delivery += fl(o.delivery_fee)
  }
  for (const l of await q(
    c,
    sql`select je.entry_date, a.system_key, journal_lines.credit, journal_lines.debit${invoiceLines(c)}${p.bound('je.entry_date', true)}
    and (a.system_key = 'tax_payable' or a.type = ${STR.REVENUE_TYPE})`
  )) {
    const m = of(String(l.entry_date ?? '').slice(0, 7))
    const net = fl(l.credit) - fl(l.debit)
    if (l.system_key === 'tax_payable') m.output += net
    else m.taxable += net
  }
  // إلغاءٌ أو مرتجعٌ بعد فتح مراجعة الضريبة (finance/support/vat_returns.ts): البيعُ يبقى في شهره كما أُقرّ، ويُطرح في شهرِ خُفّضت ضريبتُه فيه.
  // وما ينتظر أو بقي على المتجر لا يُطرح. الجدولُ لا يُسأل عنه إلّا إن وُجد
  const review = { count: 0, tax: 0, any: false }
  if (await hasVatReturns(c)) {
    const back = (on: string | null, r: Row, sign: number) => { const m = of(ymOf(on)); m.taxable += sign * fl(r.net); m.output += sign * fl(r.tax); m.delivery += sign * fl(r.delivery) }
    for (const o of await q(c, sql`select ordered_at, subtotal - discount as net, tax, delivery_fee as delivery from orders where business_id = ${c.bid} and status = ${STR.CANCELLED}${p.bound('ordered_at')} and exists (select 1 from vat_returns v where v.order_id = orders.id and v.kind = 'order' and v.business_id = ${c.bid})`)) back(o.ordered_at, o, 1)
    for (const r of await q(c, sql`select * from vat_returns where business_id = ${c.bid} and kind = 'order' and state = 'lowered'${p.bound('happened_on', true)}`)) back(r.happened_on, r, -1)
    // والفاتورةُ والإشعارُ أنقصهما الدفترُ في يومهما أعلاه: يُعاد ما لم يُخفَّض
    for (const r of await q(c, sql`select * from vat_returns where business_id = ${c.bid} and kind <> 'order' and state <> 'lowered'${p.bound('happened_on', true)}`)) back(r.happened_on, r, 1)
    for (const r of await q(c, sql`select * from vat_returns where business_id = ${c.bid} and state = 'allowed'${p.bound('decided_on', true)}`)) back(r.decided_on, r, -1)
    const waits = await one(c, sql`select count(*) filter (where state = 'held') as n, coalesce(sum(tax) filter (where state = 'held'), 0) as tax, count(*) filter (where tax > 0) as rows from vat_returns where business_id = ${c.bid}`)
    Object.assign(review, { count: Number(waits.n), tax: r3(fl(waits.tax)), any: Number(waits.rows) > 0 })
  }
  for (const b of bought) {
    const m = of(ymOf(b.issued_at))
    m.purchases += fl(b.subtotal)
    m.input += posted.get(b.id) ?? fl(b.tax)
  }
  const rows = [...months.values()]
    .sort((a, b) => spaceship(b.id, a.id))
    .map((r) => {
      for (const k of ['taxable', 'output', 'delivery', 'purchases', 'input'] as const)
        r[k] = r3(r[k])
      r.due = r3(r.output - r.input)
      return r
    })
  const output = r3(sum(rows, (r) => r.output))
  const input = r3(sum(rows, (r) => r.input))
  const set = await vatSettings(c)
  return {
    ...capped(c, rows, rows.length),
    summary: {
      taxable: r3(sum(rows, (r) => r.taxable)),
      output,
      purchases: r3(sum(rows, (r) => r.purchases)),
      input,
      delivery: r3(sum(rows, (r) => r.delivery)),
      due: r3(output - input),
      ...(review.any ? { review: { count: review.count, tax: review.tax } } : {}),
      pending: waiting.length,
      pendingTax: r3(sum(waiting, (r) => fl(r.tax))),
      rate: set.rate,
      number: String(set.number),
    },
    options: [],
  }
}

// ── وسائلُ الدفع
export const NOT_CANCELLED = sql`
  and not exists (select * from orders where transactions.order_id = orders.id
  and status = ${STR.CANCELLED})
  and not exists (select * from customer_payments where transactions.customer_payment_id = customer_payments.id
  and cancelled_at is not null)
  and (kind != ${STR.SUPPLIER_PAYMENT} or kind is null or not exists (select 1 from journal_entries as rev
  where rev.reverses_id = transactions.journal_entry_id))
  and transactions.deleted_at is null`
export async function payments(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const l = c.locale
  const income = sql`
    from transactions
    where business_id = ${c.bid}${NOT_CANCELLED}
    and type = 'دخل'${p.bound('occurred_at')}`
  const grand = Math.max(0.001, await sumOf(c, 'amount', income))
  const defs = []
  for (const [key, name] of [
    ['نقدي', 'نقدي'],
    ['تحويل بنكي', 'تحويل بنكي'],
    ['بطاقة', 'بطاقة (فيزا)'],
  ]) {
    const total = await sumOf(c, 'amount', income, sql` and method = ${key}`)
    const count = await countOf(c, income, sql` and method = ${key}`)
    defs.push({
      id: key,
      name: t(l, name),
      total: r3(total),
      count,
      percent: round((total / grand) * 100),
    })
  }
  const rows = sortDesc(defs, (r) => r.total)
  const top = rows[0]
  return {
    ...capped(c, rows, rows.length),
    summary: {
      total: r3(sum(rows, (r) => r.total)),
      count: sum(rows, (r) => r.count),
      active: rows.filter((r) => r.count > 0).length,
      topName: top.count > 0 ? top.name : null,
      topTotal: top.count > 0 ? top.total : 0,
    },
    options: [],
  }
}

// ── الموظفون
export async function staff(c: Ctx, f: Filters): Promise<Report> {
  const sold = new Map(
    await q(
      c,
      sql`select user_id, SUM(total) as s, COUNT(*) as c
    from orders
    where business_id = ${c.bid}${SOLD}${periodOf(c, f).bound('ordered_at')}
    and user_id is not null
    group by user_id`
    ).then((found) => found.map((r) => [r.user_id, r]))
  )
  const users = await q(
    c,
    sql`select *
    from users
    where business_id = ${c.bid}
    and role != 'super_admin'
    and users.deleted_at is null
    order by id asc`
  )
  const rows = sortDesc(
    users.map((u) => {
      const r = sold.get(u.id)
      return {
        id: u.id,
        name: u.name,
        role: truthy(u.job_title) ? u.job_title : roleLabel(c.locale, u.role),
        branch: u.branch ?? t(c.locale, 'الفرع الرئيسي'),
        status: u.status,
        sales: r3(fl(r?.s)),
        orders: r?.c ?? 0,
      }
    }),
    (r) => r.sales
  )
  const total = sum(rows, (r) => r.sales)
  const sellers = rows.filter((r) => r.orders > 0)
  return {
    ...capped(c, rows, rows.length),
    summary: {
      total: r3(total),
      staff: rows.length,
      sellers: sellers.length,
      average: sellers.length ? r3(total / sellers.length) : 0,
      topName: sellers[0]?.name ?? null,
      topSales: sellers[0]?.sales ?? 0,
    },
    options: [],
  }
}

// ── العملاءُ الأكثر إنفاقًا (Demo::customerSpend)
export async function customerSpend(c: Ctx, p: ReturnType<typeof periodOf>) {
  const spend = new Map<
    string,
    { id: number | null; name: string; total: number; orders: number }
  >()
  const add = (id: number | null, name: string | null, total: number, count: number) => {
    const key = id !== null ? 'c' + id : 'n' + (name ?? '')
    const r = spend.get(key) ?? { id, name: String(name ?? ''), total: 0, orders: 0 }
    r.total += total
    r.orders += count
    spend.set(key, r)
  }
  for (const r of await q(
    c,
    sql`select customer_id, customer_name, SUM(total) as t, COUNT(*) as c
    from orders
    where business_id = ${c.bid}${SOLD}
    and (customer_id is not null or customer_name is not null)${p.bound('ordered_at')}
    group by customer_id, customer_name`
  ))
    add(r.customer_id, r.customer_name, fl(r.t), r.c)
  for (const r of await q(
    c,
    sql`select id, customer_id, customer_name, total
    from customer_invoices
    where business_id = ${c.bid}
    and status = ${STR.INVOICE_ISSUED}
    and (exists (select 1 from journal_entries where journal_entries.sourceable_id = customer_invoices.id
    and journal_entries.sourceable_type = ${CLASS.CustomerInvoice} and journal_entries.source = ${STR.INV_SOURCE}) or (loyalty_points > 0
    and total <= 0))${p.bound('issued_at', true)}`
  ))
    add(r.customer_id ?? 0, r.customer_name, fl(r.total), 1)
  for (const [table, extra, sign] of [
    ['customer_credit_notes', sql` and source = ${STR.NOTE_MANUAL}`, -1],
    ['customer_debit_notes', NONE, 1],
  ] as const)
    for (const r of await q(
      c,
      sql`select (select customer_id from customer_invoices i where i.id = x.customer_invoice_id) as customer_id,
      (select customer_name from customer_invoices i where i.id = x.customer_invoice_id) as customer_name,
      amount
      from ${raw(table)} as x
      where business_id = ${c.bid}${extra}
      and exists (select * from customer_invoices where x.customer_invoice_id = customer_invoices.id
      and status != ${STR.INVOICE_CANCELLED})${p.bound('issued_at', true)}`
    ))
      add(r.customer_id ?? 0, r.customer_name, sign * fl(r.amount), 0)
  const all = [...spend.values()]
  const ids = all.map((r) => r.id).filter(truthy)
  const names = new Map(
    ids.length
      ? await q(
          c,
          sql`select name, id from customers where business_id = ${c.bid} and id in (${list(ids)})`
        ).then((found) => found.map((r) => [r.id, r.name]))
      : []
  )
  return all
    .map((r) => ({
      name: customerLabel(
        c.locale,
        (r.id !== null && truthy(names.get(r.id)) ? names.get(r.id) : r.name) as string
      ),
      total: r3(r.total),
      orders: r.orders,
      key: r.id !== null ? 'c' + r.id : 'n' + r.name,
    }))
    .sort((a, b) => b.total - a.total || spaceship(a.name, b.name) || spaceship(a.key, b.key))
    .map(({ key, ...r }) => r)
}
export async function customers(c: Ctx, f: Filters): Promise<Report> {
  const limit = 50
  const spend = await customerSpend(c, periodOf(c, f))
  const rows = spend.slice(0, limit).map((r, i) => ({ id: i + 1, ...r }))
  const total = sum(spend, (r) => r.total)
  const orderCount = sum(spend, (r) => r.orders)
  return {
    ...capped(c, rows, rows.length),
    limit,
    summary: {
      total: r3(total),
      customers: spend.filter((r) => r.orders > 0).length,
      orders: orderCount,
      average: orderCount > 0 ? r3(total / orderCount) : 0,
    },
    options: [],
  }
}

// ── الهالك
export async function waste(c: Ctx, f: Filters): Promise<Report> {
  const all = !!f._period && f._period.start === null
  const scope: Waste.Scope = {
    from: all ? null : ((f.from as string) ?? ymd(startOfMonth(c.now))),
    to: all ? null : ((f.to as string) ?? ymd(c.now)),
    branch_id: f.branch_id ?? null,
    category_id: f.category_id ?? null,
    product_id: f.product_id ?? null,
    reason: f.reason ?? null,
  }
  const totals = await Waste.totals(c, scope)
  return {
    sections: {
      'بالصنف': await Waste.groupedBy(c, 'product', scope),
      'بالقسم': await Waste.groupedBy(c, 'category', scope),
      'بالفرع': await Waste.groupedBy(c, 'branch', scope),
      'بالسبب': await Waste.groupedBy(c, 'reason', scope),
      'عبر الزمن': await Waste.overTime(c, scope),
      'مقابل الاستهلاك': await Waste.versusConsumption(c, scope),
    },
    summary: totals,
    periodLabel: datesLabel(c, f, scope.from, scope.to),
    rows: [],
    truncated: null,
    options: [],
  }
}

// ── الحركةُ الماليّة
export async function finance(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const method = pick(f, 'method')
  const type = pick(f, 'type')
  const search = pick(f, 'q')
  const base = sql`
    from transactions
    where business_id = ${c.bid}${p.bound('occurred_at')}${eq('method', method)}${eq('type', type)}${when(
      search !== null && truthy(search),
      () => sql`
    and (reference::text ilike ${'%' + search + '%'} or description::text ilike ${'%' + search + '%'})`
    )}`
  const DEL = raw(' and transactions.deleted_at is null')
  const income = await sumOf(c, 'amount', base, sql`${NOT_CANCELLED} and type = 'دخل'`)
  const outgo = await sumOf(
    c,
    'amount',
    base,
    sql`${NOT_CANCELLED} and type not in ('دخل', 'تحويل')`
  )
  const count = await countOf(c, base, DEL)
  const rows = await q(
    c,
    sql`select *, (select status from orders where orders.id = transactions.order_id) as order_status,
    (select cancelled_at from customer_payments cp where cp.id = transactions.customer_payment_id) as pay_cancelled,
    exists (select 1 from journal_entries rev where rev.reverses_id = transactions.journal_entry_id) as unwound${base}${DEL}
    order by occurred_at desc, id desc
    limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((r) => ({
      id: r.id,
      reference: r.reference,
      description: r.description,
      method: r.method,
      type: r.type,
      amount: r3(fl(r.amount)),
      at: day(r.occurred_at),
      cancelled:
        r.kind === STR.SUPPLIER_PAYMENT && r.journal_entry_id !== null
          ? r.unwound
          : (r.customer_payment_id !== null && r.pay_cancelled !== null) ||
            (r.order_id !== null && r.order_status === STR.CANCELLED),
    }))
  )
  return {
    ...capped(c, rows, count),
    summary: { income: r3(income), outgo: r3(outgo), net: r3(income - outgo), count },
    options: {
      methods: await distinct(c, 'transactions', 'method', true).then((found) => found.map(same)),
      types: await distinct(c, 'transactions', 'type', true).then((found) => found.map(same)),
    },
  }
}

// ── المصروفات
export async function expenses(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const type = pick(f, 'type')
  const status = pick(f, 'status')
  const l = c.locale
  const base = sql`
    from expenses
    where business_id = ${c.bid}
    and expenses.payroll_key is null${p.bound('spent_at', true)}${eq('type', type)}${eq('status', status)}
    and expenses.deleted_at is null`
  const total = await sumOf(c, 'amount', base)
  const count = await countOf(c, base)
  const paid = await sumOf(c, 'amount', base, sql` and status = ${STR.PAID}`)
  const byType = await q(
    c,
    sql`select type, SUM(amount) as s, COUNT(*) as c${base} group by type order by s desc`
  )
  const rows = await q(
    c,
    sql`select *${base} order by spent_at desc, id desc limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((e) => ({
      id: e.id,
      type: e.type,
      description: e.description,
      method: e.method,
      status: e.status,
      amount: r3(fl(e.amount)),
      at: day(e.spent_at),
    }))
  )
  const active = Object.fromEntries(
    [
      [t(l, 'النوع'), type],
      [t(l, 'الحالة'), status],
    ].filter(([, v]) => truthy(v))
  )
  return {
    ...capped(c, rows, count),
    summary: { total: r3(total), paid: r3(paid), unpaid: r3(total - paid), count },
    byType: byType.map((r) => ({ label: r.type, value: r3(fl(r.s)), count: r.c })),
    activeFilters: Object.keys(active).length ? active : [],
    note: t(
      l,
      'هذا التقرير يعرض سجلات المصروفات، أما المصروف التشغيلي المستخدم في صافي الربح فيُقرأ من دفتر الأستاذ.'
    ),
    options: {
      types: await distinct(c, 'expenses', 'type', true).then((found) => found.map(same)),
      statuses: await distinct(c, 'expenses', 'status', true).then((found) =>
        found.sort(spaceship).map((v) => ({ value: v, label: t(l, v) }))
      ),
    },
  }
}
export const costs = Costs.costs

// ── صافي الربح
export async function profit(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const given = pick(f, 'branch_id')
  const l = c.locale
  let branch: Row | null = null
  if (given !== null) {
    const id = filterInt(given)
    branch =
      id === false
        ? null
        : ((await one(
            c,
            sql`select id, name from branches where business_id = ${c.bid} and branches.id = ${id} limit 1`
          )) ?? null)
    if (!branch) throw new Abort(404)
  }
  const bid = branch?.id ?? null
  const now = await profitSummary(c, p.start, p.end, bid)
  const rows = await profitRows(c, p, bid)
  const prev = p.previous()
  const was = prev ? await profitSummary(c, prev[0], prev[1], bid) : null
  const name = branch ? t(l, 'فرع :name', { name: branch.name }) : t(l, 'النشاط بالكامل')
  const { unallocated_count: generalCount, ...card } = now as any
  return {
    summary: {
      ...card,
      unallocated: bid !== null && now.unallocated > 0 ? now.unallocated : null,
      scope_name: name,
      unallocated_count: generalCount,
    },
    unallocated: bid === null ? null : { amount: now.unallocated, count: now.unallocated_count },
    scope: { kind: bid === null ? 'business' : 'branch', branch_id: bid, name },
    comparison:
      was === null
        ? null
        : (
            ['net_revenue', 'cogs', 'gross_profit', 'expenses', 'net_profit', 'margin'] as const
          ).map((key) => ({
            key,
            current: now[key],
            previous: was[key],
            diff:
              now[key] === null || was[key] === null
                ? null
                : round(now[key]! - was[key]!, key === 'margin' ? 1 : 3),
          })),
    series: {
      labels: rows.map((r) => r.period),
      net_revenue: rows.map((r) => r.net_revenue),
      gross_profit: rows.map((r) => r.gross_profit),
      net_profit: rows.map((r) => r.net_profit),
    },
    rows,
    truncated: null,
    periodLabel: `${p.label()} — ${name}`,
    options: { branches: await branchOptions(c) },
  }
}
export const branches = (c: Ctx, f: Filters) => Branches.branches(c, periodOf(c, f))
export const branchesWeekly = (c: Ctx, f: Filters) => Branches.weekly(c, pick(f, 'week'))
export const transfers = (c: Ctx, f: Filters) =>
  Branches.transfers(c, periodOf(c, f), pick(f, 'branch_id'), pick(f, 'status'))

// ── كشفُ البنك
export async function bank(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const status = pick(f, 'match_status')
  const scope = sql` from bank_statement_lines where business_id = ${c.bid}${p.bound('date', true)}`
  const base = sql`${scope}${eq('match_status', status)}`
  const count = await countOf(c, base)
  const matched = await countOf(c, scope, sql` and match_status = ${STR.MATCHED}`)
  const lines = await countOf(c, scope)
  const rows = await q(
    c,
    sql`select *${base} order by date desc, id desc limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((r) => ({
      id: r.id,
      description: r.description,
      reference: r.reference,
      status: r.match_status,
      amount: r3(fl(r.amount)),
      at: day(r.date),
    }))
  )
  return {
    ...capped(c, rows, count),
    summary: {
      lines,
      matched,
      unmatched: lines - matched,
      total: r3(await sumOf(c, 'amount', scope)),
    },
    options: {
      statuses: await distinct(c, 'bank_statement_lines', 'match_status').then((found) =>
        found.map(same)
      ),
    },
  }
}

// ── الطلبات
export const fulfillmentOptions = (c: Ctx) => [
  { value: C.FULFILLMENT.PICKUP, label: t(c.locale, 'استلام من المحل') },
  { value: C.FULFILLMENT.DELIVERY, label: t(c.locale, 'توصيل') },
]
export async function orders(c: Ctx, f: Filters): Promise<Report> {
  const p = periodOf(c, f)
  const want = pick(f, 'fulfillment')
  const kinds = fulfillmentOptions(c)
  const fulfillment = kinds.some((k) => k.value === want) ? want : null
  const base = sql`
    from orders
    where business_id = ${c.bid}
    and is_held = false${p.bound('ordered_at')}${eq('status', pick(f, 'status'))}${eq('branch_id', pick(f, 'branch_id'))}${eq('payment_method', pick(f, 'payment_method'))}${eq('fulfillment_type', fulfillment)}`
  const count = await countOf(c, base)
  const sold = sql`${base} and status != ${STR.CANCELLED}`
  const soldSum = await sumOf(c, 'total', sold)
  const soldCount = await countOf(c, sold)
  const cancelled = await countOf(c, base, sql` and status = ${STR.CANCELLED}`)
  const rows = await q(
    c,
    sql`select *${base} order by ordered_at desc, id desc limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((o) => ({
      id: o.id,
      number: o.number,
      customer: o.customer_name,
      branch: o.branch,
      status: o.status,
      method: o.payment_method,
      fulfillment: kinds.find((k) => k.value === o.fulfillment_type)?.label ?? null,
      total: r3(fl(o.total)),
      at: day(o.ordered_at),
    }))
  )
  const add = await Addons.totals(c, sold)
  return {
    ...capped(c, rows, count),
    summary: {
      count,
      total: r3(soldSum),
      average: soldCount > 0 ? r3(soldSum / soldCount) : 0,
      cancelled,
      delivery: await countOf(c, sold, sql` and fulfillment_type = ${C.FULFILLMENT.DELIVERY}`),
      pickup: await countOf(c, sold, sql` and fulfillment_type = ${C.FULFILLMENT.PICKUP}`),
      delivery_fees: r3(await sumOf(c, 'delivery_fee', sold)),
      addons: add.revenue,
    },
    options: {
      statuses: await distinct(c, 'orders', 'status').then((found) => found.map(same)),
      branches: await branchOptions(c),
      methods: await distinct(c, 'orders', 'payment_method').then((found) => found.map(same)),
      fulfillments: kinds,
    },
  }
}

// ── الإضافات
export const channelLabel = (c: Ctx, ch: string | null) =>
  t(c.locale, ch === 'pos' ? 'نقطة البيع' : ch === 'website' ? 'الموقع الإلكتروني' : 'غير محدّدة')
export const channelOptions = (c: Ctx) =>
  ['website', 'pos', 'unknown'].map((v) => ({ value: v, label: channelLabel(c, v) }))
export async function addons(c: Ctx, f: Filters): Promise<Report> {
  const channel = ['website', 'pos', 'unknown'].includes(f.channel as string)
    ? (f.channel as string)
    : null
  const base = sql`
    from orders
    where business_id = ${c.bid}${SOLD}${periodOf(c, f).bound('ordered_at')}${eq('branch_id', pick(f, 'branch_id'))}${channelScope(channel)}`
  const totals = await Addons.totals(c, base)
  const rows = await Addons.rows(c, base)
  return {
    ...capped(c, rows, await Addons.count(c, base)),
    summary: { ...totals, sales: r3(await sumOf(c, 'total', base)) },
    options: { branches: await branchOptions(c), channels: channelOptions(c) },
  }
}

// ── المنتجاتُ والمخزون
const catOf = (c: Ctx, r: Row) =>
  r.cat_id !== null ? categoryName(c.locale, r.cat_name, r.cat_name_en) : null
async function productRows(c: Ctx, category: string | null, order: Frag = NONE): Promise<Row[]> {
  // قسمان منفصلان كما في Laravel (with): الترتيبُ ترتيبُ استعلام الأصناف وحده
  const ps = await q(
    c,
    sql`select *
    from products
    where business_id = ${c.bid}${eq('category_id', category)}
    and products.deleted_at is null${order}`
  )
  const ids = [...new Set(ps.map((p) => p.category_id).filter((x) => x !== null))]
  const cats = new Map(
    ids.length
      ? await q(c, sql`select * from categories where categories.id in (${list(ids)})`).then(
          (found) => found.map((x) => [x.id, x])
        )
      : []
  )
  return ps.map((p) => {
    const k = cats.get(p.category_id)
    return {
      ...p,
      cat_id: k?.id ?? null,
      cat_name: k?.name ?? null,
      cat_name_en: k?.name_en ?? null,
    }
  })
}
export async function products(c: Ctx, f: Filters): Promise<Report> {
  const ps = await productRows(c, pick(f, 'category_id'))
  const sold = new Map(
    await q(
      c,
      sql`select order_items.product_id as pid, SUM(order_items.quantity) as q, SUM(order_items.total) as s
    from order_items
    inner join orders on orders.id = order_items.order_id
    where orders.business_id = ${c.bid}
    and orders.is_held = false
    and orders.status != ${STR.CANCELLED}${periodOf(c, f).bound('orders.ordered_at')}
    and order_items.product_id is not null
    group by order_items.product_id`
    ).then((found) => found.map((r) => [r.pid, r]))
  )
  const rows = sortDesc(
    ps.map((p) => {
      const hit = sold.get(p.id)
      const revenue = r3(fl(hit?.s))
      const units = int(hit?.q)
      return {
        id: p.id,
        name: ln(c.locale, p.name, p.name_en),
        category: catOf(c, p),
        price: r3(fl(p.price)),
        quantity: int(p.quantity),
        units,
        revenue,
        profit: r3(revenue - units * fl(p.cost)),
      }
    }),
    (r) => r.revenue
  )
  return {
    ...capped(c, take(c, rows), rows.length),
    summary: {
      products: rows.length,
      revenue: r3(sum(rows, (r) => r.revenue)),
      profit: r3(sum(rows, (r) => r.profit)),
      sold: rows.filter((r) => r.units > 0).length,
    },
    note: t(c.locale, 'يُحسب باستخدام تكلفة المنتج الحالية، لذلك هو تقدير وليس ربحًا محاسبيًا.'),
    options: { categories: await categoryOptions(c) },
  }
}
export async function inventory(c: Ctx, f: Filters): Promise<Report> {
  const only = pick(f, 'below')
  const rows = await productRows(c, pick(f, 'category_id'), raw(' order by name asc')).then(
    (found) =>
      found.map((p) => {
        const tracked = p.tracks_stock ?? true
        const quantity = int(p.quantity)
        const alert = int(p.alert_qty)
        return {
          id: p.id,
          name: ln(c.locale, p.name, p.name_en),
          sku: p.sku,
          category: catOf(c, p),
          quantity,
          alert,
          cost: r3(fl(p.cost)),
          value: tracked && !truthy(p.boutique_id) ? r3(fl(p.cost) * quantity) : 0,
          below: tracked && quantity < alert,
          tracked,
        }
      })
  )
  const low = rows.filter((r) => r.below)
  const shown = only === '1' ? low : rows
  return {
    ...capped(c, take(c, shown), shown.length),
    summary: {
      items: rows.length,
      quantity: sum(
        rows.filter((r) => r.tracked),
        (r) => r.quantity
      ),
      value: r3(sum(rows, (r) => r.value)),
      below: low.length,
      scope_name: t(c.locale, 'النشاط بالكامل — كل الفروع'),
    },
    periodLabel: t(c.locale, 'الرصيد الحالي'),
    note: t(c.locale, 'الكميات والقيمة على مستوى النشاط كلّه، ولا تتغيّر باختيار الفرع.'),
    options: { categories: await categoryOptions(c) },
  }
}

// ── المشترياتُ والمورّدون
export async function purchases(c: Ctx, f: Filters): Promise<Report> {
  const base = sql`
    from purchase_orders
    where business_id = ${c.bid}${periodOf(c, f).bound('ordered_at')}${eq('status', pick(f, 'status'))}${eq('supplier_id', pick(f, 'supplier_id'))}`
  const count = await countOf(c, base)
  const total = await sumOf(c, 'total', base)
  const rows = await q(
    c,
    sql`select *${base} order by ordered_at desc, id desc limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((p) => ({
      id: p.id,
      number: p.number,
      supplier: p.supplier_name,
      status: p.status,
      total: r3(fl(p.total)),
      at: day(p.ordered_at),
      received: day(p.received_at),
    }))
  )
  return {
    ...capped(c, rows, count),
    summary: {
      count,
      total: r3(total),
      received: await countOf(c, base, raw(' and received_at is not null')),
      pending: await countOf(c, base, raw(' and received_at is null')),
    },
    options: {
      statuses: await distinct(c, 'purchase_orders', 'status').then((found) => found.map(same)),
      suppliers: await q(
        c,
        sql`select id, name from suppliers where business_id = ${c.bid} order by name asc`
      ).then((found) => found.map((x) => ({ value: String(x.id), label: x.name }))),
    },
  }
}
export async function suppliers(c: Ctx, f: Filters): Promise<Report> {
  const by = new Map(
    await q(
      c,
      sql`select supplier_id, COUNT(*) as c, SUM(total) as s
    from purchase_orders
    where business_id = ${c.bid}${periodOf(c, f, 'all').bound('ordered_at')}
    group by supplier_id`
    ).then((found) => found.map((r) => [r.supplier_id, r]))
  )
  const rows = sortDesc(
    await q(c, sql`select * from suppliers where business_id = ${c.bid} order by name asc`).then(
      (found) =>
        found.map((x) => {
          const h = by.get(x.id)
          return {
            id: x.id,
            name: x.name,
            phone: x.phone,
            contact: x.contact_person,
            orders: h?.c ?? 0,
            total: r3(fl(h?.s)),
          }
        })
    ),
    (r) => r.total
  )
  return {
    ...capped(c, take(c, rows), rows.length),
    summary: {
      suppliers: rows.length,
      active: rows.filter((r) => r.orders > 0).length,
      orders: sum(rows, (r) => r.orders),
      total: r3(sum(rows, (r) => r.total)),
    },
    options: [],
  }
}

// ── سجلُّ النشاط
/** BoutiqueAccess::activity — المبالغُ في سطور البوتيك لمن يقرأ مستحقّاته */
export function activityText(c: Ctx, subject: string | null, text: string | null): string {
  const s0 = String(text ?? '')
  if (
    !(C.ACTIVITY_SUBJECTS as readonly string[]).includes(String(subject)) ||
    (c.user !== null && P.may(c.user, STR.BOUTIQUE_DUES))
  )
    return s0
  return s0.replace(/ بمبلغ .*$/su, '').replace(/^(شرط مرتجع البوتيك [^:]*):.*$/su, '$1')
}
export async function activity(c: Ctx, f: Filters): Promise<Report> {
  const base = sql`
    from activity_logs
    where business_id = ${c.bid}${periodOf(c, f).bound('created_at')}${eq('user_id', pick(f, 'user_id'))}${eq('action', pick(f, 'action'))}${activityScope(c)}`
  const count = await countOf(c, base)
  const byAction = await q(
    c,
    sql`select action, COUNT(*) as c${base} group by action order by c desc`
  )
  const rows = await q(
    c,
    sql`select *${base} order by created_at desc, id desc limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((a) => ({
      id: a.id,
      user: a.user_name,
      action: a.action,
      description: activityText(c, a.subject_type, a.description),
      at: a.created_at === null ? null : String(a.created_at).slice(0, 16),
    }))
  )
  return {
    ...capped(c, rows, count),
    summary: {
      count,
      users: await pluck(
        one(c, sql`select count(distinct user_id) as aggregate${base}`),
        'aggregate'
      ),
      topAction: byAction[0]?.action ?? null,
      topCount: byAction[0]?.c ?? 0,
    },
    byAction: byAction.map((r) => ({ label: r.action, value: r.c })),
    options: {
      users: await q(
        c,
        sql`select id, name
      from users
      where business_id = ${c.bid}
      and users.deleted_at is null
      order by name asc`
      ).then((found) => found.map((u) => ({ value: String(u.id), label: u.name }))),
      actions: byAction
        .map((r) => r.action)
        .filter(truthy)
        .map(same),
    },
  }
}

// ── الجرد
export async function stocktake(c: Ctx, f: Filters): Promise<Report> {
  const reasons = [STR.STOCKTAKE_GAIN, STR.STOCKTAKE_LOSS]
  const base = sql`
    from stock_adjustments
    where business_id = ${c.bid}
    and reason in (${list(reasons)})${periodOf(c, f).bound('adjusted_at')}${eq('branch_id', pick(f, 'branch_id'))}${eq('reason', pick(f, 'reason'))}`
  const count = await countOf(c, base)
  const shortage = fl(
    await pluck(
      one(
        c,
        sql`select COALESCE(SUM(-quantity_delta * cost_at_time), 0) as v${base} and quantity_delta < 0`
      ),
      'v'
    )
  )
  const surplus = fl(
    await pluck(
      one(
        c,
        sql`select COALESCE(SUM(quantity_delta * cost_at_time), 0) as v${base} and quantity_delta > 0`
      ),
      'v'
    )
  )
  const operations = new Set(
    await q(c, sql`select branch_id, adjusted_at${base}`).then((found) =>
      found.map((a) => `${a.branch_id ?? ''}|${a.adjusted_at ?? ''}`)
    )
  ).size
  const rows = await q(
    c,
    sql`select *, (select row_to_json(p) from (select name, name_en from products
    where products.id = stock_adjustments.product_id and products.deleted_at is null) p)::text as p,
    (select name from branches where branches.id = stock_adjustments.branch_id
    and branches.deleted_at is null) as branch_name${base}
    order by adjusted_at desc, id desc
    limit ${raw(capSql(c))}`
  ).then((found) =>
    found.map((a) => {
      const p = a.p === null ? null : JSON.parse(a.p)
      return {
        id: a.id,
        number: a.number,
        product: p ? ln(c.locale, p.name, p.name_en) : null,
        branch: a.branch_name,
        reason: a.reason,
        delta: int(a.quantity_delta),
        cost: r3(fl(a.cost_at_time)),
        value: r3(Math.abs(int(a.quantity_delta)) * fl(a.cost_at_time)),
        notes: a.notes,
        at: a.adjusted_at === null ? null : String(a.adjusted_at).slice(0, 16),
      }
    })
  )
  return {
    ...capped(c, rows, count),
    summary: {
      operations,
      items: count,
      shortage: r3(shortage),
      surplus: r3(surplus),
      net: r3(surplus - shortage),
    },
    options: { branches: await branchOptions(c), reasons: reasons.map(same) },
  }
}

// ── المواسمُ والكوبونات
const SEASON_LABEL: Record<string, string> = {
  upcoming: 'قادم',
  active: 'نشط',
  ended: 'منتهي',
  inactive: 'غير فعّال',
}
export async function seasons(c: Ctx, f: Filters): Promise<Report> {
  const status = pick(f, 'status')
  const sums = await seasonSummaries(c)
  const l = c.locale
  const rows = await q(
    c,
    sql`select * from seasons where business_id = ${c.bid} order by starts_at desc, id desc`
  ).then((found) =>
    found
      .map((x) => {
        const st = statusOf(c, x)
        return {
          id: x.id,
          name: ln(l, x.name, x.name_en),
          starts_at: x.starts_at,
          ends_at: x.ends_at,
          dates: `${x.starts_at} — ${x.ends_at}`,
          status: st,
          statusLabel: t(l, SEASON_LABEL[st]),
          ...(sums.get(x.id) ?? {
            sales: 0,
            cogs: 0,
            gross_profit: 0,
            margin: 0,
            orders: 0,
            units: 0,
          }),
        }
      })
      .filter((r) => status === null || r.status === status)
  )
  return {
    ...capped(c, take(c, rows), rows.length),
    summary: {
      seasons: rows.length,
      sold: rows.filter((r) => r.orders > 0).length,
      sales: r3(sum(rows, (r) => r.sales)),
      gross_profit: r3(sum(rows, (r) => r.gross_profit)),
    },
    options: {
      statuses: ['active', 'upcoming', 'ended', 'inactive'].map((v) => ({
        value: v,
        label: t(l, SEASON_LABEL[v]),
      })),
    },
    periodLabel: t(l, 'كل المواسم'),
  }
}
export async function marketing(c: Ctx, f: Filters): Promise<Report> {
  const used = new Map(
    await q(
      c,
      sql`select coupon_code, COUNT(*) as c, SUM(coupon_discount) as d, SUM(total) as t
    from orders
    where business_id = ${c.bid}${SOLD}
    and coupon_code is not null${periodOf(c, f).bound('ordered_at')}
    group by coupon_code`
    ).then((found) => found.map((r) => [r.coupon_code, r]))
  )
  const rows = sortDesc(
    await q(c, sql`select * from coupons where business_id = ${c.bid} order by code asc`).then(
      (found) =>
        found.map((x) => {
          const h = used.get(x.code)
          return {
            id: x.id,
            code: x.code,
            type: x.type,
            value: r3(fl(x.value)),
            active: Boolean(x.active),
            uses: h?.c ?? 0,
            discount: r3(fl(h?.d)),
            revenue: r3(fl(h?.t)),
          }
        })
    ),
    (r) => r.uses
  )
  return {
    ...capped(c, take(c, rows), rows.length),
    summary: {
      coupons: rows.length,
      used: rows.filter((r) => r.uses > 0).length,
      uses: sum(rows, (r) => r.uses),
      discount: r3(sum(rows, (r) => r.discount)),
    },
    options: [],
  }
}
