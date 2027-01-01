/** C10 — إضافاتُ الاشتراك كما يراها التاجر: SubscriptionAddonController وAddonViews::forMerchant. الطلبُ والتجديدُ من خدمة C12 */
import { TRIAL_REASON } from '../settings/open_trial.js'
import * as rules from '../core/validation/generated/admin_subscription_addon_controller.js'
import { K as C12 } from '../platform_accounts/constants.js'
import { DomainException, withP } from '../platform_accounts/support/ctx.js'
import * as Orders from '../platform_accounts/support/addon_orders.js'
import { cyclePrices } from '../platform_accounts/support/apps.js'
import { displayCurrency } from '../reports/money.js'
import { fl, r3 } from '../reports/php.js'
import { C } from '../settings/constants.js'
import { featureAllowed, isAddons, limitCap, policyOf, type Shop } from '../settings/business.js'
import { modelNotFound } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { all, exists, first, idParam } from '../settings/rows.js'
import { K } from '../t4/env.js'
import { addonDoors } from './addon_doors.js'
import { reading } from './pages.js'
import { abort, type Handler, type Reply, type Web } from './web.js'

type Row = Record<string, any>
const { Catalog, AddonOrders } = C12
const TODAY = `(now() at time zone '${K.APP_TZ}')::date`
const ACTIVE = `e.cancelled_at is null and e.starts_at::date <= ${TODAY} and (e.ends_at is null or e.ends_at::date >= ${TODAY})`
const day = (column: string) => `to_char(${column}, 'YYYY-MM-DD')`
const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const price = (v: unknown) => (v === null ? null : fl(v))
const inform = (w: Web, r: Row) => (w.locale === 'en' && filled(r.name_en) ? r.name_en : r.name)
const strict = (shop: Shop) => Boolean(shop.agreement?.strict_integrations)

/** Tenancy::isUnpaidSelfSignup — سجّل بنفسه ولم يُسدَّد له اشتراكٌ بعد */
export const onTrial = async (b: Row): Promise<boolean> =>
  b.registration_source === 'self_signup' &&
  !b.is_demo &&
  !(await exists(
    "select 1 from invoices where business_id = $1 and status = 'مدفوعة' and kind = 'اشتراك' limit 1",
    [b.id]
  ))

function describe(w: Web, a: Row): string | null {
  const own = w.locale === 'en' && filled(a.description_en) ? a.description_en : a.description
  if (filled(own)) return own
  const fallback = (Catalog.DESCRIPTIONS as Record<string, string>)[a.capability ?? '']
  return fallback === undefined ? null : w.t(fallback)
}
const counted = (a: Row) => a.unit !== Catalog.UNIT_STORE
const merchantAddon = (w: Web, a: Row) => {
  const note = (Catalog.SEPARATE_NOTES as Record<string, string>)[a.capability ?? '']
  return {
    code: a.code,
    capability: a.capability,
    name: inform(w, a),
    description: describe(w, a),
    pricing: a.pricing,
    note: note === undefined ? null : w.t(note),
    unit: a.unit,
    counted: counted(a),
    monthly_price: price(a.monthly_price),
    semiannual_price: a.monthly_price === null ? null : cyclePrices(a).semiannual,
    yearly_price: price(a.yearly_price),
  }
}
const openOrders = (bid: number) =>
  all(
    `select o.*, ${day('o.created_at')} as made, a.name as addon_name, i.id as i_id, i.number as i_number, i.status as i_status
       from addon_orders o left join subscription_addons a on a.id = o.subscription_addon_id left join invoices i on i.id = o.invoice_id
      where o.business_id = $1 and o.status = any($2) order by o.id desc`,
    [bid, AddonOrders.OPEN]
  )
