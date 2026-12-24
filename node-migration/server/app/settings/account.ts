/** C4 — app/Support/MerchantAccount.php: حساب الدخول «اسم@abaadapp.om» وكلمات المرور المؤقّتة */
import { randomInt } from 'node:crypto'
import { trans } from '../core/validation/translator.js'
import { lower, trim } from '../core/validation/php.js'
import type { Queryable } from './business.js'
import { C } from './constants.js'
import { exists } from './rows.js'

export const accountEmail = (username: string): string => lower(trim(username)) + C.ACCOUNT_DOMAIN
export const accountUsername = (email: string): string => email.split('@', 1)[0]
export const onAccountDomain = (email: string | null): boolean =>
  email !== null && lower(email).endsWith(C.ACCOUNT_DOMAIN)
export const USERNAME_RULES = ['string', 'min:3', 'max:40', 'regex:/^[a-z0-9][a-z0-9._-]*$/i']
export const accountMessages = (locale: string): Record<string, string> => ({
  'login_username.regex': trans(locale, 'اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.'),
  'login_username.min': trans(locale, 'اسم المستخدم ثلاثة أحرف على الأقل.'),
})
/** المحذوفُ يحجز بريده: الفهرسُ الفريد لا يستثنيه */
export const accountTaken = (
  db: Queryable,
  username: string,
  except: number | null = null
): Promise<boolean> =>
  exists(
    'select 1 from users where email = $1 and ($2::bigint is null or id <> $2) limit 1',
    [accountEmail(username), except],
    db
  )
/** بلا ما يلتبس على القارئ (0 O 1 l I) */
const READABLE = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const temporaryPassword = (length = 10): string =>
  Array.from({ length }, () => READABLE[randomInt(READABLE.length)]).join('')
