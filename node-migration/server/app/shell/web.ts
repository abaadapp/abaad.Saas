/**
 * C10 — مجموعةُ `web` في Laravel كاملةً ومعها حارسُ الجلسة: الكعكات ← الجلسة ← CSRF ← المستخدم (بالجلسة أو «تذكّرني») ← اللغة ← وسائطُ
 * المسار بترتيب المانيفست ← المعالج ← ‎_previous‎ والكعكات وحفظُ الجلسة ← ختمُ التغيّر.
 *
 * بخلاف باب التاجر (settings/http.ts) هذه السلسلةُ تملك دورةَ الجلسة: تُنشئها وتجدّد معرّفها وتهدمها كما يفعل SessionGuard، على الصفّ نفسه
 * وبالكعكات نفسها، فيكمل Laravel ما بدأه Node والعكس.
 */
import { ziggyFn } from '../core/ziggy_fn.js'
import { sealHeaders } from '../settings/headers.js'
import type { HttpContext } from '@adonisjs/core/http'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { expectsJson } from '../core/validation/http.js'
import { LaravelRequest, ValidationException } from '../core/validation/index.js'
import { parseStr as parseQuery, requestAll } from '../core/validation/normalise.js'
import { jsonEncode, PhpArray, str } from '../core/validation/php.js'
import { trans } from '../core/validation/translator.js'
import { registeredFromManifest } from '../manifest/registered.js'
import { deviceIn, handedTo } from '../push/push.js'
import { localeFor, resume } from '../controllers/t4_controller.js'
import { limitChars, NOW, randomToken, stampLive } from '../settings/activity.js'
import { planOpens, featureMap, featureRefusal, loadShop, type Queryable, type Shop } from '../settings/business.js'
import { C } from '../settings/constants.js'
import { Abort, authProps, refusal, routeUrl, sendError, userOf } from '../settings/http.js'
import { checkPassword, hashPassword } from '../settings/password.js'
import * as P from '../settings/permissions.js'
import { parseStr } from '../settings/php.js'
import { first } from '../settings/rows.js'
import { NotPorted } from '../t3/sale.js'
import { appKey, appKeyRaw, db, K, laravelBase } from '../t4/env.js'
import { decryptLaravelCookie } from '../t4/laravel_cookie.js'
import { tableFor } from '../t4/route_groups.js'
import { blockReason, isHard, maintenance, supportRefusal } from '../t4/tenancy.js'
import { translations } from '../t5/lang.js'
import { phpInt, phpJson } from '../t5/php.js'
import { NODE_ENDS_SESSIONS } from './config.js'
import { Cookies } from './cookies.js'
import { S } from './constants.js'
import { permissionList } from './permission_list.js'
import * as Limit from './rate_limiter.js'
import { SessionStore } from './store.js'
import { revokeSessionTickets, revokeTickets } from './till.js'
import { openIssued } from '../settings/issued_password.js'

type Row = Record<string, any>
type Toast = { msg: string; type: string; [more: string]: unknown }
export type Reply =
  | { page: string; props: Row; status?: number }
  | { to: string; with?: Row; toast?: Toast; errors?: Record<string, string> }
  /** يُسلَّم الطلبُ إلى Laravel مالكِ الجلسة، ولا يكتب Node في صفّها شيئًا */
  | { handOver: true }
  | { back: true; with?: Row; toast?: Toast; errors?: Record<string, string> }
  | { json: unknown; status?: number }
  | { raw: string | Buffer; status?: number; headers: Record<string, string> }
export type Handler = (w: Web) => Promise<Reply>
/** ردٌّ يقطع السلسلة من داخلها (‎abort‎، وتحويلُ الحارس) */
class Stop extends Error {
  constructor(readonly reply: Reply) {
    super('stop')
  }
}
export const stop = (reply: Reply): never => {
  throw new Stop(reply)
}
export const abort = (status: number, message = ''): never => {
  throw new Abort(status, message)
}

