/**
 * T11 — `throttle:N,M,prefix` كما في Laravel (ThrottleRequests + RateLimiter على متجر cache بقاعدة البيانات).
 * المفتاح والقيمة والانتهاء بالصيغة نفسها (`i:N;` ومؤقّت `:timer`) فتُقاسم النظامان الحصّةَ نفسها: مستخدمٌ يتناوب بينهما لا يضاعف سقفه.
 * مثبَت بالمقارنة (t11/run.mjs مجموعة R) — لا عدّاد خاصّ بـNode.
 */
import { createHash } from 'node:crypto'
import { db } from '../t4/env.js'
import { CACHE_PREFIX } from './webhook.js'

const ser = (n: number) => `i:${n};`
const unser = (v: string) => Number(/^i:(-?\d+);$/.exec(v)?.[1] ?? v)
const now = () => Math.floor(Date.now() / 1000)

async function getLive(key: string): Promise<number | null> {
  await db.query('delete from cache where key = $1 and expiration <= $2', [key, now()])
  const r = (await db.query('select value from cache where key = $1', [key])).rows[0]
  return r ? unser(r.value) : null
}

export type Verdict = { limited: false; limit: number; remaining: number } | { limited: true; limit: number; retryAfter: number }

/** يطبّق الوسيط: يفحص ثمّ يضرب (hit) ثمّ يحسب المتبقّي. المستخدم المصادَق: sha1(معرّفه) */
export async function throttle(signatureSource: number | string, prefix: string, maxAttempts: number, decayMinutes: number): Promise<Verdict> {
  const key = CACHE_PREFIX + prefix + createHash('sha1').update(String(signatureSource)).digest('hex')
  const decay = decayMinutes * 60
  const attempts = (await getLive(key)) ?? 0
  if (attempts >= maxAttempts) {
    const timer = await getLive(key + ':timer')
    if (timer !== null) return { limited: true, limit: maxAttempts, retryAfter: Math.max(0, timer - now()) }
    await db.query('delete from cache where key = $1', [key])
  }
  // RateLimiter::hit → Cache::add(timer): get() يحذف المنتهي أوّلًا
  await getLive(key + ':timer')
  await db.query('insert into cache (key, value, expiration) values ($1,$2,$3) on conflict do nothing', [key + ':timer', ser(now() + decay), now() + decay])
  const added = ((await db.query('insert into cache (key, value, expiration) values ($1,$2,$3) on conflict do nothing', [key, ser(0), now() + decay])).rowCount ?? 0) > 0
  const c = await db.connect()
  let hits = 0
  try {
    await c.query('begin')
    const row = (await c.query('select value from cache where key = $1 for update', [key])).rows[0]
    if (row) { hits = unser(row.value) + 1; await c.query('update cache set value = $2 where key = $1', [key, ser(hits)]) }
    await c.query('commit')
  } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
  if (!added && hits === 1) await db.query('update cache set value = $2, expiration = $3 where key = $1', [key, ser(1), now() + decay])
  const used = (await getLive(key)) ?? 0
  return { limited: false, limit: maxAttempts, remaining: Math.max(0, maxAttempts - used) }
}
