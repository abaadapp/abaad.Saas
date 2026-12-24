/** C9 — شاشاتُ «الموقع الإلكترونيّ» وأفعالُها: متحكّماتُ Admin\Website\* (محرّرُ البنّاء، وصفحاتُ متجر القالب) */
import * as builderRules from '../core/validation/generated/admin_website_builder_controller.js'
import * as designRules from '../core/validation/generated/admin_website_design_controller.js'
import * as domainRules from '../core/validation/generated/admin_website_domain_controller.js'
import * as editorRules from '../core/validation/generated/admin_website_editor_controller.js'
import * as legalRules from '../core/validation/generated/admin_website_legal_pages_controller.js'
import * as pageRules from '../core/validation/generated/admin_website_page_controller.js'
import * as settingRules from '../core/validation/generated/admin_website_settings_controller.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { isArr, str, toJs, trim, type PhpValue } from '../core/validation/php.js'
import { stamp as text, startOfDay, DAY } from '../reports/php.js'
import { Abort, back, modelNotFound, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { allows, may } from '../settings/permissions.js'
import { idParam } from '../settings/rows.js'
import { count, exec, falsy, group, iso, log, NOW, nowText, row, rows, saveGroup, toInt, transaction, value, type Row, type Settings } from './base.js'
import { availability, SHOWN } from './catalog.js'
import { K } from './constants.js'
import * as domains from './domains.js'
import * as legal from './legal.js'
import { available, identity } from './merchant_data.js'
import { texts } from './ribbon_texts.js'
import * as sched from './schedule.js'
import * as B from './site_builder.js'
import * as P from './site_preview.js'
import * as S from './site_schema.js'
import * as X from './site_state.js'
import * as content from './store_content.js'
import * as lists from './store_lists.js'
import * as parts from './store_parts.js'
import * as seo from './store_seo.js'
import { fulfilments } from './store_save.js'
import { businessRow, cfg, path, pricing, serves, slug as suggest, theme } from './storefront.js'

const CONFIGURE = 'website.configure', F = K.Storefront, WP = K.WebsitePage
const toast = (msg: string, type = 'success') => back({ msg, type })
const minute = (v: string | null | undefined) => (v ? v.slice(0, 16) : null)
/** ردٌّ يقطع المعالج: ‎HttpResponseException(redirect()->route('admin.website.index'))‎ */
class Away extends Error { constructor(readonly reply: Reply) { super() } }
export const screen = (handler: Handler): Handler => async (c, request) => { try { return await handler(c, request) } catch (e) { if (e instanceof Away) return e.reply; throw e } }
const home = (): Reply => ({ to: routeUrl('admin.website.index') })
const editorUrl = (id: number | null, query = '') => `${routeUrl('admin.website.index')}/editor${id === null ? '' : `/${id}`}${query}`
/** ‎back(303)‎ على POST: الحالةُ تُضبط بعد الردّ (controller.ts) */
export const SEE_OTHER = Symbol('back(303)')
const again = (c: Ctx): Reply => { (c.http as any)[SEE_OTHER] = true; return { back: true } }

const business = async (c: Ctx): Promise<Row> => (await businessRow(c.bid))!
const themeNow = async (c: Ctx) => theme(await business(c))
export async function siteOrFail(c: Ctx): Promise<B.Site> { const w = await B.siteOf(c.bid); if (!w || (await themeNow(c)) !== null) throw new Away(home()); return w }
async function shell(c: Ctx, w: B.Site): Promise<Row> {
  return { site: { id: w.id, name: w.name, goal: w.goal, goal_label: S.goalLabel(c.t, w.goal), template: w.template, state: B.stateOf(w), sells: S.sells(w.goal), maintenance: w.maintenance, published_at: minute(w.published_at), saved_at: minute(w.draft_saved_at), changes: B.hasChanges(w), url: await domains.canonical(c.bid), tokens: B.tokens(w) } }
}
async function themeShell(b: Row): Promise<Row> {
  const published = (await serves(b)) === F.SERVES_THEME
  return { theme: theme(b), site: { name: b.name ?? '', published, url: published ? await domains.canonical(b.id) : null, slug: b.site_slug, host: cfg.domain() } }
}
/** ‎CheckoutFields::all‎ */
export function fieldState(site: Settings, field: string, schedule = true): string {
  const C = K.CheckoutFields
  if (schedule && (field === 'date' || field === 'slot') && site[K.DeliverySchedule.ON] === '1') return C.REQUIRED
  const raw = trim(site[`store_field_${field}`] ?? '')
  if (C.STATES.includes(raw)) return raw
  return field === 'area' ? (trim(site.store_delivery_areas) === '' ? C.OPTIONAL : C.REQUIRED) : field === 'address' || field === 'date' ? C.REQUIRED : C.OPTIONAL
}
export const fieldStates = (site: Settings, schedule = true): Row => Object.fromEntries(K.CheckoutFields.FIELDS.map((f: string) => [f, fieldState(site, f, schedule)]))
async function themeSeed(b: Row): Promise<Row> {
  const live = await group(b.id, 'website'), v: Settings = { ...live, ...(await content.draft(b.id)) }, pages = parts.pagesAllowed(v.store_pages).join(',')
  return {
    settings: v, fieldStates: fieldStates(live, false), fulfilments: fulfilments(live), pages: { allowed: falsy(pages) ? K.StoreNav.NONE : pages },
    seo: { title: v.store_seo_title, desc: v.store_seo_desc, title_en: v.store_seo_title_en, desc_en: v.store_seo_desc_en, index: v.store_seo_index === '1' }, storeOn: v.store_on === '1', slug: b.site_slug,
  }
}
async function publishState(c: Ctx): Promise<Row | null> {
  const s = await content.siteRow(c.bid)
  if (!s) return null
  const changed = await content.changed(c.bid)
  return {
    changed: changed.length, fields: changed.map((k) => c.t(X.editorLabel(k))).filter((l) => !falsy(l)), revision: s.draft_revision, published_at: minute(s.published_at), saved_at: minute(s.draft_saved_at),
    versions: (await content.versions(c.bid, 5)).map((v) => ({ id: v.id, number: v.number, at: minute(v.published_at), by: v.by, note: v.note, current: v.id === (s.published_version_id ?? 0) })),
  }
}
const canDo = (c: Ctx) => ({ products: allows(c.user, 'products'), configure: may(c.user, CONFIGURE), adjust_stock: may(c.user, 'stock.adjust') })

// ───── الواجهة ─────
async function shelfCounts(bid: number): Promise<Row> {
  const active = await rows('select id, published from products where business_id = $1 and deleted_at is null and active', [bid]), have = await availability(bid, active.map((p) => p.id)), on = active.filter((p) => p.published), shown = on.filter((p) => have.has(p.id)).length
  return { shown, hidden: active.length - on.length, out: on.length - shown }
}
async function shelfRows(bid: number): Promise<Row[]> {
  const list = await rows('select id, name, price, quantity, image, published from products where business_id = $1 and deleted_at is null and active order by id desc', [bid]), have = await availability(bid, list.map((p) => p.id))
  const out = list.map((p) => ({ id: p.id, name: p.name, price: Number(p.price), quantity: p.quantity, image: X.modelImage(p), published: p.published, in_stock: have.has(p.id) })), rank = (r: Row) => (r.published && !r.in_stock ? 0 : !r.published ? 1 : 2)
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, 24)
}
export const index: Handler = async (c) => {
  const b = await business(c), { t, bid } = c
  if (theme(b) !== null) {
    const published = (await serves(b)) === F.SERVES_THEME, STORE = K.SiteBlueprints.STORE, site = await group(bid, 'website')
    return {
      page: 'Admin/Website/Hub',
      props: {
        site: { id: 0, name: b.name, goal: STORE, goal_label: S.goalLabel(t, STORE), template: theme(b), state: published ? 'published' : 'draft', sells: true, maintenance: false, published_at: null, saved_at: null, changes: false, url: published ? await domains.canonical(bid) : null, tokens: [] },
        theme: theme(b), attention: await X.attention(c, b), readiness: (await X.storeReadiness(t, b, fulfilments(site))).map((s) => ({ key: s.key, label: s.label, ok: s.done, optional: !s.required, detail: s.why })), channel: await X.channel(bid), sells: true,
        counts: await shelfCounts(bid), products: await shelfRows(bid), orders: { today: await count('select count(*) from orders where business_id = $1 and channel = $2 and created_at::date = $3', [bid, K.SalesChannel.WEBSITE, nowText().slice(0, 10)]) }, may: canDo(c),
      },
    }
  }
  const w = await B.siteOf(bid)
  if (w)
    return { page: 'Admin/Website/Hub', props: { ...(await shell(c, w)), readiness: await X.readiness(t, w), attention: await X.attention(c, b), channel: await X.channel(bid), sells: S.hasCatalogue(w.goal), counts: await shelfCounts(bid), products: await shelfRows(bid), may: canDo(c) } }
  if (!may(c.user, CONFIGURE)) return { page: 'Admin/Website/Absent', props: {} }
  const goal = K.SiteBlueprints.STORE, templates = []
  for (const key of K.SiteTemplates.FEATURED) templates.push({ key, label: t(K.SiteTemplates.CATALOGUE[key].label), hint: t(K.SiteTemplates.CATALOGUE[key].hint), document: await P.resolve(t, await B.proposal(t, b, goal, key), bid) })
  return {
    page: 'Admin/Website/Wizard',
    props: {
      goal, templates, identity: await identity(bid), domain: await domains.state(t, bid),
      counts: {
        products: await count('select count(*) from products where business_id = $1 and deleted_at is null and active', [bid]), categories: await count('select count(*) from categories where business_id = $1', [bid]),
        reviews: await count(`select count(*) from reviews where business_id = $1 and status = '${K.Review.PUBLISHED}' and comment is not null and comment <> '' and type = '${K.Review.TYPE_ORDER}'`, [bid]),
      },
    },
  }
}
export const create: Handler = async (c, request) => {
  const b = await business(c)
  if ((await B.siteOf(c.bid)) || theme(b) !== null) return home()
  const data = await request.validateSet(builderRules.store())
  const w = await B.build(c.t, b, data.goal ?? K.SiteBlueprints.STORE, data.template, c.user.id, { name: data.name ?? '', tagline: data.tagline ?? '' })
  await log(c, 'created', `أنشأ الموقع الإلكتروني: ${w.name}`)
  return { to: editorUrl((await B.homePage(w))?.id ?? null), toast: { msg: c.t('جاهز — هذا موقعك، عدّل ما تشاء ثمّ انشره'), type: 'success' } }
}
export const publish: Handler = async (c, request) => {
  const w = await siteOrFail(c), wrong = await B.problems(c.t, w)
  if (wrong.length) return toast(wrong[0], 'warning')
  const note = request.input('note'), number = await B.publish(w, c.user.id, typeof note === 'string' ? note : null)
  await log(c, 'updated', `نشر الموقع — نشرة رقم ${number}`)
  return toast(c.t('نُشر موقعك'))
}
export const restore: Handler = async (c) => {
  const w = await siteOrFail(c), id = c.http.params.id, v = await B.versionOf(w, idParam(id))
  if (!v) throw modelNotFound('WebsiteVersion', id)
  await B.restore(c.t, w, v)
  await log(c, 'updated', `استعاد نشرة الموقع رقم ${v.number}`)
  return toast(c.t('استُعيدت النسخة في المسوّدة — عاينها ثمّ انشرها'))
}
export const maintenance: Handler = async (c, request) => {
  const w = await siteOrFail(c), data = await request.validateSet(builderRules.maintenance()), on = request.boolean('maintenance')
  await B.update('websites', w, { maintenance: on, maintenance_message: data.maintenance_message ?? w.maintenance_message })
  return on ? toast(c.t('الموقع في وضع الصيانة — لن يصل إليه الزوّار'), 'warning') : toast(c.t('عاد الموقع للزوّار'))
}