const REMEMBER_MINUTES = 576000
/** ‎KeepSecretsOutOfTheSession::ROUTES‎ */
const SECRET_PAGES = ['password.reset', 'recovery.verify', 'recovery.password']
const FOLDERS: Record<string, string> = {
  Auth: 'guest',
  Pos: 'pos',
  Admin: 'merchant',
  Profile: 'merchant',
  Platform: 'all',
}
const equal = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}
class URLSearch {
  private readonly all
  constructor(url: string) {
    const at = url.indexOf('?')
    const query = parseQuery(at < 0 ? '' : url.slice(at + 1))
    this.all = requestAll({ method: 'GET', json: false, query, body: query, files: new PhpArray() })
  }
  /** نصٌّ، أو null للفارغ، أو undefined للغائب؛ والمصفوفةُ كما هي */
  get(key: string): any {
    return this.all.get(key)
  }
  entries() {
    return this.all.entries()
  }
}

export class Web {
  user: P.User | null = null
  shop: Shop | null = null
  locale = C.LOCALES[0]
  request!: LaravelRequest
  readonly cookies: Cookies
  private loggedOut = false
  /** متاجرُ كُتب باسمها ما يحرّك LiveStamp */
  private readonly dirty = new Set<number>()
  constructor(
    readonly http: HttpContext,
    readonly session: SessionStore
  ) {
    this.cookies = new Cookies(http)
  }
  readonly t = (text: string, replace?: Row): string => trans(this.locale, text, replace)
  get bid(): number {
    return this.user?.business_id ?? 0
  }
  get route(): string {
    return this.http.route!.name!
  }
  get writes(): boolean {
    return !['GET', 'HEAD', 'OPTIONS'].includes(this.http.request.method())
  }
  get wantsJson(): boolean {
    return expectsJson((n) => this.http.request.header(n))
  }
  /** معاملاتُ الرابط بعد وسائط Laravel */
  get query(): URLSearch {
    return (this.search ??= new URLSearch(this.http.request.url(true)))
  }
  private search: URLSearch | null = null
  get supporting(): boolean {
    return this.session.has('impersonator_id')
  }
  get ip(): string {
    return this.http.request.ip()
  }
  /** كُتب جدولٌ لا يسكت عنه LiveStamp، والداخلُ من متجر */
  wrote(): void {
    if (this.user?.business_id) this.dirty.add(this.user.business_id)
  }

  // ───── SessionGuard ─────
  private async adopt(row: Row | null): Promise<void> {
    const loaded = row ? await loadUser(row) : { user: null, shop: null }
    this.user = loaded.user
    this.shop = loaded.shop
  }
  async resolveUser(): Promise<void> {
    if (this.loggedOut || this.user) return
    const id = this.session.get(K.LOGIN_KEY)
    if (id !== null) await this.adopt(await userRow('id = $1', [str(id)]))
    if (this.user) return
    const row = await this.recalled()
    if (!row) return
    await this.adopt(row)
    await this.updateSession(row.id)
  }
  /** EloquentUserProvider::retrieveByToken بكعكة «تذكّرني» */
  private async recalled(): Promise<Row | null> {
    const [id = '', token = '', hash] = (this.cookies.get(K.REMEMBER_COOKIE) ?? '').split('|')
    if (hash === undefined || !/^\d+$/.test(id.trim()) || token.trim() === '') return null
    const row = await userRow('id = $1', [id.trim()])
    return row?.remember_token && equal(row.remember_token, token) ? row : null
  }
  private async updateSession(id: unknown): Promise<void> {
    this.session.put(K.LOGIN_KEY, Number(id))
    await this.session.regenerate(true)
    this.session.put('inertia.clear_history', true) // حدثُ Login
  }
  /** ‎Auth::login($user, $remember)‎ */
  async login(row: Row, remember = false): Promise<void> {
    await this.updateSession(row.id)
    if (remember) {
      if (!row.remember_token) row.remember_token = await this.cycleToken(row)
      const mac = createHmac('sha256', appKeyRaw).update(row.password).digest('hex')
      this.cookies.queue(
        K.REMEMBER_COOKIE,
        `${row.id}|${row.remember_token}|${mac}`,
        REMEMBER_MINUTES
      )
    }
    await this.adopt(row)
    this.loggedOut = false
    await handedTo(db, deviceIn(this.http.request.header('cookie')), Number(row.id))
  }
  /** ‎Auth::attempt()‎ — والفشلُ لا يُعرَف زمنُه (Timebox: ‏200 مث) */
  async attempt(email: string, password: string, remember: boolean): Promise<boolean> {
    const start = performance.now()
    const row = await userRow('email = $1', [email])
    if (row?.password && (await checkPassword(password, row.password))) {
      if (!row.password.startsWith('$2y$12$')) await this.rehash(row, password)
      await this.login(row, remember)
      return true
    }
    const left = 200 - (performance.now() - start)
    if (left > 0) await new Promise((done) => setTimeout(done, left))
    return false
  }
  /** كلفةٌ غيرُ المضبوطة تُجدَّد عند الدخول؛ وتبديلُ كلمة المرور يلغي تذاكرَ الصندوق (User::updated) */
  private async rehash(row: Row, password: string): Promise<void> {
    row.password = await hashPassword(password)
    await db.query(`update users set password = $2, updated_at = ${NOW} where id = $1`, [
      row.id,
      row.password,
    ])
    await revokeTickets(row.id, 'password')
    this.wrote()
  }
  private async cycleToken(row: Row): Promise<string> {
    const token = randomToken(60)
    await db.query('update users set remember_token = $2 where id = $1', [row.id, token])
    this.wrote()
    return token
  }
  /** ‎Auth::logout()‎ */
  async logout(): Promise<void> {
    await this.resolveUser()
    this.session.forget(K.LOGIN_KEY)
    this.cookies.unqueue(K.REMEMBER_COOKIE)
    if (this.cookies.get(K.REMEMBER_COOKIE) !== null) this.cookies.forget(K.REMEMBER_COOKIE)
    if (this.user?.remember_token) await this.cycleToken(this.user)
    await revokeSessionTickets(this.session.id, 'logout')
    this.wrote()
    this.user = null
    this.shop = null
    this.loggedOut = true
  }

