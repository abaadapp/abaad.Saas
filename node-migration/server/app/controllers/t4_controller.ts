import { ziggyFn } from '../core/ziggy_fn.js'
import { sealHeaders } from '../settings/headers.js'
import { DIAGNOSTICS } from '../core/diagnostics.js'
import type { HttpContext } from '@adonisjs/core/http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, K, laravelBase, pocRoot, ziggy } from '../t4/env.js'

// الوجهات تؤخذ من جدول مسارات أبعاد بالاسم (route('login') = '/' لا '/login')
const uri = (name: string) => '/' + String((ziggy.routes ?? ziggy)[name].uri).replace(/^\/+/, '')
import { resolveLaravelAuth, type LaravelUser } from '../t4/session.js'
import { createSession, csrfOk, ejectUser, flash, refreshCookies, seenFlash, touchAndAge } from '../t4/session_write.js'
import { blockReason, isHard, loadBusiness, maintenance, supportRefusal } from '../t4/tenancy.js'
import * as P from '../t4/permissions.js'
import { routesFor, tableFor } from '../t4/route_groups.js'
import { T } from '../t3c/consts.js'
import { translations, tr } from '../t5/lang.js'
import { featureMap } from '../t5/plan.js'
import { NotPorted } from '../t3/sale.js'
import { T5C } from '../t5/validate.js'
import { throttle, tooMany } from '../website/throttle.js'

const SUPPORTED = ['ar', 'en']

export async function localeFor(user: LaravelUser | null, session: Record<string, any>): Promise<string> {
  let locale: any = session.locale
  if (!SUPPORTED.includes(locale) && user) locale = user.locale
  if (!SUPPORTED.includes(locale) && user?.business_id) {
    locale = (await db.query("select value from settings where business_id = $1 and key = 'locale' limit 1", [user.business_id])).rows[0]?.value
  }
  if (!SUPPORTED.includes(locale)) {
    locale = (await db.query("select value from settings where business_id is null and key = 'locale' limit 1")).rows[0]?.value
  }
  return SUPPORTED.includes(locale) ? locale : 'ar'
}

/**
 * T4C — من يملك دورة حياة الجلسة (إنشاء، هدم، تدوير رمز التذكّر):
 *   laravel (الافتراضيّ): AdonisJS يحوّل إلى /session/resume ولا يُنشئ ولا يهدم. يكتب last_activity والوميض و_previous فقط.
 *   shared: سلوك T4B (AdonisJS يُنشئ جلسة «تذكّرني» ويُخرج الموقوف بنفسه) — يبقى للمقارنة.
 */
const OWNER = process.env.T4_SESSION_OWNER === 'shared' ? 'shared' : 'laravel'

export function resume(ctx: HttpContext, session: Record<string, any>) {
  // عاد للتوّ من /session/resume وما زال AdonisJS يريد التحويل: حكم النظامين مختلف — يتوقّف ولا يدور
  if (session._resumed || ctx.request.method() !== 'GET') return ctx.response.status(409).send('T4C: session state mismatch')
  return ctx.response.redirect().toPath(laravelBase + '/session/resume?to=' + encodeURIComponent(ctx.request.url(true)))
}

/** Request::expectsJson — ن١: ضيفٌ بعميل JSON يأخذ 401 لا تحويلًا (مسار auth في Laravel) */
export function expectsJson(ctx: HttpContext): boolean {
  const accept = (ctx.request.header('accept') ?? '').split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const any = accept === '' || accept === '*/*' || accept === '*'
  return /[\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)
}

