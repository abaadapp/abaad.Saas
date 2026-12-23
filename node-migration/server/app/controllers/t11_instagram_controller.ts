/**
 * T11 — إشعارات إنستقرام (Laravel: App\Http\Controllers\Instagram\WebhookController + App\Support\InstagramWebhooks).
 * المنقول: التحقّق GET، وفحص توقيع POST، وحالات «لا وصلة لهذا الحساب» (لا كتابة)، وإلغاء الإذن/طلب الحذف لمعرّفٍ لا وصلة له، وصفحة الحال.
 * 501: وجود وصلة إنستقرام مطابقة (تخزين الأحداث وطابور AnswerInstagramEvent وحذف الوصلة) — لا وصلات في هذا المرجع ولا اتّصال بـMeta.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { createHmac, randomInt } from 'node:crypto'
import { db, K, laravelEnv } from '../t4/env.js'
import { RAW } from '#middleware/t11_raw_body_middleware'
import { appSecret } from '../t11/webhook.js'
import { hashEquals, NotPorted, phpQuery } from '../t11/php.js'
import { throttle } from '../t11/throttle.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { localeFor } from './t4_controller.js'
import { tr } from '../t5/lang.js'

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
function out(ctx: HttpContext, status: number, body: string, ctype: string) {
  return ctx.response.status(status).header('Cache-Control', 'no-cache, private').header('Vary', 'X-Inertia').header('X-Content-Type-Options', 'nosniff')
    .header('X-Frame-Options', 'SAMEORIGIN').header('Referrer-Policy', 'strict-origin-when-cross-origin').header('Content-Type', ctype).send(body)
}
const empty = (ctx: HttpContext, status: number) => out(ctx, status, '', 'text/html; charset=utf-8')
const json = (ctx: HttpContext, status: number, body: object) => out(ctx, status, JSON.stringify(body), 'application/json')
const notPorted = (ctx: HttpContext, why: string) => ctx.response.status(501).header('X-T11-Not-Ported', encodeURIComponent(why)).send('T11: not ported — ' + why)
const rawQuery = (ctx: HttpContext) => { const u = ctx.request.url(true); return u.includes('?') ? u.slice(u.indexOf('?') + 1) : '' }

/** InstagramPlatform::verifyToken — مشتقٌّ من APP_KEY كما هو في config('app.key') (بالبادئة base64:) */
const verifyToken = () => createHmac('sha256', laravelEnv('APP_KEY')).update('instagram-webhook-verify').digest('hex').slice(0, 40)
const secrets = () => [appSecret()].filter((s) => s !== '')

function signatureValid(header: string | undefined, raw: Buffer): boolean {
  if (typeof header !== 'string' || !header.startsWith('sha256=')) return false
  const given = header.slice(7)
  return secrets().some((s) => hashEquals(createHmac('sha256', s).update(raw).digest('hex'), given))
}
const b64url = (v: string): Buffer | null => {
  const x = v.replace(/-/g, '+').replace(/_/g, '/'); const padded = x.padEnd(Math.ceil(x.length / 4) * 4, '=')
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) return null // base64_decode(strict) يرفض ما خرج عن الأبجديّة
  return Buffer.from(padded, 'base64')
}
function signedRequest(signed: unknown): Record<string, unknown> | null {
  if (typeof signed !== 'string' || signed.split('.').length !== 2) return null
  const i = signed.indexOf('.'); const sig = signed.slice(0, i), payload = signed.slice(i + 1)
  const dec = b64url(sig)
  if (!dec || dec.length === 0) return null
  for (const s of secrets()) {
    const want = createHmac('sha256', s).update(payload).digest()
    if (want.length === dec.length && hashEquals(want.toString('hex'), dec.toString('hex'))) {
      const body = b64url(payload); let data: any
      try { data = body ? JSON.parse(body.toString('utf8')) : null } catch { data = null }
      return data && typeof data === 'object' && !Array.isArray(data) && String(data.algorithm ?? '').toUpperCase() === 'HMAC-SHA256' ? data : null
    }
  }
  return null
}
/** الإدخال `signed_request` من نموذج أو JSON (Request::input) بعد TrimStrings */
function inputOf(ctx: HttpContext): { signed: unknown } {
  const raw = (ctx as any)[RAW] as { body: Buffer; contentType: string } | undefined
  if (!raw) throw new NotPorted('raw body unavailable')
  const ct = raw.contentType.split(';')[0].trim().toLowerCase()
  const trim = (s: string) => s.replace(/^[\s\uFEFF\u200B\u200E]+|[\s\uFEFF\u200B\u200E]+$/gu, '')
  if (ct === 'application/x-www-form-urlencoded' || ct === '') {
    const v = phpQuery(raw.body.toString('utf8')).get('signed_request')
    return { signed: v === undefined || v === null ? null : typeof v === 'object' ? [] : v }
  }
  if (ct === 'application/json') {
    let o: any; try { o = JSON.parse(raw.body.toString('utf8')) } catch { throw new NotPorted('invalid JSON body (Laravel: empty input bag)') }
    const v = o && typeof o === 'object' ? o.signed_request : undefined
    return { signed: typeof v === 'string' ? (trim(v) === '' ? null : trim(v)) : v === undefined ? null : v }
  }
  throw new NotPorted('content-type ' + ct)
}
const hasConnection = async (id: string) => id !== '' && (await db.query('select 1 from instagram_connections where ig_scoped_id = $1 or ig_user_id = $1 limit 1', [id])).rowCount! > 0

