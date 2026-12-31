/** C10 — محادثاتُ الدعم من لوحة التاجر: HelpController وSupportAttachmentController وما يلزمها من Support\Support */
import type { PoolClient } from 'pg'
import * as rules from '../core/validation/generated/admin_help_controller.js'
import { UploadedFile } from '../core/validation/files.js'
import { isArr } from '../core/validation/php.js'
import { announce } from '../push/push.js'
import { NOW } from '../settings/activity.js'
import { Abort, modelNotFound } from '../settings/http.js'
import { all, exists, first, idParam, insertRow, scalar, transaction } from '../settings/rows.js'
import { db } from '../t4/env.js'
import { resolvePage } from '../t5/php.js'
import { paginator } from './paginator.js'
import { route } from './auth.js'
import { S } from './constants.js'
import { diskDownload, onDisk, storeUpload } from './download.js'
import { abort, type Handler, type Web } from './web.js'

type Row = Record<string, any>
const { CATEGORIES, EXTENSIONS, MAX_FILES, MAX_KB, STATUS, CHANNEL } = S.SUPPORT
const PER_PAGE = 10
const ISO = (column: string) => `to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS"+04:00"')`
const limits = { maxFiles: MAX_FILES, maxKb: MAX_KB, extensions: EXTENSIONS }
/** صاحبُ النشاط يرى محادثات متجره، وغيرُه ما فتحه بنفسه */
const visible = (w: Web, alias = 'c') =>
  `${alias}.business_id = $1 and (${w.user!.role === 'admin'} or ${alias}.opened_by = $2)`
const viewer = (w: Web) => [w.bid, w.user!.id]
/** ‎firstOrFail()‎ بلا معرّف */
const noModel = (model: string) => new Abort(404, `No query results for model [App\\Models\\${model}].`)
async function mine(w: Web): Promise<Row> {
  const { id } = w.http.params
  const row = await first(
    `select c.*, ${ISO('c.created_at')} as opened_at from support_conversations c where ${visible(w)} and c.id = $3`,
    [...viewer(w), idParam(id)]
  )
  if (!row) throw modelNotFound('SupportConversation', id)
  return row
}

export const index: Handler = async (w) => {
  const page = resolvePage(w.query.get('page') ?? undefined)
  const total = await scalar(
    `select count(*)::int from support_conversations c where ${visible(w)}`,
    viewer(w)
  )
  const rows = await all(
    `select c.*, ${ISO('c.last_message_at')} as last_at,
            (select count(*)::int from support_messages m where m.conversation_id = c.id and not m.is_internal and m.sender_scope <> 'business'
               and m.id > coalesce((select r.last_read_message_id from support_reads r where r.conversation_id = c.id and r.user_id = $2), 0)) as unread
       from support_conversations c where ${visible(w)} order by c.last_message_at desc limit $3 offset $4`,
    [...viewer(w), PER_PAGE, (page - 1) * PER_PAGE]
  )
  const conversations = rows.map((c) => ({
    id: Number(c.id),
    reference: c.reference,
    subject: c.subject,
    category: w.t(c.category),
    status: c.status,
    statusLabel: w.t((STATUS as Record<string, string>)[c.status] ?? c.status),
    lastMessageAt: c.last_at,
    unread: c.unread,
  }))
  return {
    page: 'Admin/Help/Index',
    props: {
      conversations: paginator(w, conversations, total, PER_PAGE, page),
      categories: CATEGORIES.map((value) => ({ value, label: w.t(value) })),
      ...limits,
      draft:
        w.query.get('topic') === 'services'
          ? { subject: w.t('الاستفسار عن خدمات أبعاد'), category: 'الحساب والاشتراك' }
          : null,
    },
  }
}
async function markRead(
  conversationId: number,
  userId: number,
  on: Pick<PoolClient, 'query'> = db as any
): Promise<void> {
  // updateOrCreate: يُقرأ ثمّ يُكتب ما تبدّل وحدَه، والسباقُ على الإنشاء يحسمه الفهرسُ الفريد
  const last = '(select coalesce(max(m.id), 0) from support_messages m where m.conversation_id = $1)'
  const key = [conversationId, userId]
  const { rowCount } = await on.query(
    'select 1 from support_reads where conversation_id = $1 and user_id = $2',
    key
  )
  await on.query(
    rowCount
      ? `update support_reads set last_read_message_id = ${last}, updated_at = ${NOW}
          where conversation_id = $1 and user_id = $2 and last_read_message_id is distinct from ${last}`
      : `insert into support_reads (conversation_id, user_id, last_read_message_id, created_at, updated_at)
         values ($1, $2, ${last}, ${NOW}, ${NOW})
         on conflict (conversation_id, user_id) do update set last_read_message_id = excluded.last_read_message_id, updated_at = excluded.updated_at`,
    key
  )
}
const EVENTS: Record<string, string> = {
  reopened: 'أُعيد فتح المحادثة',
  resolved: 'تم حل المحادثة',
  closed: 'أُغلقت المحادثة',
}
export const show: Handler = async (w) => {
  const c = await mine(w)
  await markRead(c.id, w.user!.id)
  const messages = await all(
    `select m.*, ${ISO('m.created_at')} as at, u.name as sender_name,
            (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'size', a.size, 'mime', a.mime) order by a.id), '[]')
               from support_attachments a where a.message_id = m.id) as files
       from support_messages m left join users u on u.id = m.sender_id and u.deleted_at is null
      where m.conversation_id = $1 and not m.is_internal order by m.id`,
    [c.id]
  )
  return {
    page: 'Admin/Help/Show',
    props: {
      conversation: {
        id: Number(c.id),
        reference: c.reference,
        subject: c.subject,
        category: w.t(c.category),
        status: c.status,
        statusLabel: w.t((STATUS as Record<string, string>)[c.status] ?? c.status),
        channelLabel: w.t((CHANNEL as Record<string, string>)[c.channel] ?? c.channel),
        openedAt: c.opened_at,
      },
      messages: messages.map((m) => ({
        id: Number(m.id),
        scope: m.sender_scope,
        body: m.body,
        event: m.event,
        eventText: EVENTS[m.event] ? w.t(EVENTS[m.event]) : null,
        sender: m.sender_scope === 'business' ? (m.sender_name ?? '') : w.t('دعم أبعاد'),
        at: m.at,
        files: m.files.map((a: Row) => ({
          id: a.id,
          name: a.name,
          size: a.size,
          isImage: a.mime.startsWith('image/'),
          url: route('admin.help.attachment', { id: c.id, attachment: a.id }),
        })),
      })),
      ...limits,
    },
  }
}

