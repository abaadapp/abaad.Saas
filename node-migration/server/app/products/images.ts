/**
 * C14 — ProductImages وProductImageController: الصورةُ الرئيسيّة في عمود المنتج وبقيّتُها في product_images.
 * ما يُحذف من القرص هو ما لم يعد يشير إليه شيء (`release`)، بقفل ملفّه (console/support/files.ts). والرفعُ ما زال قيد النقل.
 */
import * as V from '../core/validation/generated/admin_product_image_controller.js'
import { forgetImage } from '../console/support/files.js'
import { logActivity } from '../settings/activity.js'
import type { Queryable } from '../settings/business.js'
import { back, type Ctx, type Handler } from '../settings/http.js'
import { NotPorted } from '../t3/sale.js'
import { galleryLimits } from '../t5/product_view.js'
import { basename } from 'node:path'
import {
  exists, findOrFail, first, idOf, ids, intParam, NOW, phpInt, pool, productOf, refuse, run, save, transaction, type Q, type Row,
} from './support/db.js'
import { blank, imagesOf, isFile, isRemote } from './support/images.js'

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
/** ProductImages::copyMainFile — الرابطُ الخارجيّ يُحمل، والملفُّ الغائب لا يُنسخ */
export async function copyMainFile(_c: Ctx, source: Row): Promise<string | null> {
  if (blank(source.image)) return null
  if (isRemote(source.image)) return source.image
  if (!isFile(source.image)) return null
  throw new NotPorted('copying a product image')
}

/** ProductImages::inUse — منتجٌ أو معرضٌ أو بطاقةُ قسمٍ أو إعدادٌ يشير إلى الملفّ، في أيّ متجر */
const inUse = (q: Queryable, path: string) =>
  exists(
    q,
    `select 1 where exists (select 1 from products where image = $1) or exists (select 1 from product_images where path = $1)
       or exists (select 1 from categories where card_image in ($1, '/storage/' || $1)) or exists (select 1 from settings where cast(value as text) like $2)`,
    [path, `%${basename(path)}%`]
  )
/** ProductImages::release */
export async function release(q: Queryable, path: string | null): Promise<void> {
  if (blank(path) || isRemote(path!) || (await inUse(q, path!))) return
  await forgetImage(path!, async () => !(await inUse(q, path!)))
}
/** ProductImages::files — ملفّاتُ المنتج التي لا يشاركه فيها صنفٌ آخر من متجره */
export async function filesOf(q: Queryable, product: Row): Promise<string[]> {
  const mine = [product.image, ...(await imagesOf(q, product.id)).map((r) => r.path)].filter((p) => !blank(p) && !isRemote(p))
  const { rows } = await q.query(
    `select image as path from products where business_id = $1 and id <> $2 and image = any($3)
     union select path from product_images where business_id = $1 and product_id <> $2 and path = any($3)`,
    [product.business_id, product.id, mine]
  )
  const shared = new Set(rows.map((r) => r.path))
  return mine.filter((p) => !shared.has(p))
}

const imageOf = (c: Ctx, product: Row) => {
  const id = intParam(c.http.params.imageId)
  return findOrFail(pool(c), 'ProductImage', 'select * from product_images where business_id = $1 and product_id = $2 and id = $3', [c.bid, product.id, id], id)
}
const said = (c: Ctx, product: Row, text: string) =>
  logActivity(pool(c), c, 'updated', text + product.name, { subjectId: Number(product.id) })
const drop = (tx: Q, id: unknown) => run(tx, 'delete from product_images where id = $1', [id])

export const order: Handler = async (c, request) => {
  const product = await productOf(c, idOf(c), pool(c))
  const data = await request.validateSet(V.order())
  const sent = (Object.values(data.ids) as unknown[]).map(phpInt)
  await transaction(c, async (tx) => {
    await productOf(c, product.id, tx, true)
    const have = await ids(tx, 'select id from product_images where product_id = $1 order by id', [product.id])
    if (String(have) !== String([...sent].sort((a, b) => a - b)))
      throw refuse(c, { images: c.t('تغيّرت صور المنتج منذ فُتحت الصفحة — أعد فتحها ثمّ رتّبها.') })
    for (const [slot, id] of sent.entries())
      await run(tx, `update product_images set sort_order = $3, updated_at = ${NOW} where product_id = $1 and id = $2`, [product.id, id, slot + 1])
  })
  await said(c, product, 'رتّب صور المنتج: ')
  return back({ msg: c.t('حُفظ ترتيب الصور'), type: 'success' })
}
export const promote: Handler = async (c) => {
  const product = await productOf(c, idOf(c), pool(c))
  const image = await imageOf(c, product)
  await transaction(c, async (tx) => {
    await save(tx, 'products', product, { image: image.path })
    if (blank(product.image) || isRemote(product.image)) await drop(tx, image.id)
    else await save(tx, 'product_images', image, { path: product.image })
  })
  await said(c, product, 'غيّر الصورة الرئيسية للمنتج: ')
  return back({ msg: c.t('صارت هذه هي الصورة الرئيسية'), type: 'success' })
}
export const destroy: Handler = async (c) => {
  const product = await productOf(c, idOf(c), pool(c))
  const image = await imageOf(c, product)
  await transaction(c, async (tx) => {
    await drop(tx, image.id)
    await release(tx, image.path)
  })
  await said(c, product, 'حذف صورةً من المنتج: ')
  return back({ msg: c.t('حُذفت الصورة'), type: 'warning' })
}
export const destroyMain: Handler = async (c) => {
  const product = await productOf(c, idOf(c), pool(c))
  const heir = await transaction(c, async (tx) => {
    const next = await first(tx, 'select * from product_images where product_id = $1 order by sort_order, id limit 1', [product.id])
    await save(tx, 'products', product, { image: next?.path ?? null })
    if (next) await drop(tx, next.id)
    await release(tx, product.image)
    return next
  })
  await said(c, product, 'حذف الصورة الرئيسية للمنتج: ')
  return back({
    msg: heir ? c.t('حُذفت الصورة الرئيسية، وصعدت التالية مكانها') : c.t('حُذفت الصورة — لم تبقَ للمنتج صورة'),
    type: 'warning',
  })
}
