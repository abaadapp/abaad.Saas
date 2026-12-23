/**
 * T12 — الخصائص المشتركة لمن لا متجر له (مدير المنصّة وموظّف مبيعاتها): نقلٌ لـHandleInertiaRequests
 * (context · posCashier · reportPages · liveStamp = null لمن بلا متجر؛ والشارات والجرس مبنيّة من الدفاتر).
 * الجرس: Demo::notificationFeed → buildNotificationFeed → buildNotifications (فرع مدير المنصّة ومبيعاتها) ثمّ Notifications::sift
 * (بلا متجر: describe فقط، لا حالات ولا كتابة). ما لا يُنقل: WhatsAppSender::bell وWhatsAppClientLinks::recent حين توجد صفوفها ⇒ 501 مسمّى.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, K, pocRoot } from '../t4/env.js'
import { blockReason } from '../t4/tenancy.js'
import { tr } from '../t5/lang.js'
import { C12 } from './shared.js'
import { diffForHumans } from './human.js'

const LIMIT = 10 // BELL_COUNT_CEILING + 1
const ROWS = 6 // BELL_ROWS
const TZ = K.APP_TZ as string
const nowSql = `(now() at time zone '${TZ}')`
const FMT = `'YYYY-MM-DD HH24:MI:SS'`

/** إشارة «غير منقول» بسبب بيانات (لا مسار): تُرمى فتصير 501 مسمّى */
export class NotPortedData extends Error {}

const filled = (v: any) => v !== null && v !== undefined && v !== '' && v !== '0'
const trp = (locale: string, key: string, params: Record<string, string | number> = {}) => {
  let s = tr(locale, key)
  for (const k of Object.keys(params).sort((a, b) => b.length - a.length)) s = s.replaceAll(':' + k, String(params[k]))
  return s
}

// Notifications::MAP — أطول بادئة تغلب؛ ما لا بادئة له ⇒ info/manual
const MAP: [string, string, string][] = [
  ['support-reply-', 'info', 'auto'], ['support-', 'info', 'auto'], ['sub-', 'info', 'manual'], ['crm-inquiry-', 'info', 'manual'],
  ['self-signup-business-', 'info', 'manual'], ['backup-stale-', 'task', 'auto'], ['backup-docs-', 'task', 'auto'],
]
const kindOf = (key: string): { kind: string; resolve: string } => {
  let best: [string, string, string] | null = null
  for (const m of MAP) if (key.startsWith(m[0]) && (best === null || [...m[0]].length > [...best[0]].length)) best = m
  return best ? { kind: best[1], resolve: best[2] } : { kind: 'info', resolve: 'manual' }
}

// ───── BackupHealth (ملفٌّ نصّيّ؛ المسار الافتراضيّ storage/app/backup-status.txt في نسخة Laravel المعزولة) ─────
export const backupPath = () => resolve(pocRoot, 'laravel-ref/storage/app/backup-status.txt')
const lines = (txt: string) => txt.trim().split(/\r\n|\n|\r|\v|\f|\u0085|\u2028|\u2029/)
const STRICT = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)$/
export function backupProblem(nowMs = Date.now()): { reason: string; last_ok: string | null; detail: string } | null {
  const path = backupPath()
  if (!existsSync(path)) return null
  const ls = lines(readFileSync(path, 'utf8'))
  const status = ls[0] ?? ''
  let lastOk: string | null = null
  for (const l of ls) if (l.startsWith('LAST_OK ')) lastOk = l.slice(8).trim()
  if (lastOk === null) { const m = /^OK .* (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)$/.exec(status); if (m) lastOk = m[1] }
  // Carbon::parse المتساهل: يُدعم الشكل الصارم (UTC)، وما لا يُحلَّل (نصّ عشوائيّ) ⇒ null كما يرمي Carbon
  const sm = lastOk ? STRICT.exec(lastOk) : null
  const at = sm ? Date.UTC(+sm[1], +sm[2] - 1, +sm[3], +sm[4], +sm[5], +sm[6]) : null
  if (at !== null && at > nowMs - 36 * 3600 * 1000) return null
  const failed = status.startsWith('FAIL ')
  const d = at === null ? null : new Date(at)
  const p2 = (n: number) => String(n).padStart(2, '0')
  return {
    reason: failed ? 'failed' : 'stale',
    last_ok: d ? `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}` : null,
    detail: failed ? (status.split(' ')[1] ?? '') : '',
  }
}
export function backupDocuments(): { state: string; at: string | null } | null {
  const path = backupPath()
  if (!existsSync(path)) return null
  for (const l of lines(readFileSync(path, 'utf8'))) {
    if (!l.startsWith('DOCS ')) continue
    const status = l.slice(5)
    if (status.startsWith('OK ')) return null
    const m = /(\d{4}-\d\d-\d\d \d\d:\d\d):\d\d$/.exec(status)
    return { state: status.startsWith('INCONSISTENT ') ? 'inconsistent' : 'failed', at: m ? m[1] : null }
  }
  return null
}

