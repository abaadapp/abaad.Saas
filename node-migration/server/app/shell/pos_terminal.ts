/** C10 — app/Support/PosTerminal.php: هويّةُ الجهاز في كعكتين — الجهازُ المفعَّل ‎(id|رمز)‎ والمتجرُ المتذكَّر */
import { createHash, timingSafeEqual } from 'node:crypto'
import { phpInt } from '../t5/php.js'
import { exists, first, scalar } from '../settings/rows.js'
import { appKey } from '../t4/env.js'
import { decryptLaravelCookie } from '../t4/laravel_cookie.js'
import { S } from './constants.js'
import type { Web } from './web.js'

const { COOKIE, LEGACY, DAYS, ACTIVE } = S.DEVICE
export type Device = {
  id: number
  business_id: number
  branch_id: number | null
  name: string
  status: string
  token_hash: string
  branch: string | null
  bank_account_id: number | null
  last_seen_at: string | null
}
/** الجهازُ المفعَّل على هذا المتصفّح؛ وجلسةُ الدعم لا جهازَ لها */
export const currentDevice = async (w: Web): Promise<Device | null> =>
  w.supporting ? null : deviceOf(w.cookies.get(COOKIE))
/** الجهازُ من قيمة كعكته المفكوكة وحدها: لمن لا يحمل ‎Web‎ (صندوقُ C5) */
export async function deviceOf(value: string | null | undefined): Promise<Device | null> {
  const raw = value ?? ''
  const at = raw.indexOf('|')
  if (at < 0) return null
  const row = await first(
    `select d.*, d.last_seen_at::text as last_seen_at, b.name as branch from pos_devices d
       left join branches b on b.id = d.branch_id and b.deleted_at is null where d.id = $1`,
    [phpInt(raw.slice(0, at))]
  )
  if (row?.status !== ACTIVE) return null
  const hash = Buffer.from(
    createHash('sha256')
      .update(raw.slice(at + 1))
      .digest('hex')
  )
  const known = Buffer.from(row!.token_hash)
  if (hash.length !== known.length || !timingSafeEqual(hash, known)) return null
  return {
    id: Number(row!.id),
    business_id: Number(row!.business_id),
    branch_id: row!.branch_id === null ? null : Number(row!.branch_id),
    name: row!.name,
    status: row!.status,
    token_hash: row!.token_hash,
    branch: row!.branch,
    bank_account_id: row!.bank_account_id === null ? null : Number(row!.bank_account_id),
    last_seen_at: row!.last_seen_at,
  }
}
/** ومن كعكات الطلب كما وصلت: توقيعُ ‎currentDevice‎ عند الصندوق (C5) نفسُه */
export const deviceFromCookies = (cookies: Record<string, string>): Promise<Device | null> =>
  deviceOf(decryptLaravelCookie(COOKIE, cookies[COOKIE], appKey))
/** المتجرُ الذي يعرفه الجهاز: من تفعيله، وإلّا من آخر دخول */
export async function rememberedBusiness(w: Web, device: Device | null): Promise<number | null> {
  if (device) return device.business_id
  const legacy = w.cookies.get(LEGACY) ?? ''
  const known =
    /^\d{1,18}$/.test(legacy) && (await exists('select 1 from businesses where id = $1', [legacy]))
  return known ? Number(legacy) : null
}
export const businessName = (id: number): Promise<string | null> =>
  scalar('select name from businesses where id = $1', [id])
export function forgetDevice(w: Web): void {
  w.cookies.forget(COOKIE)
  w.cookies.forget(LEGACY)
}
export async function rememberBusiness(w: Web, businessId: number | null): Promise<void> {
  if (!businessId || (await currentDevice(w))) return
  w.cookies.queue(LEGACY, String(businessId), DAYS * 24 * 60)
}
