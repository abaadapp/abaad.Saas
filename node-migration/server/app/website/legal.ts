/** C9 — الصفحاتُ القانونيّة: StoreLegal وLegalTemplates (نصوصُها من ثوابت Laravel سطرًا سطرًا بحسب ميزات المتجر) */
import { mbStrlen, trim } from '../core/validation/php.js'
import { Abort, type Ctx } from '../settings/http.js'
import type { Queryable } from '../settings/business.js'
import { ValidationException } from '../core/validation/index.js'
import { exec, falsy, group, insert, row, rows, save, saveGroup, transaction, type Row } from './base.js'
import { K } from './constants.js'
import { canonical } from './domains.js'
import { e } from './html.js'
import { cardEnabled, takesCheckout } from './site_state.js'
import { identity } from './merchant_data.js'
import { tagFor } from './seo.js'
import { businessRow } from './storefront.js'
import { cleanTerms as clean, currentTerms, reviseTerms } from './store_content.js'

type T = Ctx['t']
const L = K.StoreLegal, DRAFT = K.StoreLegalVersion.DRAFT as number
export const KINDS: string[] = L.KINDS, PATHS: Record<string, string> = L.PATHS
const TITLES: Record<string, [string, string]> = { [L.PRIVACY]: ['سياسة الخصوصية', 'Privacy Policy'], [L.DELETION]: ['تعليمات حذف البيانات', 'Data Deletion Instructions'], [L.TERMS]: ['شروط الاستخدام', 'Terms of Service'] }
export const title = (kind: string, lang: string) => TITLES[kind][lang === 'en' ? 1 : 0]
export const kindAt = (path: string): string | null => Object.entries(PATHS).find(([, p]) => p === path.replace(/^\/+|\/+$/g, ''))?.[0] ?? null
export type Facts = { store_name: string; legal_name: string; email: string; phone: string; whatsapp: string; website: string }
export async function facts(bid: number): Promise<Facts> {
  const i = await identity(bid), site = await group(bid, 'website'), mail = trim(site[L.LEGAL_EMAIL])
  return { store_name: trim(i.name), legal_name: trim(site[L.LEGAL_NAME]), email: falsy(mail) ? trim(i.email) : mail, phone: trim((await businessRow(bid))?.phone ?? ''), whatsapp: trim(site.store_whatsapp), website: (await canonical(bid)) ?? '' }
}
export function missing(t: T, f: Facts): { key: string; label: string }[] {
  const out = []
  if (f.legal_name === '') out.push({ key: 'legal_name', label: t('الاسم القانوني للنشاط (كما في السجل التجاري)') })
  if (f.email === '' && f.phone === '' && f.whatsapp === '') out.push({ key: 'contact', label: t('بريد إلكتروني أو رقم للتواصل') })
  if (f.website === '') out.push({ key: 'website', label: t('عنوان الموقع — اختر اسم موقعك من «الدومين»') })
  if (f.store_name === '') out.push({ key: 'store_name', label: t('اسم المتجر') })
  return out
}
export async function template(bid: number, kind: string, lang: string): Promise<string> {
  const on = [await takesCheckout(bid), await cardEnabled(bid), trim((await identity(bid)).whatsapp) !== '', (await tagFor(bid)) !== null].reduce((n, x) => n * 2 + (x ? 1 : 0), 0)
  return (K.LEGAL[kind][lang === 'en' ? 'en' : 'ar'] as (string | null | [(string | null)[], string])[]).map((l) => (Array.isArray(l) ? l[0][Number(l[1][on])] : l)).filter((l) => l !== null).join('\n')
}
export function resolve(text: string, f: Facts, lang: string): string {
  const en = lang === 'en', base = f.website.replace(/\/+$/, ''), gap = (ar: string, english: string) => `[${en ? `missing: ${english}` : `ناقص: ${ar}`}]`, or = (v: string, g: string) => (falsy(v) ? g : v)
  const contact = [f.email !== '' ? (en ? 'Email: ' : 'البريد الإلكتروني: ') + f.email : null, f.whatsapp !== '' ? (en ? 'WhatsApp: ' : 'واتساب: ') + f.whatsapp : null, f.phone !== '' && f.phone !== f.whatsapp ? (en ? 'Phone: ' : 'الهاتف: ') + f.phone : null].filter((x) => x !== null)
  const site = gap('عنوان الموقع', 'website address'), values: Record<string, string> = {
    store_name: or(f.store_name, gap('اسم المتجر', 'store name')), legal_name: or(f.legal_name, gap('الاسم القانوني', 'legal name')), website: or(base, site), contact: contact.length ? contact.join('\n') : gap('وسيلة التواصل', 'contact details'),
    privacy_url: base !== '' ? `${base}/${PATHS[L.PRIVACY]}` : site, deletion_url: base !== '' ? `${base}/${PATHS[L.DELETION]}` : site,
  }
  return text.replace(/\{\{[ \t\n\r\v\f]*([a-z_]+)[ \t\n\r\v\f]*\}\}/g, (all, k) => (Object.hasOwn(values, k) ? values[k] : all))
}
export type Block = { type: 'h' | 'p'; text: string } | { type: 'ul'; items: string[] }
export function blocks(text: string): Block[] {
  const out: Block[] = []
  let para: string[] = [], list: string[] = []
  const endPara = () => { if (para.length) out.push({ type: 'p', text: para.join('\n') }); para = [] }, endList = () => { if (list.length) out.push({ type: 'ul', items: list }); list = [] }
  for (const raw of clean(text).split('\n')) {
    const line = trim(raw)
    if (line === '') { endPara(); endList() }
    else if (line.startsWith('## ')) { endPara(); endList(); out.push({ type: 'h', text: trim(line.slice(3)) }) }
    else if (line.startsWith('- ')) { endPara(); list.push(trim(line.slice(2))) }
    else { endList(); para.push(line) }
  }
  endPara(); endList()
  return out
}
/** نصٌّ مهرَّب وفيه الروابطُ والبريدُ يُفتحان */
export const inline = (text: string): string =>
  e(text).replace(/https?:\/\/[^\s<]+[^\s<.,،)]/gu, (u) => `<a href="${u}" rel="noopener">${u}</a>`).replace(/(?<![\w./@-])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '<a href="mailto:$1">$1</a>').replace(/\r\n|\n\r|\n|\r/g, (n) => `<br>${n}`)

