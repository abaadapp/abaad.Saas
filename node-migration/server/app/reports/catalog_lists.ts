/** C2 — ملفّا المنتجات والعملاء (ProductsList::export وCustomersList::export). */
import { C } from './constants.js'
import { phpTrim } from '../t5/php.js'
import { statusAt } from '../t5/round.js'
import { fl, r3, stamp, t, truthy, ymd } from './php.js'
import { one, q, type Ctx } from './context.js'
import { moneyLabel, searchTerm, type Dataset } from './lists.js'
import type { Query } from './period.js'
import { boutiqueName, boutiqueOptions, boutiqueScope } from './sales.js'
import { reviewIds } from './phone_review.js'
import { list, NONE, raw, sql, when, type Frag, type Row } from './sql.js'

const { STR } = C
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const DAY90 = 90 * 86400000

// ── البحثُ المطويّ (Search::fold): الهمزاتُ والتشكيلُ والأرقامُ الهنديّة سواء
const FOLD_FROM = 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
const FOLD_TO = 'اااايهوي01234567890123456789'
const MARKS = [...Array.from({ length: 21 }, (_, i) => 0x064b + i), 0x0670, 0x0640]
const DROPPED = MARKS.map((code) => String.fromCodePoint(code)).join('')
function fold(term: string): string {
  const to = [...FOLD_TO]
  const from = [...FOLD_FROM]
  const mapped = [...term.toLowerCase()]
    .filter((ch) => !DROPPED.includes(ch))
    .map((ch) => (from.includes(ch) ? to[from.indexOf(ch)] : ch))
    .join('')
  return phpTrim(mapped.replace(/[ \t\n\v\f\r]+/g, ' '))
}
const escapeLike = (s: string) => s.replace(/[!%_]/g, '!$&')
const like = (columns: string[], pattern: string): Frag =>
  columns.reduce<Frag>(
    (all, column, i) =>
      sql`${all}${raw(i ? ' or ' : '')}translate(${raw(column)}, '${raw(FOLD_FROM + DROPPED)}', '${raw(FOLD_TO)}') ilike ${pattern} escape '!'`,
    NONE
  )
/** Search::rank — الرمزُ بعينه، ثمّ الاسمُ بعينه، ثمّ ما يبدأ به، ثمّ الباقي */
function rank(codes: string[], names: string[], folded: string): Frag {
  const exact = escapeLike(folded)
  return sql`case when (${like(codes, exact)}) then 0 when (${like(names, exact)}) then 1 when (${like(names, exact + '%')}) then 2 else 3 end, `
}
/** Sort::apply — عمودٌ مسموحٌ من الرابط أو الافتراضيّ، ثمّ المعرّفُ تنازليًّا */
function orderBy(query: Query, allowed: Record<string, string>, fallback: Frag): Frag {
  const column = Object.hasOwn(allowed, str(query.sort)) ? allowed[str(query.sort)] : null
  return column ? raw(`${column} ${query.dir === 'asc' ? 'asc' : 'desc'}, id desc`) : fallback
}

const STOCK: Record<string, (c: Ctx) => Frag> = {
  'نفد المخزون': () => raw(' and tracks_stock = true and quantity <= 0'),
  'منخفض': () => raw(' and tracks_stock = true and quantity < alert_qty and quantity > 0'),
  'متوفر': () => raw(' and tracks_stock = true and quantity >= alert_qty'),
  'راكد': (c) =>
    sql` and tracks_stock = true and quantity > 0
    and not exists (select * from order_items where products.id = order_items.product_id
    and exists (select * from orders where order_items.order_id = orders.id and ordered_at >= ${stamp(c.now - DAY90)}))`,
}

