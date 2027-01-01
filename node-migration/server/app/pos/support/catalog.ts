/**
 * C5 — كتالوجُ الصندوق: Demo::tillProducts وProductAddons، وTillCatalog الذي يُجيب الجهازَ بما تغيّر عن بصماته.
 * البصماتُ على نصّ JSON كما تكتبه PHP بايتًا ببايت (العشريُّ ‎5.0‎ لا ‎5‎)، فتذكرةٌ ختمها أحدُ النظامين يقبلها الآخر.
 */
import { createHash, createHmac } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { unix } from '../../console/clock.js'
import { categoryName } from '../../reports/context.js'
import { filled, fl, parse } from '../../reports/php.js'
import { sellingPrice, statusAt } from '../../t5/round.js'
import { appKeyRaw, pocRoot } from '../../t4/env.js'
import { phpTrim } from '../../t5/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { float, json, PhpFloat } from './json.js'
import { ln, settingsOf, taxRate, vatOf } from './shop.js'
import { hashEquals } from './terminal.js'
import { availability, bucketsFor } from './till_stock.js'
import type { Row, Work } from './work.js'
import { xxh128 } from './xxh128.js'

const K = C.CATALOG
const FLAGS = { unicode: true, slashes: true, zero: true }
const md5 = (s: string) => createHash('md5').update(s).digest('hex')

// ── الصور: النسخةُ المصغَّرة إن كانت على القرص ──
const DISK = process.env.ABAAD_LARAVEL_STORAGE ?? resolve(pocRoot, 'laravel-ref/storage/app/public')
const onDisk = (p: string) => existsSync(resolve(DISK, p))
export function imageUrl(raw: string | null, side: number): string {
  if (!filled(raw)) return ''
  if (raw.startsWith('http')) return raw
  const max = (C.IMAGE.SIDES as Record<string, number>)[raw.split('/')[0]]
  let chosen = raw
  if (max !== undefined && !raw.endsWith(`.w${C.IMAGE.THUMB}.webp`)) {
    const base = raw.replace(/(\.w\d+\.webp)+$/, '')
    const wanted = (side === C.IMAGE.THUMB ? [C.IMAGE.THUMB, C.IMAGE.MID, max] : [max]).map((s) => `${base}.w${s}.webp`)
    chosen = wanted.find((p) => p === raw || onDisk(p)) ?? raw
  }
  return '/storage/' + chosen
}

// ── ProductAddons ──
export const sellsAtPos = (a: Row) => Boolean(a.active) && (a.pos_enabled ?? true)
const selected = (a: Row) => a.product_id === null && a.scope === 'selected'
export type AddonMap = Map<number, number[]>
export async function addonMap(x: Work, bid: number): Promise<AddonMap> {
  const m: AddonMap = new Map()
  for (const r of await x.q('select product_id, addon_id from product_addons where business_id = $1 order by sort_order, id', [bid])) (m.get(r.product_id) ?? m.set(r.product_id, []).get(r.product_id)!).push(r.addon_id)
  return m
}
/** أتُباع الإضافةُ مع هذا الصنف؟ `pos` بابُ الصندوق؛ وبلا بابٍ يكفي أن تكون فعّالة */
export function addonAllowed(a: Row, productId: number, map: AddonMap, all: Row[], pos = true): boolean {
  if (!(pos ? sellsAtPos(a) : a.active) || (a.product_id !== null && a.product_id !== productId)) return false
  if (a.product_id !== null) return true
  const rows = map.get(productId)
  if (selected(a)) return (rows ?? []).includes(a.id)
  const legacy = (rows ?? []).filter((id) => !all.some((b) => selected(b) && b.id === id))
  return legacy.length === 0 || legacy.includes(a.id)
}

