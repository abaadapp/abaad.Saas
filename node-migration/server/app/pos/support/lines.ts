/** C5 — SaleLines: تسعيرُ بنود البيعة من القاعدة لا من الطلب، وتكلفتُها، وما تستهلكه من الرفوف. ومعه Recipe وAddonStock والطلبُ المخصّص عند البيع */
import { ValidationException } from '../../core/validation/index.js'
import { isArr, isNumeric, toJs, type PhpArray } from '../../core/validation/php.js'
import { carbonParse, formatTime } from '../../core/validation/timelib.js'
import { filled, fl, numberFormat, r3 } from '../../reports/php.js'
import { documentTax, baisa } from '../../t3/money.js'
import { NotPorted } from '../../t3/sale.js'
import { effectiveQuantity, sellingPrice, units } from '../../t5/round.js'
import { lockShelves as lockRows } from '../../t5/stock.js'
import { phpInt, phpTrim } from '../../t5/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { addonAllowed, addonMap, sellsAtPos, type AddonMap } from './catalog.js'
import { legacyAsFields } from './custom.js'
import { customOrdersOn, ln, taxRate, type Settings, type Vat } from './shop.js'
import { availability } from './till_stock.js'
import type { Row, Work } from './work.js'

export type AddonLine = { addon: Row; qty: number; price: number; total: number; inventory_product_id: number | null; each: number; cost: number | null }
export type Component = { product: Row; name: string; sku: string | null; kind: string | null; quantity: number; unit_cost: number; total_cost: number; restockable: boolean }
export type Line = {
  product: Row | null; variant: Row | null; name: string; price: number; cost: number; has_recipe: boolean; recipe: Row[]; qty: number; note: string | null
  addons: AddonLine[]; addons_total: number; season_id?: number | null; standalone?: Row; custom?: Row; template?: Row; fields?: Row[]; components?: Component[]
}
type Errors = Record<string, string | string[]>
const refuse = (c: Ctx, errors: Errors) => ValidationException.withMessages(errors, c.locale)
const sum = <A>(rows: A[], f: (r: A) => number) => rows.reduce((s, r) => s + f(r), 0)
/** ‎(bool)‎ على قيمةٍ من الطلب بعد التحقّق */
const given = (v: unknown) => !(v === null || v === undefined || v === '' || v === 0 || v === '0' || v === false || (Array.isArray(v) && !v.length))
const entries = (v: unknown): [string, any][] => (v && typeof v === 'object' ? Object.entries(v) : [])
/** FILTER_VALIDATE_BOOL */
const bool = (v: unknown) => v === true || (v !== null && v !== undefined && typeof v !== 'object' && /^(1|true|on|yes)$/i.test(phpTrim(String(v))))

// ── Recipe ──
/** وصفةُ المقاس إن كانت له، وإلّا وصفةُ الصنف */
export function recipeOf(recipe: Row[], variant: Row | null): Row[] {
  const own = variant ? recipe.filter((r) => r.variant_id === variant.id) : []
  return own.length ? own : recipe.filter((r) => r.variant_id === null)
}
export const effective = (r: Row) => effectiveQuantity(fl(r.quantity), fl(r.wastage_percent))
const unitCost = (l: Pick<Line, 'recipe' | 'variant'>, costs: Map<number, number>) => r3(sum(recipeOf(l.recipe, l.variant), (r) => effective(r) * (costs.get(r.component_product_id) ?? 0)))

// ── AddonStock ──
export const eachOf = (a: Row): number => (!a.inventory_product_id ? 0 : a.inventory_quantity === null ? 1 : Math.max(0, fl(a.inventory_quantity)))

