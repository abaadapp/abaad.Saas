/**
 * تجربةٌ واحدة لكلّ بريدٍ ولكلّ جهاز (قرارُ المالك 2027-01-01) — في Node وحدَه.
 *
 * البريد: ما سُجّل به متجرٌ لا يُسجَّل به ثانيةً، ولو غيّره صاحبُه بعدها أو كتبه بحرفٍ كبيرٍ أو بـ‎+شيء‎.
 * والجهاز: رمزٌ عشوائيٌّ في كعكةٍ معمّاةٍ يُعطاه المتصفّحُ عند صفحة التسجيل، وبصمتُه تبقى مع المتجر. فلا عنوانَ شبكةٍ
 * (شبكاتُ الهاتف يتقاسمها آلاف) ولا بصمةَ متصفّح. ومن محا كعكاتِه أو غيّر متصفّحَه صار عندنا جهازًا جديدًا.
 *
 * في `settings` بصفّين لكلّ متجر، بصماتٍ لا نصوصًا، فلا يتغيّر شكلُ القاعدة.
 */
import { createHash, randomBytes } from 'node:crypto'
import type { PoolClient } from 'pg'
import { lower, trim } from '../core/validation/php.js'
import { exists, insertRow } from '../settings/rows.js'
import { platform } from './config.js'
import type { Web } from './web.js'

const COOKIE = 'abaad_trial_device'
/** أطولُ ما تقبله المتصفّحات */
const MINUTES = 400 * 24 * 60
const DEVICE = 'signup_device'
const EMAIL = 'signup_email'
const print = (value: string): string => createHash('sha256').update(value).digest('hex')

/** البريدُ كما يصل صندوقَه: بلا +وسم، وبلا نقاطٍ عند Gmail */
export function mailbox(email: string): string {
  const [name, host = ''] = lower(trim(email)).split(/@(?=[^@]*$)/)
  const bare = name.replace(/(?<=.)\+.*$/, '')
  return /^(gmail|googlemail)\.com$/.test(host) ? `${bare.replace(/\./g, '')}@gmail.com` : `${bare}@${host}`
}
/** رمزُ هذا المتصفّح، ويُعطاه إن لم يكن له. ويُجدَّد عمرُه كلّما فُتحت الصفحة */
export function deviceMark(w: Web): string {
  const known = w.cookies.get(COOKIE)
  const mark = known && /^[0-9a-f]{64}$/.test(known) ? known : randomBytes(32).toString('hex')
  w.cookies.queue(COOKIE, mark, MINUTES)
  return mark
}
const taken = (key: string, value: string, on?: PoolClient) =>
  exists('select 1 from settings where key = $1 and value = $2 and business_id is not null limit 1', [key, print(value)], on)
/** لفريق أبعاد إن سجّل لتجّارٍ من جهازه: إعدادُ المنصّة 0 */
const counts = async (on?: PoolClient): Promise<boolean> => (await platform('self_signup_once_per_device', '1', on)) !== '0'
export const deviceUsed = async (mark: string, on?: PoolClient): Promise<boolean> =>
  (await counts(on)) && (await taken(DEVICE, mark, on))

/** ومن سجّل قبل هذه القاعدة لا بصمةَ له: يُعرف بالبريد على متجره */
const emailUsed = async (email: string, tx: PoolClient): Promise<boolean> =>
  (await taken(EMAIL, mailbox(email), tx)) ||
  (await exists(
    `select 1 from businesses where registration_source = 'self_signup' and lower(email) = any($1)
     union all select 1 from users where lower(email) = $2 limit 1`,
    [[lower(trim(email)), mailbox(email)], lower(trim(email))],
    tx
  ))

/** في معاملة التسجيل. القفلان: طلبان معًا من الجهاز نفسِه أو بالبريد نفسِه يُفتح أوّلُهما وحدَه */
export async function refusedOnce(tx: PoolClient, email: string, mark: string): Promise<'email' | 'device' | null> {
  for (const key of [print(mailbox(email)), print(mark)].sort())
    await tx.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [key])
  if (await emailUsed(email, tx)) return 'email'
  return (await deviceUsed(mark, tx)) ? 'device' : null
}
export async function markOnce(tx: PoolClient, businessId: number, email: string, mark: string): Promise<void> {
  await insertRow(tx, 'settings', { business_id: businessId, key: DEVICE, value: print(mark) })
  await insertRow(tx, 'settings', { business_id: businessId, key: EMAIL, value: print(mailbox(email)) })
}
