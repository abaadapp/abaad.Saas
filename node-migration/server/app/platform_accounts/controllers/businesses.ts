/** C12 — BusinessController (الكتابة) · RecoveryController · ImpersonationController::start */
import { randomInt } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../../core/validation/generated/super_admin_business_controller.js'
import * as RecoveryRules from '../../core/validation/generated/super_admin_recovery_controller.js'
import { purgeBusiness, push } from '../../console/laravel_queue.js'
import { accountEmail, onAccountDomain } from '../../settings/account.js'
import { loadShop } from '../../settings/business.js'
import { userOf } from '../../settings/http.js'
import { storeShrunk } from '../../settings/images.js'
import { hashPassword } from '../../settings/password.js'
import { homeFor } from '../../settings/permissions.js'
import { db, laravelBase } from '../../t4/env.js'
import { seconds } from '../../shell/config.js'
import { S } from '../../shell/constants.js'
import { mailConfigured, recoveryOtpMail, sendMail } from '../../shell/mail.js'
import { createSession } from '../../t4/session_write.js'
import { supportFingerprint } from '../../t4/tenancy.js'
import { purgeEnabled } from '../../t12/businesses.js'
import { K } from '../constants.js'
import { back, platform, type Reply, type Req } from '../http.js'
import { BUSINESS, saveBusiness } from '../support/billing.js'
import * as Co from '../support/companies.js'
import { attempt, castDate, DomainException, filled, Forbidden, HttpAbort, invalid, NotFound, now, random, RuntimeException, routeUrl, stamp, str, trim, truthy, type P, type Row } from '../support/ctx.js'
import { seal } from '../support/editor.js'
import * as Files from '../support/files.js'
import * as Purge from '../support/purge.js'
import { assertPlanFits, authorizeGrant, exceededBy, isAddons, onlySector } from '../support/pricing.js'
const N = K.NewMerchantSubscription, INDEX = () => routeUrl('super-admin.businesses.index')
const FLAGS = ['boutiques_enabled', 'boutique_components_enabled', 'gift_orders_enabled', 'order_notes_and_edits_enabled', 'thermal_delivery_note_enabled', 'customer_invoice_preparation_enabled']
const fail = (field: string, msg: string): Reply => ({ back: true, input: true, errors: { [field]: msg } })

