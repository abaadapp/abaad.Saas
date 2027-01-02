/** C10 — أبوابُ الجلسة: LoginController وLanguageController::guest وSubscriptionExpiredController وImpersonationController::stop */
import * as languageRules from '../core/validation/generated/admin_language_controller.js'
import * as rules from '../core/validation/generated/auth_login_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { lower, str, trim } from '../core/validation/php.js'
import { NOW } from '../settings/activity.js'
import { C } from '../settings/constants.js'
import { routeUrl } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { TRIAL_OVER } from '../settings/open_trial.js'
import { all, exists, scalar, first } from '../settings/rows.js'
import { db, K } from '../t4/env.js'
import { blockReason, isHard, supportFingerprint } from '../t4/tenancy.js'
import { S } from './constants.js'
import { env, production } from './config.js'
import { recoveryOpen } from '../settings/password_policy.js'
import {
  businessName,
  currentDevice,
  forgetDevice as dropDevice,
  rememberBusiness,
  rememberedBusiness,
} from './pos_terminal.js'
import * as Limit from './rate_limiter.js'
import { signupOpen } from './signup.js'
import { abort, loadUser, userRow, type Handler, type Reply, type Web } from './web.js'

/** ‎route($name)‎: الجذرُ بلا شرطةٍ في آخره */
export const route = (name: string, params: Record<string, unknown> = {}): string =>
  routeUrl(name, params).replace(/\/$/, '')
export const year = (): Promise<number> =>
  scalar('select extract(year from now() at time zone $1)::int', [K.APP_TZ])
export const refuseField = (w: Web, field: string, message: string): never => {
  throw ValidationException.withMessages({ [field]: message }, w.locale)
}
export async function throttled(w: Web, key: string, max: number, field = 'email'): Promise<void> {
  if (await Limit.tooMany(key, max)) await refuseMany(w, key, field)
}
/** يُعدّ ثمّ يُحكم (rate_limiter.ts › take) */
export async function counted(w: Web, key: string, max: number, seconds: number, field = 'email'): Promise<void> {
  if ((await Limit.take(key, max, seconds)) === null) await refuseMany(w, key, field)
}
async function refuseMany(w: Web, key: string, field: string): Promise<void> {
  const seconds = await Limit.availableIn(key)
  refuseField(w, field, w.t('محاولات كثيرة. حاول بعد :seconds ثانية.', { seconds }))
}

export const showLogin: Handler = async (w) => {
  const device = await currentDevice(w)
  const business = await rememberedBusiness(w, device)
  return {
    page: 'Auth/Login',
    props: {
      device:
        business === null
          ? null
          : {
              business: await businessName(business),
              branch: device?.branch ?? null,
              device: device?.name ?? null,
              activated: device !== null,
            },
      foreignDevice: Boolean(w.session.get('foreign_device')),
      year: await year(),
      canRecover: recoveryOpen(),
      canRegister: await signupOpen(),
    },
  }
}

/** الموقوفُ لا يُفتح له بابٌ جديد، ولا من انتهت تجربتُه ولم يدفع (المالك، 2027-01-01)؛ ومشتركٌ انتهى اشتراكُه يدخل فيُساق إلى صفحة التجديد */
async function refuseBlocked(w: Web, field: string): Promise<void> {
  const reason = await blockReason(w.user)
  if (reason === null) return
  if (!isHard(reason)) {
    if (!(await exists(`select 1 from businesses b where b.id = $1 and ${TRIAL_OVER}`, [w.bid]))) return
    await w.logout()
    refuseField(w, field, w.t('انتهت تجربتك المجانية وأُغلق الحساب، وبياناتك محفوظة. للاشتراك تواصل مع أبعاد على واتساب 71141624.'))
  }
  await w.logout()
  refuseField(w, field, w.t((C.TENANCY_MESSAGES as Record<string, string>)[reason]))
}
export async function stampLogin(w: Web): Promise<void> {
  await db.query(`update users set last_login_at = ${NOW}, updated_at = ${NOW} where id = $1`, [
    w.user!.id,
  ])
  w.wrote()
}
async function markLogin(w: Web): Promise<void> {
  await stampLogin(w)
  await w.log('login', 'سجّل الدخول إلى النظام', { self: true })
}
const usesCrm = (u: P.User) => u.role === 'super_admin' || u.role === 'platform_sales'

