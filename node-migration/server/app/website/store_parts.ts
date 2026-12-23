/** C9 — ما يبنيه التاجر في متجر Ribbon بيده: المجموعات، والصفحات المخصّصة، والقائمة، والشريط المصوّر، وترتيبُ شريط المتجر، والتذييل، وما يفتحه كلُّ رابط */
import { existsSync, readFileSync } from 'node:fs'
import { mbStrlen, strlen } from '../core/validation/php.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { diskPath } from '../console/support/files.js'
import { laravelBase } from '../t4/env.js'
import { Y } from '../reports/php.js'
import { count, rows } from './base.js'
import { K } from './constants.js'
import { imageSize } from './image_size.js'
import { at, bool, decode, encode, flag, fromJs, idOf, intval, isArr, isId, isList, isScalar, lines, looseInt, refuse, str, string, text, tokens, trim, uniq, type PhpValue, type Shop, type Site } from './json.js'
import { now } from './schedule.js'
import { about, hours, ids } from './store_lists.js'
import { auditUrl } from './seo.js'
import type { Texts } from './ribbon_texts.js'

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/, SHORT_ID = /^[a-z0-9]{1,16}$/, SFX = ['_ar', '_en'] as const
const sfxOf = (lang: string) => (lang === 'en' ? '_en' : '_ar')
type Pair<K1 extends string> = Record<`${K1}_ar` | `${K1}_en`, string>
const pair = <F extends string>(v: PhpValue, f: F, read: (x: PhpValue) => string = text) => ({ [`${f}_ar`]: read(at(v, `${f}_ar`)), [`${f}_en`]: read(at(v, `${f}_en`)) }) as Pair<F>
const either = (v: any, f: string, lang: string): string => { const mine = v[f + sfxOf(lang)]; return mine !== '' ? mine : v[f + (lang === 'en' ? '_ar' : '_en')] }
const SHOWN = 'business_id = $1 and deleted_at is null and active and published'

// ───── StoreMedia ─────
const FITS: string[] = K.StoreMedia.FITS
export const fit = (raw: string | null | undefined): string => (raw === K.StoreMedia.CONTAIN ? K.StoreMedia.CONTAIN : K.StoreMedia.COVER)
const prefixes = (bid: number) => [`${laravelBase}/storage/website/${bid}/`, `/storage/website/${bid}/`]
const fileOf = (bid: number, url: string): string | null => { const p = prefixes(bid).find((x) => url.startsWith(x)); return p ? url.slice(p.length) : null }
/** صورةٌ من مجلّد المتجر، أو لا صورة */
export function owned(bid: number, url: string): boolean {
  if (url === '') return true
  const f = fileOf(bid, url)
  return f !== null && /^[A-Za-z0-9][A-Za-z0-9._-]{0,190}$/.test(f) && !f.includes('..')
}
export function size(bid: number, url: string): { w: number; h: number } | null {
  if (url === '' || !owned(bid, url)) return null
  const path = diskPath('public', `website/${bid}/${fileOf(bid, url)}`)
  return existsSync(path) ? imageSize(readFileSync(path)) : null
}
const fitOf = (v: PhpValue): string => (typeof v === 'string' && FITS.includes(v) ? v : '')

// ───── StoreCollections ─────
const CO = K.StoreCollections
export type Collection = Pair<'title'> & Pair<'desc'> & { slug: string; image: string; fit: string; visible: boolean; in_row: boolean; products: number[] }
export function collectionsFrom(raw: string): Collection[] {
  const list = decode(raw), seen = new Set<string>(), out: Collection[] = []
  for (const c of isList(list) ? list.values().slice(0, CO.MAX) : []) {
    if (!isArr(c)) continue
    const slug = text(at(c, 'slug')), title = pair(c, 'title')
    if (!SLUG.test(slug) || seen.has(slug)) continue
    seen.add(slug)
    if (title.title_ar === '' && title.title_en === '') continue
    const products = at(c, 'products'), listed = isArr(products) ? products.values() : products === null ? [] : [products]
    out.push({ slug, ...title, ...pair(c, 'desc'), image: text(at(c, 'image')), fit: fitOf(at(c, 'fit')), visible: bool(at(c, 'visible'), true), in_row: bool(at(c, 'in_row'), true), products: ids(listed.filter(isScalar).map((v) => str(v)).join(','), CO.MAX_PRODUCTS) })
  }
  return out
}
export const allCollections = ({ site }: Site) => collectionsFrom(site[CO.KEY])
export const collections = (s: Site) => allCollections(s).filter((c) => c.visible)
export const collectionTitle = (c: Collection, lang: string) => either(c, 'title', lang)
export const collectionDescription = (c: Collection, lang: string): string => (lang === 'en' ? c.desc_en : c.desc_ar)
export async function collectionsValidated(c: Shop, raw: PhpValue): Promise<string> {
  const no = (m: string, o?: Record<string, unknown>) => refuse(c, CO.KEY, c.t(m, o)), bad = () => no('قائمة المجموعات غير صالحة — أعد فتح المحرّر واحفظ من جديد.')
  if (raw === null || raw === '') return ''
  if (typeof raw !== 'string' || strlen(raw) > CO.RAW_MAX) return bad()
  const list = decode(raw)
  if (!isList(list)) return bad()
  if (list.size > CO.MAX) no('أنشئ حتى :max مجموعة فقط.', { max: CO.MAX })
  const slugs = new Set<string>(), out: any[] = []
  list.values().forEach((v, i) => {
    if (!isArr(v)) bad()
    const n = i + 1, slug = text(at(v, 'slug'))
    if (!SLUG.test(slug)) no('رابط المجموعة :n غير صالح — حروفٌ إنجليزية صغيرة وأرقام وشرطة.', { n })
    if (slugs.has(slug)) no('رابطان لمجموعتين بالاسم نفسه «:slug» — لكلّ مجموعةٍ رابطها.', { slug })
    slugs.add(slug)
    const title = pair(v, 'title'), desc = pair(v, 'desc'), image = text(at(v, 'image')), tail = { visible: flag(at(v, 'visible'), true), in_row: flag(at(v, 'in_row'), true) }
    if (title.title_ar === '' && title.title_en === '') no('اكتب اسمًا للمجموعة :n — بالعربية أو بالإنجليزية.', { n })
    if (Object.values(title).some((s) => mbStrlen(s) > CO.TITLE_MAX)) no('اسم المجموعة :n أطول من :max حرفًا.', { n, max: CO.TITLE_MAX })
    if (Object.values(desc).some((s) => mbStrlen(s) > CO.DESC_MAX)) no('وصف المجموعة :n أطول من :max حرفًا.', { n, max: CO.DESC_MAX })
    if (!owned(c.bid, image)) no('صورة المجموعة :n ليست من صور متجرك — ارفعها من المحرّر.', { n })
    const f = text(at(v, 'fit'))
    if (f !== '' && !FITS.includes(f)) no('طريقة عرض صورة المجموعة :n غير صالحة.', { n })
    const given = at(v, 'products') ?? fromJs([])
    if (!isList(given) || given.values().some((x) => !isId(x) || idOf(x) <= 0)) return no('أصناف المجموعة :n غير صالحة — أعد اختيارها.', { n })
    const products = uniq(given.values().map(idOf))
    if (products.length > CO.MAX_PRODUCTS) no('اختر حتى :max منتجًا في المجموعة :n.', { max: CO.MAX_PRODUCTS, n })
    out.push({ slug, ...title, ...desc, image, ...(f !== '' ? { fit: f } : {}), ...tail, products })
  })
  const wanted = uniq(out.flatMap((x) => x.products))
  if (wanted.length) {
    const mine = new Set((await rows('select id from products where business_id = $1 and deleted_at is null and id = any($2)', [c.bid, wanted])).map((p) => p.id))
    for (const x of out) if (x.products.some((id: number) => !mine.has(id))) no('منتجٌ في مجموعة «:name» ليس من منتجاتك — أزله واختر من منتجاتك.', { name: x.title_ar !== '' ? x.title_ar : x.title_en })
  }
  return out.length ? encode(out) : ''
}

