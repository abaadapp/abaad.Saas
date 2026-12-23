/** C9 — وثيقةُ الموقع كما تُرسم: Preview (أصنافُها وفئاتُها وتقييماتُها وعلامتُها) وPublished (ما يراه الزائر) */
import { trans } from '../core/validation/translator.js'
import { limitChars } from '../settings/activity.js'
import type { Ctx } from '../settings/http.js'
import { statusOf } from '../reports/seasons.js'
import { appNow } from '../reports/context.js'
import { baseCurrency } from '../reports/money.js'
import { roundN } from '../t5/round.js'
import { db } from '../t4/env.js'
import { falsy, iso, nowText, rows, value, type Row } from './base.js'
import { absolute, availability, catName, describe, imageUrl, lighter, otherName, productName, SHOWN, srcset } from './catalog.js'
import { K } from './constants.js'
import { resolve as hostOwner } from './domains.js'
import { trim } from './json.js'
import { identity } from './merchant_data.js'
import * as W from './site_builder.js'
import * as S from './site_schema.js'

const P = K.SitePreview, R = K.Review
type T = Ctx['t']
/** لغةُ الموقع من إعداد المتجر لا من لغة من يعاين */
export async function siteLocale(bid: number): Promise<string> { const v = await value(`select value from settings where business_id = $1 and key = 'locale' limit 1`, [bid]); return v === 'en' || v === 'ar' ? v : 'ar' }
/** ‎Demo::currencyFor‎ */
export async function currencyFor(bid: number) { const c = await baseCurrency({ db, bid, locale: 'ar', user: null, now: appNow(), cap: null }); return { code: c.code, symbol: c.symbol, rate: c.rate, is_base: c.is_base, decimals: c.decimals, before: c.before } }

const COLUMNS = 'id, name, name_en, description, description_en, description_web_enabled, price, discount, image, category_id'
const photo = (p: Row, side: number) => ((p.image ?? '').includes('picsum.photos') ? null : absolute(imageUrl(p.image, side)))
function product(p: Row, lang: string) {
  const price = roundN(Number(p.price ?? 0), 3), discount = roundN(Number(p.discount ?? 0), 2), image = photo(p, K.ImageVariants.DISPLAY)
  return {
    id: p.id, name: productName(p, lang), other_name: otherName(p, lang), excerpt: limitChars(describe(p, lang), 120), price, was: discount > 0 ? price : null, final: discount > 0 ? roundN(price * (1 - discount / 100), 3) : price,
    image, thumb: photo(p, K.ImageVariants.THUMB), srcset: image === null ? null : srcset(p.image, (u) => absolute(u) ?? ''), category_id: p.category_id,
  }
}
type Card = ReturnType<typeof product>
async function onShelf(bid: number, list: Row[], lang: string): Promise<Card[]> { const have = await availability(bid, list.map((p) => p.id)); return list.filter((p) => have.has(p.id)).map((p) => product(p, lang)) }
const products = async (bid: number, limit: number, lang: string) => onShelf(bid, await rows(`select ${COLUMNS} from products where business_id = $1 and ${SHOWN} order by id desc limit ${Math.max(limit, P.MAX)}`, [bid]), lang)
async function bestSellers(bid: number, limit: number, days: number, lang: string): Promise<Card[]> {
  const ids = (await rows(
    `select product_id from order_items i where exists (select 1 from orders o where o.id = i.order_id and o.business_id = $1 and o.is_held = false and o.status <> $2 and o.ordered_at >= $3) and product_id is not null group by product_id order by sum(quantity) desc, product_id limit ${limit}`,
    [bid, K.Order.CANCELLED, nowText(-Math.max(7, days) * 86400)]
  )).map((r) => r.product_id)
  if (!ids.length) return []
  const by = new Map((await onShelf(bid, await rows(`select ${COLUMNS} from products where business_id = $1 and ${SHOWN} and id = any($2)`, [bid, ids]), lang)).map((p) => [p.id, p]))
  return ids.map((id) => by.get(id)).filter((p): p is Card => p !== undefined)
}
async function categories(bid: number, limit: number, lang: string) {
  const list = await rows(`select id, name, name_en, icon, color from categories where business_id = $1 order by name limit ${Math.max(limit, P.MAX)}`, [bid]), covers = new Map<number, string>()
  for (const p of list.length ? await rows(`select id, category_id, image from products where business_id = $1 and category_id = any($2) and ${SHOWN} and image is not null and image <> '' order by id desc limit 300`, [bid, list.map((c) => c.id)]) : []) {
    if (covers.has(p.category_id)) continue
    const url = photo(p, K.ImageVariants.THUMB)
    if (url !== null) covers.set(p.category_id, url)
  }
  return list.map((c) => ({ id: c.id, name: catName(c, lang), icon: c.icon, color: c.color, image: covers.get(c.id) ?? null }))
}
const reviews = async (t: T, bid: number, limit: number) =>
  (await rows(`select r.author_name, r.rating, r.comment, c.name as customer from reviews r left join customers c on c.id = r.customer_id and c.deleted_at is null where r.business_id = $1 and r.status = '${R.PUBLISHED}' and r.comment is not null and r.comment <> '' and r.type = '${R.TYPE_ORDER}' order by r.id desc limit ${Math.max(limit, P.MAX)}`, [bid]))
    .map((r) => ({ author: !falsy(r.customer) ? r.customer : !falsy(r.author_name) ? r.author_name : t('زائر'), rating: r.rating, comment: limitChars(r.comment, 300) }))