// ───── المحرّر ─────
const sectionView = (t: Ctx['t'], s: Row, goal: string) => ({ id: s.id, type: s.type, slot: s.slot, label: S.labelOf(t, s.type), hint: S.hintOf(t, s.type), visible: s.visible, source: S.sourceOf(s.type), data: s.data, schema: S.schema(t, s.type, goal) })
const EMPTY = { title: '', description: '', image: '' }, PICKER = 40
async function pickerRows(bid: number, term: string | null, chosen: number[] = []): Promise<Row[]> {
  const list = await rows(`select id, name, price, image from products where business_id = $1 and deleted_at is null and active${term === null ? '' : ' and name ilike $2'} order by name limit ${PICKER}`, term === null ? [bid] : [bid, `%${term}%`]), have = new Set(list.map((p) => p.id)), missing = chosen.filter((id) => !have.has(id))
  if (missing.length) list.push(...(await rows('select id, name, price, image from products where business_id = $1 and deleted_at is null and id = any($2)', [bid, missing])))
  return list.map((p) => ({ id: p.id, name: p.name, price: Number(p.price), image: X.modelImage(p) }))
}
export const editor: Handler = async (c, request) => {
  const b = await business(c), { t, bid } = c
  if (theme(b) !== null) return themedEditor(c, b)
  const w = await siteOrFail(c), id = c.http.params.id, page = id ? await B.pageOf(w, idParam(id)) : await B.homePage(w)
  if (!page) throw id ? modelNotFound('WebsitePage', id) : new Abort(404)
  const pages = await B.pagesOf(w), sections = await B.sectionsOf(w), g = B.goal(w)
  const chosen = [...pages.flatMap((p) => sections.filter((s) => s.page_id === p.id)), ...sections].flatMap((s) => Object.values((s.data?.product_ids ?? {}) as Row)).map(toInt).filter((n) => n)
  return {
    page: 'Admin/Website/Editor',
    props: {
      ...(await shell(c, w)),
      pages: pages.map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, is_home: p.is_home, current: p.id === page.id })),
      page: { id: page.id, key: page.key, title: page.title, slug: page.slug, status: page.status, is_home: page.is_home, removable: page.removable, seo: page.seo ?? EMPTY },
      sections: sections.filter((s) => s.page_id === page.id).map((s) => sectionView(t, s, g)), globals: sections.filter((s) => s.slot !== null).sort((x, y) => (x.slot < y.slot ? -1 : 1)).map((s) => sectionView(t, s, g)),
      library: S.library(t, g, await available(bid)), groups: S.groups(t), networks: S.networks(t), products: S.hasCatalogue(g) ? await pickerRows(bid, null, [...new Set(chosen)].slice(0, K.SiteContent.MAX_ITEMS)) : [], document: await P.document(t, w),
      statuses: Object.entries(WP.STATUSES as Settings).map(([v, l]) => ({ value: v, label: t(l) })), templates: S.templateOptions(t), theme: w.theme, themeOptions: S.themeOptions(t),
      layout: S.normalizeLayout(w.layout ?? {}, S.templateLayout(w.template)), layoutOptions: S.layoutOptions(t), panel: request.input('panel') === 'design' ? 'design' : 'sections',
    },
  }
}
async function themedEditor(c: Ctx, b: Row): Promise<Reply> {
  const { bid } = c, site = await group(bid, 'website'), draft = await content.draft(bid), i = await identity(bid)
  const pickable = async (where: string, params: unknown[] = []) =>
    (await rows(`select p.id, p.name, p.name_en, p.image, c.name as category from products p left join categories c on c.id = p.category_id where p.business_id = $1 and p.deleted_at is null and ${where} order by p.name`, [bid, ...params])).map((p) => ({ id: p.id, name: p.name, name_en: p.name_en ?? '', image: X.productImage(p), category: p.category ?? '' }))
  const chosen = [...new Set([...parts.collectionsFrom(draft[K.StoreCollections.KEY] ?? '').flatMap((x) => x.products), ...parts.pageProductIds(parts.pagesFrom(draft[K.StoreCustomPages.KEY] ?? ''))])]
  const n = new Map((await rows(`select category_id, count(*) as n from products where business_id = $1 and ${SHOWN} and category_id is not null group by category_id`, [bid])).map((r) => [r.category_id, r.n]))
  return {
    page: 'Admin/Website/ThemeEditor',
    props: {
      ...(await themeShell(b)), publishing: await publishState(c), pages: await parts.navRows(c, { bid, site }), rows: await X.editorRows(bid), values: await X.editorValues(bid), order: lists.orderFrom(bid, draft.store_sections ?? ''),
      layout: lists.layoutTokens(lists.draftLayout(bid, draft.store_sections ?? '')), maxFeatured: K.StorePage.MAX_FEATURED, shortcutCategories: (await rows('select id, name from categories where business_id = $1 order by name', [bid])).map((x) => ({ id: x.id, name: x.name, shown: n.get(x.id) ?? 0 })),
      maxShortcuts: K.StoreHeader.MAX_SHORTCUTS, products: await pickable('p.active and p.published'), hiddenProducts: chosen.length ? await pickable('p.id = any($2) and (p.active = false or p.published = false)', [chosen]) : [],
      contact: { phone: i.phone, email: i.email, address: i.address }, catalogTools: await X.catalogTools(bid), shelfOrder: await shelfEditor(bid, draft), uploadMax: uploadMax(),
    },
  }
}
async function shelfEditor(bid: number, draft: Settings): Promise<Row | null> {
  if (!lists.shelfAllowed(bid)) return null
  const raw = draft[K.ShelfOrder.KEY] ?? '', order = lists.shelfFrom(raw), placed = [...new Set([...order.all, ...Object.values(order.categories).flat()])]
  return { value: raw, products: (await rows(`select id, name, image, category_id, active, published from products where business_id = $1 and deleted_at is null and ((active and published) or id = any($2)) order by name`, [bid, placed])).map((p) => ({ id: p.id, name: p.name, image: X.productImage(p), category_id: p.category_id, shown: p.active && p.published })) }
}
/** ‎StoreImageUpload::maxBytes‎ بحدود php.ini للخادم الذي يستقبل الرفع */
export const uploadMax = (): number => {
  const n = (raw: string | undefined) => { const m = /^\s*(-?\d+)\s*([gmk]?)/i.exec(raw ?? ''); return m ? Number(m[1]) * ({ g: 1024 ** 3, m: 1024 ** 2, k: 1024 }[m[2].toLowerCase()] ?? 1) : 0 }
  const file = n(process.env.T5_PHP_UPLOAD_MAX_FILESIZE), body = n(process.env.T5_PHP_POST_MAX_SIZE)
  return Math.min(K.StoreImageUpload.MAX_BYTES, ...(file > 0 ? [file] : []), ...(body > 0 ? [Math.max(0, body - 65536)] : []))
}
export const products: Handler = async (c, request) => {
  const w = await siteOrFail(c)
  if (!S.hasCatalogue(w.goal)) throw new Abort(404)
  const term = trim(str(request.input('q')).replaceAll('%', ''))
  return { json: { products: await pickerRows(c.bid, term !== '' ? term : null) } }
}
async function pageBy(c: Ctx, w: B.Site): Promise<Row> { const id = c.http.params.id, p = await B.pageOf(w, idParam(id)); if (!p) throw modelNotFound('WebsitePage', id); return p }
async function sectionBy(c: Ctx, w: B.Site): Promise<Row> { const id = c.http.params.id, s = await B.sectionOf(w, idParam(id)); if (!s) throw modelNotFound('WebsiteSection', id); return s }
const refuse = (errors: Record<string, string>): Reply => ({ back: true, errors, input: false })
const nextPosition = async (pageId: number) => Number((await value('select max(position) from website_sections where page_id = $1', [pageId])) ?? 0) + 1
export const addSection: Handler = async (c, request) => {
  const w = await siteOrFail(c), page = await pageBy(c, w), { type } = await request.validateSet(editorRules.addSection()), g = B.goal(w)
  if (S.isSlot(type)) return refuse({ type: c.t('الترويسة والتذييل يُعدَّلان ولا يُضافان') })
  if (!S.sectionFits(type, g)) return refuse({ type: c.t('هذا القسم لا يصلح لهذا النوع من المواقع') })
  if (S.isUnique(type) && (await row('select 1 from website_sections where page_id = $1 and type = $2 limit 1', [page.id, type]))) return refuse({ type: c.t('هذا القسم موجودٌ في الصفحة — عدّله بدل إضافة ثانٍ') })
  await B.create('website_sections', { website_id: w.id, business_id: c.bid, page_id: page.id, slot: null, type, position: await nextPosition(page.id), visible: true, data: S.php(S.seed(c.t, type, await identity(c.bid), g)) }, undefined)
  await B.touchDraft(w)
  return toast(c.t('أُضيف :name', { name: S.labelOf(c.t, type) }))
}
/** ‎(array) $request->input($key, [])‎ قيمًا عاديّة */
const inputArray = (request: LaravelRequest, key: string): Row => { const v = request.input(key); return isArr(v) ? toJs(v) : v === null ? {} : { 0: toJs(v as PhpValue) } }
export const updateSection: Handler = async (c, request) => {
  const w = await siteOrFail(c), s = await sectionBy(c, w)
  await B.update('website_sections', s, { data: S.php(S.clean(s.type, inputArray(request, 'data'), B.goal(w))) })
  await B.touchDraft(w)
  return again(c)
}
export const toggleSection: Handler = async (c) => {
  const w = await siteOrFail(c), s = await sectionBy(c, w)
  await B.update('website_sections', s, { visible: !s.visible })
  await B.touchDraft(w)
  return toast(c.t(s.visible ? 'ظهر القسم' : 'أُخفي القسم — ولم يُحذف ما فيه'))
}
export const duplicateSection: Handler = async (c) => {
  const w = await siteOrFail(c), s = await sectionBy(c, w)
  if (s.slot !== null) return refuse({ section: c.t('القسم العامّ لا يُنسخ') })
  if (S.isUnique(s.type)) return toast(c.t('هذا القسم لا يتكرّر في الصفحة'), 'warning')
  await transaction(async (tx) => {
    await exec(`update website_sections set position = position + 1, updated_at = ${NOW} where page_id = $1 and position > $2`, [s.page_id, s.position], tx)
    await B.create('website_sections', { website_id: s.website_id, business_id: s.business_id, page_id: s.page_id, type: s.type, visible: s.visible, data: s.data, position: s.position + 1, slot: null }, tx)
    await B.touchDraft(w, tx)
  })
  return toast(c.t('نُسخ القسم'))
}
export const destroySection: Handler = async (c) => {
  const w = await siteOrFail(c), s = await sectionBy(c, w)
  if (s.slot !== null) return refuse({ section: c.t('الترويسة والتذييل يُخفيان ولا يُحذفان') })
  await exec('delete from website_sections where id = $1', [s.id])
  await B.touchDraft(w)
  return toast(c.t('حُذف :name', { name: S.labelOf(c.t, s.type) }), 'warning')
}
/** ما طُلب ترتيبُه وهو له، ثمّ ما سُكت عنه بترتيبه */
const arranged = (order: unknown, owned: number[]) => { const wanted = Object.values(order as Row).map(toInt).filter((id) => owned.includes(id)); return [...wanted, ...owned.filter((id) => !wanted.includes(id))] }
export const reorderSections: Handler = async (c, request) => {
  const w = await siteOrFail(c), page = await pageBy(c, w), data = await request.validateSet(editorRules.reorderSections()), owned = (await rows('select id from website_sections where page_id = $1 order by position', [page.id])).map((s) => s.id)
  await transaction(async (tx) => {
    for (const [i, id] of arranged(data.order, owned).entries()) await exec(`update website_sections set position = $3, updated_at = ${NOW} where id = $1 and page_id = $2`, [id, page.id, i + 1], tx)
    await B.touchDraft(w, tx)
  })
  return again(c)
}

