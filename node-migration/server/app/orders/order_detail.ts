/** C8 — أفعالُ صفحة الطلب التي لا تمسّ مالًا ولا مخزونًا: Admin\OrderDetailController. رسائلُ واتساب روابطُ يفتحها التاجر، ولا يُرسل شيءٌ من هنا */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_order_detail_controller.js'
import { whatsappPhone } from '../core/validation/custom_rules.js'
import { numberFormat, fl } from '../reports/php.js'
import { db } from '../t4/env.js'
import { logActivity, NOW } from '../settings/activity.js'
import { back, type Ctx, type Reply } from '../settings/http.js'
import { saveRow, scalar, transaction } from '../settings/rows.js'
import { C } from './constants.js'
import * as O from './support/order.js'
import { dateTimeColumn, isFilled, phpBool } from './support/php.js'
import { DELIVERY } from './support/sale_cells.js'

const danger = (c: Ctx, msg: string): Reply => back({ msg: c.t(msg), type: 'danger' })
const NO_PHONE = 'لا رقم واتساب لهذا الطلب — أضِفه في صفحة العميل.'
const log = (c: Ctx, o: O.Row, text: string) =>
  logActivity(db, c, 'updated', text, { subjectId: Number(o.id), subjectType: 'order' })
const prepared = (c: Ctx, msg: string, url: string): Reply =>
  back({ msg: c.t(msg), type: 'info', link: { url, label: c.t('فتح واتساب') } })
const READY = 'جُهِّزت الرسالة — افتح واتساب واضغط «إرسال» فيه.'
const ASKED = 'جُهِّز الطلب — افتح واتساب واضغط «إرسال» فيه.'

export async function send(c: Ctx): Promise<Reply> {
  const o = await O.findOrder(c)
  const phone = O.noticePhone(o)
  if (!phone) return danger(c, NO_PHONE)
  const text = c.t(':shop — فاتورتك رقم :number بمبلغ :amount. شكرًا لك.', {
    shop: await O.shopNameOf(c),
    number: o.number,
    amount: numberFormat(fl(o.total), 3),
  })
  await log(c, o, 'أعدّ إرسال فاتورة الطلب ' + o.number)
  return prepared(c, READY, O.whatsappLink(phone, text))
}

/** GiftOrders::contactLink: هديّةٌ تنتظر موقعَ توصيلها من مستلِمها */
export async function contactRecipient(c: Ctx): Promise<Reply> {
  const o = await O.findOrder(c)
  const waiting =
    o.is_gift &&
    o.fulfillment_type === DELIVERY &&
    o.recipient_location_mode === 'contact_recipient' &&
    !isFilled(o.delivery_address)
  const phone = waiting ? whatsappPhone(o.recipient_phone) : null
  if (!phone) return danger(c, 'لا ينتظر هذا الطلب موقعًا من مستلِمه، أو لا رقمَ صالحًا له.')
  const text = [
    c.t('مرحبًا، لدينا توصيل هدية لكم من متجر :shop 🌷', { shop: await O.shopNameOf(c) }),
    c.t('نرجو إرسال موقع التوصيل المناسب لإكمال الطلب.'),
    c.t('شكرًا لكم.'),
  ].join('\n')
  await log(c, o, `أعدّ رسالةً لمستلِم هديّة الطلب ${o.number} ليُعرف موقعُه`)
  return prepared(c, READY, O.whatsappLink(phone, text))
}

const thanks = async (c: Ctx, ask: string, url: string) =>
  [c.t('شكرًا لطلبك من :shop 🌷', { shop: await O.shopNameOf(c) }), c.t(ask), url].join('\n')

export async function reviewRequest(c: Ctx): Promise<Reply> {
  const o = await O.findOrder(c)
  if (!O.fulfilled(o.status)) return danger(c, 'يُطلب التقييم بعد تسليم الطلب.')
  const url = await O.googleReviewUrl(c, o)
  if (!url) return danger(c, 'اربط فرع هذا الطلب بخرائط Google أوّلًا.')
  const phone = O.noticePhone(o)
  if (!phone) return danger(c, NO_PHONE)
  const text = await thanks(c, 'يسعدنا تقييم تجربتك معنا على Google:', url)
  await db.query(
    `update orders set review_request_sent_at = ${NOW}, updated_at = ${NOW} where id = $1`,
    [o.id]
  )
  await log(c, o, 'أعدّ طلب تقييم Google للطلب ' + o.number)
  return prepared(c, ASKED, O.whatsappLink(phone, text))
}

export async function reviewInvite(c: Ctx): Promise<Reply> {
  const o = await O.findOrder(c)
  if (!O.fulfilled(o.status)) return danger(c, 'يُطلب الرأي بعد تسليم الطلب.')
  if (await O.reviewWritten(o))
    return back({
      msg: c.t('كتب صاحبُ هذا الطلب رأيَه — تجده في تقييمات العملاء.'),
      type: 'info',
    })
  const phone = O.noticePhone(o)
  if (!phone) return danger(c, NO_PHONE)
  const url = await O.reviewUrl(o)
  const text = await thanks(c, 'يسعدنا أن نعرف رأيك — دقيقةٌ واحدة:', url)
  await log(c, o, 'أعدّ طلب رأي الزبون عن الطلب ' + o.number)
  return prepared(c, ASKED, O.whatsappLink(phone, text))
}

