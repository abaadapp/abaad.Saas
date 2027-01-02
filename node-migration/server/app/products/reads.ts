/** C14 — شاشاتُ المنتج: القائمةُ (ProductController::index) والإنشاءُ والعرضُ والتعديل (PageController) وخلاصةُ المخزون */
import { str } from '../core/validation/php.js'
import { queryPairs } from './support/query.js'
import { displayMoney } from './support/money.js'
import type { Ctx, Handler } from '../settings/http.js'
import { may, productsOnly } from '../settings/permissions.js'
import { productRow } from './support/product_row.js'
import { addonsDisplay, boutiqueLinks, boutiqueOptions, boutiqueParts, compositionBlank, compositionPayload, holdsBoutiques, productMovements, productSold } from '../t5/product_view.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import { roundN, statusAt } from '../t5/round.js'
import { currentBranchId } from '../t5/shared.js'
import * as Images from './images.js'
import { json } from './http.js'
import { websiteStatusOf, soldOutAllowed } from './products.js'
import { categories, categoryLabel } from './support/categories.js'
import { all, first, forbid, rawIdOf, pool, value, type Row } from './support/db.js'
import { gallery, imageUrl, THUMB } from './support/images.js'
import { listing, SORTS, sortParams } from './support/list.js'
import { boutiqueLabel } from './support/catalog.js'

const PER_PAGE = 12
const branches = async (c: Ctx) =>
  (await all(pool(c), 'select id, name from branches where business_id = $1 and deleted_at is null order by id', [c.bid])).map((b) => ({ id: Number(b.id), name: b.name }))
const label = (c: Ctx, ar: string | null, en: string | null) => (c.locale === 'en' && en !== null && en.trim() !== '' ? en : (ar ?? ''))

