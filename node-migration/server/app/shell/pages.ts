/** C10 — صفحاتٌ وأزرارٌ صغيرة في اللوحة: التهيئة، والهدف الشهريّ، وعملةُ العرض، وختمُ التغيّر، وتنبيهُ أرقام العملاء */
import * as addonRules from '../core/validation/generated/admin_addon_controller.js'
import * as goalRules from '../core/validation/generated/admin_goal_controller.js'
import { addonPayload } from '../products/support/catalog.js'
import { trim } from '../core/validation/php.js'
import { appNow, type Ctx as Reading } from '../reports/context.js'
import { C as R } from '../reports/constants.js'
import { displayMoney } from '../reports/money.js'
import { DAY, his, iso8601, startOfDay, type Locale } from '../reports/php.js'
import { NOW } from '../settings/activity.js'
import { C } from '../settings/constants.js'
import { avatarUrl, modelNotFound } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { all, first, idParam, scalar } from '../settings/rows.js'
import { db } from '../t4/env.js'
import { route } from './auth.js'
import { S } from './constants.js'
import { cacheGet } from './rate_limiter.js'
import { abort, type Handler, type Web } from './web.js'

/** سياقُ قراءة التقارير (C2) من طلبنا */
/** ما يُقرأ من الطلب: فلا يحتاج غيرُ C10 إلى Web كاملٍ ليسأل */
export type Reader = Pick<Web, 'user' | 'bid' | 'locale'>
export const reading = (w: Reader, cap: number | null = R.LIMIT): Reading => ({
  db,
  bid: w.bid,
  locale: w.locale as Locale,
  user: w.user,
  now: appNow(),
  cap,
})
export const money = (w: Reader & { session: { get(key: string): any } }) => displayMoney(reading(w), w.session.get('display_currency'))

// ───── ShopIdentity وVat ─────
const settingsOf = async (bid: number, keys: string[]): Promise<Record<string, string | null>> => {
  const sql = 'select key, value from settings where business_id = $1 and key = any($2) order by id'
  const rows = await all(sql, [bid, keys])
  return Object.fromEntries(rows.map((r) => [r.key, r.value]))
}
/** Vat::enabled — المفتاحُ، وبلا مفتاحٍ يُحكم بيوم فتح المتجر */
export async function vatEnabled(bid: number): Promise<boolean> {
  // مفتاحٌ مخزَّنٌ مرّتين: هذه تقرأ أوّلَ صفٍّ (value)، والخطواتُ تقرأ آخرَه (pluck) — كما في Laravel
  const value = await scalar(
    "select value from settings where business_id = $1 and key = 'vat_enabled' order by id limit 1",
    [bid]
  )
  if (value !== null) return value === '1'
  return (await scalar('select coalesce(created_at < $2::timestamp, false) from businesses where id = $1', [
    bid,
    S.VAT_OFF_FROM,
  ])) as boolean
}
type Shop = Record<string, any>
const named = (name: string) =>
  name !== '' && !(S.IDENTITY_PLACEHOLDERS as string[]).includes(name)
export const identityConfirmed = (b: Shop): boolean =>
  b.identity_confirmed_at !== null || named(trim(b.name ?? ''))