const int = (v: unknown, dflt: number) => (v === null || v === undefined ? dflt : Math.trunc(Number(v)) || 0)
const limitOf = (s: Row) => Math.min(s.type === 'product_catalog' ? P.CATALOG_MAX : P.MAX, Math.max(1, int(s.data?.limit, 8)))
function images(type: string, given: Row): Row {
  const { flat, lists } = S.imageFields(type), data: Row = { ...given }, abs = (v: unknown) => absolute(lighter(String(v))) ?? ''
  for (const k of flat) if (data[k] != null) data[k] = abs(data[k])
  for (const [k, subs] of Object.entries(lists)) if (S.isArray(data[k])) data[k] = Object.values(data[k]).map((r: any) => (S.isArray(r) ? { ...r, ...Object.fromEntries(subs.filter((s) => r[s] != null).map((s) => [s, abs(r[s])])) } : r))
  return S.php(data)
}
const seoUrls = (seo: Row | null | undefined) => (seo == null || seo.image == null ? (seo ?? null) : { ...seo, image: absolute(String(seo.image)) ?? '' })
export async function brand(bid: number, doc: Row, lang?: string) {
  const l = lang ?? (await siteLocale(bid)), i = await identity(bid), social: Record<string, string> = {}
  for (const p of (doc.pages ?? []) as Row[]) for (const s of (p.sections ?? []) as Row[]) if (s.type === 'social' && s.visible !== false) for (const a of Object.values((s.data?.accounts ?? {}) as Row)) social[String(a.network ?? '')] = String(a.value ?? '')
  if (i.instagram !== '' && social.instagram === undefined) social.instagram = i.instagram
  return {
    name: doc.name ?? i.name, logo: absolute(i.logo), tagline: i.tagline, phone: i.phone, email: i.email, address: i.address, whatsapp: i.whatsapp,
    social: Object.entries(social).filter(([n, v]) => v !== '' && Object.hasOwn(S.NETWORKS, n)).map(([network, v]) => ({ network, value: v, url: S.NETWORKS[network].base + v, label: trans(l, S.NETWORKS[network].label) })),
    payments: (await paymentMethods(bid)).map((m) => trans(l, m)),
  }
}
/** ‎PaymentMethods::enabledFor‎ */
export async function paymentMethods(bid: number): Promise<string[]> {
  const keys = K.PaymentMethods.KEYS as Record<string, string>, set = new Map((await rows('select key, value from settings where business_id = $1 and key = any($2)', [bid, Object.values(keys)])).map((r) => [r.key, r.value]))
  const on = Object.entries(keys).filter(([, key]) => (set.get(key) ?? '1') !== '0').map(([label]) => label)
  return on.length ? on : [K.PaymentMethods.CASH]
}
/** مواسمُ الموقع السارية اليوم */
export async function seasons(bid: number): Promise<{ id: number; name: string; product_ids: number[] }[]> {
  const today = nowText().slice(0, 10), c = { db, bid, locale: 'ar' as const, user: null, now: appNow(), cap: null }
  const live = (await rows('select * from seasons where business_id = $1 and active = true and (repeats = true or (starts_at::date <= $2 and ends_at::date >= $2)) and show_on_website = true order by starts_at, id', [bid, today])).filter((s) => statusOf(c, s) === 'active')
  const out = []
  for (const s of live) out.push({ id: s.id, name: s.name, product_ids: (await rows('select p.id from products p join season_product x on x.product_id = p.id where x.season_id = $1 and p.deleted_at is null', [s.id])).map((p) => p.id) })
  return out
}
async function withSeasons(t: T, doc: Row, bid: number, lang: string): Promise<void> {
  if (!doc.pages.length) return
  const sections = []
  for (const s of await seasons(bid)) {
    if (!s.product_ids.length) continue
    const items = await onShelf(bid, await rows(`select ${COLUMNS} from products where business_id = $1 and ${SHOWN} and id = any($2) order by id desc limit ${P.CATALOG_MAX}`, [bid, s.product_ids]), lang)
    if (items.length) sections.push({ id: `season-${s.id}`, type: 'featured_products', visible: true, data: { title: s.name, eyebrow: t('منتجات مختارة لهذا الموسم'), layout: 'auto', product_ids: items.map((p) => p.id), limit: items.length, columns: '4' }, items })
  }
  const home = doc.pages[0]
  if (sections.length) home.sections = [...home.sections.slice(0, 1), ...sections, ...home.sections.slice(1)]
}
export async function resolve(t: T, snapshot: Row, bid: number): Promise<Row> {
  const doc = W.upgrade(snapshot), lang = await siteLocale(bid), need = { products: 0, categories: 0, reviews: 0, best: 0, days: 90 }
  for (const p of doc.pages) for (const s of p.sections) {
    if (s.visible === false) continue
    const n = limitOf(s)
    if (s.type === 'product_catalog') need.products = Math.max(need.products, n)
    else if (s.type === 'featured_products' || s.type === 'latest_products') need.products = Math.max(need.products, n + Object.keys(s.data?.product_ids ?? {}).length)
    else if (s.type === 'best_sellers') { need.best = Math.max(need.best, n); need.days = Math.max(need.days, int(s.data?.days, 90)) }
    else if (s.type === 'categories') need.categories = Math.max(need.categories, n)
    else if (s.type === 'testimonials') need.reviews = Math.max(need.reviews, n)
  }
  const bag = {
    products: need.products ? await products(bid, need.products, lang) : [], categories: need.categories ? await categories(bid, need.categories, lang) : [],
    reviews: need.reviews ? await reviews(t, bid, need.reviews) : [], best: need.best ? await bestSellers(bid, need.best, need.days, lang) : [],
  }
  const items = (s: Row): any[] | null => {
    const n = limitOf(s), ids = Object.values((s.data?.product_ids ?? {}) as Row)
    switch (s.type) {
      case 'featured_products': return ids.length ? ids.map((id) => bag.products.find((p) => p.id === Number(id))).filter(Boolean).slice(0, n) : bag.products.slice(0, n)
      case 'product_catalog': case 'latest_products': return bag.products.slice(0, n)
      case 'best_sellers': return bag.best.slice(0, n)
      case 'categories': return bag.categories.slice(0, n)
      case 'testimonials': return bag.reviews.filter((r) => r.rating >= int(s.data?.min_rating, 4)).slice(0, n)
      default: return null
    }
  }
  doc.pages = doc.pages.map((p: Row) => ({ ...p, sections: p.sections.map((s: Row) => ({ ...s, items: items(s), data: images(s.type, s.data ?? {}) })) }))
  await withSeasons(t, doc, bid, lang)
  doc.globals = doc.globals.map((s: Row) => ({ ...s, data: images(s.type, s.data ?? {}) }))
  doc.pages = doc.pages.map((p: Row) => ({ ...p, seo: seoUrls(p.seo) }))
  return { ...doc, seo: seoUrls(doc.seo), data: bag, brand: await brand(bid, doc, lang), currency: await currencyFor(bid), locale: lang, dir: lang === 'en' ? 'ltr' : 'rtl', commerce: await W.commerceFor(doc.goal, bid) }
}
export const document = async (t: T, w: W.Site) => resolve(t, await W.compile(w), w.business_id)