async function validateData(r: Req): Promise<Row> {
  const { remove_logo: _r, logo: _l, ...d } = await r.validateSet(Rules.validateData())
  for (const f of FLAGS) if (r.all.has(f)) d[f] = r.boolean(f); else delete d[f]
  for (const k of ['tier', 'storefront_theme']) if (k in d && str(d[k]) === '') d[k] = null
  for (const k of ['starts_at', 'ends_at']) if (k in d) d[k] = castDate(d[k])?.slice(0, 10) ?? null
  return d
}
async function assertComponentsMayOpen(x: P, business: Row | null, d: Row): Promise<void> {
  if (!d.boutique_components_enabled || business?.boutique_components_enabled) return
  const why = business === null ? x.__('افتح مستحقّات مكوّنات البوتيك بعد إنشاء المتجر وضبط ضريبته.')
    : !(d.boutiques_enabled ?? business.boutiques_enabled) ? x.__('افتح «يُؤوي بوتيكات» أوّلًا.')
    : (await Co.vatEnabled(x, business)) ? x.__('هذا المتجر يحتسب الضريبة — مستحقّات مكوّنات البوتيك لا تُفتح له حتى تُعتمد معالجتُها الضريبيّة.') : null
  if (why !== null) throw invalid(x, { boutique_components_enabled: why })
}
const reserved = (x: P) => invalid(x, { login_username: x.__('اسم المستخدم محجوز — اختر غيره.') })
async function validateAccount(x: P, r: Req): Promise<Row> {
  const a = await r.validateSet(Rules.validateAccount())
  if (await Co.usernameTaken(x, a.login_username)) throw reserved(x)
  return a
}
async function validateSubscription(x: P, r: Req): Promise<Row> {
  if (!r.all.has('subscription_mode')) r.all.set('subscription_mode', N.TRIAL)
  const d = await r.validateSet(Rules.validateSubscription())
  if (d.addons && Object.keys(d.addons).length) {
    if (d.subscription_mode === N.TRIAL) throw invalid(x, { addons: x.__('التجربة بلا إضافات — تُطلب بعد الاشتراك.') })
    if (!truthy(d.cycle)) throw invalid(x, { cycle: x.__('اختر مدّة الاشتراك — الإضافات تُفوتَر بها.') })
  }
  return d
}
/** حسابُ دخول صاحب المتجر: يُنشأ إن لم يكن، ويُعدَّل منه ما أُرسل. يعيد ما يُقال في الشريط */
async function syncAccount(x: P, r: Req, business: Row): Promise<string> {
  const owner = await Co.ownerOf(x, business.id)
  if (!owner) {
    const a = await validateAccount(x, r), made = await Co.createOwner(x, business, a.login_username, a.login_password)
    await x.log('created', 'أنشأ حساب دخول لـ' + business.name, { business_id: null, subject_id: business.id })
    return x.__(' · حساب الدخول: :email', { email: made.email })
  }
  await r.validateSet(Rules.syncAccount())
  const changed: string[] = [], set: Row = {}, username = r.input('login_username') as any, password = r.input('login_password') as any
  if (filled(username)) {
    const email = accountEmail(str(username))
    if (email !== owner.email) {
      if (await Co.usernameTaken(x, str(username), Number(owner.id))) throw reserved(x)
      set.email = email
      changed.push(x.__(' · حساب الدخول: :email', { email }))
    }
  }
  if (filled(password)) { set.password = await hashPassword(str(password)); changed.push(x.__(' · تم تغيير كلمة المرور')) }
  if (!changed.length) return ''
  await x.save('users', owner, set)
  if (set.password) await Co.revokeTillTickets(x, owner.id, 'password')
  await x.log('updated', 'عدّل حساب دخول ' + business.name, { business_id: null, subject_id: business.id })
  return changed.join('')
}
const FEATURE_LOG: [string, string][] = [['order_notes_and_edits_enabled', 'ملاحظات العميل وتعديل أصناف الفاتورة'], ['thermal_delivery_note_enabled', 'سند التسليم الحراري لطلبات الموقع'], ['customer_invoice_preparation_enabled', 'تجهيز فواتير العملاء بعد الدفع'], ['gift_orders_enabled', 'الإهداء في المتجر الإلكتروني']]

