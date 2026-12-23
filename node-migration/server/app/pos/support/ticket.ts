/** C5 — TillTicket: من باع البيعةَ التي وصلت بعد انقطاع. الرمزُ والتوقيعُ وصفُّه كما يكتبها Laravel، فتقبل كلٌّ منهما تذكرةَ الأخرى */
import { createHmac } from 'node:crypto'
import { NOW } from '../../settings/activity.js'
import type { Queryable } from '../../settings/business.js'
import { first, scalar } from '../../settings/rows.js'
import { appKeyRaw, db, K } from '../../t4/env.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import * as Cashier from './cashier.js'
import { json } from './json.js'
import { hashEquals, newToken } from './terminal.js'

const T = C.TICKET
const key = createHmac('sha256', appKeyRaw).update('abaad-till-ticket').digest()
const b64 = (b: Buffer) => b.toString('base64url')
export const sessionHash = (sid: string) => createHmac('sha256', key).update(sid).digest('hex')
const mac = (body: string) => b64(createHmac('sha256', key).update('v1.' + body).digest())
const epoch = (col: string) => `extract(epoch from ${col} at time zone '${K.APP_TZ}')::bigint::int`
const COLS = `id, business_id, user_id, cashier_id, branch_id, pos_device_id, session_hash, nonce, revoked_at is not null as revoked, ${epoch('revoked_at')} as revoked_ts, ${epoch('issued_at')} as iat, ${epoch('expires_at')} as exp`
const intOr = (v: unknown) => (v === null || v === undefined ? null : Number(v))

export function sign(claims: Record<string, unknown>): string {
  const body = b64(Buffer.from(json(claims, { slashes: true })))
  return `v1.${body}.${mac(body)}`
}
export type Claims = Record<string, any>
/** base64_decode المتساهلة: تتخطّى ما ليس من أبجديّتها */
const loose = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, ''), 'base64').toString('utf8')
export function open(token: string): Claims | null {
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== 'v1' || !hashEquals(mac(parts[1]), parts[2])) return null
  let claims: any
  try { claims = JSON.parse(loose(parts[1])) } catch { return null }
  return claims !== null && typeof claims === 'object' && ['t', 'n', 'b', 'u', 'c'].every((k) => claims[k] !== undefined && claims[k] !== null) ? claims : null
}

export async function issue(c: Ctx): Promise<string | null> {
  const cashier = await Cashier.current(c)
  if (!cashier) return null
  const { rows: [clock] } = await db.query('select extract(epoch from date_trunc(\'second\', now()))::int as now')
  const args = [c.bid, c.user.id, cashier.id, sessionHash(c.sid), c.activeBranchId, c.device?.id ?? null]
  let row = await first(
    `select ${COLS} from pos_till_tickets where business_id = $1 and user_id = $2 and cashier_id = $3 and session_hash = $4 and revoked_at is null
        and expires_at > ${NOW} + interval '12 hours' and branch_id is not distinct from $5::bigint and pos_device_id is not distinct from $6::bigint order by id desc limit 1`,
    args
  )
  if (!row) {
    c.wrote = true
    row = await first(
      `insert into pos_till_tickets (business_id, user_id, cashier_id, session_hash, branch_id, pos_device_id, nonce, issued_at, expires_at, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, ${NOW}, ${NOW} + interval '${T.LIFETIME_HOURS} hours', ${NOW}, ${NOW}) returning ${COLS}`,
      [...args, newToken(40)]
    )
  }
  return sign({
    t: Number(row!.id), n: row!.nonce, b: Number(row!.business_id), u: Number(row!.user_id), c: Number(row!.cashier_id),
    br: intOr(row!.branch_id), d: intOr(row!.pos_device_id), iat: row!.iat, exp: row!.exp, srv: clock.now,
  })
}

