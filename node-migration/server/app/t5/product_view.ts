/**
 * T5A — قراءات شاشات المنتج الثلاث (إنشاء/عرض/تعديل): ما يقرؤه PageController::productsCreate/Show/Edit وما يستدعيه.
 * قراءةٌ فقط. ما لا يُولَّد بأمانة يُرمى فيه NotPorted ويردّه المتحكّم 501 «غير منقول» بلا كتابة ولا تقريب.
 */
import { db, K } from '../t4/env.js'
import { NotPorted } from '../t3/sale.js'
import { roundN, effectiveQuantity, statusAt } from './round.js'
import { ln } from './shared.js'
import { tr } from './lang.js'
import { phpInt, phpTrim } from './php.js'
import { T5C } from './validate.js'
import * as P from '../t4/permissions.js'

/** PHP truthiness لنصّ: «» و«0» كاذبان (يُستعمل في `$p->sku ? … : …`) */
const truthy = (s: any) => s !== null && s !== undefined && s !== '' && s !== '0' && s !== 0 && s !== false
const bool = (v: any, dflt: boolean) => (v === null || v === undefined ? dflt : Boolean(v))
const num = (v: any) => (v === null || v === undefined ? 0 : Number(v))

// ───────────────────────── المال: Demo::money ← Money::format ─────────────────────────
const SYMBOLS: Record<string, string> = { OMR: 'ر.ع', AED: 'د.إ', SAR: 'ر.س', KWD: 'د.ك', BHD: 'د.ب', QAR: 'ر.ق', JOD: 'د.أ', EGP: 'ج.م', USD: '$', EUR: '€', GBP: '£' }

export interface Cur { code: string; symbol: string; rate: number; decimals: number; before: boolean }

/** Demo::displayCurrency: عملة الجلسة المختارة غير منقولة (تحويل بسعر الصرف) فتُرفض، وإلّا الأساسيّة (Demo::baseCurrency + withFormat) */
export async function currencyOf(bid: number, session: Record<string, any>): Promise<Cur> {
  if (session.display_currency) throw new NotPorted('display currency chosen in the session (Demo::displayCurrency)')
  const settings = Object.fromEntries((await db.query('select key, value from settings where business_id = $1', [bid])).rows.map((r: any) => [r.key, r.value]))
  const row = (await db.query('select code, symbol, rate from currencies where business_id = $1 and is_base = true order by id limit 1', [bid])).rows[0]
  let code: string, symbol: string, rate: number
  if (row) { code = row.code; symbol = row.symbol || row.code; rate = Number(row.rate) } else {
    const c = phpTrim(String(settings.currency ?? '')).toUpperCase()
    code = /^[A-Z]{3}$/.test(c) ? c : 'OMR'; symbol = SYMBOLS[code] ?? code; rate = 1
  }
  const fallback = ['OMR', 'KWD', 'BHD'].includes(code) ? 3 : 2
  const set = settings.decimals
  return { code, symbol, rate, decimals: set === undefined || set === null || set === '' ? fallback : Math.max(0, Math.min(4, phpInt(set))), before: (settings.symbol_pos ?? 'after') === 'before' }
}

/** Money::shown */
function shown(value: number, cur: Cur): number {
  const chosen = cur.decimals
  if (chosen >= 3) return chosen
  const stored = roundN(value, 3)
  for (let d = chosen; d < 3; d++) if (Math.abs(roundN(value, d) - stored) < 0.0005) return d
  return 3
}
/** number_format($v, $dec, '.', ',') */
function numberFormat(v: number, dec: number): string {
  const r = roundN(v, dec)
  const neg = r < 0
  const [i, f] = Math.abs(r).toFixed(dec).split('.')
  const grouped = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return (neg ? '-' : '') + grouped + (f ? '.' + f : '')
}
/** Demo::money($v) */
export function money(locale: string, cur: Cur, v: number): string {
  const value = v * cur.rate
  const symbol = tr(locale, cur.symbol)
  const amount = numberFormat(value, shown(value, cur))
  return cur.before ? symbol + ' ' + amount : amount + ' ' + symbol
}

