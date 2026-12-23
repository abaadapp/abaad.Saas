/**
 * C14 — ProductController: إنشاءُ المنتج بتركيبه، وتعديلُه، ونسخُه، والتعديلُ السريع والجماعيّ، ووضعُه في الموقع، وتعطيلُه وحذفُه.
 * الكمّيّةُ تكتب رفَّ الفرع وحركتَه وقيدَها معًا، بقفل الصنف ثمّ المتجر.
 */
import { archivedBoutique, isArrLike, ruleOf, UploadedFile, type LaravelRequest, type RuleSet } from './support/validation.js'
import * as V from '../core/validation/generated/admin_product_controller.js'
import { logActivity } from '../settings/activity.js'
import { enforceLimit } from '../settings/business.js'
import { back, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import * as T5 from '../t5/stock.js'
import { roundN } from '../t5/round.js'
import * as Images from './images.js'
import { linkAddon } from './catalog.js'
import { json } from './http.js'
import { fillEnglish } from './support/catalog.js'
import {
  all, create, exists, first, forbid, rawIdOf, ids, lockShop, NOW, phpBool, phpFloat, phpInt, phpStr, pool,
  productOf, refuse, run, save, transaction, trash, type Q, type Row,
} from './support/db.js'
import { SHOPS } from './support/constants.js'
import * as Stock from './support/stock.js'

const GIFT_CARD = 'كرت هدية'
const NO_ADJUST = 'ليس لديك صلاحية تسوية كمية المخزون — احفظ المنتج بكميته كما هي.'
const has = (o: Row, k: string) => Object.hasOwn(o, k)
export const soldOutAllowed = (bid: number) => SHOPS.WEBSITE_SOLD_OUT.includes(bid)
export const websiteStatusOf = (p: Row) => (!p.published ? 'hidden' : p.website_sold_out ? 'sold_out' : 'available')

/** ‎$request->boolean($key, $default)‎: المفتاحُ الغائب وحدَه يأخذ الافتراضيّ */
const flag = (r: LaravelRequest, key: string, dflt = false) => (r.all.has(key) ? r.boolean(key) : dflt)

function assertMayAssignBoutique(c: Ctx, before: unknown, after: unknown): void {
  const of = (v: unknown) => (v === null || v === undefined || v === '' ? null : phpInt(v))
  if (of(before) !== of(after) && !may(c.user, 'boutique.products'))
    throw refuse(c, { boutique_id: c.t('ليس لديك صلاحية ربط المنتجات بالبوتيك أو فكّها.') })
}
/** BoutiqueHistory::holdForLink — صفُّ البوتيك يُمسك قبل الكتابة: ما حُذف أو أُوقف بين التحقّق والحفظ لا يُربط به */
async function holdForLink(c: Ctx, tx: Q, boutiqueId: unknown, keep: number | null = null): Promise<void> {
  if (boutiqueId === null || boutiqueId === undefined || boutiqueId === '') return
  const held = await first(tx, 'select id, name, active from boutiques where business_id = $1 and id = $2 for share', [c.bid, phpInt(boutiqueId)])
  if (held === null)
    throw refuse(c, { boutique_id: c.t('حُذف هذا البوتيك قبل أن يصل حفظك — لم يُربط به شيء. اختر بوتيكًا آخر.') })
  if (Number(held.id) !== keep && !held.active)
    throw refuse(c, { boutique_id: c.t('«:name» موقوف — لا تُربط به أصنافٌ جديدة، وما رُبط به قبلُ يبقى. فعِّله من «تعديل» إن أردت ربطه.', { name: held.name }) })
}
/** GiftCardProduct::forSave — كرتُ الهديّة صنفٌ واحد في المتجر، ولا مخزونَ له */
async function giftCard(c: Ctx, data: Row, existing: Row | null): Promise<Row> {
  if (!SHOPS.GIFT_CARD.includes(c.bid)) return data
  let out = data
  if (!existing?.is_gift_card) {
    if (phpStr(data.name ?? existing?.name ?? '') !== GIFT_CARD) return data
    if (await exists(pool(c), 'select 1 from products where business_id = $1 and is_gift_card = true and deleted_at is null and id is distinct from $2 limit 1', [c.bid, existing?.id ?? null]))
      throw refuse(c, { name: c.t('كرت الهدية موجود في منتجاتك — عدّله بدل إضافة كرت آخر.') })
    out = { ...data, is_gift_card: true }
  }
  if (existing === null) return { ...out, tracks_stock: false, quantity: 0 }
  if (has(out, 'tracks_stock') ? out.tracks_stock : existing.tracks_stock)
    throw refuse(c, { tracks_stock: c.t('كرت الهدية غير مرتبط بالمخزون.') })
  return out
}

// ───────── الرمز والباركود ─────────
function initials(name: string): string | null {
  const words = name.trim().split(/[ \t\n\v\f\r]+/).filter((w) => w !== '' && w !== '0')
  if (words.length >= 2) {
    let letters = ''
    for (const w of words) {
      letters += (/[A-Za-z]/.exec(w)?.[0] ?? '').toUpperCase()
      if (letters.length === 3) break
    }
    return letters.length >= 2 ? letters : null
  }
  const latin = (words[0] ?? '').replace(/[^A-Za-z]/g, '')
  return latin.length >= 2 ? latin.slice(0, 3).toUpperCase() : null
}
export async function skuPrefix(c: Ctx): Promise<string> {
  const seen = new Map<string, number>()
  for (const { sku } of await all(pool(c), 'select sku from products where business_id = $1 and sku is not null and deleted_at is null order by id desc limit 50', [c.bid])) {
    const p = /^([A-Za-z]{2,5})-\d+\n?$/.exec(sku)?.[1].toUpperCase()
    if (p) seen.set(p, (seen.get(p) ?? 0) + 1)
  }
  const [top] = [...seen].sort((a, b) => b[1] - a[1])
  if (top) return top[0]
  const shop = await first(pool(c), 'select name, name_en from businesses where id = $1', [c.bid])
  return initials(shop?.name_en ?? '') ?? initials(shop?.name ?? '') ?? 'SKU'
}
const random = (from: number, to: number) => from + Math.floor(Math.random() * (to - from + 1))
async function unused(c: Ctx, column: 'sku' | 'barcode', make: () => string): Promise<string> {
  for (;;) {
    const code = make()
    if (!(await exists(pool(c), `select 1 from products where business_id = $1 and ${column} = $2 and deleted_at is null limit 1`, [c.bid, code]))) return code
  }
}
export async function newSku(c: Ctx): Promise<string> {
  const prefix = await skuPrefix(c)
  return unused(c, 'sku', () => `${prefix}-${String(random(1, 99999)).padStart(5, '0')}`)
}
export const newBarcode = (c: Ctx) => unused(c, 'barcode', () => '628' + String(random(0, 9999999999)).padStart(10, '0'))

// ───────── الإنشاء ─────────
const limitMb = (kb: number) => roundN(kb / 1024, 1)
/** قواعدُ الإنشاء بحدّ الرفع الذي يقرؤه الخادم وقتها */
function storeRules(c: Ctx, perFile: number): RuleSet {
  const set = V.store({ bid: c.bid })
  const big = { 'image.max': c.t('حجم الصورة يتجاوز :n ميغابايت.', { n: limitMb(perFile) }) }
  const messages = (l: 'ar' | 'en') => ({ ...set.messages![l], ...big, 'images.*.max': big['image.max'] })
  return {
    ...set,
    rules: { ...set.rules, 'image': ['nullable', 'image', `max:${perFile}`], 'images.*': ['image', `max:${perFile}`] },
    messages: { ar: messages('ar'), en: messages('en') },
  }
}
const uploads = (request: LaravelRequest): UploadedFile[] => {
  const many = request.input('images')
  const list = isArrLike(many) ? many.values() : []
  return [request.file('image'), ...list].filter((f): f is UploadedFile => f instanceof UploadedFile)
}
/** ProductCompositionController::applyDraft — مقاساتٌ ووصفةٌ وإضافاتٌ كُتبت قبل أن يوجد المنتج */
async function applyDraft(c: Ctx, tx: Q, product: Row, draft: Row): Promise<void> {
  const list = (v: unknown): Row[] => Object.values((v ?? []) as Row)
  const variants: number[] = []
  for (const [i, v] of list(draft.variants).entries()) {
    if (!has(v, 'sku')) throw new Error('Undefined array key "sku"') // كما في PHP: ‎$v['sku'] ?: null‎
    const row = await create(tx, 'product_variants', {
      ...fillEnglish({ name: v.name, name_en: v.name_en ?? null }),
      business_id: c.bid, product_id: product.id, sku: v.sku === '0' ? null : v.sku, price: v.price, active: true, sort_order: i,
    })
    variants.push(Number(row.id))
  }
  const withRecipes = await ids(tx, 'select distinct product_id from recipe_items where business_id = $1', [c.bid])
  const seen = new Map<string, Row>()
  let order = 0
  for (const r of list(draft.recipe)) {
    const componentId = phpInt(r.component_product_id)
    const variantId = r.variant_index === null || r.variant_index === undefined ? null : (variants[phpInt(r.variant_index)] ?? null)
    if (componentId === Number(product.id) || withRecipes.includes(componentId)) continue
    const key = `${variantId ?? 0}:${componentId}`
    const twin = seen.get(key)
    if (twin) {
      seen.set(key, await save(tx, 'recipe_items', twin, { quantity: phpFloat(twin.quantity) + phpFloat(r.quantity) }))
      continue
    }
    seen.set(
      key,
      await create(tx, 'recipe_items', {
        business_id: c.bid, product_id: product.id, variant_id: variantId, component_product_id: componentId,
        quantity: r.quantity, wastage_percent: r.wastage_percent ?? 0, sort_order: order++,
      })
    )
  }
  const addonIds = list(draft.addon_ids).map(phpInt)
  for (const a of list(draft.new_addons)) {
    if (!has(a, 'private') || a.private === null)
      throw refuse(c, { 'composition.new_addons': c.t('لا تُنشأ إضافةٌ خاصّةٌ بمنتجٍ واحد — تُنشأ للمتجر ثمّ يُضيَّق مداها.') })
    const stock = phpBool(a.inventory_product_id) ? phpInt(a.inventory_product_id) : null
    const en = phpStr(a.name_en).trim()
    const known = await first(tx, 'select id from addons where business_id = $1 and product_id is null and name = $2 limit 1', [c.bid, a.name])
    const addon =
      known ??
      (await create(tx, 'addons', {
        business_id: c.bid, product_id: null, name: a.name, name_en: en === '' ? null : en, price: a.price, active: true,
        inventory_product_id: stock,
        inventory_quantity: stock && (a.inventory_quantity ?? null) !== null ? phpFloat(a.inventory_quantity) : null,
      }))
    addonIds.push(Number(addon.id))
  }
  for (const [i, id] of [...new Set(addonIds)].entries()) await linkAddon(tx, c.bid, product.id, id, i)
}
export const store: Handler = async (c, request) => {
  const { composition, ...data }: Row = await request.validateSet(storeRules(c, Images.uploadLimits().perFile))
  delete data.image
  delete data.images
  assertMayAssignBoutique(c, null, data.boutique_id)
  const files = uploads(request)
  if (files.length > Images.MAX)
    throw refuse(c, { images: c.t('لا يحمل المنتج أكثر من :max صور — اخترتَ :got.', { max: Images.MAX, got: files.length }) })
  await enforceLimit(pool(c), c.locale, c.shop, 'products')
  const tracks = flag(request, 'tracks_stock', true)
  const ready: Row = await giftCard(c, { ...data, cost: data.cost ?? 0, tracks_stock: tracks, quantity: tracks ? (data.quantity ?? 0) : 0 }, null)
  Object.assign(ready, {
    alert_qty: ready.alert_qty ?? 10,
    tax: ready.tax ?? null,
    discount: ready.discount ?? 0,
    sku: ready.sku && ready.sku !== '0' ? ready.sku : await newSku(c),
    barcode: ready.barcode && ready.barcode !== '0' ? ready.barcode : await newBarcode(c),
    active: flag(request, 'active', true),
    published: flag(request, 'published', true),
    pos_enabled: flag(request, 'pos_enabled', true),
    website_sold_out: soldOutAllowed(c.bid) && flag(request, 'website_sold_out'),
    description_web_enabled: flag(request, 'description_web_enabled', true),
    description_pos_enabled: flag(request, 'description_pos_enabled'),
  })
  const originals = request.input('originals')
  const { paths: saved, found } = await Images.putAll(c, files, isArrLike(originals) ? originals.values() : originals === null ? [] : [originals])
  const paths = [...new Set(saved)]
  let product: Row
  try {
    product = await transaction(c, async (tx) => {
      await holdForLink(c, tx, ready.boutique_id)
      await lockShop(tx, c.bid)
      const row = await create(tx, 'products', { image: paths[0] ?? null, ...ready, business_id: c.bid })
      const branch = await Stock.activeBranch(c, tx)
      await T5.adjust(tx, c.bid, branch, row.id, phpInt(ready.quantity))
      await Stock.note(c, tx, branch, row, phpInt(ready.quantity), Stock.OPENING)
      await Images.attach(c, tx, row, paths.slice(1))
      if (composition && Object.keys(composition).length) await applyDraft(c, tx, row, composition)
      return row
    })
  } catch (e) {
    await Images.forgetFiles(c, paths)
    throw e
  } finally {
    await Images.settle(found.map((f) => f.path))
  }
  await logActivity(pool(c), c, 'created', 'أضاف منتجًا: ' + data.name)
  const notice = await Images.foundNotice(c, found, Number(product.id))
  const msg = c.t('تم إضافة المنتج بنجاح')
  return { to: routeUrl('admin.products.index'), toast: { msg: notice === null ? msg : `${msg} ${notice}`, type: 'success' } }
}

// ───────── التعديل ─────────
/** تعديلُ الكمّيّة في معاملة الحفظ: الصلاحيّةُ ثمّ رصيدُ الفرع. يعيد ما يُكتب بعد حفظ الصفّ */
async function assertQuantity(c: Ctx, tx: Q, locked: Row, quantity: unknown) {
  const old = Number(locked.quantity)
  const delta = phpInt(quantity) - old
  if (delta !== 0 && !may(c.user, 'stock.adjust')) throw refuse(c, { quantity: c.t(NO_ADJUST) })
  const branch = await Stock.activeBranch(c, tx)
  await T5.ensureAllocated(tx, c.bid, locked.id, old)
  await Stock.refuseOverdraw(c, tx, branch, locked, delta)
  return { branch, delta }
}
export const update: Handler = async (c, request) => {
  const product = await productOf(c, rawIdOf(c), pool(c))
  const own = product.boutique_id === null ? null : Number(product.boutique_id)
  const set = V.update({ bid: c.bid, id: Number(product.id) })
  const boutique = ruleOf(set, 'boutique_id').slice(0, 3)
  const data: Row = await request.validateSet({ ...set, rules: { ...set.rules, boutique_id: [...boutique, archivedBoutique(c.bid, own)] as any } })
  data.name_en ??= null
  if (has(data, 'boutique_id')) assertMayAssignBoutique(c, product.boutique_id, data.boutique_id)
  for (const key of ['active', 'published', 'pos_enabled', 'description_pos_enabled', 'description_web_enabled'])
    if (request.all.has(key)) data[key] = request.boolean(key)
  delete data.website_sold_out
  if (request.all.has('website_sold_out') && soldOutAllowed(c.bid)) data.website_sold_out = request.boolean('website_sold_out')
  data.cost ??= 0
  if (request.all.has('tracks_stock')) data.tracks_stock = request.boolean('tracks_stock')
  const ready = await giftCard(c, data, product)
  ready.quantity ??= 0
  ready.alert_qty ??= 10
  ready.tax ??= null
  ready.discount ??= 0
  const saved = await transaction(c, async (tx) => {
    const locked = await productOf(c, product.id, tx, true)
    await holdForLink(c, tx, ready.boutique_id, locked.boutique_id === null ? null : Number(locked.boutique_id))
    await lockShop(tx, c.bid)
    if (!(ready.tracks_stock ?? locked.tracks_stock)) ready.quantity = Number(locked.quantity)
    const { branch, delta } = await assertQuantity(c, tx, locked, ready.quantity)
    const row = await save(tx, 'products', locked, ready)
    await T5.adjust(tx, c.bid, branch, row.id, delta)
    await Stock.note(c, tx, branch, row, delta, Stock.MANUAL)
    return row
  })
  await logActivity(pool(c), c, 'updated', 'عدّل المنتج: ' + saved.name, { subjectId: Number(saved.id) })
  return { to: routeUrl('admin.products.edit', { id: product.id }), toast: { msg: c.t('تم تحديث المنتج بنجاح'), type: 'success' } }
}
export const quickUpdate: Handler = async (c, request) => {
  const product = await productOf(c, rawIdOf(c), pool(c))
  const data = await request.validateSet(V.quickUpdate())
  await transaction(c, async (tx) => {
    const locked = await productOf(c, product.id, tx, true)
    await lockShop(tx, c.bid)
    const changes: Row = {}
    if ((data.price ?? null) !== null) changes.price = data.price
    if ((data.quantity ?? null) !== null && locked.tracks_stock) {
      changes.quantity = phpInt(data.quantity)
      const { branch, delta } = await assertQuantity(c, tx, locked, data.quantity)
      await T5.adjust(tx, c.bid, branch, locked.id, delta)
      await Stock.note(c, tx, branch, { ...locked, ...changes }, delta, Stock.MANUAL)
    }
    await save(tx, 'products', locked, changes)
  })
  await logActivity(pool(c), c, 'updated', 'عدّل سريعًا: ' + product.name, { subjectId: Number(product.id) })
  return back({ msg: c.t('حُفظ'), type: 'success' })
}

// ───────── النسخ ─────────
/** ‎$model->replicate($except)‎: كلُّ الأعمدة عدا المفتاح والأختام وما يُستثنى */
const replica = (row: Row, except: string[] = []): Row =>
  Object.fromEntries(Object.entries(row).filter(([k]) => !['id', 'created_at', 'updated_at', ...except].includes(k)))
export const duplicate: Handler = async (c) => {
  const source = await productOf(c, rawIdOf(c), pool(c))
  await enforceLimit(pool(c), c.locale, c.shop, 'products')
  const copy = {
    ...replica(source, ['is_gift_card']),
    name: `${source.name} — ${c.t('نسخة')}`,
    sku: await newSku(c),
    barcode: await newBarcode(c),
    quantity: 0,
    image: await Images.copyMainFile(c, source),
  }
  const saved = await transaction(c, async (tx) => {
    const row = await create(tx, 'products', copy)
    const map = new Map<string, unknown>()
    for (const v of await all(tx, 'select * from product_variants where product_id = $1 and deleted_at is null order by sort_order, id', [source.id])) {
      const made = await create(tx, 'product_variants', { ...replica(v), product_id: row.id })
      map.set(String(v.id), made.id)
    }
    for (const r of await all(tx, 'select * from recipe_items where product_id = $1 order by id', [source.id]))
      await create(tx, 'recipe_items', { ...replica(r), product_id: row.id, variant_id: map.get(String(r.variant_id)) ?? null })
    for (const l of await all(tx, 'select addon_id, sort_order, business_id from product_addons where product_id = $1 order by sort_order', [source.id]))
      await linkAddon(tx, l.business_id, row.id, l.addon_id, l.sort_order)
    return row
  })
  await logActivity(pool(c), c, 'created', 'نسخ المنتج: ' + source.name, { subjectId: Number(saved.id) })
  return { to: routeUrl('admin.products.edit', { id: saved.id }), toast: { msg: c.t('نُسخ المنتج — عدّل اسمه وكميته'), type: 'success' } }
}

// ───────── الإجراء الجماعيّ والحذف ─────────
const trashed = (c: Ctx, p: Row) =>
  logActivity(pool(c), c, 'deleted', 'حذف المنتج: ' + p.name, { subjectId: Number(p.id), subjectType: 'product' })
export const bulk: Handler = async (c, request) => {
  const data = await request.validateSet(V.bulk({ bid: c.bid }))
  const chosen = Object.values(data.ids).map(phpInt)
  const where = 'business_id = $1 and id = any($2::bigint[]) and deleted_at is null'
  const many = (set: string, v: unknown) => run(pool(c), `update products set ${set} = $3, updated_at = ${NOW} where ${where}`, [c.bid, chosen, v])
  const rows = () => all(pool(c), `select * from products where ${where}`, [c.bid, chosen])
  let count = 0
  const kept: Row[] = []
  switch (data.action) {
    case 'activate':
    case 'deactivate':
      count = await many('active', data.action === 'activate')
      break
    case 'category':
      count = await many('category_id', data.category_id ?? null)
      break
    case 'price': {
      const percent = phpFloat(data.percent ?? 0)
      for (const p of await rows()) {
        await save(pool(c), 'products', p, { price: Math.max(0, roundN(Number(p.price) * (1 + percent / 100), 3)) })
        count++
      }
      break
    }
    case 'delete':
      for (const p of await rows()) {
        if (Number(p.quantity) !== 0 && !request.boolean('ack_stock')) {
          kept.push(p)
          continue
        }
        await trashed(c, p)
        await trash(pool(c), 'products', p.id)
        count++
      }
  }
  await logActivity(pool(c), c, 'updated', `إجراء جماعي (${data.action}) على ${count} منتجًا`)
  if (!kept.length) return back({ msg: c.t('طُبّق على :n منتجًا', { n: count }), type: 'success' })
  const names = kept.slice(0, 3).map((p) => p.name).join('، ') + (kept.length > 3 ? '…' : '')
  return back({
    msg: c.t('حُذف :n، وبقي :names — فيها بضاعة. عطّلها، أو أعِد الحذف مؤكَّدًا.', { n: count, names }),
    type: 'warning',
    confirm: {
      url: routeUrl('admin.products.bulk'),
      method: 'post',
      label: c.t('احذفها على أيّ حال'),
      data: { action: 'delete', ids: kept.map((p) => Number(p.id)) },
    },
  })
}
export const websiteStatus: Handler = async (c, request): Promise<Reply> => {
  if (!soldOutAllowed(c.bid)) throw forbid(404)
  const product = await productOf(c, rawIdOf(c), pool(c))
  const { status } = await request.validateSet(V.websiteStatus())
  const columns = status === 'hidden' ? { published: false } : { published: true, website_sold_out: status === 'sold_out' }
  const p = await save(pool(c), 'products', product, columns)
  const said = {
    sold_out: `علّم «${p.name}» نفدت الكمية في الموقع`,
    hidden: `أخفى «${p.name}» من الموقع`,
    available: `جعل «${p.name}» متوفّرًا في الموقع`,
  }[status as 'hidden']
  await logActivity(pool(c), c, 'updated', said, { subjectId: Number(p.id), subjectType: 'product' })
  return json({ ok: true, status: websiteStatusOf(p), published: Boolean(p.published), website_sold_out: Boolean(p.website_sold_out) })
}
export const toggle: Handler = async (c) => {
  const p = await productOf(c, rawIdOf(c), pool(c))
  const active = !p.active
  await save(pool(c), 'products', p, { active })
  await logActivity(pool(c), c, 'updated', (active ? 'فعّل المنتج: ' : 'عطّل المنتج: ') + p.name, { subjectId: Number(p.id), subjectType: 'product' })
  const msg = active
    ? c.t('فُعّل «:name» — عاد يُباع في القنوات المختارة له.', { name: p.name })
    : c.t('عُطّل «:name» — لا يُباع في نقطة البيع ولا في المتجر الإلكتروني، ورصيدُه وتاريخه كما هما.', { name: p.name })
  return back({ msg, type: 'success' })
}
export const destroy: Handler = async (c, request) => {
  const p = await productOf(c, rawIdOf(c), pool(c))
  const qty = Number(p.quantity)
  if (qty !== 0 && !request.boolean('ack_stock'))
    return back({
      msg: c.t('«:name» في مخزونك منه :qty — وحذفُه يُنقص قيمةَ المخزون بمقداره. عطّله ليختفي من نقطة البيع ويبقى رصيدُه وتاريخه، أو أكّد الحذف.', { name: p.name, qty }),
      type: 'warning',
      confirm: { url: routeUrl('admin.products.destroy', { id: p.id }), label: c.t('احذفه على أيّ حال') },
    })
  await trashed(c, p)
  await trash(pool(c), 'products', p.id)
  return {
    to: routeUrl('admin.products.index'),
    toast: { msg: c.t('تم حذف المنتج'), type: 'success', undo: { url: routeUrl('admin.products.restore', { id: p.id }), label: p.name } },
  }
}
