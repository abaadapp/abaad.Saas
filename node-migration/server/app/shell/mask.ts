/** C10 — RecoveryEmail::normalize وmask */
import { lower, trim } from '../core/validation/php.js'

export const normalizeEmail = (raw: string | null): string | null => lower(trim(raw ?? '')) || null
/** حرفان من الاسم ثمّ نجوم: يُعرَف البريدُ ولا يُكشف */
export function maskEmail(email: string | null): string | null {
  if (!email || trim(email) === '' || !email.includes('@')) return null
  const at = email.indexOf('@')
  return `${[...email.slice(0, at)].slice(0, 2).join('')}***@${email.slice(at + 1)}`
}
