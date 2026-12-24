/**
 * T11 — إشعارات واتساب من ميتا (Laravel: App\Http\Controllers\WhatsApp\WebhookController).
 * المنقول: الحارس كلّه (توقيع HMAC بمقارنة ثابتة الزمن، 403/404، مصافحة التحقّق، الوصلة المعلَّقة بالمفتاح) +
 * ختم الوصلة + حالات التسليم لرسائل `whatsapp_messages` + إشعار الرقم المجهول (صفّ cache).
 * كلّ ما لم يُنقل يُصنَّف قبل أيّ كتابة فيُردّ 501 كاملًا (توصيلٌ نصفُ مطبَّق أسوأ من رفضٍ كامل) — انظر classify.
 */
import { createHmac } from 'node:crypto'
import { db, K, laravelEnv } from '../t4/env.js'
import { hashEquals, NotPorted, normalizeInput, laravelTrim } from './php.js'
import { phpInt } from '../t5/php.js'

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`

/** env() كما يقرؤها Laravel: متغيّر العمليّة يغلب ملفّ ‎.env‎، والفارغ يسقط إلى البديل (`?:`) */
function envFirst(...keys: string[]): string {
  for (const k of keys) {
    const v = process.env[k] ?? laravelEnv(k, '')
    if (v !== '') return v
  }
  return ''
}
export const verifyToken = () => envFirst('META_WHATSAPP_VERIFY_TOKEN', 'META_WHATSAPP_WEBHOOK_VERIFY_TOKEN')
export const appSecret = () => envFirst('META_WHATSAPP_APP_SECRET', 'META_APP_SECRET')

/** MetaWhatsAppClient::verifySignature — بلا سرٍّ أو بلا ترويسة لا قبول؛ المقارنة ثابتة الزمن على «sha256=» + hex بحروفٍ صغيرة */
export function verifySignature(header: string | null | undefined, raw: Buffer, secret: string): boolean {
  if (secret === '' || header === null || header === undefined || laravelTrim(header) === '') return false
  const expected = 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex')
  return hashEquals(expected, header)
}

export const CACHE_PREFIX = (() => {
  const p = laravelEnv('CACHE_PREFIX', '')
  if (p !== '') return p
  return laravelEnv('APP_NAME', 'laravel').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '-cache-'
})()

/** Cache::add (متجر قاعدة البيانات): يفشل إن وُجد مفتاحٌ حيّ؛ ينظّف المنتهي؛ insertOrIgnore. القيمة serialize(1) = i:1; */
export async function cacheAddOnce(key: string, seconds: number): Promise<boolean> {
  const full = CACHE_PREFIX + key
  await db.query('delete from cache where key = $1 and expiration <= extract(epoch from now())::bigint', [full])
  const r = await db.query('insert into cache (key, value, expiration) values ($1, $2, extract(epoch from now())::bigint + $3) on conflict do nothing', [full, 'i:1;', seconds])
  return (r.rowCount ?? 0) > 0
}

export type Conn = Record<string, any>

const connByPhone = async (pid: string): Promise<Conn | null> => (await db.query('select * from whatsapp_connections where phone_number_id = $1 order by id limit 1', [pid])).rows[0] ?? null

type Plan = { stamps: Array<{ conn: Conn; stamp: Record<string, true> }>; unmatched: string[]; statuses: Array<{ conn: Conn; status: any }> }

/**
 * يصنّف الحمولة كلّها قبل الكتابة. يرمي NotPorted بسببٍ لكلّ فرعٍ لم يُنقل.
 * @param pinned وصلة عنوانٍ خاصّ (/m/{key}) إن وُجدت
 */
export async function classify(payload: any, pinned: Conn | null): Promise<Plan> {
  const plan: Plan = { stamps: [], unmatched: [], statuses: [] }
  const arr = (v: any): any[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [])
  for (const entry of arr(payload?.entry)) {
    for (const change of arr(entry?.changes)) {
      const field = String(change?.field ?? 'messages')
      if (pinned === null && field === 'account_update') throw new NotPorted('field account_update (WhatsAppCoexistence/BillingLock/Sender)')
      if (field === 'message_template_status_update') throw new NotPorted('field message_template_status_update (campaign templates)')
      const value = change?.value && typeof change.value === 'object' && !Array.isArray(change.value) ? change.value : {}
      const pid = value?.metadata?.phone_number_id
      if (pid === undefined || pid === null || pid === '' || (typeof pid === 'string' && laravelTrim(pid) === '')) continue
      let conn: Conn | null
      if (pinned) {
        if (String(pinned.phone_number_id) !== String(pid)) continue // رقمٌ غريب على عنوان وصلةٍ بعينها: لا يُكتب شيء
        conn = pinned
      } else {
        conn = await connByPhone(String(pid))
        if (conn && conn.link_type === 'own_app') continue // وصلة تطبيق التاجر لا تُعالَج على العنوان العامّ
      }
      if (!conn) { plan.unmatched.push(String(pid)); continue }
      if (field !== 'messages') throw new NotPorted(`field ${field} (coexistence/opt-outs)`)
      const messages = arr(value.messages), statuses = arr(value.statuses)
      if (messages.length) throw new NotPorted('inbound messages (Inbox::receiveOwn/receiveShared, AutoReply, Orders, CrmWhatsApp, SupportWhatsApp)')
      if (conn.purpose === 'crm_sales' && statuses.length) throw new NotPorted('CRM sales statuses')
      const stamp: Record<string, true> = { last_webhook_at: true }
      if (statuses.length) stamp.last_status_at = true
      plan.stamps.push({ conn, stamp })
      for (const st of statuses) {
        const s = st && typeof st === 'object' ? st : {}
        const id = s.id
        const state = String(s.status ?? '')
        const wamid = id === undefined || id === null || id === '' ? '' : String(id)
        if (wamid === '') continue
        // SignupQuoteWhatsApp / InvoiceSends / WhatsAppPrices / BillingLock: تُحجَز بوجود صفّها أو بمدخلها
        if (['sent', 'delivered', 'read', 'failed'].includes(state)) {
          if ((await db.query("select 1 from signup_request_sends where provider_message_id = $1 or (status = 'queued' and provider_message_id is null and created_at >= (now() at time zone $2) - interval '10 minutes') limit 1", [wamid, K.APP_TZ])).rowCount) throw new NotPorted('SignupQuoteWhatsApp status row')
          if ((await db.query('select 1 from platform_invoice_sends where provider_message_id = $1', [wamid])).rowCount) throw new NotPorted('InvoiceSends status row')
          if (s.pricing !== undefined && s.pricing !== null) throw new NotPorted('WhatsAppPrices::record (pricing)')
          if ((await db.query('select 1 from whatsapp_message_prices where wamid = $1', [wamid])).rowCount) throw new NotPorted('WhatsAppPrices row')
          if (state === 'failed') {
            const code = String(s.errors?.[0]?.code ?? '')
            if (code !== '' && conn.owner_type === 'business' && conn.link_type !== 'own_app' && !conn.billing_exempt && ['131042', '190', '10', '200', '131005', '131031', '368', '133010'].includes(code)) throw new NotPorted('WhatsAppBillingLock::observe')
          }
        }
        if (conn.purpose === 'crm_sales') throw new NotPorted('CRM sales statuses')
        const own = (await db.query('select 1 from whatsapp_messages where provider_message_id = $1 and whatsapp_connection_id = $2 limit 1', [wamid, conn.id])).rowCount
        if (!own) {
          if ((await db.query('select 1 from whatsapp_campaign_recipients r join whatsapp_campaigns c on c.id = r.campaign_id where r.wamid = $1 and c.whatsapp_connection_id = $2 limit 1', [wamid, conn.id])).rowCount) throw new NotPorted('campaign recipient status')
          if ((await db.query('select 1 from whatsapp_chat_messages where wamid = $1 and whatsapp_connection_id = $2 and direction = $3 limit 1', [wamid, conn.id, 'out'])).rowCount) throw new NotPorted('inbox reply status (WhatsAppInbox::applyStatus)')
          // CrmWhatsApp::line(): خطٌّ مستقلٌّ نشط، أو مشاركةُ رقم الإشعارات (إعداد crm_whatsapp_shared) — يبحث عن الرسالة في crm_messages
          if ((await db.query("select 1 from whatsapp_connections where purpose = 'crm_sales' and owner_type = 'platform' and status = 'active' limit 1")).rowCount
            || (await db.query("select 1 from settings where business_id is null and key = 'crm_whatsapp_shared' and value = '1' limit 1")).rowCount) throw new NotPorted('CRM line configured (CrmWhatsApp::line)')
        }
        plan.statuses.push({ conn, status: s })
      }
    }
  }
  return plan
}

const RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, read: 3 }
const NEXT: Record<string, [string, string]> = { sent: ['sent', 'sent_at'], delivered: ['delivered', 'delivered_at'], read: ['read', 'read_at'], failed: ['failed', 'failed_at'] }

const mbSub = (s: string, n: number) => [...s].slice(0, n).join('')
const phpString = (v: any): string => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? '1' : '') : typeof v === 'object' ? 'Array' : String(v))

/** WebhookController::applyStatus على رسالة whatsapp_messages (الفرع الذي لا يتفرّع إلى جداول أخرى) */
async function applyStatus(conn: Conn, s: any) {
  const wamid = String(s.id)
  const m = (await db.query('select * from whatsapp_messages where provider_message_id = $1 and whatsapp_connection_id = $2 limit 1', [wamid, conn.id])).rows[0]
  if (!m) return
  const next = NEXT[String(s.status ?? '')]
  if (!next) return
  const [state, column] = next
  const ts = s.timestamp !== undefined && s.timestamp !== null ? phpInt(s.timestamp) : null
  const stampSql = ts !== null ? `(to_timestamp(${ts}) at time zone '${K.APP_TZ}')` : STAMP
  // Eloquent لا يكتب (ولا يحدّث updated_at) إلّا إن تغيّرت قيمة: الختم الموجود يبقى، والحال لا ترجع للوراء
  const sets: string[] = []
  const args: any[] = []
  const add = (col: string, v: any) => { args.push(v); sets.push(`${col} = $${args.length}`) }
  if (m[column] === null) sets.push(`${column} = ${stampSql}`)
  if (state === 'failed') {
    const e = (s.errors && s.errors[0]) || {}
    const code = phpString(e.code ?? 'provider_failed'), message = mbSub(phpString(e.title ?? e.message ?? ''), 500)
    if (m.status !== 'failed') add('status', 'failed')
    if (m.error_code !== code) add('error_code', code)
    if (m.error_message !== message) add('error_message', message)
  } else if ((RANK[state] ?? 0) > (RANK[m.status] ?? -1)) {
    add('status', state)
  }
  if (!sets.length) return
  await db.query(`update whatsapp_messages set ${sets.join(', ')}, updated_at = ${STAMP} where id = $${args.length + 1}`, [...args, m.id])
}

export async function apply(plan: Plan) {
  for (const pid of plan.unmatched) await cacheAddOnce('whatsapp.webhook_unmatched.' + pid, 3600)
  // ختمُ الوصلة يسبق حالاتها — ولكلّ تغييرٍ ختمُه (قد تتكرّر الوصلة)
  for (const { conn, stamp } of plan.stamps) {
    await db.query(`update whatsapp_connections set ${Object.keys(stamp).map((c) => `${c} = ${STAMP}`).join(', ')}, updated_at = ${STAMP} where id = $1`, [conn.id])
  }
  for (const { conn, status } of plan.statuses) await applyStatus(conn, status)
}

/** جسم الطلب كما تراه `$request->input`: JSON فقط؛ النماذج وسلسلة الاستعلام ذات entry ⇒ NotPorted */
export function bodyOf(raw: { body: Buffer; contentType: string }, query: string): any {
  if (/(^|&)entry(\[|=|&|$)/.test(query.replace(/^\?/, ''))) throw new NotPorted('entry in the query string')
  const ct = raw.contentType.toLowerCase()
  if (/x-www-form-urlencoded|multipart\/form-data/.test(ct) && raw.body.length) throw new NotPorted('form-encoded webhook body')
  if (!(ct.includes('/json') || ct.includes('+json'))) return {}
  let j: any
  try { j = JSON.parse(raw.body.toString('utf8') || '[]') } catch { return {} }
  if (j === null || typeof j !== 'object' || Array.isArray(j)) return {}
  return normalizeInput(j)
}
