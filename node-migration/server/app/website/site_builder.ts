/** C9 — الموقعُ المبنيّ: Builder وNav وPublication وPublisher، وقراءةُ صفوفه. ما يُكتب يمرّ بـContent::clean */
import type { PoolClient } from 'pg'
import { jsonEncode } from '../console/support/str.js'
import type { Queryable } from '../settings/business.js'
import type { Ctx } from '../settings/http.js'
import { limitChars } from '../settings/activity.js'
import { exec, falsy, group, insert, NOW, nowText, row, rows, save, transaction, value, type Row } from './base.js'
import { K } from './constants.js'
import { sync as syncDomains } from './domains.js'
import { trim } from './json.js'
import { available, identity, type Identity } from './merchant_data.js'
import * as S from './site_schema.js'

type T = Ctx['t']
const P = K.WebsitePage, N = K.SiteNav, SCHEMA = K.SitePublication.SCHEMA as number, MAX_ITEMS = K.SiteContent.MAX_ITEMS as number
const parse = (v: string | null) => (v === null ? null : JSON.parse(v))
const encode = (_k: string, v: unknown) => (v !== null && typeof v === 'object' ? jsonEncode(v) : v)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** حفظُ نموذجٍ فيه أعمدةُ JSON: ما لم يتبدّل لا يُكتب ولا يمسّ updated_at */
export function update(table: string, model: Row, changes: Row, on?: Queryable): Promise<Row> {
  const real = Object.fromEntries(Object.entries(changes).filter(([k, v]) => !(v !== null && typeof v === 'object' && same(v, model[k]))))
  return save(table, model, real, { on, encode })
}
const create = (table: string, data: Row, on?: Queryable) => insert(table, Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(k, v)])), on)

// ───── الصفوف ─────
export type Site = Row & { id: number; business_id: number }
export async function siteOf(bid: number, on?: Queryable): Promise<Site | null> {
  const w = await row('select * from websites where business_id = $1 limit 1', [bid], on)
  if (w) for (const k of ['theme', 'layout', 'seo']) w[k] = parse(w[k])
  return w as Site | null
}
const page = (p: Row) => ({ ...p, seo: parse(p.seo) }) as Row
const section = (s: Row) => ({ ...s, data: parse(s.data) }) as Row
export const pagesOf = async (w: Site, on?: Queryable) => (await rows('select * from website_pages where website_id = $1 order by position', [w.id], on)).map(page)
export const sectionsOf = async (w: Site, on?: Queryable) => (await rows('select * from website_sections where website_id = $1 order by position, id', [w.id], on)).map(section)
export const pageOf = async (w: Site, id: string) => { const p = await row('select * from website_pages where business_id = $1 and website_id = $2 and id = $3', [w.business_id, w.id, id]); return p && page(p) }
export const sectionOf = async (w: Site, id: string) => { const s = await row('select * from website_sections where business_id = $1 and website_id = $2 and id = $3', [w.business_id, w.id, id]); return s && section(s) }
export async function homePage(w: Site): Promise<Row | null> { const all = await pagesOf(w); return all.find((p) => p.is_home) ?? all[0] ?? null }
export const goal = (w: Site) => S.goalOf(w.goal)
export const tokens = (w: Site): Row => ({ ...S.normalizeLayout(w.layout ?? {}, S.templateLayout(w.template)), ...S.themeTokens(w.theme ?? S.templateTheme(w.template)) })
export const hasChanges = (w: Site) => !w.published_version_id || w.draft_revision !== w.published_revision
export const stateOf = (w: Site): string => (w.maintenance ? K.Website.MAINTENANCE : !w.published_version_id ? K.Website.DRAFT : hasChanges(w) ? K.Website.CHANGED : K.Website.PUBLISHED)
export const seoIsLive = (w: Site) => trim(String(w.seo?.saved_at ?? '')) !== ''
export async function touchDraft(w: Site, on?: Queryable): Promise<void> {
  await exec(`update websites set draft_revision = draft_revision + 1, draft_saved_at = $2, updated_at = ${NOW} where id = $1`, [w.id, nowText()], on)
}