// ───── StoreTarget: ما يفتحه الرابط ─────
const TA = K.StoreTarget
export type Target = { type: string; value: string | number }
const BY_SLUG: string[] = TA.BY_SLUG, BY_ID: string[] = TA.BY_ID
export const external = (url: string) => /^https?:\/\//.test(url)
export function safeUrl(raw: string): string | null {
  const url = trim(raw)
  if (url === '' || strlen(url) > TA.URL_MAX || /[\s\x00-\x1F\x7F\x85\\<>"']/u.test(url)) return null
  if (url.startsWith('/')) return url.startsWith('//') ? null : url
  if (!external(url)) return null
  const host = /^https?:\/\/(?:[^/?#]*@)?([^/?#:]+)/.exec(url)?.[1] ?? ''
  return host.includes('.') && auditUrl(url) !== null ? url : null
}
export function targetFrom(v: PhpValue): Target | null {
  if (!isArr(v)) return null
  const type = string(at(v, 'type')), value = at(v, 'value') ?? ''
  if (!TA.LINKS.includes(type)) return null
  if (type === TA.URL) { const url = typeof value === 'string' ? safeUrl(value) : null; return url === null ? null : { type, value: url } }
  return { type, value: BY_SLUG.includes(type) ? (isScalar(value) ? str(value) : '') : BY_ID.includes(type) ? looseInt(value) : '' }
}
export const sameTarget = (a: Target | null, b: Target | null) => a !== null && b !== null && a.type === b.type && String(a.value) === String(b.value)
export async function hrefs(s: Site, base: string, lang: string, targets: (Target | null)[]): Promise<(string | null)[]> {
  const wanted = (type: string) => uniq(targets.filter((t) => t?.type === type && Number(t.value) > 0).map((t) => Number(t!.value)))
  const found = async (type: string, sql: string) => { const list = wanted(type); return new Set(list.length ? (await rows(sql, [s.bid, list])).map((r) => r.id) : []) }
  const products = await found('product', `select id from products where ${SHOWN} and id = any($2)`)
  const categories = await found('category', `select id from categories where business_id = $1 and id = any($2) and id in (select category_id from products where ${SHOWN})`)
  const slugs = (type: string, list: () => { slug: string }[]) => new Set(targets.some((t) => t?.type === type) ? list().map((x) => x.slug) : [])
  const cols = slugs('collection', () => collections(s)), pages = slugs('page', () => customPages(s))
  const out: (string | null)[] = []
  for (const t of targets) {
    const v = t?.value as any
    out.push(
      t === null ? null
      : t.type === 'home' ? `${base}/` : t.type === 'shop' ? `${base}/shop` : t.type === 'best' ? `${base}/shop?view=${K.StoreHeader.VIEW_BEST}`
      : t.type === 'about' || t.type === 'contact' ? ((await hasPage(s, t.type, lang)) ? `${base}/${t.type}` : null)
      : t.type === 'collection' ? (cols.has(v) ? `${base}/shop?${CO.QUERY}=${v}` : null)
      : t.type === 'page' ? (pages.has(v) ? `${base}/${PG.PATH}/${v}` : null)
      : t.type === 'category' ? (categories.has(v) ? `${base}/shop?cat=${v}` : null)
      : t.type === 'product' ? (products.has(v) ? `${base}/p/${v}` : null)
      : t.type === TA.URL ? (external(v) ? v : base + v) : null
    )
  }
  return out
}
type Checked = { target: Target; why: null } | { target: null; why: 'type' | 'url' | 'missing' }
export async function checkedTarget(bid: number, v: PhpValue, cols: string[], pages: string[], types: string[] = TA.TYPES): Promise<Checked> {
  const type = string(at(isArr(v) ? v : null, 'type')), value = at(isArr(v) ? v : null, 'value') ?? ''
  if (!types.includes(type) || !TA.LINKS.includes(type)) return { target: null, why: 'type' }
  if (type === TA.URL) { const url = typeof value === 'string' ? safeUrl(value) : null; return url === null ? { target: null, why: 'url' } : { target: { type, value: url }, why: null } }
  const id = isId(value) ? idOf(value) : 0
  const ok = type === 'collection' ? typeof value === 'string' && cols.includes(value) : type === 'page' ? typeof value === 'string' && pages.includes(value)
    : type === 'category' ? id > 0 && (await count('select count(*) from categories where business_id = $1 and id = $2', [bid, id])) > 0
    : type === 'product' ? id > 0 && (await count(`select count(*) from products where ${SHOWN} and id = $2`, [bid, id])) > 0 : true
  return ok ? { target: { type, value: BY_SLUG.includes(type) ? str(value) : BY_ID.includes(type) ? id : '' }, why: null } : { target: null, why: 'missing' }
}

// ───── StoreCustomPages ─────
const PG = K.StoreCustomPages
export type Block = { type: string; [more: string]: any }
export type Page = Pair<'title'> & Pair<'intro'> & { slug: string; kind: string; blocks: Block[]; visible: boolean }
const at2 = (v: PhpValue, fields: string[]) => Object.assign({}, ...fields.map((f) => pair(v, f, lines)))
const legacyBlocks = (p: PhpValue): PhpValue[] => {
  const out: PhpValue[] = [], sections = at(p, 'sections'), cta = at(p, 'cta')
  if (lines(at(p, 'image')) !== '') out.push(fromJs(new Map<string, any>([['type', 'image'], ['image', at(p, 'image')], ['fit', at(p, 'fit') ?? '']])))
  // ‎['type' => …] + $s‎: ما في القسم لا يغلب النوعَ ولا الموضع
  for (const x of isArr(sections) ? sections.values() : []) out.push(isArr(x) ? merged([['type', 'textimage'], ['layout', 'side']], x) : x)
  if (isArr(cta) && (lines(at(cta, 'label_ar')) !== '' || lines(at(cta, 'label_en')) !== '')) out.push(merged([['type', 'button']], cta))
  return out
}
function merged(first: [string, PhpValue][], rest: PhpValue): PhpValue { const m = fromJs(new Map(first)) as any; for (const [k, v] of (rest as any).entries()) if (!m.has(k)) m.set(k, v); return m }
function readBlock(b: PhpValue): Block | null {
  const type = string(at(b, 'type')), f = fitOf(at(b, 'fit')), image = () => ({ image: lines(at(b, 'image')), fit: f })
  switch (type) {
    case 'heading': return { type, ...at2(b, ['text']) }
    case 'text': return { type, ...at2(b, ['body']) }
    case 'image': return { type, ...image() }
    case 'gallery': { const v = at(b, 'images'); return { type, images: (isArr(v) ? v.values() : []).map(lines).filter((u) => u !== '').slice(0, PG.MAX_GALLERY), fit: f } }
    case 'textimage': { const l = string(at(b, 'layout')); return { type, ...image(), layout: PG.LAYOUTS.includes(l) ? l : 'side', ...at2(b, ['title', 'body']) } }
    case 'products': { const v = at(b, 'products'); return { type, ...at2(b, ['title']), products: uniq((isArr(v) ? v.values() : []).map(looseInt).filter((n) => n > 0)).slice(0, PG.MAX_PRODUCTS) } }
    case 'collection': return { type, slug: lines(at(b, 'slug')), ...at2(b, ['title']) }
    case 'button': { const target = targetFrom(at(b, 'target')); return target === null ? null : { type, ...at2(b, ['label']), target } }
    case 'promo': return { type, ...image(), ...at2(b, ['title', 'body', 'label']), target: targetFrom(at(b, 'target')) }
    default: return null
  }
}
export function pagesFrom(raw: string): Page[] {
  const list = raw === '' ? null : decode(raw), seen = new Set<string>(), out: Page[] = []
  for (const p of isList(list) ? list.values().slice(0, PG.MAX) : []) {
    if (!isArr(p)) continue
    const slug = lines(at(p, 'slug')), title = pair(p, 'title', lines)
    if (!SLUG.test(slug) || seen.has(slug) || (title.title_ar === '' && title.title_en === '')) continue
    seen.add(slug)
    const legacy = !p.has('blocks'), kind = string(at(p, 'kind')), blocks = at(p, 'blocks')
    out.push({
      slug, kind: legacy ? PG.LEGACY_KIND : Object.hasOwn(PG.KINDS, kind) ? kind : 'mixed', ...title, ...pair(p, 'intro', lines),
      blocks: (legacy ? legacyBlocks(p) : isArr(blocks) ? blocks.values() : []).slice(0, PG.MAX_BLOCKS).map((b) => (isArr(b) ? readBlock(b) : null)).filter((b) => b !== null), visible: bool(at(p, 'visible'), true),
    })
  }
  return out
}
export const allPages = ({ site }: Site) => pagesFrom(site[PG.KEY])
export const customPages = (s: Site) => allPages(s).filter((p) => p.visible)
export const pageTitle = (p: Page, lang: string) => either(p, 'title', lang)
export const pageProductIds = (pages: Page[]): number[] => uniq(pages.flatMap((p) => p.blocks.filter((b) => b.type === 'products').flatMap((b) => b.products)))
export async function pagesValidated(c: Shop, raw: PhpValue, cols: Collection[]): Promise<string> {
  const no = (m: string, o?: Record<string, unknown>) => refuse(c, PG.KEY, c.t(m, o)), bad = () => no('الصفحات غير صالحة — أعد فتح المحرّر واحفظ من جديد.')
  if (raw === null || raw === '') return ''
  if (typeof raw !== 'string' || strlen(raw) > PG.RAW_MAX) return bad()
  const list = decode(raw)
  if (!isList(list)) return bad()
  if (list.size > PG.MAX) no('أنشئ حتى :max صفحة فقط.', { max: PG.MAX })
  const slugs: string[] = []
  list.values().forEach((p, i) => { const slug = isArr(p) ? lines(at(p, 'slug')) : ''; if (!SLUG.test(slug) || slugs.includes(slug)) no('رابط الصفحة :n غير صالح — أعد فتح المحرّر واحفظ من جديد.', { n: i + 1 }); slugs.push(slug) })
  const colSlugs = cols.map((x) => x.slug), out: Page[] = []
  for (const [i, p] of list.values().entries()) {
    const n = i + 1, title = pair(p, 'title', lines), intro = pair(p, 'intro', lines)
    for (const [v, max] of [[title, PG.TITLE_MAX], [intro, PG.INTRO_MAX]] as const) if (Object.values(v).some((s) => mbStrlen(s) > max)) no('نصّ الصفحة :n أطول من :max حرفًا.', { n, max })
    const page = title.title_ar !== '' ? title.title_ar : title.title_en
    if (page === '') no('اكتب اسمًا للصفحة :n — بالعربية أو بالإنجليزية.', { n })
    const legacy = !(p as any).has('blocks'), kind = legacy ? PG.LEGACY_KIND : string(at(p, 'kind'))
    if (!Object.hasOwn(PG.KINDS, kind)) no('نوع صفحة «:page» غير معروف — اختره من جديد.', { page })
    const given = legacy ? fromJs(legacyBlocks(p)) : at(p, 'blocks')
    if (!isList(given)) return no('محتوى صفحة «:page» غير صالح — أعد فتح المحرّر واحفظ من جديد.', { page })
    if (given.size > PG.MAX_BLOCKS) no('أضف حتى :max وحدة في صفحة «:page».', { max: PG.MAX_BLOCKS, page })
    const blocks: Block[] = []
    for (const [j, b] of given.values().entries()) {
      const say = (why: string, o?: Record<string, unknown>) => no('في صفحة «:page»، الوحدة :m: :why', { page, m: j + 1, why: c.t(why, o) }), type = string(at(isArr(b) ? b : null, 'type'))
      if (!PG.BLOCKS.includes(type)) say('نوعها غير معروف.')
      if (!PG.KINDS[kind].includes(type)) say('لا تناسب نوع الصفحة — غيّر نوعها أو احذف الوحدة.')
      blocks.push(await checkedBlock(c, type, b, say, colSlugs, slugs))
    }
    out.push({ slug: slugs[i], kind, ...title, ...intro, blocks, visible: flag(at(p, 'visible'), true) })
  }
  const products = pageProductIds(out)
  if (products.length && (await count('select count(*) from products where business_id = $1 and deleted_at is null and id = any($2)', [c.bid, products])) !== products.length) no('منتجٌ في الصفحات ليس من منتجاتك — اختره من جديد.')
  return out.length ? encode(out) : ''
}
type Say = (why: string, o?: Record<string, unknown>) => never
async function checkedBlock(c: Shop, type: string, b: PhpValue, say: Say, cols: string[], pages: string[]): Promise<Block> {
  const read = (fields: Record<string, number>) => { const v: Record<string, string> = {}; for (const [f, max] of Object.entries(fields)) for (const s of SFX) { v[f + s] = lines(at(b, f + s)); if (mbStrlen(v[f + s]) > max) say('النصّ أطول من :max حرفًا.', { max }) } return v }
  const empty = (v: Record<string, string>, fields: string[]) => fields.every((f) => v[`${f}_ar`] === '' && v[`${f}_en`] === '')
  const picture = (raw: PhpValue, how: PhpValue) => {
    const image = lines(raw), f = lines(how)
    if (!owned(c.bid, image)) say('الصورة ليست من صور متجرك — ارفعها من المحرّر.')
    if (f !== '' && !FITS.includes(f)) say('طريقة عرض الصورة غير صالحة — اختر «كاملة» أو «ملء الإطار».')
    return { image, fit: f }
  }
  const mine = () => picture(at(b, 'image'), at(b, 'fit'))
  const target = async () => {
    const r = await checkedTarget(c.bid, at(b, 'target'), cols, pages, TA.LINKS)
    if (r.why === 'url') say('الرابط غير صالح — اكتب رابطًا يبدأ بـ https:// أو بـ /.')
    return r.target ?? say('ما يفتحه الزرّ ليس في متجرك — اختر وجهته من جديد.')
  }
  switch (type) {
    case 'heading': { const v = read({ text: PG.HEADING_MAX }); if (empty(v, ['text'])) say('اكتب العنوان أو احذف الوحدة.'); return { type, ...v } }
    case 'text': { const v = read({ body: PG.BODY_MAX }); if (empty(v, ['body'])) say('اكتب النصّ أو احذف الوحدة.'); return { type, ...v } }
    case 'image': { const p = mine(); if (p.image === '') say('ارفع الصورة أو احذف الوحدة.'); return { type, ...p } }
    case 'gallery': {
      const images = at(b, 'images')
      if (!isList(images) || !images.size) return say('أضف صورةً واحدةً على الأقلّ أو احذف المعرض.')
      if (images.size > PG.MAX_GALLERY) say('أضف حتى :max صورة في المعرض.', { max: PG.MAX_GALLERY })
      const f = picture('', at(b, 'fit')).fit, urls = images.values().map((u) => picture(u, '').image).filter((u) => u !== '')
      if (!urls.length) say('أضف صورةً واحدةً على الأقلّ أو احذف المعرض.')
      return { type, images: urls, fit: f }
    }
    case 'textimage': {
      const v = read({ title: PG.SECTION_TITLE_MAX, body: PG.BODY_MAX }), p = mine(), layout = at(b, 'layout') ?? 'side'
      if (typeof layout !== 'string' || !PG.LAYOUTS.includes(layout)) say('مكان الصورة غير صالح — اختر «بجانب النص» أو «فوق النص».')
      if (p.image === '' && empty(v, ['title', 'body'])) say('القسم فارغ — أضف صورةً أو نصًّا، أو احذفه.')
      return { type, ...p, layout, ...v }
    }
    case 'products': {
      const v = read({ title: PG.SECTION_TITLE_MAX }), raw = at(b, 'products')
      if (!isList(raw) || raw.values().some((x) => !isId(x))) return say('المنتجات المختارة غير صالحة — اخترها من جديد.')
      const products = uniq(raw.values().map(idOf).filter((n) => n > 0))
      if (!products.length) say('اختر منتجًا واحدًا على الأقلّ أو احذف الوحدة.')
      if (products.length > PG.MAX_PRODUCTS) say('اختر حتى :max منتجًا في الوحدة.', { max: PG.MAX_PRODUCTS })
      return { type, ...v, products }
    }
    case 'collection': { const v = read({ title: PG.SECTION_TITLE_MAX }), slug = lines(at(b, 'slug')); if (!cols.includes(slug)) say('اختر مجموعةً من مجموعاتك.'); return { type, slug, ...v } }
    case 'button': { const v = read({ label: PG.CTA_MAX }); if (empty(v, ['label'])) say('اكتب نصّ الزرّ أو احذفه.'); return { type, ...v, target: await target() } }
    default: {
      const v = read({ title: PG.SECTION_TITLE_MAX, body: PG.BODY_MAX, label: PG.CTA_MAX }), p = mine(), to = empty(v, ['label']) ? null : await target()
      if (p.image === '' && empty(v, ['title', 'body'])) say('العرض فارغ — أضف عنوانًا أو نصًّا أو صورة.')
      return { type, ...p, ...v, target: to }
    }
  }
}
type Picture = { url: string; fit: string; w: number | null; h: number | null }
/** الصفحةُ كما تُرسم للزائر: ما لا شيءَ فيه بلغته لا يُرسم */
export async function pageView(s: Site, p: Page, lang: string, base: string) {
  const x = sfxOf(lang), asked = p.blocks.map((b) => ((b.type === 'button' || b.type === 'promo') && b.target !== null && b[`label${x}`] !== '' ? (b.target as Target) : null))
  const to = asked.some((t) => t) ? await hrefs(s, base, lang, asked) : [], cols = new Map(collections(s).map((c) => [c.slug, c]))
  const image = (url: string, f: string): Picture | null => { if (url === '') return null; const d = size(s.bid, url); return { url, fit: fit(f), w: d?.w ?? null, h: d?.h ?? null } }
  const link = (label: string, href: string) => ({ label, href, external: external(href) })
  let side = 0, first: Picture | null = null
  const blocks: any[] = []
  p.blocks.forEach((b, i) => {
    const title = b[`title${x}`], body = b[`body${x}`], href = to[i] ?? null
    let v: any = null
    if (b.type === 'heading') v = b[`text${x}`] === '' ? null : { text: b[`text${x}`] }
    else if (b.type === 'text') v = body === '' ? null : { body }
    else if (b.type === 'image') { const img = image(b.image, b.fit); v = img && { image: img } }
    else if (b.type === 'gallery') { const images = b.images.map((u: string) => image(u, b.fit)).filter(Boolean); v = images.length ? { images, fit: fit(b.fit) } : null }
    else if (b.type === 'textimage') { const img = image(b.image, b.fit); v = img === null && title === '' && body === '' ? null : { title, body, image: img, layout: b.layout, flip: false } }
    else if (b.type === 'products') v = b.products.length ? { title, ids: b.products } : null
    else if (b.type === 'collection') { const c = cols.get(b.slug); v = c ? { title: title !== '' ? title : collectionTitle(c, lang), ids: c.products, href: `${base}/shop?${CO.QUERY}=${b.slug}` } : null }
    else if (b.type === 'button') v = href === null ? null : link(b[`label${x}`], href)
    else if (b.type === 'promo') { const img = image(b.image, b.fit), button = href === null ? null : link(b[`label${x}`], href); v = img === null && title === '' && body === '' && button === null ? null : { title, body, image: img, button } }
    if (v === null) return
    if (b.type === 'textimage' && v.image !== null && v.layout === 'side') v.flip = side++ % 2 === 1
    first ??= v.image ?? v.images?.[0] ?? null
    blocks.push({ type: b.type, ...v })
  })
  return { slug: p.slug, kind: p.kind, title: pageTitle(p, lang), intro: p[`intro${x}`], blocks, visible: p.visible, image: first as Picture | null }
}

// ───── StoreVisualBar ─────
const VB = K.StoreVisualBar
export type Card = Pair<'title'> & Pair<'sub'> & Pair<'cta'> & { image: string; fit: string; target: Target; visible: boolean }
export function barFrom(raw: string): { on: boolean; pages: string; cards: Card[] } {
  const bar = raw === '' ? null : decode(raw)
  if (!isArr(bar) || bar.isList()) return { on: false, pages: VB.ON_HOME, cards: [] }
  const list = at(bar, 'cards'), cards: Card[] = [], pages = string(at(bar, 'pages'))
  for (const v of isArr(list) ? list.values().slice(0, VB.MAX_CARDS) : []) {
    const target = isArr(v) ? targetFrom(at(v, 'target')) : null
    if (target === null || !VB.TARGETS.includes(target.type)) continue
    cards.push({ image: text(at(v, 'image')), fit: fitOf(at(v, 'fit')), target, visible: bool(at(v, 'visible'), true), ...pair(v, 'title'), ...pair(v, 'sub'), ...pair(v, 'cta') })
  }
  return { on: bool(at(bar, 'on'), false), pages: VB.PAGES.includes(pages) ? pages : VB.ON_HOME, cards }
}
export async function barCards(s: Site, lang: string, base: string, page: string) {
  const bar = barFrom(s.site[VB.KEY]), x = sfxOf(lang) as '_ar' | '_en'
  if (!bar.on || !(bar.pages === VB.ON_BROWSE ? VB.BROWSING : [NA.HOME]).includes(page)) return []
  const cards = bar.cards.filter((c) => c.visible && c[`title${x}`] !== '')
  if (!cards.length) return []
  const to = await hrefs(s, base, lang, cards.map((c) => c.target))
  return cards.flatMap((c, i) => {
    if (to[i] === null) return []
    const col = c.image === '' && c.target.type === 'collection' ? collections(s).find((z) => z.slug === c.target.value) : undefined
    const image = col ? col.image : c.image
    return [{ href: to[i]!, image: image !== '' ? image : null, fit: fit(c.image === '' && c.target.type === 'collection' ? (col?.fit ?? '') : c.fit), title: c[`title${x}`], sub: c[`sub${x}`], cta: c[`cta${x}`] }]
  })
}
export async function barValidated(c: Shop, raw: PhpValue, cols: Collection[], pages: Page[]): Promise<string> {
  const no = (m: string, o?: Record<string, unknown>) => refuse(c, VB.KEY, c.t(m, o)), bad = () => no('الشريط المصوّر غير صالح — أعد فتح المحرّر واحفظ من جديد.')
  if (raw === null || raw === '') return ''
  if (typeof raw !== 'string' || strlen(raw) > VB.RAW_MAX) return bad()
  const bar = decode(raw)
  if (!isArr(bar) || bar.isList()) return bad()
  const where = text(at(bar, 'pages') ?? VB.ON_HOME), list = at(bar, 'cards') ?? fromJs([])
  if (!VB.PAGES.includes(where)) no('اختر أين يظهر الشريط: الرئيسية وحدها أو كل صفحات التصفّح.')
  if (!isList(list)) return bad()
  if (list.size > VB.MAX_CARDS) no('أضف حتى :max بطاقة فقط.', { max: VB.MAX_CARDS })
  const cards = []
  for (const [i, v] of list.values().entries()) {
    const n = i + 1
    if (!isArr(v)) bad()
    const image = text(at(v, 'image')), said: Record<string, string> = {}
    for (const [f, max] of [['title', VB.TITLE_MAX], ['sub', VB.SUB_MAX], ['cta', VB.CTA_MAX]]) for (const s of SFX) { said[f + s] = text(at(v, f + s)); if (mbStrlen(said[f + s]) > max) no('نصّ البطاقة :n أطول من :max حرفًا.', { n, max }) }
    if (said.title_ar === '' && said.title_en === '') no('اكتب عنوانًا للبطاقة :n — بالعربية أو بالإنجليزية.', { n })
    if (!owned(c.bid, image)) no('صورة البطاقة :n ليست من صور متجرك — ارفعها من المحرّر.', { n })
    const r = await checkedTarget(c.bid, at(v, 'target'), cols.map((x) => x.slug), pages.map((x) => x.slug))
    if (r.why === 'type') no('اختر ما تفتحه البطاقة :n — مجموعةً أو فئةً أو منتجًا أو صفحةً من متجرك.', { n })
    if (r.target === null) no('ما تفتحه البطاقة :n ليس في متجرك — اختر وجهتها من جديد.', { n })
    const f = text(at(v, 'fit'))
    if (f !== '' && !FITS.includes(f)) no('طريقة عرض صورة البطاقة :n غير صالحة.', { n })
    cards.push({ image, ...said, target: r.target, visible: flag(at(v, 'visible'), true), ...(f !== '' ? { fit: f } : {}) })
  }
  return encode({ on: flag(at(bar, 'on'), false), pages: where, cards })
}

// ───── StoreNav ─────
const NA = K.StoreNav, ALL: string[] = NA.ALL
export type MenuItem = { type: string; key?: string; id?: string; title_ar?: string; title_en?: string; target?: Target; visible?: boolean }
/** الصفحتان الاختياريّتان المسموحتان — الفراغُ كلتاهما */
export const pagesAllowed = (raw: string): string[] => (trim(raw) === '' ? NA.OPTIONAL : uniq(raw.split(',').map(trim).filter((p) => NA.OPTIONAL.includes(p))))
export type Identity = { phone: string | null; whatsapp: string | null; email: string | null; address: string | null; [more: string]: any }
let identityOf: (bid: number) => Promise<Identity>
/** هويّةُ المتجر (MerchantData) تُحقن كي لا تدور الوحدات */
export const setIdentity = (f: typeof identityOf) => { identityOf = f }
export async function contactLines(s: Site, lang = 'ar'): Promise<Record<string, string>> {
  const i = await identityOf(s.bid)
  return Object.fromEntries(Object.entries({ phone: i.phone, whatsapp: i.whatsapp, email: i.email, address: i.address, hours: hours(s, lang) }).filter(([, v]) => trim(v ?? '') !== '')) as Record<string, string>
}
export const shelf = async (bid: number) => (await rows(`select 1 from products where ${SHOWN} limit 1`, [bid])).length > 0
export async function hasPage(s: Site, page: string, lang = 'ar'): Promise<boolean> {
  if (page === NA.HOME) return true
  if (page === NA.SHOP) return shelf(s.bid)
  if (!pagesAllowed(s.site.store_pages).includes(page)) return false
  return page === NA.ABOUT ? about(s, lang) !== '' : Object.keys(await contactLines(s)).length > 0
}
export function menuFrom(raw: string): MenuItem[] {
  const list = raw === '' ? null : decode(raw)
  if (!isList(list) || !list.size) return []
  const out: MenuItem[] = [], pages: string[] = [], seen = new Set<string>()
  for (const v of list.values()) {
    if (!isArr(v)) continue
    const type = at(v, 'type'), key = string(at(v, 'key')), id = string(at(v, 'id'))
    if (type === 'page' && ALL.includes(key) && !pages.includes(key)) { pages.push(key); out.push({ type, key }); continue }
    const target = type === 'link' ? targetFrom(at(v, 'target')) : null
    if ((type !== 'link' && type !== 'label') || (type === 'link' && target === null) || !SHORT_ID.test(id) || seen.has(id) || seen.size >= NA.MAX_LINKS) continue
    const title = pair(v, 'title')
    if (title.title_ar === '' && title.title_en === '') continue
    seen.add(id)
    out.push({ type, id, ...title, ...(type === 'link' ? { target: target! } : {}), visible: bool(at(v, 'visible'), true) })
  }
  return [...out, ...ALL.filter((p) => !pages.includes(p)).map((key) => ({ type: 'page', key }))]
}
export const menu = ({ site }: Site) => menuFrom(site[NA.MENU])
export type NavLink = { key: string; label: string; href: string | null; current: boolean; external: boolean }
export async function navLinks(s: Site, base: string, t: Texts, current = 'home', lang = 'ar', here: Target | null = null): Promise<NavLink[]> {
  const items = menu(s), out: NavLink[] = []
  const pageLink = (page: string, on: boolean): NavLink => ({ key: page, label: t[NA.LABELS[page]] ?? page, href: base + NA.PATHS[page], current: on, external: false })
  if (!items.length) {
    for (const page of ALL) if (await hasPage(s, page, lang)) out.push(pageLink(page, page === current))
    return out.length > 1 ? out : []
  }
  const links = items.filter((i) => i.type === 'link' && i.visible), to = await hrefs(s, base, lang, links.map((i) => i.target!))
  const hrefOf = new Map(links.map((l, k) => [l.id, to[k]])), lit = links.find((l, k) => to[k] !== null && sameTarget(l.target!, here))?.id ?? null
  for (const i of items) {
    if (i.type === 'page') { if (await hasPage(s, i.key!, lang)) out.push(pageLink(i.key!, lit === null && i.key === current)); continue }
    const label = either(i, 'title', lang)
    if (i.type === 'label') { if (i.visible) out.push({ key: `label-${i.id}`, label, href: null, current: false, external: false }); continue }
    const href = hrefOf.get(i.id) ?? null
    if (href !== null) out.push({ key: `link-${i.id}`, label, href, current: lit === i.id, external: external(href) })
  }
  return out.length > 1 ? out : []
}
export async function menuValidated(c: Shop, raw: PhpValue, cols: Collection[], pages: Page[]): Promise<string> {
  const no = (m: string, o?: Record<string, unknown>) => refuse(c, NA.MENU, c.t(m, o)), bad = () => no('القائمة الرئيسية غير صالحة — أعد فتح المحرّر واحفظ من جديد.')
  if (raw === null || raw === '') return ''
  if (typeof raw !== 'string' || strlen(raw) > NA.MENU_RAW_MAX) return bad()
  const list = decode(raw)
  if (!isList(list)) return bad()
  const out: MenuItem[] = [], seen: string[] = [], taken = new Set<string>()
  let n = 0
  for (const v of list.values()) {
    if (!isArr(v)) bad()
    const type = at(v, 'type')
    if (type === 'page') { const key = string(at(v, 'key')); if (!ALL.includes(key) || seen.includes(key)) bad(); seen.push(key); out.push({ type, key }); continue }
    if (type !== 'link' && type !== 'label') return bad()
    n++
    if (n > NA.MAX_LINKS) no('أضف حتى :max عناصر في القائمة فقط.', { max: NA.MAX_LINKS })
    const id = string(at(v, 'id')), title = pair(v, 'title'), visible = flag(at(v, 'visible'), true)
    if (!SHORT_ID.test(id) || taken.has(id)) bad()
    taken.add(id)
    if (title.title_ar === '' && title.title_en === '') no('اكتب اسمًا للعنصر :n في القائمة — بالعربية أو بالإنجليزية.', { n })
    if (Object.values(title).some((s) => mbStrlen(s) > NA.LINK_TITLE_MAX)) no('اسم العنصر :n في القائمة أطول من :max حرفًا.', { n, max: NA.LINK_TITLE_MAX })
    if (type === 'label') { out.push({ type, id, ...title, visible }); continue }
    const r = await checkedTarget(c.bid, at(v, 'target'), cols.map((x) => x.slug), pages.map((x) => x.slug), TA.LINKS)
    if (r.why === 'type') no('اختر ما يفتحه الرابط :n — صفحةً أو مجموعةً أو فئةً من متجرك.', { n })
    if (r.why === 'url') no('الرابط :n غير صالح — اكتب رابطًا يبدأ بـ https:// أو بـ /.', { n })
    if (r.target === null) return no('ما يفتحه الرابط :n ليس في متجرك — اختر وجهته من جديد.', { n })
    out.push({ type, id, ...title, target: r.target, visible })
  }
  out.push(...ALL.filter((p) => !seen.includes(p)).map((key) => ({ type: 'page', key })))
  return out.length === ALL.length && out.every((i, k) => i.type === 'page' && i.key === ALL[k]) ? '' : encode(out)
}
/** صفحاتُ المتجر في الإعدادات: المفتوحُ منها وما يحجبه */
export async function navRows(c: Pick<Shop, 'bid'>, s: Site) {
  const allowed = pagesAllowed(s.site.store_pages)
  const why: Record<string, string | null> = {
    [NA.HOME]: null, [NA.SHOP]: (await shelf(c.bid)) ? null : 'لا صنفَ معروضًا في متجرك — فلا رفَّ تُفتح عليه.',
    [NA.ABOUT]: about(s, 'ar') !== '' || about(s, 'en') !== '' ? null : 'اكتب نبذتك لتُفتح الصفحة — وهي نفسُها التي تظهر في قسم «عنّا».',
    [NA.CONTACT]: Object.keys(await contactLines(s)).length ? null : 'لا هاتفَ ولا بريدَ ولا عنوانَ ولا ساعاتِ عمل — ولا شيءَ تقوله الصفحة.',
  }
  return ALL.map((key) => { const fixed = !NA.OPTIONAL.includes(key), on = fixed || allowed.includes(key); return { key, path: NA.PATHS[key], fixed, on, blocked: on ? why[key] : null } })
}

// ───── StoreHeader ─────
const HD = K.StoreHeader
export const align = (raw: string | undefined): string => (raw !== undefined && HD.ALIGNS.includes(raw) ? raw : HD.DEFAULT_ALIGN)
export function announcement({ site }: Site, lang: string) { const s = trim(site[lang === 'en' ? HD.ANNOUNCEMENT_EN : HD.ANNOUNCEMENT_AR]); return s === '' ? null : { text: s, align: align(site[HD.ALIGN]) } }
export const shortcutIds = ({ site }: Site) => ids(site[HD.SHORTCUTS], HD.MAX_SHORTCUTS)
export const rowTokens = ({ site }: Site): string[] => uniq(tokens(site[HD.ROW]))
export type ShopOption = { key: string; label: string; href: string; current: boolean }
export function shopOptions(s: Site, categories: { id: number; name: string }[], t: Texts, base: string, cat: number, best: boolean, cols: Collection[] = [], collection: string | null = null, lang = 'ar'): ShopOption[] {
  const by = new Map(categories.map((x) => [x.id, x])), inside = collection !== null && collection !== ''
  const out: ShopOption[] = [
    { key: 'all', label: t.allProducts, href: `${base}/shop`, current: !best && cat === 0 && !inside },
    { key: HD.VIEW_BEST, label: t.bestSellers, href: `${base}/shop?view=${HD.VIEW_BEST}`, current: best },
    ...cols.filter((x) => x.in_row).map((x) => ({ key: `col-${x.slug}`, label: collectionTitle(x, lang), href: `${base}/shop?${CO.QUERY}=${x.slug}`, current: !best && collection === x.slug })),
    ...shortcutIds(s).filter((id) => by.has(id)).map((id) => ({ key: `cat-${id}`, label: by.get(id)!.name, href: `${base}/shop?cat=${id}`, current: !best && !inside && cat === id })),
  ]
  const wanted = rowTokens(s)
  if (!wanted.length) return out
  if (!wanted.includes('all')) wanted.unshift('all')
  const token = (key: string) => (key.startsWith('col-') || key.startsWith('cat-') ? `${key.slice(0, 3)}:${key.slice(4)}` : key)
  const rank = (o: ShopOption, i: number) => { const k = wanted.indexOf(token(o.key)); return k < 0 ? wanted.length + i : k }
  return out.map((o, i) => [rank(o, i), o] as const).sort((a, b) => a[0] - b[0]).map(([, o]) => o)
}
export async function rowValidated(c: Shop, raw: PhpValue, cols: Collection[]): Promise<string> {
  const bad = () => refuse(c, HD.ROW, c.t('ترتيب شريط المتجر غير صالح — أعد ترتيبه من المحرّر.'))
  if (raw === null || raw === '') return ''
  if (typeof raw !== 'string' || strlen(raw) > 2000) return bad()
  const list = tokens(raw), slugs = cols.map((x) => x.slug), cats: number[] = []
  if (list.length !== new Set(list).size || list.length > 2 + CO.MAX + HD.MAX_SHORTCUTS) bad()
  let kept: string[] = []
  for (const token of list) {
    if (token === 'all' || token === HD.VIEW_BEST) kept.push(token)
    else if (token.startsWith('col:') && SLUG.test(token.slice(4))) { if (slugs.includes(token.slice(4))) kept.push(token) }
    else if (/^cat:[1-9]\d{0,18}$/.test(token)) { cats.push(intval(token.slice(4))); kept.push(token) }
    else bad()
  }
  if (cats.length) { const mine = new Set((await rows('select id from categories where business_id = $1 and id = any($2)', [c.bid, cats])).map((r) => `cat:${r.id}`)); kept = kept.filter((t) => !t.startsWith('cat:') || mine.has(t)) }
  if (!kept.includes('all')) refuse(c, HD.ROW, c.t('«كل المنتجات» يبقى في شريط المتجر — رتّبه ولا تحذفه.'))
  return kept.join(',')
}
export async function shortcutsValidated(c: Shop, request: LaravelRequest): Promise<string> {
  const key = HD.SHORTCUTS as string, list = tokens(str(request.input(key)))
  if (list.some((t) => !/^[1-9]\d{0,18}$/.test(t))) refuse(c, key, c.t('قائمة اختصارات المتجر غير صالحة — أعد اختيار الفئات.'))
  const picked = uniq(list.map(intval))
  if (picked.length > HD.MAX_SHORTCUTS) refuse(c, key, c.t('اختر حتى :max فئات فقط.', { max: HD.MAX_SHORTCUTS }))
  if (picked.length && (await count('select count(*) from categories where business_id = $1 and id = any($2)', [c.bid, picked])) !== picked.length) refuse(c, key, c.t('فئةٌ في اختصارات المتجر ليست من فئاتك — أعد اختيارها.'))
  return picked.join(',')
}

// ───── StoreFooter ─────
const FT = K.StoreFooter
export type Column = { key: string; visible: boolean; title_ar: string; title_en: string; [more: string]: any }
export type Footer = { about: boolean; social: boolean; columns: Column[]; line: boolean; copyright: boolean; copyright_ar: string; copyright_en: string }
const column = (key: string): Column => ({ key, visible: true, title_ar: '', title_en: '', ...(key === 'pages' ? { hide: [] } : key === 'shop' ? { all: true, categories: true, collections: [] } : Object.fromEntries(FT.CONTACT.map((k: string) => [k, true]))) })
export const footerDefaults = (): Footer => ({ about: true, social: true, columns: FT.COLUMNS.map(column), line: true, copyright: true, copyright_ar: '', copyright_en: '' })
const strings = (raw: PhpValue, pattern: RegExp): string[] => uniq((isArr(raw) ? raw.values().slice(0, 40) : []).filter((v): v is string => typeof v === 'string' && pattern.test(v)))
function readColumn(v: PhpValue): Column | null {
  const key = string(at(v, 'key'))
  if (key === 'text') {
    const id = string(at(v, 'id'))
    return SHORT_ID.test(id) ? { key, id, visible: bool(at(v, 'visible'), true), ...pair(v, 'title', lines), ...pair(v, 'body', lines) } : null
  }
  if (!FT.COLUMNS.includes(key)) return null
  const col: Column = { ...column(key), visible: bool(at(v, 'visible'), true), ...pair(v, 'title', lines) }
  for (const [k, d] of Object.entries(col)) if (typeof d === 'boolean' && k !== 'visible' && (v as any).has(k)) col[k] = bool((v as any).get(k) ?? false, false)
  if (key === 'pages') col.hide = strings(at(v, 'hide'), /^(?:home|shop|about|contact|link-[a-z0-9]{1,16})$/)
  if (key === 'shop') col.collections = strings(at(v, 'collections'), SLUG)
  return col
}
export function footerFrom(raw: string): Footer {
  const v = raw === '' ? null : decode(raw), out = footerDefaults()
  if (!isArr(v) || v.isList()) return out
  for (const k of ['about', 'social', 'line', 'copyright'] as const) if (v.has(k)) out[k] = bool(v.get(k) ?? false, false)
  Object.assign(out, pair(v, 'copyright', lines))
  const list = at(v, 'columns'), columns: Column[] = [], seen = new Set<string>()
  let texts = 0
  for (const x of isArr(list) ? list.values() : []) {
    const col = isArr(x) ? readColumn(x) : null
    if (col === null) continue
    const id = col.key === 'text' ? `text:${col.id}` : col.key
    if (seen.has(id) || (col.key === 'text' && ++texts > FT.MAX_TEXT)) continue
    seen.add(id)
    columns.push(col)
  }
  out.columns = [...columns, ...FT.COLUMNS.filter((k: string) => !seen.has(k)).map(column)]
  return out
}
export function footerView(f: Footer, lang: string, t: Texts, base: string, nav: NavLink[], categories: { id: number; name: string }[], cols: Collection[], brand: string) {
  const x = sfxOf(lang) as '_ar' | '_en', titles: Record<string, string> = { pages: t.footPages, shop: t.footShop, contact: t.footContact }, by = new Map(cols.map((c) => [c.slug, c])), columns: any[] = []
  for (const col of f.columns.filter((c) => c.visible)) {
    const title = col[`title${x}`] !== '' ? col[`title${x}`] : (titles[col.key] ?? '')
    if (col.key === 'pages') { const links = nav.filter((l) => l.href !== null && !col.hide.includes(l.key)); if (links.length) columns.push({ key: 'pages', title, links }) }
    else if (col.key === 'shop') {
      const links = [
        ...(col.all ? [{ href: `${base}/shop`, label: t.all, testid: null }] : []),
        ...col.collections.filter((s: string) => by.has(s)).map((s: string) => ({ href: `${base}/shop?${CO.QUERY}=${s}`, label: collectionTitle(by.get(s)!, lang), testid: `rb-foot-col-${s}` })),
        ...(col.categories ? categories.map((c) => ({ href: `${base}/shop?cat=${c.id}`, label: c.name, testid: null })) : []),
      ]
      if (links.length) columns.push({ key: 'shop', title, links })
    } else if (col.key === 'contact') columns.push({ key: 'contact', title, ...Object.fromEntries(FT.CONTACT.map((k: string) => [k, col[k]])) })
    else if (col[`title${x}`] !== '' || col[`body${x}`] !== '') columns.push({ key: 'text', id: col.id, title: col[`title${x}`], body: col[`body${x}`] })
  }
  const mine = f[`copyright${x}`]
  return { about: f.about, social: f.social, columns, line: f.line, copyright: !f.copyright ? null : mine !== '' ? mine : `© ${Y(now())} ${brand}` }
}
export function footerValidated(c: Shop, raw: PhpValue, cols: Collection[]): string {
  const no = (m: string, o?: Record<string, unknown>) => refuse(c, FT.KEY, c.t(m, o)), bad = () => no('إعداد التذييل غير صالح — أعد فتح المحرّر واحفظ من جديد.')
  if (raw === null || raw === '') return ''
  const v = typeof raw === 'string' && strlen(raw) <= FT.RAW_MAX ? decode(raw) : null, list = at(v, 'columns')
  if (!isArr(v) || v.isList() || !isList(list)) return bad()
  const seen = new Set<string>()
  let texts = 0
  for (const x of list.values()) {
    const key = isArr(x) ? string(at(x, 'key')) : '', id = key === 'text' ? `text:${string(at(x, 'id'))}` : key
    if (![...FT.COLUMNS, 'text'].includes(key) || seen.has(id) || (key === 'text' && !SHORT_ID.test(id.slice(5)))) bad()
    if (key === 'text' && ++texts > FT.MAX_TEXT) no('أضف حتى :max عمودَي نصّ في التذييل.', { max: FT.MAX_TEXT })
    seen.add(id)
    if (Object.values(pair(x, 'title', lines)).some((s) => mbStrlen(s) > FT.TITLE_MAX)) no('عنوان عمود التذييل أطول من :max حرفًا.', { max: FT.TITLE_MAX })
    if (Object.values(pair(x, 'body', lines)).some((s) => mbStrlen(s) > FT.BODY_MAX)) no('نصّ عمود التذييل أطول من :max حرفًا.', { max: FT.BODY_MAX })
  }
  if (Object.values(pair(v, 'copyright', lines)).some((s) => mbStrlen(s) > FT.COPYRIGHT_MAX)) no('سطر الحقوق أطول من :max حرفًا.', { max: FT.COPYRIGHT_MAX })
  const f = footerFrom(raw as string), slugs = cols.map((x) => x.slug)
  for (const col of f.columns) if (col.key === 'shop') col.collections = col.collections.filter((s: string) => slugs.includes(s))
  return encode(f) === encode(footerDefaults()) ? '' : encode(f)
}
