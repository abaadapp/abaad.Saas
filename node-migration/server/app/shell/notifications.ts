/** C10 — NotificationController: قراءةُ الجرس، وإخفاءُ خبرٍ، ومتابعةُ إجراءٍ (رُئي، أُجّل، أُنجز، أُعيد)، وسجلُّ ما مضى */
import * as rules from '../core/validation/generated/notification_controller.js'
import { tillOf } from '../reports/sales.js'
import { customerLabel } from '../reports/context.js'
import type { Locale } from '../reports/php.js'
import { NOW } from '../settings/activity.js'
import { C } from '../settings/constants.js'
import * as P from '../settings/permissions.js'
import { all, first } from '../settings/rows.js'
import { db, K } from '../t4/env.js'
import { allNotifications, AUTO, notificationFeed, TASK, type Item } from './bell.js'
import { route } from './auth.js'
import { reading } from './pages.js'
import type { Handler, Reply, Web } from './web.js'

type Row = Record<string, any>
const ISO = (column: string) => `to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS"+04:00"')`
const ok = (outcome: string, more: Row = {}): Reply => ({ json: { ok: true, outcome, ...more } })
const refused = (outcome: string, status: number, reason: string, more: Row = {}): Reply => ({
  json: { ok: false, outcome, reason, ...more },
  status,
})

async function lastOrder(w: Web): Promise<Row | null> {
  const { branch } = await tillOf(reading(w), w.session.get('current_branch'))
  return first(
    `select id, number, customer_name, total from orders where business_id = $1 and is_held = false and status <> $2 and ($3::bigint is null or branch_id = $3) order by id desc limit 1`,
    [w.bid, C.ORDER_CANCELLED, branch]
  )
}
export const feed: Handler = async (w) => {
  // ومن لا متجرَ له فلا آخرَ طلبٍ له
  const hidden = !w.bid || (w.user!.flags.boutiquesHold && P.productsOnly(w.user!))
  const latest = hidden ? null : await lastOrder(w)
  const { count, items, snoozed, done } = await notificationFeed(w)
  return {
    json: {
      count,
      items,
      snoozed,
      done,
      latest_order: latest && {
        id: Number(latest.id),
        number: latest.number,
        customer: customerLabel(w.locale as Locale, latest.customer_name),
        total: Number(latest.total),
        url: route('admin.orders.show', { number: latest.number }),
      },
    },
  }
}

const dismissKey = async (w: Web, key: string): Promise<void> => {
  const known = 'select 1 from dismissed_notifications where user_id = $1 and notif_key = $2 limit 1'
  if (await first(known, [w.user!.id, key])) return
  await db.query(
    `insert into dismissed_notifications (user_id, notif_key, created_at, updated_at) values ($1, $2, ${NOW}, ${NOW}) on conflict do nothing`,
    [w.user!.id, key]
  )
}
/** أخبارُ من لا متجرَ له لا تُتابَع: لا يُبحث له عن صفّ، فلا يُكتب صفٌّ بلا متجر */
const mine = async (w: Web, key: string): Promise<Item | null> =>
  !w.bid ? null : (await allNotifications(w)).find((i) => i.key === key) ?? null
export const dismiss: Handler = async (w) => {
  const { key } = await w.request.validateSet(rules.dismiss())
  const item = await mine(w, key)
  if (item?.resolve === AUTO && item.kind === TASK)
    return refused('task', 422, w.t('هذا إجراءٌ يُتابَع لا خبرٌ يُخفى — أنجزه أو أجّله.'))
  await dismissKey(w, key)
  return { json: { ok: true } }
}
export const clear: Handler = async (w) => {
  const items = await allNotifications(w)
  const news = items.filter((i) => i.kind !== TASK)
  for (const { key } of news) await dismissKey(w, key)
  return { json: { ok: true, hidden: news.length, kept: items.length - news.length } }
}

// ───── حالةُ إجراءٍ عند صاحبه ─────
const openRow = (w: Web, key: string): Promise<Row | null> =>
  first(
    'select * from notification_states where user_id = $1 and business_id = $2 and notif_key = $3 and resolved_at is null limit 1',
    [w.user!.id, w.bid, key]
  )