const costOf = async (x: Work, id: number) => fl((await x.one('select cost from products where id = $1 and deleted_at is null', [id]))?.cost)
async function chosenAddon(x: Work, a: Row, r: Row): Promise<AddonLine> {
  const qty = Math.max(1, phpInt(r.qty ?? 1))
  const price = r3(fl(a.price))
  const each = eachOf(a)
  return { addon: a, qty, price, total: r3(price * qty), inventory_product_id: a.inventory_product_id || null, each, cost: a.inventory_product_id ? r3((await costOf(x, a.inventory_product_id)) * each) : null }
}
/** null = إضافةٌ لا تُباع مع هذا البند */
async function pickAddons(x: Work, requested: unknown, addons: Row[], allowed: (a: Row) => boolean): Promise<AddonLine[] | null> {
  const out: AddonLine[] = []
  for (const [, r] of entries(requested)) {
    const id = phpInt(r?.addon_id ?? r?.id ?? 0)
    const a = id ? addons.find((b) => b.id === id) : undefined
    if (!a || !allowed(a)) return null
    out.push(await chosenAddon(x, a, r))
  }
  return out
}

// ── CustomArrangement عند البيع ──
async function templateFor(x: Work, c: Ctx, wanted: unknown, field: string): Promise<Row> {
  const sellable = 'select * from custom_order_templates where business_id = $1 and active = true and deleted_at is null'
  const id = phpInt(wanted)
  let t: Row | null
  if (id > 0) t = await x.one(`${sellable} and id = $2`, [c.bid, id])
  else {
    // القالبُ الأوّل يُبذر في أوّل بيعةٍ به لا في فتح الشاشة
    if (!(await x.one('select 1 from custom_order_templates where business_id = $1 limit 1', [c.bid]))) {
      const { modes, ...starter } = C.TEMPLATE_STARTER
      await x.insert('custom_order_templates', { ...starter, modes: JSON.stringify(modes), business_id: c.bid })
    }
    t = await x.one(`${sellable} order by sort_order, id limit 1`, [c.bid])
  }
  if (!t) throw refuse(c, { [field]: c.t('قالب الطلب المخصص غير متاح.') })
  return { ...t, modes: JSON.parse(t.modes) }
}
async function componentsOf(x: Work, c: Ctx, rows: unknown, field: string, template: Row): Promise<Component[]> {
  const asked = entries(rows)
  if (!asked.length) return []
  const products = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, asked.map(([, r]) => phpInt(r.product_id)).filter(Boolean)])).map((p) => [p.id, p]))
  const errors: Errors = {}
  const out: Component[] = []
  for (const [i, r] of asked) {
    const p = products.get(phpInt(r.product_id ?? 0))
    if (!p) { errors[`${field}.${i}.product_id`] = c.t('صنف غير موجود في هذا المتجر.'); continue }
    if (!p.active) { errors[`${field}.${i}.product_id`] = c.t('«:name» موقوف عن البيع.', { name: p.name }); continue }
    const quantity = r3(fl(r.quantity))
    const unit = r3(fl(p.cost))
    const kind = (C.KINDS as unknown[]).includes(r.kind) ? (r.kind as string) : null
    const restockable = (r.restockable ?? null) !== null ? bool(r.restockable) : kind !== null ? kind === C.PACKAGING : Boolean(template.components_restockable_default)
    out.push({ product: p, name: p.name, sku: p.sku, kind, quantity, unit_cost: unit, total_cost: r3(unit * quantity), restockable })
  }
  if (Object.keys(errors).length) throw refuse(c, errors)
  return out
}
const materialCost = (rows: Component[]) => r3(sum(rows, (r) => r.total_cost))
type Value = { label: string; label_en: string | null; option_id?: number }
/** قيمُ حقلٍ واحد — وما لا يُقبل يُكتب خطؤه */
function readField(c: Ctx, f: Row, options: Row[], raw: any, key: string, errors: Errors): Value[] {
  const name = ln(c, f.label, f.label_en)
  const one = (label: string): Value[] => [{ label, label_en: null }]
  if ((C.FIELD.OPTION_TYPES as string[]).includes(f.type)) {
    const wanted = (raw === null || raw === undefined ? [] : typeof raw === 'object' ? Object.values(raw) : [raw]).map((v) => phpInt(v)).filter(Boolean)
    if (!wanted.length) return []
    if (f.type === C.FIELD.SELECT && wanted.length > 1) { errors[key] = c.t('«:name» يقبل خيارًا واحدًا.', { name }); return [] }
    const picked: Value[] = []
    for (const id of wanted) {
      const o = options.find((b) => b.id === id)
      if (!o) { errors[key] = c.t('خيار غير متاح في «:name».', { name }); return [] }
      picked.push({ label: String(o.label), label_en: o.label_en, option_id: o.id })
    }
    return picked
  }
  if (raw !== null && typeof raw === 'object') return []
  if (f.type === C.FIELD.CHECKBOX) return bool(raw) ? one(c.t('نعم')) : []
  if (f.type === C.FIELD.NUMBER) {
    if (raw === null || raw === undefined || raw === '') return []
    if (!isNumeric(raw)) { errors[key] = c.t('«:name» رقم.', { name }); return [] }
    return one(numberFormat(fl(raw), 3).replaceAll(',', '').replace(/0+$/, '').replace(/\.$/, ''))
  }
  const text = phpTrim(raw === true ? '1' : raw === false ? '' : String(raw ?? ''))
  if (text === '') return []
  const max = f.type === C.FIELD.LONG_TEXT ? C.FIELD.LONG_MAX : C.FIELD.SHORT_MAX
  if ([...text].length > max) { errors[key] = c.t('«:name» أطول من :max حرفًا.', { name, max }); return [] }
  return one(text)
}
async function fieldValues(x: Work, c: Ctx, template: Row, rows: unknown, field: string): Promise<Row[]> {
  const fields = await x.q('select * from custom_order_fields where template_id = $1 order by sort_order, id', [template.id])
  const options = await x.q('select * from custom_order_field_options where field_id = any($1)', [fields.map((f) => f.id)])
  const sent = new Map<number, { i: string; row: any }>()
  for (const [i, row] of entries(rows)) sent.set(phpInt(row?.field_id ?? 0), { i, row })
  const errors: Errors = {}
  const out: Row[] = []
  for (const f of fields) {
    const mine = sent.get(f.id)
    const key = `${field}.${mine?.i ?? 0}.value`
    const values = readField(c, f, options.filter((o) => o.field_id === f.id), mine?.row?.value ?? null, key, errors)
    if (!values.length) {
      if (f.required && f.active && !Object.hasOwn(errors, key)) errors[key] = c.t('«:name» مطلوب.', { name: ln(c, f.label, f.label_en) })
      continue
    }
    out.push({ id: f.id, label: String(f.label), label_en: f.label_en, type: String(f.type), internal: Boolean(f.internal), values })
  }
  for (const [id, { i }] of sent) if (id > 0 && !fields.some((f) => f.id === id)) errors[`${field}.${i}.field_id`] = c.t('حقل غير متاح في هذا القالب.')
  if (Object.keys(errors).length) throw refuse(c, errors)
  return out
}
/** ما يُحفظ على البند من طلبٍ مخصّص */
export function customDetails(l: Line): Row {
  const d = l.custom!, t = l.template!
  const fields = [...(l.fields ?? []), ...legacyAsFields(d)]
  const base = (d.base_value ?? null) !== null ? d.base_value : (d.flower_value ?? null)
  const or = (v: any, other: string) => (v === null || v === '' || v === '0' ? other : v)
  return Object.fromEntries(Object.entries({
    v: C.CUSTOM.SNAPSHOT_VERSION, mode: d.mode, template: { id: t.id, name: String(t.name), name_en: t.name_en },
    base_label: { label: or(t.base_label, 'القيمة الأساسية'), label_en: or(t.base_label_en, 'Base Value') },
    base_value: base === null ? null : r3(fl(base)), fields, material_cost: l.cost,
  }).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length)))
}

