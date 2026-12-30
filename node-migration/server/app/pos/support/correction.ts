/**
 * C5 — ‎App\Support\OrderCorrection‎ بلا `cancel`: تصحيحُ فاتورةٍ صدرت. كمّيّةُ بندٍ أو إضافة، وسيلةُ الدفع، إضافةُ صنفٍ واستبدالُه، ملاحظةُ المنتج، وتحصيلُ المتبقّي.
 * كلُّ تصحيحٍ في معاملةٍ واحدة: الرفّ، ثمّ مبالغُ الفاتورة من بنودها، ثمّ حركةُ البيع، ثمّ عكسُ قيديها وترحيلُهما من جديد، ثمّ النقاط، ثمّ الأثر.
 */
import { day, now, parse, stamp } from '../../console/clock.js'
import { flt } from '../../console/ctx.js'
import { liveEntries, ORDER, recordSale, SALE } from '../../console/support/books.js'
import { bankLeaf, post, type Line as Entry } from '../../console/support/ledger.js'
import { policyOn } from '../../console/support/policies.js'
import { TREATED_FIRST, treatedRefund } from '../../finance/support/paymob_entries.js'
import { reverse } from '../../invoices/ledger.js'
import { filled, fl, numberFormat, r3 } from '../../reports/php.js'
import { baisa, documentTax } from '../../t3/money.js'
import { NotPorted } from '../../t3/sale.js'
import { kept } from '../../t3d/ret.js'
import { phpInt, phpTrim } from '../../t5/php.js'
import { units } from '../../t5/round.js'
import { attempt, move } from '../../t5/stock.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { asksOnDecrease, cardLine } from '../order_page.js'
import * as Cashier from './cashier.js'
import { json } from './json.js'
import * as Boutique from './boutique_item.js'
import * as Dues from './dues.js'
import * as L from './lines.js'
import { Refused } from './movements.js'
import { paymentMethods, settingsOf, taxRate, vatOf } from './shop.js'
import { availability } from './till_stock.js'
import type { Row, Work } from './work.js'

const { EDIT, CORRECTION: K, REMOVAL } = C
const cut = (s: string, n = 255) => [...s].slice(0, n).join('')
const MONEY = { subtotal: 'dec3', discount: 'dec3', coupon_discount: 'dec3', tax: 'dec3', total: 'dec3' } as const
const parsed = (v: unknown): any => (typeof v === 'string' ? JSON.parse(v) : (v ?? null))
const UNPAID = 'غير مدفوع'
type Settle = { kind: string; amount: number; method: string } | null
type Units = Map<number, number>
/** أمرُ التصحيح: ما يتشاركه بابُه كلُّه */
export type Fix = { x: Work; c: Ctx; order: Row; reason: string; settle?: string | null; method?: string | null; pieces?: Boutique.Pieces | null; /** مستندٌ تُنسب إليه حركةُ المخزون بدل رقم الطلب */ note?: string }

// ── الحرّاس ──
export const itemsOf = (x: Work, orderId: number) => x.q('select * from order_items where order_id = $1 order by id', [orderId])
const addonsOf = (x: Work, itemId: number) => x.q('select * from order_item_addons where order_item_id = $1 order by id', [itemId])
const soldOn = (o: Row): string | null => o.ordered_at ?? o.created_at
const featureOn = async (x: Work, o: Row): Promise<boolean> => (await x.one('select order_notes_and_edits_enabled as v from businesses where id = $1', [o.business_id]))?.v === true