// ───── الصفحات ─────
const pagesWithCounts = async (w: B.Site) => { const n = new Map((await rows('select page_id, count(*) as n from website_sections where website_id = $1 and page_id is not null group by page_id', [w.id])).map((r) => [r.page_id, r.n])); return (await B.pagesOf(w)).map((p) => ({ ...p, sections: n.get(p.id) ?? 0 }) as Row) }
export const pages: Handler = async (c) => {
  const b = await business(c), { t } = c
  if (theme(b) !== null) return { page: 'Admin/Website/ThemePages', props: { ...(await themeShell(b)), ...(await themeSeed(b)), pageRows: await parts.navRows(c, { bid: c.bid, site: await group(c.bid, 'website') }), optional: K.StoreNav.OPTIONAL } }
  const w = await siteOrFail(c)
  return {
    page: 'Admin/Website/Pages',
    props: {
      ...(await shell(c, w)), pages: (await pagesWithCounts(w)).map((p) => ({ id: p.id, key: p.key, title: p.title, slug: p.slug, status: p.status, is_home: p.is_home, removable: p.removable, sections: p.sections, seo: p.seo ?? EMPTY })),
      templates: S.pageTemplateOptions(t, B.goal(w)), statuses: Object.entries(WP.STATUSES as Settings).map(([v, l]) => ({ value: v, label: t(l) })),
    },
  }
}
async function freeSlug(w: B.Site, wanted: string, except: number | null = null): Promise<string> {
  const base = S.normalizeSlug(wanted)
  let slug = base
  for (let n = 1; await row('select 1 from website_pages where website_id = $1 and slug = $2 and ($3::bigint is null or id <> $3) limit 1', [w.id, slug, except]);) slug = `${base}-${++n}`
  return slug
}
export const storePage: Handler = async (c, request) => {
  const w = await siteOrFail(c), data = await request.validateSet(pageRules.store()), slug = await freeSlug(w, falsy(data.slug) ? data.title : data.slug), i = await identity(c.bid)
  const id = await transaction(async (tx) => {
    const position = Number((await value('select max(position) from website_pages where website_id = $1', [w.id], tx)) ?? 0) + 1
    const pageId = await B.create('website_pages', { website_id: w.id, business_id: c.bid, key: 'custom', title: data.title, slug, status: WP.DRAFT, is_home: false, removable: true, position, seo: EMPTY }, tx)
    await B.addSections(c.t, w, pageId, K.SiteBlueprints.PAGE_TEMPLATES[data.template].sections, i, tx)
    const first = await row(`select * from website_sections where page_id = $1 and type = 'image_text' order by position limit 1`, [pageId], tx)
    if (first) { const old = JSON.parse(first.data); await B.update('website_sections', { ...first, data: old }, { data: { title: data.title, ...Object.fromEntries(Object.entries(old).filter(([k]) => k !== 'title')) } }, tx) }
    await B.touchDraft(w, tx)
    return pageId
  })
  return { to: editorUrl(id), toast: { msg: c.t('أُنشئت الصفحة — انشرها حين تجهز'), type: 'success' } }
}
export const updatePage: Handler = async (c, request) => {
  const w = await siteOrFail(c), p = await pageBy(c, w), data = await request.validateSet(pageRules.update())
  const slug = p.is_home ? '/' : await freeSlug(w, falsy(data.slug) ? data.title : data.slug, p.id)
  await B.update('website_pages', p, { title: data.title, slug, status: p.is_home ? WP.PUBLISHED : data.status, seo: { ...Object.fromEntries(Object.entries((data.seo ?? {}) as Row).map(([k, v]) => [k, str(v ?? '')])), ...Object.fromEntries(Object.entries(EMPTY).filter(([k]) => !Object.hasOwn(data.seo ?? {}, k))) } })
  await B.syncMenu(w)
  await B.touchDraft(w)
  return toast(c.t('حُفظت الصفحة'))
}
export const destroyPage: Handler = async (c) => {
  const w = await siteOrFail(c), p = await pageBy(c, w)
  if (!p.removable || p.is_home) return toast(c.t('هذه الصفحة أساسية في موقعك — أخفِها من القائمة بدل حذفها'), 'warning')
  await exec('delete from website_pages where id = $1', [p.id])
  await B.syncMenu(w)
  await B.touchDraft(w)
  return { to: routeUrl('admin.website.pages'), toast: { msg: c.t('حُذفت صفحة :name', { name: p.title }), type: 'warning' } }
}
export const reorderPages: Handler = async (c, request) => {
  const w = await siteOrFail(c), data = await request.validateSet(pageRules.reorder()), owned = (await B.pagesOf(w)).map((p) => p.id)
  await transaction(async (tx) => {
    for (const [i, id] of arranged(data.order, owned).entries()) await exec(`update website_pages set position = $3, updated_at = ${NOW} where id = $1 and website_id = $2`, [id, w.id, i + 1], tx)
    await B.syncMenu(w, tx)
    await B.touchDraft(w, tx)
  })
  return again(c)
}

