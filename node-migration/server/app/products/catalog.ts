/** C14 — CatalogQuickAddController وAddonController::link/unlink: الأقسامُ وبطاقاتُها وترتيبُها، والإضافاتُ ونطاقُها. الردُّ JSON */
import * as V from '../core/validation/generated/admin_catalog_quick_add_controller.js'
import { logActivity } from '../settings/activity.js'
import type { Ctx, Handler } from '../settings/http.js'
import { isOwner } from '../settings/permissions.js'
import { json } from './http.js'
import { addonPayload, fillEnglish, SCOPE_ALL, SCOPE_SELECTED, scopeName } from './support/catalog.js'
import { putWebsite } from './support/image_store.js'
import { refuseNewLink, ruleOf, type RuleSet } from './support/validation.js'
import {
  create, exists, findOrFail, first, forbid, idOf, ids, intParam, NOW, phpBool, phpFloat, phpInt, phpStr, pool,
  productOf, refuse, run, save, transaction, value, type Row,
} from './support/db.js'

const trim = (v: unknown) => phpStr(v).replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
const categoryOf = (c: Ctx) => {
  const id = idOf(c, 'category')
  return findOrFail(pool(c), 'Category', 'select * from categories where business_id = $1 and id = $2', [c.bid, id], id)
}
const named = (m: Row) => json({ ok: true, category: { id: Number(m.id), name: m.name, name_en: m.name_en } })
const card = (m: Row) =>
  json({
    ok: true,
    category: { id: Number(m.id), card_hidden: Boolean(m.card_hidden), card_image: trim(m.card_image) !== '' ? m.card_image : null },
  })
export { card, categoryOf }

export const storeCategory: Handler = async (c, request) => {
  const data = await request.validateSet(V.storeCategory({ bid: c.bid }))
  const m = await create(pool(c), 'categories', { ...fillEnglish(data), business_id: c.bid })
  await logActivity(pool(c), c, 'created', `أضاف قسم «${m.name}»`, { subjectId: Number(m.id) })
  return named(m)
}
export const updateCategory: Handler = async (c, request) => {
  const model = await categoryOf(c)
  const data = await request.validateSet(V.updateCategory({ bid: c.bid, id: Number(model.id) }))
  const en = trim(data.name_en)
  const m = await save(pool(c), 'categories', model, fillEnglish({ name: trim(data.name), name_en: en === '' || en === '0' ? null : en }))
  await logActivity(pool(c), c, 'updated', `عدّل اسم قسم «${m.name}»`, { subjectId: Number(m.id) })
  return named(m)
}
export const destroyCategory: Handler = async (c) => {
  const m = await categoryOf(c)
  if (await exists(pool(c), 'select 1 from products where category_id = $1 limit 1', [m.id]))
    throw refuse(c, { category: c.t('لا تُحذف فئةٌ فيها منتجات — حتّى المطفأة أو غير المنشورة أو المحذوفة. انقلها إلى فئةٍ أخرى أوّلًا.') })
  await run(pool(c), 'delete from categories where id = $1', [m.id])
  await logActivity(pool(c), c, 'deleted', `حذف قسم «${m.name}»`, { subjectId: Number(m.id) })
  return json({ ok: true, id: Number(m.id) })
}
export const categoryCard: Handler = async (c, request) => {
  const model = await categoryOf(c)
  const data = await request.validateSet(V.categoryCard())
  const m = await save(pool(c), 'categories', model, { card_hidden: phpBool(data.card_hidden) })
  await logActivity(pool(c), c, 'updated', `${m.card_hidden ? 'أخفى' : 'أظهر'} بطاقة قسم «${m.name}» في «تسوّق حسب الفئة»`, { subjectId: Number(m.id) })
  return card(m)
}
export const categoryCardImage: Handler = async (c, request) => {
  const model = await categoryOf(c)
  await request.validateSet(V.categoryCardImage())
  const m = await save(pool(c), 'categories', model, { card_image: await putWebsite(c, request.file('image')!) })
  await logActivity(pool(c), c, 'updated', `وضع صورةً لبطاقة قسم «${m.name}»`, { subjectId: Number(m.id) })
  return card(m)
}
export const clearCategoryCardImage: Handler = async (c) => {
  const m = await save(pool(c), 'categories', await categoryOf(c), { card_image: null })
  await logActivity(pool(c), c, 'updated', `أزال صورة بطاقة قسم «${m.name}»`, { subjectId: Number(m.id) })
  return card(m)
}
export const orderCategories: Handler = async (c, request) => {
  const data = await request.validateSet(V.orderCategories({ bid: c.bid }))
  const given = (Object.values(data.ids) as unknown[]).map(phpInt)
  const rest = await ids(
    pool(c),
    'select id from categories where business_id = $1 and id <> all($2::bigint[]) order by case when sort_order is null then 1 else 0 end, sort_order, name',
    [c.bid, given]
  )
  const order = [...given, ...rest]
  await transaction(c, async (tx) => {
    for (const [i, id] of order.entries())
      await run(tx, `update categories set sort_order = $3, updated_at = ${NOW} where business_id = $1 and id = $2`, [c.bid, id, i + 1])
  })
  await logActivity(pool(c), c, 'updated', 'رتّب فئات الموقع')
  return json({ ok: true, ids: order })
}

