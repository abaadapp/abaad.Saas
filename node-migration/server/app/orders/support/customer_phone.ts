/**
 * C8 — app/Support/CustomerPhone.php: ما يعيب رقمًا محفوظًا، وقائمةُ «أرقامٍ تحتاج مراجعة» المحفوظةُ في ذاكرة Laravel.
 * رفضُ الإدخال (`refusal`) في core/validation (C1).
 */
import { trim, validUtf8 } from '../../core/validation/php.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { serialize, unserialize } from '../../console/php_serialize.js'
import { C } from '../../settings/constants.js'
import { db } from '../../t4/env.js'
import { isFilled } from './php.js'

const OMAN = '968'
const country = () => process.env.META_WHATSAPP_COUNTRY_CODE || OMAN
const EIGHT_DIGIT_CODES = ['290', '500', '676', '677', '682', '686', '688']
const INVISIBLE = /[\u00A0\u2000-\u200F\u202A-\u202F\u205F\u2066-\u2069\u3000\uFEFF]/g
/** Digits::western */
export const western = (s: string): string =>
  s.replace(/[٠-٩۰-۹]/g, (d) => {
    const n = d.charCodeAt(0)
    return String(n >= 0x6f0 ? n - 0x6f0 : n - 0x660)
  })

export type Problem = 'missing' | 'short' | 'long' | 'chars' | 'foreign' | 'nocode' | 'unmarked'
const omani = (local: string): Problem | null =>
  local.length < 8 ? 'short' : local.length > 8 ? 'long' : null
function foreign(d: string): Problem | null {
  if (d.startsWith('0') || d.length < 8 || d.length > 15) return 'foreign'
  return d.length === 8 && !EIGHT_DIGIT_CODES.includes(d.slice(0, 3)) ? 'nocode' : null
}
export function problem(raw: string | null): Problem | null {
  const s = raw ?? ''
  // نصٌّ فاسد UTF-8: ‎preg_replace(/u)‎ تردّ null فيُقرأ فارغًا
  const shown = trim(validUtf8(s) ? s.replace(INVISIBLE, ' ') : '')
  if (shown === '') return 'missing'
  const text = western(shown)
  if (!/^\+?[ \t\n\v\f\r]*[0-9(][0-9 \t\n\v\f\r().-]*$/.test(text)) return 'chars'
  const digits = text.replace(/[^0-9]+/g, '')
  if (digits === '') return 'chars'
  const plus = text.startsWith('+')
  if (plus || digits.startsWith('00')) {
    const full = plus ? digits : digits.slice(2)
    return full.startsWith(OMAN) ? omani(full.slice(3)) : foreign(full)
  }
  if (digits.length > 9 && digits.startsWith(OMAN)) return omani(digits.slice(3))
  if (country() !== OMAN) return whatsappPhone(digits) === null ? 'foreign' : null
  return digits.length > 8 ? 'unmarked' : omani(digits)
}
export function status(
  phone: string | null,
  contactPhone: string | null = null,
  name: string | null = null
): 'missing' | 'incomplete' | 'invalid' | 'country' | null {
  const why = problem(isFilled(phone) ? phone : contactPhone)
  if (why === null) return null
  if (why === 'missing') return trim(name ?? '') === 'عميل نقدي' ? null : 'missing'
  return why === 'short' ? 'incomplete' : why === 'unmarked' ? 'country' : 'invalid'
}

const TTL = 600
const key = (businessId: number) => `${C.CACHE_PREFIX}customer-phone-review-ids:${businessId}`
/** يُمحى بكلّ حفظٍ أو حذفٍ أو استعادةٍ لعميلٍ في المتجر */
export const forgetPhoneReview = async (businessId: number): Promise<void> =>
  void (await db.query('delete from cache where key = $1', [key(businessId)]))

async function scan(businessId: number): Promise<number[]> {
  const { rows } = await db.query(
    `select id, name, phone, contact_phone from customers
      where business_id = $1 and deleted_at is null and (phone is null or not (phone ~ '^[0-9]{8}$')) order by id`,
    [businessId]
  )
  return rows
    .filter((r) => status(r.phone, r.contact_phone, r.name) !== null)
    .map((r) => Number(r.id))
}
/** ‎Cache::remember‎ في جدول `cache` نفسِه: ما حفظه Laravel يُقرأ هنا وما حُفظ هنا يقرؤه */
export async function reviewIds(businessId: number): Promise<number[]> {
  const now = Math.floor(Date.now() / 1000)
  const { rows } = await db.query('select value, expiration from cache where key = $1', [
    key(businessId),
  ])
  if (rows[0] && Number(rows[0].expiration) > now) {
    const kept = unserialize(rows[0].value) as unknown
    if (Array.isArray(kept)) return kept.map(Number)
  }
  const ids = await scan(businessId)
  await db.query(
    'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration',
    [key(businessId), serialize(ids as never), now + TTL]
  )
  return ids
}
export const reviewCount = async (businessId: number): Promise<number> => {
  const ids = await reviewIds(businessId)
  return ids.length
}