/** __('… :n …', {n}) — الاستبدال كما يفعل Translator::makeReplacements */
export const trn = (locale: string, key: string, n: number | string) => tr(locale, key).replaceAll(':n', String(n)).replaceAll(':N', String(n).toUpperCase())

// ───────────────────────── الضريبة: Vat::enabled/rate/rateForEach ─────────────────────────
export async function vatEnabled(bid: number): Promise<boolean> {
  const v = (await db.query("select value from settings where business_id = $1 and key = 'vat_enabled' limit 1", [bid])).rows[0]?.value
  if (v !== undefined && v !== null) return String(v) === '1'
  // predatesDefaultOff: أُنشئ المتجر قبل 2026-10-25 00:00 بتوقيت التطبيق (طوابع created_at تُكتب بتوقيته)
  const r = await db.query("select created_at is not null and created_at < timestamp '2026-10-25 00:00:00' as old from businesses where id = $1", [bid])
  return Boolean(r.rows[0]?.old)
}
export async function vatRate(bid: number): Promise<number> {
  if (!(await vatEnabled(bid))) return 0
  const own = (await db.query("select value from settings where business_id = $1 and key = 'vat_rate' limit 1", [bid])).rows[0]?.value
  const v = own ?? (await db.query("select value from settings where business_id is null and key = 'vat_rate' limit 1")).rows[0]?.value
  return Math.max(0, v === undefined || v === null ? 5 : Number(v) || 0)
}

// ───────────────────────── البوتيك: Boutiques::holds/options، BoutiqueDues::active، AddonController::boutiqueLinks ─────────────────────────
export const holdsBoutiques = async (bid: number, biz: any) => Boolean(biz?.boutiques_enabled) || (await db.query('select 1 from boutiques where business_id = $1 limit 1', [bid])).rowCount! > 0
export const duesActive = async (bid: number) => (await db.query('select 1 from businesses where id = $1 and boutiques_enabled = true and boutique_components_enabled = true', [bid])).rowCount! > 0

export async function boutiqueOptions(bid: number, biz: any, locale: string) {
  if (!(await holdsBoutiques(bid, biz))) return []
  return (await db.query('select id, name, name_en, active from boutiques where business_id = $1 order by name, id', [bid])).rows.map((b: any) => ({ value: Number(b.id), label: locale === 'en' ? b.name_en || b.name : b.name, active: Boolean(b.active) }))
}
export async function boutiqueLinks(bid: number, biz: any, locale: string) {
  if (!(await holdsBoutiques(bid, biz))) return { hosts: false, allowed: false, reason: null }
  const reason = !(await duesActive(bid))
    ? tr(locale, 'ربطُ قطعة بوتيك بإضافة يحتاج تفعيل مستحقّات مكوّنات البوتيك لمتجرك من إدارة المنصّة.')
    : (await vatEnabled(bid)) ? tr(locale, 'مستحقُّ البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة.') : null
  return { hosts: true, allowed: reason === null, reason }
}

// ───────────────────────── الأقسام: Demo::categories + CategoryName::display ─────────────────────────
export async function lexiconGuard(bid: number, locale: string, onlyCategoryId?: number | null) {
  if (locale !== 'en') return
  const cond = onlyCategoryId === undefined ? '' : ' and id = $2'
  const bind: any[] = onlyCategoryId === undefined ? [bid] : [bid, onlyCategoryId]
  const needs = await db.query(`select 1 from categories where business_id = $1${cond} and (name_en is null or name_en = '' or (name_en ~ '[\\u0600-\\u06FF]' and name_en !~ '[A-Za-z]')) limit 1`, bind)
  if (needs.rowCount) throw new NotPorted('category names without an English name (Lexicon::translate)')
}
export const catLabel = (locale: string, name: string | null, en: string | null) => (locale === 'en' && en && !(/\p{Script=Arabic}/u.test(en) && !/[A-Za-z]/.test(en)) ? en : String(name ?? ''))
export async function categoriesProp(bid: number, locale: string) {
  await lexiconGuard(bid, locale)
  const cats = (await db.query('select c.*, (select count(*) from products x where x.category_id = c.id and x.deleted_at is null) as n from categories c where c.business_id = $1 order by c.id', [bid])).rows
  const color = (c: string | null) => (c && c.startsWith('#') ? c : (T5C.CATEGORY_COLORS[c ?? ''] ?? T5C.CATEGORY_COLORS.primary))
  return cats.map((c: any) => ({ id: Number(c.id), name: c.name, name_en: c.name_en, label: catLabel(locale, c.name, c.name_en), products: Number(c.n), icon: c.icon, color: color(c.color) }))
}

