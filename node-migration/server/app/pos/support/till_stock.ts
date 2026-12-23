/** C5 — TillStock: كميّاتُ الصندوق، ويُجاب عمّا تغيّر عن بصماته وحده. ومعه Stock::availabilityResolver */
import { createHash } from 'node:crypto'
import type { Queryable } from '../../settings/business.js'
import { all } from '../../settings/rows.js'
import { db } from '../../t4/env.js'
import { statusAt } from '../../t5/round.js'
import { C } from '../constants.js'
import { hashEquals } from './terminal.js'

const { MAX_BUCKETS, PER_BUCKET, HASH } = C.STOCK
const md5 = (s: string) => createHash('md5').update(s).digest('hex')
export const scope = (bid: number, branchId: number | null) => `${bid}:${branchId ?? 0}`

/** رصيدُ الصنف في الفرع: ما وُزّع على الفروع يُقرأ من رفّ الفرع، وما لم يُوزَّع رصيدُه كلُّه */
export async function availability(bid: number, branchId: number | null, on: Queryable = db, products: number[] = [], lock = false): Promise<(id: number, total: number) => number> {
  if (!branchId) return (_, total) => total
  const rows = await all(
    `select product_id, branch_id, quantity from branch_stocks where business_id = $1${products.length ? ' and product_id = any($2)' : ''}${lock ? ' order by id for update' : ''}`,
    products.length ? [bid, products] : [bid], on
  )
  const here = new Map<number, number>()
  const allocated = new Set<number>()
  for (const r of rows) {
    allocated.add(Number(r.product_id))
    if (Number(r.branch_id) === branchId) here.set(Number(r.product_id), Number(r.quantity))
  }
  return (id, total) => (allocated.has(id) ? (here.get(id) ?? 0) : total)
}
export type Row = { id: number; qty: number; stock_status: string }
export async function rows(bid: number, branchId: number | null): Promise<Row[]> {
  const have = await availability(bid, branchId)
  return (await all('select id, quantity, alert_qty, tracks_stock from products where business_id = $1 and deleted_at is null order by id', [bid])).map((p) => {
    const qty = have(Number(p.id), Number(p.quantity))
    return { id: Number(p.id), qty, stock_status: statusAt(p.tracks_stock ?? true, qty, Number(p.alert_qty ?? 0)) }
  })
}
export function bucketsFor(count: number): number {
  let b = 1
  while (b < MAX_BUCKETS && b * PER_BUCKET < count) b *= 2
  return b
}
export function index(list: Row[]) {
  const b = bucketsFor(list.length)
  const parts = Array.from({ length: b }, () => '')
  const of: Row[][] = Array.from({ length: b }, () => [])
  for (const r of list) { parts[r.id % b] += `${r.id}:${r.qty}:${r.stock_status};`; of[r.id % b].push(r) }
  return { b, h: parts.map((s) => md5(s).slice(0, HASH)), v: md5(`${b}|${parts.join('')}`), of }
}
/** ‎(int) $v‎ لما يرسله الجهاز */
const phpInt = (v: unknown): number => (typeof v === 'boolean' ? Number(v) : typeof v === 'number' ? Math.trunc(v) : typeof v === 'string' ? Math.trunc(Number(/^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(v)?.[0] ?? 0)) : v && typeof v === 'object' ? Number(Object.keys(v).length > 0) : 0)
export function answer(list: Row[], known: Record<string, unknown>, to: string): Record<string, unknown> {
  const x = index(list)
  const head = { v: x.v, b: x.b, scope: to }
  const theirs = typeof known.v === 'string' ? known.v : null
  if (theirs !== null && hashEquals(x.v, theirs)) return { ...head, same: true }
  const full = { ...head, full: true, h: x.h.join(''), products: list }
  const h = known.h
  if (theirs === null || phpInt(known.b) !== x.b || typeof h !== 'string' || Buffer.byteLength(h) !== x.b * HASH || /[^0-9a-f]/.test(h)) return full
  const changed = x.h.map((_, i) => i).filter((i) => h.slice(i * HASH, (i + 1) * HASH) !== x.h[i])
  if (!changed.length) return full
  return { ...head, base: theirs, buckets: changed.map((i) => [i, x.h[i]]), products: changed.flatMap((i) => x.of[i]).sort((a, z) => a.id - z.id) }
}