/** حدّان على البريد والعنوان (خمسٌ في الدقيقة وعشرون في الساعة)، وثالثٌ على الحساب وحده (خمسون) */
export const attempt: Handler = async (w) => {
  const data = await w.request.validateSet(rules.attempt())
  const [email, password] = [str(data.email), str(data.password)]
  const remember = w.request.boolean('remember')
  const who = lower(email)
  return Limit.inLine(`login:${who}`, () => enter(w, who, email, password, remember))
}
async function enter(w: Web, who: string, email: string, password: string, remember: boolean): Promise<Reply> {
  const limits: [key: string, max: number, seconds: number][] = [
    [`login:${who}|${w.ip}`, 5, 60],
    [`login-hour:${who}|${w.ip}`, 20, 3600],
    [`login-account:${who}`, 50, 3600],
  ]
  for (const [key, max] of limits) await throttled(w, key, max)
  const small = lower(trim(email))
  const entered =
    (await w.attempt(email, password, remember)) ||
    (small !== email && (await w.attempt(small, password, remember)))
  if (!entered) {
    for (const [key, , seconds] of limits) await Limit.hit(key, seconds)
    await w.log('login_failed', `محاولة دخول فاشلة — ${email}`)
    return refuseField(w, 'email', w.t('بيانات الدخول غير صحيحة.'))
  }
  for (const [key] of limits) await Limit.clear(key)
  await refuseBlocked(w, 'email')
  await w.session.regenerate()
  await markLogin(w)
  const user = w.user!
  await rememberBusiness(w, user.business_id)
  const home =
    w.request.boolean('installed') && !usesCrm(user) ? 'admin.dashboard.app' : P.homeFor(user)
  return { to: w.session.pull('url.intended', route(home)) }
}

export const forgetDevice: Handler = async (w) => {
  dropDevice(w)
  if (!w.user)
    return {
      to: route('login'),
      toast: { msg: w.t('نُسي هذا الجهاز. سجّل الدخول بالبريد لربطه من جديد.'), type: 'info' },
    }
  return {
    to: route(P.allows(w.user, 'pos') ? 'pos.index' : P.homeFor(w.user)),
    toast: { msg: w.t('نُسي هذا الجهاز — يُفتح صندوقُ متجرك عليه الآن.'), type: 'success' },
  }
}

const demoOpen = () =>
  !production() &&
  env('APP_ENV') === 'local' &&
  /^(1|true|on|yes)$/i.test(env('DEMO_LOGIN') ?? 'true')
export const demo: Handler = async (w) => {
  if (!demoOpen()) abort(404)
  const email = (S.DEMO_ACCOUNTS as Record<string, string>)[w.http.params.role]
  const row = email ? await userRow('email = $1', [email]) : null
  if (!row) return { to: route('login'), errors: { email: w.t('الحساب التجريبي غير متوفر.') } }
  // refuseBlocked قبل ‎Auth::login‎: الحسابُ يُفحص، والخروجُ يقع على من كان داخلًا
  const reason = await blockReason((await loadUser(row)).user)
  if (reason !== null && isHard(reason)) {
    await w.logout()
    refuseField(w, 'email', w.t((C.TENANCY_MESSAGES as Record<string, string>)[reason]))
  }
  await w.login(row)
  await w.session.regenerate()
  await markLogin(w)
  await rememberBusiness(w, w.user!.business_id)
  return { to: route(P.homeFor(w.user!)) }
}