export async function productsList(c: Ctx, query: Query): Promise<Dataset> {
  const l = c.locale
  const money = await moneyLabel(c)
  const boutiques = await boutiqueOptions(c)
  const scope = str(query.boutique) !== '' ? await boutiqueScope(c, query.boutique) : null
  const folded = fold(searchTerm(query))
  const words = folded === '' ? [] : folded.split(' ').slice(0, 8)
  const matches = words.reduce<Frag>(
    (all, word) =>
      sql`${all} and (${like(['name', 'name_en', 'sku', 'barcode'], `%${escapeLike(word)}%`)})`,
    NONE
  )
  const stock = str(query.stock)
  const base = sql`
    from products
    where business_id = ${c.bid}${matches}${when(
      truthy(query.category),
      () =>
        sql` and exists (select * from categories where products.category_id = categories.id and name = ${query.category})`
    )}${when(str(query.status) !== '', () => sql` and active = ${query.status === 'active'}`)}${
      scope === null
        ? NONE
        : scope === 'own'
          ? raw(' and boutique_id is null')
          : sql` and boutique_id = ${scope.id}`
    }${Object.hasOwn(STOCK, stock) ? STOCK[stock](c) : NONE} and products.deleted_at is null`
  const order = orderBy(
    query,
    { name: 'name', price: 'price', cost: 'cost', qty: 'quantity', active: 'active' },
    words.length
      ? sql`${rank(['sku', 'barcode'], ['name', 'name_en'], folded)}id desc, id desc`
      : raw('id desc')
  )
  const rows = await q(
    c,
    sql`select *,
    (select name from categories where categories.id = products.category_id) as category_name${base}
    order by ${order}`
  )
  // العلاقةُ بالمعرّف وحده كما في Laravel (`with('boutique')`): لا تُصفّى بالمتجر
  const ids = [...new Set(rows.map((p) => p.boutique_id).filter(truthy))]
  const named =
    boutiques.length && ids.length
      ? await q(c, sql`select id, name, name_en from boutiques where id in (${list(ids)})`)
      : []
  const owners = new Map<number, Row>(named.map((b) => [b.id, b]))
  const owner = (p: Row) => {
    const b = owners.get(p.boutique_id)
    return b ? boutiqueName(c, b) : t(l, 'المحل')
  }
  const status = { active: t(l, 'مفعّل'), inactive: t(l, 'معطّل') }[str(query.status)]
  const chosen = boutiques.find((b) => String(b.value) === str(query.boutique))
  const withOwner = <A>(x: A): A[] => (boutiques.length ? [x] : [])
  return {
    title: t(l, 'المنتجات'),
    file: 'products',
    fileParts: [ymd(c.now)],
    filters: [
      [t(l, 'البحث'), searchTerm(query)],
      [t(l, 'القسم'), str(query.category)],
      [t(l, 'الحالة'), status ?? null],
      [t(l, 'المخزون'), stock === '' ? null : t(l, stock)],
      [t(l, 'البوتيك'), chosen?.label ?? null],
    ],
    branch: null,
    columns: [
      { label: t(l, 'الاسم'), kind: 'text' },
      { label: t(l, 'القسم'), kind: 'text' },
      ...withOwner({ label: t(l, 'البوتيك'), kind: 'text' as const }),
      { label: 'SKU', kind: 'text' },
      { label: t(l, 'الباركود'), kind: 'text' },
      { label: money('السعر'), kind: 'money' },
      { label: money('التكلفة'), kind: 'money' },
      { label: t(l, 'الكمية'), kind: 'int' },
      { label: t(l, 'حد التنبيه'), kind: 'int' },
      { label: t(l, 'حالة المخزون'), kind: 'text' },
      { label: t(l, 'الحالة'), kind: 'text' },
    ],
    rows: rows.map((p) => ({
      cells: [
        p.name,
        p.category_name ?? '—',
        ...withOwner(owner(p)),
        p.sku,
        p.barcode,
        fl(p.price),
        fl(p.cost),
        p.quantity,
        p.alert_qty,
        t(l, statusAt(p.tracks_stock ?? true, Number(p.quantity), Number(p.alert_qty))),
        t(l, p.active ? 'مفعّل' : 'معطّل'),
      ],
    })),
    totals: [[t(l, 'عدد المنتجات'), rows.length, 'int']],
  }
}

// ── العملاء: ما اشتراه كلٌّ منهم (CustomerPurchases) — طلباتُه وفواتيرُه بلا طلب، ناقصًا إشعاراتِ الدائن
const ORDERS = sql`
  from orders
  where is_held = false
  and status != ${STR.CANCELLED}
  and orders.customer_id = customers.id
  and orders.business_id = customers.business_id`
const INVOICES = sql`
  from customer_invoices as pi
  where pi.status = ${STR.INVOICE_ISSUED}
  and pi.customer_id = customers.id
  and pi.business_id = customers.business_id
  and not exists (select 1 from customer_invoice_orders as pl where pl.customer_invoice_id = pi.id)`
const CREDITS = sql`
  from customer_credit_notes as pn
  inner join customer_invoices as pni on pni.id = pn.customer_invoice_id
  where pni.status = ${STR.INVOICE_ISSUED}
  and pn.source = ${STR.NOTE_MANUAL}
  and not exists (select 1 from customer_credit_note_orders as pcn
  inner join orders as pco on pco.id = pcn.order_id
  where pcn.customer_credit_note_id = pn.id and pco.status = ${STR.CANCELLED})
  and pni.customer_id = customers.id
  and pni.business_id = customers.business_id`
const DEBITS = sql`
  from customer_debit_notes as pd
  inner join customer_invoices as pdi on pdi.id = pd.customer_invoice_id
  where pdi.status = ${STR.INVOICE_ISSUED}
  and pdi.customer_id = customers.id
  and pdi.business_id = customers.business_id`
const LAST_ORDER = sql`(select MAX(orders.ordered_at)${ORDERS})`
const LAST_INVOICE = sql`(select MAX(CAST(pi.issued_at AS timestamp))${INVOICES})`
const lastOf = (column: string, from: Frag, order: string) =>
  sql`(select ${raw(column)}${from} order by ${raw(order)} limit 1)`