// ───────────────────────── الإضافات: addonPayload وProductAddons ─────────────────────────
const scopeName = (a: any) => (a.product_id !== null ? 'product' : a.scope === 'selected' ? 'selected' : 'all')
const addonEach = (a: any) => (a.inventory_product_id ? (a.inventory_quantity === null ? 1 : Math.max(0, Number(a.inventory_quantity))) : 0)

export async function addonsDisplay(bid: number, user: any) {
  const v = (await db.query("select value from settings where business_id = $1 and key = 'pos_addons_layout' limit 1", [bid])).rows[0]?.value
  return { layout: v === 'bar' || v === 'section' ? v : 'bar', can_change: P.isOwner(user) }
}

async function addonPayloads(bid: number, productId: number | null, locale: string) {
  const rows = (
    await db.query(
      `select a.*, ip.id as ip_id, ip.name as ip_name, ip.price as ip_price, ip.boutique_id as ip_boutique_id,
              bq.name as bq_name, bq.name_en as bq_name_en
         from addons a
         left join products ip on ip.id = a.inventory_product_id and ip.deleted_at is null
         left join boutiques bq on bq.id = ip.boutique_id
        where a.business_id = $1 and (a.product_id is null ${productId ? 'or a.product_id = $2' : ''})
        order by a.id`,
      productId ? [bid, productId] : [bid]
    )
  ).rows
  const sel = rows.filter((a: any) => scopeName(a) === 'selected').map((a: any) => a.id)
  const pa = sel.length ? (await db.query('select addon_id, product_id from product_addons where addon_id = any($1::bigint[]) order by sort_order', [sel])).rows : []
  return rows.map((a: any) => {
    const item = a.ip_id !== null && a.inventory_product_id ? a : null
    const source =
      !item ? { source: 'shop', stock_name: null, boutique_id: null, boutique_name: null, boutique_due: null }
      : a.ip_boutique_id === null ? { source: 'stock', stock_name: a.ip_name, boutique_id: null, boutique_name: null, boutique_due: null }
      : { source: 'boutique', stock_name: a.ip_name, boutique_id: Number(a.ip_boutique_id), boutique_name: locale === 'en' ? a.bq_name_en || a.bq_name : a.bq_name, boutique_due: roundN(Number(a.ip_price) * addonEach(a), 3) }
    return {
      value: Number(a.id), label: a.name, name_en: a.name_en, price: Number(a.price), active: Boolean(a.active), pos_enabled: bool(a.pos_enabled, true), web_enabled: bool(a.web_enabled, false),
      private: a.product_id !== null, product_id: a.product_id === null ? null : Number(a.product_id), scope: scopeName(a),
      inventory_product_id: a.inventory_product_id === null ? null : Number(a.inventory_product_id),
      inventory_quantity: a.inventory_product_id ? addonEach(a) : null,
      ...source,
      product_ids: scopeName(a) === 'selected' ? pa.filter((r: any) => Number(r.addon_id) === Number(a.id)).map((r: any) => Number(r.product_id)) : [],
    }
  })
}