export const logout: Handler = async (w) => {
  const idle = w.http.request.qs().to === 'pin'
  await w.log('logout', idle ? 'خروج تلقائي بسبب الخمول' : 'سجّل الخروج من النظام', { self: true })
  await w.logout()
  await w.session.invalidate()
  w.session.regenerateToken()
  w.session.put('inertia.clear_history', true)
  return { to: route('login') }
}

export const guestLanguage: Handler = async (w) => {
  const { locale } = await w.request.validateSet(languageRules.guest())
  w.session.put('locale', locale)
  return { back: true }
}

/** لغةُ الداخل: تفضيلُه هو لا إعدادُ متجر */
export const language: Handler = async (w) => {
  const { locale } = await w.request.validateSet(languageRules.update())
  w.session.put('locale', locale)
  await db.query(`update users set locale = $2, updated_at = ${NOW} where id = $1 and locale is distinct from $2`, [w.user!.id, locale])
  await w.log('updated', 'غيّر لغة النظام إلى: ' + locale)
  const msg = locale === 'ar' ? 'تم تغيير اللغة إلى العربية' : 'Language changed to English'
  return { back: true, toast: { msg, type: 'success' } }
}

export const subscriptionExpired: Handler = async (w) => {
  if ((await blockReason(w.user)) !== 'subscription_expired')
    return { to: route(P.isSuperAdmin(w.user!) ? 'super-admin.dashboard' : 'admin.dashboard') }
  const { business: b, plan } = w.shop!
  const rows = await all(
    "select key, value from settings where business_id is null and key in ('company', 'official_email', 'phone', 'website') order by id"
  )
  const contact = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  // سعرُ مشتركٍ ثُبّت له حين تغيّر سعرُ باقته للجديد
  const locked = await first(
    'select monthly_price from plan_price_locks where business_id = $1 and plan_id = $2 limit 1',
    [b.id, plan?.id ?? null]
  )
  return {
    page: 'Auth/SubscriptionExpired',
    props: {
      business: b.name,
      endedAt: b.ends_at,
      daysSince: await scalar('select abs((now() at time zone $1)::date - $2::date)', [
        K.APP_TZ,
        b.ends_at,
      ]),
      plan: plan?.name ?? null,
      amount: plan ? Number(locked?.monthly_price ?? plan.monthly_price) : null,
      contact: {
        company: contact.company ?? null,
        email: contact.official_email ?? null,
        phone: contact.phone ?? null,
        website: contact.website ?? null,
      },
    },
  }
}

const who = (u: P.User, shop: Web['shop']) =>
  `${u.name} #${u.id}` + (shop ? ` — ${shop.business.name} #${shop.business.id}` : '')
/** TenantSwitch::reset: لا يعبر من جلسة متجرٍ إلى غيرها إلّا اللغة */
export async function resetTenant(w: Web): Promise<void> {
  const locale = w.session.get('locale')
  w.session.flush()
  if (locale !== null) w.session.put('locale', locale)
  await w.session.regenerate()
  w.session.put('inertia.clear_history', true)
}
export const stopImpersonating: Handler = async (w): Promise<Reply> => {
  const [was, shop] = [w.user!, w.shop]
  const id = w.session.pull('impersonator_id')
  const fingerprint = w.session.pull('impersonator_fp')
  const back = w.session.pull('impersonate_return')
  const admin = id ? await userRow('id = $1', [id]) : null
  await resetTenant(w)
  const valid =
    admin?.role === 'super_admin' &&
    (await blockReason(admin)) === null &&
    fingerprint === supportFingerprint(admin.id, admin.remember_token)
  if (!valid) {
    await w.logout()
    return { to: route('login') }
  }
  await w.login(admin)
  await w.log('logout', `خرج من حساب: ${who(was, shop)}`, {
    subject_type: 'user',
    subject_id: was.id,
  })
  return {
    to: back || route('super-admin.businesses.index'),
    toast: { msg: w.t('عدتَ إلى لوحة المنصة'), type: 'success' },
  }
}
