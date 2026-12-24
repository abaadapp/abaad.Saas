/** C14 — صفُّ المنتج كما تقرؤه شاشتا العرض والتعديل (Demo::productRows لصنفٍ واحد) */
import { categoryLabel } from './categories.js'
import type { Ctx } from '../../settings/http.js'
import { addonIdsFor, vatEnabled, vatRate } from '../../t5/product_view.js'
import { statusAt } from '../../t5/round.js'
import { all, exists, first, pool, type Row } from './db.js'
import { DISPLAY, imageUrl, THUMB } from './images.js'

const trim = (s: string | null) => (s ?? '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
const pick = (locale: string, ar: string | null, en: string | null) => (locale === 'en' && trim(en) !== '' ? en! : (ar ?? ''))
async function taxOf(bid: number, tax: string | null): Promise<number> {
  if (!(await vatEnabled(bid))) return 0
  return tax === null ? vatRate(bid) : Math.max(0, Math.min(100, Number(tax)))
}
export async function productRow(c: Ctx, p: Row) {
  const q = pool(c), { locale } = c
  const category = p.category_id === null ? null : await first(q, 'select name, name_en from categories where id = $1', [p.category_id])
  const variants = await all(q, 'select * from product_variants where business_id = $1 and product_id = $2 and active = true and deleted_at is null order by sort_order, id', [c.bid, p.id])
  const qty = Number(p.quantity)
  return {
    id: Number(p.id), name: p.name as string, name_en: p.name_en,
    label: pick(locale, p.name, p.name_en),
    cat: category?.name ?? '—',
    cat_label: category ? categoryLabel(locale, category.name, category.name_en) : '—',
    price: Number(p.price), cost: Number(p.cost), qty, sku: p.sku, barcode: p.barcode,
    image: p.image && p.image !== '0' ? imageUrl(p.image, DISPLAY) : '',
    thumb: imageUrl(p.image, THUMB),
    stock_status: statusAt(p.tracks_stock, qty, Number(p.alert_qty)),
    tracks_stock: p.tracks_stock, active: p.active, published: p.published, pos_enabled: p.pos_enabled,
    description_pos_enabled: p.description_pos_enabled, description_web_enabled: p.description_web_enabled,
    pos_description: p.description_pos_enabled && p.active && p.pos_enabled ? trim(pick(locale, p.description, p.description_en)) || null : null,
    alert: Number(p.alert_qty),
    tax: await taxOf(c.bid, p.tax),
    variants: variants.map((v) => ({ id: Number(v.id), name: v.name, label: pick(locale, v.name, v.name_en), price: Number(v.price), sku: v.sku, barcode: v.barcode })),
    addon_ids: await addonIdsFor(c.bid, Number(p.id)),
    has_recipe: await exists(q, 'select 1 from recipe_items where business_id = $1 and product_id = $2 limit 1', [c.bid, p.id]),
    discount: Number(p.discount),
  }
}