// ───── التصميم ─────
export const design: Handler = async (c) => { if ((await themeNow(c)) !== null) return { to: editorUrl(null) }; await siteOrFail(c); return { to: editorUrl(null, '?panel=design') } }
export const updateDesign: Handler = async (c, request) => {
  const w = await siteOrFail(c), data = await request.validateSet(designRules.update()), adopt = request.boolean('adopt') || data.template !== w.template
  await B.update('websites', w, {
    template: data.template, theme: adopt ? S.templateTheme(data.template) : S.normalizeTheme(data.theme ?? {}, w.theme ?? {}), layout: adopt ? S.templateLayout(data.template) : S.normalizeLayout(w.layout ?? {}, S.templateLayout(w.template)),
  })
  await B.touchDraft(w)
  return toast(c.t('حُفظ التصميم'))
}
export const palette: Handler = async (c, request) => { const w = await siteOrFail(c); await B.update('websites', w, { theme: S.normalizeTheme(inputArray(request, 'theme'), w.theme ?? {}) }); await B.touchDraft(w); return again(c) }
export const structure: Handler = async (c, request) => { const w = await siteOrFail(c); await B.update('websites', w, { layout: S.normalizeLayout(inputArray(request, 'layout'), w.layout ?? S.templateLayout(w.template)) }); await B.touchDraft(w); return again(c) }

