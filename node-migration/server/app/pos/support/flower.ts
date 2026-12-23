/** C5 — FlowerOrder: المناسباتُ (المبنيّةُ وما أضافه المتجر) وطريقةُ الاستلام */
import { trim } from '../../core/validation/php.js'
import { jsonDecode, isArr, str } from '../../core/validation/php.js'
import { scalar } from '../../settings/rows.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { json } from './json.js'
import { Refused } from './movements.js'
import type { Work } from './work.js'

const F = C.FLOWER
const LABELS = F.OCCASION_LABELS as Record<string, string>
export type Option = { value: string; label: string }
export async function customOccasions(bid: number): Promise<string[]> {
  let list
  try { list = jsonDecode(String((await scalar('select value from settings where business_id = $1 and key = $2 limit 1', [bid, F.CUSTOM_KEY])) ?? '')) } catch { return [] }
  if (!isArr(list)) return []
  const clean: string[] = []
  for (const v of list.values()) { const s = trim(str(v)); if (s !== '' && !clean.includes(s)) clean.push(s) }
  return clean.slice(0, F.CUSTOM_MAX)
}
export const occasionOptions = async (c: Ctx): Promise<Option[]> => [
  ...(F.OCCASIONS as string[]).map((k) => ({ value: k, label: c.t(LABELS[k]) })),
  ...(await customOccasions(c.bid)).map((l) => ({ value: l, label: l })),
]
export const fulfillmentOptions = (c: Ctx): Option[] => [
  { value: F.PICKUP, label: c.t('استلام من المحل') },
  { value: F.DELIVERY, label: c.t('توصيل') },
]
const SPACES = /[ \t\n\v\f\r\u0085\u00a0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/gu
export async function addOccasion(x: Work, c: Ctx, raw: string): Promise<{ value: string; options: Option[] }> {
  const label = trim(raw.replace(SPACES, ' '))
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  const done = async (value: string) => ({ value, options: await occasionOptions(c) })
  for (const [key, builtin] of Object.entries(LABELS)) if (same(label, builtin) || same(label, c.t(builtin)) || same(label, key)) return done(key)
  const list = await customOccasions(c.bid)
  const existing = list.find((l) => same(label, l))
  if (existing !== undefined) return done(existing)
  if (list.length >= F.CUSTOM_MAX) throw new Refused(c.t('بلغت الحدّ الأقصى للمناسبات المضافة (:max) — احذف واحدة قبل الإضافة.', { max: F.CUSTOM_MAX }))
  const value = json([...list, label], { unicode: true })
  const row = await x.one('select * from settings where business_id = $1 and key = $2 limit 1', [c.bid, F.CUSTOM_KEY])
  if (row) await x.update('settings', row, { value })
  else await x.insert('settings', { business_id: c.bid, key: F.CUSTOM_KEY, value })
  return done(label)
}