async function limited(ctx: HttpContext) {
  const v = await throttle(`|${ctx.request.ip().replace(/^::ffff:/, '')}`, 'instagram-meta', 30, 1)
  if (!v.limited) return false
  const reset = Math.floor(Date.now() / 1000) + v.retryAfter
  ctx.response.header('Retry-After', String(v.retryAfter)).header('X-RateLimit-Limit', String(v.limit)).header('X-RateLimit-Remaining', '0').header('X-RateLimit-Reset', String(reset))
  out(ctx, 429, 'Too Many Attempts.', 'text/html; charset=utf-8')
  return true
}

export default class T11InstagramController {
  async verify(ctx: HttpContext) {
    const q = phpQuery(rawQuery(ctx))
    const mode = q.get('hub_mode'), tok = q.get('hub_verify_token'), ch = q.get('hub_challenge')
    if ([mode, tok, ch].some((x) => x !== undefined && x !== null && typeof x === 'object')) return notPorted(ctx, 'bracketed hub_* keys (PHP array handling)')
    const ok = mode === 'subscribe' && hashEquals(verifyToken(), (tok as string | null) ?? '')
    return ok ? out(ctx, 200, (ch as string | null) ?? '', 'text/plain; charset=utf-8') : empty(ctx, 403)
  }