const orderRow = (o: Row) => ({
  id: Number(o.id),
  addon: { id: Number(o.subscription_addon_id), name: o.addon_name, pricing: o.pricing },
  kind: o.kind,
  cycle: o.cycle,
  quantity: Number(o.quantity),
  unit_price: price(o.unit_price),
  amount: price(o.amount),
  status: o.status,
  invoice: o.i_id && {
    id: Number(o.i_id),
    number: o.i_number,
    paid: o.i_status === C12.Billing.PAID,
  },
  requested_by: o.requested_by_name,
  created_at: o.made,
})
const entitlementRow = (e: Row) => ({
  id: Number(e.id),
  addon: { id: Number(e.subscription_addon_id), name: e.addon_name, code: e.addon_code },
  quantity: Number(e.quantity),
  source: e.source,
  cycle: e.cycle,
  unit_price: fl(e.unit_price),
  starts_at: e.from_day,
  ends_at: e.to_day,
  renews: Boolean(e.renews),
  cancelled_at: null,
  active: true,
})
const activeRows = (bid: number) =>
  all(
    `select e.*, ${day('e.starts_at')} as from_day, ${day('e.ends_at')} as to_day, a.name as addon_name, a.code as addon_code, a.capability
       from business_addons e left join subscription_addons a on a.id = e.subscription_addon_id where e.business_id = $1 and ${ACTIVE} order by e.id`,
    [bid]
  )