/** Demo::tillProducts — `only` دلاءُ الكتالوج المطلوبة وحدها */
export async function tillProducts(x: Work, c: Ctx, only: { b: number; buckets: number[] } | null = null): Promise<Row[]> {
  const { bid, activeBranchId: branch, locale } = c
  const pick = only ? ` and (products.id % ${only.b}) in (${only.buckets.map((n) => Math.trunc(n)).join(',')})` : ''
  const have = await availability(bid, branch)
  const variants = new Map<number, Row[]>()
  for (const v of await x.q(`select * from product_variants where business_id = $1 and active = true and deleted_at is null${only ? ` and product_id in (select id from products where business_id = $1 and deleted_at is null${pick})` : ''} order by sort_order, id`, [bid]))
    (variants.get(v.product_id) ?? variants.set(v.product_id, []).get(v.product_id)!).push(v)
  const map = await addonMap(x, bid)
  const addons = await x.q('select * from addons where business_id = $1 order by id', [bid])
  const recipes = new Set((await x.q('select distinct product_id from recipe_items where business_id = $1', [bid])).map((r) => r.product_id))
  const vat = await vatOf(bid, await settingsOf(bid))
  const rows = await x.q(`select products.*, c.name as category_name from products left join categories c on c.id = products.category_id where products.business_id = $1 and deleted_at is null${pick} order by products.id`, [bid])
  return rows.map((p) => {
    const qty = branch ? have(p.id, p.quantity) : p.quantity
    const label = ln(c, p.name, p.name_en)
    const described = (p.description_pos_enabled ?? false) && p.active && (p.pos_enabled ?? true)
    const en = phpTrim(String(p.description_en ?? ''))
    const text = described ? (locale === 'en' && en !== '' ? en : phpTrim(String(p.description ?? ''))) : ''
    const off = Math.max(0, Math.min(100, fl(p.discount)))
    return {
      id: p.id, name: p.name, name_en: p.name_en, ...(label === p.name ? {} : { label }), cat: p.category_name ?? '—', price: float(fl(p.price)), cost: float(fl(p.cost)), qty,
      sku: p.sku, barcode: p.barcode, image: imageUrl(p.image, 0), thumb: imageUrl(p.image, C.IMAGE.THUMB), stock_status: statusAt(p.tracks_stock ?? true, qty, p.alert_qty ?? 0),
      tracks_stock: p.tracks_stock ?? true, active: Boolean(p.active), pos_enabled: Boolean(p.pos_enabled ?? true), pos_description: text === '' ? null : text, alert: p.alert_qty,
      tax: float(taxRate(vat, p.tax)),
      variants: (variants.get(p.id) ?? []).map((v) => ({ id: v.id, name: v.name, label: ln(c, v.name, v.name_en), price: float(fl(v.price)), sku: v.sku, barcode: v.barcode })),
      addon_ids: addons.filter((a) => addonAllowed(a, p.id, map, addons)).map((a) => a.id),
      has_recipe: recipes.has(p.id), discount: float(fl(p.discount)),
      ...(off > 0 ? { sale_price: float(sellingPrice(fl(p.price), fl(p.discount))) } : {}),
    }
  })
}
/** العشريّاتُ أعدادًا عاديّة لخصائص الصفحة */
export const plain = (v: any): any => (v instanceof PhpFloat ? v.value : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, plain(y)])) : v)

// ── TillCatalogSwitch وTillCatalog ──
const switchRow = (x: Work) => x.one('select id, value, updated_at from settings where business_id is null and key = $1 order by id desc limit 1', [K.KEY])
export const onDevice = async (x: Work): Promise<boolean> => K.ON && (await switchRow(x))?.value !== '0'
export const scope = (c: Ctx) => `${c.bid}:${c.activeBranchId ?? 0}:${c.locale}:${K.FORMAT}`
const epochOf = (local: string) => (parse(local) - 4 * 3600 * 1000) / 1000
/** إصدارُ التطبيق: إيداعُ الحزمة التي تعمل (ABAAD_RELEASE، يكتبه deploy/live). وبدونه وقتُ كتابة إعداد Laravel المخبوء (كلُّ نشرٍ يكتبه) */
const CACHED = process.env.ABAAD_LARAVEL_CONFIG_CACHE ?? resolve(pocRoot, 'laravel-ref/bootstrap/cache/config.php')
const release = () => process.env.ABAAD_RELEASE || (existsSync(CACHED) ? String(Math.floor(statSync(CACHED).mtimeMs / 1000)) : '')

