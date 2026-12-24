/** C2 — هواتفُ العملاء التي تحتاج مراجعة (CustomerPhone::problem وstatus وscan). */
import { phpTrim } from '../t5/php.js'
import { NotPorted } from '../t3/sale.js'
import { C } from './constants.js'
import { q, type Ctx } from './context.js'
import { filled } from './php.js'
import { sql } from './sql.js'

const { PHONE } = C
const OMAN = '968'
const INVISIBLE = /[\u00A0\u2000-\u200F\u202A-\u202F\u205F\u2066-\u2069\u3000\uFEFF]/g
const western = (s: string) =>
  [...s].map((ch) => PHONE.WESTERN[(PHONE.EASTERN as readonly string[]).indexOf(ch)] ?? ch).join('')

const omani = (local: string) => (local.length < 8 ? 'short' : local.length > 8 ? 'long' : null)
function foreign(digits: string): string | null {
  const n = digits.length
  if (digits.startsWith('0') || n < 8 || n > 15) return 'foreign'
  const known = (PHONE.EIGHT as readonly string[]).includes(digits.slice(0, 3))
  return n === 8 && !known ? 'nocode' : null
}
/** ما عيبُ الرقم؟ null سليم */
export function problem(raw: string | null): string | null {
  const text = western(phpTrim(String(raw ?? '').replace(INVISIBLE, ' ')))
  if (text === '') return 'missing'
  // رموزٌ بلا خانةٍ واحدة ليست رقمًا
  if (!/^\+?[ \t\n\v\f\r]*[0-9(][0-9 \t\n\v\f\r().-]*$/.test(text) || !/[0-9]/.test(text))
    return 'chars'
  const digits = text.replace(/\D+/g, '')
  if (text.startsWith('+') || digits.startsWith('00')) {
    const international = text.startsWith('+') ? digits : digits.slice(2)
    return international.startsWith(OMAN)
      ? omani(international.slice(OMAN.length))
      : foreign(international)
  }
  if (digits.length > 9 && digits.startsWith(OMAN)) return omani(digits.slice(OMAN.length))
  if (PHONE.COUNTRY !== OMAN) throw new NotPorted('WhatsAppPhone::isValid for another country code')
  return digits.length > 8 ? 'unmarked' : omani(digits)
}
/** يُراجَع؟ — والعميلُ النقديّ العامّ بلا رقمٍ لا يُراجَع */
export function needsReview(r: {
  phone: string | null
  contact_phone: string | null
  name: string | null
}): boolean {
  const found = problem(filled(r.phone) ? r.phone : r.contact_phone)
  if (found === 'missing' && phpTrim(String(r.name ?? '')) === PHONE.WALK_IN) return false
  return found !== null
}
/** CustomerPhone::reviewIds — Laravel يحفظها عشرَ دقائق في الذاكرة المؤقّتة؛ وهنا تُحسب كلَّ مرّة */
export async function reviewIds(c: Ctx): Promise<number[]> {
  const rows = await q(
    c,
    sql`select id, name, phone, contact_phone
    from customers
    where business_id = ${c.bid} and deleted_at is null
    and (phone is null or not (phone ~ '^[0-9]{8}$'))
    order by id`
  )
  return rows.filter((r) => needsReview(r as any)).map((r) => r.id)
}