function assertSameDay({ c, order }: Fix) {
  const at = soldOn(order)
  if (!at) throw new Refused(c.t('لا يُعرف تاريخ هذه الفاتورة — لا تُصحَّح. وإن لزم إلغاؤها فذلك بابٌ آخر.'))
  if (day(parse(at)) !== day(now())) throw new Refused(c.t('انتهى يومُ هذه الفاتورة فأُقفلت — التصحيح في يوم البيع وحده. وما بعده إلغاءٌ كامل لا تعديلٌ في الأصل.'))
}
async function assertNotFiled({ x, c, order }: Fix) {
  const value = (await x.one("select value from settings where business_id = $1 and key = 'vat_filed_through' limit 1", [order.business_id]))?.value
  const at = soldOn(order)
  if (!value || !at || day(parse(at)) > day(parse(value))) return
  throw new Refused(c.t('هذه الفاتورة داخلةٌ في إقرارٍ ضريبيّ قُدِّم في :date — لا تُلغى. وتصحيحُها يكون بإشعارِ دائنٍ في فترةٍ مفتوحة.', { date: day(parse(value)) }))
}
async function assertTaxStands({ x, c, order }: Fix) {
  // الضريبةُ وبنودُها من لحظةٍ واحدة، تحت قفل الفاتورة: تصحيحٌ لبندٍ آخر يُثبَّت بين القراءتين لا يُحسب تغيّرًا في إعداد الضريبة
  const [today, sold] = await x.tx(async () => {
    const o = (await x.one('select * from orders where id = $1 for update', [order.id])) ?? order
    return [(await totals(x, o, await itemsOf(x, o.id))).tax, r3(fl(o.tax))]
  })
  if (Math.abs(today - sold) >= 0.0005)
    throw new Refused(c.t('تغيّر إعداد الضريبة منذ بيعت هذه الفاتورة، وتصحيحُ بندٍ فيها يُعيد حسابَ ضريبتها كلِّها بإعداد اليوم فتتغيّر ضريبةُ ما لم يُصحَّح. لا تُصحَّح بنودُها — ويبقى إلغاؤها كاملةً وبيعُها من جديد.'))
}
async function assertNotBilled({ x, c, order }: Fix) {
  if (await x.one('select 1 from customer_invoices i join customer_invoice_orders o on o.customer_invoice_id = i.id where o.order_id = $1 and i.status <> $2 limit 1', [order.id, C.INVOICE_CANCELLED]))
    throw new Refused(c.t('صدرت لهذا الطلب فاتورة عميل — صحّحها بإشعار دائن لا بتعديل البنود.'))
}
async function assertNotOnBoutiqueSheet({ x, c, order }: Fix, itemId: number) {
  const s = await x.one('select i.name, s.number from order_items i join boutique_settlements s on s.id = i.boutique_settlement_id where i.order_id = $1 and i.id = $2 and i.boutique_id is not null', [order.id, itemId])
  if (s) throw new Refused(c.t('بند «:item» في ورقة تسوية البوتيك :number — لا تُزاد كمّيّتُه ولا يُستبدل بعد صدورها. أضف القطعة بندًا جديدًا، وإنقاصُه أو إلغاءُ الطلب يُكتب إشعارَ مرتجعٍ مرتبطًا بالورقة.', { item: s.name, number: s.number }))
}
export async function assertFeatureOn({ x, c, order }: Fix) {
  if (!(await featureOn(x, order))) throw new Refused(c.t('تعديل أصناف الفاتورة غير متاح في هذا النشاط.'))
}
function assertNotCancelled({ c, order }: Fix) {
  if (order.status === C.CANCELLED) throw new Refused(c.t('الفاتورة ملغاة — لا تُعدَّل.'))
}
async function assertLinesMayChange(f: Fix) {
  await assertFeatureOn(f)
  assertNotCancelled(f)
  assertSameDay(f)
  await assertNotFiled(f)
  await assertTaxStands(f)
  await assertNotBilled(f)
}
async function assertNotCardLine({ x, c, order }: Fix, item: Row) {
  const product = item.product_id ? await x.one('select * from products where id = $1 and business_id = $2', [item.product_id, order.business_id]) : null
  if (cardLine(item, product ?? undefined, order)) throw new Refused(c.t('هذا بند كرت هدية — رسالته تُعدَّل من تفاصيل الطلب.'))
}
async function assertMethodAllowed({ c, order }: Fix, method: string | null) {
  if (method === null || !paymentMethods(await settingsOf(order.business_id)).includes(method)) throw new Refused(c.t('وسيلة دفع غير مأذون بها في هذا المتجر.'))
}
async function settleMethod(f: Fix): Promise<string | null> {
  if (f.settle !== K.SETTLE_COLLECTED && f.settle !== K.SETTLE_REFUNDED) return null
  if (!filled(f.method ?? null)) throw new Refused(f.settle === K.SETTLE_COLLECTED ? f.c.t('اختر وسيلة الدفع التي حُصِّل بها الفرق.') : f.c.t('اختر الوسيلة التي رُدّ بها الفرق للعميل.'))
  await assertMethodAllowed(f, f.method!)
  return f.method!
}
/** الطلبُ مقفلًا — وما بعده يقرأ منه لا ممّا قرأه البابُ قبل القفل */
async function lockOrder(f: Fix): Promise<Row> {
  const o = await f.x.one('select * from orders where id = $1 and business_id = $2 for update', [f.order.id, f.order.business_id])
  if (!o || o.status === C.CANCELLED) throw new Refused(f.c.t('الفاتورة ملغاة — لا تُعدَّل.'))
  return o
}
const reload = async (x: Work, o: Row): Promise<void> => { Object.assign(o, await x.one('select * from orders where id = $1', [o.id])) }

// ── TillRedemption ──
const linesB = (items: Row[]) => items.map((i) => baisa(fl(i.price)) * phpInt(i.quantity) + baisa(fl(i.addons_total)))
const grossB = (items: Row[]) => linesB(items).reduce((s, n) => s + n, 0)
type Basis = { points: number; discount_baisa: number; gross_baisa: number }
async function basisOf(x: Work, o: Row, items: Row[]): Promise<Basis | null> {
  const s = parsed(o.loyalty_basis)
  if (s && typeof s === 'object' && s.points != null && s.discount_baisa != null && s.gross_baisa != null) return { points: phpInt(s.points), discount_baisa: phpInt(s.discount_baisa), gross_baisa: phpInt(s.gross_baisa) }
  if (o.redeemed_points <= 0 || (await x.one('select 1 from order_edits where order_id = $1 and kind = any($2) limit 1', [o.id, C.LINE_EDITS]))) return null
  return { points: o.redeemed_points, discount_baisa: baisa(r3(Math.max(0, fl(o.discount) - fl(o.coupon_discount)))), gross_baisa: grossB(items) }
}
/** ما اشترته نقاطُ البيعة يُثبَّت عليها قبل أوّل تصحيحٍ لبنودها */
async function pin({ x, c }: Fix, o: Row) {
  if (await treatedRefund((q, v) => x.q(q, v), Number(o.business_id), Number(o.id))) throw new Refused(c.t(TREATED_FIRST))
  if (o.redeemed_points <= 0 || (o.loyalty_basis !== null && typeof parsed(o.loyalty_basis) === 'object')) return
  const basis = await basisOf(x, o, await itemsOf(x, o.id))
  if (!basis) throw new Refused(c.t('عُدّلت بنود هذه البيعة قبل أن يحفظ النظام ما اشترته نقاطها، فلا يُعرف كم يعود منها بإرجاع بعض البنود. لا تُعدَّل بنودها — ويبقى إلغاؤها كاملةً، فتعود نقاطها كلّها.'))
  await x.update('orders', o, { loyalty_basis: JSON.stringify(basis) })
}
async function giveBack(x: Work, o: Row, before: number) {
  const back = before - o.redeemed_points
  if (back <= 0 || !o.customer_id) return
  await x.q('select id from businesses where id = $1 for update', [o.business_id])
  const customer = await x.one('select * from customers where id = $1 and business_id = $2 and deleted_at is null for update', [o.customer_id, o.business_id])
  if (!customer) return
  const balance = await addPoints(x, customer, back)
  await x.insert('point_transactions', {
    business_id: customer.business_id, customer_id: customer.id, order_id: o.id, type: 'earn', points: back, balance_after: balance, note: 'ردّ نقاط بنودٍ أُرجعت من الفاتورة ' + o.number, source_key: `till-return:${o.id}:${before}-${o.redeemed_points}`,
  })
}
const addPoints = async (x: Work, customer: Row, n: number): Promise<number> => (await x.q('update customers set points = points + $2, updated_at = $3 where id = $1 returning points', [customer.id, n, stamp()]))[0].points