async function markers(x: Work, bid: number): Promise<{ m: string; latest: number }> {
  const soft: Record<string, boolean> = { products: true, product_variants: true, product_addons: false, categories: false, recipe_items: false }
  const parts = Object.entries(soft).flatMap(([t, s]) => Object.entries({ c: 'count(*)', i: 'max(id)', u: 'max(updated_at)', ...(s ? { d: 'count(deleted_at)' } : {}) }).map(([k, agg]) => `(select ${agg} from ${t} where business_id = $1) as ${t}__${k}`))
  const row = (await x.one(`select ${parts.join(', ')}`, [bid]))!
  const stamps = Object.entries(row).filter(([k, v]) => k.endsWith('__u') && v !== null).map(([, v]) => epochOf(v))
  return { m: md5(Object.values(row).map((v) => (v === null ? '' : String(v))).join('|')), latest: Math.max(0, ...stamps) }
}
const NOT_INPUT = ['quantity', 'created_at', 'updated_at']
const input = (r: Row): Row => Object.fromEntries(Object.entries(r).filter(([k]) => !NOT_INPUT.includes(k)))
async function context(x: Work, c: Ctx): Promise<string> {
  const vat = await vatOf(c.bid, await settingsOf(c.bid))
  const row = await switchRow(x)
  const epoch = row ? `${row.value}@${row.updated_at === null ? '' : epochOf(row.updated_at)}` : ''
  const addons = (await x.q('select * from addons where business_id = $1 order by id', [c.bid])).map(input)
  return md5(json([K.FORMAT, c.locale, release(), vat.enabled, float(vat.rate), addons, epoch], FLAGS))
}
const hash = (s: string) => xxh128(s).slice(0, K.HASH)
/** ما يُبنى منه الصنف: صفوفُه كما في القاعدة — تتبدّل بصمتُها ولو لم يتبدّل ما يُعرض */
async function inputs(x: Work, bid: number): Promise<{ b: number; ih: string[] }> {
  const cats = new Map((await x.q('select id, name from categories where id in (select category_id from products where business_id = $1 and category_id is not null)', [bid])).map((r) => [r.id, r.name]))
  const group = (rows: Row[], keep: (r: Row) => unknown) => { const m = new Map<number, unknown[]>(); for (const r of rows) (m.get(r.product_id) ?? m.set(r.product_id, []).get(r.product_id)!).push(keep(r)); return m }
  const variants = group(await x.q('select * from product_variants where business_id = $1 order by product_id, sort_order, id', [bid]), input)
  const links = group(await x.q('select product_id, addon_id, sort_order from product_addons where business_id = $1 order by sort_order, id', [bid]), (l) => [l.addon_id, l.sort_order])
  const recipes = new Set((await x.q('select distinct product_id from recipe_items where business_id = $1', [bid])).map((r) => r.product_id))
  const products = await x.q('select * from products where business_id = $1 and deleted_at is null order by id', [bid])
  const b = bucketsFor(products.length)
  const parts = Array.from({ length: b }, () => '')
  for (const p of products)
    parts[p.id % b] += json([input(p), p.category_id !== null ? (cats.get(p.category_id) ?? null) : null, variants.get(p.id) ?? [], links.get(p.id) ?? [], recipes.has(p.id)], FLAGS) + '\n'
  return { b, ih: parts.map(hash) }
}
/** بصماتُ ما يُعرض، لدلاءٍ بعينها أو لها كلّها */
function outputs(rows: Row[], b: number, buckets: number[] | null = null): Map<number, string> {
  const parts = new Map<number, string>((buckets ?? Array.from({ length: b }, (_, i) => i)).map((i) => [i, '']))
  for (const { qty, stock_status, ...r } of rows) parts.set(r.id % b, (parts.get(r.id % b) ?? '') + json(r, FLAGS) + '\n')
  return new Map([...parts].map(([i, s]) => [i, hash(s)]))
}
const digest = (b: number, ih: string[], oh: string[]) => md5(`${b}|${ih.join('')}|${oh.join('')}`)
const mac = (body: string) => createHmac('sha256', appKeyRaw).update('till-catalog|' + body).digest('hex').slice(0, 32)
type Seal = { s: string; v: string; k: string; m: string; c: number }
export const seal = (claims: Seal): string => { const body = Buffer.from(json(claims, FLAGS)).toString('base64url'); return `${body}.${mac(body)}` }
export function unseal(token: unknown): Seal | null {
  if (typeof token !== 'string' || Buffer.byteLength(token) > 1024 || token.split('.').length !== 2) return null
  const [body, sig] = token.split('.')
  if (!hashEquals(mac(body), sig)) return null
  let claims: any
  try { claims = JSON.parse(Buffer.from(body, 'base64url').toString()) } catch { return null }
  return claims && ['s', 'v', 'k', 'm'].every((k) => typeof claims[k] === 'string') && Number.isInteger(claims.c) ? claims : null
}
/** بصماتُ الجهاز — أو null لما لا يُقرأ */
function theirsOf(known: Record<string, unknown>): { b: number; ih: string[]; oh: string[] } | null {
  const b = known.b
  if (typeof b !== 'number' || !Number.isInteger(b) || b < 1 || b > K.MAX_BUCKETS || (b & (b - 1)) !== 0) return null
  const split = (h: unknown) => (typeof h !== 'string' || Buffer.byteLength(h) !== b * K.HASH || /[^0-9a-f]/.test(h) ? null : h.match(new RegExp(`.{${K.HASH}}`, 'g'))!)
  const ih = split(known.ih), oh = split(known.oh)
  return ih && oh ? { b, ih, oh } : null
}
export async function answer(x: Work, c: Ctx, to: string, known: Record<string, unknown>): Promise<Record<string, unknown>> {
  const marks = await markers(x, c.bid)
  const k = await context(x, c)
  const now = unix()
  const theirs = theirsOf(known)
  const said = theirs && digest(theirs.b, theirs.ih, theirs.oh)
  const token = unseal(known.t)
  const vouched = token !== null && said !== null && token.s === to && token.v === said && token.k === k
  const deep = known.deep === true
  if (vouched && !deep && token.m === marks.m && now - token.c >= 0 && now - token.c < K.CHECK_EVERY && token.c - marks.latest >= K.SETTLED) return { same: true, v: said, t: known.t, scope: to }
  const { b, ih } = await inputs(x, c.bid)
  const sealed = (v: string) => seal({ s: to, v, k, m: marks.m, c: now })
  const all = Array.from({ length: b }, (_, i) => i)
  if (!theirs || theirs.b !== b) {
    const rows = await tillProducts(x, c)
    const fresh = outputs(rows, b)
    const oh = all.map((i) => fresh.get(i)!)
    const v = digest(b, ih, oh)
    return { full: true, v, b, ih: ih.join(''), oh: oh.join(''), count: rows.length, products: rows, t: sealed(v), scope: to }
  }
  const touched = vouched && !deep ? all.filter((i) => ih[i] !== theirs.ih[i]) : null
  const rows = touched === null ? await tillProducts(x, c) : touched.length ? await tillProducts(x, c, { b, buckets: touched }) : []
  const fresh = outputs(rows, b, touched)
  const oh = all.map((i) => fresh.get(i) ?? theirs.oh[i])
  const send = (touched ?? all).filter((i) => oh[i] !== theirs.oh[i])
  const v = digest(b, ih, oh)
  if (v === said) return { same: true, v, t: sealed(v), scope: to }
  return {
    base: said, v, b, buckets: all.filter((i) => ih[i] !== theirs.ih[i] || oh[i] !== theirs.oh[i]).map((i) => [i, ih[i], oh[i]]), rows: send,
    products: rows.filter((r) => send.includes(r.id % b)), t: sealed(v), scope: to,
  }
}
export const FEED_FLAGS = FLAGS
export const categoryLabel = (c: Ctx, name: string | null, en: string | null) => categoryName(c.locale, name, en)
