/**
 * C5 — ‎App\Support\BoutiqueDues‎ من جهة الصندوق: قطعةُ بوتيكٍ داخل باقةٍ أو خلف إضافة. ما يُستحقّ لصاحبها عند البيع، وما يتبعه حين تُصحَّح الفاتورة.
 * ما بعد البيع (التسويةُ والإرجاعُ والإلغاء) ليس هنا. وسياسةُ السعر المتّفق (`waits`) غيرُ متاحةٍ في السجلّ فتبقى false.
 */
import { ValidationException } from '../../core/validation/index.js'
import { now, stamp } from '../../console/clock.js'
import { liveEntries } from '../../console/support/books.js'
import { post } from '../../console/support/ledger.js'
import { reverse } from '../../invoices/ledger.js'
import { displayMoney } from '../../reports/money.js'
import { appNow } from '../../reports/context.js'
import { fl, r3 } from '../../reports/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import * as Cashier from './cashier.js'
import { conn } from './conn.js'
import type { Line } from './lines.js'
import type { Row, Work } from './work.js'

export type Due = {
  source: string; recipe_item_id: number | null; addon_id: number | null; product_id: number; product_name: string; boutique_id: number; boutique_name: string | null
  unit_price: number; unit_quantity: number; unit_amount: number
}
const D = C.DUES
const active = async (x: Work, bid: number) => (await x.one('select 1 from businesses where id = $1 and boutiques_enabled = true and boutique_components_enabled = true', [bid])) !== null