/** ProductAddons::map */
async function addonMap(bid: number): Promise<Map<number, number[]>> {
  const m = new Map<number, number[]>()
  for (const r of (await db.query('select product_id, addon_id from product_addons where business_id = $1 order by sort_order, id', [bid])).rows) {
    const list = m.get(Number(r.product_id)) ?? []
    list.push(Number(r.addon_id)); m.set(Number(r.product_id), list)
  }
  return m
}
const legacyList = (rows: number[] | undefined, all: any[]): number[] | null => {
  if (rows === undefined) return null
  const selected = all.filter((a) => scopeName(a) === 'selected').map((a) => Number(a.id))
  const legacy = rows.filter((id) => !selected.includes(id))
  return legacy.length ? legacy : null
}
/** ProductAddons::for(product, …, POS) → معرّفات */
export async function addonIdsFor(bid: number, productId: number): Promise<number[]> {
  const all = (await db.query('select * from addons where business_id = $1 order by id', [bid])).rows
  const map = await addonMap(bid)
  const rows = map.get(productId)
  const legacy = legacyList(rows, all)
  return all
    .filter((a: any) => a.active && bool(a.pos_enabled, true))
    .filter((a: any) => a.product_id === null || Number(a.product_id) === productId)
    .filter((a: any) => a.product_id !== null || (scopeName(a) === 'selected' ? (rows ?? []).includes(Number(a.id)) : legacy === null || legacy.includes(Number(a.id))))
    .map((a: any) => Number(a.id))
}
export async function legacyAddonIds(bid: number, productId: number): Promise<number[] | null> {
  const all = (await db.query('select * from addons where business_id = $1', [bid])).rows
  return legacyList((await addonMap(bid)).get(productId), all)
}

// ───────────────────────── التركيب: ProductCompositionController::blank/payload ─────────────────────────
const optLabel = (p: any) => (truthy(p.sku) ? p.name + ' — ' + p.sku : p.name)
const recipeOwners = (bid: number) => '(select distinct product_id from recipe_items where business_id = ' + Number(bid) + ')'

async function componentOptions(bid: number, exclude: number | null) {
  return (await db.query(`select id, name, sku, cost, quantity from products where business_id = $1 and deleted_at is null ${exclude ? 'and id <> $2' : ''} and id not in ${recipeOwners(bid)} order by name`, exclude ? [bid, exclude] : [bid])).rows
    .map((p: any) => ({ value: Number(p.id), label: optLabel(p), cost: Number(p.cost), quantity: phpInt(p.quantity) }))
}
export async function stockItemOptions(bid: number, locale: string) {
  const linkable = (await duesActive(bid)) && !(await vatEnabled(bid))
  return (await db.query(`select p.id, p.name, p.sku, p.quantity, p.boutique_id, p.price, b.name as bq_name, b.name_en as bq_name_en from products p left join boutiques b on b.id = p.boutique_id where p.business_id = $1 and p.deleted_at is null and p.id not in ${recipeOwners(bid)} order by p.name`, [bid])).rows
    .map((p: any) => ({
      value: Number(p.id), label: optLabel(p), quantity: phpInt(p.quantity), boutique: p.boutique_id !== null && !linkable,
      boutique_id: p.boutique_id === null ? null : Number(p.boutique_id),
      boutique_name: p.boutique_id === null ? null : locale === 'en' ? p.bq_name_en || p.bq_name : p.bq_name, price: Number(p.price),
    }))
}
export async function productOptions(bid: number) {
  return (await db.query('select id, name, sku from products where business_id = $1 and deleted_at is null order by name', [bid])).rows.map((p: any) => ({ value: Number(p.id), label: optLabel(p) }))
}

export async function compositionBlank(bid: number, locale: string) {
  return { variants: [], recipe: { items: [], cost: 0, price: 0, margin: 0, margin_pct: null }, components: await componentOptions(bid, null), addons: await addonPayloads(bid, null, locale), stock_items: await stockItemOptions(bid, locale), products: await productOptions(bid), addon_ids: [], legacy_addon_ids: null }
}

