/** T11 — واتساب: الإشعارات (webhooks) وصندوق المحادثات. المنقول والمؤجَّل وسببُ كلّ 501 مسجَّلان في reports/T11-routes.md */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K } from '../t4/env.js'
import { RAW } from '#middleware/t11_raw_body_middleware'
import { appSecret, apply, bodyOf, classify, verifySignature, verifyToken } from '../t11/webhook.js'
import { decryptString, hashEquals, NotPorted, phpQuery } from '../t11/php.js'

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`

/** ترويسات مجموعة web التي تظهر على كلّ ردّ (SecurityHeaders + HandleInertiaRequests + Cache-Control الافتراضيّ) — بلا الكعكات: الجلسة يملكها Laravel (T4C) */
function out(ctx: HttpContext, status: number, body: string, ctype: string) {
  return ctx.response
    .status(status)
    .header('Cache-Control', 'no-cache, private')
    .header('Vary', 'X-Inertia')
    .header('X-Content-Type-Options', 'nosniff')
    .header('X-Frame-Options', 'SAMEORIGIN')
    .header('Referrer-Policy', 'strict-origin-when-cross-origin')
    .header('Content-Type', ctype)
    .send(body)
}
const empty = (ctx: HttpContext, status: number) => out(ctx, status, '', 'text/html; charset=utf-8')
const json = (ctx: HttpContext, status: number, body: object) => out(ctx, status, JSON.stringify(body), 'application/json')
const notPorted = (ctx: HttpContext, why: string) => ctx.response.status(501).header('X-T11-Not-Ported', encodeURIComponent(why)).send('T11: not ported — ' + why)

const rawQuery = (ctx: HttpContext) => { const u = ctx.request.url(true); return u.includes('?') ? u.slice(u.indexOf('?') + 1) : '' }

/** Hub::verify — المصافحة. الرمز المضبوط في الإعداد؛ غيابه رفضٌ لا قبول */
function handshake(ctx: HttpContext, token: string, onOk?: () => Promise<void>) {
  const q = phpQuery(rawQuery(ctx))
  const mode = q.get('hub_mode')
  if (token === '' || mode !== 'subscribe') return Promise.resolve(empty(ctx, 403))
  const given = q.get('hub_verify_token')
  if (given !== null && typeof given === 'object') return Promise.resolve(notPorted(ctx, 'hub_verify_token as array (PHP: Array to string conversion ⇒ 500)'))
  if (!hashEquals(token, given ?? '')) return Promise.resolve(empty(ctx, 403))
  const ch = q.get('hub_challenge')
  if (ch !== null && typeof ch === 'object') return Promise.resolve(notPorted(ctx, 'hub_challenge as array (PHP: Array to string conversion ⇒ 500)'))
  return (async () => { if (onOk) await onOk(); return out(ctx, 200, ch ?? '', 'text/plain; charset=utf-8') })()
}

const ownConnection = async (key: string) => (await db.query("select * from whatsapp_connections where webhook_key = $1 and link_type = 'own_app' order by id limit 1", [key])).rows[0] ?? null

export default class T11Controller {
  /** GET /webhooks/whatsapp */
  async verify(ctx: HttpContext) {
    return handshake(ctx, verifyToken())
  }

  /** GET /webhooks/whatsapp/m/:key */
  async verifyOwn(ctx: HttpContext) {
    const c = await ownConnection(ctx.params.key)
    if (c === null) return empty(ctx, 404)
    const token = decryptString(c.webhook_verify_token) ?? ''
    return handshake(ctx, token, async () => { await db.query(`update whatsapp_connections set webhook_verified_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [c.id]) })
  }

  /** POST /webhooks/whatsapp */
  async handle(ctx: HttpContext) {
    return deliver(ctx, null)
  }

  /** POST /webhooks/whatsapp/m/:key */
  async handleOwn(ctx: HttpContext) {
    const c = await ownConnection(ctx.params.key)
    if (c === null) return json(ctx, 404, { ok: false })
    const secret = c.app_secret ? decryptString(c.app_secret) ?? '' : ''
    return deliver(ctx, c, secret)
  }
}

async function deliver(ctx: HttpContext, pinned: Record<string, any> | null, secret?: string) {
  const raw = (ctx as any)[RAW] as { body: Buffer; contentType: string } | undefined
  if (!raw) return notPorted(ctx, 'raw body unavailable')
  const sig = ctx.request.header('x-hub-signature-256')
  if (!verifySignature(sig, raw.body, secret ?? appSecret())) return json(ctx, 403, { ok: false })
  try {
    const payload = bodyOf(raw, rawQuery(ctx))
    const plan = await classify(payload, pinned)
    await apply(plan)
  } catch (e) {
    if (e instanceof NotPorted) return notPorted(ctx, e.message)
    throw e
  }
  return json(ctx, 200, { ok: true })
}
