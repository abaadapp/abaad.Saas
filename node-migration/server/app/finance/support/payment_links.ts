/** C7 — لوحةُ روابط الدفع: ‎PaymentLinks::panel/row/expireDue/ready‎ (قراءةٌ وإنهاءُ ما فات أجلُه). الإنشاءُ والإلغاءُ يكلّمان Paymob فهما لعميله عند C6 */
import { num, type Row } from '../../console/ctx.js'
import { stamp } from '../../console/clock.js'
import { decrypt } from '../../console/laravel_queue.js'
import { allows } from '../../settings/permissions.js'
import { routeUrl } from '../../settings/http.js'
import type { F } from '../core.js'
import { LINK_CREATE, PAYMENT_CREATE } from '../constants.js'

const PENDING = 'pending'
const PAID = 'paid'
const FAILED = 'failed'
export const STATUSES = [PENDING, PAID, 'expired', 'cancelled', FAILED]
const filled = (v: unknown) => v !== null && String(v).trim() !== ''

/** PaymentLinks::ready — مفاتيحُ Paymob كلُّها محفوظةٌ والبابُ مفتوحٌ والبيئةُ مسمّاة */
async function ready(f: F): Promise<boolean> {
  const g = await f.x.one(`select * from payment_gateways where business_id = $1 and provider = 'paymob' limit 1`, [f.bid])
  if (!g || !g.active || !filled(g.public_key) || !filled(g.card_integration_id) || !['test', 'live'].includes(g.mode)) return false
  return [g.secret_key, g.hmac_secret, g.api_key].every((v) => v !== null && filled(decrypt(v)))
}
const minute = (v: string | null) => v?.slice(0, 16) ?? null
const some = (v: unknown) => v !== null && v !== undefined && Object.keys(v).length > 0

export async function links(f: F, status: string | null) {
  const { x, bid } = f
  await x.q(`update customer_payment_links set status = 'expired', updated_at = $2 where status = '${PENDING}' and expires_at is not null and expires_at < $2 and business_id = $1`, [bid, stamp()])
  const rows = await x.q(
    `select l.*, c.name as customer, i.number as invoice, p.number as payment from (select * from customer_payment_links where business_id = $1 and status != '${FAILED}'${status === null ? '' : ' and status = $2'} order by id desc limit 300) l
       left join customers c on c.id = l.customer_id left join customer_invoices i on i.id = l.customer_invoice_id left join customer_payments p on p.id = l.customer_payment_id order by l.id desc`,
    status === null ? [bid] : [bid, status]
  )
  return {
    ready: await ready(f),
    can: f.may(LINK_CREATE),
    can_cancel: f.may(PAYMENT_CREATE) && allows(f.c.user, 'finance'),
    settings_url: allows(f.c.user, 'integrations') ? routeUrl('admin.integrations.paymob') : null,
    links: rows.map(row),
  }
}
/** PaymentLinks::row */
function row(l: Row) {
  const meta: Row = (typeof l.meta === 'string' ? JSON.parse(l.meta) : l.meta) ?? {}
  return {
    id: l.id,
    reference: l.reference,
    customer: { id: l.customer_id, name: l.customer ?? '—' },
    invoice: l.customer_invoice_id === null ? null : { id: l.customer_invoice_id, number: l.invoice },
    description: l.description,
    amount: num(l.amount),
    currency: l.currency,
    status: l.status,
    is_live: l.is_live,
    url: l.status === PENDING || l.status === PAID ? l.short_url : null,
    created_at: minute(l.created_at),
    expires_at: minute(l.expires_at),
    paid_at: minute(l.paid_at),
    payment: l.customer_payment_id === null ? null : { id: l.customer_payment_id, number: l.payment },
    error: l.status === PAID ? null : l.error,
    // دفعةٌ ثانيةٌ على الرابط، أو استرجاعٌ أبلغت به Paymob، أو زيادةٌ على باقي الفاتورة
    review: some(meta.extra_transactions) || filled(meta.provider_refund ?? null) || some(meta.provider_refunds) || num(meta.excess ?? 0) > 0.0005,
  }
}
