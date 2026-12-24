/**
 * T11 — إعدادات واتساب للتاجر (admin/integrations/whatsapp/*) — Laravel: Admin\WhatsAppController::{mode, numbers} وWhatsAppOnboardingController::{autoReply, guidedOrders}.
 * أفعالٌ تكتب في قاعدتنا وحدها (بلا Meta ولا طابور). سطرًا بسطر مع المتحكّم؛ الأخطاء back()->withErrors والتحقّق ValidationException.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, laravelBase } from '../t4/env.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from './t4_controller.js'
import * as ENT from '../t11/entitlements.js'
import * as I from '../t11/inbox.js'
import { NotPorted } from '../t11/php.js'
import { NotPorted as PlanNotPorted, STAMP } from '../t3/sale.js'
import { tr } from '../t5/lang.js'
import { prepare, validate } from '../t5/validate.js'
import { expectsJson, jsonOut, notPorted } from './t11_inbox_controller.js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'

const C = JSON.parse(readFileSync(resolve(pocRoot, 't11/data/constants.json'), 'utf8')) as { VALIDATION: Record<string, any>; GUIDED_ORDERS_BUSINESSES: number[]; PAYMOB: { PROVIDER: string; MODES: string[] } }
type R = Record<string, any>
const KINDS = ['api', 'business_app'], PURPOSES = ['notifications', 'campaigns'], MODES = ['abaad_shared', 'business_own']
const isOwner = (u: R) => u.role === 'admin' && !Array.isArray(u.permissions)
const filled = (v: any) => v !== null && v !== undefined && String(v).trim() !== ''

async function setting(bid: number, key: string, value: string | null) {
  const row = (await db.query('select id, value from settings where business_id = $1 and key = $2 order by id limit 1', [bid, key])).rows[0]
  if (!row) await db.query(`insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, ${STAMP}, ${STAMP})`, [bid, key, value])
  else if (row.value !== value) await db.query(`update settings set value = $2, updated_at = ${STAMP} where id = $1`, [row.id, value])
}
async function activity(ctx: HttpContext, user: R, description: string) {
  await db.query(
    `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
     values ($1,$2,$3,null,null,'settings',null,null,$4,'settings','primary',$5,${STAMP},${STAMP})`, [user.business_id, user.id, user.name, [...description].slice(0, 255).join(''), ctx.request.ip()])
}

type Ctx = { ctx: HttpContext; user: R; session: R; sid: string | null; locale: string; business: R; json: boolean; back: string }
async function enter(ctx: HttpContext, routeName: string): Promise<{ stop: any } | Ctx> {
  const g: any = await guard(ctx, routeName, true)
  if ('stop' in g) return { stop: g.stop }
  const { user, session, sid } = g
  if (Object.hasOwn(session, 'impersonator_id')) return { stop: notPorted(ctx, 'support session (Activity impersonator columns)') }
  const locale = await localeFor(user, session)
  const json = expectsJson(ctx)
  const business = user.business
  // CheckPlanFeature: admin.integrations.whatsapp* ⇒ whatsapp
  if (!(await ENT.allows(business, 'whatsapp'))) {
    const feature = tr(locale, 'إشعارات واتساب')
    const plan = business?.plan_id ? (await db.query('select name from plans where id = $1', [business.plan_id])).rows[0]?.name : null
    const m = ENT.isAddons(business) ? tr(locale, '«:feature» ليست ضمن اشتراكك. تواصل مع أبعاد لإضافتها.').replace(':feature', feature)
      : tr(locale, '«:feature» ليست في باقة «:plan». رقِّ الباقة لفتحها.').replace(':feature', feature).replace(':plan', plan ?? tr(locale, 'الحالية'))
    return { stop: json ? jsonOut(ctx, 403, { message: m }) : ctx.response.abort(m, 403) }
  }
  const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
  return { ctx, user, session, sid, locale, business, json, back }
}
const redirect = (e: Ctx) => e.ctx.response.redirect().status(302).toPath(e.back)
/** back()->withErrors([...]) — بلا إعادة المدخلات */
async function refuse(e: Ctx, errors: Record<string, string[]>) {
  if (e.json) return jsonOut(e.ctx, 422, { message: Object.values(errors)[0][0], errors })
  if (e.sid) await flash(e.sid, { errors: { default: { format: ':message', messages: errors } } })
  return redirect(e)
}
/** ValidationException — مع المدخلات القديمة */
async function invalid(e: Ctx, errors: Record<string, string[]>, raw: R) {
  if (e.json) {
    const all = Object.values(errors).flat()
    if (all.length > 1) throw new NotPorted('JSON validation summary with several errors (":count more errors" pluralisation)')
    return jsonOut(e.ctx, 422, { message: all[0], errors })
  }
  if (e.sid) await flash(e.sid, { errors: { default: { format: ':message', messages: errors } }, _old_input: raw })
  return redirect(e)
}
async function toastBack(e: Ctx, msg: string) {
  if (e.json) return e.ctx.response.status(302).header('location', e.back).send('')
  if (e.sid) await flash(e.sid, { toast: { msg, type: 'success' } })
  return redirect(e)
}
const wrap = async (ctx: HttpContext, fn: () => Promise<any>) => {
  try { return await fn() } catch (err) {
    if (err instanceof NotPorted || err instanceof PlanNotPorted) return notPorted(ctx, (err as Error).message)
    throw err
  }
}