const orderField = (column: string) =>
  lastOf(`orders.${column}`, ORDERS, 'orders.ordered_at desc, orders.id desc')
const invoiceField = (column: string) =>
  lastOf(`pi.${column}`, INVOICES, 'pi.issued_at desc, pi.id desc')

type Purchase = { date: string; number: string; amount: number }
/** آخرُ شراء: الأحدثُ من الطلب والفاتورة، والفاتورةُ عند التساوي */
function lastPurchase(r: Row): Purchase | null {
  const invoiceAt = r.invoice_on === null ? null : `${String(r.invoice_on).slice(0, 10)} 00:00:00`
  if (invoiceAt !== null && (r.order_at === null || invoiceAt >= r.order_at))
    return {
      date: invoiceAt.slice(0, 10),
      number: r.invoice_number,
      amount: r3(fl(r.invoice_total)),
    }
  return r.order_at === null
    ? null
    : { date: r.order_at.slice(0, 10), number: r.order_number, amount: r3(fl(r.order_total)) }
}

export async function customersList(c: Ctx, query: Query): Promise<Dataset> {
  const phones = query.missing === 'phone' ? [0, ...(await reviewIds(c))] : null // 0: لا أحدَ يحتاج مراجعةً ← قائمةٌ فارغة
  const l = c.locale
  const money = await moneyLabel(c)
  const term = searchTerm(query)
  const pattern = `%${term}%`
  const base = sql`
    from customers
    where business_id = ${c.bid}${when(
      truthy(term),
      () =>
        sql` and (name::text ilike ${pattern} or name_en::text ilike ${pattern} or phone::text ilike ${pattern} or email::text ilike ${pattern})`
    )}${when(query.missing === 'language', () => raw(' and language is null'))}${when(phones, () => sql` and customers.id in (${list(phones!)})`)} and customers.deleted_at is null`
  const order = orderBy(
    query,
    {
      name: 'name',
      orders: 'purchases_count',
      total_spent: 'purchases_total',
      last_order: 'last_purchase_at',
      points: 'points',
    },
    raw('id desc')
  )
  const rows = await q(
    c,
    sql`select customers.*,
    ((select COUNT(*)${ORDERS}) + (select COUNT(*)${INVOICES})) as purchases_count,
    ((select COALESCE(SUM(orders.total), 0)${ORDERS}) + (select COALESCE(SUM(pi.total), 0)${INVOICES})
    - (select COALESCE(SUM(pn.amount), 0)${CREDITS}) + (select COALESCE(SUM(pd.amount), 0)${DEBITS})) as purchases_total,
    CASE WHEN ${LAST_INVOICE} IS NULL THEN ${LAST_ORDER} WHEN ${LAST_ORDER} IS NULL THEN ${LAST_INVOICE}
    WHEN ${LAST_INVOICE} >= ${LAST_ORDER} THEN ${LAST_INVOICE} ELSE ${LAST_ORDER} END as last_purchase_at,
    ${orderField('number')} as order_number, ${orderField('total')} as order_total, ${orderField('ordered_at')} as order_at,
    ${invoiceField('number')} as invoice_number, ${invoiceField('total')} as invoice_total, ${invoiceField('issued_at')} as invoice_on${base}
    order by ${order}`
  )
  const count = await one(c, sql`select count(*) as n${base}`)
  const language: Record<string, string> = { ar: t(l, 'العربية'), en: 'English' }
  return {
    title: t(l, 'العملاء'),
    file: 'customers',
    fileParts: [ymd(c.now)],
    filters: [
      [t(l, 'البحث'), term],
      [t(l, 'اللغة'), query.missing === 'language' ? t(l, 'لم تُحدَّد') : null],
    ],
    branch: null,
    columns: [
      { label: t(l, 'الاسم'), kind: 'text' },
      { label: t(l, 'الهاتف'), kind: 'text' },
      { label: t(l, 'البريد'), kind: 'text' },
      { label: t(l, 'عدد المشتريات'), kind: 'int' },
      { label: money('إجمالي المشتريات'), kind: 'money' },
      { label: t(l, 'آخر شراء'), kind: 'date' },
      { label: t(l, 'رقم آخر شراء'), kind: 'text' },
      { label: money('قيمة آخر شراء'), kind: 'money' },
      { label: t(l, 'النقاط'), kind: 'int' },
      { label: t(l, 'اللغة'), kind: 'text' },
    ],
    rows: rows.map((r) => {
      const last = lastPurchase(r)
      return {
        cells: [
          r.name,
          r.phone,
          r.email,
          r.purchases_count,
          r3(fl(r.purchases_total)),
          last?.date ?? '—',
          last?.number ?? '—',
          last?.amount ?? null,
          r.points,
          language[r.language] ?? '—',
        ],
      }
    }),
    totals: [[t(l, 'عدد العملاء'), count.n, 'int']],
  }
}