/** سلسلة حرّاس مجموعة admin: auth → tenant → business → panel → ability (export.tenant و plan لا يمسّان هذا المسار) */
export async function guard(ctx: HttpContext, routeName: string, write = false, panel = true) {
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (DIAGNOSTICS) ctx.response.header('X-T4-Auth', `${auth.via ?? 'guest'}:${auth.reason}`)
  let { user, session, sid } = auth
  // C13: ترويساتُ وسيط SecurityHeaders ومنعُ التخزين على كلّ ردٍّ من هذا الباب — دالّةُ C4 نفسُها؛ و419 والزائرُ قبل الوسيط فلا يحملانها
  let trusted = false
  sealHeaders(ctx, () => trusted && user !== null)

  // مجموعة web في Laravel: ValidateCsrfToken يسبق auth — فالكتابة بلا رمز صحيح 419 حتى للضيف
  if (write && !csrfOk(ctx, session)) return { stop: ctx.response.status(419).send('Page Expired') }
  trusted = true

  if (user && auth.via === 'remember') {
    if (OWNER === 'laravel') return { stop: resume(ctx, session) } // Laravel يُنشئ الجلسة ويطلق حدث الدخول
    // الوضع القديم (T4B): تُنشأ جلسة Laravel كاملة من AdonisJS
    const created = await createSession(ctx, user)
    sid = created.sid
    session = created.session
  } else if (sid) {
    // StartSession::storeCurrentUrl: زيارة GET كاملة فقط (لا XHR ولا Inertia) تحدّث _previous
    const full = ctx.request.method() === 'GET' && !ctx.request.ajax() && user
    const previous = full ? { url: `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`, route: routeName } : null
    const live = await touchAndAge(sid, seenFlash(session), previous)
    if (!live) user = null
    else refreshCookies(ctx, auth.cookies)
  }
  if (!user) {
    // ن١: Laravel (auth) يردّ 401 {"message":"Unauthenticated."} لعميل JSON؛ ن٢: وتحويله لا يحمل استعلام الطلب (forwardQueryString في config/app.ts يُلحقه) فيُمسح
    if (expectsJson(ctx)) return { stop: ctx.response.status(401).header('content-type', 'application/json').send('{"message":"Unauthenticated."}') }
    return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('login')) }
  }
  user.business = await loadBusiness(user)

  if (Object.hasOwn(session, 'impersonator_id')) {
    // PR #470 (CheckTenantStatus): المدير المنتحِل أُوقف/حُذف أو تغيّرت بصمته ⇒ تنتهي جلسة الدعم (إنهاءٌ صلب)
    const why = await supportRefusal(session)
    if (why) {
      if (DIAGNOSTICS) ctx.response.header('X-T4-Block', why)
      if (OWNER === 'laravel') return { stop: resume(ctx, session) }
      await ejectUser(sid, user)
      return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('login')) }
    }
  } else {
    if (user.role !== 'super_admin' && (await maintenance())) {
      ctx.response.status(503)
      return { stop: ctx.inertia.render('Auth/Maintenance' as any, { message: 'النظام في وضع الصيانة مؤقّتًا. سنعود بعد قليل.' } as any) }
    }
    const reason = await blockReason(user)
    if (reason) {
      if (DIAGNOSTICS) ctx.response.header('X-T4-Block', reason)
      // Laravel: Auth::logout() + invalidate() عند المنع الصلب — وAdonisJS يفعل مثله منذ T4B
      if (isHard(reason) && OWNER === 'laravel') return { stop: resume(ctx, session) } // Laravel يُخرجه ويكتب رسالة السبب
      if (isHard(reason)) await ejectUser(sid, user)
      return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri(isHard(reason) ? 'login' : 'subscription.expired')) }
    }
  }
  if (!user.business_id) {
    if (user.role === 'super_admin') {
      // RequiresBusiness: يعود إلى لوحته ومعه رسالة (وميضٌ للطلب التالي)
      if (sid) await flash(sid, { toast: { msg: (T.MESSAGES[await localeFor(user, session)] ?? T.MESSAGES.ar).super_toast, type: 'info' } })
      return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('super-admin.dashboard')) }
    }
    return { stop: ctx.response.abort(tr(await localeFor(user, session), 'حسابك غير مرتبط بأي متجر.'), 403) }
  }
  // مجموعة pos في Laravel بلا وسيط panel — T3 يمرّر panel=false
  if (panel && !P.entersPanel(user)) return { stop: ctx.response.abort(tr(await localeFor(user, session), 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'), 403) }
  if (!P.isShell(routeName)) {
    const action = P.routeAction(routeName)
    if (action !== null) {
      if (!P.may(user, action)) return { stop: ctx.response.abort(tr(await localeFor(user, session), 'ليس لديك صلاحية لهذا الإجراء.'), 403) }
    } else {
      if (routeName.startsWith('admin.') && !P.entersBySections(user)) return { stop: ctx.response.abort(tr(await localeFor(user, session), 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'), 403) }
      const section = P.sectionFromRoute(routeName)
      if (!P.allows(user, section)) {
        const m = ((T5C as any).ACCESS[await localeFor(user, session)] ?? (T5C as any).ACCESS.ar).section as string
        return { stop: ctx.response.abort(m.replace(':section', section), 403) }
      }
    }
  }
  return { user, session, sid }
}


/** خصائص لم تُنقل: تُقرأ من ملفّ التقطه اختبار الشريط الجانبيّ من Laravel — فقط حين يطلبه الاختبار بترويسة صريحة */
export function passthroughFor(ctx: HttpContext, user: LaravelUser, slot: string) {
  if (!DIAGNOSTICS || ctx.request.header('x-t4-passthrough') !== 'file') return null
  const f = resolve(pocRoot, 't4/data/passthrough', `${user.id}.${slot}.json`)
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null
}

export async function renderShell(ctx: HttpContext, user: LaravelUser, session: Record<string, any>, component: string, props: Record<string, any>, passthrough: any, planFeatures?: Record<string, boolean>) {
  const locale = await localeFor(user, session)
  const everything = user.role === 'super_admin' || Object.hasOwn(session, 'impersonator_id')
  const group = everything ? 'all' : 'merchant'
  const base = `${ctx.request.protocol()}://${ctx.request.host()}`
  ;(ctx as any).t4 = {
    auth: planFeatures ? { ...P.authProps(user, session, locale), planFeatures } : P.authProps(user, session, locale),
    ...(planFeatures ? { translations: translations(locale) } : {}),
    flash: {
      toast: session.toast ?? null,
      status: session.status ?? null,
      password: session.issued_password ?? null,
      uploaded: session.uploaded ?? null,
      uploaded_meta: session.uploaded_meta ?? null,
      websiteConfirmed: null,
      paymentLink: session.paymentLink ?? null,
      whatsappClientLink: session.whatsappClientLink ?? null,
      paymentLinkIssued: Boolean(session.paymentLinkIssued),
    },
    csrf: session._token ?? null,
    errors: Object.fromEntries(Object.entries(session.errors?.default?.messages ?? {}).map(([k, v]) => [k, (v as string[])[0]])),
    locale,
    dir: locale === 'en' ? 'ltr' : 'rtl',
    passthrough,
  }
  return ctx.inertia.render(component as any, props as any, {
    locale,
    csrfToken: session._token ?? '',
    routeGroup: group,
    ziggyJson: JSON.stringify(tableFor(group, base)),
    ziggyFn,
  })
}

export default class T4Controller {
  async branches(ctx: HttpContext) {
    const g = await guard(ctx, 'admin.branches.index')
    if ('stop' in g) return g.stop
    const { user, session } = g

    // Demo::branches() — بشرط business_id صريح، و SoftDeletes على الفروع
    const rows = await db.query(
      `select b.id, b.name, b.phone, b.address,
              (select count(*) from orders o where o.branch_id = b.id and o.is_held = false and o.status <> $2) as orders,
              (select count(*) from pos_devices d where d.branch_id = b.id) as devices
         from branches b where b.business_id = $1 and b.deleted_at is null order by b.id`,
      [user.business_id, K.ORDER_CANCELLED]
    )
    const branches = rows.rows.map((b) => ({ id: Number(b.id), name: b.name, phone: b.phone, address: b.address, orders: Number(b.orders), devices: Number(b.devices) }))
    let planFeatures: Record<string, boolean>
    try { planFeatures = await featureMap(user.business) } catch (err: any) {
      if (err instanceof NotPorted) return ctx.response.status(501).send('T4: not ported — ' + err.message)
      throw err
    }
    return renderShell(ctx, user, session, 'Admin/Branches/Index', { branches }, passthroughFor(ctx, user, 'branches'), planFeatures)
  }

  /**
   * تشخيصيّ لاختبار الشريط الجانبيّ فقط: صفحة دخول المستخدم (لوحة التحكّم/المنتجات).
   * جسم الصفحة ومكوّنها مأخوذان من Laravel كما هما؛ الحرّاس و auth والخصائص المنقولة يحسبها AdonisJS.
   * بلا ملفّ ملتقَط يُرجع 501 — لا يُختلق شيء.
   */
  async entry(ctx: HttpContext) {
    const name = ctx.request.url().startsWith('/admin/products') ? 'admin.products.index' : 'admin.dashboard'
    const g = await guard(ctx, name)
    if ('stop' in g) return g.stop
    const pt = passthroughFor(ctx, g.user, 'entry')
    if (!pt) return ctx.response.status(501).send('T4: هذه الصفحة غير منقولة')
    return renderShell(ctx, g.user, g.session, pt.component, {}, pt.props)
  }

  /**
   * T4B — عمليّة كتابة غير ماليّة: تعديل الفرع (BranchController::update).
   * الترتيب كما في Laravel: CSRF ← المصادقة ← المستأجر ← اللوحة ← الصلاحية ← التحقّق ← الكتابة ← السجلّ ← الوميض ← 303.
   */
  async branchUpdate(ctx: HttpContext) {
    const g = await guard(ctx, 'admin.branches.update', true)
    if ('stop' in g) return g.stop
    const { user, session, sid } = g
    const id = String(ctx.params.id)
    const found = /^\d+$/.test(id)
      ? (await db.query('select * from branches where business_id = $1 and id = $2 and deleted_at is null', [user.business_id, id])).rows[0]
      : null
    if (!found) return ctx.response.abort('Not Found', 404)

    // TrimStrings + ConvertEmptyStringsToNull
    const body = ctx.request.all() as Record<string, any>
    const norm = (v: any) => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v)
    const input: Record<string, any> = {}
    for (const k of ['name', 'phone', 'address']) if (Object.hasOwn(body, k)) input[k] = norm(body[k])

    const M = K.BRANCH_VALIDATION[await localeFor(user, session)]
    const messages: Record<string, string[]> = {}
    const len = (v: string) => [...v].length
    if (input.name === undefined || input.name === null) messages.name = [M.name_required]
    else if (typeof input.name !== 'string' || len(input.name) > 255) messages.name = [M.name_max]
    else {
      const dup = await db.query('select 1 from branches where name = $1 and business_id = $2 and deleted_at is null and id <> $3 limit 1', [input.name, user.business_id, id])
      if (dup.rowCount) messages.name = [M.name_unique]
    }
    if (typeof input.phone === 'string' && len(input.phone) > 50) messages.phone = [M.phone_max]
    if (typeof input.address === 'string' && len(input.address) > 255) messages.address = [M.address_max]

    const back = ctx.request.header('referer') ?? laravelBase + '/admin/branches'
    if (Object.keys(messages).length) {
      if (sid) await flash(sid, { errors: { default: { format: ':message', messages } }, _old_input: body })
      return ctx.response.redirect().status(303).toPath(back)
    }

    const client = await db.connect()
    let moved = 0
    try {
      await client.query('begin')
      const stamp = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
      const sets = Object.keys(input).filter((k) => (input[k] ?? null) !== (found[k] ?? null))
      if (sets.length) {
        await client.query(`update branches set ${sets.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = ${stamp} where id = $1`, [id, ...sets.map((k) => input[k])])
      }
      const was = String(found.name)
      if (was !== input.name) moved = (await client.query('update users set branch = $1 where business_id = $2 and branch = $3', [input.name, user.business_id, was])).rowCount ?? 0
      const imp = session.impersonator_id ? (await client.query('select id, name from users where id = $1 and deleted_at is null', [session.impersonator_id])).rows[0] : null
      const description = was === input.name ? 'عدّل بيانات الفرع: ' + input.name : 'غيّر اسم الفرع: ' + was + ' ← ' + input.name
      await client.query(
        `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
         values ($1,$2,$3,$4,$5,'updated','branch',$6,$7,'pencil','info',$8,${stamp},${stamp})`,
        [user.business_id, user.id, user.name, imp?.id ?? null, imp?.name ?? null, id, [...description].slice(0, 255).join(''), ctx.request.ip()]
      )
      await client.query('commit')
    } catch (e) {
      await client.query('rollback')
      throw e
    } finally {
      client.release()
    }
    if (sid) await flash(sid, { toast: { msg: moved > 0 ? String(M.saved_moved).replace(':n', String(moved)) : M.saved, type: 'success' } })
    return ctx.response.redirect().status(303).toPath(back)
  }

  /** RouteGroupController: مجموعةٌ مجهولة 404 (abort_unless COVERS)؛ غير الضيف يلزمه دخول 401؛ «all» لمدير المنصّة أو جلسة الدعم وحدهما 403 */
  async routeGroup(ctx: HttpContext) {
    const group = String(ctx.params.group)
    // ‎throttle:60,1,route-groups‎ قبل المتحكّم: لمستخدمه أو لعنوانه
    const { user } = await resolveLaravelAuth(ctx.request.header('cookie')), v = await throttle(user ? Number(user.id) : `|${ctx.request.ip()}`, 'route-groups', 60, 1)
    if (v.limited) return tooMany(ctx, v, 'ar')
    ctx.response.header('X-RateLimit-Limit', String(v.limit)).header('X-RateLimit-Remaining', String(v.remaining))
    if (!['all', 'merchant', 'pos', 'guest'].includes(group)) return ctx.response.status(404).send('Not Found')
    if (group !== 'guest') {
      const a = await resolveLaravelAuth(ctx.request.header('cookie'))
      if (!a.user) return ctx.response.status(401).send('Unauthorized')
      if (group === 'all' && a.user.role !== 'super_admin' && !Object.hasOwn(a.session ?? {}, 'impersonator_id')) return ctx.response.status(403).send('')
    }
    return { group, routes: routesFor(group) }
  }

  /** قرارات AdonisJS لكل مستخدم — تُقارَن بملفّ الحَكَم (oracle-users.json) */
  async decisions() {
    const out: Record<string, any> = {}
    const users = await db.query('select * from users order by id')
    for (const u of users.rows) {
      u.business = await loadBusiness(u)
      out[u.email] = {
        id: Number(u.id), role: u.role, business_id: u.business_id === null ? null : Number(u.business_id),
        blockReason: await blockReason(u),
        entersPanel: P.entersPanel(u), entersBySections: P.entersBySections(u), inboxCanView: P.inboxCanView(u),
        isEmployee: u.business_id !== null && u.role !== 'admin',
        panelEntry: P.panelEntry(u),
        sections: Object.fromEntries((K.SECTIONS as string[]).map((s) => [s, P.allows(u, s)])),
        actions: Object.fromEntries([...(K.ACTION_KEYS as string[]), ...(K.INBOX_ACTIONS as string[])].map((a) => [a, P.may(u, a)])),
      }
    }
    return out
  }

  async groupSizes() {
    return Object.fromEntries(['guest', 'pos', 'merchant', 'all'].map((g) => [g, Object.keys(routesFor(g)).length]))
  }
}
