/**
 * T4B — ما يكتبه AdonisJS في جلسة Laravel. كلّ كتابة جملة UPDATE واحدة ذرّيّة على الصفّ:
 *   - last_activity (كما يفعل DatabaseSessionHandler::write في كلّ طلب)
 *   - تعمير الوميض (Store::ageFlashData): مفاتيح _flash.old تُحذف
 *   - وميض جديد يُكتب في حالته «بعد التعمير» (_flash.old) ليُقرأ في الطلب التالي مرّة واحدة
 * الحمولة تُعدَّل داخل PostgreSQL (jsonb) لا بقراءة ثم كتابة من Node، فلا تُفقد كتابةٌ بين طلبين على Node.
 * (Laravel نفسه يقرأ الحمولة أوّل الطلب ويكتبها كاملةً آخره — ذاك السباق قائم فيه ولا يُحلّ من هنا.)
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { appKey, db, K } from './env.js'
import { decryptLaravelCookie, encryptLaravelCookie } from './laravel_cookie.js'
import { revokeSessionTickets } from '../shell/till.js'
import type { LaravelUser } from './session.js'

const now = () => Math.floor(Date.now() / 1000)
const alive = () => now() - K.SESSION_LIFETIME_MIN * 60
const P = "convert_from(decode(payload, 'base64'), 'utf8')::jsonb"
const pack = (expr: string) => `translate(encode(convert_to((${expr})::text, 'utf8'), 'base64'), E'\\n', '')`

/**
 * طلب قراءة/كتابة عاديّ: يحدّث النشاط ويعمّر الوميض. المنتهية لا تُحيا (الشرط داخل الجملة نفسها).
 * previous: يُكتب _previous كما يفعل Laravel في زيارات GET الكاملة (لا XHR) — منه يعود back().
 */
export async function touchAndAge(sid: string, seen: Record<string, unknown> | null, previous: { url: string; route: string } | null = null): Promise<boolean> {
  if (!seen && !previous) {
    const r = await db.query('update sessions set last_activity = $2 where id = $1 and last_activity >= $3', [sid, now(), alive()])
    return r.rowCount === 1
  }
  // ما قرأه هذا الطلبُ وحده يُحذف، وبقيمته التي قرأها: رسالةٌ كتبها طلبٌ آخر بعد القراءة تبقى للطلب التالي (كان كلُّ ما في old لحظةَ الحفظ يُحذف)
  const gone = `array(select g.key from jsonb_each($5::jsonb) g where ${P} -> g.key is null or ${P} -> g.key = g.value)`
  const kept = `(select coalesce(jsonb_agg(k.v), '[]'::jsonb) from jsonb_array_elements_text(coalesce(${P} #> '{_flash,old}', '[]'::jsonb) || coalesce(${P} #> '{_flash,new}', '[]'::jsonb)) k(v) where not (k.v = any(${gone})))`
  const aged = seen ? `jsonb_set(${P} - ${gone}, '{_flash}', jsonb_build_object('old', ${kept}, 'new', '[]'::jsonb))` : P
  const r = await db.query(`update sessions set last_activity = $2, payload = ${pack(`(${aged}) || $4::jsonb`)} where id = $1 and last_activity >= $3`, [
    sid, now(), alive(), JSON.stringify(previous ? { _previous: previous } : {}), ...(seen ? [JSON.stringify(seen)] : []),
  ])
  return r.rowCount === 1
}
/** وميضُ الجلسة كما قرأه الطلبُ أوّلَه (المفتاحُ وقيمتُه)، أو null إن لم يكن فيها وميض */
export function seenFlash(session: Record<string, any> | null | undefined): Record<string, unknown> | null {
  const f = session?._flash ?? {}, old: string[] = f.old ?? []
  return old.length || (f.new ?? []).length ? Object.fromEntries(old.map((k) => [k, session![k] ?? null])) : null
}

