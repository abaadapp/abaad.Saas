/** C9 — ما يختاره التاجر من منتجاته لصفحته: ProductList وNewArrivals وShelfOrder وRibbonPicks وRibbonUpsells، وقراءةُ StorePage */
import { strlen } from '../core/validation/php.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { Abort } from '../settings/http.js'
import { count, rows, type Settings } from './base.js'
import { K } from './constants.js'
import { at, decode, encode, idOf, intval, isArr, isInt, isList, isNumeric, refuse, str, tokens, trim, uniq, type PhpValue, type Shop, type Site } from './json.js'
import { cfg } from './storefront.js'
import type { Texts } from './ribbon_texts.js'

const P = K.StorePage, ID = /^[1-9]\d{0,18}$/
/** ‎StorePage::ids‎ — ما كان عددًا موجبًا، بلا تكرار، حتى السقف */
export const ids = (raw: string | null | undefined, max: number): number[] => uniq(trim(raw ?? '').split(',').map((s) => { const m = /^[ \t\n\r\v\f]*([+-]?\d+)/.exec(s); return m ? intval(m[1]) : 0 }).filter((n) => n > 0)).slice(0, max)
const shownCount = (bid: number, list: number[]) => count('select count(*) from products where business_id = $1 and deleted_at is null and active and published and id = any($2)', [bid, list])
/** ‎ProductList::validated‎ */
export async function chosen(c: Shop, key: string, raw: PhpValue, max: number, label: string): Promise<string> {
  const bad = () => refuse(c, key, c.t('قائمة «:label» غير صالحة — أعد اختيار المنتجات.', { label: c.t(label) }))
  if (isArr(raw)) bad()
  const list = tokens(str(raw))
  if (list.some((t) => !ID.test(t))) bad()
  const picked = uniq(list.map(intval))
  if (picked.length > max) refuse(c, key, c.t('اختر حتى :max منتجات فقط.', { max }))
  if (picked.length && (await shownCount(c.bid, picked)) !== picked.length) refuse(c, key, c.t('منتجٌ في «:label» غير متاح — اختر من منتجاتك المفعّلة والمنشورة.', { label: c.t(label) }))
  return picked.join(',')
}
/** ‎ProductList::pick‎: بترتيب المعرّفات لا بترتيب الرفّ */
export function pick<X extends { id: number }>(shown: X[], list: number[]): X[] { const by = new Map(shown.map((p) => [p.id, p])); return list.map((id) => by.get(id)).filter((p): p is X => p !== undefined) }
const gate = (key: string, bid: number) => { if (!cfg.has(key, bid)) throw new Abort(403) }

// ───── وصل حديثًا ─────
const ARRIVALS = 'ribbon_curated_new_arrivals_businesses'
export const modeOf = (raw: string | undefined): string => (raw === P.NEW_MANUAL ? P.NEW_MANUAL : P.NEW_AUTO)
export const arrivalsAllowed = (bid: number) => cfg.has(ARRIVALS, bid)
export function newArrivals<X extends { id: number }>({ bid, site }: Site, shown: X[]): X[] {
  const automatic = [...shown].sort((a, b) => b.id - a.id).slice(0, P.NEW_ARRIVALS)
  if (!arrivalsAllowed(bid) || modeOf(site.store_new_arrivals_mode) !== P.NEW_MANUAL) return automatic
  const mine = pick(shown, ids(site.store_new_arrivals, P.NEW_ARRIVALS))
  return mine.length ? mine : automatic
}
export async function arrivalsValidated(c: Shop, request: LaravelRequest, current: Settings): Promise<Settings> {
  gate(ARRIVALS, c.bid)
  const M = 'store_new_arrivals_mode', L = 'store_new_arrivals', out: Settings = {}
  if (request.all.has(M)) {
    const mode = str(request.input(M))
    if (mode !== P.NEW_AUTO && mode !== P.NEW_MANUAL) refuse(c, M, c.t('اختر طريقة العرض: تلقائي أو اختيار يدوي.'))
    out[M] = mode
  }
  const mode = out[M] ?? modeOf(current[M])
  let picked: number[]
  if (request.all.has(L)) {
    const list = tokens(str(request.input(L)))
    if (list.some((t) => !ID.test(t))) refuse(c, L, c.t('قائمة «وصل حديثًا» غير صالحة — أعد اختيار المنتجات.'))
    picked = uniq(list.map(intval))
    if (picked.length > P.NEW_ARRIVALS) refuse(c, L, c.t('اختر حتى :max منتجات فقط.', { max: P.NEW_ARRIVALS }))
    if (picked.length && (await shownCount(c.bid, picked)) !== picked.length) refuse(c, L, c.t('منتجٌ في «وصل حديثًا» غير متاح — اختر من منتجاتك المفعّلة والمنشورة.'))
    out[L] = picked.join(',')
  } else picked = ids(current[L], P.NEW_ARRIVALS)
  if (mode === P.NEW_MANUAL && !picked.length) refuse(c, L, c.t('اختر منتجًا واحدًا على الأقل أو ارجع إلى الترتيب التلقائي.'))
  return out
}