// ── المبالغ ──
/** مبالغُ الفاتورة من بنودها، بقاعدة الضريبة التي بيعت بها وبإعداد اليوم */
async function totals(x: Work, o: Row, items: Row[]) {
  const vat = await vatOf(o.business_id, await settingsOf(o.business_id))
  const lines = linesB(items)
  const gross = r3(items.reduce((s, i) => s + fl(i.price) * phpInt(i.quantity) + fl(i.addons_total), 0))
  let discount = r3(Math.min(fl(o.discount), gross))
  let coupon = r3(Math.min(fl(o.coupon_discount), discount))
  let points: number = o.redeemed_points
  const basis = points > 0 ? await basisOf(x, o, items) : null
  if (basis) {
    const all = grossB(items), couponB = baisa(fl(o.coupon_discount))
    const keep = kept(basis, all, couponB, points)
    const discountB = Math.min(couponB + keep.discount, all)
    discount = discountB / 1000
    coupon = Math.min(couponB, discountB) / 1000
    points = keep.points
  }
  let tax = 0
  if (vat.enabled && gross > 0) {
    const rates = new Map((await x.q('select id, tax from products where business_id = $1 and id = any($2)', [o.business_id, items.map((i) => i.product_id).filter(Boolean)])).map((p) => [p.id, p.tax]))
    const rate = (i: Row) => taxRate(vat, rates.get(i.product_id))
    if (o.vat_rounding === C.VAT_RULE) tax = documentTax(items.map((i, k) => ({ net: lines[k], rate: rate(i) })), baisa(discount), vat.inclusive) / 1000
    else {
      for (const i of items) {
        const net = fl(i.price) * phpInt(i.quantity) + fl(i.addons_total)
        const taxable = net - discount * (net / gross)
        tax += vat.inclusive ? (taxable * rate(i)) / (100 + rate(i)) : (taxable * rate(i)) / 100
      }
    }
    tax = r3(tax)
  }
  const subtotal = vat.inclusive ? r3(gross - tax) : gross
  return { subtotal, discount, coupon_discount: coupon, tax, total: r3(subtotal - discount + tax + fl(o.delivery_fee)), redeemed_points: points }
}
async function recompute(x: Work, o: Row) {
  await reload(x, o)
  const before: number = o.redeemed_points
  await x.update('orders', o, await totals(x, o, await itemsOf(x, o.id)), MONEY)
  await giveBack(x, o, before)
  await reload(x, o)
}

