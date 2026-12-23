/** C9 — المسودةُ والمنشور: StoreContent وThemePublisher وStoreSeo::save وStoreTerms (نُسخُ الشروط) */
import { createHash } from 'node:crypto'
import type { PoolClient } from 'pg'
import { limitChars } from '../settings/activity.js'
import type { Queryable } from '../settings/business.js'
import { jsonEncode } from '../console/support/str.js'
import { group, insert, iso, nowText, row, rows, save, saveGroup, transaction, value, type Row, type Settings } from './base.js'
import { K } from './constants.js'
import { trim } from './json.js'

const C = K.StoreContent, VERSIONED: string[] = C.VERSIONED, RETIRED: string[] = C.RETIRED
const scalar = (v: unknown) => v !== null && v !== undefined && typeof v !== 'object'
const text = (v: unknown) => (v === true ? '1' : v === false ? '' : String(v))
const take = (keys: string[], values: Row): Settings => Object.fromEntries(keys.filter((k) => Object.hasOwn(values, k) && scalar(values[k])).map((k) => [k, text(values[k])]))
/** ما يُنشر نسخةً نسخةً، بترتيبه الثابت */
export const only = (values: Row) => take(VERSIONED, values)
const retired = (draft: Row) => take(RETIRED, draft)
export const siteRow = async (bid: number, on?: Queryable, lock = false): Promise<Row | null> => {
  const s = await row(`select * from store_sites where business_id = $1 limit 1${lock ? ' for update' : ''}`, [bid], on)
  if (s) { const d = JSON.parse(s.draft ?? 'null'); s.draft = d !== null && typeof d === 'object' ? d : {} }
  return s
}
export const usesDrafts = async (bid: number) => (await row('select 1 from store_sites where business_id = $1 limit 1', [bid])) !== null
export const live = async (bid: number, on?: Queryable) => only(await group(bid, 'website', on))
export async function draft(bid: number): Promise<Settings> { const s = await siteRow(bid); return s === null ? live(bid) : only({ ...(await group(bid, 'website')), ...only(s.draft) }) }
export async function changed(bid: number): Promise<string[]> {
  if (!(await usesDrafts(bid))) return []
  const a = await live(bid), b = await draft(bid)
  return VERSIONED.filter((k) => (a[k] ?? '') !== (b[k] ?? ''))
}
const encode = (_k: string, v: unknown) => (v !== null && typeof v === 'object' ? jsonEncode(v) : v)
const equal = (a: Row, b: Row) => JSON.stringify(a) === JSON.stringify(b)
/** مسودةٌ جديدة: مراجعتُها تزيد دائمًا */
const redraft = (tx: PoolClient, s: Row, next: Settings, userId: number) =>
  save('store_sites', s, { ...(equal(s.draft, next) ? {} : { draft: Object.keys(next).length ? next : [] }), draft_revision: s.draft_revision + 1, draft_saved_at: nowText(), draft_saved_by: userId }, { on: tx, encode })
export async function saveDraft(bid: number, values: Row, userId: number): Promise<void> {
  const clean = only(values)
  if (!Object.keys(clean).length) return
  await transaction(async (tx) => { const s = await siteRow(bid, tx, true); if (s) await redraft(tx, s, { ...retired(s.draft), ...only(s.draft), ...clean }, userId) })
}
export class StaleDraft extends Error {}
export type Business = { id: number; name: string | null; storefront_theme: string | null }
const themeOf = (b: Business) => (K.Business.THEMES.includes(b.storefront_theme) ? b.storefront_theme : null)
/** ينشر المسودة نشرةً، أو null حين لا جديد فيها */
export async function publish(b: Business, userId: number, note: string, expected: number | null): Promise<{ id: number; number: number } | null> {
  return transaction(async (tx) => {
    const s = await siteRow(b.id, tx, true)
    if (s === null) return null
    if (expected !== null && expected !== s.draft_revision) throw new StaleDraft()
    const next = only(s.draft)
    if (equal(next, await live(b.id, tx))) return null
    const number = Number((await value('select max(number) from website_versions where business_id = $1 and kind = $2', [b.id, K.WebsiteVersion.THEME], tx)) ?? 0) + 1, at = nowText()
    const payload = { schema_version: K.ThemePublisher.SCHEMA, engine: 'theme', theme: themeOf(b), name: b.name ?? '', content: Object.keys(next).length ? next : [] }
    const id = await insert('website_versions', { website_id: null, business_id: b.id, kind: K.WebsiteVersion.THEME, number, payload: jsonEncode(payload), note: note !== '' ? limitChars(note, 255) : null, created_by: userId, published_at: at }, tx)
    for (const [key, v] of Object.entries(next)) {
      const old = await row('select * from settings where business_id = $1 and key = $2 limit 1', [b.id, key], tx)
      if (old) await save('settings', old, { value: v }, { on: tx }); else await insert('settings', { business_id: b.id, key, value: v }, tx)
    }
    await save('store_sites', s, { published_version_id: id, published_at: at, published_revision: s.draft_revision }, { on: tx })
    return { id, number }
  })
}
export async function restore(bid: number, version: Row, userId: number): Promise<void> {
  const payload = JSON.parse(version.payload ?? 'null') ?? {}
  await saveDraft(bid, only(payload.content ?? {}), userId)
}
export async function discard(bid: number, userId: number): Promise<boolean> {
  if (!(await changed(bid)).length) return false
  return transaction(async (tx) => { const s = await siteRow(bid, tx, true); if (!s) return false; await redraft(tx, s, retired(s.draft), userId); return true })
}
export const versions = (bid: number, limit: number) =>
  rows(`select v.id, v.number, v.published_at, v.note, u.name as by from website_versions v left join users u on u.id = v.created_by and u.deleted_at is null where v.business_id = $1 and v.kind = $2 order by v.number desc limit ${limit}`, [bid, K.WebsiteVersion.THEME])

