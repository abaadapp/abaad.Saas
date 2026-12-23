/** C10 — ‎Illuminate\Cache\RateLimiter‎ فوق مخزن الكاش في القاعدة (جدول `cache`): العدّادُ نفسُه الذي يعدّه Laravel، فلا يبدأ المُحاوِل من جديد عند النظام الآخر */
import { rowCount, scalar, transaction } from '../settings/rows.js'
import { C } from '../settings/constants.js'
import { db } from '../t4/env.js'
import { S } from './constants.js'

const now = () => Math.floor(Date.now() / 1000)
const entities = S.HTML_ENTITIES as Record<string, string>
/** ‎preg_replace('/&([a-z])[a-z]+;/i', '$1', htmlentities($key))‎ */
export const cleanKey = (key: string): string =>
  [...key]
    .map((c) => entities[c] ?? c)
    .join('')
    .replace(/&([a-z])[a-z]+;/gi, '$1')

// ───── مخزن الكاش ─────
const prefixed = (key: string) => C.CACHE_PREFIX + key
export async function cacheGet(key: string): Promise<string | null> {
  const value = await scalar('select value from cache where key = $1 and expiration > $2', [
    prefixed(key),
    now(),
  ])
  if (value === null)
    await db.query('delete from cache where key = any($1) and expiration <= $2', [
      [prefixed(key), prefixed(`illuminate:cache:flexible:created:${key}`)],
      now(),
    ])
  return value
}
export const cacheInt = async (key: string): Promise<number | null> => {
  const m = /^i:(-?\d+);$/.exec((await cacheGet(key)) ?? '')
  return m ? Number(m[1]) : null
}
export async function cachePut(key: string, value: string, seconds: number): Promise<void> {
  await db.query(
    'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration',
    [prefixed(key), value, now() + seconds]
  )
}
export async function cacheAdd(key: string, value: string, seconds: number): Promise<boolean> {
  if ((await cacheGet(key)) !== null) return false
  const n = await rowCount(
    'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict do nothing',
    [prefixed(key), value, now() + seconds]
  )
  return n > 0
}
export async function cacheForget(key: string): Promise<void> {
  await db.query('delete from cache where key = any($1)', [
    [prefixed(key), prefixed(`illuminate:cache:flexible:created:${key}`)],
  ])
}
const increment = (key: string): Promise<number> =>
  transaction(async (tx) => {
    const { rows } = await tx.query('select value from cache where key = $1 for update', [
      prefixed(key),
    ])
    const m = /^i:(-?\d+);$/.exec(rows[0]?.value ?? '')
    if (!m) return 0
    const n = Number(m[1]) + 1
    await tx.query('update cache set value = $2 where key = $1', [prefixed(key), `i:${n};`])
    return n
  })

// ───── الحدّ ─────
export async function hit(rawKey: string, seconds: number): Promise<number> {
  const key = cleanKey(rawKey)
  await cacheAdd(`${key}:timer`, `i:${now() + seconds};`, seconds)
  const added = await cacheAdd(key, 'i:0;', seconds)
  const hits = await increment(key)
  if (!added && hits === 1) await cachePut(key, 'i:1;', seconds)
  return hits
}
export const attempts = async (rawKey: string): Promise<number> =>
  (await cacheInt(cleanKey(rawKey))) ?? 0
export async function tooMany(rawKey: string, max: number): Promise<boolean> {
  if ((await attempts(rawKey)) < max) return false
  const key = cleanKey(rawKey)
  if ((await cacheGet(`${key}:timer`)) !== null) return true
  await cacheForget(key)
  return false
}
export async function clear(rawKey: string): Promise<void> {
  const key = cleanKey(rawKey)
  await cacheForget(key)
  await cacheForget(`${key}:timer`)
}
export const availableIn = async (rawKey: string): Promise<number> =>
  Math.max(0, ((await cacheInt(`${cleanKey(rawKey)}:timer`)) ?? 0) - now())