  /** ‎Activity::log()‎ */
  async log(
    action: string,
    description: string,
    o: {
      self?: boolean
      business_id?: number | null
      subject_type?: string
      subject_id?: number
      icon?: string
      color?: string
    } = {},
    on: Queryable = db
  ): Promise<void> {
    const u = this.user
    if (o.self && u?.role === 'super_admin') return
    const id = this.session.get('impersonator_id')
    const by = id ? await userRow('id = $1', [str(id)]) : null
    const { ICONS, COLORS } = C.ACTIVITY as Record<string, Record<string, string>>
    await on.query(
      `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,${NOW},${NOW})`,
      [
        o.business_id ?? u?.business_id ?? null,
        u?.id ?? null,
        u?.name ?? 'زائر',
        by?.id ?? null,
        by?.name ?? null,
        action,
        o.subject_type ?? null,
        o.subject_id ?? null,
        limitChars(description, 255),
        o.icon ?? ICONS[action] ?? 'activity',
        o.color ?? COLORS[action] ?? 'primary',
        this.ip,
      ]
    )
    this.wrote()
  }

  // ───── ما بعد المعالج ─────
  /** ‎url()->full()‎ */
  get fullUrl(): string {
    const url = this.http.request.url(true)
    const at = url.indexOf('?')
    const path = (at < 0 ? url : url.slice(0, at)).replace(/\/+$/, '')
    const query = at < 0 ? '' : parseStr(url.slice(at + 1))
    const slash = query && path === '' ? '/' : ''
    return `${this.origin}${path}${slash}${query && '?' + query}`
  }
  get origin(): string {
    const { request } = this.http
    return `${request.protocol()}://${request.host()}`
  }
  previous(): string {
    this.request.opt.session!.data = this.session.data()
    return this.request.previous()
  }
  // ───── ما بعد الردّ ─────
  private readonly afterwards: (() => Promise<void>)[] = []
  /** ‎defer()‎: يُعمل بعد أن يخرج الردّ إلى صاحبه، فلا يُقاس أثرُه بزمنه؛ وما تعثّر يُبلَّغ عنه ولا يراه */
  later(work: () => Promise<void>): void {
    this.afterwards.push(work)
  }
  private async finish(): Promise<void> {
    this.dirty.clear()
    for (const work of this.afterwards)
      await work().catch((err) => this.http.logger.error({ err }, 'after the response'))
    for (const bid of this.dirty) await stampLive(db, bid)
  }
  async close(): Promise<void> {
    const { request } = this.http
    const prefetch = [request.header('x-moz'), request.header('purpose'), request.header('sec-purpose')]
    if (
      request.method() === 'GET' &&
      !request.ajax() &&
      !prefetch.some((h) => h?.toLowerCase().startsWith('prefetch'))
    ) {
      // صفحةٌ رمزُها في عنوانها لا تُكتب «صفحةً سابقة»: مكانَها شاشةُ الدخول (StartSessionKeepingLinksOut)
      const secret = SECRET_PAGES.includes(this.route)
      this.session.put('_previous.url', secret ? routeUrl('login', {}).replace(/\/$/, '') : this.fullUrl)
      this.session.put('_previous.route', secret ? 'login' : this.route)
    }
    this.cookies.send(this.session.id, this.http.response.getStatus() === 419 ? null : this.session.token)
    await this.session.save({
      userId: this.user?.id ?? (this.loggedOut ? null : this.session.get(K.LOGIN_KEY)),
      ip: this.ip,
      agent: request.header('user-agent'),
    })
    for (const bid of this.dirty) await stampLive(db, bid)
    if (this.afterwards.length)
      this.http.response.response.once('close', () => void this.finish().catch((err) => this.http.logger.error({ err }, 'after the response')))
  }
}
export const userRow = (where: string, params: unknown[]): Promise<Row | null> =>
  first(`select * from users where ${where} and deleted_at is null limit 1`, params)
