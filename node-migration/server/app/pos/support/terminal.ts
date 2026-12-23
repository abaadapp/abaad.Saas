/** C5 — PosTerminal: الجهازُ يُعرف من كعكته لا من رقمٍ يُرسل، وفرعُه فرعُ البيع. ومعه User::worksAt */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { NOW } from '../../settings/activity.js'
import type { Queryable } from '../../settings/business.js'
import type { User } from '../../settings/permissions.js'
import { column, exists, first } from '../../settings/rows.js'
import { appKey, db, K } from '../../t4/env.js'
import { decryptLaravelCookie, encryptLaravelCookie } from '../../t4/laravel_cookie.js'
import { C } from '../constants.js'

export type Device = {
  id: number; business_id: number; branch_id: number | null; name: string; status: string; token_hash: string
  bank_account_id: number | null; last_seen_at: string | null
}
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
export const hashEquals = (a: string, b: string) => {
  const x = Buffer.from(a); const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
export const deviceRow = (r: Record<string, any>): Device => ({
  id: Number(r.id), business_id: Number(r.business_id), branch_id: r.branch_id === null ? null : Number(r.branch_id), name: r.name, status: r.status,
  token_hash: r.token_hash, bank_account_id: r.bank_account_id === null ? null : Number(r.bank_account_id), last_seen_at: r.last_seen_at,
})
const COLS = 'id, business_id, branch_id, name, status, token_hash, bank_account_id, last_seen_at::text'
/** `(int) $id` ثمّ مفتاحٌ في bigint */
const intId = (s: string): string => { const m = /^\s*([+-]?\d+)/.exec(s); const n = BigInt(m?.[1] ?? 0); return n > 9223372036854775807n || n < 0n ? '0' : String(n) }

/** الكعكةُ «المعرّف|الرمز» — أو null لما لا فاصل فيه */
function cookie(cookies: Record<string, string>): [string, string] | null {
  const raw = decryptLaravelCookie(C.DEVICE_COOKIE, cookies[C.DEVICE_COOKIE], appKey)
  if (raw === null || !raw.includes('|')) return null
  const at = raw.indexOf('|')
  return [intId(raw.slice(0, at)), raw.slice(at + 1)]
}
export async function currentDevice(cookies: Record<string, string>): Promise<Device | null> {
  const parts = cookie(cookies)
  if (!parts) return null
  const row = await first(`select ${COLS} from pos_devices where id = $1`, [parts[0]])
  if (!row || row.status !== C.DEVICE_ACTIVE) return null
  return hashEquals(row.token_hash, sha256(parts[1])) ? deviceRow(row) : null
}
/** صندوقُ هذا المتصفّح ولو أُلغي — من هذا المتجر */
export async function previousDevice(cookies: Record<string, string>, bid: number, on: Queryable = db, lock = false): Promise<Device | null> {
  const parts = cookie(cookies)
  if (!parts) return null
  const row = await first(`select ${COLS} from pos_devices where business_id = $1 and id = $2${lock ? ' for update' : ''}`, [bid, parts[0]], on)
  return row && deviceRow(row)
}
/** آخرُ ظهور — مرّةً في الدقيقة على الأكثر */
export const touch = (d: Device) =>
  db.query(`update pos_devices set last_seen_at = ${NOW}, updated_at = ${NOW} where id = $1 and (last_seen_at is null or last_seen_at < now() at time zone '${K.APP_TZ}' - interval '1 minute')`, [d.id])

/** User::worksAt */
export async function worksAt(user: User, branchId: number): Promise<boolean> {
  if (!(await exists('select 1 from branches where id = $1 and business_id = $2 and deleted_at is null', [branchId, user.business_id]))) return false
  const mine = await column('select u.branch_id from branch_user u join branches b on b.id = u.branch_id where u.user_id = $1', [user.id])
  return mine.length === 0 || mine.some((id) => Number(id) === branchId)
}
/** PosTerminal::supportBranchId — أوّلُ فروع المستخدم في متجره */
export async function supportBranchId(user: User): Promise<number | null> {
  if (!user.business_id) return null
  for (const id of await column('select id from branches where business_id = $1 and deleted_at is null order by id', [user.business_id]))
    if (await worksAt(user, Number(id))) return Number(id)
  return null
}

export const newToken = (n = 64): string => {
  let out = ''
  while (out.length < n) out += randomBytes(n).toString('base64').replace(/[/+=]/g, '')
  return out.slice(0, n)
}
/** ‎Cookie::queue(Cookie::make(...))‎ — سنتان */
export function bindCookie(ctx: HttpContext, deviceId: number, raw: string) {
  const age = C.DEVICE_DAYS * 86400
  const a = K.SESSION_ATTRS
  const parts = [`${C.DEVICE_COOKIE}=${encryptLaravelCookie(C.DEVICE_COOKIE, `${deviceId}|${raw}`, appKey)}`, `expires=${new Date(Date.now() + age * 1000).toUTCString()}`, `Max-Age=${age}`, `path=${a.path ?? '/'}`]
  if (a.domain) parts.push(`domain=${a.domain}`)
  if (a.secure) parts.push('secure')
  parts.push('httponly')
  if (a.same_site) parts.push(`samesite=${a.same_site}`)
  ctx.response.append('Set-Cookie', parts.join('; '))
}
