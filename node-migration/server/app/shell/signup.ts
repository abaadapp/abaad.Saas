/** C10 — التسجيلُ العامّ: RegisterController وSupport\Signup، ومعهما ما يبنيه متجرٌ جديد (المالك، المسمّيات، العقد، التصنيفات) */
import type { PoolClient } from 'pg'
import * as rules from '../core/validation/generated/auth_register_controller.js'
import { jsonEncode, lower, trim } from '../core/validation/php.js'
import { NOW } from '../settings/activity.js'
import { loadShop } from '../settings/business.js'
import { C } from '../settings/constants.js'
import { openTrial, sealed } from '../settings/open_trial.js'
import { hashPassword } from '../settings/password.js'
import { exists, first, insertRow, scalar, transaction } from '../settings/rows.js'
import { K } from '../t4/env.js'
import { refuseField, route, stampLogin, counted, throttled, year } from './auth.js'
import { platform } from './config.js'
import { S } from './constants.js'
import { rememberBusiness } from './pos_terminal.js'
import * as Limit from './rate_limiter.js'
import { deviceMark, deviceUsed, markOnce, refusedOnce } from './trial_once.js'
import { abort, type Handler, type Web } from './web.js'

type Row = Record<string, any>
type On = Parameters<typeof first>[2]
const { ADDONS, LEGACY } = C.PRICING

/** Signup::open — مفتاحُ المنصّة، والأصلُ مفتوح */
export const signupOpen = async (): Promise<boolean> =>
  (await platform(S.SIGNUP.SWITCH, '1')) !== '0'
/** أتفتح التجربةُ النظامَ كلَّه؟ الأصلُ نعم (المالك، 2027-01-01)، ومن أراد الأساسيّةَ وحدها كتب 0 في إعدادات المنصّة */
const trialIsOpen = async (on?: On): Promise<boolean> => (await platform('self_signup_open_trial', '1', on)) !== '0'
const DEVICE_USED = 'سبق أن فُتحت تجربة مجانية من هذا الجهاز. سجّل الدخول بحسابك، أو تواصل مع فريق أبعاد للاشتراك.'
const basicPlan = (on?: On) =>
  first('select * from plans where code = $1 limit 1', [C.PLAN_CODE_BASIC], on)

/** PricingPolicy::blockers() === [] */
export async function launchReady(on?: On): Promise<boolean> {
  const basic = await basicPlan(on)
  if (!basic || basic.capabilities === null || typeof basic.capabilities !== 'object') return false
  const { INCLUDED, ELIGIBLE, PAID } = S.CATALOG_MODES
  if (INCLUDED === ELIGIBLE) return false
  const priced = 'select 1 from plan_policy_prices where plan_id = $1 and policy = $2 limit 1'
  if (!(await exists(priced, [basic.id, ADDONS], on))) return false
  const pos = await first(
    `select a.for_sale, a.for_new_merchants,
            (select p.mode from subscription_addon_plans p where p.subscription_addon_id = a.id and p.plan_id = $2 limit 1) as mode
       from subscription_addons a where a.capability = $1 limit 1`,
    [C.CATALOG.POS, basic.id],
    on
  )
  if (pos?.mode !== ELIGIBLE || !pos?.for_sale || !pos?.for_new_merchants) return false
  const unpriced = `select 1 from subscription_addons where for_sale and for_new_merchants and pricing = $1
    and (monthly_price is null or yearly_price is null or monthly_price <= 0 or yearly_price <= 0) limit 1`
  return !(await exists(unpriced, [PAID], on))
}
/** PricingPolicy::forNewMerchant */
export async function policyForNew(on?: On): Promise<string> {
  const enabled = (await platform(S.POLICY_SWITCH, '0', on)) === '1'
  return enabled && (await launchReady(on)) ? ADDONS : LEGACY
}
export const signupReady = async (): Promise<boolean> => (await policyForNew()) === ADDONS