// ───── النطاق ─────
export const domain: Handler = async (c) => {
  const b = await business(c)
  if (theme(b) !== null) return { page: 'Admin/Website/ThemeDomain', props: { ...(await themeShell(b)), ...(await themeSeed(b)), domain: { path: await path(b), pricing: pricing(), suggestion: suggest(b.name) }, productCount: await count(`select count(*) from products where business_id = $1 and ${SHOWN}`, [c.bid]) } }
  const w = await siteOrFail(c)
  return { page: 'Admin/Website/Domain', props: { ...(await shell(c, w)), domain: await domains.state(c.t, c.bid), connect: cfg.connect(), serves: cfg.customDomains() } }
}
export const saveDomain: Handler = async (c, request) => {
  await siteOrFail(c)
  const data = await request.validateSet(domainRules.save()), raw = trim(data.hostname ?? '')
  if (raw === '') { await domains.detach(c.bid); await log(c, 'updated', 'فكّ نطاقه الخاصّ عن موقعه'); return toast(c.t('فُكّ نطاقك — وموقعك ما زال يعمل على عنوان أبعاد')) }
  if (domains.normalize(raw) === null) return refuse({ hostname: c.t('هذا ليس نطاقًا — اكتبه هكذا: mystore.om') })
  const error = await domains.attach(c.t, c.bid, raw)
  if (error !== null) return refuse({ hostname: error })
  await log(c, 'updated', `ربط نطاقه الخاصّ: ${raw}`)
  return toast(c.t('حُفظ نطاقك — أضف السجلّ المعروض ثمّ اضغط «تحقّق من الربط»'))
}
export const checkDomain: Handler = async (c) => {
  await siteOrFail(c)
  const d = await domains.custom(c.bid)
  if (!d) return toast(c.t('لا نطاقَ مربوط'), 'warning')
  const { status, failure_reason: why } = await domains.check(c.t, d), D = K.SiteDomains
  return status === D.ACTIVE ? toast(c.t('تمّ الربط — نطاقك يفتح موقعك')) : status === D.FAILED ? toast(why ?? '', 'warning') : toast(falsy(why) ? c.t('ما زال الربط جاريًا — أعد المحاولة بعد قليل') : why, 'info')
}