// ───── Nav ─────
type Link = { label: string; href: string; type: string; page_id: number }
export function normalizeLinks(links: unknown, pages: Row[]): Link[] {
  const byId = new Map(pages.map((p) => [p.id, p])), bySlug = new Map(pages.map((p) => [p.slug, p])), out: Link[] = []
  for (const l of S.isArray(links) ? Object.values(links) : []) {
    if (!S.isArray(l)) continue
    const href = trim(String(l.href ?? '')), label = trim(String(l.label ?? '')), id = Math.trunc(Number(l.page_id ?? 0)) || 0, type = String(l.type ?? '')
    const p = byId.get(id) ?? (type === '' && href !== '' ? bySlug.get(href) : undefined)
    if (p) out.push({ label: label !== '' ? label : p.title, href: p.slug, type: N.PAGE, page_id: p.id })
    else if ((type === N.PAGE && id > 0) || (href === '' && label === '')) continue
    else out.push({ label, href, type: N.EXTERNAL, page_id: 0 })
  }
  return out
}
/** قائمتا الترويسة والتذييل تتبعان الصفحاتِ المنشورة، ويبقى فيهما ما كتبه التاجر بيده */
export async function syncMenu(w: Site, on?: Queryable): Promise<void> {
  const pages = (await pagesOf(w, on)).filter((p) => p.status === P.PUBLISHED), links = pages.map((p): Link => ({ label: p.title, href: p.slug, type: N.PAGE, page_id: p.id }))
  for (const slot of S.SLOTS) {
    const r = await row('select * from website_sections where website_id = $1 and slot = $2 limit 1', [w.id, slot], on)
    if (!r) continue
    const s = section(r), own = normalizeLinks(s.data?.links ?? [], pages).filter((l) => l.type !== N.PAGE)
    await update('website_sections', s, { data: S.clean(s.type, { ...s.data, links: [...links, ...own].slice(0, MAX_ITEMS) }, w.goal) }, on)
  }
}

// ───── Builder ─────
const seoOf = (t: T, i: Row) => {
  const name = i.name !== '' ? i.name : t('متجري')
  return { title: name, description: limitChars(!falsy(i.tagline) ? i.tagline : !falsy(i.about) ? i.about : t('تسوّق من :name.', { name }), 160), image: i.logo, index: true }
}
const EMPTY_SEO = { title: '', description: '', image: '' }
export async function addSections(t: T, w: Site, pageId: number, types: string[], i: Identity, on: Queryable): Promise<void> {
  const has = await available(w.business_id)
  let position = Number((await value('select max(position) from website_sections where page_id = $1', [pageId], on)) ?? 0)
  for (const type of types) {
    if (!S.exists(type) || S.isSlot(type) || !S.sectionFits(type, w.goal) || !S.provided(type, has)) continue
    await create('website_sections', { website_id: w.id, business_id: w.business_id, page_id: pageId, slot: null, type, position: ++position, visible: true, data: S.php(S.applyTemplate(w.template, type, S.seed(t, type, i, w.goal))) }, on)
  }
}
export async function build(t: T, business: Row, wantedGoal: string, wantedTemplate: string, userId: number, overrides: Row): Promise<Site> {
  const old = await siteOf(business.id)
  if (old) return old
  const g = S.goalOf(wantedGoal), template = S.templateKey(wantedTemplate)
  const i: Identity = { ...(await identity(business.id)), ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => typeof v === 'string' && trim(v) !== '')) }
  await transaction(async (tx) => {
    const id = await create('websites', { business_id: business.id, name: i.name !== '' ? i.name : business.name, goal: g, template, theme: S.templateTheme(template), layout: S.templateLayout(template), seo: seoOf(t, i), created_by: userId, draft_saved_at: nowText() }, tx)
    const w = { id, business_id: business.id, goal: g, template } as Site
    for (const slot of S.SLOTS) await create('website_sections', { website_id: id, business_id: business.id, page_id: null, slot, type: slot, position: 0, visible: true, data: S.applyTemplate(template, slot, S.seed(t, slot, i, g)) }, tx)
    for (const [n, spec] of S.pagesOf(g).entries()) {
      const pageId = await create('website_pages', { website_id: id, business_id: business.id, key: spec.key, title: t(spec.title), slug: S.normalizeSlug(spec.slug), status: P.PUBLISHED, is_home: Boolean(spec.home), removable: spec.removable ?? true, position: n, seo: EMPTY_SEO }, tx)
      await addSections(t, w, pageId, spec.sections, i, tx)
    }
    await syncMenu(w, tx)
    await syncDomains(business.id, tx)
  })
  return (await siteOf(business.id))!
}
/** معاينةُ القالب قبل الإنشاء: وثيقةٌ كالمنشورة ولا صفَّ يُكتب */
export async function proposal(t: T, business: Row, wantedGoal: string, wantedTemplate: string): Promise<Row> {
  const g = S.goalOf(wantedGoal), template = S.templateKey(wantedTemplate), i = await identity(business.id), has = await available(business.id)
  const links = S.pagesOf(g).map((p) => ({ label: t(p.title), href: S.normalizeSlug(p.slug), type: N.PAGE, page_id: 0 })), data = (type: string) => S.applyTemplate(template, type, S.seed(t, type, i, g))
  const theme = S.templateTheme(template), layout = S.templateLayout(template)
  return {
    schema_version: SCHEMA, version: SCHEMA, name: i.name !== '' ? i.name : (business.name ?? ''), goal: g, template, theme, layout, tokens: { ...layout, ...S.themeTokens(theme) }, seo: seoOf(t, i), commerce: await commerceFor(g, business.id), maintenance: false, maintenance_message: null,
    globals: S.SLOTS.map((slot) => ({ slot, type: slot, visible: true, data: { ...data(slot), links } })),
    pages: S.pagesOf(g).map((p) => ({
      key: p.key, title: t(p.title), slug: S.normalizeSlug(p.slug), status: P.PUBLISHED, is_home: Boolean(p.home), removable: p.removable ?? true, seo: null,
      sections: p.sections.filter((type: string) => carries(type, g) && S.provided(type, has)).map((type: string) => ({ type, visible: true, source: S.sourceOf(type), data: data(type) })),
    })),
  }
}