export async function statusNotice(c: Ctx): Promise<Reply> {
  const o = await O.findOrder(c)
  const { event, show, reason } = await O.noticeState(c, o)
  if (!show || event === null)
    return back({ msg: reason ?? c.t('لا إشعار لحالة هذا الطلب.'), type: 'danger' })
  await db.query(
    `update orders set status_notice_at = ${NOW}, status_notice_event = $2, updated_at = ${NOW} where id = $1`,
    [o.id, event]
  )
  await log(c, o, 'أعدّ إبلاغ الزبون بحالة الطلب ' + o.number)
  const text = await O.noticeText(c, o, event)
  return prepared(
    c,
    'جُهِّز الإشعار — افتح واتساب واضغط «إرسال» فيه.',
    O.whatsappLink(O.noticePhone(o)!, text)
  )
}

// ───── تفاصيلُ التجهيز (FlowerOrder) ─────
/** FlowerOrder::customOccasions */
export async function customOccasions(bid: number): Promise<string[]> {
  const raw = await scalar(
    "select value from settings where business_id = $1 and key = 'custom_occasions' limit 1",
    [bid]
  )
  let list: unknown = null
  try {
    list = JSON.parse(raw ?? '')
  } catch {
    return []
  }
  if (list === null || typeof list !== 'object') return []
  const words = Object.values(list).map((v) => String(v ?? '').trim())
  return [...new Set(words.filter((v) => v !== ''))].slice(0, 20)
}
export const oneOf = (list: string[]) => `in:${list.map((v) => `"${v.replaceAll('"', '""')}"`).join(',')}`
const FIELDS = [
  'fulfillment_type',
  'recipient_name',
  'recipient_phone',
  'scheduled_for',
  'occasion_type',
  'card_message',
  'sender_name',
  'hide_sender',
  'delivery_address',
  'delivery_notes',
  'internal_notes',
]
const WATCHED: Record<string, string> = {
  scheduled_for: 'موعد التسليم',
  recipient_name: 'اسم المستلِم',
  recipient_phone: 'هاتف المستلِم',
  fulfillment_type: 'نوع التنفيذ',
  delivery_address: 'عنوان التوصيل',
}
/** FlowerOrder::afterValidation على طلبٍ قائم: ما لم يُرسل يُقرأ من الطلب */
function missingFields(c: Ctx, o: O.Row, data: O.Row): Record<string, string> {
  const effective = (k: string) => (Object.hasOwn(data, k) ? data[k] : o[k])
  const errors: Record<string, string> = {}
  if (isFilled(effective('fulfillment_type')) && !isFilled(effective('scheduled_for')))
    errors.scheduled_for = c.t('موعد التسليم مطلوب للطلبات التي تُجهَّز.')
  if (effective('fulfillment_type') !== DELIVERY) return errors
  const required: Record<string, string> = {
    recipient_name: 'اسم المستلِم مطلوب لطلبات التوصيل.',
    recipient_phone: 'رقم المستلِم مطلوب لطلبات التوصيل.',
    ...(o.is_gift && o.recipient_location_mode === 'contact_recipient'
      ? {}
      : { delivery_address: 'عنوان التوصيل مطلوب لطلبات التوصيل.' }),
  }
  for (const [k, message] of Object.entries(required))
    if (!isFilled(effective(k))) errors[k] = c.t(message)
  return errors
}
export async function updateDetails(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const o = await O.findOrder(c)
  const set = rules.update()
  const occasions = [...Object.keys(C.OCCASIONS), ...(await customOccasions(c.bid))]
  const data = await request.validateSet({
    ...set,
    rules: { ...set.rules, occasion_type: ['sometimes', 'nullable', oneOf(occasions)] },
  })
  const errors = missingFields(c, o, data)
  if (Object.keys(errors).length) return { back: true, errors }
  const sent = Object.fromEntries(
    FIELDS.filter((k) => Object.hasOwn(data, k)).map((k) => [k, data[k]])
  )
  const changes: O.Row = { ...sent }
  if ('hide_sender' in changes) changes.hide_sender = phpBool(changes.hide_sender)
  if ('scheduled_for' in changes) {
    changes.scheduled_for = dateTimeColumn(changes.scheduled_for)
    // موعدٌ تبدّل لا يبقى معه وقتُ المتجر الذي اختاره الزبون
    if (changes.scheduled_for !== o.scheduled_for)
      Object.assign(changes, { delivery_slot: null, scheduled_until: null })
  }
  const saved = await transaction((tx) => saveRow(tx, 'orders', o, changes))
  c.wrote ||= Object.keys(saved).length > 0
  const shown = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))
  for (const [k, label] of Object.entries(WATCHED))
    if (k in sent && String(o[k] ?? '') !== String(sent[k] ?? ''))
      await log(c, o, `الطلب ${o.number} — ${c.t(label)}: «${shown(o[k])}» ← «${shown(sent[k])}»`)
  return back({ msg: c.t('حُفظت تفاصيل الطلب'), type: 'success' })
}