// ───── الإعدادات ─────
export const general: Handler = async (c) => {
  const b = await business(c), { t, bid } = c
  if (theme(b) !== null) {
    const site = await group(bid, 'website'), allowed = parts.pagesAllowed(site.store_pages), card = await X.cardEnabled(bid)
    return {
      page: 'Admin/Website/ThemeSettings',
      props: {
        ...(await themeShell(b)), publishing: await publishState(c), domain: await domains.state(t, bid), storeOn: site.store_on === '1', productCount: await count(`select count(*) from products where business_id = $1 and ${SHOWN}`, [bid]),
        cards: { pages: { shown: allowed.length + 2, all: K.StoreNav.ALL.length }, ways: [...(site.store_pay_cod === '1' ? [t('نقد')] : []), ...(site.store_pay_transfer === '1' ? [t('تحويل')] : []), ...(card ? [t('بطاقة')] : [])], seoIndexed: site.store_seo_index === '1', gatewayReady: card },
      },
    }
  }
  const w = await siteOrFail(c), list = await pagesWithCounts(w), n = (where: string, table = 'website_sections') => count(`select count(*) from ${table} where website_id = $1${where}`, [w.id])
  return {
    page: 'Admin/Website/Site',
    props: {
      ...(await shell(c, w)), pages: list.map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, is_home: p.is_home, sections: p.sections })),
      summary: { pages: list.length, sections: await n(' and page_id is not null'), hidden: await n(' and visible = false'), versions: await n('', 'website_versions') }, domain: await domains.state(t, bid), readiness: await X.readiness(t, w), template_label: t(K.SiteTemplates.CATALOGUE[w.template]?.label ?? ''),
      versions: (await rows('select v.id, v.number, v.published_at, v.note, u.name as by from website_versions v left join users u on u.id = v.created_by and u.deleted_at is null where v.website_id = $1 order by v.number desc limit 5', [w.id])).map((v) => ({ id: v.id, number: v.number, at: minute(v.published_at), by: v.by, note: v.note, current: v.id === w.published_version_id })),
    },
  }
}
export const saveSite: Handler = async (c, request) => { const w = await siteOrFail(c); await B.update('websites', w, await request.validateSet(settingRules.saveSite())); await B.touchDraft(w); return toast(c.t('حُفظت إعدادات الموقع')) }
export const shop: Handler = async (c) => {
  const b = await business(c), { t, bid } = c, site = await group(bid, 'website')
  if (theme(b) !== null) {
    const terms = await content.currentTerms(bid), at = (v: number, l = 'ar') => `${sched.dayText(v, l)} · ${sched.timeText(v, l)}`, s = sched.status(site), now = sched.now()
    const sample = s.next ?? sched.evaluate(sched.windowFrom(site[K.OrderWindow.KEY]), now).next ?? startOfDay(now) + DAY + 9 * 3600000, written = terms && Date.parse(`${terms.created_at.replace(' ', 'T')}Z`)
    return {
      page: 'Admin/Website/ThemeStore',
      props: {
        ...(await themeShell(b)), ...(await themeSeed(b)), gateway: await X.gatewaySummary(bid),
        orderDesk: { open: s.open, why: s.why, now: at(now), next: s.next === null ? null : at(s.next), preview: { day_ar: sched.dayText(sample, 'ar'), hour_ar: sched.timeText(sample, 'ar'), day_en: sched.dayText(sample, 'en'), hour_en: sched.timeText(sample, 'en') } },
        terms: { version: terms?.version ?? null, updated: written ? at(written) : null, ar: terms?.body_ar ?? '', en: terms?.body_en ?? '' },
        storeBranches: await rows('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid]),
      },
    }
  }
  const w = await siteOrFail(c), g = B.goal(w)
  return {
    page: 'Admin/Website/Store',
    props: {
      ...(await shell(c, w)), settings: { show_prices: site.store_show_prices === '1', allow_orders: site.store_allow_orders === '1' }, sells: S.sells(g), hasCatalogue: S.hasCatalogue(g), goal: g, goals: S.goalOptions(t), name: w.name,
      payments: await X.payments(t, bid), channel: await X.channel(bid), readiness: await X.readiness(t, w),
      counts: { products: await count('select count(*) from products where business_id = $1 and deleted_at is null and active', [bid]), categories: await count('select count(*) from categories where business_id = $1', [bid]) },
    },
  }
}
export const saveShop: Handler = async (c, request) => {
  const w = await siteOrFail(c)
  await request.validateSet(settingRules.saveStore())
  const prices = request.boolean('show_prices'), orders = request.boolean('allow_orders') && prices && S.sells(w.goal)
  await saveGroup(c.bid, 'website', { store_show_prices: prices ? '1' : '0', store_allow_orders: orders ? '1' : '0' })
  await B.touchDraft(w)
  return toast(c.t('حُفظت إعدادات المتجر'))
}

// ───── الظهور في البحث ─────
/** المتجرُ البسيطُ هو ما يُفتح الآن: بلا قالب، منشورٌ، ولا نشرةَ لموقعٍ مبنيّ */
const simpleLive = async (b: Row, w: B.Site | null) => theme(b) === null && b.site_slug !== null && (await group(b.id, 'website')).store_on === '1' && (w?.published_version_id ?? null) === null
async function searchState(c: Ctx, b: Row, savedAt: string, pending: Row, simplePage = false): Promise<Row> {
  const L = K.Seo, at = savedAt === '' ? Number.NaN : Date.parse(savedAt)
  return { limits: { title: L.TITLE_MAX, desc: L.DESC_MAX, titleMin: L.TITLE_MIN, descMin: L.DESC_MIN }, savedAt: savedAt === '' ? null : text(at + 4 * 3600000).slice(0, 16), pending: S.php(pending), readiness: await seo.searchReadiness(c.t, b, simplePage) }
}
async function themedSeo(c: Ctx, b: Row): Promise<Reply> {
  const i = await identity(c.bid), site = await group(c.bid, 'website'), head = (l: string) => seo.head(b, site, 'home', texts(l), i, '', '/', l)
  return { page: 'Admin/Website/ThemeSeo', props: { ...(await themeShell(b)), ...(await themeSeed(b)), fallback: await head('ar'), fallbackEn: await head('en'), ...(await searchState(c, b, site[K.StoreSeo.SAVED_AT], await content.pendingSeo(c.bid))) } }
}
async function simpleSeo(c: Ctx, b: Row, w: B.Site | null): Promise<Reply> {
  const site = await group(c.bid, 'website'), saved = site[K.StoreSeo.SAVED_AT] !== '', h = seo.simple(b, site), headline = falsy(trim(site.store_headline)) ? b.name : trim(site.store_headline), about = trim(site.store_about)
  return {
    page: 'Admin/Website/SimpleSeo',
    props: {
      builderDraft: w !== null, site: { name: b.name ?? '', url: (await serves(b)) === F.SERVES_SIMPLE ? h.canonical : null }, seo: { title: saved ? site.store_seo_title : '', desc: saved ? site.store_seo_desc : '', index: h.index }, fallback: { title: headline, description: about !== '' ? about : headline },
      ...(await searchState(c, b, site[K.StoreSeo.SAVED_AT], { ...(await content.pendingSeo(c.bid)), ...seo.simpleUnsaved(site) }, true)),
    },
  }
}
export const seoPage: Handler = async (c) => {
  const b = await business(c), site = await B.siteOf(c.bid)
  if (theme(b) !== null) return themedSeo(c, b)
  if (site === null && (await simpleLive(b, site))) return simpleSeo(c, b, site)
  const w = await siteOrFail(c), now = B.seo(w), v = await B.publishedVersion(w), snapshot = v ? B.upgrade(v.payload ?? {}).seo : null, shown: Row = snapshot === null || B.seoIsLive(w) ? now : snapshot, pending: Row = {}
  for (const f of ['title', 'description', 'image', 'index'] as const) if (now[f] !== shown[f]) pending[f] = f === 'index' ? (now[f] ? '1' : '0') : now[f]
  return {
    page: 'Admin/Website/Seo',
    props: {
      ...(await shell(c, w)), seo: { title: String(shown.title ?? ''), description: String(shown.description ?? ''), image: String(shown.image ?? ''), index: Boolean(shown.index ?? true) }, pages: (await B.pagesOf(w)).map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, seo: p.seo ?? EMPTY })),
      domain: await domains.state(c.t, c.bid), liveSimple: await simpleLive(b, w), ...(await searchState(c, b, String(w.seo?.saved_at ?? ''), pending)),
    },
  }
}
export const storeSeoPage: Handler = async (c) => { const b = await business(c), w = await B.siteOf(c.bid); return (await simpleLive(b, w)) ? simpleSeo(c, b, w) : { to: routeUrl('admin.website.seo') } }
async function saveThemedSeo(c: Ctx, request: LaravelRequest, english: boolean): Promise<Reply> {
  const L = K.StoreSeo, one = (max: number) => ['nullable', 'string', `max:${max}`]
  const data = await request.validate({ store_seo_title: one(L.TITLE_MAX), store_seo_desc: one(L.DESC_MAX), store_seo_index: ['required', 'boolean'], ...(english ? { store_seo_title_en: one(L.TITLE_MAX), store_seo_desc_en: one(L.DESC_MAX) } : {}) })
  await content.saveSeo(c.bid, Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v ?? ''])))
  await log(c, 'updated', 'حفظ ظهور متجره في البحث')
  return toast(c.t('حُفظ وطُبّق على متجرك — بلا نشر'))
}
export const saveSeoPage: Handler = async (c, request) => {
  const b = await business(c), site = await B.siteOf(c.bid)
  if (theme(b) !== null) return saveThemedSeo(c, request, true)
  if (site === null && (await simpleLive(b, site))) return saveThemedSeo(c, request, false)
  const w = await siteOrFail(c), data = await request.validateSet(settingRules.saveSeo())
  await B.update('websites', w, { seo: { title: data.title ?? '', description: data.description ?? '', image: data.image ?? '', index: request.boolean('index'), saved_at: iso(nowText()) } })
  await log(c, 'updated', 'حفظ ظهور موقعه في البحث')
  return toast(c.t('حُفظ وطُبّق على موقعك — بلا نشر'))
}
export const saveStoreSeo: Handler = async (c, request) => { if (!(await simpleLive(await business(c), await B.siteOf(c.bid)))) throw new Abort(404); return saveThemedSeo(c, request, false) }