  async handle(ctx: HttpContext) {
    const raw = (ctx as any)[RAW] as { body: Buffer } | undefined
    if (!raw) return notPorted(ctx, 'raw body unavailable')
    if (!signatureValid(ctx.request.header('x-hub-signature-256'), raw.body)) return empty(ctx, 403)
    let payload: any
    try { payload = JSON.parse(raw.body.toString('utf8')) } catch { payload = null }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.object !== 'instagram') return empty(ctx, 200)
    // InstagramWebhooks::store — يكتب فقط حين تطابق مدخلةٌ وصلة؛ هنا نتحقّق من غيابها كلّها قبل أيّ كتابة
    const entries: any[] = Array.isArray(payload.entry) ? payload.entry : payload.entry && typeof payload.entry === 'object' ? [payload.entry] : []
    for (const e of entries) {
      const id = e && typeof e === 'object' ? String(e.id ?? '') : ''
      if (id !== '' && (await db.query('select 1 from instagram_connections where ig_user_id = $1 limit 1', [id])).rowCount) return notPorted(ctx, 'instagram event for a linked account (InstagramEvent store + AnswerInstagramEvent queue job)')
      const first = Array.isArray(e?.messaging) ? e.messaging[0] : null
      const to = String(first?.recipient?.id ?? '')
      if (!e?.changes && !e?.field && first?.postback && to !== '' && id === String(first?.sender?.id ?? '') && (await db.query('select 1 from instagram_connections where ig_user_id = $1 limit 1', [to])).rowCount) return notPorted(ctx, 'instagram postback for a linked account')
    }
    return empty(ctx, 200)
  }

  async deauthorize(ctx: HttpContext) {
    if (await limited(ctx)) return
    let inp; try { inp = inputOf(ctx) } catch (e) { if (e instanceof NotPorted) return notPorted(ctx, e.message); throw e }
    const data = signedRequest(inp.signed)
    if (data === null) return json(ctx, 400, { error: 'invalid signed_request' })
    if (await hasConnection(String(data.user_id ?? ''))) return notPorted(ctx, 'deauthorize of a linked Instagram account (InstagramLink::revoke)')
    return json(ctx, 200, { ok: true })
  }

  async deletion(ctx: HttpContext) {
    if (await limited(ctx)) return
    let inp; try { inp = inputOf(ctx) } catch (e) { if (e instanceof NotPorted) return notPorted(ctx, e.message); throw e }
    const data = signedRequest(inp.signed)
    if (data === null) return json(ctx, 400, { error: 'invalid signed_request' })
    const uid = String(data.user_id ?? '')
    if (await hasConnection(uid)) return notPorted(ctx, 'data deletion of a linked Instagram account (connection/events/automation-runs delete + Activity)')
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    const code = Array.from({ length: 12 }, () => A[randomInt(A.length)]).join('')
    await db.query(`insert into instagram_data_deletions (confirmation_code, meta_user_id, business_id, status, completed_at, created_at, updated_at) values ($1, $2, null, 'completed', ${STAMP}, ${STAMP}, ${STAMP})`, [code, uid.slice(0, 64)])
    const base = `${ctx.request.protocol()}://${ctx.request.host()}`
    return json(ctx, 200, { url: `${base}/instagram/deletion/${code}`, confirmation_code: code })
  }

  async status(ctx: HttpContext) {
    if (await limited(ctx)) return
    const row = (await db.query('select * from instagram_data_deletions where confirmation_code = $1 limit 1', [ctx.params.code])).rows[0]
    if (!row) return empty(ctx, 404) // صفحة 404 الإطاريّة: الحالة والترويسات تُقارَن، وجسم HTML الخطأ لا
    // resources/views/instagram/deletion.blade.php — {{ }} تُهرَّب بـe() واللغة كما يضبطها SetLocale (جلسة ثمّ مستخدم ثمّ إعداد المنصّة)
    const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
    const locale = await localeFor(auth.user ?? null, auth.session ?? {})
    const e = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')
    const t = (k: string) => e(tr(locale, k))
    const done = row.status === 'completed'
    const when = row.completed_at ? e((await db.query("select to_char(completed_at, 'YYYY-MM-DD HH24:MI') as v from instagram_data_deletions where id = $1", [row.id])).rows[0].v) : ''
    const body = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>${t('حال طلب حذف البيانات')}</title>
    <style>
        body { margin: 0; background: #f7f7f5; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; }
        main { max-width: 520px; margin: 48px auto; padding: 24px 16px; }
        .card { background: #fff; border: 1px solid #e8e8e8; border-radius: 14px; padding: 24px; }
        h1 { font-size: 18px; margin: 0 0 12px; }
        p { font-size: 14px; line-height: 1.7; color: #4b4b4b; margin: 0 0 8px; }
        code { direction: ltr; display: inline-block; background: #f3f4f6; padding: 2px 8px; border-radius: 6px; }
    </style>
</head>
<body>
<main>
    <div class="card">
        <h1>${t('حال طلب حذف البيانات')}</h1>
        <p>${t('رمز التأكيد')}: <code>${e(String(row.confirmation_code))}</code></p>
        ${done ? `            <p>${t('اكتمل الحذف: لم تعد أبعاد تحتفظ برمز دخول حسابك في إنستقرام ولا بإشعاراته.')}</p>
            <p>${t('تاريخ الإتمام')}: ${when}</p>
        ` : `            <p>${t('وصل طلبك ويُعالج الآن.')}</p>
        `}    </div>
</main>
</body>
</html>
`
    return out(ctx, 200, body, 'text/html; charset=utf-8')
  }
}
