/**
 * C2 — ملفّات القوائم (Exports\Dataset): جردُ المخزون والموردون والمعاملات الماليّة، CSV وXLSX من تعريفٍ واحد كما في Laravel.
 */
import { C } from './constants.js'
import { phpTrim } from '../t5/php.js'
import { inventory as inventoryRows } from '../t5/shared.js'
import { csv, filename, text } from './columns.js'
import { fl, r3, stamp, sum, t, truthy, ymd } from './php.js'
import { ln, one, q, type Ctx } from './context.js'
import { baseCurrency } from './money.js'
import { Period, type Query } from './period.js'
import { NOT_CANCELLED } from './report_data.js'
import { raw, sql, when } from './sql.js'
import { Workbook, type Kind } from './xlsx.js'

type Row = { cells: unknown[]; fill?: string | null }
export type Dataset = {
  title: string
  file: string
  fileParts: string[]
  filters: [string, string | null][]
  /** اسمُ الفرع في الرأس؛ null لا سطر له */
  branch: string | null
  columns: { label: string; kind: Kind }[]
  rows: Row[]
  totals: [string, number, Kind?][]
  totalsColumn?: number
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
/** Search::term */
export const searchTerm = (query: Query) => phpTrim(str(query.q).replaceAll('%', ''))
/** Workbook::money — العنوانُ وبجانبه رمزُ العملة الأساس */
export async function moneyLabel(c: Ctx) {
  const { code } = await baseCurrency(c)
  return (label: string) => `${t(c.locale, label)} (${code})`
}

// ── ترتيبٌ وبحثٌ في الذاكرة (InMemory)
const arabic = new Intl.Collator('ar')
const byteOrder = process.env.T5_SORT_ORDER === 'bytes'
const numericText = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
const isNumeric = (v: unknown) =>
  typeof v === 'number' || (typeof v === 'string' && numericText.test(v))
function compare(a: unknown, b: unknown): number {
  if (isNumeric(a) && isNumeric(b)) return Number(a) - Number(b)
  const [x, y] = [String(a ?? ''), String(b ?? '')]
  return byteOrder ? Buffer.compare(Buffer.from(x), Buffer.from(y)) : arabic.compare(x, y)
}
export function sorted<A>(rows: A[], query: Query, keys: Record<string, (r: A) => unknown>): A[] {
  const value = Object.hasOwn(keys, str(query.sort)) ? keys[str(query.sort)] : null
  if (!value) return rows
  const direction = query.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => compare(value(a), value(b)) * direction)
}
function search<A>(rows: A[], query: Query, haystack: (r: A) => string): A[] {
  const needle = searchTerm(query).toLowerCase()
  return needle === '' ? rows : rows.filter((r) => haystack(r).toLowerCase().includes(needle))
}

/** InventoryList::export */
export async function inventoryList(
  c: Ctx,
  query: Query,
  till: { branch: number | null; name: string }
): Promise<Dataset> {
  const l = c.locale
  const money = await moneyLabel(c)
  const status = ['متوفر', 'منخفض', 'نفد المخزون'].includes(str(query.stock))
    ? str(query.stock)
    : null
  const all = await inventoryRows(c.bid, till.branch, l)
  const found = search(all, query, (i) => `${i.name} ${i.name_en ?? ''} ${i.sku ?? ''}`)
  const rows = sorted(status ? found.filter((i) => i.status === status) : found, query, {
    name: (i) => i.name,
    qty: (i) => i.qty,
    cost: (i) => i.cost,
    value: (i) => i.value,
  })
  return {
    title: t(l, 'جرد المخزون'),
    file: 'inventory',
    fileParts: [ymd(c.now)],
    filters: [
      [t(l, 'البحث'), searchTerm(query)],
      [t(l, 'الحالة'), status ? t(l, status) : null],
    ],
    branch: till.name,
    columns: [
      { label: t(l, 'المنتج'), kind: 'text' },
      { label: 'SKU', kind: 'text' },
      { label: t(l, 'الكمية الحالية'), kind: 'int' },
      { label: t(l, 'الحد الأدنى'), kind: 'int' },
      { label: t(l, 'حالة المخزون'), kind: 'text' },
      { label: money('التكلفة'), kind: 'money' },
      { label: money('القيمة'), kind: 'money' },
      { label: t(l, 'آخر تحديث'), kind: 'date' },
    ],
    rows: rows.map((i) => ({
      cells: [i.name, i.sku, i.qty, i.min, t(l, i.status), i.cost, i.value, i.updated],
      fill: i.qty <= 0 ? 'FDE8E8' : i.qty <= (i.min ?? 0) ? 'FEF3E2' : null,
    })),
    totals: [
      [t(l, 'عدد الأصناف'), rows.length, 'int'],
      [money('القيمة الإجمالية'), r3(sum(rows, (i) => i.value))],
    ],
  }
}