export async function loadUser(row: Row): Promise<{ user: P.User; shop: Shop | null }> {
  const shop = await loadShop(row.business_id === null ? null : Number(row.business_id))
  const permissions = permissionList(row.permissions)
  return { user: userOf({ ...row, permissions, business: shop?.business ?? null }, shop), shop }
}

// ───── الوسائط ─────
/** PreventRequestForgery: ‎Sec-Fetch-Site: same-origin‎ تكفي، وإلّا رمزُ الجلسة */
function csrfPasses(w: Web): boolean {
  const { request } = w.http
  if (!w.writes || request.header('sec-fetch-site') === 'same-origin') return true
  const token =
    request.input('_token') ||
    request.header('x-csrf-token') ||
    decryptLaravelCookie('XSRF-TOKEN', request.header('x-xsrf-token'), appKey)
  return w.session.tokenMatches(token)
}
const unauthenticated = (w: Web): Reply => {
  if (w.wantsJson) return { json: { message: 'Unauthenticated.' }, status: 401 }
  w.session.put('url.intended', w.writes ? w.previous() : w.fullUrl)
  return { to: routeUrl('login').replace(/\/$/, '') }
}
const tenancyMessage = (w: Web, reason: string) =>
  w.t((C.TENANCY_MESSAGES as Record<string, string>)[reason])
/** CheckTenantStatus::refuse */
async function refuse(w: Web, reason: string): Promise<Reply> {
  if (!NODE_ENDS_SESSIONS) return { handOver: true }
  const message = tenancyMessage(w, reason)
  await w.logout()
  await w.session.invalidate()
  w.session.regenerateToken()
  return w.wantsJson
    ? { json: { ok: false, blocked: reason, message }, status: 403 }
    : { to: routeUrl('login').replace(/\/$/, ''), errors: { email: message } }
}
const VIEW_ONLY: Record<string, string> = {
  user_suspended: 'الحساب موقوف',
  user_removed: 'الحساب محذوف',
  business_disabled: 'المتجر معطَّل',
  subscription_expired: 'اشتراك المتجر منتهٍ',
  awaiting_payment: 'اشتراك المتجر بانتظار السداد',
}
async function supportLimit(w: Web): Promise<string | null> {
  if (await maintenance()) return w.t('النظام في وضع الصيانة')
  const reason = await blockReason(w.user)
  return reason === null ? null : w.t(VIEW_ONLY[reason])
}
type Next = () => Promise<Reply>
const statusOf = (r: Reply): number =>
  'to' in r || 'back' in r || 'handOver' in r ? 302 : (r.status ?? 200)
