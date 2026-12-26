/**
 * C5 — ‎BoutiqueReturns‎ من جهة تصحيح الفاتورة: بندٌ هو نفسُه صنفُ بوتيكٍ نقصت كمّيّتُه أو استُبدل. قبل ورقة التسوية يُسأل عن حال ما خرج من المحلّ
 * (`boutique_piece_checks`)، وبعدها يُكتب إشعارُ مرتجعٍ بحصّة صاحبه (`boutique_returns`) ينتظر الاستلام. الإلغاءُ والاستلامُ ليسا هنا.
 */
import { ValidationException } from '../../core/validation/index.js'
import { stamp } from '../../console/clock.js'
import { fl, r3 } from '../../reports/php.js'
import { NotPorted } from '../../t3/sale.js'
import { phpInt } from '../../t5/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import * as Cashier from './cashier.js'
import type { Row, Work } from './work.js'

const { RETURN, CHECK } = C.BOUTIQUE
export type Pieces = { sellable?: number; damaged?: number; lost?: number }
type TakeOff = (product: number, qty: number, note: string) => Promise<void>
const cut = (s: string) => [...s].slice(0, 255).join('')
const baisa = (v: unknown) => { const x = fl(v as any) * 1000; return Math.sign(x) * Math.round(Math.abs(x)) }
/** BoutiqueMoney: ما لصاحب البوتيك بعد عمولة المحلّ، بالبيسة */
export function netOf(grossB: number, rate: number): number {
  const x = grossB * Math.round(rate * 100)
  return grossB - (x >= 0 ? Math.trunc((x + 5000) / 10000) : -Math.trunc((-x + 5000) / 10000))
}

/** recordCondition لما خرج من المحلّ: السليمُ وحدَه يعود إلى الرفّ، وما لم يُقل عنه شيءٌ ينتظر التحقّق */
export async function askCondition(x: Work, c: Ctx, order: Row, item: Row, qty: number, a: Pieces | null, reason: string, editId: number, takeOff: TakeOff): Promise<void> {
  const damaged = a?.damaged ?? 0, lost = a?.lost ?? 0, sellable = a?.sellable ?? 0
  if (sellable + damaged + lost > qty)
    throw ValidationException.withMessages({ lines: c.t('«:name»: السليمُ والتالفُ وما لم يعد أكثرُ من :qty قطعة في الطلب.', { name: item.name, qty }) }, c.locale)
  const why = { [CHECK.DAMAGED]: 'مرتجع بوتيك تالف', [CHECK.LOST]: 'مرتجع بوتيك لم يعد', [CHECK.UNVERIFIED]: 'مرتجع بوتيك لم يُتحقَّق منه' }
  for (const [condition, n] of [[CHECK.DAMAGED, damaged], [CHECK.LOST, lost], [CHECK.UNVERIFIED, qty - sellable - damaged - lost]] as [string, number][]) {
    if (n === 0) continue
    await takeOff(item.product_id, n, `${order.number} — ${c.t(why[condition])}`)
    await x.insert('boutique_piece_checks', {
      business_id: order.business_id, boutique_id: item.boutique_id, order_id: order.id, order_item_id: item.id, order_edit_id: editId, branch_id: order.branch_id, product_id: item.product_id, name: String(item.name),
      quantity: n, condition, condition_at: condition === CHECK.UNVERIFIED ? null : stamp(), reason: cut(reason), user_id: await Cashier.idOf(c),
    })
  }
}

