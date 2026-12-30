/**
 * جلسة Laravel (driver=database) تُقرأ كما هي — بلا كتابة.
 * الحمولة: base64(json) لأنّ config/session.php في أبعاد يضبط serialization=json (لا تسلسل PHP). مفتاح الدخول: login_web_<sha1(SessionGuard)>.
 * المنتهية (last_activity أقدم من lifetime) تُعامل كغير موجودة، كما في DatabaseSessionHandler::read.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { timingSafeEqual } from 'node:crypto'
import { appKey, db, K } from './env.js'
import { decryptLaravelCookie, parseCookies } from './laravel_cookie.js'

export type LaravelUser = Record<string, any>
export interface Resolved {
  user: LaravelUser | null
  via: 'session' | 'remember' | null
  session: Record<string, any>
  reason: string
  /** معرّف صفّ الجلسة حين تُقبل — يلزم للكتابة (T4B) */
  sid: string | null
  cookies: Record<string, string>
}

async function userById(id: unknown): Promise<LaravelUser | null> {
  if (!/^\d+$/.test(String(id))) return null
  // Eloquent + SoftDeletes: المحذوف لا يُجلب
  const r = await db.query('select u.*, (select a.features from subscription_agreements a where a.business_id = u.business_id limit 1) as agreement_features from users u where u.id = $1 and u.deleted_at is null', [id])
  return r.rows[0] ?? null
}

/** أوّلُ جوابٍ عن «من الطالب؟» في هذا الطلب: يقرؤه وسيطُ الزائر بعد الحارس (guest_middleware) */
export const whoAsked = new AsyncLocalStorage<{ user?: boolean }>()
export async function resolveLaravelAuth(cookieHeader: string | undefined): Promise<Resolved> {
  const r = await resolveAuth(cookieHeader), asked = whoAsked.getStore()
  if (asked) asked.user ??= r.user !== null
  return r
}
async function resolveAuth(cookieHeader: string | undefined): Promise<Resolved> {
  const cookies = parseCookies(cookieHeader)
  let session: Record<string, any> = {}
  let reason = 'no_session_cookie'

  const sid = decryptLaravelCookie(K.SESSION_COOKIE, cookies[K.SESSION_COOKIE], appKey)
  if (sid !== null) {
    reason = 'bad_session_id'
    if (/^[A-Za-z0-9]{40}$/.test(sid)) {
      const r = await db.query('select payload, last_activity from sessions where id = $1', [sid])
      const row = r.rows[0]
      reason = 'session_not_found'
      if (row) {
        reason = 'session_expired'
        if (Number(row.last_activity) + K.SESSION_LIFETIME_MIN * 60 >= Math.floor(Date.now() / 1000)) {
          try {
            const parsed = JSON.parse(Buffer.from(row.payload, 'base64').toString('utf8'))
            if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
            session = parsed as Record<string, any>
            reason = 'session_without_login'
          } catch {
            reason = 'payload_unreadable'
          }
          const id = session?.[K.LOGIN_KEY]
          if (id !== undefined && id !== null) {
            const user = await userById(id)
            if (user) return { user, via: 'session', session, reason: 'ok', sid, cookies }
            reason = 'user_not_found'
          }
        }
      }
    }
  } else if (cookies[K.SESSION_COOKIE]) {
    reason = 'session_cookie_rejected'
  }

  // «تذكّرني»: id|token|hash — يُقبل بمطابقة remember_token بزمنٍ ثابت (EloquentUserProvider::retrieveByToken)
  const recaller = decryptLaravelCookie(K.REMEMBER_COOKIE, cookies[K.REMEMBER_COOKIE], appKey)
  if (recaller !== null && recaller.includes('|')) {
    const parts = recaller.split('|')
    if (parts.length >= 3 && parts[0] !== '' && parts[1] !== '') {
      const user = await userById(parts[0])
      const stored = user?.remember_token
      if (user && typeof stored === 'string' && stored !== '') {
        const a = Buffer.from(stored)
        const b = Buffer.from(parts[1])
        if (a.length === b.length && timingSafeEqual(a, b)) return { user, via: 'remember', session, reason: 'ok_remember', sid: null, cookies }
      }
      reason += '+remember_rejected'
    }
  }
  // جلسة ضيف صالحة (بلا دخول) تبقى معرّفةً: رمز CSRF فيها يحرس طلبات الكتابة قبل المصادقة كما في Laravel
  const guestSid = reason.startsWith('session_without_login') ? sid : null
  return { user: null, via: null, session, reason, sid: guestSid, cookies }
}