// ── الرفوف ──
const bump = (m: Units, id: number, q: number) => m.set(id, (m.get(id) ?? 0) + q)
/** StockLedger::move — تصحيحُ فاتورة */
async function shift({ x, c, note: paper }: Fix, o: Row, deltas: Units, employee: string, note: string = paper ?? o.number) {
  const rows = [...deltas].filter(([, d]) => d !== 0).sort((a, b) => a[0] - b[0])
  if (!rows.length) return
  const products = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, rows.map(([id]) => id)])).map((p) => [p.id as number, p]))
  for (const [id, delta] of rows) await move(x.pg, { bid: c.bid, branchId: o.branch_id, product: products.get(id), delta, type: C.CORRECTION_STOCK, employee, note })
}
/** ما رُدّ ولم يعد سليمًا يخرج من الرفّ الذي أعاده إليه التصحيح */
const offShelf = (f: Fix, o: Row) => async (product: number, qty: number, note: string) => shift(f, o, new Map([[product, -qty]]), await Cashier.nameOf(f.c), note)
const allowsNegative = async (x: Work, bid: number) => ((await x.one("select value from settings where business_id = $1 and key = 'allow_negative_stock' limit 1", [bid]))?.value ?? '0') === '1'
async function assertAvailable({ x, c }: Fix, o: Row, needed: Units) {
  if ((await allowsNegative(x, c.bid)) || !needed.size) return
  const ids = [...needed.keys()]
  const products = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, ids])).map((p) => [p.id as number, p]))
  const have = await availability(c.bid, o.branch_id, ids, true)
  for (const [id, want] of needed) {
    const p = products.get(id)
    if (p && (p.tracks_stock ?? true) && have(id, p.quantity) < want) throw short(c, p, have(id, p.quantity), want)
  }
}
const short = (c: Ctx, p: Row, have: number, want: number) => new Refused(c.t(':name — المتوفر :have والمطلوب :want', { name: p.name, have, want }))
const signed = (m: Units, sign: number): Units => new Map([...m].map(([id, n]) => [id, n * sign]))
/** يأخذ من الرفّ (بعد التحقّق) أو يردّ إليه */
async function take(f: Fix, o: Row, need: Units, back: boolean, employee: string) {
  if (!need.size) return
  if (!back) await assertAvailable(f, o, need)
  await shift(f, o, signed(need, back ? 1 : -1), employee)
}
/** ‎$delta‎ موجبٌ يردّ إلى الرفّ، وسالبٌ يأخذ منه */
async function moveStock(f: Fix, o: Row, item: Row, delta: number) {
  if (delta === 0) return
  const { x, c } = f
  const employee = await Cashier.nameOf(c), n = Math.abs(delta), back = delta > 0
  if (item.product_id === null && parsed(item.custom_details) !== null) return take(f, o, await arrangement(x, item, n, back), back, employee)
  if (!item.product_id) {
    if (!item.standalone_addon_id) return
    const addon = await x.one('select * from addons where business_id = $1 and id = $2', [c.bid, item.standalone_addon_id])
    const need = addon ? units(L.eachOf(addon) * n) : 0
    return need > 0 ? take(f, o, new Map([[addon!.inventory_product_id, need]]), back, employee) : undefined
  }
  const product = await x.one('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [c.bid, item.product_id])
  if (!product) return
  const variant = item.variant_id ? await x.one('select * from product_variants where id = $1', [item.variant_id]) : null
  const recipe = L.recipeOf(await x.q('select * from recipe_items where product_id = $1 order by sort_order, id', [product.id]), variant)
  if (recipe.length) {
    const used: Units = new Map()
    for (const r of recipe) bump(used, r.component_product_id, L.effective(r) * n)
    return take(f, o, new Map([...used].map(([id, q]) => [id, units(q)])), back, employee)
  }
  if (!(product.tracks_stock ?? true)) return
  if (!back && !(await allowsNegative(x, c.bid))) {
    const have = (await availability(c.bid, o.branch_id, [product.id], true))(product.id, product.quantity)
    if (have < n) throw short(c, product, have, n)
  }
  await move(x.pg, { bid: c.bid, branchId: o.branch_id, product, delta, type: C.CORRECTION_STOCK, employee, note: f.note, correction: true })
}
/** أيُصحَّح الطلبُ من صفحته اليوم؟ وإلّا فإرجاعُ قطعةٍ منه إشعارٌ دائن (invoices/refund_treatment.ts) */
export async function mayCorrect(f: Fix): Promise<boolean> {
  try { assertNotCancelled(f); assertSameDay(f); await assertNotFiled(f); await assertNotBilled(f); return true } catch (e) { if (e instanceof Refused) return false; throw e }
}
/** كلُّ رفٍّ قد تمسّه بنودُ الطلب: الصنفُ ومكوّناتُه، وموادُّ المخصّص، والإضافات */
export const shelvesOf = async (x: Work, orderId: number): Promise<number[]> => (await x.q(`with i as (select * from order_items where order_id = $1), a as (select a.* from order_item_addons a join i on i.id = a.order_item_id)
  select product_id as id from i union select r.component_product_id from recipe_items r join i on i.product_id = r.product_id union select k.product_id from order_item_components k join i on i.id = k.order_item_id
  union select inventory_product_id from a union select d.inventory_product_id from addons d where d.id in (select addon_id from a union select standalone_addon_id from i)`, [orderId])).map((r) => r.id).filter(Boolean)
/** يكفي الرفُّ لأخذ ما أُعيد إليه؟ */
export const assertShelf = (f: Fix, need: [number, number][]) => assertAvailable(f, f.order, new Map(need))
/** قطعٌ عادت سليمةً بإشعارٍ دائن: إلى الرفّ كما تعود بالتصحيح، والإضافاتُ معها حين يعود بندُها كلُّه */
export async function shelve(f: Fix, item: Row, n: number, whole: boolean): Promise<void> {
  await moveStock(f, f.order, item, n)
  if (whole) await releaseAddons(f, f.order, item)
}
/** موادُّ الطلب المخصّص: ما لا يُعاد إلى الرفّ يبقى مستهلكًا عند الردّ */
async function arrangement(x: Work, item: Row, n: number, back: boolean): Promise<Units> {
  const all: Units = new Map(), keep: Units = new Map(), out: Units = new Map()
  for (const k of await x.q('select * from order_item_components where order_item_id = $1 order by id', [item.id])) {
    const q = fl(k.quantity) * n
    if (!k.product_id || q <= 0) continue
    bump(all, k.product_id, q)
    if (!k.restockable) bump(keep, k.product_id, q)
  }
  for (const [id, q] of all) {
    const count = back ? units(q) - units(keep.get(id) ?? 0) : units(q)
    if (count > 0) out.set(id, count)
  }
  return out
}
/** AddonStock::snapshot — لقطةُ البيع، وإلّا بطاقةُ الإضافة اليوم بقطعةٍ واحدة */
async function addonShelf(x: Work, row: Row): Promise<[number, number] | null> {
  if (row.inventory_product_id) return [row.inventory_product_id, row.inventory_quantity === null ? 1 : Math.max(0, fl(row.inventory_quantity))]
  const id = row.addon_id ? (await x.one('select inventory_product_id from addons where id = $1', [row.addon_id]))?.inventory_product_id : null
  return id ? [id, 1] : null
}
async function addonUnits(x: Work, rows: Row[]): Promise<Units> {
  const used: Units = new Map()
  for (const r of rows) { const s = await addonShelf(x, r); if (s && s[1] > 0) bump(used, s[0], s[1] * r.quantity) }
  return new Map([...used].map(([id, q]) => [id, units(q)] as [number, number]).filter(([, n]) => n !== 0))
}
const releaseAddons = async (f: Fix, o: Row, item: Row) => shift(f, o, await addonUnits(f.x, await addonsOf(f.x, item.id)), await Cashier.nameOf(f.c))

// ── الفرقُ بين ما دُفع وما صار ──
const setDue = (x: Work, o: Row, due: number) => x.update('orders', o, { balance_due: due })
/** النقصُ يأكل المتبقّيَ أوّلًا */
async function absorb(x: Work, o: Row, before: number) {
  const due = fl(o.balance_due)
  if (due <= 0) return
  const left = r3(Math.min(Math.max(0, due - Math.max(0, before - fl(o.total))), fl(o.total)))
  if (left !== r3(due)) await setDue(x, o, left)
}
const paidAtSale = (o: Row) => r3(fl(o.total) - fl(o.balance_due) - fl(o.paid_after_sale))
async function settleDifference({ x, c, settle }: Fix, o: Row, before: number, method: string | null): Promise<Settle> {
  const dueBefore = fl(o.balance_due)
  await absorb(x, o, before)
  if (o.payment_status === UNPAID) return null
  const delta = r3(fl(o.total) - before)
  if (delta > 0) {
    if (settle !== K.SETTLE_DUE && settle !== K.SETTLE_COLLECTED)
      throw new Refused(c.t('الفاتورة مدفوعة وزاد إجماليها :amount — حدّد: يبقى على العميل، أم حُصِّل الآن ومن أيّ وسيلة.', { amount: numberFormat(delta, 3) }))
    await setDue(x, o, r3(fl(o.balance_due) + delta))
    return settle === K.SETTLE_COLLECTED ? { kind: K.SETTLE_COLLECTED, amount: delta, method: method ?? '' } : null
  }
  const refund = r3(-delta - (dueBefore - fl(o.balance_due)))
  if (refund <= 0.0005) return null
  if (settle !== K.SETTLE_REFUNDED)
    throw new Refused(c.t('الفاتورة مدفوعة ونقص إجماليها :amount — اختر «رُدّ الفرق الآن» ووسيلةَ الردّ؛ النظام لا يستردّ آليًّا.', { amount: numberFormat(refund, 3) }))
  await x.update('orders', o, { paid_after_sale: r3(fl(o.paid_after_sale) - refund) })
  return { kind: K.SETTLE_REFUNDED, amount: refund, method: method ?? '' }
}
async function settleChange(f: Fix, o: Row, before: number, settles: boolean, method: string | null): Promise<Settle> {
  if (settles) return settleDifference(f, o, before, method)
  await absorb(f.x, o, before)
  if (paidAtSale(o) < -0.0005) throw new Refused(f.c.t('حُصِّل على هذه الفاتورة بعد البيع، وهذا التخفيض يتجاوز ما دُفع فيها — صحّحها بالاستبدال مع ردّ الفرق.'))
  return null
}
const recordSettlement = async (f: Fix, o: Row, s: Settle) => { if (s) await (s.kind === K.SETTLE_COLLECTED ? collect : refund)(f, o, s.amount, s.method) }

const sideFor = async (x: Work, bid: number, method: string) => (method === 'نقدي' || method === 'كاش' ? 'cash' : ((await bankLeaf(x, bid)) ?? 'bank'))
async function heldByPaymob(x: Work, o: Row): Promise<boolean> {
  const first = await x.one('select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 and reverses_id is null order by id limit 1', [o.business_id, ORDER, o.id, SALE])
  return first !== null && (await x.one("select 1 from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = $1 and l.debit > 0 and a.system_key = 'paymob_clearing' limit 1", [first.id])) !== null
}
async function settlementRow({ x, c }: Fix, o: Row, kind: string, amount: number, method: string, description: string, lines: Entry[]) {
  const out = kind === C.ORDER_REFUND
  const row = await x.insert('transactions', {
    business_id: o.business_id, branch_id: o.branch_id, order_id: o.id, reference: o.number, description, kind, method, type: out ? 'مصروف' : 'دخل', amount, tax_amount: 0, employee_name: c.user.name, occurred_at: stamp(),
  })
  const entry = await post(x, { bid: o.business_id, description, lines, date: now(), source: out ? K.REFUND_SOURCE : K.BALANCE_SOURCE, branchId: o.branch_id, userId: c.user.id, from: { type: 'App\\Models\\Transaction', id: row.id, business_id: o.business_id } })
  await x.update('transactions', row, { journal_entry_id: Number(entry.id) })
}
const about = (o: Row) => ({ subjectId: o.id as number, subjectType: 'order' })
async function collect(f: Fix, o: Row, amount: number, method: string) {
  const { x, c } = f
  await x.update('orders', o, { balance_due: r3(Math.max(0, fl(o.balance_due) - amount)), paid_after_sale: r3(fl(o.paid_after_sale) + amount) })
  await settlementRow(f, o, C.ORDER_BALANCE, amount, method, c.t('تحصيل متبقّي الفاتورة ') + o.number, [{ account: await sideFor(x, c.bid, method), debit: amount }, { account: 'receivable', credit: amount }])
  await trace(f, o, EDIT.COLLECT, o.number, fl(o.total), { value_before: flt(amount), value_after: method })
  await x.log('updated', `حصّل متبقّي الفاتورة ${o.number} (${flt(amount)}) — ${method}`, about(o))
}
async function refund(f: Fix, o: Row, amount: number, method: string) {
  const { x, c } = f
  const side = method === C.PAY.CARD && (await heldByPaymob(x, o)) ? 'paymob_clearing' : await sideFor(x, c.bid, method)
  await settlementRow(f, o, C.ORDER_REFUND, amount, method, c.t('ردّ فرق الفاتورة ') + o.number, [{ account: 'receivable', debit: amount }, { account: side, credit: amount }])
  await trace(f, o, EDIT.REFUND, o.number, fl(o.total), { value_before: flt(amount), value_after: method })
  await x.log('updated', `ردّ فرق الفاتورة ${o.number} (${flt(amount)}) — ${method}`, about(o))
}

// ── ما يتبع المبالغ ──
const SALE_ROWS = 'order_id = $1 and deleted_at is null and (kind is null or kind <> all($2))'
async function syncTransaction(x: Work, o: Row) {
  await x.q(`update transactions set amount = $3, tax_amount = $4, updated_at = $5 where ${SALE_ROWS}`, [o.id, C.SETTLEMENT_KINDS, flt(Math.max(0, paidAtSale(o))), flt(fl(o.tax)), stamp()])
}
/** قيدا البيعة يُعكسان ويُرحَّلان بما صارت عليه */
async function syncBooks({ x, c, reason }: Fix, o: Row) {
  const userId = await Cashier.idOf(c)
  for (const e of await liveEntries(x, ORDER, o.id)) await reverse(x as any, e.id, { userId, reason: c.t('تصحيح فاتورة: ') + reason })
  await recordSale(x, (await x.one('select * from orders where id = $1', [o.id]))!)
}
async function syncLoyalty({ x }: Fix, o: Row) {
  const customer = o.customer_id ? await x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [o.business_id, o.customer_id]) : null
  if (!customer) return
  const s = await settingsOf(o.business_id)
  const rate = fl(s.loyalty_earn_rate ?? 5)
  const should = (s.loyalty_enabled ?? '1') !== '0' && rate > 0 ? Math.floor(fl(o.total) * rate) : 0
  if (await policyOn(x, o.business_id, 'loyalty_return_rules')) throw new NotPorted('EarnedPointsOnReturn: قواعدُ نقاط الإرجاع (سياسةٌ غيرُ متاحة في السجلّ)')
  const delta = Math.max(should - o.points_earned, -customer.points)
  if (delta === 0 || should === o.points_earned) return
  const balance = await addPoints(x, customer, delta)
  await x.insert('point_transactions', { business_id: customer.business_id, customer_id: customer.id, order_id: o.id, type: delta > 0 ? 'earn' : 'redeem', points: delta, balance_after: balance, note: 'تصحيح فاتورة ' + o.number })
  await x.update('orders', o, { points_earned: o.points_earned + delta })
}

