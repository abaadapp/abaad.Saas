/** C12 — SuperAdmin\\UserController (الكتابة) · ImpersonationController::startUser. القراءةُ في T12 ‏(users.index وusers.show) */
import { forgetUser } from '../../push/push.js'
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../../core/validation/generated/super_admin_user_controller.js'
import { hashPassword } from '../../settings/password.js'
import { endOtherSessions, endSessions } from '../../shell/user_sessions.js'
import { PLATFORM_ROLES, refusalReason } from '../../t12/users.js'
import { back, platform, type Req } from '../http.js'
import { filled, Forbidden, NotFound, routeUrl, stamp, type P, type Row } from '../support/ctx.js'
import { enter } from '../support/impersonation.js'

const ACTIVE = 'نشط', SALES = 'platform_sales'
const onPlatform = (role: any): boolean => PLATFORM_ROLES.includes(role)
/** ‎User::findOrFail‎ — المحذوفُ غيرُ موجود */
async function alive(x: P, id: any): Promise<Row> {
  const u = await x.find('users', id)
  if (!u || u.deleted_at) throw new NotFound('users', id)
  return u
}
/** هل هذا آخرُ مدير منصّةٍ يستطيع الدخول؟ الموقوفُ والمحذوفُ لا يفتحان اللوحة */
const lastWayIntoThePanel = async (x: P, u: Row): Promise<boolean> =>
  u.role === 'super_admin' && !(await x.exists("select 1 from users where role = 'super_admin' and status = $1 and id <> $2 and deleted_at is null", [ACTIVE, u.id]))
/** نسخةُ القواعد: دورُ المنصّة بلا نشاطٍ وعلى نطاق أبعاد، والبريدُ لمحذوفٍ يُسمّى سببُه */
async function context(x: P, r: Req): Promise<'merchant' | 'platform' | 'trashed-email' | 'platform-trashed-email'> {
  const email = r.input('email'), gone = typeof email === 'string' && (await x.exists('select 1 from users where email = $1 and deleted_at is not null', [email])), team = onPlatform(r.input('role'))
  return gone ? (team ? 'platform-trashed-email' : 'trashed-email') : team ? 'platform' : 'merchant'
}

export default class UsersController {
  store(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.store({ context: await context(x, r) }))
      await x.create('users', {
        name: d.name, email: d.email, phone: d.phone ?? null, role: d.role, business_id: onPlatform(d.role) ? null : d.business_id, status: ACTIVE, password: await hashPassword(d.password),
        dashboard_money: ['admin', 'super_admin'].includes(d.role) ? null : false,
      })
      await x.log('created', 'أضاف مستخدمًا للمنصة: ' + d.name)
      if (d.role === SALES) await x.log('updated', 'منح صلاحية مبيعات المنصة (CRM) للمستخدم: ' + d.name)
      return back(x.__('تم إضافة المستخدم بنجاح'))
    })
  }
  update(ctx: HttpContext) {
    return platform(ctx, async (x, r, _ctx, _session, sid) => {
      const u = await alive(x, ctx.params.id), { password, ...d } = await r.validateSet(Rules.update({ context: await context(x, r), id: u.id }))
      if (d.role !== 'super_admin' && (await lastWayIntoThePanel(x, u))) return { back: true, input: true, errors: { role: x.__('لا يمكن تنزيل آخر مدير منصة — لن يبقى حسابٌ يفتح اللوحة. أنشئ مديرًا غيره أولًا.') } }
      const wasSales = u.role === SALES, isSales = d.role === SALES, on = { subject_id: u.id }
      await x.save('users', u, { ...d, business_id: onPlatform(d.role) ? null : d.business_id })
      if (isSales !== wasSales) await x.log('updated', (isSales ? 'منح صلاحية مبيعات المنصة (CRM) للمستخدم: ' : 'سحب صلاحية مبيعات المنصة (CRM) من المستخدم: ') + u.name, on)
      if (filled(password)) {
        await x.save('users', u, { password: await hashPassword(password) })
        await (Number(u.id) === x.user!.id ? endOtherSessions(x.plain, u as any, sid, ctx.request.header('cookie')) : endSessions(x.plain, u as any))
        await x.log('updated', 'غيّر كلمة مرور المستخدم: ' + u.name, on)
      }
      await x.log('updated', 'عدّل بيانات المستخدم: ' + u.name, on)
      return back(x.__('تم تحديث بيانات المستخدم'))
    })
  }
  destroy(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const u = await alive(x, ctx.params.id)
      if (Number(u.id) === x.user!.id) return back(x.__('لا يمكنك حذف حسابك الخاص'), 'danger')
      if (await lastWayIntoThePanel(x, u)) return back(x.__('لا يمكن حذف آخر مدير منصة'), 'danger')
      await x.save('users', u, { deleted_at: stamp() })
      await forgetUser(x.plain, Number(u.id))
      await x.log('deleted', 'حذف المستخدم: ' + u.name, { subject_id: u.id, subject_type: 'user' })
      return back(x.__('تم حذف المستخدم — يمكن استعادته'))
    })
  }
  restore(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const u = await x.find('users', ctx.params.id)
      if (!u?.deleted_at) throw new NotFound('users', ctx.params.id)
      await x.save('users', u, { deleted_at: null })
      await x.log('restored', 'استعاد المستخدم: ' + u.name, { subject_id: u.id })
      return back(x.__('تمت استعادة المستخدم'))
    })
  }
  toggle(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const u = await alive(x, ctx.params.id), on = u.status !== ACTIVE
      if (Number(u.id) === x.user!.id) return back(x.__('لا يمكنك تعطيل حسابك الخاص'), 'danger')
      if (!on && (await lastWayIntoThePanel(x, u))) return back(x.__('لا يمكن إيقاف آخر مدير منصة'), 'danger')
      await x.save('users', u, { status: on ? ACTIVE : 'موقوف' })
      if (!on) await endSessions(x.plain, u as any)
      await x.log('status', (on ? 'فعّل' : 'أوقف') + ' حساب المستخدم: ' + u.name, { subject_id: u.id })
      return back(on ? x.__('تم تفعيل الحساب') : x.__('تم إيقاف الحساب'), on ? 'success' : 'warning')
    })
  }
  /** «دخول كمستخدم» — الحسابُ المختار بعينه بصلاحياته كما هي */
  impersonate(ctx: HttpContext) {
    return platform(ctx, async (x, r, _c, session) => {
      const target = await x.find('users', ctx.params.id)
      if (!target || target.deleted_at) throw new NotFound('')
      if (target.role === 'super_admin') throw new Forbidden('')
      const why = await refusalReason({ ...target })
      if (why) return back(x.__(why), 'warning')
      const shop = await x.find('businesses', target.business_id)
      await x.log('login', `دخل كمستخدم: ${target.name} #${target.id} — ${shop!.name} #${shop!.id}`, { business_id: null, subject_type: 'user', subject_id: target.id })
      return enter(ctx, x, r, session, target, routeUrl('super-admin.users.index'))
    })
  }
}
