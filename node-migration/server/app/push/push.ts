/**
 * إشعاراتُ محادثات المنصّة على الأجهزة: من فعّلها، وما يخرج إليها.
 *
 * الرسالةُ تُكتب أوّلًا، والإشعارُ بعدها وخارجَ طلبها: لا يؤخّر الردَّ على ميتا ولا يُفشله. والدورُ والحالُ يُقرآن عند كلّ إرسال.
 * وردودُ زبائن المحلّات لا تصل إلى هنا: لا تُحفظ في المحادثتين أصلًا (‎SupportWhatsApp / CrmWhatsApp‎).
 */
import { createHash } from 'node:crypto'
import { decryptString, encryptString } from '../platform_accounts/support/crypt.js'
import { db } from '../t4/env.js'
import { parseCookies } from '../t4/laravel_cookie.js'
import { authorization, encrypt, type Keys, makeKeys } from './web_push.js'

type On = { query: (sql: string, params?: any[]) => Promise<any> }
type Device = { id: number | string; endpoint: string; p256dh: string; auth: string }
export type Note = { title: string; body: string; tag: string; url: string }
const KEY = 'web_push_keys', SUBJECT = 'https://abaadapp.om', NOW = "localtimestamp(0)"
export const COOKIE = 'abaad_push'
/** رمزُ الجهاز من كعكته: عشوائيٌّ، ولا يُحفظ في القاعدة إلّا أثرُه */
export const deviceIn = (cookies: string | undefined): string | undefined => {
  const v = parseCookies(cookies)[COOKIE]
  return /^[0-9a-f]{64}$/.test(v ?? '') ? v : undefined
}
export const sha = (s: string) => createHash('sha256').update(s).digest('hex')

/** الجدولُ يُركَّب بيدٍ (deploy/push): قبله لا زرَّ ولا إشعار، وكلُّ ما سواه يعمل. يُسأل قبل الاستعمال: خطأٌ داخل معاملةٍ يُجهضها */
// ولا يُحفظ الجواب: لو أُزيل الجدولُ (back.sql) والخادمُ يعمل بقي الخروجُ وتغييرُ كلمة المرور سالمَين
export async function ready(on: On): Promise<boolean> {
  return (await on.query("select to_regclass('push_subscriptions') is not null as there")).rows[0].there
}

async function read(on: On): Promise<Keys | null> {
  const { rows } = await on.query('select value from settings where business_id is null and key = $1 order by id limit 1', [KEY])
  return rows[0]?.value ? JSON.parse(decryptString(rows[0].value)) : null
}
/** يُنادى داخل معاملة: مفتاحٌ واحد ولو فتح اثنان الشاشةَ معًا */
export async function keysOrNew(on: On): Promise<Keys> {
  const found = await read(on)
  if (found) return found
  await on.query("select pg_advisory_xact_lock(hashtext('web_push_keys'))")
  const again = await read(on)
  if (again) return again
  const made = makeKeys()
  await on.query(`insert into settings (business_id, key, value, created_at, updated_at) values (null, $1, $2, ${NOW}, ${NOW})`, [KEY, encryptString(JSON.stringify(made))])
  return made
}

/** يُنادى داخل معاملة */
export async function save(on: On, userId: number, device: string, s: Omit<Device, 'id'>): Promise<void> {
  await on.query("select pg_advisory_xact_lock(hashtext('push_subscriptions'))") // نافذتان تكتبان الجهازَ نفسَه معًا
  // الجهازُ الواحد صفٌّ واحد: عنوانُه الجديد يحلّ محلَّ القديم، ومن دخل منه بعد غيره يأخذه
  await on.query('delete from push_subscriptions where device_hash = $1 or endpoint_hash = $2', [sha(device), sha(s.endpoint)])
  await on.query(
    `insert into push_subscriptions (user_id, device_hash, endpoint, endpoint_hash, p256dh, auth, created_at, updated_at) values ($1, $2, $3, $4, $5, $6, ${NOW}, ${NOW})`,
    [userId, sha(device), s.endpoint, sha(s.endpoint), s.p256dh, s.auth]
  )
}
export async function deviceOf(on: On, userId: number, device: string | undefined): Promise<Device | null> {
  if (!device) return null
  return (await on.query('select id, endpoint, p256dh, auth from push_subscriptions where device_hash = $1 and user_id = $2', [sha(device), userId])).rows[0] ?? null
}
/** خرج من هذا الجهاز، أو أوقفها عليه */
export async function forgetDevice(on: On, device: string | undefined): Promise<void> {
  if (device && (await ready(on))) await on.query('delete from push_subscriptions where device_hash = $1', [sha(device)])
}
/** دخل من هذا الجهاز غيرُ صاحب إشعاراته: لا يقرأ على شاشته ما ليس له */
export async function handedTo(on: On, device: string | undefined, userId: number): Promise<void> {
  if (device && (await ready(on))) await on.query('delete from push_subscriptions where device_hash = $1 and user_id <> $2', [sha(device), userId])
}
/** أُنهيت جلساتُه (كلمةُ مرورٍ تغيّرت، أو أُوقف): تسكت أجهزتُه معها، إلّا الذي يبقى داخلًا منه */
export async function forgetUser(on: On, userId: number, except?: string): Promise<void> {
  if (await ready(on)) await on.query('delete from push_subscriptions where user_id = $1 and device_hash <> $2', [userId, except ? sha(except) : ''])
}

