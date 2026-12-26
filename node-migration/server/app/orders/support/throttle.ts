/** C8 — ‎throttle:N,1,اسم‎ (ThrottleRequests وRateLimiter) على جدول `cache` نفسِه: عدّادٌ واحد يتقاسمه Laravel وNode */
import { createHash } from 'node:crypto'
import { serialize, unserialize } from '../../console/php_serialize.js'
import { C } from '../../settings/constants.js'
import { db } from '../../t4/env.js'

export const sha1 = (s: string): string => createHash('sha1').update(s).digest('hex')
const now = () => Math.floor(Date.now() / 1000)
const full = (key: string) => C.CACHE_PREFIX + key
/** القيمةُ الباقية، أو null لما انقضى */
async function get(key: string): Promise<number | null> {
  const { rows } = await db.query('select value from cache where key = $1 and expiration > $2', [
    full(key),
    now(),
  ])
  return rows[0] ? Number(unserialize(rows[0].value)) : null
}
/** ‎Cache::add‎: المنقضي يُمحى قبلها (‎get‎ يمحوه) فلا يمنع الإدراج */
async function add(key: string, value: number, seconds: number): Promise<boolean> {
  await db.query('delete from cache where key = $1 and expiration <= $2', [full(key), now()])
  const { rowCount } = await db.query(
    'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict do nothing',
    [full(key), serialize(value), now() + seconds]
  )
  return rowCount === 1
}
async function increment(key: string): Promise<number> {
  const c = await db.connect()
  let hits = 0
  try {
    await c.query('begin')
    const { rows } = await c.query('select value from cache where key = $1 for update', [full(key)])
    if (rows[0]) {
      hits = Number(unserialize(rows[0].value)) + 1
      await c.query('update cache set value = $2 where key = $1', [full(key), serialize(hits)])
    }
    await c.query('commit')
  } catch (e) {
    await c.query('rollback')
    throw e
  } finally {
    c.release()
  }
  return hits
}
export async function hit(key: string, seconds: number): Promise<number> {
  await add(`${key}:timer`, now() + seconds, seconds)
  await add(key, 0, seconds)
  return increment(key)
}
export async function tooMany(key: string, max: number): Promise<boolean> {
  if (((await get(key)) ?? 0) < max) return false
  if ((await get(`${key}:timer`)) !== null) return true
  await db.query('delete from cache where key = $1', [full(key)])
  return false
}
export const availableIn = async (key: string): Promise<number> =>
  Math.max(0, ((await get(`${key}:timer`)) ?? 0) - now())
/** يعدّ الطلبَ ويعيد ما بقي له، أو ثواني الانتظار لمن بلغ حدَّه في دقيقته. الحكمُ لما بلغه العدّ لا لسؤالٍ قبله: دفعةٌ في لحظةٍ لا تتجاوز الحدّ */
export async function throttled(name: string, who: string, max: number): Promise<{ left: number } | { wait: number }> {
  const key = name + sha1(who)
  if (await tooMany(key, max)) return { wait: await availableIn(key) }
  const hits = await hit(key, 60)
  return hits > max ? { wait: await availableIn(key) } : { left: max - hits }
}
