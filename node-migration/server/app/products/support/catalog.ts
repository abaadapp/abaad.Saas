/** C14 — ما تقرؤه الشاشات عن الإضافات وتركيب المنتج: CatalogQuickAddController::addonPayload، وProductAddons، وBoutiquePartsController::parts */
import type { Queryable } from '../../settings/business.js'
import { lexicon } from '../../reports/lexicon.js'
import { roundN } from '../../t5/round.js'
import { all, type Row } from './db.js'

export const SCOPE_ALL = 'all', SCOPE_SELECTED = 'selected'
const trimmed = (v: unknown) => String(v ?? '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')

/** Lexicon::fill — الاسمُ الإنجليزيّ يُملأ متى تُرجم الاسمُ كلُّه؛ والمفتاحُ الجديد في آخر البيانات */
export function fillEnglish<T extends Row>(data: T, source = 'name', target = 'name_en'): T {
  if (trimmed(data[target]) !== '') return data
  const english = lexicon(data[source] ?? null)
  return english === null ? data : { ...data, [target]: english }
}
export const scopeName = (a: Row): 'product' | 'selected' | 'all' =>
  a.product_id !== null ? 'product' : a.scope === SCOPE_SELECTED ? SCOPE_SELECTED : SCOPE_ALL
/** AddonStock::each */
export const addonEach = (a: Row): number =>
  !a.inventory_product_id ? 0 : a.inventory_quantity === null ? 1 : Math.max(0, Number(a.inventory_quantity))
export const boutiqueLabel = (locale: string, name: string | null, en: string | null) =>
  locale === 'en' && en !== null && en !== '' && en !== '0' ? en : name

/** CatalogQuickAddController::addonPayload */
export async function addonPayloads(q: Queryable, locale: string, addonIds: unknown[]): Promise<Row[]> {
  const rows = await all(
    q,
    `select a.*, ip.id as ip_id, ip.name as ip_name, ip.price as ip_price, ip.boutique_id as ip_boutique_id, bq.name as bq_name, bq.name_en as bq_name_en
       from addons a left join products ip on ip.id = a.inventory_product_id and ip.deleted_at is null
       left join boutiques bq on bq.id = ip.boutique_id where a.id = any($1::bigint[]) order by a.id`,
    [addonIds]
  )
  const links = await all(q, 'select addon_id, product_id from product_addons where addon_id = any($1::bigint[]) order by sort_order', [addonIds])
  return rows.map((a) => {
    const none = { stock_name: null, boutique_id: null, boutique_name: null, boutique_due: null }
    const source =
      a.ip_id === null
        ? { source: 'shop', ...none }
        : a.ip_boutique_id === null
          ? { source: 'stock', ...none, stock_name: a.ip_name }
          : {
              source: 'boutique',
              stock_name: a.ip_name,
              boutique_id: Number(a.ip_boutique_id),
              boutique_name: boutiqueLabel(locale, a.bq_name, a.bq_name_en),
              boutique_due: roundN(Number(a.ip_price) * addonEach(a), 3),
            }
    return {
      value: Number(a.id),
      label: a.name,
      name_en: a.name_en,
      price: Number(a.price),
      active: Boolean(a.active),
      pos_enabled: a.pos_enabled ?? true,
      web_enabled: a.web_enabled ?? false,
      private: a.product_id !== null,
      product_id: a.product_id === null ? null : Number(a.product_id),
      scope: scopeName(a),
      inventory_product_id: a.inventory_product_id === null ? null : Number(a.inventory_product_id),
      inventory_quantity: a.inventory_product_id ? addonEach(a) : null,
      ...source,
      product_ids:
        scopeName(a) === SCOPE_SELECTED
          ? links.filter((l) => Number(l.addon_id) === Number(a.id)).map((l) => Number(l.product_id))
          : [],
    }
  })
}
export const addonPayload = async (q: Queryable, locale: string, id: unknown) =>
  (await addonPayloads(q, locale, [id]))[0]