// ───── الكتابة ─────
/** ‎SUP-السنة-000001‎: آخرُ رقمٍ تحت قفل الصفّ */
async function nextReference(tx: PoolClient): Promise<string> {
  const { rows: now } = await tx.query(`select to_char(${NOW}, 'YYYY') as y`)
  const prefix = `SUP-${now[0].y}-`
  const { rows } = await tx.query(
    'select reference from support_conversations where reference like $1 order by length(reference) desc, reference desc limit 1 for update',
    [prefix + '%']
  )
  const last = rows[0] ? Number.parseInt(rows[0].reference.slice(prefix.length), 10) || 0 : 0
  return prefix + String(last + 1).padStart(6, '0')
}
/** Support::say */
async function say(
  tx: PoolClient,
  conversationId: number,
  senderId: number | null,
  scope: string,
  body: string | null,
  event: { name: string; meta: Row } | null = null
): Promise<number> {
  const id = await insertRow(tx, 'support_messages', {
    conversation_id: conversationId,
    sender_id: senderId,
    sender_scope: scope,
    body,
    is_internal: false,
    event: event?.name ?? null,
    event_meta: event?.meta ?? null,
  })
  if (!event)
    await tx.query(
      `update support_conversations c set last_message_at = m.created_at, updated_at = ${NOW}
         from support_messages m where c.id = $1 and m.id = $2 and c.last_message_at is distinct from m.created_at`,
      [conversationId, id]
    )
  if (senderId) await markRead(conversationId, senderId, tx)
  return id
}
async function attach(tx: PoolClient, w: Web, conversationId: number, messageId: number) {
  const given = w.request.input('files')
  const files = isArr(given) ? given.values() : []
  for (const file of files)
    if (file instanceof UploadedFile)
      await insertRow(tx, 'support_attachments', {
        message_id: messageId,
        disk: 'local',
        path: storeUpload(file, `support/${conversationId}`),
        name: file.name,
        mime: file.clientMime,
        size: file.size(),
      })
}
export const store: Handler = async (w) => {
  const data = await w.request.validateSet(rules.store())
  const made = await transaction(async (tx) => {
    const reference = await nextReference(tx)
    const { rows } = await tx.query(
      `insert into support_conversations (reference, business_id, opened_by, subject, category, channel, status, priority, last_message_at, created_at, updated_at)
       values ($1, $2, $3, $4, $5, 'in_app', 'new', 'normal', ${NOW}, ${NOW}, ${NOW}) returning id`,
      [reference, w.bid, w.user!.id, data.subject, data.category]
    )
    const id = Number(rows[0].id)
    await attach(tx, w, id, await say(tx, id, w.user!.id, 'business', data.body))
    return { id, reference }
  })
  announce('support', made.id, data.body)
  const toast = w.t('وصلت رسالتك — رقم المحادثة :ref', { ref: made.reference })
  return { to: route('admin.help.show', { id: made.id }), with: { toast } }
}
export const reply: Handler = async (w) => {
  const c = await mine(w)
  const data = await w.request.validateSet(rules.reply())
  await transaction(async (tx) => {
    const id = await say(tx, c.id, w.user!.id, 'business', data.body)
    await tx.query(
      `update support_conversations set status = 'waiting_abaad', resolved_at = null, closed_at = null, updated_at = ${NOW}
        where id = $1 and (status <> 'waiting_abaad' or resolved_at is not null or closed_at is not null)`,
      [c.id]
    )
    if (['resolved', 'closed'].includes(c.status))
      await say(tx, c.id, null, 'system', null, { name: 'reopened', meta: { from: c.status } })
    await attach(tx, w, c.id, id)
  })
  announce('support', c.id, data.body)
  return { back: true, with: { toast: w.t('أُرسلت') } }
}
export const file: Handler = async (w) => {
  const { id, attachment } = w.http.params
  const known = 'select 1 from support_conversations c where c.id = $1'
  if (!(await exists(known, [idParam(id)]))) throw modelNotFound('SupportConversation', id)
  const seen = `select 1 from support_conversations c where ${visible(w)} and c.id = $3`
  if (!(await exists(seen, [...viewer(w), idParam(id)]))) abort(404)
  const row = await first(
    `select a.* from support_attachments a join support_messages m on m.id = a.message_id
      where a.id = $1 and m.conversation_id = $2 and not m.is_internal`,
    [idParam(attachment), idParam(id)]
  )
  if (!row) throw noModel('SupportAttachment')
  if (!onDisk(row!.path)) abort(404)
  return diskDownload(row!.path, row!.name)
}
