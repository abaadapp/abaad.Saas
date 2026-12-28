/** C9 — app/Support/Website/MerchantData.php: هويّةُ المتجر كما يقولها موقعُه، وما عنده يُعرض */
import { trim } from '../core/validation/php.js'
import { avatarUrl } from '../settings/http.js'
import { falsy, group, row, type Settings } from './base.js'
import { K } from './constants.js'
import { setIdentity } from './store_parts.js'

export type Identity = { name: string; logo: string; tagline: string; about: string; phone: string; email: string; address: string; city: string; whatsapp: string; instagram: string }
export async function identity(bid: number, given?: Settings): Promise<Identity> {
  const b = await row('select name, logo, phone, email, address, city from businesses where id = $1', [bid]), site = given ?? (await group(bid, 'website')), wa = trim(site.store_whatsapp)
  return {
    name: b?.name ?? '', logo: avatarUrl(b?.logo ?? null) /* ‎Business::getLogoAttribute‎: المرفوعُ رابطٌ لا مسار */, tagline: trim(site.store_headline), about: trim(site.store_about), phone: b?.phone ?? '', email: b?.email ?? '',
    address: trim([b?.address, b?.city].filter((v) => !falsy(v)).join('، ')), city: b?.city ?? '', whatsapp: falsy(wa) ? (b?.phone ?? '') : wa, instagram: trim(site.store_instagram).replace(/^@+/, ''),
  }
}
setIdentity(identity)
const has = async (sql: string, bid: number) => (await row(`${sql} limit 1`, [bid])) !== null
export const available = async (bid: number) => ({
  products: await has('select 1 from products where business_id = $1 and deleted_at is null and active', bid),
  categories: await has('select 1 from categories where business_id = $1', bid),
  reviews: await has(`select 1 from reviews where business_id = $1 and status = 'منشور' and comment is not null and comment <> '' and type = '${K.Review.TYPE_ORDER}'`, bid),
  sales: await has(`select 1 from order_items i join orders o on o.id = i.order_id where o.business_id = $1 and o.is_held = false and o.status <> '${K.Order.CANCELLED}' and i.product_id is not null`, bid),
})
