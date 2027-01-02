/**
 * C9 — `throttle:N,M,prefix` كما في Laravel (ThrottleRequests + RateLimiter على متجر cache بقاعدة البيانات) — الحصّةُ واحدةٌ بين النظامين.
 * الدالّةُ `throttle` منسوخةٌ عن t11/throttle.ts ‏(L-T11، فرعٌ لم يدخل القاعدة بعد): تُستبدل باستيرادٍ حين يُدمج. وحولها بابُ القسم.
 */
import { createHash } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { expectsJson } from '../core/validation/http.js'
import { db } from '../t4/env.js'
import { csrfOk, refreshCookies, seenFlash, touchAndAge } from '../t4/session_write.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { localeFor } from '../controllers/t4_controller.js'
import { phpJson } from '../t5/php.js'
import { registeredFromManifest } from '../manifest/registered.js'
import { K } from './constants.js'

const CACHE_PREFIX = K.CACHE_PREFIX as unknown as string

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
  if (!added && hits === 1) await db.query('update cache set expiration = $3 where key = $1 and value = $2', [key, ser(1), now() + decay]) // ولا يُعاد العدّادُ إلى 1 إن زاده غيرُه بينهما
  // دفعةٌ في لحظةٍ واحدة تقرأ كلُّها العدّادَ قبل أن يزيد فتمرّ: الحكمُ للعدّ نفسِه وهو تحت قفل صفّه. (Laravel يمرّر فوق الحدّ بعدد عمّاله وحدَه؛ وعمليّةُ Node واحدةٌ بلا سقف)
  if (hits > maxAttempts) return { limited: true, limit: maxAttempts, retryAfter: Math.max(0, ((await getLive(key + ':timer')) ?? now() + decay) - now()) }
  const used = (await getLive(key)) ?? 0
  return { limited: false, limit: maxAttempts, remaining: Math.max(0, maxAttempts - used) }
}

/** وسيطُ throttle المعلَن للمسار في المانيفست: [العدد، الدقائق، البادئة] */
const limits = new Map<string, [number, number, string] | null>()
export function limitOf(route: string): [number, number, string] | null {
  if (!limits.has(route)) limits.set(route, limitIn(registeredFromManifest().find((r) => r.name === route)?.laravelMiddleware ?? []))
  return limits.get(route)!
}
/** من سلسلة الوسائط نفسِها: المسارُ المقيَّد بمضيفٍ لا يُسجَّل في جدول المسارات فلا يُسأل عنه بالاسم */
export function limitIn(middleware: string[]): [number, number, string] | null {
  const m = middleware.find((x) => x.startsWith('throttle:'))
  const [n, minutes, prefix] = (m ?? '').slice(9).split(',')
  return m ? [Number(n), Number(minutes ?? 1), prefix ?? ''] : null
}
/** ‎ThrottleRequestsException‎: JSON لعميل JSON وإلّا صفحةُ 429 */
export function tooMany(ctx: HttpContext, v: { limit: number; retryAfter: number }, locale: string) {
  const h = { 'X-RateLimit-Limit': v.limit, 'X-RateLimit-Remaining': 0, 'Retry-After': v.retryAfter, 'X-RateLimit-Reset': now() + v.retryAfter }
  for (const [k, x] of Object.entries(h)) ctx.response.header(k, String(x))
  ctx.response.header('Cache-Control', 'no-cache, private')
  const json = expectsJson((n) => ctx.request.header(n))
  return ctx.response.status(429).header('content-type', json ? 'application/json' : 'text/html; charset=utf-8').send(json ? phpJson({ message: 'Too Many Attempts.' }) : (K.TOO_MANY as any)[locale])
}
/** صفحةٌ كاملةٌ رُفضت تبقى «السابقة» في الجلسة كما يكتبها StartSession، فيعود إليها back() */
const visited = (ctx: HttpContext) => (ctx.request.method() === 'GET' && !ctx.request.ajax() ? { url: `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`, route: ctx.route!.name! } : null)
/** الطلبُ يُعدّ مرّةً: سلسلةُ المنصّة تنادي الباب، ومتحكّمُ C16 يناديه قبلها ليسبق ربطَ النموذج — وكان العدُّ مرّتين يُنصّف الحدّ */
const counted = new WeakSet<HttpContext>()
/** يلي auth مباشرةً في أولويّة Laravel: يُحسب المرفوضُ صلاحيّةً أيضًا، ولا يُحسب ضيفٌ ولا رمزُ CSRF خاطئ */
export async function throttled(ctx: HttpContext, next: () => Promise<unknown>): Promise<unknown> {
  const limit = limitOf(ctx.route!.name!)
  if (!limit || counted.has(ctx)) return next()
  counted.add(ctx)
  const { user, session, via, sid, cookies } = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (!user || via === 'remember' || (ctx.request.method() !== 'GET' && !csrfOk(ctx, session))) return next()
  const v = await throttle(Number(user.id), limit[2] || ctx.route!.name!, limit[0], limit[1])
  if (v.limited) {
    // الجلسةُ تُحفظ بعد الرفض أيضًا: يُعمَّر وميضُها وتُجدَّد كعكتاها
    if (sid && (await touchAndAge(sid, seenFlash(session), visited(ctx)))) refreshCookies(ctx, cookies)
    return tooMany(ctx, v, await localeFor(user, session))
  }
  ctx.response.header('X-RateLimit-Limit', String(v.limit)).header('X-RateLimit-Remaining', String(v.remaining))
  return next()
}