// ───────── الإضافات ─────────
/** قواعدُ التعديل: المولَّدةُ لإضافة المتجر؛ والخاصّةُ بمنتجها لا يُغيَّر نطاقُها واسمُها فريدٌ فيه */
function addonRules(c: Ctx, model: Row): RuleSet {
  const set = V.updateAddon({ bid: c.bid, id: Number(model.id) })
  const kept = model.inventory_product_id === null ? null : Number(model.inventory_product_id)
  const link = ruleOf(set, 'inventory_product_id').slice(0, 2)
  const rules: any = { ...set.rules, inventory_product_id: [...link, refuseNewLink(c.bid, kept)] }
  if (model.product_id === null) return { ...set, rules }
  const { product_id: own, scope: _s, product_ids: _p, name: _n, ...others } = rules
  return {
    ...set,
    rules: {
      product_id: own,
      scope: ['prohibited'],
      product_ids: ['prohibited'],
      name: ['required', 'string', 'max:100', `unique:addons,name,"${model.id}",id,business_id,"${c.bid}",product_id,"${model.product_id}"`],
      ...others,
    },
  }
}
const given = (data: Row, key: string) => Object.hasOwn(data, key) && data[key] !== null
/** ما يُكتب من المدخل: المنفذان والمخزون والنطاق */
function addonColumns(data: Row, current: Row | null): Row {
  const pid = data.inventory_product_id ?? null
  const stock = pid === null || pid === '' ? null : phpInt(pid)
  return {
    ...Object.fromEntries(['name', 'name_en', 'price'].filter((k) => Object.hasOwn(data, k)).map((k) => [k, data[k]])),
    pos_enabled: given(data, 'pos_enabled') ? phpBool(data.pos_enabled) : (current?.pos_enabled ?? true),
    web_enabled: given(data, 'web_enabled') ? phpBool(data.web_enabled) : (current?.web_enabled ?? false),
    inventory_product_id: stock,
    inventory_quantity: stock && given(data, 'inventory_quantity') ? phpFloat(data.inventory_quantity) : null,
    scope: !current?.product_id && data.scope === SCOPE_SELECTED ? SCOPE_SELECTED : null,
  }
}
async function assertWholeBoutiquePieces(c: Ctx, data: Row): Promise<void> {
  const pid = data.inventory_product_id ?? null
  if (pid === null || pid === '') return
  const owned = await exists(pool(c), 'select 1 from products where business_id = $1 and id = $2 and boutique_id is not null and deleted_at is null', [c.bid, phpInt(pid)])
  const each = phpFloat(data.inventory_quantity ?? 1)
  if (owned && Math.abs(each - Math.round(each)) > 0.0001)
    throw refuse(c, { inventory_quantity: c.t('قطعةُ البوتيك تُؤخذ قطعًا كاملة — اكتب عددًا صحيحًا.') })
}
async function syncScopeProducts(c: Ctx, addon: Row, data: Row): Promise<void> {
  if (addon.product_id !== null) return
  if (addon.scope !== SCOPE_SELECTED) {
    await run(pool(c), 'delete from product_addons where addon_id = $1', [addon.id])
    return
  }
  const list = [...new Set((Object.values(data.product_ids ?? []) as unknown[]).map(phpInt))]
  await transaction(c, async (tx) => {
    await tx.query('select * from addons where id = $1 for no key update', [addon.id])
    await run(tx, 'delete from product_addons where addon_id = $1', [addon.id])
    for (const [i, productId] of list.entries()) await linkAddon(tx, c.bid, productId, addon.id, i)
  })
}
export const linkAddon = (q: Parameters<typeof run>[0], bid: number, productId: unknown, addonId: unknown, order: number) =>
  run(
    q,
    `insert into product_addons (business_id, product_id, addon_id, sort_order, created_at, updated_at) values ($1, $2, $3, $4, ${NOW}, ${NOW}) on conflict do nothing`,
    [bid, productId, addonId, order]
  )
