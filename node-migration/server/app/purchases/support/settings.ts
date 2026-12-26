/** C11 — صفوفُ settings وما يُحسب منها: Vat::enabled/rate، والمورّدُ الافتراضيّ (PurchaseOrders)، ووحداتُ الشراء (PurchaseUnits) */
import { parse } from '../../console/clock.js'
import { K } from '../constants.js'
import { float, key, phpTrim, type Tx } from '../ctx.js'

export const setting = (x: Tx, name: string, bid: number | null = x.bid): Promise<string | null> =>
  bid === null
    ? x.scalar('select value from settings where business_id is null and key = $1 order by id limit 1', [name])
    : x.scalar('select value from settings where business_id = $1 and key = $2 order by id limit 1', [bid, name])
/** ‎Setting::updateOrCreate(['business_id', 'key'], ['value'])‎ */
export async function putSetting(x: Tx, name: string, value: string): Promise<void> {
  const row = await x.one('select * from settings where business_id = $1 and key = $2 order by id limit 1', [x.bid, name])
  if (row) await x.update('settings', row, { value })
  else await x.insert('settings', { business_id: x.bid, key: name, value })
}

/** Vat::enabled — ما لم يُكتب: مَن سبق تاريخَ الإطفاء الافتراضيّ مسجَّل */
export async function vatEnabled(x: Tx): Promise<boolean> {
  const value = await setting(x, 'vat_enabled')
  if (value !== null) return value === '1'
  const created = await x.scalar('select created_at from businesses where id = $1', [x.bid])
  return created !== null && parse(created) < parse(K.VAT_DEFAULT_OFF_FROM)
}
/** Vat::rate — نسبةُ المتجر ثمّ المنصّة ثمّ خمسة؛ وصفرٌ لغير المسجَّل */
export async function vatRate(x: Tx): Promise<number> {
  if (!(await vatEnabled(x))) return 0
  const value = (await setting(x, 'vat_rate')) ?? (await setting(x, 'vat_rate', null))
  return Math.max(0, value === null ? 5 : float(value))
}

/** PurchaseOrders::defaultSupplierId */
export async function defaultSupplierId(x: Tx): Promise<number | null> {
  const saved = await setting(x, K.ORDERS.DEFAULT_SUPPLIER)
  if (saved !== null && phpTrim(saved) !== '') {
    const mine = await x.scalar('select id from suppliers where business_id = $1 and id = $2', [x.bid, key(saved)])
    if (mine !== null) return Number(mine)
  }
  const only = await x.q('select id from suppliers where business_id = $1 limit 2', [x.bid])
  return only.length === 1 ? Number(only[0].id) : null
}

// ───── PurchaseUnits ─────
const clean = (units: unknown[]): string[] => units.map((u) => phpTrim(u)).filter((u) => u !== '' && u !== '0')
export function parseHidden(value: string | null): string[] {
  let saved: unknown
  try {
    saved = JSON.parse(value ?? '')
  } catch {
    return []
  }
  if (saved === null || typeof saved !== 'object') return []
  return clean(Object.values(saved))
}
export const hiddenUnits = async (x: Tx) => parseHidden(await setting(x, K.UNITS.HIDDEN))
const unique = <A>(a: A[]) => [...new Set(a)]
export function unitsFor(used: string[], hidden: string[]): string[] {
  const out = new Set(hidden)
  return unique([...clean(used), ...K.UNITS.SUGGESTED]).filter((u) => !out.has(u))
}
export async function units(x: Tx): Promise<string[]> {
  const rows = await x.q(
    `select i.purchase_unit from purchase_order_items i inner join purchase_orders o on o.id = i.purchase_order_id
      where o.business_id = $1 and i.purchase_unit is not null and i.purchase_unit != ''
      group by i.purchase_unit order by count(*) desc, i.purchase_unit asc`,
    [x.bid]
  )
  return unitsFor(rows.map((r) => r.purchase_unit), await hiddenUnits(x))
}
const remember = (x: Tx, list: string[]) =>
  putSetting(x, K.UNITS.HIDDEN, JSON.stringify(unique(list)).replace(/\//g, '\\/').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16)))
export async function hideUnit(x: Tx, unit: string): Promise<void> {
  const name = phpTrim(unit)
  if (name === '') return
  await remember(x, [...(await hiddenUnits(x)), name])
}
export async function unhideUnits(x: Tx, list: (string | null)[]): Promise<void> {
  const hidden = await hiddenUnits(x)
  const used = new Set(clean(list))
  const rest = hidden.filter((u) => !used.has(u))
  if (rest.length !== hidden.length) await remember(x, rest)
}