// ───── الشارات ─────
export async function supportBadge(user: any): Promise<number> {
  if (user.role !== 'super_admin') return 0
  const r = await db.query(
    `select count(*) c from support_conversations c where c.status = any($2)
       and exists (select 1 from support_messages m where m.conversation_id = c.id and m.sender_scope = 'business'
                   and m.id > coalesce((select last_read_message_id from support_reads r where r.conversation_id = c.id and r.user_id = $1), 0))`,
    [user.id, C12.panel.supportLive])
  return Number(r.rows[0].c)
}
export async function crmBadge(user: any): Promise<number> {
  const r = await db.query(
    `select count(*) c from crm_leads l where l.status = $2
       and exists (select 1 from crm_messages m where m.lead_id = l.id and m.direction = $3
                   and m.id > coalesce((select last_read_message_id from crm_reads r where r.lead_id = l.id and r.user_id = $1), 0))`,
    [user.id, C12.crmActive, C12.panel.crmIn])
  return Number(r.rows[0].c)
}
const inquiryWhere = `n.user_id is null and n.user_name = $1 and n.body like $2 and n.id > $3`
async function inquiryArgs() {
  const after = Number((await db.query(`select value from settings where business_id is null and key = $1 limit 1`, [C12.panel.unreadAfterKey])).rows[0]?.value ?? 0) || 0
  return [C12.panel.inquiryAuthor, C12.panel.inquiryShape, after]
}
export async function crmLeadsBadge(user: any): Promise<number> {
  const a = await inquiryArgs()
  const r = await db.query(
    `select count(distinct n.lead_id) c from crm_notes n where ${inquiryWhere}
       and n.id > coalesce((select r.last_read_note_id from crm_website_inquiry_reads r where r.lead_id = n.lead_id and r.user_id = $4), 0)`,
    [...a, user.id])
  return Number(r.rows[0].c)
}