// ───── ترتيبُ الرفّ ─────
const SH = K.ShelfOrder, SHELF = 'ribbon_shelf_order_businesses'
export const shelfAllowed = (bid: number) => cfg.has(SHELF, bid)
export type Order = { all: number[]; categories: Record<number, number[]> }
const readIds = (raw: PhpValue): number[] => (isArr(raw) ? uniq(raw.values().filter((v) => isInt(v) || (typeof v === 'string' && /^\d+$/.test(v))).map((v) => idOf(v)).filter((n) => n > 0)).slice(0, SH.MAX) : [])
export function shelfFrom(raw: string): Order {
  const data = decode(raw), cats = at(data, SH.CATEGORIES), categories: Order['categories'] = {}
  if (isArr(cats)) for (const [id, list] of cats.entries()) { const n = isNumeric(id) ? Math.trunc(Number(id)) : 0, clean = readIds(list); if (n > 0 && clean.length) categories[n] = clean }
  return { all: readIds(at(data, SH.ALL)), categories }
}
export function sortShelf<X extends { id: number }>({ bid, site }: Site, products: X[], category: number): X[] {
  if (!shelfAllowed(bid)) return products
  const order = shelfFrom(site[SH.KEY]), list = category > 0 ? (order.categories[category] ?? []) : order.all
  if (!list.length) return products
  const rank = new Map(list.map((id, i) => [id, i]))
  const key = (p: X) => rank.get(p.id) ?? list.length + p.id
  return [...products].sort((a, b) => key(a) - key(b))
}
export async function shelfValidated(c: Shop, raw: PhpValue): Promise<string> {
  gate(SHELF, c.bid)
  if (raw === null || raw === '') return ''
  const fail = (): never => refuse(c, SH.KEY, c.t('تعذّرت قراءة ترتيب المنتجات — أعد ترتيبها.'))
  const strict = (v: PhpValue): number[] => { if (!isList(v) || v.size > SH.MAX || v.values().some((x) => !isInt(x) || Number(x) <= 0)) return fail(); return uniq(v.values().map(Number)) }
  if (typeof raw !== 'string' || strlen(raw) > SH.RAW_MAX) return fail()
  const data = decode(raw), cats = at(data, SH.CATEGORIES), everything = at(data, SH.ALL)
  if (!isArr(data) || (data.size && data.isList()) || (everything !== null && !isArr(everything)) || (cats !== null && !isArr(cats))) return fail()
  const all = everything === null ? [] : strict(everything), lists = new Map<number, number[]>()
  if (isArr(cats)) for (const [id, list] of cats.entries()) { if (!isNumeric(id) || Math.trunc(Number(id)) <= 0 || !isArr(list)) fail(); lists.set(Math.trunc(Number(id)), strict(list)) }
  const mine = new Map((await rows('select id, category_id from products where business_id = $1 and deleted_at is null and id = any($2)', [c.bid, uniq([...all, ...[...lists.values()].flat()])])).map((p) => [p.id, p.category_id]))
  const kept = all.filter((id) => mine.has(id)), categories: Record<string, number[]> = {}
  for (const [category, list] of [...lists].sort((a, b) => a[0] - b[0])) { const l = list.filter((id) => mine.has(id) && Number(mine.get(id) ?? 0) === category); if (l.length) categories[category] = l }
  const out = { ...(kept.length ? { [SH.ALL]: kept } : {}), ...(Object.keys(categories).length ? { [SH.CATEGORIES]: categories } : {}) }
  return Object.keys(out).length ? encode(out) : ''
}

