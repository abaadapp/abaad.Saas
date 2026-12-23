/** C8 — صفُّ الطلب كما يجده المتحكّم، وما يُقرأ منه: مكتملٌ لا معلَّق، في الفرع المختار إن اختير */
import { C } from '../constants.js'
import { trim } from '../../core/validation/php.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { rawurlencode } from '../../t5/php.js'
import { Abort, routeUrl, type Ctx } from '../../settings/http.js'
import { NOW, randomToken } from '../../settings/activity.js'
import { all, exists, first, rowCount, scalar } from '../../settings/rows.js'
import { currentBranchId } from '../../t5/shared.js'
import { isFilled } from './php.js'

export type Row = Record<string, any>
export const ORDER = `select o.*, to_char(o.scheduled_for, 'YYYY-MM-DD HH24:MI:SS') as scheduled_for,
  to_char(o.scheduled_until, 'YYYY-MM-DD HH24:MI:SS') as scheduled_until, to_char(o.ordered_at, 'YYYY-MM-DD HH24:MI:SS') as ordered_at,
  to_char(o.confirmed_at, 'YYYY-MM-DD HH24:MI:SS') as confirmed_at, to_char(o.left_shop_at, 'YYYY-MM-DD HH24:MI:SS') as left_shop_at,
  to_char(o.status_notice_at, 'YYYY-MM-DD HH24:MI:SS') as status_notice_at,
  to_char(o.review_request_sent_at, 'YYYY-MM-DD HH24:MI:SS') as review_request_sent_at,
  c.phone as customer_phone from orders o left join customers c on c.id = o.customer_id and c.deleted_at is null`
const missing = () => new Abort(404, 'No query results for model [App\\Models\\Order].')
/** ما يصل من المسار: UTF-8 فاسدٌ لا يطابق رقمًا */
export const numberOf = (c: Ctx): string => String(c.http.params.number)

export async function findOrder(c: Ctx, anyBranch = false): Promise<Row> {
  const branch = anyBranch ? null : await currentBranchId(c.bid, c.session)
  const row = await first(
    `${ORDER} where o.business_id = $1 and o.is_held = false and o.number = $2 and ($3::bigint is null or o.branch_id = $3) limit 1`,
    [c.bid, numberOf(c), branch]
  )
  if (!row) throw missing()
  return row
}
export const iso = (v: string | null): string | null => (v === null ? null : `${v.replace(' ', 'T')}+04:00`)
export const fulfilled = (status: string): boolean =>
  (C.STATUS.FULFILLED as string[]).includes(status)

export const shopNameOf = async (c: Ctx): Promise<string> =>
  (await scalar('select name from businesses where id = $1', [c.bid])) ?? c.t('متجري')

// ───── OrderNotice ─────
type Event = keyof typeof C.NOTICE.LINES
/** هاتفُ من يُبلَّغ: العميلُ، وإلّا المستلِمُ ما لم يكن الطلبُ هديّة */
export const noticePhone = (o: Row): string | null =>
  whatsappPhone(o.customer_phone && o.customer_phone !== '0' ? o.customer_phone : o.is_gift ? null : o.recipient_phone)
export async function noticeText(c: Ctx, o: Row, event: Event): Promise<string> {
  const shop = await scalar('select name from businesses where id = $1', [o.business_id])
  return `${shop || c.t('متجر')}\n${c.t(C.NOTICE.LINES[event], { number: String(o.number) })}`
}
export type Notice = {
  event: Event | null
  show: boolean
  reason: string | null
  preparedAt: string | null
}
export async function noticeState(c: Ctx, o: Row | null): Promise<Notice> {
  const event = o ? ((C.NOTICE.EVENTS as Record<string, Event>)[o.status] ?? null) : null
  if (o === null || event === null) return { event: null, show: false, reason: null, preparedAt: null }
  const key = C.NOTICE.KEYS[event]
  const saved = await scalar(
    'select value from settings where business_id = $1 and key = $2 order by id desc limit 1',
    [o.business_id, key]
  )
  const hidden = (reason: string): Notice => ({ event, show: false, preparedAt: null, reason })
  if ((saved ?? (C.NOTICE.DEFAULTS as Record<string, string>)[key]) === '0')
    return hidden(c.t('إشعار :event مُطفأ في إعداداتك', { event: c.t(C.NOTICE.LABELS[event]) }))
  if (noticePhone(o) === null) return hidden(c.t('لا رقم واتساب لهذا الطلب'))
  const stamped = o.status_notice_event === event ? iso(o.status_notice_at) : null
  return { event, show: true, reason: null, preparedAt: stamped }
}

// ───── Google وReviewInvite ─────
/** BranchGoogle::reviewUrl لفرع الطلب، أو null */
export async function googleReviewUrl(c: Ctx, o: Row): Promise<string | null> {
  if (!o.branch_id) return null
  const place = await scalar(
    `select p.place_id from branch_google_places p join branches b on b.id = p.branch_id
      where b.business_id = $1 and b.id = $2 and b.deleted_at is null and p.unlinked_at is null limit 1`,
    [c.bid, o.branch_id]
  )
  if (place === null) return null
  const text = trim(String(place))
  const id = /^[A-Za-z0-9_-]{20,}$/.test(text)
    ? text
    : (/place_id[:=]([A-Za-z0-9_-]{20,})/.exec(text)?.[1] ??
      /placeid=([A-Za-z0-9_-]{20,})/i.exec(text)?.[1])
  return id ? `https://search.google.com/local/writereview?placeid=${id}` : null
}
/** ReviewInvite::written: كلُّ صنفٍ في الطلب كُتب رأيُه، أو الطلبُ نفسُه إن لم يكن فيه صنفٌ قائم */
export async function reviewWritten(o: Row): Promise<boolean> {
  const items = await all(
    `select exists (select 1 from reviews r where r.order_item_id = i.id and r.type = 'product') as done
      from order_items i join products p on p.id = i.product_id
      where i.order_id = $1 and p.business_id = $2 and p.deleted_at is null`,
    [o.id, o.business_id]
  )
  if (items.length) return items.every((i) => i.done)
  return exists("select 1 from reviews where order_id = $1 and type = 'order' limit 1", [o.id])
}
/** ReviewInvite::url: الرمزُ يُكتب مرّةً ولا يُبدَّل ولو تزامن طلبان */
export async function reviewUrl(c: Ctx, o: Row): Promise<string> {
  if (isFilled(o.review_token)) return routeUrl('review.write', { token: o.review_token })
  c.wrote = true
  await rowCount(
    `update orders set review_token = $2, updated_at = ${NOW} where id = $1 and review_token is null`,
    [o.id, randomToken(22)]
  )
  const token = await scalar('select review_token from orders where id = $1', [o.id])
  return routeUrl('review.write', { token })
}
export const whatsappLink = (phone: string, text: string): string =>
  `https://wa.me/${phone}?text=${rawurlencode(text)}`
