/**
 * C8 — ما يُردّ إلى الرفّ من بنود طلبٍ يُلغى: OrderCorrection::moveStock وإخوتُها، وRecipe وAddonStock (القراءة).
 * الصنفُ البسيط والتنسيقُ يُردّان بندًا بندًا؛ ومكوّناتُ الوصفات والإضافاتُ تُجمع من كلّ البنود ثمّ تُقرَّب مرّةً واحدة.
 */
import type { PoolClient } from 'pg'
import * as T5 from '../../t5/stock.js'
import { all, first } from '../../settings/rows.js'

type Row = Record<string, any>
type Amounts = Map<number, number>
const CORRECTION = 'تعديل فاتورة'
export type Shelf = { bid: number; branchId: number | null; number: string; employee: string }

const add = (to: Amounts, id: unknown, n: number) => {
  const key = Number(id)
  if (key > 0 && n > 0) to.set(key, (to.get(key) ?? 0) + n)
}
/** Recipe::units — نصفُ الحبّة حبّة */
const units = (n: number): number => Math.ceil(Math.round(n * 1e4) / 1e4)
/** RecipeItem::effectiveQuantity */
const effective = (r: Row): number =>
  Math.round(Number(r.quantity) * (1 + Number(r.wastage_percent) / 100) * 1e4) / 1e4

export type Lines = { items: Row[]; addons: Row[]; components: Row[] }
export async function linesOf(tx: PoolClient, orderId: number): Promise<Lines> {
  const of = (table: string, columns: string, join = '') =>
    all(
      `select x.*${columns} from ${table} x join order_items i on i.id = x.order_item_id ${join} where i.order_id = $1 order by x.id`,
      [orderId],
      tx
    )
  return {
    items: await all('select * from order_items where order_id = $1 order by id', [orderId], tx),
    addons: await of(
      'order_item_addons',
      ', a.inventory_product_id as addon_product_id',
      'left join addons a on a.id = x.addon_id'
    ),
    components: await of('order_item_components', ''),
  }
}
const isCustom = (i: Row): boolean => i.product_id === null && i.custom_details !== null
/** AddonStock::consumedBy: ما حُفظ على البند يومَ بيعه، وإلّا فحبّةٌ من صنف الإضافة اليوم */
function addonsOf(l: Lines, item: Row): Amounts {
  const out: Amounts = new Map()
  for (const a of l.addons.filter((x) => x.order_item_id === item.id)) {
    const each = !a.inventory_product_id || a.inventory_quantity === null ? 1 : Number(a.inventory_quantity)
    add(out, a.inventory_product_id ?? a.addon_product_id, each * Number(a.quantity))
  }
  return out
}
/** Recipe::consumptionFor: وصفةُ المقاس إن كانت له، وإلّا فوصفةُ الصنف */
async function recipeOf(tx: PoolClient, item: Row, quantity: number): Promise<Amounts> {
  const rows = await all(
    'select * from recipe_items where product_id = $1 order by sort_order, id',
    [item.product_id],
    tx
  )
  const own = rows.filter((r) => item.variant_id !== null && r.variant_id === item.variant_id)
  const out: Amounts = new Map()
  for (const r of own.length ? own : rows.filter((x) => x.variant_id === null)) {
    const key = Number(r.component_product_id)
    out.set(key, (out.get(key) ?? 0) + effective(r) * quantity)
  }
  return out
}
const product = (tx: PoolClient, bid: number, id: unknown, lock = '') =>
  first(
    `select * from products where business_id = $1 and id = $2 and deleted_at is null ${lock}`,
    [bid, id],
    tx
  )
const standalone = (tx: PoolClient, bid: number, item: Row) =>
  first(
    'select * from addons where business_id = $1 and id = $2',
    [bid, item.standalone_addon_id],
    tx
  )

/** OrderCorrection::shelvesOf: كلُّ صنفٍ قد يتحرّك، ليُقفل قبل صفّ المتجر */
export async function shelvesOf(tx: PoolClient, s: Shelf, l: Lines): Promise<number[]> {
  const ids: unknown[] = []
  for (const item of l.items) {
    if (isCustom(item))
      ids.push(...l.components.filter((x) => x.order_item_id === item.id).map((x) => x.product_id))
    else if (item.product_id) {
      ids.push(item.product_id)
      if (await product(tx, s.bid, item.product_id)) ids.push(...(await recipeOf(tx, item, 1)).keys())
    } else if (item.standalone_addon_id)
      ids.push((await standalone(tx, s.bid, item))?.inventory_product_id)
    ids.push(...addonsOf(l, item).keys())
  }
  return ids.map(Number)
}
/** StockLedger::move بحركة تصحيحٍ عليها رقمُ الطلب */
async function put(tx: PoolClient, s: Shelf, amounts: Amounts): Promise<void> {
  for (const [id, delta] of [...amounts].sort(([a], [b]) => a - b))
    if (delta !== 0)
      await T5.move(tx, {
        ...s,
        product: await product(tx, s.bid, id),
        delta,
        type: CORRECTION,
        note: s.number,
      })
}
const rounded = (amounts: Amounts): Amounts =>
  new Map([...amounts].map(([id, n]) => [id, units(n)]))

/** التنسيقُ الخاصّ: ما لا يصلح للردّ يبقى خارج الرفّ */
function arrangement(l: Lines, item: Row): Amounts {
  const every: Amounts = new Map()
  const kept: Amounts = new Map()
  for (const c of l.components.filter((x) => x.order_item_id === item.id)) {
    const n = Number(c.quantity) * Number(item.quantity)
    add(every, c.product_id, n)
    if (!c.restockable) add(kept, c.product_id, n)
  }
  return new Map([...every].map(([id, n]) => [id, Math.max(0, units(n) - units(kept.get(id) ?? 0))]))
}
export async function giveBack(tx: PoolClient, s: Shelf, l: Lines): Promise<void> {
  const recipes: Amounts = new Map()
  const extras: Amounts = new Map()
  for (const item of l.items) {
    const quantity = Number(item.quantity)
    if (quantity !== 0) {
      if (isCustom(item)) await put(tx, s, arrangement(l, item))
      else if (item.product_id) {
        const p = await product(tx, s.bid, item.product_id, 'for update')
        const recipe = p ? await recipeOf(tx, item, quantity) : new Map()
        if (recipe.size) for (const [id, n] of recipe) add(recipes, id, n)
        else if (p)
          await T5.move(tx, { ...s, product: p, delta: quantity, type: CORRECTION, correction: true })
      } else if (item.standalone_addon_id) {
        const a = await standalone(tx, s.bid, item)
        if (a?.inventory_product_id)
          add(extras, a.inventory_product_id, (a.inventory_quantity === null ? 1 : Number(a.inventory_quantity)) * quantity)
      }
    }
    for (const [id, n] of addonsOf(l, item)) add(extras, id, n)
  }
  await put(tx, s, rounded(recipes))
  await put(tx, s, rounded(extras))
}