// ───── Publication ─────
export const carries = (type: string, g: string) => S.exists(type) && !S.isSlot(type) && S.sectionFits(type, g)
export const seo = (w: Site) => { const s = S.isArray(w.seo) ? w.seo : {}; return { title: String(s.title ?? ''), description: String(s.description ?? ''), image: String(s.image ?? ''), index: Boolean(s.index ?? true) } }
export async function commerceFor(given: string, bid: number) {
  const g = S.goalOf(given), site = await group(bid, 'website'), show_prices = S.hasCatalogue(g) && site.store_show_prices === '1'
  return { show_prices, allow_orders: g === K.SiteBlueprints.STORE ? show_prices && site.store_allow_orders === '1' : g === K.SiteBlueprints.CATALOG ? show_prices : false }
}
export async function compile(w: Site, on?: Queryable): Promise<Row> {
  const g = goal(w), sections = await sectionsOf(w, on), pages = await pagesOf(w, on)
  return {
    schema_version: SCHEMA, version: SCHEMA, name: w.name, goal: g, template: S.templateKey(w.template), theme: w.theme, layout: w.layout, tokens: tokens(w), seo: seo(w), commerce: await commerceFor(g, w.business_id),
    maintenance: Boolean(w.maintenance), maintenance_message: w.maintenance_message,
    globals: sections.filter((s) => s.slot !== null).sort((a, b) => (a.slot < b.slot ? -1 : 1)).map((s) => ({ slot: s.slot, type: s.type, visible: s.visible, data: s.data })),
    pages: pages.map((p) => ({
      key: p.key, title: p.title, slug: p.slug, status: p.status, is_home: p.is_home, removable: p.removable, seo: p.seo,
      sections: sections.filter((s) => s.page_id === p.id && carries(s.type, g)).map((s) => ({ type: s.type, visible: s.visible, source: S.sourceOf(s.type), data: s.data })),
    })),
  }
}
const listOf = (v: unknown): Row[] => (S.isArray(v) ? Object.values(v).filter(S.isArray) : [])
/** وثيقةٌ حُفظت بصيغةٍ أقدم تُقرأ بصيغة اليوم */
export function upgrade(given: Row): Row {
  const doc: Row = { ...given }, g = S.goalOf(doc.goal), obj = (v: unknown): Row => (S.isArray(v) ? v : {})
  if ((Math.trunc(Number(doc.schema_version ?? 1)) || 0) < 2) doc.commerce = { show_prices: true, allow_orders: S.hasCatalogue(g) }
  const template = S.templateKey(doc.template), theme = obj(doc.theme), layout = S.normalizeLayout(obj(doc.layout), S.templateLayout(template))
  return {
    ...doc, schema_version: SCHEMA, version: SCHEMA, goal: g, name: String(doc.name ?? ''), template, theme: S.php(theme), layout, tokens: { ...layout, ...(S.isArray(doc.tokens) ? doc.tokens : S.themeTokens(theme)) },
    seo: { title: '', description: '', image: '', index: true, ...obj(doc.seo) }, commerce: { show_prices: S.hasCatalogue(g), allow_orders: false, ...obj(doc.commerce) }, maintenance: Boolean(doc.maintenance), maintenance_message: doc.maintenance_message ?? null,
    globals: listOf(doc.globals), pages: listOf(doc.pages).map((p) => ({ ...p, sections: listOf(p.sections), status: String(p.status ?? P.PUBLISHED), slug: String(p.slug ?? '/'), title: String(p.title ?? ''), is_home: Boolean(p.is_home) })),
  }
}
export async function problems(t: T, w: Site): Promise<string[]> {
  const pages = await pagesOf(w), out = []
  if (!pages.some((p) => p.status === P.PUBLISHED)) out.push(t('لا صفحة منشورة في موقعك — انشر صفحةً واحدة على الأقل'))
  if (!pages.some((p) => p.is_home)) out.push(t('موقعك بلا صفحةٍ رئيسية — اجعل إحدى صفحاتك رئيسيةً قبل النشر'))
  return out
}