// ── الأثر ──
const displayName = (i: Row) => (filled(i.variant_name) ? `${i.name} — ${i.variant_name}` : String(i.name))
async function describe(x: Work, i: Row): Promise<string> {
  const addons = (await addonsOf(x, i.id)).map((a) => `${a.name} ×${a.quantity}`).join('، ')
  return cut(`${displayName(i)} ×${i.quantity}${addons ? ' + ' + addons : ''}`)
}
const trace = ({ x, c, reason }: Fix, o: Row, kind: string, subject: string, before: number, extra: Row = {}) =>
  x.insert('order_edits', { business_id: o.business_id, order_id: o.id, kind, subject: cut(subject), order_total_before: before, order_total_after: fl(o.total), reason: cut(reason), user_id: c.user.id, employee_name: c.user.name, ...extra })
/** أثرٌ باسم مَن على الصندوق */
const edited = async (f: Fix, o: Row, before: number, row: Row) =>
  f.x.insert('order_edits', { business_id: o.business_id, order_id: o.id, order_total_before: before, order_total_after: fl(o.total), reason: f.reason, user_id: await Cashier.idOf(f.c), employee_name: await Cashier.nameOf(f.c), ...row })

type Captured = { table: string; id: number; row: Row; children: Record<string, Row[]>; links: [string, string, number][] }
/** OrderLineRemovals::capture — الصفُّ وما يُحذف معه وما يشير إليه، قبل الحذف */
async function capture(x: Work, table: string, id: number): Promise<Captured> {
  const out: Captured = { table, id, row: (await x.one(`select * from ${table} where id = $1`, [id]))!, children: {}, links: [] }
  const follow = async (at: string, ids: number[]) => {
    const p = (C.REMOVAL_POINTERS as unknown as Record<string, { cascade: Record<string, string>; links: Record<string, string> }>)[at]
    for (const [pointer, column] of Object.entries(p.links)) for (const r of await x.q(`select id from ${pointer} where ${column} = any($1) order by id`, [ids])) out.links.push([pointer, column, r.id])
    for (const [child, column] of Object.entries(p.cascade)) {
      const rows = await x.q(`select * from ${child} where ${column} = any($1) order by id`, [ids])
      if (!rows.length) continue
      out.children[child] = [...(out.children[child] ?? []), ...rows]
      if (Object.hasOwn(C.REMOVAL_POINTERS, child)) await follow(child, rows.map((r) => r.id))
    }
  }
  await follow(table, [id])
  return out
}
async function recordRemoval({ x, c, reason }: Fix, o: Row, r: Captured, kind: string, edit: Row) {
  const removal = await attempt(x.pg, () => x.insert('order_line_removals', {
    business_id: o.business_id, order_id: o.id, order_edit_id: edit.id, kind, removed_table: r.table, removed_id: r.id, snapshot: json({ row: r.row, children: Object.keys(r.children).length ? r.children : [] }),
    reason: cut(reason), user_id: edit.user_id, employee_name: edit.employee_name,
  }))
  if (!removal) throw new Refused(c.t('سُجّلت إزالةُ هذا البند من قبل — لا تُكتب مرّتين.'))
  for (const [table_name, column_name, row_id] of r.links) await x.insert('order_line_removal_links', { order_line_removal_id: removal.id, table_name, column_name, row_id }, false)
}
async function nettedRefusal({ x, c }: Fix, o: Row, itemId: number) {
  const row = await x.one('select name, customer_credit_note_id from boutique_return_nettings where business_id = $1 and order_id = $2 and order_item_id = $3 order by id limit 1', [o.business_id, o.id, itemId])
  if (!row) return
  const note = (await x.one('select number from customer_credit_notes where id = $1', [row.customer_credit_note_id]))?.number ?? ''
  throw new Refused(c.t('«:n» رُدّ من الطلب :order بإشعار الإرجاع :note قبل ورقة تسويته، وخُصم من مستحق صاحبه — إلغاء الطلب أو تغيير البند يعكسه مرة ثانية. ما بقي منه يُرَدّ بإشعار إرجاع آخر.', { n: row.name, order: o.number, note }))
}