export default class BusinessesController {
  store(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      let d = await validateData(r)
      await assertComponentsMayOpen(x, null, d)
      const account = await validateAccount(x, r), sub = await validateSubscription(x, r)
      d.sector_id = d.sector_id ?? (await onlySector(x))?.id ?? null
      if (!truthy(d.sector_id) || !(await x.exists('select 1 from sectors where id = $1 and active = true', [d.sector_id]))) return fail('sector_id', x.__('اختر القطاع.'))
      const logo = r.file('logo')
      d.logo = logo ? await storeShrunk(logo, 'logos', 1024) : null
      if (!truthy(d.plan_id)) {
        const name = trim(await x.platform('default_plan', ''))
        if (name !== '') { const p = await x.value('select id from plans where name = $1 and sector_id = $2 limit 1', [name, d.sector_id]); d.plan_id = truthy(p) ? p : null }
      }
      if (sub.subscription_mode !== N.TRIAL && !truthy(d.plan_id)) return fail('plan_id', x.__('اختر الباقة.'))
      d = { ...d, ...(await Co.shape(x, sub, d.plan_id ?? null)) }
      await assertPlanFits(x, d.sector_id, d.plan_id ?? null, sub.subscription_mode === N.TRIAL ? 'subscription_mode' : 'plan_id')
      Object.assign(d, { registration_source: K.Business.SOURCE_PLATFORM_MANUAL, whatsapp_mode: K.WHATSAPP_MODE_DEFAULT, whatsapp_shared_allowed: false })
      let made: { owner: Row; invoices: string[] } | null
      try {
        made = await attempt(x, async () => {
          const business = await Co.createBusiness(x, d), owner = await Co.createOwner(x, business, account.login_username, account.login_password)
          await Co.provisionCategories(x, business)
          await x.log('created', 'أضاف شركة: ' + business.name, { business_id: null, subject_id: business.id })
          await seal(x, business, K.NewCompanyAgreement.PLATFORM_FORM, sub.subscription_mode, x.user!)
          return { owner, invoices: await Co.start(x, business, sub, x.user!) }
        })
      } catch (e) { if (e instanceof DomainException) return fail('subscription_mode', e.message); throw e }
      if (made === null) return fail('login_username', x.__('أُضيفت شركةٌ بهذا الحساب للتوّ — لم يُكرَّر شيء.'))
      let msg = x.__('تم إضافة الشركة · حساب الدخول: :email', { email: made.owner.email })
      if (made.invoices.length) msg += ' · ' + x.__('الفواتير: :list', { list: made.invoices.join('، ') })
      if (d.status === K.Business.AWAITING_PAYMENT) msg += ' · ' + x.__('يُفتح الحساب بتسجيل سداد فاتورة الباقة.')
      return { to: INDEX(), toast: { msg, type: 'success' } }
    })
  }
  update(ctx: HttpContext) { return platform(ctx, (x, r) => updateBusiness(ctx, x, r)) }
  /** ‎`_method`‎ في جسم POST (Request::enableHttpMethodParameterOverride): نموذجُ التعديل يرفع الشعار فلا يُرسل PUT */
  spoofed(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const method = str(r.input('_method') as any).toUpperCase()
      if (method !== 'PUT' && method !== 'DELETE') throw new HttpAbort(405, `The ${method || 'POST'} method is not supported for route ${ctx.request.url().replace(/^\//, '')}. Supported methods: GET, HEAD, PUT, DELETE.`)
      ctx.request.method = () => method // وسيطُ Inertia يحوّل 302 إلى 303 لطريقة الطلب المقصودة
      return method === 'PUT' ? updateBusiness(ctx, x, r) : destroyBusiness(ctx, x)
    })
  }
  destroy(ctx: HttpContext) { return platform(ctx, (x) => destroyBusiness(ctx, x)) }
  activate(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const b = await x.findOrFail('businesses', ctx.params.id)
      if (!['معطل', 'معطّل'].includes(b.status)) return back(x.__('هذه الشركة ليست معطَّلة'), 'info')
      const expired = Co.expiredShop(b)
      await x.save('businesses', b, { status: expired ? 'منتهي' : 'نشط' }, BUSINESS)
      await x.log('status', 'أعاد تشغيل الشركة: ' + b.name, { business_id: null, subject_id: b.id })
      return back(expired ? x.__('أُعيد تشغيل الشركة، لكنّ اشتراكها منتهٍ — جدّده ليتمكّن التاجر من الدخول') : x.__('تمت إعادة تشغيل الشركة'), expired ? 'warning' : 'success')
    })
  }
  account(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const extra = await syncAccount(x, r, await x.findOrFail('businesses', ctx.params.id))
      if (extra === '') return back(x.__('لم يتغيّر شيء'), 'info')
      // C12-3: Laravel يُلحق كلمةَ المرور نصًّا بالشريط، والشريطُ يُحفظ في الجلسة. هنا يكفي «تم تغيير كلمة المرور» وهو في extra
      return back(x.__('تم تحديث حساب الدخول') + extra)
    })
  }

  // ───── الحذفُ النهائيّ: البابُ مقفلٌ ما لم يُفتح على الخادم صراحةً ─────
  purge(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      if (!purgeEnabled()) throw new NotFound('')
      const b = await x.findOrFail('businesses', ctx.params.id), squeeze = (s: any) => trim(str(s)).replace(/\s+/gu, ' '), given = r.input('confirm')
      if (given !== null && typeof given === 'object') throw new TypeError('Array to string conversion') // 500 كما في Laravel
      const typed = squeeze(given)
      if (typed === '' || typed !== squeeze(b.name)) throw invalid(x, { confirm: x.__('اكتب اسم الشركة كما هو مكتوب أعلاه — لم يُحذف شيء.') })
      try { await Purge.gate(x) } catch (e) { if (e instanceof RuntimeException) return { back: true, errors: { confirm: e.message } }; throw e }
      const busy: Reply = { back: true, errors: { confirm: x.__('حذفُ هذه الشركة جارٍ الآن — انتظر حتّى ينتهي.') } }
      let run = await x.one('select * from business_purges where business_id = $1 limit 1', [b.id])
      if (run && ['pending', 'running'].includes(run.status)) return busy
      const set = { business_name: str(b.name), requested_by: x.user!.id, requested_by_name: str(x.user!.name), status: 'pending', stage: 'queued', error: null, started_at: null, finished_at: null }
      try { if (run) await x.save('business_purges', run, set); else run = await x.create('business_purges', { business_id: b.id, ...set }) } catch (e: any) { if (e?.code) return busy; throw e }
      await push(x.client, purgeBusiness(Number(run.id)))
      return back(x.__('بدأ الحذف النهائي في الخلفية — تابع حالته في هذه الصفحة.'), 'info')
    })
  }
  purgeStatus(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      if (!purgeEnabled()) throw new NotFound('')
      const run = await x.one('select * from business_purges where business_id = $1 limit 1', [/^\d{1,18}$/.test(String(ctx.params.id)) ? ctx.params.id : 0])
      if (run === null) return { json: { status: null } }
      return { json: { status: run.status, stage: run.stage, label: Purge.label(x, run), rows: run.rows_total, users: run.users_deleted, files: run.files_deleted, verified: run.verified_at !== null, failures: Object.keys(JSON.parse(run.failures ?? '[]') ?? []).length, error: run.error, done: run.status === 'done' } }
    })
  }

  purgeDownload(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      if (!purgeEnabled()) throw new NotFound('')
      const run = await x.findOrFail('business_purges', ctx.params.runId)
      let tmp: string
      try { tmp = await Purge.open(x, run) } catch (e) { if (e instanceof RuntimeException) return { back: true, errors: { archive: e.message } }; throw e }
      await x.log('downloaded', x.__('نزّل أرشيف الحذف النهائي: :name (#:id)', { name: run.business_name, id: run.business_id }), { business_id: null, subject_type: 'App\\Models\\PurgeRun', subject_id: run.id, icon: 'download', color: 'warning' })
      return { download: tmp, type: 'application/zip', name: `purge-${run.business_id}-${run.created_at.slice(0, 10).replaceAll('-', '')}.zip`, sent: () => Purge.forget(tmp) }
    })
  }

  // ───── بريدُ الاستعادة ─────
  setRecovery(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const b = await x.findOrFail('businesses', ctx.params.id), owner = await ownerOr422(x, b)
      const email = trim((await r.validateSet(RecoveryRules.setEmail())).recovery_email).toLowerCase()
      if (onAccountDomain(email)) return { back: true, errors: { recovery_email: x.__('هذا عنوان دخولٍ داخليّ لا صندوق بريد — اكتب بريدًا تصله الرسائل فعلًا.') } }
      const previous = owner.recovery_email, about = { business_id: b.id, subject_id: b.id, subject_type: 'business' }
      await x.save('users', owner, { recovery_email: email, recovery_email_verified_at: null })
      await x.log('settings', 'مدير المنصة ضبط بريد استعادة (غير موثّق بعد) لمتجر «' + b.name + '»', { ...about, icon: 'mail' })
      const sent = await sendVerification(x, owner, email)
      if (filled(previous) && previous !== email) await x.log('settings', 'مدير المنصة استبدل بريد استعادةٍ سابقًا لمتجر «' + b.name + '»', { ...about, icon: 'shield-alert', color: 'warning' })
      return back(sent ? x.__('حُفظ البريد وأُرسل رمز التحقق — يُوثَّق حين يؤكده صاحب المتجر') : x.__('حُفظ البريد، وتعذّر إرسال الرمز الآن'), sent ? 'success' : 'error')
    })
  }
  resendRecovery(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const b = await x.findOrFail('businesses', ctx.params.id), owner = await Co.ownerOf(x, b.id)
      if (!owner || !filled(owner.recovery_email)) throw new HttpAbort(422, x.__('لا بريد استعادة محفوظ.'))
      const sent = await sendVerification(x, owner, owner.recovery_email)
      return back(sent ? x.__('أُرسل رمز التحقق') : x.__('تعذّر إرسال الرمز الآن'), sent ? 'success' : 'error')
    })
  }
  clearRecovery(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const b = await x.findOrFail('businesses', ctx.params.id), owner = await ownerOr422(x, b)
      await x.save('users', owner, { recovery_email: null, recovery_email_verified_at: null })
      await x.log('settings', 'مدير المنصة أزال بريد الاستعادة لمتجر «' + b.name + '»', { business_id: b.id, subject_id: b.id, subject_type: 'business', icon: 'shield-alert', color: 'warning' })
      return back(x.__('أُزيل بريد الاستعادة'))
    })
  }

  /**
   * الدخولُ باسم التاجر: جلسةٌ جديدةٌ برقمٍ ورمزٍ جديدين لا تحمل من جلسة المدير إلّا اللغة، ومعها رقمُه وبصمتُه (‎#470‎).
   * صفُّ جلسة المدير القديمة يبقى كما يتركه Laravel (regenerate بلا حذف)، ويفقد المتصفّح كعكتها.
   */
  impersonate(ctx: HttpContext) {
    return platform(ctx, async (x, r, _c, session) => {
      const b = await x.findOrFail('businesses', ctx.params.id)
      const target = await x.one(`select * from users where business_id = $1 and deleted_at is null order by case when role = 'admin' then 0 else 1 end, id limit 1`, [b.id])
      if (!target) return back(x.__('لا يوجد مستخدم في هذا المتجر للدخول به.'), 'warning')
      if (target.role === 'super_admin') throw new Forbidden('')
      await x.log('login', 'دخل كتاجر: ' + b.name, { business_id: null, subject_id: b.id })
      const from = r.previous(), shop = await loadShop(Number(b.id), x.plain), home = homeFor(userOf({ ...target, permissions: target.permissions === null ? null : JSON.parse(target.permissions), business: shop?.business ?? null }, shop)), admin = (await x.find('users', x.user!.id))!
      ctx.response.removeHeader('set-cookie')
      const made = await createSession(ctx, target)
      const payload = {
        ...(Object.hasOwn(session, 'locale') ? { locale: session.locale } : {}), ...made.session, inertia: { clear_history: true }, impersonator_id: Number(admin.id), impersonator_fp: supportFingerprint(admin.id, admin.remember_token),
        impersonate_return: from.startsWith(laravelBase + '/super-admin') ? from : INDEX(), toast: { msg: x.__('تدخل الآن باسم :name', { name: target.name }), type: 'info' }, _flash: { old: ['toast'], new: [] },
      }
      await db.query('update sessions set payload = $2 where id = $1', [made.sid, Buffer.from(JSON.stringify(payload)).toString('base64')])
      return { to: routeUrl(home) }
    })
  }
}
async function updateBusiness(ctx: HttpContext, x: P, r: Req): Promise<Reply> {
  const b = await x.findOrFail('businesses', ctx.params.id), d = await validateData(r)
  await assertComponentsMayOpen(x, b, d)
  if (!truthy(d.sector_id)) delete d.sector_id
  await assertPlanFits(x, d.sector_id ?? b.sector_id, 'plan_id' in d ? d.plan_id : b.plan_id)
  if ('plan_id' in d && Number(d.plan_id ?? 0) !== Number(b.plan_id ?? 0)) {
    const target = truthy(d.plan_id) ? await x.find('plans', d.plan_id) : null, over = target ? await exceededBy(x, b, target) : []
    if (over.length) return fail('plan_id', x.__('المتجر يتجاوز باقة «:plan»: :over. أنقص الزائد قبل التنزيل.', { plan: target!.name, over: over.join('، ') }))
  }
  await authorizeGrant(x, b, d, (await r.validateSet(Rules.update())).grant_reason ?? null)
  if (d.gift_orders_enabled && !b.gift_orders_enabled && isAddons(b)) return fail('gift_orders_enabled', x.__('طلبات الإهداء إضافة لهذا المتجر: اطلبها له أو امنحها بتاريخ من «خدمات أبعاد» في صفحته.'))
  const before = { ...b }
  await saveBusiness(x, b, d)
  for (const [flag, what] of FEATURE_LOG) {
    if (Boolean(b[flag]) === Boolean(before[flag])) continue
    if (flag === 'customer_invoice_preparation_enabled') {
      if (b[flag]) await x.save('businesses', b, { customer_invoice_preparation_enabled_at: stamp() }, { ...BUSINESS, customer_invoice_preparation_enabled_at: 'datetime' })
      else await cancelPendingPrints(x, b)
    }
    await x.log('updated', (b[flag] ? 'فتح' : 'أغلق') + ' ' + what + ': ' + b.name, { business_id: null, subject_id: b.id })
  }
  const logo = r.file('logo'), remove = r.boolean('remove_logo')
  if (logo || remove) {
    const old = b.logo
    await x.save('businesses', b, { logo: logo ? await storeShrunk(logo, 'logos', 1024) : null }, BUSINESS)
    if (filled(old) && old !== b.logo) Files.remove('public', old)
  }
  const extra = await syncAccount(x, r, b)
  await x.log('updated', 'عدّل الشركة: ' + b.name, { business_id: null, subject_id: b.id })
  return { to: INDEX(), toast: { msg: x.__('تم تحديث الشركة بنجاح') + extra, type: 'success' } }
}
async function destroyBusiness(ctx: HttpContext, x: P): Promise<Reply> {
  const b = await x.findOrFail('businesses', ctx.params.id)
  if (b.status === K.Business.AWAITING_PAYMENT) return back(x.__('هذا الحساب مقفل حتى سداد فاتورته — ألغِ الفاتورة إن لم يعد مطلوبًا.'), 'warning')
  await x.save('businesses', b, { status: 'معطل' }, BUSINESS)
  await x.log('deleted', 'عطّل الشركة: ' + b.name, { business_id: null, subject_id: b.id })
  return { to: INDEX(), toast: { msg: x.__('تم تعطيل الشركة'), type: 'warning' } }
}
async function ownerOr422(x: P, b: Row): Promise<Row> { const o = await Co.ownerOf(x, b.id); if (!o) throw new HttpAbort(422, x.__('هذه الشركة بلا حساب دخول.')); return o }
/** RecoveryController::sendVerification — الناقلُ والقالبُ من C10 ‏(shell/mail.ts)؛ وفشلُ الإرسال يُقال في الشريط ويُكتب في السجلّ، والرمزُ يبقى كما في Laravel */
async function sendVerification(x: P, owner: Row, email: string): Promise<boolean> {
  if (!mailConfigured()) return false
  const { OTP_SENT, USED, VERIFY } = S.RECOVERY, lasts = seconds('PASSWORD_RECOVERY_OTP_TTL', 600), code = String(randomInt(100000, 1000000)), after = (n: number) => stamp(now().plus({ seconds: n }))
  await x.exec('update password_recovery_challenges set used_at = $2, state = $3, updated_at = $2 where user_id = $1 and used_at is null', [owner.id, stamp(), USED])
  const challenge = await x.create('password_recovery_challenges', { token: random(48), user_id: owner.id, business_id: owner.business_id, state: OTP_SENT, expires_at: after(seconds('PASSWORD_RECOVERY_CHALLENGE_TTL', 1800)), ip_address: x.ip })
  await x.create('password_recovery_otps', { challenge_id: challenge.id, purpose: VERIFY, target_email: email, otp_hash: await hashPassword(code), attempts: 0, max_attempts: seconds('PASSWORD_RECOVERY_OTP_MAX_ATTEMPTS', 5), expires_at: after(lasts) })
  try { await sendMail(email, recoveryOtpMail(x.locale, code, Math.ceil(lasts / 60), false)); return true } catch (e: any) { x.note('error', 'recovery mail failed', { error: e?.message }); return false }
}
/** PrintJobs::cancelPending */
async function cancelPendingPrints(x: P, b: Row): Promise<void> {
  for (const job of await x.q(`select * from print_jobs where business_id = $1 and status = 'pending' order by id`, [b.id])) {
    const n = (await x.exec(`update print_jobs set status = 'cancelled', cancelled_at = $1, last_error = $2, updated_at = $1 where id = $3 and status = 'pending'`, [stamp(), x.__('أُغلق التجهيز بعد السداد لهذا النشاط قبل أن تُطبع.'), job.id])).count
    if (n !== 1) continue // أخذها صندوقٌ بينهما
    const number = await x.value('select i.number from customer_invoice_preparations p join customer_invoices i on i.id = p.customer_invoice_id and i.business_id = p.business_id where p.business_id = $1 and p.id = $2', [b.id, job.subject_id])
    await x.log('status', 'ورقة الصندوق' + (truthy(number) ? ' للفاتورة ' + number : '') + ': ' + 'أُلغيت قبل أن تُطبع — أُغلق التجهيز بعد السداد لهذا النشاط', { subject_id: Number(job.subject_id), subject_type: str(job.subject_type), business_id: Number(job.business_id) })
  }
}
