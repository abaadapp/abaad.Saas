/** C9 — شاشاتُ التسويق: Admin\Marketing\MarketingController عدا متجر ribbon (store_save.ts) */
import { roundN } from '../t5/round.js'
import { rulesFrom } from '../t3/loyalty.js'
import * as rules from '../core/validation/generated/admin_marketing_marketing_controller.js'
import { isArr, str, trim } from '../core/validation/php.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { displayMoney } from '../reports/money.js'
import { Period } from '../reports/period.js'
import { capabilities } from '../reports/reports.js'
import { numberFormat } from '../reports/php.js'
import { compile } from '../reports/sql.js'
import { featureAllowed } from '../settings/business.js'
import { back, type Ctx, type Handler } from '../settings/http.js'
import { count, exec, falsy, group, log, NOW, queryOf, reportCtx, rows, saveGroup, toFloat, toInt, value, type Row } from './base.js'
import { K } from './constants.js'
import * as domains from './domains.js'
import * as seo from './seo.js'

const L = K.Loyalty
const done = (msg: string, type = 'success') => back({ msg, type })
/** فترةُ الشاشة من رابطها — الافتراضيُّ «كلّ الفترات» */
export const periodOf = (c: Ctx, request: LaravelRequest) => { const r = reportCtx(c); return Period.fromQuery({ now: r.now, locale: r.locale }, queryOf(request), 'all') }
export const periodScreen = (c: Ctx, p: Period) => p.screen(reportCtx(c), capabilities('sales'))
/** حدّا الفترة شرطًا يُلحق باستعلام: ‎[' and col >= $n …', معاملات]‎ */
export function bounds(p: Period, column: string, from: number): [string, unknown[]] {
  const { text, values } = compile(p.bound(column))
  return [text.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + from}`), values]
}
/** معاملاتُ الفترة في filters: المصفوفةُ الفارغةُ [] في PHP */
const listed = (o: Row) => (Object.keys(o).length ? o : [])

export const saveWebsite: Handler = async (c, request) => {
  const data = await request.validateSet(rules.saveWebsite())
  if ('site_domain' in data) {
    const error = await domains.attach(c.t, c.bid, data.site_domain)
    if (error !== null) return { back: true, errors: { site_domain: error } }
    delete data.site_domain
  }
  await saveGroup(c.bid, 'website', data)
  await seo.forget(c.bid)
  await log(c, 'updated', 'حدّث إعدادات الموقع الإلكتروني')
  return done(c.t('حُفظت إعدادات الموقع'))
}
export const saveDomainPath: Handler = async (c, request) => {
  const data = await request.validateSet(rules.saveDomainPath())
  await saveGroup(c.bid, 'website', data)
  await log(c, 'updated', `اختار طريق نطاقه: ${data.site_path}`)
  return done(c.t('حُفظ اختيارك'))
}
export const publishProducts: Handler = async (c, request) => {
  const data = await request.validateSet(rules.publishProducts())
  const on = request.boolean('published'), all = request.boolean('all')
  const n = await exec(`update products set published = $2, updated_at = ${NOW} where business_id = $1 and deleted_at is null and published = $3 and ${all ? 'active = true' : 'id = any($4)'}`, [c.bid, on, !on, ...(all ? [] : [Object.values((data.ids ?? {}) as Row).map((v) => toInt(v))])])
  await log(c, 'updated', on ? `عرض ${n} صنفًا في متجره` : `أخفى ${n} صنفًا من متجره`)
  return done(on ? c.t(':n صنفًا صار يظهر في متجرك', { n }) : c.t(':n صنفًا لم يعد يظهر في متجرك', { n }))
}

// ───── الظهور في البحث ─────
export const seoPage: Handler = async (c) => ({ page: 'Admin/Marketing/Seo', props: { link: await seo.forBusiness(c.bid), audit: await seo.check(c.t, c.bid) } })
export const saveSeo: Handler = async (c, request) => {
  await request.validateSet(rules.saveSeo())
  const input = trim(str(request.input('ga_measurement_id'))), id = seo.measurementId(input)
  if (input !== '' && id === null) return { back: true, errors: { ga_measurement_id: c.t('معرّف القياس يبدأ بـG- — انسخه من «المشرف ← تدفّقات البيانات» في Google Analytics.') } }
  await saveGroup(c.bid, 'seo', { ga_measurement_id: id ?? '' })
  await seo.forget(c.bid)
  await log(c, 'updated', input === '' ? 'فكّ ربط Google Analytics' : 'ربط Google Analytics')
  return done(input === '' ? c.t('أُلغي الربط') : c.t('حُفظ معرّف القياس'))
}
export const refreshSeo: Handler = async (c) => {
  const r = await seo.check(c.t, c.bid, true)
  return r.state === 'ok' ? done(c.t('اكتمل الفحص')) : done(r.error ?? c.t('تعذّر فحص الموقع'), 'danger')
}

// ───── الولاء ─────
export const loyalty: Handler = async (c, request) => {
  const { bid } = c, p = periodOf(c, request), [within, params] = bounds(p, 'created_at', 2)
  const moved = async (type: string) => toInt(await value(`select sum(points) from point_transactions where business_id = $1 and type = $2${within}`, [bid, type, ...params]))
  const mine = 'from customers where business_id = $1 and deleted_at is null'
  return {
    page: 'Admin/Marketing/Loyalty',
    props: {
      settings: await group(bid, 'loyalty'),
      summary: { members: await count(`select count(*) ${mine} and points > 0`, [bid]), points: toInt(await value(`select sum(points) ${mine}`, [bid])), earned: await moved('earn'), redeemed: Math.abs(await moved('redeem')) },
      period: await periodScreen(c, p), filters: listed(p.params),
      top: (await rows(`select id, name, phone, points ${mine} and points > 0 order by points desc limit 10`, [bid])).map((r) => ({ id: r.id, name: r.name, phone: r.phone, points: r.points })),
      recent: (await rows(`select t.*, c.name as customer from (select * from point_transactions where business_id = $1 order by id desc limit 20) t left join customers c on c.id = t.customer_id and c.deleted_at is null order by t.id desc`, [bid]))
        .map((r) => ({ id: r.id, customer: r.customer ?? '—', type: r.type, points: r.points, balance_after: r.balance_after, note: r.note, at: r.created_at?.slice(0, 10) ?? null })),
    },
  }
}
/** ‎Loyalty::maxEarnRate‎: ما يبقى تحت مئةٍ بالمئة عائدًا */
export const maxEarnRate = (points = L.POINTS_PER_UNIT as number, worth = 1): number => (worth <= 0 || points <= 0 ? 0 : Math.floor(roundN((points / worth) * 0.999 * 1000, 6)) / 1000)
export const cashbackPercent = (rate: number, points: number, worth: number): number => (points <= 0 ? 0 : roundN(((rate * worth) / points) * 100, 1))
export async function loyaltyRules(c: Pick<Ctx, 'bid' | 'shop'>) {
  const saved = Object.fromEntries((await rows('select key, value from settings where business_id = $1 and key = any($2)', [c.bid, Object.keys(L.DEFAULTS)])).map((r) => [r.key, r.value]))
  return rulesFrom(saved, L.DEFAULTS, featureAllowed(c.shop, 'loyalty'))
}
export const saveLoyalty: Handler = async (c, request) => {
  const now = await loyaltyRules(c)
  // ‎(int) ($request->input(k) ?: $current[k])‎
  const given = (key: string) => { const v = request.input(key); return falsy(v) ? null : isArr(v) ? 1 : v }
  const points = toInt(given('loyalty_redeem_points') ?? now.points), worth = toFloat(given('loyalty_redeem_value') ?? now.value)
  const byPercent = (request.input('loyalty_redeem_mode') ?? now.mode) === L.PERCENT
  const max = byPercent ? maxEarnRate() : maxEarnRate(Math.max(1, points), Math.max(0.001, worth)), rate = request.input('loyalty_earn_rate')
  const money = ['sometimes', 'required', 'numeric']
  const data = await request.validate(
    {
      loyalty_enabled: ['nullable', 'boolean'],
      loyalty_earn_rate: ['required', 'numeric', 'min:0', `max:${str(max)}`],
      loyalty_redeem_enabled: ['sometimes', 'boolean'],
      loyalty_redeem_mode: ['sometimes', 'required', `in:${L.FIXED},${L.PERCENT}`],
      loyalty_redeem_points: ['sometimes', 'required', 'integer', 'min:1', 'max:1000000'],
      loyalty_redeem_value: [...money, 'gt:0', 'max:100000'],
      loyalty_redeem_percent: [...money, 'gt:0', 'max:100'],
      loyalty_redeem_min_invoice: [...money, 'min:0', 'max:10000000'],
      loyalty_redeem_max_pct: ['nullable', 'numeric', 'min:0', 'max:100'],
      loyalty_redeem_max_amount: ['nullable', 'numeric', 'gt:0', 'max:10000000'],
      loyalty_redeem_min: ['required', 'integer', 'min:0'],
    },
    {
      'loyalty_earn_rate.max': byPercent
        ? c.t('أقصى ما يُمنح :max نقطة لكل وحدة شراء.', { max: str(max) })
        : c.t('كلّ :unit نقطة تساوي :value عند الاستبدال، فمنحُ :rate نقطةً لكل وحدةٍ يعيد للزبون :pct٪ من فاتورته.', {
            unit: points, value: numberFormat(worth, 3).replaceAll(',', '').replace(/0+$/, '').replace(/\.$/, ''), rate: str(rate), pct: str(cashbackPercent(toFloat(rate), Math.max(1, points), worth)),
          }),
    }
  )
  await saveGroup(c.bid, 'loyalty', data)
  await log(c, 'updated', 'حدّث برنامج الولاء')
  return done(c.t('حُفظ برنامج الولاء'))
}

// ───── الكوبونات ─────
const USABLE = `active = true and (expires_at is null or expires_at >= date_trunc('day', now() at time zone '${K.APP_TZ as unknown as string}')) and (max_uses is null or used_count < max_uses)`
export const coupons: Handler = async (c, request) => {
  const { bid } = c, p = periodOf(c, request), money = await displayMoney(reportCtx(c), c.session.display_currency ?? null), [within, params] = bounds(p, 'o.ordered_at', 1)
  const list = await rows(`select *, (expires_at is not null and (expires_at::date + 1)::timestamp <= now() at time zone '${K.APP_TZ as unknown as string}') as expired from coupons where business_id = $1 order by id desc`, [bid])
  return {
    page: 'Admin/Marketing/Coupons',
    props: {
      stats: {
        total: await count('select count(*) from coupons where business_id = $1', [bid]), active: await count(`select count(*) from coupons where business_id = $1 and ${USABLE}`, [bid]),
        redemptions: p.start === null && p.end === null ? toInt(await value('select sum(used_count) from coupons where business_id = $1', [bid]))
          : await count(`select count(*) from coupon_redemptions r join orders o on o.id = r.order_id where r.business_id = $1 and o.business_id = $1${within}`, [bid, ...params]),
      },
      coupons: list.map((r) => {
        const exhausted = r.max_uses !== null && r.used_count >= r.max_uses, worth = Number(r.value)
        return {
          id: r.id, code: r.code, type: r.type, value: worth, min_order: Number(r.min_order), max_uses: r.max_uses, per_customer_limit: r.per_customer_limit, per_customer_since: r.per_customer_since?.slice(0, 10) ?? null,
          used_count: r.used_count, expires: r.expires_at?.slice(0, 10) ?? null, expired: r.expired, exhausted, active: r.active, usable: r.active && !r.expired && !exhausted,
          display: r.type === 'نسبة' ? `${numberFormat(worth, 2).replaceAll(',', '').replace(/0+$/, '').replace(/\.$/, '')}%` : money(worth),
        }
      }),
      period: await periodScreen(c, p), filters: listed(p.params),
    },
  }
}

// ───── إشعارات واتساب ─────
export const saveWhatsapp: Handler = async (c, request) => {
  await saveGroup(c.bid, 'whatsapp', await request.validateSet(rules.saveWhatsapp()))
  await log(c, 'updated', 'حدّث إشعارات واتساب')
  return done(c.t('حُفظت إعدادات واتساب'))
}