// ───── Publisher ─────
const lockSite = async (tx: PoolClient, w: Site) => { await tx.query('select id from websites where id = $1 for update', [w.id]); return (await siteOf(w.business_id, tx))! }
export async function publish(w: Site, userId: number, note: string | null): Promise<number> {
  return transaction(async (tx) => {
    const locked = await lockSite(tx, w), number = Number((await value('select max(number) from website_versions where website_id = $1', [w.id], tx)) ?? 0) + 1, at = nowText()
    const id = await create('website_versions', { website_id: w.id, business_id: w.business_id, number, payload: await compile(locked, tx), note: note !== null && note !== '' ? limitChars(note, 255) : null, created_by: userId, published_at: at }, tx)
    await update('websites', locked, { published_version_id: id, published_at: at, published_revision: locked.draft_revision }, tx)
    return number
  })
}
export const versionOf = async (w: Site, id: string) => { const v = await row('select * from website_versions where website_id = $1 and business_id = $2 and id = $3', [w.id, w.business_id, id]); return v && ({ ...v, payload: parse(v.payload) } as Row) }
export const publishedVersion = async (w: Site) => { if (!w.published_version_id) return null; const v = await row('select * from website_versions where id = $1', [w.published_version_id]); return v && ({ ...v, payload: parse(v.payload) } as Row) }
/** تعود النشرةُ إلى المسودة: صفحاتُها وأقسامُها تُبنى من جديد */
export async function restore(t: T, w: Site, v: Row): Promise<void> {
  const doc = upgrade(S.isArray(v.payload) ? v.payload : {})
  await transaction(async (tx) => {
    await exec('delete from website_sections where website_id = $1', [w.id], tx)
    await exec('delete from website_pages where website_id = $1', [w.id], tx)
    await update('websites', w, { name: falsy(doc.name) ? w.name : doc.name, goal: doc.goal, template: doc.template, theme: S.normalizeTheme(doc.theme), layout: S.normalizeLayout(doc.layout, S.templateLayout(doc.template)) }, tx)
    const base = { website_id: w.id, business_id: w.business_id }, g = goal(w), data = (type: string, x: unknown) => S.php(S.clean(type, S.isArray(x) ? x : {}, g))
    for (const s of doc.globals as Row[]) if (S.isSlot(String(s.type ?? ''))) await create('website_sections', { ...base, page_id: null, slot: s.slot, type: s.type, position: 0, visible: Boolean(s.visible ?? true), data: data(s.type, s.data) }, tx)
    for (const [n, p] of (doc.pages as Row[]).entries()) {
      const pageId = await create('website_pages', { ...base, key: p.key ?? 'custom', title: falsy(p.title) ? t('صفحة') : p.title, slug: S.normalizeSlug(p.slug), status: p.status, is_home: p.is_home, removable: Boolean(p.removable ?? true), position: n, seo: p.seo ?? null }, tx)
      let position = 0
      for (const s of p.sections as Row[]) { const type = String(s.type ?? ''); if (carries(type, g)) await create('website_sections', { ...base, page_id: pageId, slot: null, type, position: ++position, visible: Boolean(s.visible ?? true), data: data(type, s.data) }, tx) }
    }
    await syncMenu(w, tx)
    await touchDraft(w, tx)
  })
}
export { create }