function refusal(c: Ctx, p: Row, each: number, wastage: number, parent: Row | null, taxed: boolean): string | null {
  const name = p.name as string
  if (taxed) return c.t('«:name» صنفُ بوتيك، ومستحقُّ البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة.', { name })
  if (parent && parent.boutique_id !== null) return c.t('«:parent» صنفُ بوتيك، فلا يحمل صنفَ بوتيكٍ آخر («:name»).', { parent: parent.name, name })
  if (p.variants_count > 0) return c.t('«:name» صنفُ بوتيكٍ له مقاسات — لا يدخل باقةً ولا إضافةً حتى يُحفظ سعرُ مقاسه.', { name })
  if (wastage > 0) return c.t('«:name» صنفُ بوتيك بنسبة فاقد — اجعل فاقدَه صفرًا في الوصفة.', { name })
  if (each <= 0 || Math.abs(each - Math.round(each)) > 0.0001) return c.t('«:name» صنفُ بوتيك بكمّيّةٍ كسريّة — يُؤخذ قطعًا كاملة.', { name })
  return fl(p.price) <= 0 ? c.t('«:name» صنفُ بوتيك بلا سعر — لا يُعرف مستحقُّه.', { name }) : null
}
const due = (source: string, p: Row, each: number, of: { recipe?: number; addon?: number }): Due => {
  const price = r3(fl(p.price))
  return {
    source, recipe_item_id: of.recipe ?? null, addon_id: of.addon ?? null, product_id: p.id, product_name: String(p.name), boutique_id: p.boutique_id, boutique_name: p.boutique_name,
    unit_price: price, unit_quantity: each, unit_amount: r3(price * each),
  }
}
type Parts = { recipeOf: (l: Line) => Row[]; effective: (r: Row) => number; eachOf: (a: Row) => number }
/** تكلفةُ الباقة: ما للمحلّ من مكوّناتها ثمّ ما لأصحاب البوتيكات بسعر بطاقاتهم */
export function bundleCost(l: Line, costs: Map<number, number>, k: Parts): number {
  const theirs = new Set(l.dues!.map((d) => d.recipe_item_id))
  const shop = k.recipeOf(l).reduce((s, r) => (theirs.has(r.id) ? s : s + k.effective(r) * (costs.get(r.component_product_id) ?? 0)), 0)
  return r3(r3(shop) + l.dues!.reduce((s, d) => s + d.unit_amount, 0))
}
/** BoutiqueDues::price — يُحمَّل البندُ وإضافتُه ما يُستحقّ عنهما، أو تُرفض البيعة */
export async function price(x: Work, c: Ctx, lines: Line[], costs: Map<number, number>, taxed: boolean, k: Parts): Promise<void> {
  if (!lines.length || !(await active(x, c.bid))) return
  const ids = lines.flatMap((l) => [...(l.has_recipe ? k.recipeOf(l).map((r) => r.component_product_id) : []), ...l.addons.map((a) => a.inventory_product_id), l.standalone?.inventory_product_id, ...(l.components ?? []).map((m) => m.product.id)]).filter(Boolean)
  if (!ids.length) return
  const owned = new Map((await x.q(
    `select p.*, b.name as boutique_name, (select count(*) from product_variants v where v.product_id = p.id and v.deleted_at is null) as variants_count
       from products p left join boutiques b on b.id = p.boutique_id where p.business_id = $1 and p.id = any($2) and p.boutique_id is not null and p.deleted_at is null`, [c.bid, ids])).map((p) => [p.id as number, p]))
  if (!owned.size) return
  const errors: Record<string, string> = {}
  for (const [i, l] of lines.entries()) {
    for (const m of l.components ?? []) if (owned.has(m.product.id)) errors[`items.${i}`] = c.t('«:name» صنفُ بوتيك، ولا يدخل طلبًا مخصَّصًا بعد.', { name: owned.get(m.product.id)!.name })
    if (l.has_recipe) {
      const dues: Due[] = []
      for (const r of k.recipeOf(l)) {
        const p = owned.get(r.component_product_id)
        if (!p) continue
        const why = refusal(c, p, fl(r.quantity), fl(r.wastage_percent), l.product, taxed)
        if (why) errors[`items.${i}`] = why
        else dues.push(due(D.RECIPE, p, fl(r.quantity), { recipe: r.id }))
      }
      if (dues.length) { l.dues = dues; l.cost = bundleCost(l, costs, k) }
    }
    const alone = l.standalone && owned.get(l.standalone.inventory_product_id)
    if (alone) {
      const each = k.eachOf(l.standalone!), why = refusal(c, alone, each, 0, null, taxed)
      if (why) errors[`items.${i}`] = why
      else { l.dues = [due(D.ADDON, alone, each, { addon: l.standalone!.id })]; l.cost = l.dues[0].unit_amount }
    }
    for (const a of l.addons) {
      const p = owned.get(a.inventory_product_id ?? 0)
      if (!p) continue
      const why = refusal(c, p, a.each, 0, l.product, taxed)
      if (why) { errors[`items.${i}.addons`] = why; continue }
      a.due = due(D.ADDON, p, a.each, { addon: a.addon.id })
      a.cost = a.due.unit_amount
    }
  }
  if (Object.keys(errors).length) throw ValidationException.withMessages(errors, c.locale)
}
const total = (lines: Line[]) => r3(lines.reduce((s, l) => s + (l.dues ?? []).reduce((n, d) => n + d.unit_amount * l.qty, 0) + l.addons.reduce((n, a) => n + (a.due ? a.due.unit_amount * a.qty : 0), 0), 0))
/** المتجرُ يتحمّل خصمَه: لا يُباع بأقلّ ممّا للبوتيكات في السلّة */
export async function assertCovered(c: Ctx, lines: Line[], subtotal: number, discount: number): Promise<void> {
  const owed = total(lines), left = r3(subtotal - discount)
  if (owed <= 0 || left + 0.0005 >= owed) return
  const money = await displayMoney({ db: conn, bid: c.bid, locale: c.locale, user: c.user as any, now: appNow(), cap: null }, null)
  throw ValidationException.withMessages({ items: c.t('ما يبقى من الطلب بعد الخصم (:left) أقلّ ممّا يُستحقّ للبوتيكات عن أصنافها فيه (:due). خفّف الخصم أو راجع الأسعار.', { left: money(left), due: money(owed) }) }, c.locale)
}

async function write(x: Work, c: Ctx, order: Row, itemId: number, addonRow: number | null, d: Due, times: number, key: string, waits = false): Promise<void> {
  if (await x.one('select 1 from boutique_component_dues where live_key = $1 limit 1', [key])) return
  const at = order.ordered_at ?? stamp()
  const { unit_amount, ...what } = d
  await x.insert('boutique_component_dues', {
    business_id: order.business_id, order_id: order.id, order_item_id: itemId, order_item_addon_id: addonRow, ...what, quantity: r3(d.unit_quantity * times), amount: r3(unit_amount * times),
    kind: D.DUE, live_key: key, waits, user_id: c.user.id, occurred_at: at, period_at: at,
  })
}
export async function forItem(x: Work, c: Ctx, order: Row, itemId: number, l: Line): Promise<void> {
  for (const d of l.dues ?? []) await write(x, c, order, itemId, null, d, l.qty, d.source === D.RECIPE ? `i${itemId}:r${d.recipe_item_id}` : `i${itemId}:s${d.addon_id}`)
}
export const forAddon = async (x: Work, c: Ctx, order: Row, itemId: number, rowId: number, d: Due | undefined, qty: number): Promise<void> => {
  if (d) await write(x, c, order, itemId, rowId, d, qty, `a${rowId}`)
}

