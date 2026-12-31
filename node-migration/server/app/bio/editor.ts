/** صفحة الروابط — ما يحتاجه المحرّر: قوائمُه من تعريف الوثيقة نفسِه، وتصنيفاتُ المتجر، وبحثٌ في منتجاته */
import { laravelBase } from '../t4/env.js'
import { sellingPrice } from '../t5/round.js'
import { trans } from '../core/validation/translator.js'
import { format, type Currency } from '../console/support/money.js'
import { rows, type Row } from '../website/base.js'
import { availability, catName, productName } from '../website/catalog.js'
import { currencyFor } from '../website/site_preview.js'
import { DESIGNS } from './designs.js'
import { DAYS, defaults, FONTS_AR, FONTS_EN, ICONS, LANGUAGES, LINK_ICONS, LIMITS, STATES, NETWORKS, PARTS } from './document.js'
import { muscat } from './hours.js'
import { FONTS_AT, LOOK } from './theme.js'

export const choices = () => ({
  defaults: defaults(), looks: Object.entries(LOOK).map(([key, l]) => ({ key, ground: l.ground, card: l.card, accent: l.accent, ink: l.ink })),
  fonts: { ar: FONTS_AR, en: FONTS_EN, at: FONTS_AT }, designs: DESIGNS.map((d) => ({ key: d.key, name: d.name, kinds: d.kinds, look: d.look, header: d.header })), parts: PARTS, icons: ICONS, states: STATES, languages: LANGUAGES, linkIcons: LINK_ICONS, storage: `${laravelBase}/storage/`, networks: NETWORKS, days: DAYS, limits: LIMITS, today: muscat(new Date()).date, address: `${laravelBase.replace(/^https?:\/\//, '')}/l/`,
})
export const categories = async (bid: number, locale: string) =>
  (await rows('select id, name, name_en from categories where business_id = $1 order by name, id', [bid])).map((c) => ({ id: Number(c.id), name: catName(c, locale) }))

const FOUND = 30
/** ‎ids‎: ما اختاره التاجرُ بترتيبه، ومنه ما توقّف بعد اختياره. وبلا ‎ids‎ بحثٌ في ما يظهر للزبائن */
export async function products(bid: number, locale: string, q: string, ids: number[] | null) {
  const like = `%${q.trim().replace(/[\\%_]/g, '\\$&')}%`, columns = 'id, name, name_en, price, discount, (active and published and deleted_at is null) as shown, (select min(v.price) from product_variants v where v.product_id = p.id and v.business_id = p.business_id and v.active and v.deleted_at is null) as low'
  const list: Row[] = ids
    ? await rows(`select ${columns} from products p where business_id = $1 and id = any($2::bigint[])`, [bid, ids])
    : await rows(`select ${columns} from products p where business_id = $1 and deleted_at is null and active and published and (name ilike $2 or name_en ilike $2) order by name, id limit ${FOUND + 1}`, [bid, like])
  const have = await availability(bid, list.map((p) => Number(p.id))), currency = (await currencyFor(bid)) as unknown as Currency, x = { __: (s: string) => trans(locale, s) } as any
  const made = list.map((p) => ({ id: Number(p.id), name: productName(p, locale), price: format(x, p.low === null ? sellingPrice(Number(p.price ?? 0), Number(p.discount ?? 0)) : Number(p.low), currency), state: !p.shown ? 'off' : have.has(Number(p.id)) ? 'ok' : 'gone' }))
  return ids ? { items: ids.flatMap((id) => made.find((p) => p.id === id) ?? []), more: false } : { items: made.slice(0, FOUND), more: made.length > FOUND }
}