const addonReply = async (c: Ctx, id: unknown) => json({ ok: true, addon: await addonPayload(pool(c), c.locale, id) })

export const storeAddon: Handler = async (c, request) => {
  const data = await request.validateSet(V.storeAddon({ bid: c.bid }))
  await assertWholeBoutiquePieces(c, data)
  const addon = await create(pool(c), 'addons', {
    ...addonColumns(data, null),
    business_id: c.bid,
    active: given(data, 'active') ? phpBool(data.active) : true,
    product_id: null,
  })
  await syncScopeProducts(c, addon, data)
  await logActivity(pool(c), c, 'created', `أضاف إضافة «${addon.name}»`, { subjectId: Number(addon.id) })
  return addonReply(c, addon.id)
}
export const updateAddon: Handler = async (c, request) => {
  const id = idOf(c, 'addon')
  const model = await findOrFail(pool(c), 'Addon', 'select * from addons where business_id = $1 and id = $2', [c.bid, id], id)
  const data = await request.validateSet(addonRules(c, model))
  await assertWholeBoutiquePieces(c, data)
  const m = await save(pool(c), 'addons', model, {
    ...addonColumns(data, model),
    active: Object.hasOwn(data, 'active') ? phpBool(data.active) : Boolean(model.active),
  })
  await syncScopeProducts(c, m, data)
  await logActivity(pool(c), c, 'updated', `عدّل إضافة «${m.name}»`, { subjectId: Number(m.id) })
  return addonReply(c, m.id)
}
export const addonsDisplay: Handler = async (c, request) => {
  if (!isOwner(c.user)) throw forbid(403)
  const { layout } = await request.validateSet(V.addonsDisplay())
  const key = 'pos_addons_layout'
  const row = await first(pool(c), 'select * from settings where business_id = $1 and key = $2 limit 1', [c.bid, key])
  if (row) await save(pool(c), 'settings', row, { value: layout })
  else await create(pool(c), 'settings', { business_id: c.bid, key, value: layout })
  await logActivity(pool(c), c, 'updated', `غيّر عرض الإضافات في نقطة البيع إلى «${layout}»`)
  return json({ ok: true, layout })
}

/** AddonController::pair */
async function pair(c: Ctx) {
  const product = await productOf(c, idOf(c), pool(c))
  const id = intParam(c.http.params.addon)
  const addon = await findOrFail(pool(c), 'Addon', 'select * from addons where business_id = $1 and id = $2', [c.bid, id], id)
  return { product, addon }
}
const refused = (message: string) => json({ message, errors: { addon: [message] } }, 422)
export const link: Handler = async (c) => {
  const { product, addon } = await pair(c)
  const scope = scopeName(addon)
  if (scope !== SCOPE_SELECTED)
    return refused(
      scope === SCOPE_ALL
        ? c.t('«:name» إضافةٌ عامّة — تظهر مع هذا المنتج أصلًا.', { name: addon.name })
        : c.t('«:name» خاصّةٌ بمنتجٍ آخر ولا تُربط بغيره.', { name: addon.name })
    )
  const last = await value(pool(c), 'select max(sort_order) from product_addons where addon_id = $1', [addon.id])
  await linkAddon(pool(c), c.bid, product.id, addon.id, phpInt(last) + 1)
  await logActivity(pool(c), c, 'updated', `ربط إضافة «${addon.name}» بـ${product.name}`, { subjectId: Number(product.id) })
  return addonReply(c, addon.id)
}
export const unlink: Handler = async (c) => {
  const { product, addon } = await pair(c)
  const scope = scopeName(addon)
  if (scope !== SCOPE_SELECTED)
    return refused(
      scope === SCOPE_ALL
        ? c.t('«:name» إضافةٌ عامّة — غيّر نطاقها إلى «منتجات محددة» من صفحة الإضافات لتستثني منتجًا.', { name: addon.name })
        : c.t('«:name» خاصّةٌ بهذا المنتج — أوقفها بدل فكّها.', { name: addon.name })
    )
  await run(pool(c), 'delete from product_addons where product_id = $1 and addon_id = $2', [product.id, addon.id])
  await logActivity(pool(c), c, 'updated', `فكّ إضافة «${addon.name}» عن ${product.name}`, { subjectId: Number(product.id) })
  return addonReply(c, addon.id)
}