export default class T11IntegrationsController {
  /** POST /admin/integrations/whatsapp/numbers */
  async numbers(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.integrations.whatsapp.numbers')
      if ('stop' in e) return e.stop
      const raw = ctx.request.all() as R
      const input = prepare(raw)
      const loc = e.locale === 'en' ? 'en' : 'ar'
      const errs: Record<string, string[]> = {}
      for (const p of PURPOSES) {
        const v = input[p]
        if (Object.hasOwn(input, p) && v !== null && v !== undefined && !(typeof v === 'string' && KINDS.includes(v))) (errs[p] ??= []).push(C.VALIDATION[loc].in.replaceAll(':attribute', C.VALIDATION[loc].attributes[p] ?? p))
      }
      if (Object.keys(errs).length) return invalid(e, errs, raw)
      const bid = Number(e.business.id)
      for (const p of PURPOSES) {
        if (!Object.hasOwn(input, p)) continue
        const kind = input[p] ?? null
        if (kind !== null) {
          const c = (await I.allForBusiness(bid)).find((x) => I.kindOf(x) === kind)
          if (!c || c.status === 'inactive') return refuse(e, { [p]: [tr(e.locale, 'اربط هذا الرقم أولًا — لا وصلة له الآن.')] })
        }
        const key = `whatsapp_number_${p}`
        if (kind === null) await db.query('delete from settings where business_id = $1 and key = $2', [bid, key]); else await setting(bid, key, kind)
      }
      await activity(ctx, e.user, 'واتساب — اختيار رقم الإشعارات والحملات')
      return toastBack(e, tr(e.locale, 'حُفظ اختيارك.'))
    })
  }

  /** POST /admin/integrations/whatsapp/mode */
  async mode(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.integrations.whatsapp.mode')
      if ('stop' in e) return e.stop
      const raw = ctx.request.all() as R
      const loc = e.locale === 'en' ? 'en' : 'ar'
      const input = prepare(raw)
      const V = C.VALIDATION[loc], attr = V.attributes.mode ?? 'mode'
      // ['required', Rule::in(...)] — بلا string: غير النصّ يفشل في in وحدها
      if (input.mode === null || input.mode === undefined || (Array.isArray(input.mode) && input.mode.length === 0)) return invalid(e, { mode: [V.required.replaceAll(':attribute', attr)] }, raw)
      if (typeof input.mode !== 'string' || !MODES.includes(input.mode)) return invalid(e, { mode: [V.in.replaceAll(':attribute', attr)] }, raw)
      const mode = String(input.mode)
      const b = e.business
      const bid = Number(b.id)
      if (mode === 'abaad_shared' && !I.canUseShared(b)) return refuse(e, { mode: [tr(e.locale, 'الإرسال عبر رقم أبعاد غير متاحٍ لحسابك — اربط رقم متجرك.')] })
      if (mode === 'business_own') {
        if (!(await ENT.canUseOwnNumber(b))) return refuse(e, { mode: [tr(e.locale, 'ربط رقم المتجر ميزة غير مفعّلة لحسابك — راجع أبعاد.')] })
        const own = await I.forBusiness(bid)
        const noLink = tr(e.locale, 'اربط رقم متجرك أولًا — لا وصلة صالحة بعد.')
        if (!own || !I.isConnected(own)) return refuse(e, { mode: [noLink] })
        const stop = await I.lockStop(own)
        if (stop !== null) return refuse(e, { mode: [tr(e.locale, I.lockSays(stop)[0])] })
        if (!(await I.isUsable(own))) return refuse(e, { mode: [noLink] })
        if (!(await mayOwn(own))) {
          const open = (await db.query("select 1 from whatsapp_sender_adoptions where business_id = $1 and state = 'checking' limit 1", [bid])).rowCount! > 0
          return refuse(e, { mode: [open ? tr(e.locale, 'رقمك قيد التحقّق — يصير رقم إرسال متجرك تلقائيًّا حين تكتمل مراحله، ويبقى إرسالك كما هو حتى ذلك.') : tr(e.locale, 'لا يُحوَّل الإرسال إلى رقم متجرك قبل أن يُراجَع دليل فوترته ويُعرف حساب رسائله — ويبقى إرسالك كما هو حتى ذلك.')] })
        }
      }
      const from = String(b.whatsapp_mode)
      if (from !== mode) await db.query(`update businesses set whatsapp_mode = $2, updated_at = ${STAMP} where id = $1`, [bid, mode])
      if (mode === 'abaad_shared') await db.query(`update whatsapp_sender_adoptions set state = 'closed', closed_why = 'chose_shared', closed_at = ${STAMP}, next_check_at = null, updated_at = ${STAMP} where business_id = $1 and state = 'checking'`, [bid])
      const label = (m: string) => tr(e.locale, m === 'business_own' ? 'رقم المتجر' : 'رقم أبعاد')
      await activity(ctx, e.user, `واتساب — بدّل وضع الإرسال: ${label(from)} ← ${label(mode)}`)
      return toastBack(e, tr(e.locale, 'حُفظ وضع الإرسال'))
    })
  }

  /** POST /admin/integrations/whatsapp/auto-reply */
  async autoReply(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.integrations.whatsapp.autoReply')
      if ('stop' in e) return e.stop
      if (!isOwner(e.user)) return refuse(e, { ar: [tr(e.locale, 'هذا الإعداد لصاحب الحساب أو مديره.')] })
      const raw = ctx.request.all() as R
      const loc = e.locale === 'en' ? 'en' : 'ar'
      const input = prepare(raw)
      const errs = validate(input, {
        enabled: ['required', 'boolean'], ar: ['nullable', 'string', 'max:900'], en: ['nullable', 'string', 'max:900'], branch_id: ['nullable', 'integer'], cooldown_hours: ['required', 'integer', 'min:1', 'max:168'],
      }, loc)
      if (Object.keys(errs).length) return invalid(e, errs, raw)
      const bid = Number(e.business.id)
      const branch = filled(input.branch_id) && (await db.query('select 1 from branches where business_id = $1 and id = $2 and deleted_at is null limit 1', [bid, input.branch_id])).rowCount ? String(input.branch_id) : null
      const on = !(input.enabled === false || input.enabled === 0 || input.enabled === '0' || input.enabled === '' || input.enabled === null)
      const cut = (v: any) => [...String(v ?? '')].slice(0, 900).join('')
      await setting(bid, 'whatsapp_autoreply_enabled', on ? '1' : '0')
      await setting(bid, 'whatsapp_autoreply_ar', cut(input.ar))
      await setting(bid, 'whatsapp_autoreply_en', cut(input.en))
      await setting(bid, 'whatsapp_autoreply_branch_id', branch)
      await setting(bid, 'whatsapp_autoreply_cooldown_hours', String(Math.max(1, Number.parseInt(String(input.cooldown_hours), 10) || 12)))
      await activity(ctx, e.user, 'واتساب — الردّ التلقائيّ: ' + (on ? 'شُغّل' : 'أُوقف'))
      return toastBack(e, tr(e.locale, 'حُفظ الردّ التلقائي'))
    })
  }

  /** POST /admin/integrations/whatsapp/guided-orders */
  async guidedOrders(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.integrations.whatsapp.guidedOrders')
      if ('stop' in e) return e.stop
      const bid = Number(e.business.id)
      if (!C.GUIDED_ORDERS_BUSINESSES.includes(bid)) return e.json ? jsonOut(ctx, 404, { message: '' }) : ctx.response.abort('', 404)
      if (!isOwner(e.user)) return refuse(e, { enabled: [tr(e.locale, 'هذا الإعداد لصاحب الحساب أو مديره.')] })
      const raw = ctx.request.all() as R
      const loc = e.locale === 'en' ? 'en' : 'ar'
      const errs = validate(prepare(raw), { enabled: ['required', 'boolean'] }, loc)
      if (Object.keys(errs).length) return invalid(e, errs, raw)
      const v = prepare(raw).enabled
      const on = !(v === false || v === 0 || v === '0')
      await setting(bid, 'whatsapp_orders_enabled', on ? '1' : '0')
      await activity(ctx, e.user, 'واتساب — الطلبات الآليّة: ' + (on ? 'شُغّلت' : 'أُوقفت'))
      // WhatsAppOrders::active — الشروط: رقم صالح بوضع المتجر + الصندوق + التجهيز + رابط الدفع
      const b = (await db.query('select * from businesses where id = $1', [bid])).rows[0]
      const ready = await ordersReady(b)
      return toastBack(e, on && !ready ? tr(e.locale, 'حُفظ — ولا تعمل الطلبات الآلية حتى تكتمل شروطها') : tr(e.locale, 'حُفظ إعداد الطلبات الآلية'))
    })
  }
}

