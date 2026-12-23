/**
 * C14 — ProductImages وProductImageController: الصورةُ الرئيسيّة في عمود المنتج وبقيّتُها في product_images.
 * ما يُحذف من القرص هو ما لم يعد يشير إليه شيء (`release`)، بقفل ملفّه (console/support/files.ts). ومحتواها من support/gd.ts وsupport/image_store.ts.
 */
import * as V from '../core/validation/generated/admin_product_image_controller.js'
import { diskPath, forgetImage } from '../console/support/files.js'
import { roundN } from '../t5/round.js'
import { logActivity, randomToken } from '../settings/activity.js'
import type { Queryable } from '../settings/business.js'
import { back, type Ctx, type Handler } from '../settings/http.js'
import { tr } from '../t5/lang.js'
import { galleryLimits } from '../t5/product_view.js'
import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import {
  create, exists, findOrFail, first, idOf, ids, intParam, NOW, phpInt, pool, productOf, refuse, run, save, transaction, value, type Q, type Row,
} from './support/db.js'
import * as Store from './support/image_store.js'
import { blank, imagesOf, isFile, isRemote } from './support/images.js'
import { isArrLike, UploadedFile, type RuleSet } from './support/validation.js'

export const MAX = 5
export const uploadLimits = galleryLimits
export type Found = { at: number; name: string; kind: string; path: string }

/** ProductImages::putAll — تُحفظ كلُّها أو لا شيء، والمكرَّرةُ في الدفعة نفسها تُحفظ مرّة */
export async function putAll(c: Ctx, files: UploadedFile[], originals: unknown[]): Promise<{ paths: string[]; found: Found[] }> {
  const paths: string[] = [], fresh: string[] = [], found: Found[] = [], batch = new Map<string, string>()
  for (const [at, file] of files.entries()) {
    const print = Store.printOf(file.bytes(), originals[at] ?? null), twin = batch.get(print.sha!)
    let saved: { path: string; kind: string | null }
    try {
      saved = twin === undefined ? await Store.putProduct(c.bid, file, print) : { path: twin, kind: 'exact' }
    } catch (e) {
      Store.report('images.upload', e)
      await forgetFiles(c, fresh)
      await settle(found.map((f) => f.path))
      throw refuse(c, { images: c.t('تعذّر حفظ الصورة «:name» — لم يُحفظ شيء، فحاول مرّةً أخرى.', { name: file.name }) })
    }
    if (saved.kind !== null) found.push({ at, name: file.name, kind: saved.kind, path: saved.path })
    else fresh.push(saved.path)
    if (twin === undefined) batch.set(print.sha!, saved.path)
    paths.push(saved.path)
  }
  for (const path of fresh) await Store.makeVariants(path)
  return { paths, found }
}
/** ProductImages::attach — الأولى رئيسيّةٌ إن لم تكن للمنتج رئيسيّة */
export async function attach(c: Ctx, tx: Q, product: Row, paths: string[]): Promise<Row> {
  let next = phpInt(await value(tx, 'select max(sort_order) from product_images where product_id = $1', [product.id])), row = product
  for (const path of paths)
    if (blank(row.image)) row = await save(tx, 'products', row, { image: path })
    else await create(tx, 'product_images', { business_id: c.bid, product_id: product.id, path, sort_order: ++next })
  return row
}
export async function forgetFiles(c: Ctx, paths: string[]): Promise<void> {
  for (const path of new Set(paths))
    try {
      await release(pool(c), path)
    } catch (e) {
      Store.report('images.forget', e)
    }
}
export const settle = Store.settle
/** ProductImages::foundNotice — يقول إنّ الصورة رُفعت من قبل، وإلى أيّ صنف */
export async function foundNotice(c: Ctx, found: Found[], id: number): Promise<string | null> {
  if (!found.length) return null
  const [{ path, kind, name }] = found
  const owners = (await Store.productOwners(pool(c), c.bid, path)).sort((a, b) => Number(a === id) - Number(b === id))
  const product = owners.length ? await value(pool(c), 'select name from products where business_id = $1 and id = $2', [c.bid, owners[0]]) : null
  const line =
    product === null
      ? c.t('صورةٌ اخترتَها رُفعت إلى متجرك من قبل — استُعملت نسختُها المحفوظة ولم تُحفظ نسخةٌ ثانية.')
      : c.t(
          kind === 'pixels'
            ? 'الصورة «:name» هي صورةُ «:product» نفسُها بصيغةٍ أخرى — استُعملت نسختُها المحفوظة ولم تُحفظ نسخةٌ ثانية.'
            : 'الصورة «:name» رُفعت من قبل إلى «:product» — استُعملت نسختُها المحفوظة ولم تُحفظ نسخةٌ ثانية.',
          { name, product }
        )
  return found.length > 1 ? `${line} ${c.t('ومعها :n صور أخرى موجودة.', { n: found.length - 1 })}` : line
}
/** ProductImages::copyMainFile — الرابطُ الخارجيّ يُحمل، والملفُّ الغائب لا يُنسخ، والنسخةُ ملفٌّ مستقلّ */
export async function copyMainFile(_c: Ctx, source: Row): Promise<string | null> {
  if (blank(source.image)) return null
  if (isRemote(source.image)) return source.image
  if (!isFile(source.image)) return null
  const ext = extname(`x${basename(source.image)}`).slice(1), copy = `products/${randomToken(40)}${ext && ext !== '0' ? `.${ext}` : ''}`
  if (!Store.putPublic(copy, readFileSync(diskPath('public', source.image)))) return null
  await Store.makeVariants(copy)
  return copy
}
/** ProductImages::pathsOf */
const pathsOf = async (q: Queryable, product: Row): Promise<string[]> =>
  [product.image, ...(await imagesOf(q, product.id)).map((r) => r.path)].filter((p) => !blank(p) && !isRemote(p))