// ───── StoreSeo ─────
const S = K.StoreSeo
/** يُحفظ فورًا بلا نشر، وتُمحى بقاياه من المسودة القديمة */
export async function saveSeo(bid: number, values: Row): Promise<void> {
  const clean: Row = Object.fromEntries(Object.entries(values).filter(([k]) => S.KEYS.includes(k)))
  if (!Object.keys(clean).length) return
  if ('store_seo_index' in clean) clean.store_seo_index = /^(1|true|on|yes)$/i.test(trim(text(clean.store_seo_index ?? ''))) ? '1' : '0'
  await transaction(async (tx) => {
    await saveGroup(bid, 'website', { ...clean, [S.SAVED_AT]: iso(nowText()) }, tx)
    const s = await siteRow(bid, tx, true)
    if (s && Object.keys(retired(s.draft)).length) await save('store_sites', s, { draft: Object.fromEntries(Object.entries(s.draft).filter(([k]) => !RETIRED.includes(k))) }, { on: tx, encode })
  })
}
/** ما بقي في المسودة ولم يُحفظ في البحث */
export async function pendingSeo(bid: number): Promise<Settings> {
  const s = await siteRow(bid), site = await group(bid, 'website')
  return Object.fromEntries(Object.entries(retired(s?.draft ?? {})).filter(([k, v]) => v !== (site[k] ?? '')))
}

// ───── StoreTerms ─────
const T = K.StoreTerms
export type Terms = { id: number; version: number; body_ar: string; body_en: string; hash_ar: string; hash_en: string; created_at: string }
export const currentTerms = async (bid: number, on?: Queryable) => (await row('select * from store_terms_versions where business_id = $1 order by version desc limit 1', [bid], on)) as Terms | null
export const cleanTerms = (s: string | null | undefined): string => trim((s ?? '').replaceAll('\r\n', '\n').replaceAll('\r', '\n'))
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
export const termsBody = (v: Terms, lang: string) => (lang === 'en' ? v.body_en : v.body_ar)
export async function reviseTerms(bid: number, arabic: string | null, english: string | null, userId: number, on?: Queryable): Promise<Terms | null> {
  const ar = cleanTerms(arabic), en = cleanTerms(english)
  const work = async (tx: Queryable) => {
    await tx.query('select id from businesses where id = $1 for update', [bid])
    const now = await currentTerms(bid, tx)
    if (now ? now.body_ar === ar && now.body_en === en : ar === '' && en === '') return now
    await insert('store_terms_versions', { business_id: bid, version: (now?.version ?? 0) + 1, body_ar: ar, body_en: en, hash_ar: sha256(ar), hash_en: sha256(en), created_by: userId }, tx)
    return currentTerms(bid, tx)
  }
  return on ? work(on) : transaction(work)
}
export async function termsRequired(bid: number, site: Settings): Promise<Terms | null> {
  const v = site[T.ON] === '1' ? await currentTerms(bid) : null
  return v !== null && trim(v.body_ar) !== '' && trim(v.body_en) !== '' ? v : null
}