// ── الأبواب ──
/** بعد تغيّر البنود: المبالغُ فالتسويةُ فالحركةُ فالدفترُ فالنقاط */
async function follow(f: Fix, o: Row, before: number, settles: boolean, method: string | null): Promise<Settle> {
  await recompute(f.x, o)
  const s = await settleChange(f, o, before, settles, method)
  await syncTransaction(f.x, o)
  await syncBooks(f, o)
  await syncLoyalty(f, o)
  return s
}
/**
 * إضافاتٌ يشير إليها مستحقُّ بوتيك تُحذف قبل بندها بأمرٍ صريح لا بالتتابع: صفُّه يشير إليهما معًا، وترتيبُ التفريغين في أمرٍ واحد
 * بأسماء المشغّلات، وينقلب في قاعدةٍ استُعيدت من ‎pg_dump‎ فيفشل الحذف 23503 (C5-6؛ ‎OrderCorrection::removeLine‎ في #501).
 */
async function removeLine(x: Work, id: number): Promise<void> {
  await x.q('delete from order_item_addons where order_item_id = $1 and exists (select 1 from boutique_component_dues d join order_item_addons a on a.id = d.order_item_addon_id where a.order_item_id = $1)', [id])
  await x.q('delete from order_items where id = $1', [id])
}
export async function setQuantity(f: Fix, item: Row, next: number): Promise<void> {
  const { x, c, order, reason } = f
  assertSameDay(f)
  await assertTaxStands(f)
  await assertNotBilled(f)
  const was: number = item.quantity
  if (next > was) await assertNotOnBoutiqueSheet(f, item.id)
  if (next === was) throw new Refused(c.t('لم تتغيّر الكمية.'))
  if (next === 0 && (await itemsOf(x, order.id)).length <= 1) throw new Refused(c.t('لا يمكن حذف آخر بند — الفاتورة لا تبقى بلا أصناف.'))
  const settles = await featureOn(x, order)
  const method = settles ? await settleMethod(f) : null
  await x.tx(async () => {
    const o = await lockOrder(f)
    await assertNotBilled(f)
    await pin(f, o)
    if (next > was) await assertNotOnBoutiqueSheet(f, item.id)
    const locked = await x.one('select * from order_items where id = $1 for update', [item.id])
    if (!locked) throw new Refused(c.t('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.'))
    if (locked.quantity !== was) throw new Refused(c.t('تغيّر هذا البند من جهازٍ آخر — أعد فتح الفاتورة ثمّ صحّحها.'))
    await nettedRefusal(f, o, item.id)
    const before = fl(o.total)
    const sheet = next < was && locked.boutique_id && locked.boutique_settlement_id ? { ...locked } : null
    const asked = next < was && !sheet && (await asksOnDecrease(x, o, locked)) ? { ...locked } : null
    await moveStock(f, o, item, was - next)
    await Dues.resizeItem(x, c, o, item.id, next, reason)
    let removed: Captured | null = null
    if (next === 0) {
      await releaseAddons(f, o, item)
      removed = await capture(x, 'order_items', item.id)
      await removeLine(x, item.id)
    } else await x.update('order_items', item, { quantity: next, total: r3(fl(item.price) * next) }, { total: 'dec3' })
    const settlement = await follow(f, o, before, settles, method)
    const edit = await edited(f, o, before, { order_item_id: next === 0 ? null : item.id, kind: EDIT.LINE, subject: item.name, qty_before: was, qty_after: next })
    if (removed) await recordRemoval(f, o, removed, REMOVAL.LINE, edit)
    if (asked) await Boutique.askCondition(x, c, o, asked, was - next, f.pieces ?? null, reason, edit.id, offShelf(f, o))
    if (sheet) await Boutique.onSheet(x, c, o, sheet, was - next, r3(r3(fl(sheet.total)) - (next === 0 ? 0 : r3(fl(sheet.price) * next))), reason, edit.id, offShelf(f, o))
    await x.log('updated', next === 0 ? `حذف بند «${item.name}» من الفاتورة ${o.number} — ${reason}` : `عدّل كمية «${item.name}» في الفاتورة ${o.number} من ${was} إلى ${next} — ${reason}`, about(o))
    await recordSettlement(f, o, settlement)
  })
}
export async function setAddonQuantity(f: Fix, item: Row, row: Row, next: number): Promise<void> {
  const { x, c, reason } = f
  assertSameDay(f)
  await assertTaxStands(f)
  await assertNotBilled(f)
  const was: number = row.quantity
  if (next === was) throw new Refused(c.t('لم تتغيّر الكمية.'))
  const settles = await featureOn(x, f.order)
  const method = settles ? await settleMethod(f) : null
  await x.tx(async () => {
    const o = await lockOrder(f)
    await assertNotBilled(f)
    await pin(f, o)
    const locked = await x.one('select * from order_item_addons where id = $1 for update', [row.id])
    if (!locked) throw new Refused(c.t('حُذفت هذه الإضافة قبل أن يصل تصحيحك.'))
    if (locked.quantity !== was) throw new Refused(c.t('تغيّرت هذه الإضافة من جهازٍ آخر — أعد فتح الفاتورة ثمّ صحّحها.'))
    const before = fl(o.total)
    const shelf = await addonShelf(x, row)
    if (shelf && shelf[1] > 0) {
      const n = units(Math.abs((was - next) * shelf[1]))
      if (n !== 0) await take(f, o, new Map([[shelf[0], n]]), next < was, await Cashier.nameOf(c))
    }
    await Dues.resizeAddon(x, c, o, row.id, next, reason)
    let removed: Captured | null = null
    if (next === 0) {
      removed = await capture(x, 'order_item_addons', row.id)
      await x.q('delete from order_item_addons where id = $1', [row.id])
    } else await x.update('order_item_addons', row, { quantity: next, total: r3(fl(row.unit_price) * next) }, { total: 'dec3' })
    await x.update('order_items', item, { addons_total: r3((await addonsOf(x, item.id)).reduce((s, a) => s + fl(a.total), 0)) }, { addons_total: 'dec3' })
    const settlement = await follow(f, o, before, settles, method)
    const edit = await edited(f, o, before, { order_item_id: item.id, kind: EDIT.ADDON, subject: row.name, qty_before: was, qty_after: next })
    if (removed) await recordRemoval(f, o, removed, REMOVAL.ADDON, edit)
    await x.log('updated', next === 0 ? `حذف إضافة «${row.name}» من الفاتورة ${o.number} — ${reason}` : `عدّل كمية إضافة «${row.name}» في الفاتورة ${o.number} من ${was} إلى ${next} — ${reason}`, about(o))
    await recordSettlement(f, o, settlement)
  })
}
export async function setPaymentMethod(f: Fix, method: string): Promise<void> {
  const { x, c, order, reason } = f
  assertSameDay(f)
  await assertMethodAllowed(f, method)
  const before = String(order.payment_method ?? '')
  if (before === method) throw new Refused(c.t('وسيلة الدفع لم تتغيّر.'))
  await x.tx(async () => {
    await lockOrder(f)
    await x.update('orders', order, { payment_method: method })
    await x.q(`update transactions set method = $3, updated_at = $4 where ${SALE_ROWS}`, [order.id, C.SETTLEMENT_KINDS, method, stamp()])
    await syncBooks(f, order)
    await edited(f, order, fl(order.total), { kind: EDIT.PAYMENT, subject: c.t('وسيلة الدفع'), value_before: before, value_after: method })
    await x.log('updated', `صحّح وسيلة الدفع في الفاتورة ${order.number} من «${before}» إلى «${method}» — ${reason}`, about(order))
  })
}

