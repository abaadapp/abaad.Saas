/** C14 — ProductCompositionController وBoutiquePartsController: مقاساتُ المنتج ووصفتُه وإضافاتُه وقطعُ البوتيك فيه */
import * as B from '../core/validation/generated/admin_boutique_parts_controller.js'
import * as V from '../core/validation/generated/admin_product_composition_controller.js'
import { logActivity } from '../settings/activity.js'
import { back, type Ctx, type Handler } from '../settings/http.js'
import { boutiqueParts, duesActive, vatEnabled } from '../t5/product_view.js'
import { roundN } from '../t5/round.js'
import { linkAddon } from './catalog.js'
import { json } from './http.js'
import { fillEnglish, SCOPE_SELECTED } from './support/catalog.js'
import { refuseNewLink, ruleOf, type RuleSet } from './support/validation.js'
import {
  create, exists, findOrFail, first, forbid, idOf, intParam, phpBool, phpFloat, phpInt, pool, productOf, refuse, run,
  save, transaction, trash, value, type Q, type Row,
} from './support/db.js'

const product = (c: Ctx) => productOf(c, idOf(c), pool(c))
const done = (c: Ctx, msg: string, type = 'success') => back({ msg: c.t(msg), type })

const variantOf = (c: Ctx, p: Row) => {
  const id = intParam(c.http.params.variant)
  return findOrFail(pool(c), 'ProductVariant', 'select * from product_variants where business_id = $1 and product_id = $2 and id = $3 and deleted_at is null', [c.bid, p.id, id], id)
}
export const storeVariant: Handler = async (c, request) => {
  const p = await product(c)
  const data = await request.validateSet(V.storeVariant({ bid: c.bid }))
  const last = await value(pool(c), 'select max(sort_order) from product_variants where product_id = $1 and deleted_at is null', [p.id])
  const v = await create(pool(c), 'product_variants', {
    business_id: c.bid, product_id: p.id, active: true, sort_order: phpInt(last) + 1, ...fillEnglish(data),
  })
  await logActivity(pool(c), c, 'created', `أضاف مقاس «${v.name}» إلى ${p.name}`, { subjectId: Number(p.id) })
  return done(c, 'أُضيف المقاس')
}
export const updateVariant: Handler = async (c, request) => {
  const p = await product(c)
  const v = await variantOf(c, p)
  const data = await request.validateSet(V.updateVariant({ bid: c.bid, id: Number(v.id) }))
  await save(pool(c), 'product_variants', v, fillEnglish(data))
  return done(c, 'حُفظ المقاس')
}
export const destroyVariant: Handler = async (c) => {
  const p = await product(c)
  const v = await variantOf(c, p)
  await trash(pool(c), 'product_variants', v.id)
  await logActivity(pool(c), c, 'deleted', `حذف مقاس «${v.name}» من ${p.name}`, { subjectId: Number(p.id) })
  return done(c, 'حُذف المقاس', 'warning')
}

// ───────── الوصفة ─────────
export const storeRecipeItem: Handler = async (c, request) => {
  const p = await product(c)
  const raw = request.input('component_product_id')
  const asked = phpInt(raw)
  const linked = await exists(pool(c), 'select 1 from recipe_items where business_id = $1 and product_id = $2 and component_product_id = $3 limit 1', [c.bid, p.id, asked])
  const set: RuleSet = V.storeRecipeItem({ bid: c.bid, id: Number(p.id) })
  const component = ruleOf(set, 'component_product_id').slice(0, 2)
  const data = await request.validateSet({
    ...set,
    rules: { ...set.rules, component_product_id: [...component, refuseNewLink(c.bid, linked ? asked : null)] as any },
  })
  if (phpInt(data.component_product_id) === Number(p.id))
    throw refuse(c, { component_product_id: c.t('المنتج لا يكون مكوّنًا في وصفته.') })
  if (await exists(pool(c), 'select 1 from recipe_items where business_id = $1 and product_id = $2 limit 1', [c.bid, data.component_product_id]))
    throw refuse(c, { component_product_id: c.t('هذا الصنف له وصفته الخاصة — المكوّنات أصنافُ مخزونٍ مباشرة لا باقات.') })
  const existing = await first(
    pool(c),
    'select * from recipe_items where product_id = $1 and variant_id is not distinct from $2::bigint and component_product_id = $3 limit 1',
    [p.id, data.variant_id ?? null, data.component_product_id]
  )
  if (existing) await save(pool(c), 'recipe_items', existing, { quantity: phpFloat(existing.quantity) + phpFloat(data.quantity) })
  else {
    const last = await value(pool(c), 'select max(sort_order) from recipe_items where product_id = $1', [p.id])
    await create(pool(c), 'recipe_items', { business_id: c.bid, product_id: p.id, wastage_percent: 0, sort_order: phpInt(last) + 1, ...data })
  }
  await logActivity(pool(c), c, 'updated', `عدّل وصفة ${p.name}`, { subjectId: Number(p.id) })
  return done(c, 'أُضيف المكوّن')
}
const recipeItemOf = (c: Ctx, p: Row) => {
  const id = intParam(c.http.params.item)
  return findOrFail(pool(c), 'RecipeItem', 'select * from recipe_items where business_id = $1 and product_id = $2 and id = $3', [c.bid, p.id, id], id)
}
export const updateRecipeItem: Handler = async (c, request) => {
  const item = await recipeItemOf(c, await product(c))
  const data = await request.validateSet(V.updateRecipeItem())
  await save(pool(c), 'recipe_items', item, { wastage_percent: 0, ...data })
  return done(c, 'حُفظ المكوّن')
}
export const destroyRecipeItem: Handler = async (c) => {
  const item = await recipeItemOf(c, await product(c))
  await run(pool(c), 'delete from recipe_items where id = $1', [item.id])
  return done(c, 'حُذف المكوّن', 'warning')
}