// ───── الصفحات القانونيّة ─────
const success = (msg: string): Reply => ({ back: true, flash: { success: msg } })
export const legalPage: Handler = async (c) => {
  const { bid, t } = c, facts = await legal.facts(bid), base = facts.website.replace(/\/+$/, ''), list = []
  for (const kind of legal.KINDS) {
    const live = await legal.published(bid, kind), source = await legal.source(bid, kind)
    list.push({ kind, title: legal.title(kind, 'ar'), title_en: legal.title(kind, 'en'), url: base !== '' ? `${base}/${legal.PATHS[kind]}` : null, published: live && { version: live.version, at: minute(live.at) }, from: source.from, body_ar: source.ar, body_en: source.en, can_restore: (await legal.previous(bid, kind)) !== null })
  }
  return { page: 'Admin/Website/Legal', props: { themed: (await themeNow(c)) !== null, facts, missing: legal.missing(t, facts), pages: list } }
}
export const saveFacts: Handler = async (c, request) => {
  const data = await request.validateSet(legalRules.saveFacts()), L = K.StoreLegal
  await saveGroup(c.bid, 'website', { [L.LEGAL_NAME]: trim(data[L.LEGAL_NAME] ?? ''), [L.LEGAL_EMAIL]: trim(data[L.LEGAL_EMAIL] ?? '') })
  return success(c.t('حُفظت بيانات الصفحات القانونية'))
}
const bodies = async (c: Ctx, request: LaravelRequest) => { const kind = String(c.http.params.kind); legal.known(kind); const data = await request.validateSet(legalRules.body()); return { kind, ar: data.body_ar ?? null, en: data.body_en ?? null } }
export const legalDraft: Handler = async (c, request) => { const { kind, ar, en } = await bodies(c, request); await legal.saveDraft(c, kind, ar, en); return success(c.t('حُفظت المسودة — لم يتغير شيء في الصفحة العامة')) }
export const legalPublish: Handler = async (c, request) => {
  const { kind, ar, en } = await bodies(c, request), n = await legal.publish(c, kind, ar, en)
  await log(c, 'website.legal.publish', c.t('نشر :page — الإصدار :n', { page: legal.title(kind, 'ar'), n }))
  return success(c.t('نُشرت الصفحة — الإصدار :n', { n }))
}
export const legalRestore: Handler = async (c) => {
  const kind = String(c.http.params.kind)
  legal.known(kind)
  const n = await legal.restore(c, kind)
  if (n === null) return { back: true, flash: { error: c.t('لا إصدار سابق لهذه الصفحة') } }
  await log(c, 'website.legal.restore', c.t('أعاد :page إلى نصه السابق — الإصدار :n', { page: legal.title(kind, 'ar'), n }))
  return success(c.t('أُعيد النص السابق — الإصدار :n', { n }))
}
