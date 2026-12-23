/** C8 — روابطُ الدفع كما تعرضها صفحةُ العميل والطلب: PaymentLinks::panel وrow. الإنشاءُ والإلغاءُ عند Paymob ليسا هنا */
import { paymentLinksReady } from '../../reports/sale_lists.js'
import { fl } from '../../reports/php.js'
import { raw, sql, type Frag, type Row } from '../../reports/sql.js'
import { NOW } from '../../settings/activity.js'
import { routeUrl } from '../../settings/http.js'
import * as P from '../../settings/permissions.js'
import { rows, type Reading } from './ctx.js'
import { isFilled } from './php.js'

const minute = (v: string | null) => (v === null ? null : v.slice(0, 16))
const values = (v: unknown): unknown[] =>
  v !== null && typeof v === 'object' ? Object.values(v) : v === null || v === undefined ? [] : [v]
/** PaymobRefunds::flagged ومعها ما زاد من عمليّات */
export function needsReview(meta: Row): boolean {
  return (
    values(meta.extra_transactions).length > 0 ||
    isFilled(meta.provider_refund) ||
    values(meta.provider_refunds).length > 0
  )
}
export const metaOf = (v: unknown): Row => {
  const parsed = typeof v === 'string' ? (JSON.parse(v) as unknown) : v
  return parsed !== null && typeof parsed === 'object' ? (parsed as Row) : {}
}
function shape(l: Row) {
  const meta = metaOf(l.meta)
  return {
    id: Number(l.id),
    reference: l.reference,
    customer: { id: Number(l.customer_id), name: l.customer_name ?? '—' },
    invoice: l.invoice_id === null ? null : { id: Number(l.invoice_id), number: l.invoice_number },
    description: l.description,
    amount: fl(l.amount),
    currency: l.currency,
    status: l.status,
    is_live: Boolean(l.is_live),
    url: l.status === 'pending' || l.status === 'paid' ? l.short_url : null,
    created_at: minute(l.created_at),
    expires_at: minute(l.expires_at),
    paid_at: minute(l.paid_at),
    payment: l.payment_id === null ? null : { id: Number(l.payment_id), number: l.payment_number },
    error: l.status === 'paid' ? null : l.error,
    review: needsReview(meta) || fl(meta.excess) > 0.0005,
  }
}
/** يُنهي المنقضيَ أوّلًا (كتابةٌ في قراءة: يتبدّل بها ختمُ المتجر) ثمّ يعرض آخر خمسين */
export async function panel(r: Reading, scope: Frag) {
  r.http.wrote = true
  await rows(
    r,
    sql`update customer_payment_links set status = 'expired', updated_at = ${raw(NOW)}
      where status = 'pending' and expires_at is not null and expires_at < ${raw(NOW)} and business_id = ${r.bid}`
  )
  const user = r.http.user
  const links = await rows(
    r,
    sql`select l.*, c.name as customer_name, i.id as invoice_id, i.number as invoice_number, p.id as payment_id, p.number as payment_number
      from customer_payment_links l left join customers c on c.id = l.customer_id and c.deleted_at is null
        left join customer_invoices i on i.id = l.customer_invoice_id left join customer_payments p on p.id = l.customer_payment_id
      where l.business_id = ${r.bid} and l.status <> 'failed' and ${scope} order by l.id desc limit 50`
  )
  return {
    ready: await paymentLinksReady(r),
    can: P.may(user, 'paymentLink.create'),
    can_cancel: P.may(user, 'customerPayment.create') && P.allows(user, 'finance'),
    settings_url: P.allows(user, 'integrations') ? routeUrl('admin.integrations.paymob') : null,
    links: links.map(shape),
  }
}
