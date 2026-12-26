/**
 * C14 — ImageVariants وما يُقرأ من ProductImages: أيُّ نسخةٍ على القرص تُعرض، وروابطُ الصور، ومعرضُ المنتج.
 * القرصُ قرصُ Laravel نفسه (console/support/files.ts).
 */
import { statSync } from 'node:fs'
import { diskPath, SIDES } from '../../console/support/files.js'
import type { Queryable } from '../../settings/business.js'
import { all, type Row } from './db.js'

export const THUMB = 640, MID = 1280, DISPLAY = 0
export const blank = (v: unknown): boolean => v === null || v === undefined || String(v).trim() === ''
export const isRemote = (path: string) => path.startsWith('http')
export const isFile = (path: string): boolean => {
  try {
    return statSync(diskPath('public', path)).isFile()
  } catch {
    return false
  }
}
/** ضلعُ «نسخة العرض» لمجلّد الصورة، أو null لما لا نسخَ له */
export const sideOf = (path: string): number | null => SIDES[path.split('/').filter(Boolean)[0]] ?? null
export const variantPath = (path: string, side: number) => `${path.replace(/(\.w\d+\.webp)+$/, '')}.w${side}.webp`
/** ImageVariants::chosen — أصغرُ نسخةٍ تكفي وموجودة، وإلّا الأصل */
export function chosen(raw: string, side: number): string {
  const display = sideOf(raw)
  if (display === null || raw.endsWith(`.w${THUMB}.webp`)) return raw
  const sides = side === THUMB ? [THUMB, MID, display] : side === MID ? [MID, display] : [display]
  return sides.map((s) => variantPath(raw, s)).find((p) => p === raw || isFile(p)) ?? raw
}
/** ImageVariants::url */
export function imageUrl(raw: string | null, side: number): string {
  if (blank(raw)) return ''
  return isRemote(raw!) ? raw! : `/storage/${chosen(raw!, side)}`
}
export const imagesOf = (q: Queryable, productId: unknown): Promise<Row[]> =>
  all(q, 'select * from product_images where product_id = $1 order by sort_order, id', [productId])
/** ProductImages::gallery */
export async function gallery(q: Queryable, product: Row) {
  const main = { id: null as number | null, url: product.image && product.image !== '0' ? imageUrl(product.image, DISPLAY) : '', main: true, placeholder: blank(product.image) }
  const rest = await imagesOf(q, product.id)
  return [main, ...rest.map((r) => ({ id: Number(r.id), url: imageUrl(r.path, DISPLAY), main: false, placeholder: false }))]
}