async function support(w: Web, next: Next): Promise<Reply> {
  const reason = await supportRefusal(w.session.data())
  if (reason) return refuse(w, reason)
  if (!w.writes) return next()
  const limit = await supportLimit(w)
  const msg = w.t('للعرض فقط أثناء الدعم — :reason. لا يُحفظ هنا شيء.', { reason: limit })
  const reply: Reply =
    limit === null
      ? await caught(w, next)
      : w.wantsJson
        ? { json: { ok: false, blocked: 'support_view_only', message: msg }, status: 403 }
        : { back: true, toast: { msg, type: 'warning' } }
  const { request } = w.http
  const note = limit === null ? '' : ' (مرفوض: للعرض فقط)'
  await w.log(
    'support',
    `طلب عبر الدعم: ${request.method()} ${w.route} ${request.url()} → ${statusOf(reply)}${note}`
  )
  return reply
}
async function tenant(w: Web, next: Next): Promise<Reply> {
  if (w.supporting) return support(w, next)
  if (w.user!.role !== 'super_admin' && (await maintenance())) {
    const message = w.t('النظام في وضع الصيانة مؤقّتًا. سنعود بعد قليل.')
    return w.wantsJson
      ? { json: { ok: false, blocked: 'maintenance', message }, status: 503 }
      : { page: 'Auth/Maintenance', props: { message }, status: 503 }
  }
  const reason = await blockReason(w.user)
  if (reason === null) return next()
  if (isHard(reason)) return refuse(w, reason)
  return w.wantsJson
    ? { json: { ok: false, blocked: reason, message: tenancyMessage(w, reason) }, status: 403 }
    : { to: routeUrl('subscription.expired') }
}
type Gate = (w: Web, next: Next, arg: string) => Promise<Reply>
/** ThrottleRequests: عدّادٌ واحدٌ للمستخدم في كلّ مسارٍ مخنوقٍ بلا بادئة؛ وللزائر ‎نطاقُ المسار|العنوان‎، ولا نطاقَ لمسارٍ من هنا */
const throttle: Gate = async (w, next, arg) => {
  const [max = '60', minutes = '1', prefix = ''] = arg.split(',')
  const who = w.user ? String(w.user.id) : `|${w.ip}`
  const key = prefix + createHash('sha1').update(who).digest('hex')
  const { response } = w.http
  response.header('x-ratelimit-limit', max)
  const hits = await Limit.take(key, Number(max), Number(minutes) * 60)
  if (hits === null) {
    const wait = await Limit.availableIn(key)
    response.header('x-ratelimit-remaining', '0').header('retry-after', String(wait))
    response.header('x-ratelimit-reset', String(Math.floor(Date.now() / 1000) + wait))
    throw new Abort(429, 'Too Many Attempts.')
  }
  const reply = await next()
  response.header('x-ratelimit-remaining', String(Math.max(0, Number(max) - hits)))
  return reply
}
/** TenantExportGuard: الملفُّ يحمل رقمَ النشاط الذي فُتحت عليه صفحتُه، وإلّا 409 */
const exportTenant: Gate = async (w, next) => {
  const { REQUIRED, DOCUMENTS } = S.EXPORT_GUARD
  const required = (REQUIRED as string[]).includes(w.route)
  if (!required && !(DOCUMENTS as string[]).includes(w.route)) return next()
  const raw = w.query.get('expected_business_id')
  const bid = w.user!.business_id ?? 0
  const verdict = () => {
    if (raw === undefined || raw === null) return required ? 'missing' : null
    if (typeof raw !== 'string' || !/^\d+$/.test(raw) || phpInt(raw) <= 0) return 'invalid'
    return bid <= 0 || raw !== String(bid) ? 'stale' : null
  }
  const reason = verdict()
  if (reason === null) return next()
  const message = w.t('تغيّرت جلسة النشاط منذ فتح هذه الصفحة. حدّث الصفحة ثم أعد التصدير.')
  if (w.wantsJson) return { json: { message, reason }, status: 409 }
  const page = (S.STALE_EXPORT as Record<string, string>)[w.locale]
  w.http.response.header('cache-control', 'no-store')
  return {
    raw: page.replace('@reason@', reason).replace('@home@', routeUrl('admin.dashboard')),
    status: 409,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  }
}
const plan: Gate = async (w, next) => {
  const key = (S.PLAN_ROUTES as Record<string, string>)[w.route]
  if (key && !(await planOpens(db, w.shop, key, w.route))) abort(403, featureRefusal(w.locale, w.shop, key))
  return next()
}
const GATES: Record<string, Gate> = {
  'guest': async (w, next) => (w.user ? { to: laravelBase } : next()),
  'auth': async (w, next) => (w.user ? next() : unauthenticated(w)),
  throttle,
  'export.tenant': exportTenant,
  tenant,
  'business': async (w, next) => {
    const u = w.user!
    if (u.business_id) return next()
    if (u.role !== 'super_admin') return abort(403, 'حسابك غير مرتبط بأي متجر.')
    const msg = w.t('لوحة النشاط تخصّ متجرًا بعينه — ادخل إليه من صفحة الشركات.')
    return { to: routeUrl('super-admin.dashboard'), toast: { msg, type: 'info' } }
  },
  'panel': async (w, next) =>
    P.entersPanel(w.user) ? next() : abort(403, 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'),
  'ability': async (w, next) => {
    const refused = refusal(w.user!, w.route, w.t)
    return refused ? abort(403, refused) : next()
  },
  plan,
  /** CheckRole: مديرُ المنصّة يدخل كلَّ باب. وموظّفُ مبيعاتٍ تبدّل دورُه وصفحتُه مفتوحة يُعاد تحميلُها */
  'role': async (w, next, arg) => {
    const roles = arg.split(',')
    if (P.isSuperAdmin(w.user!) || roles.includes(w.user!.role as string)) return next()
    if (!roles.includes('platform_sales') || !w.http.request.header('x-inertia'))
      return abort(403, w.t('ليس لديك صلاحية الوصول إلى هذه الصفحة.'))
    const at = w.http.request.method() === 'GET' ? w.fullUrl : w.previous()
    const headers = { 'x-inertia-location': at, 'content-type': 'text/html; charset=utf-8' }
    return { raw: '', status: 409, headers }
  },
  'may': async (w, next, action) =>
    P.may(w.user!, action) ? next() : abort(403, w.t('ليس لديك صلاحية لهذا الإجراء.')),
}
/** أولويّةُ Laravel: ‎auth‎ ثمّ ‎throttle‎ قبل ما لا أولويّةَ له */
const priority = (name: string) => (name === 'auth' ? 0 : name === 'throttle' ? 1 : 2)
type Step = { gate: Gate; arg: string; name: string }
const chains = new Map<string, Step[]>()
function chainOf(ctx: HttpContext): Step[] {
  const name = ctx.route!.name!
  let steps = chains.get(name)
  if (!steps) {
    const found = registeredFromManifest().find((r) => r.name === name)
    steps = (found?.laravelMiddleware ?? [])
      .filter((m) => m !== 'web')
      .map((m) => {
        const at = m.indexOf(':')
        const base = at < 0 ? m : m.slice(0, at)
        if (!GATES[base]) throw new Error(`C10: middleware «${m}» is not ported`)
        return { name: base, gate: GATES[base], arg: at < 0 ? '' : m.slice(at + 1) }
      })
      .sort((a, b) => priority(a.name) - priority(b.name))
    chains.set(name, steps)
  }
  return steps
}

// ───── الردّ ─────
/** ما يُرمى داخل السلسلة يصير ردًّا حيث يقع (Routing\Pipeline)، فما فوقه من وسائط يراه ردًّا */
async function caught(w: Web, work: Next): Promise<Reply> {
  try {
    return await work()
  } catch (e) {
    if (e instanceof Stop) return e.reply
    if (e instanceof ValidationException) return invalid(w, e)
    if (e instanceof Abort) return { json: e, status: e.status }
    throw e
  }
}
function invalid(w: Web, e: ValidationException): Reply {
  if (w.wantsJson)
    return {
      raw: jsonEncode({ message: e.message, errors: e.errors }),
      status: e.status,
      headers: { 'content-type': 'application/json' },
    }
  const bag = w.request.input('_error_bag')
  w.session.flash('_old_input', w.request.oldInput())
  flashErrors(w, bag === null ? e.errorBag : str(bag), e.errors)
  return { to: e.redirectTo ?? w.previous() }
}
const flashErrors = (w: Web, bag: string, messages: Record<string, string[]>) =>
  w.session.flash('errors', {
    ...w.session.get<Row>('errors', {}),
    [bag]: { format: ':message', messages: new Map(Object.entries(messages)) },
  })

async function respond(w: Web, reply: Exclude<Reply, { handOver: true }>): Promise<unknown> {
  const { response } = w.http
  if ('page' in reply) {
    response.status(reply.status ?? 200)
    return render(w, reply.page, reply.props)
  }
  if ('json' in reply) {
    if (reply.json instanceof Abort) return errorPage(w, reply.json)
    return void response
      .status(reply.status ?? 200)
      .header('content-type', 'application/json')
      .send(phpJson(reply.json))
  }
  if ('raw' in reply) {
    for (const [k, v] of Object.entries(reply.headers)) response.header(k, v)
    return void response.status(reply.status ?? 200).send(reply.raw)
  }
  const to = 'to' in reply ? reply.to : w.previous()
  if (reply.errors)
    flashErrors(
      w,
      'default',
      Object.fromEntries(Object.entries(reply.errors).map(([k, v]) => [k, [v]]))
    )
  for (const [k, v] of Object.entries(reply.with ?? {})) w.session.flash(k, v)
  if (reply.toast) w.session.flash('toast', reply.toast)
  // ووسيطُ Inertia يرفعها إلى 303 لطلبات PUT وPATCH وDELETE
  response
    .status(302)
    .header('location', to)
    .header('content-type', 'text/html; charset=utf-8')
    .send('')
}
function errorPage(w: Web, { status, message }: Abort): void {
  const page = (S.ERROR_PAGES as Record<string, Record<string, string>>)[w.locale][status]
  if (page === undefined || w.wantsJson)
    return void sendError(w.http, w.locale, status as 403, message)
  const { response } = w.http
  response.status(status).header('content-type', 'text/html; charset=utf-8').send(page)
}
const messagesOf = (bag: any) =>
  Object.fromEntries(Object.entries(bag?.messages ?? {}).map(([k, v]) => [k, (v as string[])[0]]))
/** صفحةُ Inertia بخصائصها المشتركة؛ وما لم يُنقل منها للداخل في auto/known-gaps.json */
async function render(w: Web, component: string, props: Row): Promise<unknown> {
  const { http: ctx, user, session, locale } = w
  const everything = user?.role === 'super_admin' || w.supporting
  const group = everything ? 'all' : (FOLDERS[component.split('/')[0]] ?? 'all')
  const url = w.fullUrl.slice(w.origin.length) || '/'
  ;(ctx.request as any).url = (qs?: boolean) =>
    qs ? (url.startsWith('?') ? '/' + url : url) : url.split('?')[0]
  const bags = session.get('errors', {})
  const errorBag = ctx.request.header('x-inertia-error-bag')
  const first = messagesOf(bags.default)
  const guest = {
    auth: null,
    context: null,
    posCashier: null,
    reportPages: null,
    notifications: null,
    supportBadge: 0,
    crmBadge: 0,
    crmLeadsBadge: 0,
    whatsappInboxBadge: 0,
    liveStamp: null,
  }
  ;(ctx as any).t4 = {
    ...(user && {
      auth: {
        ...authProps(user, w.supporting, locale),
        impersonationLimit: w.supporting ? await supportLimit(w) : null,
        planFeatures: featureMap(w.shop),
      },
    }),
    translations: translations(locale),
    flash: {
      toast: session.get('toast'),
      status: session.get('status'),
      password: openIssued(session.get('issued_password')),
      uploaded: session.get('uploaded'),
      uploaded_meta: session.get('uploaded_meta'),
      websiteConfirmed: session.get('website_confirmed'),
      paymentLink: session.get('paymentLink'),
      whatsappClientLink: session.get('whatsappClientLink'),
      paymentLinkIssued: Boolean(session.get('paymentLinkIssued')),
    },
    csrf: session.token,
    errors: bags.default
      ? errorBag
        ? { [errorBag]: first }
        : first
      : Object.fromEntries(Object.entries(bags).map(([k, b]) => [k, messagesOf(b)])),
    locale,
    dir: locale === 'en' ? 'ltr' : 'rtl',
  }
  if (session.pull('inertia.clear_history', false)) ctx.inertia.clearHistory()
  session.pull('inertia.preserve_fragment', false)
  return ctx.inertia.render(component as any, { ...(user ? {} : guest), ...props } as any, {
    locale,
    csrfToken: session.token,
    routeGroup: group,
    ziggyJson: JSON.stringify(tableFor(group, w.origin)),
    ziggyFn,
  })
}

/**
 * زائرٌ ردّه حارسُ قسمٍ آخر (302 إلى الدخول، أو 401 لعميل JSON): الجلسةُ تُكتب كما يكتبها Laravel، وفيها الصفحةُ التي طلبها فيعود إليها بعد الدخول (‎redirect()->guest()‎).
 * الحرّاسُ يجدّدون كعكتَيه إن كانت جلستُه حيّة؛ وهنا تُكتبان مرّةً واحدة.
 */
export async function closeAsGuest(ctx: HttpContext): Promise<void> {
  const w = new Web(ctx, await SessionStore.open(new Cookies(ctx).get(K.SESSION_COOKIE)))
  if (ctx.response.getStatus() !== 401) {
    if (w.writes) w.request = await LaravelRequest.from(ctx, { locale: w.locale, db, base: laravelBase, session: { sid: null, data: w.session.data() } })
    w.session.put('url.intended', w.writes ? w.previous() : w.fullUrl)
  }
  ctx.response.removeHeader('Set-Cookie')
  await w.close()
}

/** يشغّل المعالجَ خلف مجموعة `web` ثمّ وسائط المسار بترتيبها */
export const web =
  (handler: Handler) =>
  async (ctx: HttpContext): Promise<unknown> => {
    const cookies = new Cookies(ctx)
    const w = new Web(ctx, await SessionStore.open(cookies.get(K.SESSION_COOKIE)))
    // ترويساتُ الأمان على كلّ ردّ (ج٤-٩)؛ و`inside` لـVary وحدها: وسيطُ Inertia بعد CSRF و`auth` و`throttle`
    let inside = false
    sealHeaders(ctx, () => inside)
    let out: unknown
    if (!csrfPasses(w)) sendError(ctx, C.LOCALES[0], 419, 'CSRF token mismatch.')
    else {
      await w.resolveUser()
      w.locale = await localeFor(w.user, w.session.data())
      w.request = await LaravelRequest.from(ctx, {
        locale: w.locale,
        db,
        base: laravelBase,
        session: { sid: null, data: w.session.data() },
        currentPassword: (plain) => checkPassword(plain, w.user!.password),
      })
      const chain = chainOf(ctx).reduceRight<Next>(
        (next, { gate, arg, name }) =>
          () => {
            if (name !== 'auth' && name !== 'throttle') inside = true
            return caught(w, () => gate(w, next, arg))
          },
        () => {
          inside = true
          return caught(w, () => handler(w))
        }
      )
      try {
        const reply = await chain()
        if ('handOver' in reply) return resume(ctx, w.session.data())
        out = await respond(w, reply)
      } catch (e) {
        if (e instanceof NotPorted)
          ctx.response
            .status(501)
            .header('X-T5-Not-Ported', encodeURIComponent(e.message))
            .send('C10: not ported — ' + e.message)
        else {
          // خطأٌ لم يُتوقَّع: يُسجَّل، ويُردّ 500 بصفحة الإطار، والجلسةُ تُحفظ كما يحفظها Laravel
          ctx.logger.error({ err: e }, 'shell')
          errorPage(w, new Abort(500, 'Server Error'))
        }
      }
    }
    await w.close()
    return out
  }