export async function compositionPayload(bid: number, product: any, locale: string) {
  const pid = Number(product.id)
  const variants = (await db.query('select * from product_variants where product_id = $1 and deleted_at is null order by sort_order, id', [pid])).rows
  const rows = (await db.query('select r.*, c.name as comp_name, c.id as comp_id, c.cost as comp_cost from recipe_items r left join products c on c.id = r.component_product_id and c.deleted_at is null where r.product_id = $1 order by r.sort_order, r.id', [pid])).rows
  const costs = new Map<number, number>(rows.filter((r: any) => r.comp_id !== null).map((r: any) => [Number(r.comp_id), Number(r.comp_cost)]))
  const cost = (r: any) => costs.get(Number(r.component_product_id)) ?? 0
  const forLine = (variant: any | null) => {
    if (variant) { const own = rows.filter((r: any) => r.variant_id !== null && Number(r.variant_id) === Number(variant.id)); if (own.length) return own }
    return rows.filter((r: any) => r.variant_id === null)
  }
  const eff = (r: any) => effectiveQuantity(Number(r.quantity), Number(r.wastage_percent))
  const recipeFor = (variant: any | null) => {
    const lines = forLine(variant)
    const unit = lines.length ? roundN(lines.reduce((s: number, r: any) => s + eff(r) * cost(r), 0), 3) : 0
    const price = variant ? Number(variant.price) : Number(product.price)
    return {
      items: lines.map((r: any) => ({ id: Number(r.id), component_product_id: Number(r.component_product_id), component: r.comp_name ?? '—', quantity: Number(r.quantity), wastage_percent: Number(r.wastage_percent), unit_cost: cost(r), line_cost: roundN(eff(r) * cost(r), 3), inherited: Boolean(variant && r.variant_id === null) })),
      cost: unit, price: roundN(price, 3), margin: roundN(price - unit, 3), margin_pct: price > 0 ? roundN(((price - unit) / price) * 100, 1) : null,
    }
  }
  return {
    variants: variants.map((v: any) => ({ id: Number(v.id), name: v.name, name_en: v.name_en, sku: v.sku, barcode: v.barcode, price: Number(v.price), active: Boolean(v.active), sort_order: phpInt(v.sort_order), recipe: recipeFor(v) })),
    recipe: recipeFor(null),
    components: await componentOptions(bid, pid),
    addons: await addonPayloads(bid, pid, locale),
    stock_items: await stockItemOptions(bid, locale),
    products: await productOptions(bid),
    addon_ids: (await db.query('select addon_id from product_addons where product_id = $1 order by sort_order', [pid])).rows.map((r: any) => Number(r.addon_id)),
    legacy_addon_ids: await legacyAddonIds(bid, pid),
  }
}

/** BoutiquePartsController::payload — null لمن لم يُفتح له سجلّ المكوّنات */
export async function boutiqueParts(bid: number, product: any, locale: string) {
  if (!(await duesActive(bid))) return null
  const pid = Number(product.id)
  const options = (await db.query(`select p.id, p.name, p.boutique_id, p.price, p.quantity, b.name as bq_name, (select count(*) from product_variants v where v.product_id = p.id and v.deleted_at is null) as vc from products p left join boutiques b on b.id = p.boutique_id where p.business_id = $1 and p.deleted_at is null and p.boutique_id is not null and p.id <> $2 order by p.name`, [bid, pid])).rows
    .map((p: any) => ({ value: Number(p.id), label: p.name, boutique_id: Number(p.boutique_id), boutique: p.bq_name, price: roundN(Number(p.price), 3), quantity: phpInt(p.quantity), blocked: Number(p.vc) > 0 ? tr(locale, 'له مقاسات') : Number(p.price) <= 0 ? tr(locale, 'بلا سعر') : null }))
  const recipe = (await db.query('select * from recipe_items where business_id = $1 and product_id = $2 and variant_id is null order by sort_order, id', [bid, pid])).rows
  const addonIds = (await db.query('select addon_id from product_addons where product_id = $1', [pid])).rows.map((r: any) => Number(r.addon_id))
  const addons = (await db.query('select * from addons where business_id = $1 and (product_id = $2 or id = any($3::bigint[])) and inventory_product_id is not null order by id', [bid, pid, addonIds])).rows
  const wanted = [...recipe.map((r: any) => Number(r.component_product_id)), ...addons.map((a: any) => Number(a.inventory_product_id))]
  const goods = new Map<number, any>((await db.query('select p.*, b.name as bq_name from products p left join boutiques b on b.id = p.boutique_id where p.business_id = $1 and p.deleted_at is null and p.id = any($2::bigint[]) and p.boutique_id is not null', [bid, wanted])).rows.map((p: any) => [Number(p.id), p]))
  const parts: any[] = []
  for (const r of recipe) { const p = goods.get(Number(r.component_product_id)); if (p) parts.push({ id: Number(r.id), kind: 'included', product_id: Number(p.id), name: p.name, boutique_id: Number(p.boutique_id), boutique: p.bq_name, unit_price: roundN(Number(p.price), 3), quantity: Number(r.quantity), wastage: Number(r.wastage_percent) }) }
  for (const a of addons) { const p = goods.get(Number(a.inventory_product_id)); if (p) parts.push({ id: Number(a.id), kind: 'optional', product_id: Number(p.id), name: a.name, boutique_id: Number(p.boutique_id), boutique: p.bq_name, unit_price: roundN(Number(p.price), 3), quantity: a.inventory_quantity === null ? 1 : Number(a.inventory_quantity), addon_price: roundN(Number(a.price), 3), active: Boolean(a.active), pos_enabled: bool(a.pos_enabled, true), web_enabled: bool(a.web_enabled, false) }) }
  return { taxed: await vatEnabled(bid), own_boutique: product.boutique_id !== null, options, parts }
}