/** ImportBatch::lastUndoable وما تعرضه منه الشاشة */
async function lastImport(c: Ctx) {
  const batch = await first(pool(c), `select id, file, added, updated, payload, to_char(created_at at time zone 'Asia/Muscat' at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS".000000Z"') as at from import_batches where business_id = $1 and type = 'products' and undone_at is null order by id desc limit 1`, [c.bid])
  if (batch === null) return null
  const moved = Object.values((batch.payload?.updated ?? []) as Row[]).some(
    (u) => Math.trunc(Number(u.moved ?? 0)) !== 0 || Object.values(u.deltas ?? []).some((d) => Math.trunc(Number(d)) !== 0)
  )
  return { file: batch.file, added: Number(batch.added), updated: Number(batch.updated), created_at: batch.at, moves_stock: moved }
}
export const index: Handler = async (c, request) => {
  const boutiques = await boutiqueOptions(c.bid, c.shop.business, c.locale)
  const list = await listing(c, request, boutiques.length > 0 || (await holdsBoutiques(c.bid, c.shop.business)))
  const total = Number(await value(pool(c), `select count(*) ${list.from}`, list.params.slice(0, list.filterParams)))
  const raw = request.input('page')
  const page = resolvePage(raw === null ? undefined : str(raw))
  const rows = await all(
    pool(c),
    `select p.*, c.name as cat_name, c.name_en as cat_name_en, b.name as bq_name, b.name_en as bq_name_en
       from (select p.*, row_number() over (order by ${list.order}) as rn ${list.from}) p
       left join categories c on c.id = p.category_id left join boutiques b on b.id = p.boutique_id
      where p.rn > ${(page - 1) * PER_PAGE} and p.rn <= ${page * PER_PAGE} order by p.rn`,
    list.params
  )
  const items = rows.map((p) => ({
    id: Number(p.id), name: p.name, cat: p.cat_name ?? '—',
    label: label(c, p.name, p.name_en),
    cat_label: p.cat_name === null ? '—' : categoryLabel(c.locale, p.cat_name, p.cat_name_en),
    price: Number(p.price), cost: Number(p.cost), qty: Number(p.quantity), sku: p.sku, barcode: p.barcode,
    image: imageUrl(p.image, THUMB),
    stock_status: statusAt(p.tracks_stock, Number(p.quantity), Number(p.alert_qty)),
    active: p.active, pos_enabled: p.pos_enabled, published: p.published,
    website_sold_out: p.website_sold_out && soldOutAllowed(c.bid),
    alert: Number(p.alert_qty), tax: Number(p.tax ?? 0), discount: Number(p.discount), tracks_stock: p.tracks_stock,
    ...(boutiques.length ? { boutique: p.bq_name === null ? null : boutiqueLabel(c.locale, p.bq_name, p.bq_name_en) } : {}),
  }))
  const pairs = queryPairs(request)
  const kept = ['q', 'category', 'status', 'stock', 'boutique'].filter((k) => request.all.has(k))
  const own = await branches(c)
  const url = `${c.http.request.protocol()}://${c.http.request.host()}${c.http.request.url()}`
  return {
    page: 'Admin/Products/Index',
    props: {
      products: items,
      mayAdjustStock: may(c.user, 'stock.adjust'),
      pagination: paginateMeta(total, PER_PAGE, page, items.length, url, pairs),
      categories: await categories(c),
      filters: { ...Object.fromEntries(kept.map((k) => [k, request.input(k)])), ...sortParams(request, SORTS) },
      boutiques,
      sorts: Object.keys(SORTS),
      branches: own,
      currentBranchId: (await currentBranchId(c.bid, c.session)) ?? own[0]?.id ?? null,
      lastImport: await lastImport(c),
    },
  }
}
export const stockFeed: Handler = async (c) => {
  const rows = await all(pool(c), 'select id, quantity, alert_qty, tracks_stock from products where business_id = $1 and deleted_at is null order by id', [c.bid])
  const [{ at }] = await all(pool(c), "select to_char(now() at time zone 'Asia/Muscat', 'HH24:MI:SS') as at")
  return json({
    products: rows.map((p) => ({ id: Number(p.id), qty: Number(p.quantity), stock_status: statusAt(p.tracks_stock, Number(p.quantity), Number(p.alert_qty)) })),
    updated_at: at,
  })
}
/** ما يشترك فيه نموذجا الإنشاء والتعديل */
const form = async (c: Ctx) => ({
  categories: await categories(c),
  boutiques: await boutiqueOptions(c.bid, c.shop.business, c.locale),
  addonsDisplay: await addonsDisplay(c.bid, c.user),
  addonBoutiqueLinks: await boutiqueLinks(c.bid, c.shop.business, c.locale),
  galleryMax: Images.MAX,
  galleryLimits: Images.uploadLimits(),
})
export const createForm: Handler = async (c) => ({
  page: 'Admin/Products/Create',
  props: { ...(await form(c)), composition: await compositionBlank(c.bid, c.locale), websiteStatus: soldOutAllowed(c.bid) ? 'available' : null },
})
const found = async (c: Ctx) => {
  const model = await first(pool(c), 'select * from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, rawIdOf(c)])
  if (model === null) throw forbid(404)
  return model
}
export const show: Handler = async (c) => {
  const model = await found(c)
  const product = await productRow(c, model)
  const money = await displayMoney(c)
  const margin = product.price - product.cost
  const pct = product.price > 0 ? roundN((margin / product.price) * 100, 0) : 0
  const hidden = productsOnly(c.user) && (await holdsBoutiques(c.bid, c.shop.business))
  const pieces = (n: number) => c.t(':n قطعة', { n })
  const stats = [
    { label: c.t('الكمية المتوفرة'), value: pieces(product.qty), icon: 'package', color: 'primary' },
    hidden ? null : { label: c.t('إجمالي المبيعات'), value: pieces(await productSold(product.id)), icon: 'shopping-cart', color: 'success', hint: 'منذ البداية' },
    { label: c.t('سعر التكلفة'), value: money(product.cost), icon: 'wallet', color: 'info' },
    hidden ? null : { label: c.t('هامش الربح'), value: `${Object.is(pct, -0) ? '-0' : pct}%`, icon: 'trending-up', color: 'primary', trend: money(margin), up: true },
  ]
  return {
    page: 'Admin/Products/Show',
    props: {
      product,
      stats: stats.filter((s) => s !== null),
      movements: hidden ? null : await productMovements(c.bid, product.id, product.name),
      thumbs: (await gallery(pool(c), model)).map((g) => g.url),
      description: model.description ?? '',
      descriptionEn: model.description_en ?? '',
    },
  }
}
export const edit: Handler = async (c) => {
  const model = await found(c)
  return {
    page: 'Admin/Products/Edit',
    props: {
      ...(await form(c)),
      // نسبتُه المكتوبة لا الفعليّة: فراغٌ يبقى «اتبع المتجر»، ولا تُثبَّت نسبةٌ (أو إعفاء) بحفظ الاسم أو السعر
      product: { ...(await productRow(c, model)), tax: model.tax === null ? null : Number(model.tax) },
      mayAdjustStock: may(c.user, 'stock.adjust'),
      description: model.description ?? '',
      descriptionEn: model.description_en ?? '',
      websiteStatus: soldOutAllowed(c.bid) ? websiteStatusOf(model) : null,
      composition: await compositionPayload(c.bid, model, c.locale),
      gallery: await gallery(pool(c), model),
      boutiqueId: model.boutique_id === null ? null : Number(model.boutique_id),
      boutiqueParts: await boutiqueParts(c.bid, model, c.locale),
    },
  }
}