/** ما يُعرض مع زرّ الطلب: أهو مفعَّل، أو ينتظر، أو يجوز طلبُه */
const offer = (w: Web, a: Row, held: Row[], open: Row[], trial: boolean, anyUnit: boolean) => ({
  ...merchantAddon(w, a),
  active: (anyUnit || !counted(a)) && held.some((e) => e.subscription_addon_id === a.id),
  pending: open.some((o) => o.subscription_addon_id === a.id && o.kind === AddonOrders.KIND_NEW),
  requestable: !trial || Orders.quoteOnly(w.shop, a),
})
const modesOf = async (planId: unknown): Promise<Map<string, string>> => {
  const sql = 'select subscription_addon_id, mode from subscription_addon_plans where plan_id = $1'
  const rows = planId === null ? [] : await all(sql, [planId])
  return new Map(rows.map((r) => [String(r.subscription_addon_id), r.mode]))
}
/** خدماتٌ باشتراكٍ مستقلّ (واتساب وإنستقرام) لمتجرٍ على السياسة السابقة عقدُه يفصلها */
async function separateOffers(w: Web, held: Row[], open: Row[], trial: boolean) {
  const { business } = w.shop!
  if (!business.plan_id || !strict(w.shop!)) return []
  const modes = await modesOf(business.plan_id)
  const rows = await all(
    'select * from subscription_addons where capability = any($1) and for_sale and for_new_merchants order by sort, id',
    [Catalog.INTEGRATIONS]
  )
  return rows
    .filter((a) => modes.get(String(a.id)) === Catalog.ELIGIBLE)
    .map((a) => offer(w, a, held, open, trial, true))
}
/** معرضُ السياسة السابقة: ما هو ضمن باقته، وما ليس فيها، وما يُستفسر عنه */
async function showcase(w: Web, held: Row[]) {
  const shop = w.shop!
  const mine = held.map((e) => e.subscription_addon_id)
  const has = (capability: string) => held.some((e) => e.capability === capability)
  const state = (a: Row): [state: string, note: string | null] => {
    const shown = (yes: boolean, no: string): [string, null] => [yes ? 'included' : no, null]
    if (mine.includes(a.id)) return ['included', null]
    if (Catalog.FEATURE_KEYS.includes(a.capability))
      return shown(featureAllowed(shop, a.capability), 'not_included')
    switch (a.capability) {
      case Catalog.GIFT_ORDERS:
        return shown(Boolean(shop.business.gift_orders_enabled) || has(a.capability), 'learn')
      case Catalog.OWN_NUMBER: {
        const integrated = [Catalog.WA_API, Catalog.WA_BUSINESS_APP, Catalog.OWN_NUMBER].some(has)
        const may = shop.business.whatsapp_own_allowed && (!strict(shop) || integrated)
        return shown(may && featureAllowed(shop, 'whatsapp'), 'learn')
      }
      case Catalog.BRANCHES: {
        const cap = limitCap(shop, 'branches')
        const note =
          cap === null
            ? w.t('باقتك بلا حدٍّ لعدد الفروع.')
            : w.t('حدّ الفروع في باقتك: :n', { n: cap })
        return ['learn', note]
      }
      default:
        return ['learn', null]
    }
  }
  const rows = await all(
    'select * from subscription_addons where for_sale or id = any($1) order by sort, id',
    [mine]
  )
  return rows
    .filter((a) => mine.includes(a.id) || Orders.offeredTo(shop, a))
    .map((a) => {
      const [shown, note] = state(a)
      return {
        id: Number(a.id),
        capability: a.capability,
        name: inform(w, a),
        description: describe(w, a),
        state: shown,
        note,
      }
    })
}
/** PricingPolicy::planPrice بدوراتها؛ وnull حين لم يُعتمد سعرُ الأساسيّة في السياسة الجديدة */
async function planPrices(plan: Row, bid: number) {
  const locked = await first(
    'select * from plan_price_locks where business_id = $1 and plan_id = $2 limit 1',
    [bid, plan.id]
  )
  if (locked) return cyclePrices(locked)
  const row = await first(
    'select * from plan_policy_prices where plan_id = $1 and policy = $2 limit 1',
    [plan.id, C.PRICING.ADDONS]
  )
  if (!row && plan.code === C.PLAN_CODE_BASIC) return null
  return cyclePrices(row ?? plan)
}
async function forMerchant(w: Web, whatsapp_links: { label: string; url: string }[]) {
  const shop = w.shop!
  const { business: b, plan } = shop
  const trial = await onTrial(b)
  // التجربةُ المفتوحة: كلُّ ما يُعرض هنا مفتوحٌ له الآن، فلا يُقال له «استفسر»
  const everything = trial && Boolean(shop.agreement?.terms?.open_trial)
  const [held, open] = [await activeRows(w.bid), await openOrders(w.bid)]
  const live = await exists(
    `select 1 from businesses where id = $1 and status not in ('معطل', 'معطّل') and (ends_at is null or ends_at >= ${TODAY})`,
    [w.bid]
  )
  const base = {
    policy: policyOf(shop),
    trial,
    everything,
    whatsapp_links,
    subscription: { status: filled(b.status) ? w.t(b.status) : null, live, ends_at: b.ends_at },
    orders: open.map(orderRow),
  }
  if (!isAddons(shop))
    return {
      ...base,
      plan: plan && { name: plan.name, price: null },
      showcase: await showcase(w, held),
      included: [],
      available: await separateOffers(w, held, open, trial),
      active: [],
      addons_total: { monthly: 0, semiannual: 0, yearly: 0 },
      may_request: false,
    }
  const modes = await modesOf(b.plan_id)
  const sql = 'select * from subscription_addons where id = any($1) order by sort, id'
  const addons = await all(sql, [[...modes.keys()]])
  const mode = (a: Row) => modes.get(String(a.id))
  const total = (cycle: string) =>
    r3(
      held
        .filter((e) => e.source === C12.BusinessAddon.PURCHASE && e.cycle === cycle)
        .reduce((sum, e) => sum + fl(e.unit_price) * Number(e.quantity), 0)
    )
  return {
    ...base,
    plan: plan && { name: plan.name, price: await planPrices(plan, w.bid) },
    showcase: [],
    // وتطبيقٌ غيرُ معروضٍ يُدار في لوحة المنصّة وحدَها
    included: addons
      .filter((a) => mode(a) === Catalog.INCLUDED)
      .filter((a) => a.for_sale || a.kind !== Catalog.KIND_INTEGRATION)
      .map((a) => merchantAddon(w, a)),
    available: addons
      .filter((a) => mode(a) === Catalog.ELIGIBLE && a.for_sale && a.for_new_merchants)
      .filter((a) => Orders.offeredTo(shop, a))
      .map((a) => offer(w, a, held, open, trial, false))
      .map((o) => (everything ? { ...o, active: true } : o)),
    // مِنَحُ التجربة بلا نهايةٍ في صفّها، ونهايتُها نهايةُ المتجر: فلا يُقال للتاجر «بلا نهاية»
    active: held.map((e) => entitlementRow(everything && e.reason === TRIAL_REASON ? { ...e, to_day: b.ends_at } : e)),
    addons_total: {
      monthly: total('monthly'),
      semiannual: total('semiannual'),
      yearly: total('yearly'),
    },
    may_request: !trial,
  }
}