// ── priceItems ──
/**
 * بنودُ السلّة بترتيبها بعد التحقّق: Laravel يبني المصادَق عليه قاعدةً قاعدة، فبندٌ بلا `id` (طلبٌ مخصّص، إضافةٌ وحدها) يتأخّر عمّا له `id` — وبهذا الترتيب
 * تُكتب البنود. وكائنُ JS يعيد المفاتيحَ العدديّة إلى ترتيبها، فتُؤخذ من مصفوفة PHP.
 */
export const itemsOf = (validated: PhpArray): [string, any][] => { const v = validated.get('items'); return isArr(v) ? [...v.entries()].map(([k, i]) => [String(k), toJs(i)]) : [] }
/** ‎`pos`‎ بابُ الصندوق؛ وبلا بابٍ (تصحيحُ طلبٍ من بابٍ آخر) يكفي أن يكون الصنفُ والإضافةُ فعّالَين */
export async function priceItems(x: Work, c: Ctx, list: [string, any][], s: Settings, pos = true): Promise<Line[]> {
  const ids = [...new Set(list.map(([, i]) => i.id).filter(given).map((v) => phpInt(v)))]
  const products = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, ids])).map((p) => [p.id as number, p]))
  const addons = await x.q('select * from addons where business_id = $1', [c.bid])
  const mine = [...products.keys()]
  const variants = await x.q('select * from product_variants where business_id = $1 and product_id = any($2) and deleted_at is null', [c.bid, mine])
  const recipes = await x.q('select * from recipe_items where business_id = $1 and product_id = any($2) order by sort_order, id', [c.bid, mine])
  const map: AddonMap = await addonMap(x, c.bid)
  const costs = new Map((await x.q('select id, cost from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, [...new Set(recipes.map((r) => r.component_product_id))]])).map((r) => [r.id as number, fl(r.cost)]))
  const lines: Line[] = []
  const errors: Errors = {}
  const NOT_WITH = c.t('إضافة غير متاحة مع هذا الصنف.')
  for (const [idx, i] of list) {
    const at = `items.${idx}`
    const qty = Math.max(1, phpInt(i.qty))
    const base = { qty, note: (i.note ?? null) as string | null, variant: null, has_recipe: false, recipe: [], addons: [] as AddonLine[], addons_total: 0 }
    if (given(i.custom)) {
      const custom = i.custom as Row
      if (!customOrdersOn(s, c.shop)) { errors[`${at}.custom`] = c.t('الطلبات المخصصة غير مفعّلة في هذا المتجر.'); continue }
      const template = await templateFor(x, c, custom.template_id ?? 0, `${at}.custom.template_id`)
      if (!template.modes.includes(custom.mode)) { errors[`${at}.custom.mode`] = c.t('طريقة التسعير غير مسموحة في هذا القالب.'); continue }
      if (!template.allow_components && given(custom.components)) { errors[`${at}.custom.components`] = c.t('هذا القالب لا يقبل موادّ — أعد بناء الطلب.'); continue }
      const components = await componentsOf(x, c, custom.components, `${at}.custom.components`, template)
      const fields = await fieldValues(x, c, template, custom.fields, `${at}.custom.fields`)
      const free = template.allow_addons ? await pickAddons(x, i.addons, addons, (a) => sellsAtPos(a) && a.product_id === null && a.scope !== 'selected') : []
      if (free === null) throw refuse(c, { [`${at}.addons`]: NOT_WITH })
      lines.push({
        ...base, product: null, name: filled(template.name) ? template.name : 'طلب مخصص', price: r3(fl(custom.price)), cost: materialCost(components), addons: free,
        addons_total: custom.mode === C.CUSTOM.MODE_VALUE ? r3(sum(free, (a) => a.total)) : 0, custom, template, fields, components,
      })
      continue
    }
    if (given(i.id)) {
      const p = products.get(phpInt(i.id))
      if (!p) { errors[`${at}.id`] = c.t('صنف غير موجود في هذا المتجر.'); continue }
      if (!p.active) { errors[`${at}.id`] = c.t('«:name» موقوف عن البيع.', { name: p.name }); continue }
      if (pos && !(p.pos_enabled ?? true)) { errors[`${at}.id`] = c.t('«:name» غير متاح للبيع في نقطة البيع.', { name: p.name }); continue }
      let variant: Row | null = null
      if (given(i.variant_id)) {
        variant = variants.find((v) => v.id === phpInt(i.variant_id)) ?? null
        if (!variant || variant.product_id !== p.id) { errors[`${at}.variant_id`] = c.t('مقاس غير موجود لهذا الصنف.'); continue }
        if (!variant.active) { errors[`${at}.variant_id`] = c.t('هذا المقاس غير متاح للبيع.'); continue }
      } else if (variants.some((v) => v.product_id === p.id && v.active)) { errors[`${at}.variant_id`] = c.t('اختر مقاس :name.', { name: p.name }); continue }
      const recipe = recipes.filter((r) => r.product_id === p.id)
      const has = recipeOf(recipe, variant).length > 0
      const chosen = await pickAddons(x, i.addons, addons, (a) => addonAllowed(a, p.id, map, addons, pos))
      if (chosen === null) { errors[`${at}.addons`] = NOT_WITH; continue }
      lines.push({
        ...base, product: p, variant, name: p.name, price: variant ? r3(fl(variant.price)) : sellingPrice(fl(p.price), fl(p.discount)), cost: has ? unitCost({ recipe, variant }, costs) : fl(p.cost),
        has_recipe: has, recipe, addons: chosen, addons_total: r3(sum(chosen, (a) => a.total)), season_id: i.season_id ?? null,
      })
      continue
    }
    const a = given(i.addon_id) ? addons.find((b) => b.id === phpInt(i.addon_id)) : addons.find((b) => b.name === (i.name ?? null) || b.name_en === (i.name ?? null))
    if (!a || !sellsAtPos(a)) { errors[`${at}.name`] = c.t('صنف غير متاح للبيع.'); continue }
    lines.push({ ...base, product: null, name: a.name, price: fl(a.price), cost: a.inventory_product_id ? r3((await costOf(x, a.inventory_product_id)) * eachOf(a)) : 0, standalone: a })
  }
  if (Object.keys(errors).length) throw refuse(c, errors)
  await noBoutiqueParts(x, c, lines)
  return lines
}
/** BoutiqueDues::price: قطعةُ بوتيكٍ داخل باقةٍ أو إضافةٍ أو طلبٍ مخصّص، في متجرٍ فُعّلت له المستحقّات */
async function noBoutiqueParts(x: Work, c: Ctx, lines: Line[]) {
  if (!(await x.one('select 1 from businesses where id = $1 and boutiques_enabled = true and boutique_components_enabled = true', [c.bid]))) return
  const ids = lines.flatMap((l) => [
    ...(l.has_recipe ? recipeOf(l.recipe, l.variant).map((r) => r.component_product_id) : []), ...l.addons.map((a) => a.inventory_product_id), l.standalone?.inventory_product_id, ...(l.components ?? []).map((k) => k.product.id),
  ]).filter(Boolean)
  if (ids.length && (await x.one('select 1 from products where business_id = $1 and id = any($2) and boutique_id is not null and deleted_at is null limit 1', [c.bid, ids])))
    throw new NotPorted('BoutiqueDues: قطعةُ بوتيكٍ داخل باقةٍ أو إضافة (boutique_component_dues)')
}

// ── ما يُستهلك من الرفوف ──
const bump = (m: Map<number, number>, id: number, q: number) => m.set(id, (m.get(id) ?? 0) + q)
export function addonConsumption(lines: Line[]): Map<number, number> {
  const out = new Map<number, number>()
  for (const l of lines) {
    if (l.standalone && eachOf(l.standalone) > 0) bump(out, l.standalone.inventory_product_id, eachOf(l.standalone) * l.qty)
    for (const a of l.addons) if (a.inventory_product_id && a.each > 0) bump(out, a.inventory_product_id, a.each * a.qty)
  }
  return out
}
/** القطعُ البسيطة، وموادُّ الوصفات والطلبات المخصّصة، وما وراء الإضافات */
export function usage(lines: Line[]): { sale: Map<number, number>; recipe: Map<number, number>; addon: Map<number, number> } {
  const sale = new Map<number, number>()
  const recipe = new Map<number, number>()
  for (const l of lines) {
    for (const k of l.components ?? []) if (k.quantity > 0) bump(recipe, k.product.id, k.quantity * l.qty)
    if (!l.product) continue
    if (!l.has_recipe) { bump(sale, l.product.id, l.qty); continue }
    const own = new Map<number, number>()
    for (const r of recipeOf(l.recipe, l.variant)) bump(own, r.component_product_id, effective(r) * l.qty)
    for (const [id, q] of own) bump(recipe, id, q)
  }
  return { sale, recipe, addon: addonConsumption(lines) }
}
function demand(lines: Line[]): Map<number, number> {
  const u = usage(lines)
  const whole = new Map(u.sale)
  for (const [id, q] of u.recipe) bump(whole, id, units(q))
  for (const [id, q] of u.addon) if (units(q) !== 0) bump(whole, id, units(q))
  return whole
}
/** الرفوفُ كلُّها بقفلٍ واحدٍ مرتَّب، ثمّ التكلفةُ تُقرأ ثانيةً تحته */
export async function lockShelves(x: Work, c: Ctx, lines: Line[]): Promise<Line[]> {
  await lockRows(x.pg, c.bid, [...demand(lines).keys(), ...lines.map((l) => l.product?.id)])
  const ids = [...new Set(lines.flatMap((l) => [
    ...(l.product ? [l.product.id, ...(l.has_recipe ? recipeOf(l.recipe, l.variant).map((r) => r.component_product_id) : [])] : []), l.standalone?.inventory_product_id, ...l.addons.map((a) => a.inventory_product_id), ...(l.components ?? []).map((k) => k.product.id),
  ]).filter(Boolean))]
  if (!ids.length) return lines
  const costs = new Map((await x.q('select id, cost from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, ids])).map((r) => [r.id as number, fl(r.cost)]))
  return lines.map((l) => {
    const components = l.components?.map((k) => { const unit = r3(costs.get(k.product.id) ?? k.unit_cost); return { ...k, unit_cost: unit, total_cost: r3(unit * k.quantity) } })
    const cost = l.product ? (l.has_recipe ? unitCost(l, costs) : (costs.get(l.product.id) ?? fl(l.product.cost)))
      : l.standalone ? (l.standalone.inventory_product_id ? r3((costs.get(l.standalone.inventory_product_id) ?? 0) * eachOf(l.standalone)) : 0)
      : components ? materialCost(components) : l.cost
    return { ...l, cost, ...(components ? { components } : {}), addons: l.addons.map((a) => (a.inventory_product_id ? { ...a, cost: r3((costs.get(a.inventory_product_id) ?? 0) * a.each) } : a)) }
  })
}
export async function assertStock(x: Work, c: Ctx, lines: Line[], branchId: number | null, s: Settings): Promise<void> {
  if ((s.allow_negative_stock ?? '0') === '1') return
  const needed = demand(lines)
  if (!needed.size) return
  const ids = [...needed.keys()]
  const rows = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null order by id for update', [c.bid, ids])).map((p) => [p.id as number, p]))
  const available = await availability(c.bid, branchId, ids, true)
  const short: string[] = []
  for (const [id, want] of needed) {
    const p = rows.get(id)
    if (!p || !(p.tracks_stock ?? true)) continue
    const have = available(id, p.quantity)
    if (have < want) short.push(c.t(':name — المتوفر :have والمطلوب :want', { name: p.name, have, want }))
  }
  if (short.length) throw refuse(c, { items: short })
}

// ── المجاميع ──
export const gross = (lines: Line[]) => r3(sum(lines, (l) => l.price * l.qty + l.addons_total))
const rateOf = (l: Line, v: Vat) => taxRate(v, l.product ? l.product.tax : null)
export function taxFor(lines: Line[], v: Vat, subtotal: number, discount: number): number {
  if (!v.enabled) return 0
  return documentTax(lines.map((l) => ({ net: baisa(l.price) * l.qty + baisa(l.addons_total), rate: rateOf(l, v) })), baisa(Math.min(discount, subtotal)), v.inclusive) / 1000
}
/** ما كانت تحسبه شاشةٌ لا ترسل مجموعَها */
export function legacyTotal(lines: Line[], v: Vat, total: number, discount: number, delivery: number): number {
  let tax = 0
  if (v.enabled && total > 0) {
    for (const l of lines) {
      const net = l.price * l.qty + l.addons_total
      const taxable = net - discount * (net / total)
      const rate = rateOf(l, v)
      tax += v.inclusive ? (taxable * rate) / (100 + rate) : (taxable * rate) / 100
    }
    tax = r3(tax)
  }
  return r3((v.inclusive ? r3(total - tax) : total) - discount + tax + delivery)
}

// ── ما يُكتب مع البند ──
/** SeasonSales::attribute — موسمُ البند كما اختاره الكاشير، ويُطرح إن لم يصحّ */
export async function seasonsOf(x: Work, c: Ctx, lines: Line[]): Promise<({ id: number; name: string } | null)[]> {
  const ids = [...new Set(lines.map((l) => phpInt(l.season_id ?? 0)).filter((n) => n > 0))]
  if (!ids.length) return lines.map(() => null)
  const today = `(now() at time zone 'Asia/Muscat')::date`
  const rows = await x.q(
    `select s.id, s.name, l.product_id from seasons s left join season_product l on l.season_id = s.id and exists (select 1 from products p where p.id = l.product_id and p.deleted_at is null)
      where s.business_id = $1 and s.active = true and (s.repeats = true or (s.starts_at <= ${today} and s.ends_at >= ${today})) and s.show_in_pos = true and s.id = any($2)`,
    [c.bid, ids]
  )
  return lines.map((l) => { const s = l.product && rows.find((r) => r.id === phpInt(l.season_id ?? 0) && r.product_id === l.product!.id); return s ? { id: s.id, name: s.name } : null })
}
/** Boutiques::attribute وitemColumns — صنفُ أمانةٍ لا تكلفةَ له على المتجر (وسياستا السعر المتّفق والعمولة قبل الضريبة غيرُ متاحتين في السجلّ) */
export async function boutiqueColumns(x: Work, c: Ctx, lines: Line[]): Promise<Row[]> {
  const ids = [...new Set(lines.map((l) => l.product?.boutique_id).filter(Boolean))]
  const shops = ids.length ? new Map((await x.q('select id, name, commission_rate from boutiques where business_id = $1 and id = any($2)', [c.bid, ids])).map((b) => [b.id, b])) : new Map()
  const none = { boutique_vat_rate: null, boutique_agreed_price: null, boutique_price_agreement_id: null, boutique_policy: null }
  return lines.map((l) => {
    const b = shops.get(l.product?.boutique_id)
    return b ? { boutique_id: b.id, boutique_name: b.name, boutique_rate: Math.round(fl(b.commission_rate) * 100) / 100, ...none, cost: 0 } : { boutique_id: null, boutique_name: null, boutique_rate: null, ...none, cost: l.cost }
  })
}
/** بنودُ الطلب ومكوّناتُها وإضافاتُها */
export async function writeItems(x: Work, c: Ctx, orderId: number, lines: Line[]): Promise<void> {
  const seasons = await seasonsOf(x, c, lines)
  const boutiques = await boutiqueColumns(x, c, lines)
  for (const [i, l] of lines.entries()) {
    const item = await x.insert('order_items', {
      order_id: orderId, product_id: l.product?.id ?? null, standalone_addon_id: l.standalone?.id ?? null, season_id: seasons[i]?.id ?? null, season_name: seasons[i]?.name ?? null,
      variant_id: l.variant?.id ?? null, variant_name: l.variant?.name ?? null, variant_sku: l.variant?.sku ?? null, name: l.name, price: l.price, ...boutiques[i], quantity: l.qty, note: l.note,
      total: r3(l.price * l.qty), addons_total: l.addons_total, custom_details: l.custom ? JSON.stringify(customDetails(l)) : null,
    })
    for (const { product, ...k } of l.components ?? []) await x.insert('order_item_components', { order_item_id: item.id, product_id: product.id, ...k })
    await writeAddons(x, item.id, l)
  }
}
export async function writeAddons(x: Work, itemId: number, l: Line): Promise<void> {
  for (const a of l.addons)
    await x.insert('order_item_addons', {
      order_item_id: itemId, addon_id: a.addon.id, name: a.addon.name, name_en: a.addon.name_en, unit_price: a.price, quantity: a.qty, total: a.total, cost: a.cost,
      inventory_product_id: a.inventory_product_id, inventory_quantity: a.inventory_product_id ? a.each : null,
    })
}

/** ‎(bool)‎ و‎! empty()‎ على قيمةٍ من الطلب */
export const truthy = given
/** cast ‎datetime‎ لقيمةٍ أجازتها قاعدةُ `date` */
export function moment(v: unknown): string {
  const at = carbonParse(String(v))
  if (!at) throw new Error(`Could not parse '${v}'`)
  return formatTime(at, 'Y-m-d H:i:s')
}
