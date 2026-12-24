/**
 * C2 — روابطُ الدفع كما تقرؤها اللوحةُ وملفُّ الطلبات: PaymentLinks::ready وawaiting، وPaymobRefunds::awaiting (ومنه linkCases وrefunded).
 * وصفوفُ التحصيلات (PaidLinksList/AllSalesList) لا تُكتب هنا ثانيةً: مولَّدةٌ عند C15/C6، وتُوصَل بـ`usePaidLinks` (c2/hooks.py ← c2/wiring/paid_links.ts).
 */
import { NotPorted } from '../t3/sale.js'
import { C } from './constants.js'
import { one, q, type Ctx } from './context.js'
import { fl, filled, r3, round, stamp, sum } from './php.js'
import type { Query } from './period.js'
import { list, raw, sql, when, type Row } from './sql.js'

const { DASHBOARD, STR, PAYLINK } = C
const OWED = raw(DASHBOARD.OWED)

/** PaymentLinks::ready — بوّابةٌ مهيّأةٌ ومفعّلة */
export async function paymentLinksReady(c: Ctx): Promise<boolean> {
  const g = await one(
    c,
    sql`select active, public_key, secret_key, hmac_secret, card_integration_id, api_key, mode
    from payment_gateways
    where business_id = ${c.bid} and provider = 'paymob'
    limit 1`
  )
  return (
    g !== undefined &&
    g.active &&
    [g.public_key, g.secret_key, g.hmac_secret, g.card_integration_id, g.api_key].every(filled) &&
    ['test', 'live'].includes(g.mode)
  )
}
export async function hasLiveLinks(c: Ctx): Promise<boolean> {
  const found = await one(
    c,
    sql`select 1 as x from customer_payment_links where business_id = ${c.bid} and is_live = true limit 1`
  )
  return found !== undefined
}

/** PaymentLinks::awaiting — ما ينتظر الدفع: لا يُعدّ على فاتورةٍ فوق باقيها، ولا على فاتورةٍ لم تعد صادرة */
export async function awaitingLinks(c: Ctx, branch: number | null) {
  const links = await q(
    c,
    sql`select coalesce(customer_invoice_id, 0) as invoice_id, sum(amount) as asked, count(*) as n
    from customer_payment_links
    where business_id = ${c.bid} and is_live = true and status = ${PAYLINK.PENDING}
    and (expires_at is null or expires_at > ${stamp(c.now)})
    group by coalesce(customer_invoice_id, 0)`
  )
  const ids = links.map((l) => l.invoice_id).filter((id) => id !== 0)
  const invoices = ids.length
    ? await q(
        c,
        sql`select id, branch_id, status, ${OWED} as owed
        from customer_invoices
        where business_id = ${c.bid} and id in (${list(ids)})`
      )
    : []
  const byId = new Map(invoices.map((i) => [i.id, i]))
  const groups = links.map((l) => {
    const invoice = byId.get(l.invoice_id)
    const asked = r3(fl(l.asked))
    const left = invoice?.status === STR.INVOICE_ISSUED ? r3(Math.max(0, fl(invoice.owed))) : 0
    const counted = l.invoice_id === 0 ? asked : Math.min(asked, left)
    return { branch: (invoice?.branch_id ?? null) as number | null, asked, counted, n: l.n }
  })
  const shown = groups.filter((g) => branch === null || g.branch === branch)
  return {
    amount: r3(sum(shown, (g) => g.counted)),
    count: sum(shown, (g) => g.n),
    capped: r3(sum(shown, (g) => g.asked - g.counted)),
    unattributed: r3(
      sum(
        shown.filter((g) => g.branch === null),
        (g) => g.counted
      )
    ),
  }
}

