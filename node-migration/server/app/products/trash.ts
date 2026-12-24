/** C14 — TrashController للمنتج: الاستعادةُ من السلّة والمحوُ النهائيّ */
import { forgetImage } from '../console/support/files.js'
import { logActivity } from '../settings/activity.js'
import { limitCap, limitReached } from '../settings/business.js'
import { back, type Ctx, type Handler } from '../settings/http.js'
import { allows } from '../settings/permissions.js'
import { filesOf } from './images.js'
import { exists, findOrFail, first, forbid, idOf, pool, run, save, transaction, value, type Q, type Row } from './support/db.js'
import { blank } from './support/images.js'

const trashedOf = (c: Ctx) => {
  const id = idOf(c)
  return findOrFail(pool(c), 'Product', 'select * from products where business_id = $1 and id = $2 and deleted_at is not null', [c.bid, id], id)
}
/** TrashController::codeClash — رمزٌ أو باركودٌ أخذه منتجٌ قائم */
async function codeClash(c: Ctx, row: Row) {
  for (const column of ['sku', 'barcode']) {
    if (blank(row[column])) continue
    const holder = await first(pool(c), `select name from products where business_id = $1 and ${column} = $2 and id <> $3 and deleted_at is null limit 1`, [c.bid, row[column], row.id])
    if (holder) return { code: row[column], name: holder.name }
  }
  return null
}
export const restore: Handler = async (c) => {
  const row = await trashedOf(c)
  const clash = await codeClash(c, row)
  if (clash) return back({ msg: c.t('تعذّرت الاستعادة: :code صار لمنتج «:name» — غيّره أولًا.', clash), type: 'danger' })
  if (await limitReached(pool(c), c.shop, 'products')) {
    const refusal = c.t('بلغت حدّ باقة «:plan»: :cap من :label. رقِّ الباقة قبل الاستعادة.', {
      plan: c.shop.plan!.name, cap: limitCap(c.shop, 'products'), label: c.t('المنتجات'),
    })
    return { back: true, toast: { msg: refusal, type: 'danger' }, errors: { restore: refusal }, input: false }
  }
  await save(pool(c), 'products', row, { deleted_at: null })
  await logActivity(pool(c), c, 'restore', 'استعاد المنتج: ' + row.name, { subjectId: Number(row.id), subjectType: 'product' })
  return back({ msg: c.t('تمت الاستعادة: :name', { name: row.name }), type: 'success' })
}
/** BoutiqueHistory::productRefusal — ما بيع لبوتيكٍ يبقى سجلُّه */
const soldForBoutique = (q: Q, id: unknown) =>
  exists(q, 'select 1 where exists (select 1 from order_items where product_id = $1 and boutique_id is not null) or exists (select 1 from boutique_component_dues where product_id = $1)', [id])
/** TrashController::productPurgeRefusal */
async function purgeRefusal(c: Ctx, tx: Q, row: Row): Promise<string | null> {
  const shelves = Number(await value(tx, 'select count(*) from branch_stocks where product_id = $1 and quantity <> 0', [row.id]))
  if (Number(row.quantity) !== 0 || shelves > 0)
    return c.t('«:name» ما زال له رصيدٌ في المخزون — لا يُمحى نهائيًّا. استعدْه واشطب رصيده من «تسويات المخزون» (يُقيَّد فاقدُه ومصروفُه)، ثمّ احذفه ومُحَه.', { name: row.name })
  if (await exists(tx, 'select 1 from stock_adjustments where product_id = $1 limit 1', [row.id]))
    return c.t('«:name» له سجلُّ تسويات مخزونٍ بقيودها ومصروفاتها — لا يُمحى نهائيًّا، ويبقى في المحذوفات بسجلّه.', { name: row.name })
  if (await exists(tx, 'select 1 from recipe_items where component_product_id = $1 limit 1', [row.id]))
    return c.t('«:name» مكوّنٌ في وصفة منتجٍ آخر — لا يُمحى نهائيًّا. استعدْه وارفعه من الوصفة أولًا، ثمّ احذفه ومُحَه.', { name: row.name })
  return null
}
export const purge: Handler = async (c) => {
  if (!allows(c.user, 'settings')) throw forbid(403, 'ليس لديك صلاحية للمحو النهائي — وهو في الإعدادات.')
  const row = await trashedOf(c)
  const why = await transaction(c, async (tx) => {
    if (await soldForBoutique(tx, row.id)) return c.t('«:name» بيع لبوتيك — لا يُمحى نهائيًّا، ويبقى في المحذوفات بسجلّه.', { name: row.name })
    const fresh = await first(tx, 'select * from products where business_id = $1 and id = $2 and deleted_at is not null for update', [c.bid, row.id])
    if (fresh === null) return c.t('لم يعد هذا المنتج في المحذوفات — استُعيد قبل لحظة.')
    const refusal = await purgeRefusal(c, tx, fresh)
    if (refusal !== null) return refusal
    for (const file of await filesOf(tx, fresh)) await forgetImage(file, async () => (await filesOf(tx, fresh)).includes(file))
    await run(tx, 'delete from branch_stocks where product_id = $1', [fresh.id])
    await run(tx, 'delete from products where id = $1', [fresh.id])
    return null
  })
  if (why !== null) return back({ msg: why, type: 'danger' })
  await logActivity(pool(c), c, 'deleted', 'محا المنتج نهائيًّا: ' + row.name, { subjectId: Number(row.id), subjectType: 'product' })
  return back({ msg: c.t('تم المحو النهائي: :name', { name: row.name }), type: 'warning' })
}
