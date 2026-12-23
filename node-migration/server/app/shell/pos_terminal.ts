/** C10 — app/Support/PosTerminal.php: هويّةُ الجهاز في كعكتين — الجهازُ المفعَّل ‎(id|رمز)‎ والمتجرُ المتذكَّر */
import { createHash, timingSafeEqual } from 'node:crypto'
import { phpInt } from '../t5/php.js'
import { exists, first, scalar } from '../settings/rows.js'
import { S } from './constants.js'
import type { Web } from './web.js'

const { COOKIE, LEGACY, DAYS, ACTIVE } = S.DEVICE
export type Device = {
  id: number
  business_id: number
  branch_id: number | null
  name: string
  branch: string | null
}
/** الجهازُ المفعَّل على هذا المتصفّح؛ وجلسةُ الدعم لا جهازَ لها */
export async function currentDevice(w: Web): Promise<Device | null> {
  const raw = w.cookies.get(COOKIE) ?? ''
  const at = raw.indexOf('|')
  if (w.supporting || at < 0) return null
  const row = await first(
    `select d.*, b.name as branch from pos_devices d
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
    branch: row!.branch,
  }
}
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