/** وميض للطلب التالي (redirect()->with / withErrors). */
export async function flash(sid: string, data: Record<string, unknown>): Promise<void> {
  await db.query(
    `update sessions set last_activity = $2, payload = ${pack(
      `jsonb_set(${P} || $3::jsonb, '{_flash}', jsonb_build_object('old', coalesce(${P} #> '{_flash,old}', '[]'::jsonb) || $4::jsonb, 'new', '[]'::jsonb))`
    )} where id = $1`,
    [sid, now(), JSON.stringify(data), JSON.stringify(Object.keys(data))]
  )
}

const rand = (n: number) => {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let out = ''
  for (const b of randomBytes(n * 2)) { if (b < 248 && out.length < n) out += abc[b % 62] }
  return out.padEnd(n, 'A')
}

function setCookie(ctx: HttpContext, name: string, value: string, httpOnly: boolean) {
  const a = K.SESSION_ATTRS
  const parts = [`${name}=${value}`]
  if (!a.expire_on_close) {
    const age = K.SESSION_LIFETIME_MIN * 60
    parts.push(`expires=${new Date(Date.now() + age * 1000).toUTCString()}`, `Max-Age=${age}`)
  }
  parts.push(`path=${a.path ?? '/'}`)
  if (a.domain) parts.push(`domain=${a.domain}`)
  if (a.secure ?? ctx.request.secure()) parts.push('secure')
  if (httpOnly) parts.push('httponly')
  if (a.same_site) parts.push(`samesite=${a.same_site}`)
  ctx.response.append('Set-Cookie', parts.join('; '))
}

/** تجديد عمر الكعكتين كما يفعل Laravel في كلّ ردّ — بالقيمة الواردة نفسها، لا كعكة جديدة ولا اسم جديد. */
export function refreshCookies(ctx: HttpContext, cookies: Record<string, string>) {
  if (cookies[K.SESSION_COOKIE]) setCookie(ctx, K.SESSION_COOKIE, cookies[K.SESSION_COOKIE], Boolean(K.SESSION_ATTRS.http_only))
  if (cookies['XSRF-TOKEN']) setCookie(ctx, 'XSRF-TOKEN', cookies['XSRF-TOKEN'], false)
}

/** «تذكّرني» بلا جلسة: تُنشأ جلسة Laravel كاملة (صفّ + كعكتان) كما يفعل SessionGuard بعد الدخول بالرمز. */
export async function createSession(ctx: HttpContext, user: LaravelUser | null, flashed: Record<string, unknown> = {}): Promise<{ sid: string; session: Record<string, any> }> {
  const sid = rand(40)
  const session: Record<string, any> = { _token: rand(40), ...flashed, _flash: { old: Object.keys(flashed), new: [] }, ...(user ? { [K.LOGIN_KEY]: Number(user.id) } : {}) }
  await db.query('insert into sessions (id, user_id, ip_address, user_agent, payload, last_activity) values ($1,$2,$3,$4,$5,$6)', [
    sid, user?.id ?? null, ctx.request.ip(), String(ctx.request.header('user-agent') ?? '').slice(0, 500), Buffer.from(JSON.stringify(session)).toString('base64'), now(),
  ])
  setCookie(ctx, K.SESSION_COOKIE, encryptLaravelCookie(K.SESSION_COOKIE, sid, appKey), Boolean(K.SESSION_ATTRS.http_only))
  setCookie(ctx, 'XSRF-TOKEN', encryptLaravelCookie('XSRF-TOKEN', session._token, appKey), false)
  return { sid, session }
}

/** المنع الصلب: Auth::logout() + invalidate() — الصفّ يُحذف ورمز التذكّر يُدوَّر إن وُجد. */
export async function ejectUser(sid: string | null, user: LaravelUser) {
  if (sid) await db.query('delete from sessions where id = $1', [sid])
  if (user.remember_token) await db.query('update users set remember_token = $2 where id = $1', [user.id, rand(60)])
}

/** من يُنهي جلسةَ الممنوع: Node (shared) أم Laravel (‎/session/resume‎) */
export const ENDS_HERE = process.env.T4_SESSION_OWNER === 'shared'
/** يُخرجه، ويقول له السببَ عند باب الدخول (‎withErrors(['email' => …])‎) في جلسة زائرٍ جديدة */
export async function endAtDoor(ctx: HttpContext, sid: string | null, user: LaravelUser, why: string, more: Record<string, unknown> = {}): Promise<void> {
  // كما في كلّ خروج: بيعةٌ في طابور الجهاز لا تُرسل بعدها باسمه
  if (sid) await revokeSessionTickets(sid, 'logout')
  await ejectUser(sid, user)
  await createSession(ctx, null, { errors: { default: { format: ':message', messages: { email: [why] } } }, ...more })
}

/**
 * PreventRequestForgery: ‎Sec-Fetch-Site: same-origin‎ (يكتبها المتصفّح ولا تكتبها صفحةٌ أخرى) تكفي؛ وإلّا tokensMatch — الرمز من _token أو X-CSRF-TOKEN، وإلّا X-XSRF-TOKEN (قيمة الكعكة المعمّاة).
 * يُقارَن برمز جلسة Laravel نفسه بزمنٍ ثابت. لا رمز خاصّ بـAdonisJS ولا كعكة خاصّة به.
 */
export function csrfOk(ctx: HttpContext, session: Record<string, any>): boolean {
  if (ctx.request.header('sec-fetch-site') === 'same-origin') return true
  const expected = session?._token
  if (typeof expected !== 'string' || expected === '') return false
  let token: unknown = ctx.request.input('_token') ?? ctx.request.header('x-csrf-token')
  if (!token && ctx.request.header('x-xsrf-token')) token = decryptLaravelCookie('XSRF-TOKEN', ctx.request.header('x-xsrf-token'), appKey)
  if (typeof token !== 'string') return false
  const a = Buffer.from(expected)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}