export const index: Handler = async (w) => {
  const { whatsapp_links, instagramUrl } = await addonDoors(w)
  return {
    page: 'Admin/Subscription/Addons',
    props: {
      ...(await forMerchant(w, whatsapp_links)),
      currency: await displayCurrency(reading(w), w.session.get('display_currency')),
      mayBuy: P.isOwner(w.user!),
      instagramUrl,
    },
  }
}
const ownersOnly = (w: Web) => {
  if (!P.isOwner(w.user!)) abort(403, w.t('طلب الإضافات لصاحب النشاط وحده.'))
}
async function mayBuy(w: Web, addon: Row | null = null): Promise<void> {
  ownersOnly(w)
  if (addon && Orders.quoteOnly(w.shop, addon)) return
  if (await onTrial(w.shop!.business))
    abort(
      403,
      w.t('أنت في التجربة المجانية — الإضافات للعرض والاستفسار، وفريق أبعاد يفعّل ما تحتاجه.')
    )
}
/** ينادي خدمةَ C12 باسم الداخل؛ ورفضُها (DomainException) رسالةٌ لا خطأ */
async function ask<T>(
  w: Web,
  work: Parameters<typeof withP<T>>[4],
  refused: (message: string) => Reply
): Promise<T | Reply> {
  try {
    const out = await withP<T>(w.user as any, w.ip, w.locale, await impersonator(w), work)
    w.wrote()
    return out
  } catch (e) {
    if (e instanceof DomainException) return refused(e.message)
    throw e
  }
}
const impersonator = async (w: Web) =>
  w.supporting
    ? ((await first('select id, name from users where id = $1 and deleted_at is null', [
        w.session.get('impersonator_id'),
      ])) as any)
    : null
const isReply = (x: unknown): x is Reply => typeof x === 'object' && x !== null && 'back' in x

export const request: Handler = async (w) => {
  ownersOnly(w)
  const data = await w.request.validateSet(rules.request())
  const addon = await first('select * from subscription_addons where code = $1 limit 1', [
    data.code,
  ])
  if (!addon) return { back: true, errors: { code: w.t('هذه الإضافة غير موجودة.') } }
  await mayBuy(w, addon)
  const made = await ask(
    w,
    (x) =>
      Orders.request(x, w.shop!.business, addon, data.cycle, Number(data.quantity ?? 1), {
        id: w.user!.id,
        name: String(w.user!.name),
      }),
    (msg) => ({ back: true, errors: { code: msg }, toast: { msg, type: 'danger' } })
  )
  if (isReply(made)) return made
  const { order, created } = made
  const msg = !created
    ? 'لك طلبٌ قائمٌ لهذه الإضافة لم يُحسم بعد — لا يُصدر له طلبٌ ثانٍ.'
    : order.status === AddonOrders.PAID
      ? 'فُعّلت الإضافة'
      : order.unit_price === null
        ? 'وصلنا طلبُك — يصلك عرضُ سعرٍ من أبعاد، ولا تُفعَّل قبل اعتماده وسداده.'
        : 'وصلنا طلبُك — تصلك فاتورتُها، وتُفعَّل فور تسجيل السداد.'
  return { back: true, toast: { msg: w.t(msg), type: created ? 'success' : 'warning' } }
}
export const renews: Handler = async (w) => {
  await mayBuy(w)
  const data = await w.request.validateSet(rules.renews())
  const on = data.renews === true || data.renews === 1 || data.renews === '1'
  const { id } = w.http.params
  const row = await first('select id from business_addons where business_id = $1 and id = $2', [
    w.bid,
    idParam(id),
  ])
  if (!row) throw modelNotFound('BusinessAddon', id)
  const done = await ask(
    w,
    async (x) => Orders.setRenews(x, await x.findOrFail('business_addons', row.id), on),
    (msg) => ({ back: true, toast: { msg, type: 'danger' } })
  )
  if (isReply(done)) return done
  const msg = on
    ? 'تتجدّد الإضافة بفاتورةٍ عند نهاية دورتها'
    : 'أُوقف التجديد — الإضافة سارية حتى نهاية دورتها'
  return { back: true, toast: { msg: w.t(msg), type: 'success' } }
}