/** Sectors::forNew: قطاعُ الباقة، وإلّا التجزئةُ (تُنشأ إن غابت) */
export async function sectorFor(tx: PoolClient, plan: Row | null): Promise<number> {
  if (plan?.sector_id) return Number(plan.sector_id)
  const id = await scalar('select id from sectors where code = $1 limit 1', [S.RETAIL], tx)
  if (id !== null) return Number(id)
  return insertRow(tx, 'sectors', {
    code: S.RETAIL,
    name: 'التجارة والتجزئة',
    name_en: 'Retail & Commerce',
    icon: 'store',
    sort: 1,
    active: true,
    system: 'abaad',
  })
}
/** MerchantAccount::provision — المسمّياتُ الجاهزة ثمّ حسابُ المالك */
export async function provisionOwner(
  tx: PoolClient,
  business: Row,
  email: string,
  passwordHash: string,
  name: string | null = null
): Promise<number> {
  const { rows } = await tx.query('select role from job_titles where business_id = $1', [
    business.id,
  ])
  const covered = rows.map((r) => r.role)
  for (const [role, label] of Object.entries(S.STAFF_NAMES)) {
    const named = 'select 1 from job_titles where business_id = $1 and name = $2 limit 1'
    if (covered.includes(role) || (await exists(named, [business.id, label], tx))) continue
    await insertRow(tx, 'job_titles', { business_id: business.id, name: label, role })
  }
  return insertRow(tx, 'users', {
    business_id: business.id,
    name: name || business.owner_name || business.name,
    email: lower(trim(email)),
    phone: business.phone,
    role: 'admin',
    job_title: S.ADMIN_TITLE,
    status: 'نشط',
    password: passwordHash,
  })
}
/** NewCompanyAgreement::seal — ما تفتحه الباقةُ اليوم يُختم في عقد المتجر، ومعه نسختُه الأولى */
export async function sealAgreement(
  tx: PoolClient,
  businessId: number,
  path: string,
  mode: string | null,
  by: { id: number; name: string } | null = null,
  open = false
): Promise<void> {
  if (await exists('select 1 from subscription_agreements where business_id = $1', [businessId], tx))
    return
  const shop = (await loadShop(businessId, tx))!
  const { features, sources, limits, limitSources } = sealed(shop, S.AGREEMENT_FEATURES, open)
  const terms = {
    sources,
    limit_sources: limitSources,
    policy: shop.business.pricing_policy,
    custom: false,
    mode,
    path,
    document: null,
    quote: null,
    // ما فُتح للتجربة وحدَها: يُغلقه closeTrial بأوّل اشتراكٍ مدفوع
    ...(open ? { open_trial: true } : {}),
  }
  const plan = shop.business.plan_id
  const { rows } = await tx.query(
    `insert into subscription_agreements (business_id, reference_plan_id, features, limits, strict_integrations, created_by, version, terms, created_at, updated_at)
     values ($1, $2, $3, $4, true, $5, 1, $6, ${NOW}, ${NOW}) returning id`,
    [businessId, plan, jsonEncode(features), jsonEncode(limits), by?.id ?? null, jsonEncode(terms)]
  )
  const state = {
    reference_plan_id: plan,
    features,
    limits,
    sources,
    limit_sources: limitSources,
    renewal_price: null,
    cycle: null,
    agreed_total: null,
    strict_integrations: true,
  }
  await tx.query(
    `insert into subscription_agreement_versions (business_id, agreement_id, version, state, changes, source, reason, changed_by, changed_by_name, created_at)
     values ($1, $2, 1, $3, '[]', 'signup', null, $4, $5, ${NOW})`,
    [businessId, rows[0].id, jsonEncode(state), by?.id ?? null, by?.name ?? null]
  )
}
/** BusinessTypes::provision */
export async function starterCategories(
  tx: PoolClient,
  businessId: number,
  type: string
): Promise<void> {
  if (await exists('select 1 from categories where business_id = $1 limit 1', [businessId], tx))
    return
  const { STARTER, GENERIC } = S.BUSINESS_TYPES
  for (const [name, icon, color] of (STARTER as Record<string, string[][]>)[type] ?? GENERIC)
    await insertRow(tx, 'categories', { business_id: businessId, name, icon, color })
}