/** SuppliersList::export */
export async function suppliersList(c: Ctx, query: Query): Promise<Dataset> {
  const l = c.locale
  const all = await q(
    c,
    sql`select *, (select count(*) from purchase_orders where suppliers.id = purchase_orders.supplier_id) as orders_count
    from suppliers
    where business_id = ${c.bid}
    order by name asc`
  )
  const found = search(all, query, (s) =>
    [s.name, s.name_en, s.phone, s.email, s.contact_person].map((v) => v ?? '').join(' ')
  )
  const rows = sorted(found, query, {
    name: (s) => ln(l, s.name, s.name_en),
    orders_count: (s) => s.orders_count,
  })
  return {
    title: t(l, 'الموردون'),
    file: 'suppliers',
    fileParts: [ymd(c.now)],
    filters: [[t(l, 'البحث'), searchTerm(query)]],
    branch: null,
    columns: [
      { label: t(l, 'الاسم'), kind: 'text' },
      { label: t(l, 'الهاتف'), kind: 'text' },
      { label: t(l, 'البريد'), kind: 'text' },
      { label: t(l, 'مسؤول التواصل'), kind: 'text' },
      { label: t(l, 'أوامر الشراء'), kind: 'int' },
    ],
    rows: rows.map((s) => ({
      cells: [ln(l, s.name, s.name_en), s.phone, s.email, s.contact_person, s.orders_count],
    })),
    totals: [[t(l, 'عدد الموردين'), rows.length, 'int']],
  }
}

const TRANSACTION_SORTS: Record<string, string> = {
  reference: 'reference',
  date: 'occurred_at',
  description: 'description',
  amount: 'amount',
}
const kindLabel = (c: Ctx, kind: string | null) =>
  t(c.locale, (C.TRANSACTION_KINDS as Record<string, string>)[String(kind)] ?? 'حركة')

