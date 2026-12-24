/** C7 — لوحةُ روابط الدفع: ‎PaymentLinks::panel/expireDue/ready‎ (قراءةٌ وإنهاءُ ما فات أجلُه). وصفُّ الرابط نسخةٌ واحدة عند C6 ‏(invoices/link_row.ts) */
import { stamp } from '../../console/clock.js'
import { decrypt } from '../../console/laravel_queue.js'
import { LINK_FIELDS, LINK_JOINS, linkRow } from '../../invoices/link_row.js'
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

export async function links(f: F, status: string | null) {
  const { x, bid } = f
  await x.q(`update customer_payment_links set status = 'expired', updated_at = $2 where status = '${PENDING}' and expires_at is not null and expires_at < $2 and business_id = $1`, [bid, stamp()])
  const rows = await x.q(
    `select ${LINK_FIELDS} from (select * from customer_payment_links where business_id = $1 and status != '${FAILED}'${status === null ? '' : ' and status = $2'} order by id desc limit 300) l ${LINK_JOINS} order by l.id desc`,
    status === null ? [bid] : [bid, status]
  )
  return {
    ready: await ready(f),
    can: f.may(LINK_CREATE),
    can_cancel: f.may(PAYMENT_CREATE) && allows(f.c.user, 'finance'),
    settings_url: allows(f.c.user, 'integrations') ? routeUrl('admin.integrations.paymob') : null,
    links: rows.map(linkRow),
  }
}