// ───────────────────────── حدود الرفع: ProductImages::uploadLimits ─────────────────────────
export const GALLERY_MAX = 5
const MAX_KB = 4096
/** ProductImages::iniKb */
export function iniKb(raw: string): number {
  const r = phpTrim(raw)
  if (r === '' || r === '-1' || r === '0') return 0
  const n = phpInt(r)
  switch (r.slice(-1).toLowerCase()) { case 'g': return n * 1024 * 1024; case 'm': return n * 1024; case 'k': return n; default: return Math.trunc(n / 1024) }
}
/** ProductImages::limitsFrom */
export function limitsFrom(uploadKb: number, postKb: number) {
  const perFile = uploadKb > 0 ? Math.min(MAX_KB, uploadKb) : MAX_KB
  if (postKb <= 0) return { perFile, batch: perFile * GALLERY_MAX }
  const batch = Math.max(1, postKb - 512)
  return { perFile: Math.min(perFile, batch), batch }
}
/**
 * حدود php.ini للعمليّة التي تخدم Laravel — لا تُستنتج من Node: تُعطى صراحةً (T5_PHP_UPLOAD_MAX_FILESIZE وT5_PHP_POST_MAX_SIZE بقيمة ini_get كما هي)،
 * وبغيابها يُرفض الطلب. إنتاج: قيم php-fpm (لا CLI) وتُتحقَّق قبل التشغيل.
 */
export function galleryLimits() {
  const up = process.env.T5_PHP_UPLOAD_MAX_FILESIZE, post = process.env.T5_PHP_POST_MAX_SIZE
  if (up === undefined || post === undefined) throw new NotPorted('galleryLimits depends on php.ini (upload_max_filesize/post_max_size) — set T5_PHP_UPLOAD_MAX_FILESIZE and T5_PHP_POST_MAX_SIZE from the serving PHP')
  return limitsFrom(iniKb(up), iniKb(post))
}

// ───────────────────────── صفّ المنتج (Demo::product) ─────────────────────────
/** معرّف المسار → { id } أو 404 أو 501: أرقام عشريّة فقط تُحلّ حرفيًّا؛ غيرها لا يُحلّ بأمان (يشاركها Laravel مع مسارات أخرى ويطرح PG أخطاء) */
export function resolveId(raw: string): { kind: 'id'; id: bigint } | { kind: 'unported' } {
  if (/^[0-9]+$/.test(raw)) return { kind: 'id', id: BigInt(raw) }
  return { kind: 'unported' }
}

