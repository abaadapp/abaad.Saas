/** C15 — ‎throttle:max,1,prefix‎ لزائر الروابط العامّة على عدّاد Laravel نفسه (جدول cache): النظامان يعدّان في صفٍّ واحد */
import { createHash } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { abortPage } from '../t12/guard.js'
import { db } from '../t4/env.js'
import { C } from '../settings/constants.js'

const secs = () => Math.floor(Date.now() / 1000)
const put = 'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration'
const val = async (k: string) => {
  const r = (await db.query('select value from cache where key = $1 and expiration > $2', [k, secs()])).rows[0]
  return r ? Number(/^i:(-?\d+);$/.exec(r.value)?.[1] ?? 0) : null
}
const add = async (k: string, v: number) => ((await db.query(`${put} where cache.expiration <= $4`, [k, `i:${v};`, secs() + 60, secs()])).rowCount ?? 0) > 0
/** ‎true‎ إن رُدّ الطلب بـ429 */
export async function throttled(http: HttpContext, userId: unknown, max: number, prefix: string): Promise<boolean> {
  const over = await exceeded(http, userId, max, prefix)
  if (over) abortPage(http, 429)
  return over
}
/** يعدّ ويكتب ترويساتِ العدّاد، و‎true‎ إن بُلغ الحدّ. التوقيع: رقمُ المستخدم، أو ‎النطاق|العنوان‎ للزائر */
export async function exceeded(http: HttpContext, userId: unknown, max: number, prefix: string, domain = ''): Promise<boolean> {
  const who = userId ? String(userId) : `${domain}|${http.request.ip()}`
  const key = C.CACHE_PREFIX + prefix + createHash('sha1').update(who).digest('hex')
  const head = (left: number) => http.response.header('X-RateLimit-Limit', String(max)).header('X-RateLimit-Remaining', String(Math.max(0, left)))
  if (((await val(key)) ?? 0) >= max) {
    const until = await val(`${key}:timer`)
    if (until !== null) {
      head(0).header('Retry-After', String(Math.max(0, until - secs()))).header('X-RateLimit-Reset', String(Math.max(until, secs())))
      return true
    }
    await db.query('delete from cache where key = $1', [key])
  }
  await add(`${key}:timer`, secs() + 60)
  const added = await add(key, 0)
  const { rows } = await db.query("update cache set value = 'i:' || (substring(value from 'i:(-?[0-9]+);')::bigint + 1) || ';' where key = $1 returning value", [key])
  const hits = Number(/\d+/.exec(rows[0]?.value ?? '')?.[0] ?? 1)
  if (!added && hits === 1) await db.query("update cache set expiration = $2 where key = $1 and value = 'i:1;'", [key, secs() + 60])
  // دفعةٌ في لحظةٍ واحدة قرأت كلُّها العدّادَ قبل أن يزيد: الحكمُ لما بلغه العدّ
  if (hits > max) {
    const until = (await val(`${key}:timer`)) ?? secs() + 60
    head(0).header('Retry-After', String(Math.max(0, until - secs()))).header('X-RateLimit-Reset', String(until))
    return true
  }
  head(max - hits)
  return false
}