export type Wanted = { product_id: unknown; variant_id?: unknown; qty: unknown; note?: unknown; addons?: any }
async function priceOne({ x, c }: Fix, o: Row, w: Wanted): Promise<L.Line> {
  const id = phpInt(w.product_id), qty = phpInt(w.qty)
  if (id <= 0) throw new Refused(c.t('اختر الصنف.'))
  const note = phpTrim(String(w.note ?? '').replaceAll('\r\n', '\n'))
  const addons = Object.values(w.addons ?? {}).filter((a: any) => phpInt(a?.qty ?? 0) > 0)
  const pos = o.channel === C.CHANNEL_POS
  const lines = await L.priceItems(x, c, [['0', { id, variant_id: w.variant_id ? phpInt(w.variant_id) : null, qty, name: '', note: note === '' ? null : note, addons }]], await settingsOf(c.bid), pos)
  const [line] = await L.lockShelves(x, c, lines)
  if (line.product?.is_gift_card) throw new Refused(c.t('كرت الهدية لا يُضاف بتعديل الفاتورة — يُباع من صفحته برسالته.'))
  return line
}
async function writeLine({ x, c }: Fix, o: Row, l: L.Line): Promise<Row> {
  const item = await x.insert('order_items', {
    order_id: o.id, product_id: l.product?.id ?? null, variant_id: l.variant?.id ?? null, variant_name: l.variant?.name ?? null, variant_sku: l.variant?.sku ?? null, name: l.name, price: l.price,
    ...(await L.boutiqueColumns(x, c, [l]))[0], quantity: l.qty, note: l.note, total: r3(l.price * l.qty), addons_total: l.addons_total, custom_details: null,
  })
  await Dues.forItem(x, c, o, item.id, l)
  await L.writeAddons(x, c, item.id, l, o)
  return item
}
async function takeStock(f: Fix, o: Row, item: Row) {
  await moveStock(f, o, item, -item.quantity)
  await take(f, o, await addonUnits(f.x, await addonsOf(f.x, item.id)), false, f.c.user.name)
}
export async function addLine(f: Fix, wanted: Wanted): Promise<void> {
  const { x, reason } = f
  await assertLinesMayChange(f)
  const method = await settleMethod(f)
  await x.tx(async () => {
    const o = await lockOrder(f)
    await pin(f, o)
    const before = fl(o.total)
    const item = await writeLine(f, o, await priceOne(f, o, wanted))
    await takeStock(f, o, item)
    await recordSettlement(f, o, await follow(f, o, before, true, method))
    await trace(f, o, EDIT.ADD_LINE, displayName(item), before, { order_item_id: item.id, qty_before: 0, qty_after: item.quantity, value_after: await describe(x, item) })
    await x.log('updated', `أضاف «${displayName(item)}» ×${item.quantity} إلى الفاتورة ${o.number} — ${reason}`, about(o))
  })
}
export async function replaceLine(f: Fix, old: Row, wanted: Wanted): Promise<void> {
  const { x, c, reason } = f
  await assertLinesMayChange(f)
  await assertNotCardLine(f, old)
  await assertNotOnBoutiqueSheet(f, old.id)
  const method = await settleMethod(f)
  await x.tx(async () => {
    const o = await lockOrder(f)
    await pin(f, o)
    await assertNotOnBoutiqueSheet(f, old.id)
    const locked = await x.one('select * from order_items where id = $1 for update', [old.id])
    if (!locked) throw new Refused(c.t('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.'))
    await nettedRefusal(f, o, locked.id)
    const asked = (await asksOnDecrease(x, o, locked)) ? { ...locked } : null
    const before = fl(o.total), name = displayName(locked), described = await describe(x, locked)
    await moveStock(f, o, locked, locked.quantity)
    await Dues.resizeItem(x, c, o, locked.id, 0, reason)
    await releaseAddons(f, o, locked)
    const removed = await capture(x, 'order_items', locked.id)
    await removeLine(x, locked.id)
    const item = await writeLine(f, o, await priceOne(f, o, wanted))
    await takeStock(f, o, item)
    await recordSettlement(f, o, await follow(f, o, before, true, method))
    const edit = await trace(f, o, EDIT.REPLACE_LINE, `${name} ← ${displayName(item)}`, before, { order_item_id: item.id, qty_before: locked.quantity, qty_after: item.quantity, value_before: described, value_after: await describe(x, item) })
    await recordRemoval(f, o, removed, REMOVAL.REPLACE, edit)
    if (asked) await Boutique.askCondition(x, c, o, asked, locked.quantity, f.pieces ?? null, reason, edit.id, offShelf(f, o))
    await x.log('updated', `استبدل «${name}» بـ«${displayName(item)}» في الفاتورة ${o.number} — ${reason}`, about(o))
  })
}
export async function setNote(f: Fix, item: Row, raw: string | null): Promise<void> {
  const { x, c, order, reason } = f
  await assertFeatureOn(f)
  assertNotCancelled(f)
  await assertNotCardLine(f, item)
  const text = phpTrim(String(raw ?? '').replaceAll('\r\n', '\n')) || null
  await x.tx(async () => {
    const locked = await x.one('select * from order_items where id = $1 for update', [item.id])
    if (!locked) throw new Refused(c.t('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.'))
    const before: string | null = locked.note
    if ((before ?? '') === (text ?? '')) throw new Refused(c.t('لم تتغيّر الملاحظة.'))
    await x.update('order_items', locked, { note: text })
    await trace(f, order, EDIT.NOTE, displayName(locked), fl(order.total), { order_item_id: locked.id, value_before: before === null ? null : cut(before), value_after: text === null ? null : cut(text) })
    await x.log('updated', `عدّل ملاحظة «${displayName(locked)}» في الفاتورة ${order.number} — ${reason}`, about(order))
  })
}
/** ‎`owed`‎: دينٌ عاد باسترجاع Paymob، يُحصَّل ولو لم يُفتح للمتجر تعديلُ فواتيره */
export async function collectBalance(f: Fix, method: string, owed = false): Promise<void> {
  const { x, c } = f
  if (!owed) await assertFeatureOn(f)
  assertNotCancelled(f)
  await assertMethodAllowed(f, method)
  await x.tx(async () => {
    const o = await lockOrder(f)
    const amount = r3(fl(o.balance_due))
    if (amount <= 0) throw new Refused(c.t('لا متبقّي على هذه الفاتورة.'))
    await collect(f, o, amount, method)
  })
}