// ── التصحيح ──
const live = (x: Work, where: string, id: number) => x.q(`select * from boutique_component_dues where live_key is not null and ${where} = $1 order by id for update`, [id])
/** يُعكس الصفُّ بصفٍّ سالب؛ وما دخل ورقةَ تسويةٍ يصير رصيدًا للمتجر على صاحبه */
async function undo(x: Work, c: Ctx, row: Row, reason: string): Promise<void> {
  await x.update('boutique_component_dues', row, { live_key: null })
  const settled = row.boutique_settlement_id !== null, userId = await Cashier.idOf(c), at = stamp()
  for (const e of await liveEntries(x, 'App\\Models\\BoutiqueComponentDue', row.id)) await reverse(x as any, e.id, { userId, reason })
  const same = ['business_id', 'order_id', 'order_item_id', 'order_item_addon_id', 'boutique_id', 'boutique_name', 'source', 'recipe_item_id', 'addon_id', 'product_id', 'product_name', 'unit_price', 'unit_quantity', 'waits']
  const back = await x.insert('boutique_component_dues', {
    ...Object.fromEntries(same.map((k) => [k, row[k]])), quantity: -fl(row.quantity), amount: -fl(row.amount), reverses_id: row.id, kind: settled ? D.CREDIT : D.REVERSAL, reason, user_id: c.user.id,
    occurred_at: at, period_at: settled ? at : row.period_at,
  })
  const amount = fl(row.amount)
  if (!settled || amount <= 0) return
  const branch = (await x.one('select branch_id from orders where id = $1', [row.order_id]))?.branch_id ?? null
  await post(x, {
    bid: row.business_id, description: c.t('رصيد للمتجر على :name — :product', { name: row.boutique_name, product: row.product_name }), lines: [{ account: 'boutique_receivable', debit: amount }, { account: 'boutique_payable', credit: amount }],
    date: now(), source: D.SOURCE, branchId: branch, userId, from: { type: 'App\\Models\\BoutiqueComponentDue', id: back.id, business_id: row.business_id },
  })
}
async function rewrite(x: Work, c: Ctx, order: Row, rows: Row[], times: number, reason: string): Promise<void> {
  for (const row of rows) {
    const key = row.live_key as string, each = fl(row.unit_quantity), unit = fl(row.unit_price)
    // متجرٌ أُطفئت فيه الميزة: لا يزيد مستحقٌّ، وينقص
    if (!(await active(x, row.business_id)) && times >= Math.max(1, Math.round(fl(row.quantity) / Math.max(0.001, each)))) continue
    await undo(x, c, row, reason)
    const { source, recipe_item_id, addon_id, product_id, product_name, boutique_id, boutique_name } = row
    await write(x, c, order, row.order_item_id, row.order_item_addon_id, { source, recipe_item_id, addon_id, product_id, product_name, boutique_id, boutique_name, unit_price: unit, unit_quantity: each, unit_amount: r3(unit * each) }, times, key, row.waits)
  }
}
export async function resizeItem(x: Work, c: Ctx, order: Row, itemId: number, quantity: number, reason: string): Promise<void> {
  const rows = await live(x, quantity <= 0 ? 'order_item_id' : 'order_item_addon_id is null and order_item_id', itemId)
  if (quantity <= 0) for (const r of rows) await undo(x, c, r, reason)
  else await rewrite(x, c, order, rows, quantity, reason)
}
export async function resizeAddon(x: Work, c: Ctx, order: Row, rowId: number, quantity: number, reason: string): Promise<void> {
  const rows = await live(x, 'order_item_addon_id', rowId)
  if (quantity <= 0) for (const r of rows) await undo(x, c, r, reason)
  else await rewrite(x, c, order, rows, quantity, reason)
}