/** TransactionsList::export */
export async function transactionsList(
  c: Ctx,
  query: Query,
  allBranches: string
): Promise<Dataset> {
  const l = c.locale
  const money = await moneyLabel(c)
  const clock = { now: c.now, locale: l }
  const period = Period.fromQuery(clock, query, Period.all(clock), ['dates'])
  const term = searchTerm(query)
  const like = `%${term}%`
  const kind = truthy(query.kind) ? str(query.kind) : null
  const base = sql`
    from transactions
    where business_id = ${c.bid}${when(
      truthy(term),
      () => sql` and (reference::text ilike ${like} or description::text ilike ${like})`
    )}${when(kind, () => sql` and kind = ${kind}`)}${period.bound('occurred_at')}`
  const LIVE = sql` and transactions.deleted_at is null`
  const totals = new Map(
    await q(
      c,
      sql`select type, COALESCE(SUM(amount), 0) as total${base}${NOT_CANCELLED} group by type`
    ).then((found) => found.map((r) => [r.type, r3(fl(r.total))]))
  )
  const column = TRANSACTION_SORTS[str(query.sort)]
  const order = column
    ? raw(`${column} ${query.dir === 'asc' ? 'asc' : 'desc'}`)
    : raw('occurred_at desc')
  const rows = await q(
    c,
    sql`select *,
    (select status from orders where orders.id = transactions.order_id) as order_status,
    (select cancelled_at from customer_payments cp where cp.id = transactions.customer_payment_id) as pay_cancelled,
    exists (select 1 from journal_entries rev where rev.reverses_id = transactions.journal_entry_id) as unwound${base}${LIVE}
    order by ${order}, id desc`
  )
  const count = await one(c, sql`select count(*) as n${base}${LIVE}`)
  return {
    title: t(l, 'المعاملات المالية'),
    file: 'transactions',
    fileParts: period.fileParts(),
    filters: [
      [t(l, 'الفترة'), period.label()],
      [t(l, 'النوع'), str(query.kind) !== '' ? kindLabel(c, str(query.kind)) : null],
      [t(l, 'البحث'), term],
    ],
    branch: allBranches,
    columns: [
      { label: t(l, 'المرجع'), kind: 'text' },
      { label: t(l, 'التاريخ'), kind: 'datetime' },
      { label: t(l, 'البيان'), kind: 'text' },
      { label: t(l, 'النوع'), kind: 'text' },
      { label: t(l, 'الوسيلة'), kind: 'text' },
      { label: money('المبلغ'), kind: 'money' },
      { label: t(l, 'الموظف'), kind: 'text' },
      { label: t(l, 'الحالة'), kind: 'text' },
    ],
    rows: rows.map((r) => {
      const cancelled =
        r.kind === C.STR.SUPPLIER_PAYMENT && r.journal_entry_id !== null
          ? r.unwound
          : r.pay_cancelled !== null || r.order_status === C.STR.CANCELLED
      return {
        cells: [
          r.reference,
          r.occurred_at === null ? null : String(r.occurred_at).slice(0, 16),
          r.description,
          kindLabel(c, r.kind),
          t(l, String(r.method ?? '')),
          fl(r.amount),
          r.employee_name,
          cancelled ? t(l, 'ملغاة') : '—',
        ],
        fill: cancelled ? 'FEF3C7' : r.type !== 'دخل' ? 'FDF0F0' : null,
      }
    }),
    totals: [
      [money('الدخل'), totals.get('دخل') ?? 0],
      [money('المصروف'), totals.get('مصروف') ?? 0],
      [money('التحويلات'), totals.get('تحويل') ?? 0],
      [t(l, 'عدد الحركات'), count.n, 'int'],
    ],
    totalsColumn: 5,
  }
}

/** Exports::csv — العناوينُ والصفوفُ وحدها، بلا رأسٍ ولا مجاميع */
export function listCsv(d: Dataset): string {
  const cell = (v: unknown, kind: Kind) => {
    if (v === null || v === undefined || v === '') return ''
    if (kind === 'money') return text(r3(Number(v)))
    if (kind === 'int') return text(Math.trunc(Number(v)) || 0)
    return text(v)
  }
  return csv([
    d.columns.map((x) => x.label),
    ...d.rows.map((r) => r.cells.map((v, i) => cell(v, d.columns[i].kind))),
  ])
}
/** Exports::xlsx */
export async function listXlsx(c: Ctx, d: Dataset, business: string): Promise<Buffer> {
  const l = c.locale
  const book = await Workbook.blank(c, d.title)
  book
    .line(business, { bold: true, size: 14 })
    .line(`${d.title} — ${t(l, 'تاريخ التصدير')}: ${stamp(c.now).slice(0, 16)}`, { bold: true })
  if (d.branch !== null) book.line(`${t(l, 'الفرع')}: ${d.branch}`)
  for (const [label, value] of d.filters)
    if (value !== null && phpTrim(value) !== '') book.line(`${label}: ${value}`, { bold: true })
  book.gap().table(d.columns)
  for (const r of d.rows) book.row(r.cells, r.fill)
  book.endTable()
  if (d.totals.length) book.totals(d.totals, d.totalsColumn)
  return book.bytes()
}
export const listFile = (d: Dataset, ext: string) => filename(d.file, d.fileParts, ext)