export type Verdict = { mode: string; cashier: Cashier.Cashier | null; ticket_id: number | null; reason: string | null; claimed: number | null }
/** بيعةُ الطابور: لمن هي؟ — أو تُرفض قبل أيّ كتابة */
export async function attribute(token: string | null, queuedAt: number | null, seenAt: number | null, bid: number, branchId: number | null, deviceId: number | null): Promise<Verdict> {
  const refused = (reason: string, row: any = null): Verdict => ({ mode: T.REFUSED, cashier: null, ticket_id: row ? Number(row.id) : null, reason, claimed: row ? Number(row.cashier_id) : null })
  if (token === null || token === '') return refused((await legacy(bid, queuedAt)) ? 'legacy_no_ticket' : 'no_ticket')
  const claims = open(token)
  if (!claims) return refused('bad_signature')
  const row = await first(`select ${COLS} from pos_till_tickets where id = $1`, [claims.t])
  if (!row || !hashEquals(row.nonce, String(claims.n)) || Number(row.business_id) !== Number(claims.b) || Number(row.user_id) !== Number(claims.u) || Number(row.cashier_id) !== Number(claims.c))
    return refused('unknown_ticket')
  if (Number(row.business_id) !== bid) return refused('other_shop')
  if (intOr(row.pos_device_id) !== deviceId) return refused('other_device', row)
  if (intOr(row.branch_id) !== branchId) return refused('other_branch', row)
  const now = Math.floor(Date.now() / 1000)
  if (row.revoked && row.revoked_ts <= now) return refused('after_revoked', row)
  if (row.exp <= now) return refused('expired', row)
  const cashier = await first('select id, name, status from users where business_id = $1 and id = $2 and deleted_at is null', [bid, row.cashier_id])
  if (!cashier) return refused('cashier_gone', row)
  if (cashier.status !== 'نشط') return refused('cashier_disabled', row)
  if (queuedAt === null || queuedAt <= 0) return refused('no_time', row)
  let skew: number = T.RAW_SKEW_SECONDS
  let at = Math.trunc(queuedAt / 1000)
  if (seenAt !== null && seenAt > 0 && claims.srv !== undefined && claims.srv !== null) {
    const offset = Math.trunc(seenAt / 1000) - Math.trunc(Number(claims.srv))
    if (Math.abs(offset) <= 86400) { at -= offset; skew = T.SKEW_SECONDS }
  }
  if (at < row.iat - skew) return refused('before_ticket', row)
  if (at > row.exp + skew) return refused('clock_outside_ticket', row)
  return { mode: T.VERIFIED, cashier: { id: Number(cashier.id), name: cashier.name, status: cashier.status }, ticket_id: Number(row.id), reason: null, claimed: Number(row.cashier_id) }
}
/** طابورُ شاشةٍ أقدم من التذاكر في هذا المتجر */
async function legacy(bid: number, queuedAt: number | null): Promise<boolean> {
  const since = await scalar(`select ${epoch('min(issued_at)')} from pos_till_tickets where business_id = $1`, [bid])
  if (since === null) return true
  return queuedAt !== null && queuedAt > 0 && Math.trunc(queuedAt / 1000) <= since + T.RAW_SKEW_SECONDS
}
/** معرّفُ تذكرة هذه الجلسة الحيّة، أو null */
export async function forThisSession(c: Ctx, token: string | null): Promise<number | null> {
  const claims = token !== null && token !== '' ? open(token) : null
  if (!claims) return null
  const row = await first(`select ${COLS} from pos_till_tickets where id = $1`, [claims.t])
  const cashier = await Cashier.current(c)
  return row && hashEquals(row.nonce, String(claims.n)) && Number(row.business_id) === c.bid && cashier && Number(row.cashier_id) === cashier.id && row.session_hash === sessionHash(c.sid) && !row.revoked
    ? Number(row.id)
    : null
}
export async function revokeSession(c: Ctx, reason: string, on: Queryable = db): Promise<void> {
  c.wrote = true // LiveStamp يرى الجملةَ ولو لم تمسّ صفًّا
  await on.query(`update pos_till_tickets set revoked_at = ${NOW}, revoked_reason = $2, updated_at = ${NOW} where revoked_at is null and session_hash = $1`, [sessionHash(c.sid), reason])
}
export function refusal(c: Pick<Ctx, 't'>, reason: string): string {
  if (reason === 'other_branch') return c.t('هذه البيعة أُتمّت في فرعٍ آخر — تُرسل من صندوق فرعها، ولا تُكتب هنا فيُخصم مخزونها من غير رفّها.')
  return (T.AWAITING_OWNER as string[]).includes(reason)
    ? c.t('أُتمّت هذه البيعة بتذكرةٍ انتهت أو أُلغيت، أو لبائعٍ عُطّل أو لم يعد في المتجر — لم تُسجَّل، وبقيت على الجهاز حتى يقرّر صاحب النشاط.')
    : c.t('لا تحمل هذه البيعة إثباتًا صالحًا لبائعها على هذا الجهاز وهذا المتجر — لم تُسجَّل، وبقيت على الجهاز للمراجعة.')
}