// ── ما ردّته البوّابةُ ولم يُسوَّ عندنا
const values = (v: unknown): unknown[] => {
  if (v === null || v === undefined) return []
  return typeof v === 'object' ? Object.values(v) : [v]
}
const given = (v: unknown) => (typeof v === 'string' ? filled(v) : v !== null && v !== undefined)
function decimals(currency: string): number {
  const code = currency.trim().toUpperCase()
  if ((PAYLINK.THREE as readonly string[]).includes(code)) return 3
  return (PAYLINK.ZERO as readonly string[]).includes(code) ? 0 : 2
}
/** PaymobRefunds::refunded — null: رُدّ شيءٌ لا يُعرف مبلغُه */
function refunded(link: Row, meta: Row): number | null {
  const amount = fl(link.amount)
  if (meta.provider_refund === 'voided') return r3(amount)
  const cents = sum(values(meta.provider_refunds), (v) => Math.trunc(Number(v)) || 0)
  const digits = decimals(link.currency)
  if (cents > 0) return r3(Math.min(amount, round(cents / 10 ** digits, digits)))
  return given(meta.provider_refund) ? null : 0
}
export async function awaitingRefunds(c: Ctx, branch: number | null) {
  const links = await q(
    c,
    sql`select l.amount, l.currency, l.meta, i.branch_id
    from customer_payment_links as l
    inner join customer_payments as p on p.id = l.customer_payment_id and p.business_id = l.business_id
    left join customer_invoices as i on i.id = l.customer_invoice_id and i.business_id = l.business_id
    where l.business_id = ${c.bid} and l.status = ${PAYLINK.PAID} and l.is_live = true
    and p.cancelled_at is null and l.meta is not null`
  )
  const cases = links
    .map((link) => ({ link, meta: (JSON.parse(link.meta) ?? {}) as Row }))
    .filter(({ meta }) => given(meta.provider_refund) || values(meta.provider_refunds).length > 0)
    .filter(({ link }) => branch === null || link.branch_id === branch)
    .map(({ link, meta }) => refunded(link, meta))
  const orders = await one(
    c,
    sql`select count(*) as n
    from store_payment_intents as s
    inner join orders as o on o.id = s.order_id and o.business_id = s.business_id
    where s.business_id = ${c.bid} and s.refund_status = ${DASHBOARD.REFUND_SENT}
    and o.status <> ${STR.CANCELLED}${when(branch !== null, () => sql` and o.branch_id = ${branch}`)}`
  )
  return {
    amount: r3(sum(cases, (v) => v ?? 0)),
    cases: cases.length + (orders.n as number),
    unknown: cases.filter((v) => v === null).length + (orders.n as number),
  }
}

// ── صفوفُ التحصيلات في ملفّ الطلبات: يقرؤها المولَّدُ من PaidLinksList وAllSalesList
export type LinkRow = {
  kind: 'link'
  id: string
  reference: string
  customer: string
  type: string
  invoice: { number: string } | null
  creator: string | null
  products: { lines: number; pieces: number; addons: number; label: string } | null
  handover: { type: string | null } | null
  amount: number
  date: string
  status: string
  review: boolean
  branchCell: string
  handoverCell: string
}
export type SaleRow = LinkRow | { kind: 'order'; id: string }
export type LinkTotals = { count: number; amount: number; onInvoices: number; standalone: number }
export type PaidLinks = {
  totals: (c: Ctx, query: Query, branch: number | null) => Promise<LinkTotals>
  links: (c: Ctx, query: Query, branch: number | null) => Promise<LinkRow[]>
  /** الطلباتُ والتحصيلاتُ بترتيبٍ واحد (AllSalesList::rows) */
  sales: (c: Ctx, query: Query, branch: number | null) => Promise<SaleRow[]>
}
let wired: PaidLinks | null = null
export const usePaidLinks = (source: PaidLinks) => {
  wired = source
}
export function paidLinks(): PaidLinks {
  if (!wired)
    throw new NotPorted('payment-link collections (PaidLinksList) — c2/hooks.py not applied')
  return wired
}