/** يعيد: وصل، أو زال الجهاز (404 و410: يُمحى)، أو تعذّر */
export async function send(on: On, keys: Keys, d: Device, note: Note, wait = 8000): Promise<'sent' | 'gone' | 'failed'> {
  let status = 0
  try {
    const r = await fetch(d.endpoint, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(wait),
      headers: {
        'Authorization': authorization(d.endpoint, keys, SUBJECT),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        'TTL': '86400',
        'Urgency': 'high',
        'Topic': createHash('sha256').update(note.tag).digest('base64url').slice(0, 32), // هاتفٌ مغلق يجد آخرَ رسالةٍ من كلّ محادثة، لا سيلًا. وبطول 32: ما طولُه ليس طولَ base64url قد تردّه Apple
      },
      body: new Uint8Array(encrypt(JSON.stringify(note), d.p256dh, d.auth)),
    })
    status = r.status
    await r.body?.cancel()
  } catch { /* لا جواب: تعذّر */ }
  if (status >= 200 && status < 300) return 'sent'
  if (status === 404 || status === 410) {
    await on.query('delete from push_subscriptions where id = $1 and endpoint_hash = $2', [d.id, sha(d.endpoint)])
    return 'gone'
  }
  console.warn('push.refused', status, new URL(d.endpoint).hostname) // بلا العنوان: هو سرُّ الجهاز
  return 'failed'
}

/** آخرُ رسالةٍ في كلّ محادثةٍ تُرسَل الآن: إعادةُ القديمة لا تحلّ محلَّ الأحدث */
const latest = new Map<string, symbol>()
const ROLES = { support: ['super_admin'], crm: ['super_admin', 'platform_sales'] }
const PAGE = { support: '/super-admin/conversations?conversation=', crm: '/super-admin/crm/conversations?lead=' }
async function tell(kind: 'support' | 'crm', id: number, body: string | null): Promise<void> {
  if (!(await ready(db))) return
  const { rows: devices } = await db.query(
    `select p.id, p.endpoint, p.p256dh, p.auth from push_subscriptions p join users u on u.id = p.user_id
      where u.role = any($1) and u.deleted_at is null and u.status <> all($2)`,
    [ROLES[kind], ['موقوف', 'معطل', 'معطّل']]
  )
  if (!devices.length) return
  const keys = await read(db)
  if (!keys) return
  const { rows } = await db.query(
    kind === 'crm'
      ? "select coalesce(nullif(name, ''), nullif(business_name, ''), nullif(phone_raw, ''), phone) as who from crm_leads where id = $1"
      : 'select b.name as who from support_conversations c left join businesses b on b.id = c.business_id where c.id = $1',
    [id]
  )
  const text = [...(body ?? '').replace(/\s+/g, ' ').trim()]
  const note = { title: rows[0]?.who ?? 'أبعاد', body: text.length > 140 ? text.slice(0, 139).join('') + '…' : text.join('') || 'رسالة جديدة', tag: `${kind}-${id}`, url: PAGE[kind] + id }
  const mine = Symbol(note.tag)
  latest.set(note.tag, mine)
  await Promise.all(
    (devices as Device[]).map(async (d) => {
      if ((await send(db, keys, d, note)) !== 'failed') return
      await new Promise((r) => setTimeout(r, 3000).unref())
      if (latest.get(note.tag) === mine) await send(db, keys, d, note)
    })
  ).finally(() => latest.get(note.tag) === mine && latest.delete(note.tag))
}
/** بعد تثبيت الرسالة. يعود فورًا، ولا يرمي */
export function announce(kind: 'support' | 'crm', id: unknown, body: unknown): void {
  tell(kind, Number(id), body === null || body === undefined ? null : String(body)).catch((e) => console.error('push.failed', e?.message ?? e))
}