export async function identitySteps(w: Web, b: Shop) {
  const s = await settingsOf(w.bid, ['vat_number', 'vat_enabled'])
  const has = (v: unknown) => trim(String(v ?? '')) !== ''
  const step = (key: string, label: string, done: boolean, required = false) => ({
    key,
    label: w.t(label),
    done,
    required,
  })
  return [
    step('name', 'اسم المتجر', named(trim(b.name ?? '')), true),
    step('vat', 'الرقم الضريبي', has(s.vat_number) || (s.vat_enabled ?? '1') === '0'),
    step('phone', 'رقم الهاتف', has(b.phone)),
    step('address', 'العنوان', has(b.address)),
    step('logo', 'الشعار', has(b.logo)),
  ]
}
export const setup: Handler = async (w) => {
  const b = w.shop!.business
  const s = await settingsOf(w.bid, ['vat_number'])
  return {
    page: 'Admin/Setup/Index',
    props: {
      shop: {
        name: b.name ?? '',
        phone: b.phone ?? '',
        address: b.address ?? '',
        logo: avatarUrl(b.logo),
        vat_number: s.vat_number ?? '',
        vat_enabled: await vatEnabled(w.bid),
      },
      steps: await identitySteps(w, b),
      confirmed: identityConfirmed(b),
      placeholders: S.IDENTITY_PLACEHOLDERS,
    },
  }
}
export const confirmSetup: Handler = async (w) => {
  const name = trim(w.shop!.business.name ?? '')
  if (!named(name)) {
    const text =
      'اكتب اسم متجرك كما تريده على الفاتورة — «:name» اسمٌ يكتبه النظام حين لا اسم.'
    return { back: true, errors: { name: w.t(text, { name: name || '—' }) } }
  }
  await db.query(
    `update businesses set identity_confirmed_at = ${NOW}, updated_at = ${NOW} where id = $1`,
    [w.bid]
  )
  w.wrote()
  await w.log('settings', `أقرّ هويّة المتجر: ${name}`)
  const msg = w.t('تمّت التهيئة. أوراقُ متجرك تحمل اسمَ «:name».', { name })
  return { to: route('admin.dashboard'), toast: { msg, type: 'success' } }
}

export const goal: Handler = async (w) => {
  const { monthly_target: target } = await w.request.validateSet(goalRules.update())
  const value = String(target)
  const key = [w.bid, 'monthly_target']
  const id = await scalar(
    'select id from settings where business_id = $1 and key = $2 limit 1',
    key
  )
  // updateOrCreate: ما لم يتبدّل لا يُكتب
  if (id === null)
    await db.query(
      `insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, ${NOW}, ${NOW})`,
      [...key, value]
    )
  else
    await db.query(
      `update settings set value = $2, updated_at = ${NOW} where id = $1 and value is distinct from $2`,
      [id, value]
    )
  w.wrote()
  const format = await money(w)
  await w.log('settings', `حدّد الهدف الشهري: ${format(Number(value))}`)
  return { back: true, toast: { msg: w.t('تم حفظ الهدف الشهري'), type: 'success' } }
}
export const switchCurrency: Handler = async (w) => {
  const { code } = w.http.params
  if (code === 'base') w.session.forget('display_currency')
  else w.session.put('display_currency', code.toUpperCase())
  return { back: true }
}

/** LiveStamp::payload */
export async function liveStamp(businessId: number) {
  const stamp = async (id: number) => {
    const m = /^s:\d+:"(.*)";$/.exec((await cacheGet(C.LIVE_PREFIX + id)) ?? '')
    return m?.[1] ?? '0'
  }
  const now = appNow()
  return {
    v: `${await stamp(businessId)}.${await stamp(0)}`,
    at: his(now),
    now: iso8601(now),
    midnight: iso8601(startOfDay(now) + DAY),
  }
}
export const live: Handler = async (w) => {
  w.http.response.header('cache-control', 'no-store')
  return { json: await liveStamp(w.bid) }
}

/** AddonController::active — مفتاحُ إضافة المنتجات في قائمتها */
export const switchAddon: Handler = async (w) => {
  const id = idParam(w.http.params.addon)
  const row = await first('select * from addons where business_id = $1 and id = $2', [w.bid, id])
  if (!row) throw modelNotFound('Addon', w.http.params.addon)
  const data = await w.request.validateSet(addonRules.active())
  const active = [true, 1, '1'].includes(data.active)
  if (active !== row.active)
    await db.query(`update addons set active = $2, updated_at = ${NOW} where id = $1`, [id, active])
  await w.log('updated', `${active ? 'فعّل' : 'أوقف'} إضافة «${row.name}»`, {
    subject_id: Number(row.id),
  })
  return { json: { ok: true, addon: await addonPayload(db, w.locale, row.id) } }
}

export const phoneReviewKey = (w: Web) => `phone_review_dismissed.${w.bid}.${w.user!.id}`
export const dismissPhoneReview: Handler = async (w) => {
  if (!P.allows(w.user!, 'customers')) abort(403)
  w.session.put(phoneReviewKey(w), true)
  return { to: route('admin.dashboard') }
}