// ───── اختيارات RIBBON و«أضف مع طلبك» ─────
const PICKS = 'ribbon_picks_businesses'
export const picksAllowed = (bid: number) => cfg.has(PICKS, bid)
export const picks = <X extends { id: number }>({ bid, site }: Site, shown: X[]): X[] => (picksAllowed(bid) ? pick(shown, ids(site.store_picks, K.RibbonPicks.MAX)) : [])
export const picksTitle = ({ site }: Site, lang: string, t: Texts): string => { const s = trim(site[lang === 'en' ? 'store_picks_title_en' : 'store_picks_title']); return s !== '' ? s : t.picksTitle }
export async function picksValidated(c: Shop, request: LaravelRequest): Promise<Settings> {
  gate(PICKS, c.bid)
  return request.all.has('store_picks') ? { store_picks: await chosen(c, 'store_picks', request.input('store_picks'), K.RibbonPicks.MAX, 'اختيارات RIBBON') } : {}
}
export function upsellSettings(bid: number): { category: string; limit: number } | null { const r = (K.storefront.ribbon_product_upsells as any)[bid]; return r && r.category && r.limit > 0 ? r : null }
export const upsellIds = ({ bid, site }: Site): number[] => { const s = upsellSettings(bid); return s ? ids(site[K.RibbonUpsells.KEY], s.limit) : [] }
export async function upsellsValidated(c: Shop, request: LaravelRequest): Promise<string> {
  const s = upsellSettings(c.bid), key = K.RibbonUpsells.KEY as string
  if (!s) throw new Abort(403)
  return chosen(c, key, request.input(key), s.limit, 'أضف مع طلبك')
}

// ───── StorePage ─────
const known = (bid: number): string[] => (picksAllowed(bid) ? P.SECTIONS : P.DEFAULT_ORDER)
export function orderFrom(bid: number, raw: string): string[] { const picked = uniq(trim(raw).split(',').map(trim).filter((s) => known(bid).includes(s))); return picked.length ? picked : P.DEFAULT_ORDER }
export const order = ({ bid, site }: Site) => orderFrom(bid, site.store_sections)
export type LayoutItem = { key: string; on: boolean }
/** ترتيبُ المسودة ومعه المخفيُّ في موضعه */
export function draftLayout(bid: number, raw: string): LayoutItem[] {
  const shown = orderFrom(bid, raw), out = new Map<string, LayoutItem>(), place = (key: string, on: boolean) => { if (!out.has(key)) out.set(key, { key, on }) }
  for (const token of raw.split(',').map(trim)) {
    const hidden = token.startsWith(P.HIDDEN), key = hidden ? token.slice(P.HIDDEN.length) : token
    if (!hidden && shown.includes(key)) place(key, true)
    else if (hidden && known(bid).includes(key) && !shown.includes(key)) place(key, false)
  }
  for (const key of shown) place(key, true)
  for (const key of known(bid)) place(key, false)
  return [...out.values()]
}
export const layoutTokens = (layout: LayoutItem[]) => layout.map((s) => (s.on ? '' : P.HIDDEN) + s.key)
const said = (s: string | undefined): string | null => { const v = trim(s ?? ''); return v === '' ? null : v }
const sfx = (lang: string) => (lang === 'en' ? '_en' : '')
export const heroTitle = ({ site }: Site, lang: string, t: Texts) => (lang === 'en' ? said(site.store_hero_title_en) : (said(site.store_hero_title) ?? said(site.store_headline))) ?? t.heroTitle
export const heroSub = ({ site }: Site, lang: string, t: Texts) => said(site[`store_hero_sub${sfx(lang)}`]) ?? t.heroSub
export const about = ({ site }: Site, lang = 'ar') => trim(site[`store_about${sfx(lang)}`])
export const heroImage = ({ site }: Site) => said(site.store_hero_image)
export const bannerImage = ({ site }: Site) => said(site.store_banner_image)
export const tagline = ({ site }: Site, lang = 'ar') => said(site[`store_tagline${sfx(lang)}`])
export const hours = ({ site }: Site, lang = 'ar') => trim(site[`store_hours${sfx(lang)}`])
export function block({ site }: Site, lang = 'ar') {
  const s = sfx(lang), title = said(site[`store_block_title${s}`]), body = said(site[`store_block_text${s}`])
  if (site.store_block_on !== '1' || title === null || body === null) return null
  const cta = said(site[`store_block_cta${s}`]), href = said(site.store_block_href), both = cta !== null && href !== null
  return { title, text: body, image: said(site.store_block_image), cta: both ? cta : null, href: both ? href : null }
}
export const featured = ({ site }: Site) => ids(site.store_featured, P.MAX_FEATURED)
