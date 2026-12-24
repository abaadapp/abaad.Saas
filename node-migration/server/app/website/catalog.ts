/** C9 — الصنفُ كما يُعرض على الموقع: المتاحُ منه (Shelf)، وصورُه المصغَّرة (ImageVariants قراءةً) وروابطُها (Media)، واسمُه ووصفُه بلغته */
import { existsSync, readFileSync } from 'node:fs'
import { diskPath } from '../console/support/files.js'
import { categoryName } from '../reports/context.js'
import { filled } from '../reports/php.js'
import { laravelBase } from '../t4/env.js'
import { row, rows, type Row } from './base.js'
import { K } from './constants.js'
import { imageSize } from './image_size.js'
import { trim } from './json.js'

export const SHOWN = 'deleted_at is null and active and published'
/** ‎Shelf::availability‎: ما يُباع الآن من هذه الأصناف */
export async function availability(bid: number, ids: number[]): Promise<Set<number>> {
  const list = [...new Set(ids.filter((n) => n))]
  if (!list.length) return new Set()
  const negative = await row(`select value from settings where business_id = $1 and key = 'allow_negative_stock' limit 1`, [bid])
  if (negative?.value === '1') return new Set(list)
  const found = await rows(
    'select id from products p where business_id = $1 and deleted_at is null and id = any($2) and (not coalesce(tracks_stock, true) or quantity > 0 or exists (select 1 from recipe_items c where c.product_id = p.id))',
    [bid, list]
  )
  return new Set(found.map((p) => p.id))
}

// ───── ImageVariants (قراءة) ─────
const V = K.ImageVariants, SIDES: Record<string, number> = V.SIDES
const sideOf = (path: string): number | null => SIDES[path.split('/').find((x) => x !== '') ?? ''] ?? null
const baseOf = (path: string) => path.replace(/(\.w\d+\.webp)+$/, '')
const variant = (path: string, side: number) => `${baseOf(path)}.w${side}.webp`
const onDisk = (path: string) => { try { return existsSync(diskPath('public', path)) } catch { return false } }
const storageUrl = (path: string) => `/storage/${path}`
/** أخفُّ نسخةٍ موجودةٍ لهذا المقاس، وإلّا الأصل */
function lightest(raw: string, side: number): string {
  const own = sideOf(raw)
  if (own === null || raw.endsWith(`.w${V.THUMB}.webp`)) return raw
  const display = variant(raw, own), wanted = side === V.THUMB ? [variant(raw, V.THUMB), variant(raw, V.MID), display] : side === V.MID ? [variant(raw, V.MID), display] : [display]
  return wanted.find((p) => p === raw || onDisk(p)) ?? raw
}
export function imageUrl(raw: string | null, side: number): string { return !filled(raw) ? '' : raw.startsWith('http') ? raw : storageUrl(lightest(raw, side)) }
const isPath = (raw: string) => raw !== '' && !raw.startsWith('/') && !raw.includes('://') && !raw.includes('..') && !raw.includes(':') && sideOf(raw) !== null
/** ملفُّ متجرٍ محفوظٌ في رابط: [بادئتُه، مسارُه] */
function stored(value: string): [string, string] | null {
  if (value === '' || /[?#\\\s]|\.\./.test(value)) return null
  for (const prefix of [`${laravelBase}/storage/`, '/storage/']) if (value.startsWith(prefix)) { const raw = value.slice(prefix.length); return isPath(raw) ? [prefix, raw] : null }
  return null
}
export function link(given: string | null, side: number): string {
  const value = trim(given ?? ''), parts = stored(value)
  if (parts === null) return value
  const chosen = lightest(parts[1], side)
  return chosen === parts[1] ? value : parts[0] + chosen
}
export function srcset(given: string | null, wrap: (u: string) => string = (u) => u): string | null {
  const value = trim(given ?? ''), parts = stored(value) ?? (isPath(value) ? ['', value] : null)
  if (parts === null) return null
  const [prefix, raw] = parts, set = new Map<number, string>()
  for (const path of new Set([V.THUMB, V.MID, V.DISPLAY].map((s: number) => lightest(raw, s)))) {
    const size = onDisk(path) ? imageSize(readFileSync(diskPath('public', path))) : null
    if (size) set.set(size.w, `${wrap(prefix === '' ? storageUrl(path) : prefix + path)} ${size.w}w`)
  }
  return set.size > 1 ? [...set].sort((a, b) => a[0] - b[0]).map(([, v]) => v).join(', ') : null
}
/** ‎Media::url‎: رابطٌ مطلقٌ لما حُفظ مسارًا */
export function absolute(given: string | null | undefined): string | null {
  const v = trim(given ?? '')
  if (v === '') return null
  if (/^https?:\/\//.test(v) || v.startsWith('data:image/')) return v
  return `${laravelBase.replace(/\/+$/, '')}/${(v.startsWith('/') ? v : storageUrl(v)).replace(/^\/+/, '')}`
}
/** ‎Media::lighter‎ */
export function lighter(given: string): string {
  const v = trim(given)
  if (v === '' || v.startsWith('data:')) return v
  return v.includes('://') || v.startsWith('/') ? link(v, V.DISPLAY) : imageUrl(v, V.DISPLAY)
}

// ───── الاسمُ والوصف ─────
export const productName = (p: Row, lang: string): string => (lang === 'en' && filled(p.name_en) ? p.name_en : (p.name ?? ''))
export function otherName(p: Row, lang: string): string | null { const shown = productName(p, lang), other = shown === (p.name ?? '') ? (p.name_en ?? '') : (p.name ?? ''); return trim(other) !== '' && other !== shown ? other : null }
export const describe = (p: Row, lang: string): string => { if (p.description_web_enabled === false) return ''; const en = trim(p.description_en ?? ''); return lang === 'en' && en !== '' ? en : trim(p.description ?? '') }
export const catName = (c: Row, lang: string) => categoryName(lang === 'en' ? 'en' : 'ar', c.name, c.name_en)
/** ‎Category::inStoreOrder‎ */
export const STORE_ORDER = '(case when sort_order is null then 1 else 0 end), sort_order, name'