/** حصّةُ ما رُدّ: فرقُ ما يُستحقّ عن مجموعة البند في الورقة قبل المردود وبعده — أو عن البند وحده في ورقةٍ تُقرَّب بنودُها */
async function share(x: Work, line: Row, gross: number, rounding: string | null): Promise<number> {
  const rate = fl(line.boutique_rate ?? 0)
  if (line.boutique_vat_rate !== null || line.boutique_agreed_price !== null) throw new NotPorted('BoutiqueReturns::share: عمولةٌ قبل الضريبة أو سعرٌ متّفقٌ عليه (سياستان غيرُ متاحتين)')
  if (rounding === RETURN.LINE) {
    const after = baisa((await x.one('select total from order_items where id = $1', [line.id]))?.total ?? 0)
    return (netOf(after + baisa(gross), rate) - netOf(after, rate)) / 1000
  }
  const items = await x.q('select * from order_items where boutique_settlement_id = $1', [line.boutique_settlement_id])
  if (items.some((i) => i.boutique_vat_rate !== null || i.boutique_agreed_price !== null) || (items.length && (await x.one('select 1 from boutique_return_nettings where order_item_id = any($1) limit 1', [items.map((i) => i.id)]))))
    throw new NotPorted('BoutiqueReturns::groupGross: بنودٌ بقاعدتها أو مخصومةٌ من الورقة (سياساتٌ غيرُ متاحة)')
  const key = (product: any, name: any, variant: any, r: any) => `${product ?? 0}|${name}|${variant ?? ''}|${fl(r ?? 0)}`
  const mine = key(line.product_id, line.name, line.variant_name, rate)
  const notes = (await x.q('select product_id, name, variant_name, rate, gross, source from boutique_returns where boutique_settlement_id = $1', [line.boutique_settlement_id])).filter((n) => key(n.product_id, n.name, n.variant_name, n.rate) === mine)
  const sum = (rows: Row[], k: string) => rows.reduce((s, r) => s + fl(r[k]), 0)
  const group = r3(sum(items.filter((i) => key(i.product_id, i.name, i.variant_name, i.boutique_rate) === mine), 'total') + sum(notes.filter((n) => n.source === RETURN.QUANTITY), 'gross') + gross)
  const before = r3(sum(notes, 'gross'))
  return r3(netOf(baisa(r3(group - before)), rate) / 1000 - netOf(baisa(r3(group - before - gross)), rate) / 1000)
}
/** onDecrease — `line` البندُ كما كان قبل التصحيح */
export async function onSheet(x: Work, c: Ctx, order: Row, line: Row, qty: number, gross: number, reason: string, editId: number, takeOff: TakeOff): Promise<void> {
  const sheet = await x.one('select id, rounding from boutique_settlements where id = $1 for update', [line.boutique_settlement_id])
  if (line.product_id) await takeOff(line.product_id, qty, `${order.number} — ${c.t('مرتجع بوتيك لم يُستلم بعد')}`)
  const amount = await share(x, line, gross, sheet?.rounding ?? null)
  await x.insert('boutique_returns', {
    business_id: order.business_id, boutique_id: line.boutique_id, boutique_settlement_id: line.boutique_settlement_id, order_id: order.id, order_item_id: (await x.one('select 1 from order_items where id = $1', [line.id])) ? line.id : null,
    order_edit_id: editId, branch_id: order.branch_id, source: RETURN.QUANTITY, product_id: line.product_id, name: String(line.name), variant_name: line.variant_name, rate: fl(line.boutique_rate ?? 0), unit_price: r3(fl(line.price)),
    quantity: qty, gross: r3(gross), amount: Math.max(0, amount), sold_at: order.ordered_at ?? order.created_at, returned_at: stamp(), condition: RETURN.PENDING, condition_at: null, status: RETURN.AWAITING, reason: cut(reason),
    user_id: await Cashier.idOf(c), rounding: sheet?.rounding ?? null, origin_key: `${RETURN.QUANTITY}:${editId}:${line.id}`,
  })
}
/** ما أجاب به الموظّف عن القطع (‎array_filter‎ ثمّ ‎intval‎) */
export const answers = (raw: unknown): Pieces | null => (raw && typeof raw === 'object' ? (Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== null).map(([k, v]) => [k, phpInt(v)])) as Pieces) : null)
