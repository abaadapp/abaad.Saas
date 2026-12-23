/** C11 — ‎Demo::products()‎ بلا فرعٍ ولا مرشّح: ما تختار منه شاشةُ أمر الشراء */
import { existsSync } from 'node:fs'
import { diskPath, SIDES } from '../console/support/files.js'
import { statusAt } from '../t5/round.js'
import { addonIdsFor, catLabel } from '../t5/product_view.js'
import { ln } from '../t5/shared.js'
import { int, num, phpTrim, type Row, type Tx } from './ctx.js'
import { vatEnabled, vatRate } from './support/settings.js'

const DISPLAY = 0
const THUMB = 640
/** ImageVariants::url */
export function imageUrl(raw: string | null, side: number): string {
  if (raw === null || raw.trim() === '') return ''
  return raw.startsWith('http') ? raw : `/storage/${chosen(raw, side)}`
}
function chosen(raw: string, side: number): string {
  const full = SIDES[raw.split('/').filter(Boolean)[0]]
  if (full === undefined || raw.endsWith(`.w${THUMB}.webp`)) return raw
  const base = raw.replace(/(\.w\d+\.webp)+$/, '')
  const at = (n: number) => `${base}.w${n}.webp`
  const wanted = side === THUMB ? [at(THUMB), at(1280), at(full)] : [at(full)]
  return wanted.find((c) => c === raw || existsSync(diskPath('public', c))) ?? raw
}
const describe = (p: Row, locale: string): string | null => {
  if (!p.description_pos_enabled || !p.active || !(p.pos_enabled ?? true)) return null
  const en = phpTrim(p.description_en)
  return (locale === 'en' && en !== '' ? en : phpTrim(p.description)) || null
}

export async function productRows(x: Tx) {
  const l = x.locale
  const rows = await x.q(
    `select p.*, c.name as category_name, c.name_en as category_name_en, c.id as own_category, exists (select 1 from recipe_items r where r.business_id = p.business_id and r.product_id = p.id) as has_recipe
       from products p left join categories c on c.id = p.category_id where p.business_id = $1 and p.deleted_at is null order by p.id asc`,
    [x.bid]
  )
  const variants = await x.q('select * from product_variants where business_id = $1 and active = true and deleted_at is null order by sort_order asc, id asc', [x.bid])
  const hasAddons = (await x.one('select 1 from addons where business_id = $1 limit 1', [x.bid])) !== null
  const taxed = await vatEnabled(x)
  const rate = await vatRate(x)
  const out = []
  for (const p of rows) {
    const quantity = int(p.quantity)
    out.push({
      id: p.id,
      name: p.name,
      name_en: p.name_en,
      label: ln(l, p.name, p.name_en),
      cat: p.category_name ?? '—',
      cat_label: p.own_category === null ? '—' : catLabel(l, p.category_name, p.category_name_en),
      price: num(p.price),
      cost: num(p.cost),
      qty: quantity,
      sku: p.sku,
      barcode: p.barcode,
      image: imageUrl(p.image === '0' ? null : p.image, DISPLAY),
      thumb: imageUrl(p.image, THUMB),
      stock_status: statusAt(p.tracks_stock ?? true, quantity, int(p.alert_qty)),
      tracks_stock: p.tracks_stock ?? true,
      active: Boolean(p.active),
      published: Boolean(p.published),
      pos_enabled: p.pos_enabled ?? true,
      description_pos_enabled: p.description_pos_enabled ?? false,
      description_web_enabled: p.description_web_enabled ?? true,
      pos_description: describe(p, l),
      alert: p.alert_qty,
      tax: taxed ? (p.tax === null ? rate : Math.max(0, Math.min(100, num(p.tax)))) : 0,
      variants: variants
        .filter((v) => Number(v.product_id) === Number(p.id))
        .map((v) => ({ id: v.id, name: v.name, label: ln(l, v.name, v.name_en), price: num(v.price), sku: v.sku, barcode: v.barcode })),
      addon_ids: hasAddons ? await addonIdsFor(x.bid, Number(p.id)) : [],
      has_recipe: p.has_recipe,
      discount: num(p.discount),
    })
  }
  return out
}