/** WhatsAppSender::mayOwn */
async function mayOwn(c: R): Promise<boolean> {
  const proven = async () => {
    if (!(c.owner_type === 'business' && filled(c.business_id) && filled(c.phone_number_id) && !I.isOwnApp(c))) return false
    if (!(await I.isUsable(c))) return false
    return ((await db.query("select 1 from whatsapp_sender_adoptions where whatsapp_connection_id = $1 and phone_number_id = $2 and state = 'adopted' limit 1", [c.id, String(c.phone_number_id)])).rowCount ?? 0) > 0
  }
  if (I.lockApplies(c)) {
    const lockProven = (await I.billingRow(c))?.state === 'proven'
    const checking = ((await db.query("select 1 from whatsapp_sender_adoptions where business_id = $1 and state = 'checking' limit 1", [c.business_id])).rowCount ?? 0) > 0
    return (await I.isUsable(c)) && ((await proven()) || (lockProven && !checking))
  }
  if (await proven()) return true
  // WhatsAppOwnApp::readyForOwnMode
  return c.owner_type === 'business' && (await I.isUsable(c)) && c.billing_state === 'confirmed' && (await I.sendAccountProblem(c)) === null
}

/** WhatsAppOrders::readiness ثمّ active(): رقمٌ صالح بوضع المتجر، الصندوق، التجهيز، رابط الدفع (Paymob) */
async function ordersReady(b: R): Promise<boolean> {
  const line = await I.resolve(b)
  const number = (await I.blockReason(b)) === null && (await I.effectiveMode(b)) === 'business_own' && line !== null && line.owner_type === 'business'
  const inbox = await I.available(b)
  const preparation = Boolean(b.customer_invoice_preparation_enabled)
  const gw = (await db.query('select * from payment_gateways where business_id = $1 and provider = $2 limit 1', [b.id, C.PAYMOB.PROVIDER])).rows[0]
  const links = Boolean(gw && gw.active && filled(gw.public_key) && filled(gw.secret_key) && filled(gw.hmac_secret) && filled(gw.card_integration_id) && filled(gw.api_key) && C.PAYMOB.MODES.includes(gw.mode))
  return number && inbox && preparation && links
}