/** ‎Str::limit($text, 180)‎ بعرض الحروف */
const label = (text: string) => {
  const chars = [...text]
  return chars.length <= 180 ? text : chars.slice(0, 180).join('').trimEnd() + '...'
}
/** الدورةُ المفتوحة، أو دورةٌ جديدة. سباقُ الفتح يحسمه الفهرسُ الفريد، وشرطُ الإدراج يمنع دورةً ثانيةً بعد دورةٍ فُتحت لتوّها (C10-7) */
async function stateOf(w: Web, item: Item): Promise<Row> {
  const known = await openRow(w, item.key)
  if (known) return known
  const { rows } = await db.query(
    `insert into notification_states (business_id, user_id, notif_key, cycle, label, url, created_at, updated_at)
     select $1::bigint, $2::bigint, $3::varchar, coalesce((select max(cycle) from notification_states where user_id = $2::bigint and notif_key = $3::varchar), 0) + 1, $4, $5, ${NOW}, ${NOW}
      where not exists (select 1 from notification_states where user_id = $2::bigint and business_id = $1::bigint and notif_key = $3::varchar and resolved_at is null)
     on conflict do nothing returning *`,
    [w.bid, w.user!.id, item.key, label(item.text), item.url ?? null]
  )
  return rows[0] ?? (await openRow(w, item.key))!
}
const save = (id: unknown, set: string, ...params: unknown[]) =>
  first(
    `update notification_states set ${set}, updated_at = ${NOW} where id = $1 returning ${ISO('snooze_until')} as until`,
    [id, ...params]
  )
export const open: Handler = async (w) => {
  const { key } = await w.request.validateSet(rules.open())
  const item = await mine(w, key)
  if (item?.kind !== TASK) return ok('gone')
  const row = await stateOf(w, item)
  if (row.seen_at === null) await save(row.id, `seen_at = ${NOW}`)
  return ok('seen')
}
export const done: Handler = async (w) => {
  const { key } = await w.request.validateSet(rules.done())
  const item = await mine(w, key)
  if (!item) {
    const row = await openRow(w, key)
    if (!row) return ok('gone')
    await save(row.id, `done_at = ${NOW}, resolved_at = ${NOW}`)
    return ok('done')
  }
  if (item.kind !== TASK)
    return refused('info', 422, w.t('هذا إشعارٌ للعلم لا إجراءٌ يُنجَز — يمكنك إخفاؤه.'))
  if (item.resolve === AUTO)
    return refused(
      'unresolved',
      409,
      w.t('ما زالت المشكلة قائمة: :what', { what: item.text }),
      { url: item.url ?? null }
    )
  const row = await stateOf(w, item)
  await save(row.id, `done_at = ${NOW}, snooze_until = null`)
  return ok('done')
}
export const snooze: Handler = async (w) => {
  const { key, minutes } = await w.request.validateSet(rules.snooze())
  const item = await mine(w, key)
  if (!item) return ok('gone')
  if (item.kind !== TASK)
    return refused('info', 422, w.t('هذا إشعارٌ للعلم لا إجراءٌ يُؤجَّل — يمكنك إخفاؤه.'))
  const row = await stateOf(w, item)
  const set = `snooze_until = ${NOW} + $2 * interval '1 minute', done_at = null`
  const saved = await save(row.id, set, Number(minutes))
  return ok('snoozed', { until: saved!.until })
}
export const reopen: Handler = async (w) => {
  const { key } = await w.request.validateSet(rules.reopen())
  const row = await openRow(w, key)
  if (!row) return ok('gone')
  if (row.done_at !== null || row.snooze_until !== null)
    await save(row.id, 'done_at = null, snooze_until = null')
  return ok('active')
}
export const history: Handler = async (w) => {
  const rows = await all(
    `select *, ${ISO('resolved_at')} as at from notification_states where user_id = $1 and business_id = $2
        and resolved_at >= (now() at time zone '${K.APP_TZ}') - interval '30 days' order by resolved_at desc limit 50`,
    [w.user!.id, w.bid]
  )
  const items = rows.map((r) => ({
    key: r.notif_key,
    text: r.label,
    url: r.url,
    state: r.done_at !== null ? 'done' : 'auto',
    at: r.at,
  }))
  return { json: { items } }
}
