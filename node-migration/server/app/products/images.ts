/** C14 — ProductImages: صورُ المنتج (قيد النقل) */
import { NotPorted } from '../t3/sale.js'
import { galleryLimits } from '../t5/product_view.js'
import type { Ctx } from '../settings/http.js'
import type { Q, Row } from './support/db.js'

export const MAX = 5
export const uploadLimits = galleryLimits
export type Found = { at: number; name: string; kind: string; path: string }
export async function putAll(_c: Ctx, files: unknown[], _originals: unknown[]): Promise<{ paths: string[]; found: Found[] }> {
  if (files.length) throw new NotPorted('product image upload')
  return { paths: [], found: [] }
}
export async function attach(_c: Ctx, _tx: Q, product: Row, paths: string[]): Promise<Row> {
  if (paths.length) throw new NotPorted('product image upload')
  return product
}
export async function forgetFiles(_c: Ctx, _paths: string[]): Promise<void> {}
export async function settle(_paths: string[]): Promise<void> {}
export async function foundNotice(_c: Ctx, _found: Found[], _id: number): Promise<string | null> {
  return null
}
export async function copyMainFile(_c: Ctx, source: Row): Promise<string | null> {
  if (source.image) throw new NotPorted('copying a product image')
  return null
}