export type Published = { ar: string; en: string; version: number; at: string | null }
const latest = (bid: number, kind: string, on?: Queryable) => row('select * from store_legal_versions where business_id = $1 and kind = $2 and version > $3 order by version desc limit 1', [bid, kind, DRAFT], on)
const draftRow = (bid: number, kind: string, on?: Queryable) => row('select * from store_legal_versions where business_id = $1 and kind = $2 and version = $3 limit 1', [bid, kind, DRAFT], on)
const written = (v: Row | null) => v !== null && (trim(v.body_ar ?? '') !== '' || trim(v.body_en ?? '') !== '')
const shape = (v: Row): Published => ({ ar: v.body_ar ?? '', en: v.body_en ?? '', version: v.version, at: v.created_at })
export async function published(bid: number, kind: string): Promise<Published | null> {
  if (kind !== L.TERMS) { const v = await latest(bid, kind); return v && shape(v) }
  if ((await group(bid, 'website'))[L.TERMS_PUBLIC] !== '1') return null
  const v = (await currentTerms(bid)) as Row | null
  return written(v) ? shape(v!) : null
}
export function bodyFor(p: Published, lang: string) { const [mine, other] = lang === 'en' ? [p.en, p.ar] : [p.ar, p.en]; return trim(mine) !== '' ? mine : other }
export async function links(bid: number, base: string, lang: string) {
  const kinds = new Set((await rows('select distinct kind from store_legal_versions where business_id = $1 and version > $2', [bid, DRAFT])).map((r) => r.kind))
  if ((await published(bid, L.TERMS)) !== null) kinds.add(L.TERMS)
  return KINDS.filter((k) => kinds.has(k)).map((key) => ({ key, href: `${base.replace(/\/+$/, '')}/${PATHS[key]}`, label: title(key, lang) }))
}
export async function source(bid: number, kind: string): Promise<{ ar: string; en: string; from: string }> {
  const d = await draftRow(bid, kind)
  if (d) return { ar: d.body_ar ?? '', en: d.body_en ?? '', from: 'draft' }
  const v = kind === L.TERMS ? ((await currentTerms(bid)) as Row | null) : await latest(bid, kind)
  if (written(v)) return { ar: v!.body_ar ?? '', en: v!.body_en ?? '', from: kind === L.TERMS && (await published(bid, kind)) === null ? 'existing' : 'published' }
  return { ar: await template(bid, kind, 'ar'), en: await template(bid, kind, 'en'), from: 'template' }
}
export async function previous(bid: number, kind: string): Promise<Row | null> {
  if (kind === L.TERMS) { const now = await currentTerms(bid); return now && row('select * from store_terms_versions where business_id = $1 and version < $2 order by version desc limit 1', [bid, now.version]) }
  const now = await latest(bid, kind)
  return now && row('select * from store_legal_versions where business_id = $1 and kind = $2 and version > $3 and version < $4 order by version desc limit 1', [bid, kind, DRAFT, now.version])
}
export const known = (kind: string) => { if (!KINDS.includes(kind)) throw new Abort(404) }
function check(c: Ctx, ar: string | null, en: string | null) { for (const [field, v] of [['body_ar', ar], ['body_en', en]] as const) if (mbStrlen(clean(v)) > L.MAX) throw ValidationException.withMessages({ [field]: c.t('النص أطول من الحد المسموح.') }, c.locale) }
export async function saveDraft(c: Ctx, kind: string, ar: string | null, en: string | null): Promise<void> {
  check(c, ar, en)
  const d = await draftRow(c.bid, kind), data = { body_ar: clean(ar), body_en: clean(en), created_by: c.user.id }
  if (d) await save('store_legal_versions', d, data); else await insert('store_legal_versions', { business_id: c.bid, kind, version: DRAFT, ...data })
}
const dropDraft = async (bid: number, kind: string, on: Queryable) => { const d = await draftRow(bid, kind, on); if (d) await exec('delete from store_legal_versions where id = $1', [d.id], on) }
export async function publish(c: Ctx, kind: string, givenAr: string | null, givenEn: string | null): Promise<number> {
  const { bid, t } = c
  check(c, givenAr, givenEn)
  let ar = clean(givenAr), en = clean(givenEn)
  const f = await facts(bid), errors: Record<string, string> = {}, gaps = missing(t, f)
  if (ar === '' || en === '') errors.body = t('اكتب النص بالعربية والإنجليزية قبل النشر — زبونك يقرأ إحداهما.')
  if (/\[\[|\]\]/.test(ar + en)) errors.body = t('أكمل ما بين [[ ]] بما يخص متجرك قبل النشر.')
  if (gaps.length) errors.facts = t('أكمل البيانات الناقصة أولًا: :list', { list: gaps.map((g) => g.label).join('، ') })
  if (Object.keys(errors).length) throw ValidationException.withMessages(errors, c.locale)
  ar = resolve(ar, f, 'ar'); en = resolve(en, f, 'en')
  return transaction(async (tx) => {
    await tx.query('select id from businesses where id = $1 for update', [bid])
    let number: number
    if (kind === L.TERMS) { number = (await reviseTerms(bid, ar, en, c.user.id, tx))!.version; await saveGroup(bid, 'website', { [L.TERMS_PUBLIC]: '1' }, tx) }
    else {
      const now = await latest(bid, kind, tx)
      number = now && now.body_ar === ar && now.body_en === en ? now.version : (now?.version ?? 0) + 1
      if (number !== now?.version) await insert('store_legal_versions', { business_id: bid, kind, version: number, body_ar: ar, body_en: en, created_by: c.user.id }, tx)
    }
    await dropDraft(bid, kind, tx)
    return number
  })
}
export async function restore(c: Ctx, kind: string): Promise<number | null> {
  const prev = await previous(c.bid, kind)
  if (!prev) return null
  return transaction(async (tx) => {
    await tx.query('select id from businesses where id = $1 for update', [c.bid])
    let number: number
    if (kind === L.TERMS) number = (await reviseTerms(c.bid, prev.body_ar ?? '', prev.body_en ?? '', c.user.id, tx))!.version
    else { number = (await latest(c.bid, kind, tx))!.version + 1; await insert('store_legal_versions', { business_id: c.bid, kind, version: number, body_ar: prev.body_ar ?? '', body_en: prev.body_en ?? '', created_by: c.user.id }, tx) }
    await dropDraft(c.bid, kind, tx)
    return number
  })
}
