/**
 * C10 — جرسُ من لا متجر له: فرعا مدير المنصّة وموظّف مبيعاتها من ‎Demo::buildNotifications‎ بترتيبهما.
 * الشاراتُ وملفُّ حالة النسخ من T12 ‏(t12/panel_props.ts)، والحكمُ على أرقام واتساب من whatsapp_news.ts.
 */
import { all, scalar } from '../settings/rows.js'
import { backupDocuments, backupProblem } from '../t12/panel_props.js'
import { C12 } from '../t12/shared.js'
import { db, K } from '../t4/env.js'
import { route } from './auth.js'
import type { BellReader, Draft } from './bell.js'
import { S } from './constants.js'
import { rawRows } from './tenant_tables.js'
import { linkedByLink, senderNews } from './whatsapp_news.js'

type Row = Record<string, any>
export type Desk = {
  w: BellReader
  limit: number
  add: (key: string, item: Draft) => void
  ago: (at: string | null) => string | null
}
const DAY = `(now() at time zone '${K.APP_TZ}')`
const { SIGNUP_DAYS } = S.BELL
/** ‎implode(' · ', array_filter(…))‎ */
const joined = (parts: (string | null)[]) => parts.filter((p) => p && p !== '0').join(' · ')
const digits = (v: string | null) => (v ?? '').replace(/\D/g, '')
const rows = (sql: string, ...params: unknown[]): Promise<Row[]> => rawRows(db, sql, params)
const plain = (v: any): Row => (typeof v === 'string' ? JSON.parse(v) : v) ?? {}