async function assertRoom(c: Ctx, q: Queryable, product: Row, adding: number): Promise<void> {
  const have = (blank(product.image) ? 0 : 1) + Number(await value(q, 'select count(*) from product_images where product_id = $1', [product.id]))
  if (have + adding > MAX) throw refuse(c, { images: c.t('لا يحمل المنتج أكثر من :max صور — عنده :have الآن.', { max: MAX, have }) })
}
/** قاعدةُ الحجم بحدّ الرفع الذي يقرؤه الخادم وقتها */
export function sized(set: RuleSet, c: Ctx, field: string, perFile: number): RuleSet {
  const said = { [`${field}.max`]: c.t('حجم الصورة يتجاوز :n ميغابايت.', { n: roundN(perFile / 1024, 1) }) }
  return { ...set, rules: { ...set.rules, [field]: ['image', `max:${perFile}`] }, messages: { ar: { ...set.messages?.ar, ...said }, en: { ...set.messages?.en, ...said } } }
}
export const storeImages: Handler = async (c, request) => {
  const product = await productOf(c, idOf(c), pool(c))
  await request.validateSet(sized(V.store(), c, 'images.*', uploadLimits().perFile))
  const many = request.input('images'), files = (isArrLike(many) ? many.values() : []).filter((f): f is UploadedFile => f instanceof UploadedFile)
  await assertRoom(c, pool(c), product, files.length)
  const originals = request.input('originals')
  const { paths: saved, found } = await putAll(c, files, isArrLike(originals) ? originals.values() : originals === null || originals === undefined ? [] : [originals])
  let paths = [...new Set(saved)], already = 0
  try {
    await transaction(c, async (tx) => {
      const row = await productOf(c, product.id, tx, true), mine = new Set(await pathsOf(tx, row))
      already = paths.filter((p) => mine.has(p)).length
      paths = paths.filter((p) => !mine.has(p))
      await assertRoom(c, tx, row, paths.length)
      await attach(c, tx, row, paths)
    })
  } catch (e) {
    await forgetFiles(c, saved)
    throw e
  } finally {
    await settle(found.map((f) => f.path))
  }
  if (!paths.length) return back({ msg: c.t('هذه الصورة موجودة في هذا المنتج من قبل — لم تُضف ثانيةً.'), type: 'success' })
  await said(c, product, 'أضاف صورًا للمنتج: ')
  const notice = await foundNotice(c, found.filter((f) => paths.includes(f.path)), Number(product.id))
  // trans_choice: لا سطرَ لها في ar.json فتأخذ لغةَ الاحتياط — تخرج بالإنجليزيّة في الواجهتين (LARAVEL-DIFFERENCES ج١٤-٥)
  const [one, more] = tr('en', '{1}أُضيفت صورة|[2,*]أُضيفت :count صور').replace(':count', String(paths.length)).split('|')
  const msg = [(paths.length === 1 ? one : more).replace(/^[{[][^}\]]*[}\]]/, ''), notice, already > 0 ? c.t('وما كان في هذا المنتج من قبل لم يُضف ثانيةً.') : null]
  return back({ msg: msg.filter(Boolean).join(' '), type: 'success' })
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
  const mine = await pathsOf(q, product)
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