// ───── Published ─────
const PB = K.SitePublished
export async function published(t: T, bid: number): Promise<Row> {
  const w = await W.siteOf(bid), v = w && (await W.publishedVersion(w))
  if (!w || !v) return { state: PB.NOT_PUBLISHED }
  if (w.maintenance)
    return { state: PB.MAINTENANCE, business_id: bid, maintenance: true, name: w.name, message: falsy(w.maintenance_message) ? 'نعود قريبًا' : w.maintenance_message, tokens: W.tokens(w), brand: await brand(bid, { name: w.name }), locale: 'ar', dir: 'rtl' }
  const payload = S.isArray(v.payload) ? { ...v.payload } : {}
  if (W.seoIsLive(w)) payload.seo = W.seo(w)
  return { state: PB.OK, business_id: bid, published_at: iso(v.published_at), version: v.number, site: visible(await resolve(t, payload, bid)) }
}
export async function publishedFor(t: T, host: string): Promise<Row> { const bid = await hostOwner(host); return bid ? published(t, bid) : { state: PB.NOT_FOUND } }
/** ما أخفاه التاجر لا يصل المتصفّح */
export const visible = (doc: Row): Row => ({
  ...doc, globals: doc.globals.filter((s: Row) => s.visible !== false),
  pages: doc.pages.map((p: Row) => ({ ...p, sections: p.sections.filter((s: Row) => s.visible !== false) })).filter((p: Row) => String(p.status ?? 'published') === 'published'),
})
export function pageAt(site: Row, path: string | null): Row | null {
  const pages: Row[] = S.isArray(site.pages) ? Object.values(site.pages) : []
  if (path === null || path === '' || path === '/') return pages.find((p) => p.is_home === true) ?? pages[0] ?? null
  const slug = (s: string) => `/${s.replace(/^\/+|\/+$/g, '')}`
  return pages.find((p) => slug(String(p.slug ?? '')) === slug(path)) ?? null
}
export function canonicalFor(root: string | null, page: Row | null): string | null {
  if (root === null) return null
  const slug = `/${String(page?.slug ?? '/').replace(/^\/+|\/+$/g, '')}`
  return slug === '/' ? root : root.replace(/\/+$/, '') + slug
}
export function head(t: T, site: Row, page: Row | null = null) {
  const seo: Row = S.isArray(site.seo) ? { ...site.seo } : {}, own: Row = S.isArray(page?.seo) ? page!.seo : {}
  for (const f of ['title', 'description', 'image']) if (trim(String(own[f] ?? '')) !== '') seo[f] = own[f]
  if (Object.hasOwn(own, 'index')) seo.index = own.index
  const name = trim(String(site.name ?? '')), image = trim(String(seo.image ?? '')), title = trim(String(seo.title ?? ''))
  return { title: !falsy(title) ? title : falsy(name) ? t('متجر') : name, description: trim(String(seo.description ?? '')), image: image !== '' ? image : null, robots: (seo.index ?? true) ? 'index, follow' : 'noindex, nofollow' }
}
/** نصوصُ الأقسام الظاهرة: لمن يقرأ الصفحةَ بلا متصفّح */
export function outline(site: Row, onlyPage: Row | null = null): string[] {
  const out: string[] = []
  const texts = (s: Row) => { if (s.visible === false) return; for (const [k, f] of S.textFields(String(s.type ?? ''))) if (f) { const v = trim(String(s.data?.[k] ?? '')); if (v !== '') out.push(v) } }
  for (const p of onlyPage !== null ? [onlyPage] : S.isArray(site.pages) ? (Object.values(site.pages) as Row[]) : []) if (String(p.status ?? 'published') === 'published') for (const s of Object.values((p.sections ?? {}) as Row)) texts(s)
  for (const s of Object.values((site.globals ?? {}) as Row)) if (S.isArray(s)) texts(s)
  return [...new Set(out)]
}
export function rebase(site: any, base: string): any {
  if (base === '') return site
  const walk = (v: any): any => (Array.isArray(v) ? v.map(walk) : S.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && (k === 'href' || k.endsWith('_href')) ? rebased(x, base) : walk(x)])) : v)
  return walk(site)
}
const rebased = (href: string, base: string) => (href === '' || !href.startsWith('/') || href.startsWith('//') ? href : href === '/' ? base : base + href)