export async function productRow(bid: number, id: bigint, locale: string) {
  // أكبر من int64 لا يطابق صفًّا (PHP يشبع (int) إلى PHP_INT_MAX) فلا يُمرَّر إلى PG
  if (id > 9223372036854775807n) return null
  const p = (await db.query('select p.*, c.name as cat_name, c.name_en as cat_name_en, c.id as cat_id from products p left join categories c on c.id = p.category_id where p.business_id = $1 and p.deleted_at is null and p.id = $2', [bid, id.toString()])).rows[0]
  if (!p) return null
  // الصور: القيمة الخام أو صفوف product_images تحتاج Storage::url وImageVariants (قرص الملفّات) — غير منقولة لهذا المنتج
  if (truthy(p.image) || (await db.query('select 1 from product_images where product_id = $1 limit 1', [p.id])).rowCount) throw new NotPorted('product images (ImageVariants / Storage::url)')
  if (p.category_id !== null) await lexiconGuard(bid, locale, Number(p.category_id))
  const variants = (await db.query('select * from product_variants where business_id = $1 and product_id = $2 and active = true and deleted_at is null order by sort_order, id', [bid, p.id])).rows
  const taxOn = await vatEnabled(bid)
  const tax = !taxOn ? 0 : p.tax === null ? await vatRate(bid) : Math.max(0, Math.min(100, Number(p.tax)))
  const qty = phpInt(p.quantity)
  const active = Boolean(p.active), posEnabled = bool(p.pos_enabled, true)
  const text = (ar: string | null, en: string | null) => { const e = phpTrim(String(en ?? '')); return locale === 'en' && e !== '' ? e : phpTrim(String(ar ?? '')) }
  const posDescription = !bool(p.description_pos_enabled, false) || !(active && posEnabled) ? null : text(p.description, p.description_en) || null
  return {
    raw: p,
    row: {
      id: Number(p.id), name: p.name, name_en: p.name_en, label: ln(locale, p.name, p.name_en), cat: p.cat_name ?? '—',
      cat_label: p.category_id !== null && p.cat_name !== null ? catLabel(locale, p.cat_name, p.cat_name_en) : '—',
      price: Number(p.price), cost: Number(p.cost), qty, sku: p.sku, barcode: p.barcode, image: '', thumb: '',
      stock_status: statusAt(bool(p.tracks_stock, true), qty, phpInt(p.alert_qty)), tracks_stock: bool(p.tracks_stock, true), active,
      published: Boolean(p.published), pos_enabled: posEnabled,
      description_pos_enabled: bool(p.description_pos_enabled, false), description_web_enabled: bool(p.description_web_enabled, true), pos_description: posDescription,
      alert: p.alert_qty === null ? null : phpInt(p.alert_qty), tax,
      variants: variants.map((v: any) => ({ id: Number(v.id), name: v.name, label: ln(locale, v.name, v.name_en), price: Number(v.price), sku: v.sku, barcode: v.barcode })),
      addon_ids: await addonIdsFor(bid, Number(p.id)),
      has_recipe: (await db.query('select 1 from recipe_items where business_id = $1 and product_id = $2 limit 1', [bid, p.id])).rowCount! > 0,
      discount: num(p.discount),
    },
  }
}

/** Demo::productSold */
export async function productSold(productId: number): Promise<number> {
  return Number((await db.query("select coalesce(sum(i.quantity), 0) as s from order_items i join orders o on o.id = i.order_id where i.product_id = $1 and o.is_held = false and o.status <> $2", [productId, K.ORDER_CANCELLED])).rows[0].s)
}
/** Demo::movements($product, 6) — #461: بمعرّف الصنف، والرجوع للاسم لصفوف product_id فيها NULL؛ الحدّ في الاستعلام */
export async function productMovements(bid: number, productId: number | string, name: string) {
  const branches = new Map<number, string>((await db.query('select id, name from branches where business_id = $1 and deleted_at is null', [bid])).rows.map((b: any) => [Number(b.id), b.name]))
  return (await db.query("select *, to_char(created_at, 'YYYY-MM-DD') as ymd from inventory_movements where business_id = $1 and (product_id = $2 or (product_id is null and product_name = $3)) order by id desc limit 6", [bid, productId, name])).rows
    .map((m: any) => ({ id: Number(m.id), product: m.product_name, sku: m.sku, type: m.type, qty: m.quantity, branch: branches.get(Number(m.branch_id)) ?? '—', note: m.note, employee: m.employee_name, date: m.ymd ?? '—' }))
}