/** CrmWebsiteInquiries::unreadLeads — صفٌّ لكلّ عميلٍ لم يقرأ هذا الموظّفُ آخرَ طلباته من الموقع */
async function inquiries({ w, limit, add }: Desk): Promise<void> {
  const after = await scalar('select value from settings where business_id is null and key = $1 limit 1', [
    C12.panel.unreadAfterKey,
  ])
  const found = await rows(
    `select n.lead_id, max(n.id) as latest,
            max(n.id) > coalesce((select r.last_read_note_id from crm_website_inquiry_reads r where r.lead_id = n.lead_id and r.user_id = $4 limit 1), 0) as unread
       from crm_notes n where n.user_id is null and n.user_name = $1 and n.body like $2 and n.id > $3
      group by n.lead_id order by max(n.id) desc limit ${Math.max(limit * 5, 30)}`,
    C12.panel.inquiryAuthor,
    C12.panel.inquiryShape,
    Number.parseInt(after ?? '0', 10) || 0,
    w.user!.id
  )
  const latest = new Map(found.filter((r) => r.unread).map((r) => [Number(r.lead_id), Number(r.latest)]))
  if (!latest.size) return
  const leads = await rows(
    `select l.id, l.name, l.business_name, l.phone_raw, l.phone, l.stage, u.name as assignee,
            (select to_char(min(t.due_at), 'YYYY-MM-DD HH24:MI') from crm_tasks t where t.lead_id = l.id and t.status = 'open') as due
       from crm_leads l left join users u on u.id = l.assigned_to and u.deleted_at is null where l.id = any($1)`,
    [...latest.keys()]
  )
  const order = [...latest.keys()]
  leads.sort((a, b) => order.indexOf(Number(a.id)) - order.indexOf(Number(b.id)))
  const said = (v: string | null) => (v === '0' ? '' : (v ?? ''))
  for (const l of leads.slice(0, limit)) {
    const name = said(l.name) || said(l.business_name) || said(l.phone_raw) || (l.phone ?? '')
    add(`crm-inquiry-${l.id}-${latest.get(Number(l.id))}`, {
      text: joined([
        w.t('طلب تواصل جديد من الموقع: :name', { name }),
        w.t('المرحلة: :s', { s: w.t(C12.crm.stageLabel[l.stage] ?? l.stage) }),
        l.assignee !== null ? w.t('المسؤول: :n', { n: l.assignee }) : w.t('بلا مسؤول'),
        l.due && w.t('المهمة التالية: :d', { d: l.due }),
      ]),
      time: w.t('غير مقروء'),
      icon: 'globe',
      color: 'info',
      url: route('super-admin.crm.leads.show', { id: l.id }),
    })
  }
}
/** محادثاتٌ فيها رسالةُ متجرٍ لم يقرأها هذا المدير: المعيّنةُ له أوّلًا، ولا تُعرض عليه المعيّنةُ لغيره */
async function support({ w, limit, add, ago }: Desk): Promise<void> {
  const waiting = await rows(
    `select c.id, b.name as shop, c.last_message_at, extract(epoch from c.last_message_at at time zone '${K.APP_TZ}')::bigint as at,
            coalesce((select max(m.id) from support_messages m where m.conversation_id = c.id and m.sender_scope = 'business'), 0)
              > coalesce((select r.last_read_message_id from support_reads r where r.conversation_id = c.id and r.user_id = $1 limit 1), 0) as unread
       from support_conversations c left join businesses b on b.id = c.business_id
      where c.status = any($2) and (c.assigned_to = $1 or c.assigned_to is null)
      order by case when c.assigned_to is null then 1 else 0 end, c.last_message_at desc limit $3`,
    w.user!.id,
    C12.panel.supportLive,
    limit
  )
  for (const c of waiting)
    if (c.unread)
      add(`support-${c.id}-${c.at ?? ''}`, {
        text: w.t('رسالة جديدة من :name', { name: c.shop ?? '—' }),
        time: ago(c.last_message_at),
        icon: 'message-square',
        color: 'info',
        url: `${route('super-admin.conversations.index')}?conversation=${c.id}`,
      })
}
/** من فتح متجرَه بنفسه من الموقع في آخر أيّام */
async function signups({ w, limit, add, ago }: Desk): Promise<void> {
  const shops = await rows(
    `select b.id, b.name, b.owner_name, b.created_at, to_char(b.ends_at, 'DD-MM-YYYY') as ends, p.name as plan
       from businesses b left join plans p on p.id = b.plan_id
      where b.is_demo = false and b.registration_source = $1 and b.created_at >= ${DAY} - $2 * interval '1 day' order by b.id desc limit $3`,
    C12.panel.selfSignup,
    SIGNUP_DAYS,
    limit
  )
  for (const b of shops) {
    const owner = b.owner_name && b.owner_name !== '0' ? b.owner_name : '—'
    add(`self-signup-business-${b.id}`, {
      text: w.t('تسجيل جديد من الموقع: :shop — :owner', { shop: b.name, owner }),
      time: joined([ago(b.created_at), b.plan && w.t(b.plan), b.ends && w.t('تجربة حتى :date', { date: b.ends })]),
      icon: 'user-plus',
      color: 'success',
      url: route('super-admin.businesses.show', { id: b.id }),
    })
  }
}
/** النسخُ اليوميّ: قاعدةُ البيانات، ثمّ مستنداتُ المنصّة */
function backups({ w, add }: Desk): void {
  const alarm = { icon: 'alert-triangle', color: 'danger', url: route('super-admin.businesses.index') }
  const failed = backupProblem()
  if (failed)
    add(`backup-stale-${digits(failed.last_ok)}`, {
      text:
        failed.reason === 'failed'
          ? w.t('لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة، وآخر محاولة فشلت (:step).', { step: failed.detail })
          : w.t('لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة — لم تُسجَّل محاولة جديدة.'),
      time: failed.last_ok ? w.t('آخر نجاح: :t (UTC)', { t: failed.last_ok }) : w.t('لم يُسجَّل نجاح'),
      ...alarm,
    })
  const docs = backupDocuments()
  if (docs)
    add(`backup-docs-${digits(docs.at)}`, {
      text: w.t(
        docs.state === 'inconsistent'
          ? 'نسخة مستندات المنصّة ناقصة: ملفٌّ تذكره قاعدة البيانات غير موجود أو تغيّر محتواه.'
          : 'نسخة مستندات المنصّة (الفواتير الأصلية والاتفاقيات الموقّعة) لم تكتمل، ونسخة قاعدة البيانات سليمة.'
      ),
      time: docs.at ? w.t('آخر محاولة: :t (UTC)', { t: docs.at }) : '',
      ...alarm,
    })
}
async function signed({ w, limit, add, ago }: Desk): Promise<void> {
  const documents = await rows(
    `select id, number, client, signed_at from platform_documents where status = $1 and signed_at >= ${DAY} - interval '7 days' order by signed_at desc limit $2`,
    C12.panel.docSigned,
    limit
  )
  for (const d of documents) {
    const client = plain(d.client)
    add(`document-signed-${d.id}`, {
      text: w.t('وقّع :client المستند :number', { client: client.biz ?? client.name ?? '—', number: d.number }),
      time: ago(d.signed_at),
      icon: 'badge-check',
      color: 'success',
      url: route('super-admin.documents.show', { id: d.id }),
    })
  }
}
/** أرقامُ المتاجر: ما تعطّل، وما ينتظر التاجرَ أو الفريق، وما اعتُمد، وما رُبط من رابطٍ أرسله الفريق */
async function numbers({ w, limit, add, ago }: Desk): Promise<void> {
  const report = (e: unknown) => w.http.logger.error({ err: e }, 'WhatsAppSender::bell')
  const news = await senderNews(limit, null, ['merchant', 'abaad'], w.locale, report)
  const links = await linkedByLink(limit, null)
  const ids = [...news.broken, ...news.waiting, ...news.adopted, ...links].map((r) => r.business_id)
  if (!ids.length) return
  const shops = new Map(
    (await all('select id, name from businesses where id = any($1)', [ids])).map((b) => [Number(b.id), b.name])
  )
  const tell = (key: string, bid: unknown, text: string, r: Row, time: string | null, color: string) =>
    add(key, {
      text: w.t(text, { shop: shops.get(Number(bid)) ?? '—', ...r }),
      time,
      icon: 'message-circle',
      color,
      url: route('super-admin.businesses.show', { id: Number(bid) }),
    })
  for (const b of news.broken)
    tell(`wa-sender-down-${b.id}`, b.business_id, 'رسائل واتساب «:shop» لا تخرج: :why', { why: b.why }, b.since ?? w.t('الآن'), 'danger')
  for (const r of news.waiting)
    tell(`wa-sender-wait-${r.id}`, r.business_id, 'رقم واتساب «:shop» مربوط ولم يصر رقم إرساله بعد: :why', { why: r.why }, ago(r.stamp), 'warning')
  for (const r of news.adopted)
    tell(`wa-sender-on-${r.id}`, r.business_id, 'رسائل «:shop» تخرج من رقمه :phone — اعتُمد تلقائيًّا', { phone: r.phone || '—' }, ago(r.stamp), 'success')
  for (const l of links)
    tell(`wa-client-link-${l.id}`, l.business_id, 'ربط «:shop» رقم واتساب :phone من الرابط الذي أُرسل له', { phone: l.connected_phone || '—' }, ago(l.stamp), 'success')
}
async function subscriptions({ w, limit, add }: Desk): Promise<void> {
  const ending = await rows(
    `select s.id, b.name as shop, to_char(s.ends_at, 'YYYY-MM-DD') as ends from subscriptions s left join businesses b on b.id = s.business_id
      where s.ends_at::date between ${DAY}::date and (${DAY} + interval '30 days')::date order by s.ends_at limit $1`,
    limit
  )
  for (const s of ending)
    add(`sub-${s.id}`, {
      text: w.t('اشتراك «:name» ينتهي قريبًا', { name: s.shop ?? '—' }),
      time: s.ends,
      icon: 'badge-x',
      color: 'warning',
      url: route('super-admin.subscriptions.index'),
    })
}

/** موظّفُ المبيعات: طلباتُ الموقع وحدَها. ومديرُ المنصّة: كلُّ ما سبق */
export async function platformNews(desk: Desk): Promise<void> {
  if (desk.w.user!.role === 'platform_sales') return inquiries(desk)
  await support(desk)
  await signups(desk)
  backups(desk)
  await signed(desk)
  await inquiries(desk)
  await numbers(desk)
  await subscriptions(desk)
}
