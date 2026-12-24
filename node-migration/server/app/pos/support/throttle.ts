/** C5 — ‎throttle:max,1,prefix‎ على عدّاد Laravel نفسه (RateLimiter فوق جدول cache): النظامان يعدّان في صفٍّ واحد */
import { createHash } from 'node:crypto'
import type { Queryable } from '../../settings/business.js'
import { C } from '../../settings/constants.js'

const DECAY = 60
const keyOf = (prefix: string, userId: number) => C.CACHE_PREFIX + prefix + createHash('sha1').update(String(userId)).digest('hex')
const secs = () => Math.floor(Date.now() / 1000)
const intOf = (v: string | undefined): number => Number(/^i:(-?\d+);$/.exec(v ?? '')?.[1] ?? 0)
const live = async (db: Queryable, key: string): Promise<string | undefined> =>
  (await db.query('select value from cache where key = $1 and expiration > $2', [key, secs()])).rows[0]?.value
/** ‎Cache::add‎ — يكتب إن غاب أو انقضى */
const add = async (db: Queryable, key: string, value: number): Promise<boolean> =>
  Boolean((await db.query(
    'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration where cache.expiration <= $4',
    [key, `i:${value};`, secs() + DECAY, secs()]
  )).rowCount)

/** ما بقي من الثواني إن بلغ السقف، أو null */
export async function tooMany(db: Queryable, prefix: string, userId: number, max: number): Promise<number | null> {
  const key = keyOf(prefix, userId)
  if (intOf(await live(db, key)) < max) return null
  const timer = await live(db, key + ':timer')
  if (timer !== undefined) return Math.max(0, intOf(timer) - secs())
  await db.query('delete from cache where key = $1', [key])
  return null
}
/** يعدّ الطلب ويعيد العدد */
export async function hit(db: Queryable, prefix: string, userId: number): Promise<number> {
  const key = keyOf(prefix, userId)
  await add(db, key + ':timer', secs() + DECAY)
  const added = await add(db, key, 0)
  const { rows } = await db.query("update cache set value = 'i:' || (substring(value from 'i:(-?[0-9]+);')::bigint + 1) || ';' where key = $1 returning value", [key])
  const hits = intOf(rows[0]?.value)
  if (!added && hits === 1)
    await db.query('insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration', [key, 'i:1;', secs() + DECAY])
  return hits
}