// ───── الجرس ─────
type Item = { key: string; text: string; time: string; icon: string; color: string; url: string }
export async function bellFeed(ctx: any, user: any, locale: string): Promise<Record<string, any>> {
  const origin = `${ctx.request.protocol()}://${ctx.request.host()}`
  const route = (p: string) => origin + p
  const now = (await db.query(`select to_char(${nowSql}, ${FMT}) n`)).rows[0].n as string
  const dismissed = new Set<string>((await db.query(`select notif_key from dismissed_notifications where user_id = $1 and created_at >= ${nowSql} - interval '30 days'`, [user.id])).rows.map((r: any) => r.notif_key))
  const items: Item[] = []
  const add = (key: string, item: Omit<Item, 'key'>) => { if (!dismissed.has(key)) items.push({ key, ...item }) }

  const inquiries = async () => {
    const a = await inquiryArgs()
    const latest = (await db.query(
      `select n.lead_id, max(n.id) latest from crm_notes n where ${inquiryWhere} group by n.lead_id order by max(n.id) desc limit ${Math.max(LIMIT * 5, 30)}`, a)).rows
    if (!latest.length) return
    const ids = latest.map((r: any) => Number(r.lead_id))
    const read = new Map<number, number>((await db.query('select lead_id, last_read_note_id from crm_website_inquiry_reads where user_id = $1 and lead_id = any($2)', [user.id, ids])).rows.map((r: any) => [Number(r.lead_id), Number(r.last_read_note_id)]))
    const unread = latest.filter((r: any) => Number(r.latest) > (read.get(Number(r.lead_id)) ?? 0))
    const order = unread.map((r: any) => Number(r.lead_id))
    if (!order.length) return
    const leads = (await db.query(
      `select l.*, u.name as assignee_name, (select min(t.due_at) from crm_tasks t where t.lead_id = l.id and t.status = 'open') as next_due,
              to_char((select min(t.due_at) from crm_tasks t where t.lead_id = l.id and t.status = 'open'), 'YYYY-MM-DD HH24:MI') as next_due_fmt
         from crm_leads l left join users u on u.id = l.assigned_to and u.deleted_at is null where l.id = any($1)`, [order])).rows
    leads.sort((x: any, y: any) => order.indexOf(Number(x.id)) - order.indexOf(Number(y.id)))
    for (const l of leads.slice(0, LIMIT)) {
      const lt = latest.find((r: any) => Number(r.lead_id) === Number(l.id))
      const name = String(l.name || l.business_name || (filled(l.phone_raw) ? l.phone_raw : l.phone) || '')
      add(`crm-inquiry-${l.id}-${lt.latest}`, {
        text: [
          trp(locale, 'طلب تواصل جديد من الموقع: :name', { name }),
          trp(locale, 'المرحلة: :s', { s: tr(locale, C12.crm.stageLabel[l.stage] ?? l.stage) }),
          l.assignee_name ? trp(locale, 'المسؤول: :n', { n: l.assignee_name }) : tr(locale, 'بلا مسؤول'),
          l.next_due_fmt ? trp(locale, 'المهمة التالية: :d', { d: l.next_due_fmt }) : null,
        ].filter((x) => x !== null && x !== '').join(' · '),
        time: tr(locale, 'غير مقروء'), icon: 'globe', color: 'info', url: route(`/super-admin/crm/leads/${l.id}`),
      })
    }
  }

  if (user.role === 'platform_sales') {
    await inquiries()
  } else if (user.role === 'super_admin') {
    // WhatsAppSender::bell / WhatsAppClientLinks::recent: حالتها (مشاكل الأرقام، اعتماد المرسِل) غير منقولة — تُرفض حين توجد صفوفها
    const wa = (await db.query(`select (select count(*) from whatsapp_connections) c, (select count(*) from whatsapp_sender_adoptions) a, (select count(*) from whatsapp_client_links) l`)).rows[0]
    if (Number(wa.c) + Number(wa.a) + Number(wa.l) > 0) throw new NotPortedData('whatsapp sender bell / client links (WhatsAppSender::bell, WhatsAppClientLinks::recent)')

    const waiting = (await db.query(
      `select c.id, b.name as bname, to_char(c.last_message_at, ${FMT}) as lm, extract(epoch from (c.last_message_at at time zone '${TZ}'))::bigint as ts
         from support_conversations c left join businesses b on b.id = c.business_id
        where c.status = any($2) and (c.assigned_to = $1 or c.assigned_to is null)
        order by case when c.assigned_to is null then 1 else 0 end, c.last_message_at desc nulls first limit ${LIMIT}`, [user.id, C12.panel.supportLive])).rows
    const ids = waiting.map((c: any) => Number(c.id))
    const reads = new Map<number, number>((await db.query('select conversation_id, last_read_message_id from support_reads where conversation_id = any($1) and user_id = $2', [ids, user.id])).rows.map((r: any) => [Number(r.conversation_id), Number(r.last_read_message_id)]))
    const said = new Map<number, number>((await db.query(`select conversation_id, max(id) last_id from support_messages where conversation_id = any($1) and sender_scope = 'business' group by conversation_id`, [ids])).rows.map((r: any) => [Number(r.conversation_id), Number(r.last_id)]))
    for (const c of waiting) {
      if ((said.get(Number(c.id)) ?? 0) <= (reads.get(Number(c.id)) ?? 0)) continue
      add(`support-${c.id}-${c.ts ?? ''}`, {
        text: trp(locale, 'رسالة جديدة من :name', { name: c.bname ?? '—' }), time: c.lm ? diffForHumans(c.lm, now, locale) : '',
        icon: 'message-square', color: 'info', url: route(`/super-admin/conversations?conversation=${c.id}`),
      })
    }

    const signups = (await db.query(
      `select b.id, b.name, b.owner_name, to_char(b.created_at, ${FMT}) as cr, to_char(b.ends_at, 'DD-MM-YYYY') as ends_fmt, p.name as plan_name
         from businesses b left join plans p on p.id = b.plan_id
        where b.is_demo = false and b.registration_source = $1 and b.created_at >= ${nowSql} - interval '7 days' order by b.id desc limit ${LIMIT}`, [C12.panel.selfSignup])).rows
    for (const b of signups) {
      add(`self-signup-business-${b.id}`, {
        text: trp(locale, 'تسجيل جديد من الموقع: :shop — :owner', { shop: b.name, owner: filled(b.owner_name) ? b.owner_name : '—' }),
        time: [b.cr ? diffForHumans(b.cr, now, locale) : null, b.plan_name ? tr(locale, b.plan_name) : null, b.ends_fmt ? trp(locale, 'تجربة حتى :date', { date: b.ends_fmt }) : null].filter((x) => x !== null && x !== '').join(' · '),
        icon: 'user-plus', color: 'success', url: route(`/super-admin/businesses/${b.id}`),
      })
    }

    const backup = backupProblem()
    if (backup) {
      add(`backup-stale-${(backup.last_ok ?? '').replace(/\D/g, '')}`, {
        text: backup.reason === 'failed'
          ? trp(locale, 'لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة، وآخر محاولة فشلت (:step).', { step: backup.detail })
          : tr(locale, 'لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة — لم تُسجَّل محاولة جديدة.'),
        time: backup.last_ok ? trp(locale, 'آخر نجاح: :t (UTC)', { t: backup.last_ok }) : tr(locale, 'لم يُسجَّل نجاح'),
        icon: 'alert-triangle', color: 'danger', url: route('/super-admin/businesses'),
      })
    }
    const docs = backupDocuments()
    if (docs) {
      add(`backup-docs-${(docs.at ?? '').replace(/\D/g, '')}`, {
        text: docs.state === 'inconsistent'
          ? tr(locale, 'نسخة مستندات المنصّة ناقصة: ملفٌّ تذكره قاعدة البيانات غير موجود أو تغيّر محتواه.')
          : tr(locale, 'نسخة مستندات المنصّة (الفواتير الأصلية والاتفاقيات الموقّعة) لم تكتمل، ونسخة قاعدة البيانات سليمة.'),
        time: docs.at ? trp(locale, 'آخر محاولة: :t (UTC)', { t: docs.at }) : '',
        icon: 'alert-triangle', color: 'danger', url: route('/super-admin/businesses'),
      })
    }

    const signed = (await db.query(
      `select d.id, d.number, d.client, to_char(d.signed_at, ${FMT}) as sg from platform_documents d
        where d.status = $1 and d.signed_at >= ${nowSql} - interval '7 days' order by d.signed_at desc limit ${LIMIT}`, [C12.panel.docSigned])).rows
    for (const d of signed) {
      const client = typeof d.client === 'string' ? JSON.parse(d.client) : d.client
      add(`document-signed-${d.id}`, {
        text: trp(locale, 'وقّع :client المستند :number', { client: client?.biz ?? client?.name ?? '—', number: d.number }),
        time: d.sg ? diffForHumans(d.sg, now, locale) : '', icon: 'badge-check', color: 'success', url: route(`/super-admin/documents/${d.id}`),
      })
    }

    await inquiries()

    const subs = (await db.query(
      `select s.id, b.name as bname, to_char(s.ends_at, 'YYYY-MM-DD') as ends_fmt from subscriptions s left join businesses b on b.id = s.business_id
        where s.ends_at is not null and s.ends_at >= (${nowSql})::date and s.ends_at <= (${nowSql})::date + 30 order by s.ends_at limit ${LIMIT}`)).rows
    for (const s of subs) add(`sub-${s.id}`, { text: trp(locale, 'اشتراك «:name» ينتهي قريبًا', { name: s.bname ?? '—' }), time: s.ends_fmt, icon: 'badge-x', color: 'warning', url: route('/super-admin/subscriptions') })
  }

  const rows = items.map((i) => ({ ...i, ...kindOf(i.key) }))
  const door = user.role === 'super_admin' ? '/super-admin/notifications' : '/super-admin/crm/notifications'
  return { items: rows.slice(0, ROWS), count: rows.length, snoozed: [], done: [], at: door }
}

/** الخصائص المشتركة لمن لا متجر له. null لغير فريق المنصّة */
export async function platformShared(ctx: any, user: any, locale: string): Promise<Record<string, any>> {
  const reads = (user.role === 'super_admin' || user.role === 'platform_sales') && (await blockReason(user)) === null
  return {
    context: null, posCashier: null, reportPages: null, liveStamp: null, whatsappInboxBadge: 0,
    supportBadge: user.role === 'platform_sales' ? 0 : await supportBadge(user),
    crmBadge: reads ? await crmBadge(user) : 0,
    crmLeadsBadge: reads ? await crmLeadsBadge(user) : 0,
    notifications: reads ? await bellFeed(ctx, user, locale) : null,
  }
}