/** Signup::register — متجرٌ ومالكٌ وعقدٌ وتصنيفاتٌ معًا أو لا شيء. ‏null: البابُ واقف (لا باقةَ أساسيّة، أو السياسةُ لم تُطلق) */
async function register(w: Web, data: Row): Promise<Row | null> {
  const plan = await basicPlan()
  if (!plan || !(await signupReady())) return null
  const passwordHash = await hashPassword(data.password)
  const mark = deviceMark(w)
  return transaction(async (tx) => {
    const policy = await policyForNew(tx)
    if (policy !== ADDONS) return null
    const again = await refusedOnce(tx, data.email, mark)
    if (again === 'email') refuseField(w, 'email', w.t('سبق أن أُخذت تجربة مجانية بهذا البريد. سجّل الدخول به، أو تواصل مع فريق أبعاد للاشتراك.'))
    if (again === 'device') refuseField(w, 'signup', w.t(DEVICE_USED))
    const business: Row = {
      name: trim(data.shop),
      type: data.type,
      owner_name: trim(data.name),
      phone: trim(data.phone),
      email: lower(trim(data.email)),
      address: data.address ? trim(data.address) : null,
      status: 'نشط',
      registration_source: S.SIGNUP.SOURCE,
      whatsapp_mode: S.SIGNUP.WHATSAPP_MODE,
      whatsapp_shared_allowed: false,
      plan_id: plan.id,
      ...(await trial(tx)),
      is_demo: false,
      pricing_policy: policy,
      sector_id: await sectorFor(tx, plan),
    }
    business.id = await insertRow(tx, 'businesses', business)
    const owner = await provisionOwner(tx, business, data.email, passwordHash, trim(data.name))
    await markOnce(tx, business.id, data.email, mark)
    const open = await trialIsOpen(tx)
    await sealAgreement(tx, business.id, S.SIGNUP.PATH, 'trial', null, open)
    if (open) await openTrial(tx, business.id)
    await starterCategories(tx, business.id, business.type)
    if (data.team_size)
      await insertRow(tx, 'settings', {
        business_id: business.id,
        key: S.SIGNUP.TEAM_SIZE,
        value: data.team_size,
      })
    await w.log(
      'created',
      `سجّل متجرًا جديدًا: ${business.name}`,
      { business_id: business.id, subject_id: business.id },
      tx
    )
    const { rows } = await tx.query('select * from users where id = $1', [owner])
    return rows[0]
  })
}
const trial = async (tx: PoolClient): Promise<Row> => {
  const { rows } = await tx.query(
    'select t::text as starts_at, (t + $2::int)::text as ends_at from (select (now() at time zone $1)::date as t) d',
    [K.APP_TZ, S.SIGNUP.TRIAL_DAYS]
  )
  return rows[0]
}

export const show: Handler = async (w) => {
  if (!(await signupOpen())) abort(404)
  const faces = S.BUSINESS_TYPES.FACES as Record<string, string[]>
  const plan = await basicPlan()
  return {
    page: 'Auth/Register',
    props: {
      activities: S.BUSINESS_TYPES.TYPES.map((type) => ({
        value: type,
        label: w.t(type),
        icon: faces[type]?.[0] ?? '🏪',
        hint: w.t(faces[type]?.[1] ?? ''),
      })),
      teamSizes: S.SIGNUP.TEAM_SIZES.map((value) => ({ value, label: w.t(value) })),
      year: await year(),
      trial: { days: S.SIGNUP.TRIAL_DAYS, plan: plan?.name ?? null, everything: await trialIsOpen() },
      closed: !(await signupReady()),
      // يُقال من أوّل خطوة، لا بعد أن يملأ كلَّ شيء
      used: (await deviceUsed(deviceMark(w))) ? w.t(DEVICE_USED) : null,
    },
  }
}
export const store: Handler = async (w) => {
  if (!(await signupOpen())) abort(404)
  const key = `signup:${w.ip}`
  // وما فُتح يُعدّ وحدَه: النجاحُ يمحو العدّادَ الأوّل، فلا يبقى ما يوقف من يفتح متاجرَ ببرنامج
  const opened = `signup-opened:${w.ip}`
  await throttled(w, opened, 10, 'signup')
  // قبل التحقّق: من يُغرق البابَ لا يرسل بيانًا صالحًا
  await counted(w, key, 5, 900)
  const data = await w.request.validateSet(rules.store())
  const row = await register(w, data)
  if (!row)
    return refuseField(
      w,
      'signup',
      w.t('التسجيل غير متاح الآن. تواصل مع فريق أبعاد وسنفتح حسابك.')
    )
  await Limit.clear(key)
  await Limit.take(opened, 10, 3600)
  await w.login(row)
  await w.session.regenerate()
  const user = w.user!
  await rememberBusiness(w, user.business_id)
  await stampLogin(w)
  await w.log('login', `دخل بعد التسجيل: ${user.email}`, { business_id: user.business_id })
  return { to: route('admin.setup.index') }
}