// ───────── الإضافات ─────────
export const syncAddons: Handler = async (c, request) => {
  const p = await product(c)
  const data = await request.validateSet(V.syncAddons({ bid: c.bid, id: Number(p.id) }))
  const list = [...new Set((Object.values(data.addon_ids) as unknown[]).map(phpInt))]
  await transaction(c, async (tx) => {
    await tx.query('select * from products where id = $1 for no key update', [p.id])
    await run(tx, 'delete from product_addons where product_id = $1', [p.id])
    for (const [i, id] of list.entries()) await linkAddon(tx, c.bid, p.id, id, i)
  })
  await logActivity(pool(c), c, 'updated', `عدّل إضافات ${p.name}`, { subjectId: Number(p.id) })
  return done(c, 'حُفظت الإضافات')
}
export const destroyAddon: Handler = async (c) => {
  const p = await product(c)
  const id = intParam(c.http.params.addon)
  const addon = await findOrFail(pool(c), 'Addon', 'select * from addons where business_id = $1 and product_id = $2 and id = $3', [c.bid, p.id, id], id)
  await run(pool(c), 'delete from product_addons where addon_id = $1', [addon.id])
  await run(pool(c), 'delete from addons where id = $1', [addon.id])
  await logActivity(pool(c), c, 'deleted', `حذف إضافة «${addon.name}» من ${p.name}`, { subjectId: Number(p.id) })
  return done(c, 'حُذفت الإضافة', 'warning')
}

// ───────── قطعُ البوتيك في المنتج ─────────
async function opened(c: Ctx): Promise<Row> {
  const p = await product(c)
  if (!(await duesActive(c.bid))) throw forbid(404)
  return p
}
const partsReply = async (c: Ctx, p: Row) => json({ ok: true, parts: (await boutiqueParts(c.bid, p, c.locale))!.parts })
export const storeBoutiquePart: Handler = async (c, request) => {
  const p = await opened(c)
  const data = await request.validateSet(B.store())
  const part = await first(
    pool(c),
    'select p.*, (select count(*) from product_variants v where v.product_id = p.id and v.deleted_at is null) as variants_count from products p where p.business_id = $1 and p.id = $2 and p.boutique_id is not null and p.deleted_at is null',
    [c.bid, phpInt(data.component_product_id)]
  )
  const why = (await vatEnabled(c.bid))
    ? c.t('مستحقُّ البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة.')
    : p.boutique_id !== null
      ? c.t('هذا الصنف نفسُه ملكُ بوتيك — لا يحمل صنفَ بوتيكٍ آخر.')
      : part === null
        ? c.t('اختر صنفًا من بوتيكٍ قائم.')
        : Number(part.id) === Number(p.id)
          ? c.t('لا يدخل الصنفُ في نفسه.')
          : Number(part.variants_count) > 0
            ? c.t('«:name» له مقاسات — لا يدخل باقةً ولا إضافةً حتى يُحفظ سعرُ مقاسه.', { name: part.name })
            : Number(part.price) <= 0
              ? c.t('«:name» بلا سعر — لا يُعرف مستحقُّه.', { name: part.name })
              : null
  if (why !== null) throw refuse(c, { component_product_id: why })
  await transaction(c, (tx) => (data.mode === 'included' ? include(c, tx, p, part!, data) : offer(c, tx, p, part!, data)))
  return partsReply(c, p)
}
async function include(c: Ctx, tx: Q, p: Row, part: Row, data: Row) {
  const row = await first(tx, 'select * from recipe_items where business_id = $1 and product_id = $2 and variant_id is null and component_product_id = $3 limit 1', [c.bid, p.id, part.id])
  const fields = { quantity: phpInt(data.quantity), wastage_percent: 0 }
  if (row) await save(tx, 'recipe_items', row, fields)
  else await create(tx, 'recipe_items', { business_id: c.bid, product_id: p.id, variant_id: null, component_product_id: part.id, ...fields })
  await logActivity(tx, c, 'updated', `أُدخل «${part.name}» من بوتيكه في وصفة ${p.name}`, { subjectId: Number(p.id) })
}
async function offer(c: Ctx, tx: Q, p: Row, part: Row, data: Row) {
  const quantity = phpInt(data.quantity)
  const addon = await create(tx, 'addons', {
    business_id: c.bid,
    name: part.name,
    name_en: part.name_en,
    price: roundN(phpFloat(data.addon_price ?? Number(part.price) * quantity), 3),
    active: true,
    scope: SCOPE_SELECTED,
    inventory_product_id: part.id,
    inventory_quantity: quantity,
    pos_enabled: phpBool(data.pos_enabled ?? true),
    web_enabled: phpBool(data.web_enabled ?? false),
  })
  await linkAddon(tx, c.bid, p.id, addon.id, 0)
  await logActivity(tx, c, 'created', `أُضيف «${part.name}» من بوتيكه إضافةً اختياريّة لـ${p.name}`, { subjectId: Number(p.id) })
}
export const destroyBoutiquePart: Handler = async (c) => {
  const p = await opened(c)
  const { kind, part } = c.http.params
  const gone =
    kind === 'included'
      ? await run(pool(c), 'delete from recipe_items where business_id = $1 and product_id = $2 and id = $3 and component_product_id in (select id from products where business_id = $1 and boutique_id is not null and deleted_at is null)', [c.bid, p.id, intParam(part)])
      : await run(pool(c), 'delete from product_addons where business_id = $1 and product_id = $2 and addon_id = $3', [c.bid, p.id, intParam(part)])
  if (gone === 0) throw forbid(404)
  return partsReply(c, p)
}
