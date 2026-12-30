/** C9 — ما تلمسه الواجهةُ العامّة ولا تلمسه الأوراق: التحقّق (محرّك C1)، والذاكرةُ المؤقّتة وحدودُ المحاولات (جدول cache)، والشبكة، والتحويل، والملفّاتُ المرفوعة، وإدراجُ المهامّ (C3) */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { domainToASCII } from 'node:url'
import { resolve } from 'node:path'
import { MessageBag, Rule as Rules1, Validator as Validator1, ValidationException as Invalid1 } from '../../../core/validation/index.js'
import { PhpArray } from '../../../core/validation/php.js'
import { UploadedFile as Upload1 } from '../../../core/validation/files.js'
import { env as envText } from '../../../console/ctx.js'
import { push, websiteLeadMail, type Job } from '../../../console/laravel_queue.js'
import { PhpObject } from '../../../console/php_serialize.js'
import { cacheForget as forgetOn, cacheGet as getOn, cachePut as putOn } from '../../base.js'
import { imageSize } from '../../image_size.js'
import { target } from '../../outbound.js'
import { arr, cls, each, fn, fromJs, int, l, m, PArr, PhpError, s, t } from './core.js'
import { ctx } from './ctx.js'
import { appKey } from '../../../t4/env.js'
import { conf, resource } from '../conf.js'
import { exec, query } from './eloquent.js'
import { HtmlString, Response, route_, Storage, View } from './facades.js'
import { json_decode, json_encode, value } from './lib.js'
import { Carbon } from './carbon.js'

// ── القيمُ بين المكتبتين
export const toC1 = (x: any): any => {
  if (x instanceof PArr) return PhpArray.of([...x].map(([k, v]) => [k, toC1(v)] as any))
  if (x instanceof UploadedFile) return x.f
  return x ?? null
}
export const fromC1 = (x: any): any => {
  if (x instanceof PhpArray) { const a = new PArr(); for (const [k, v] of x.entries()) a.set(k, fromC1(v)); return a }
  if (x instanceof Upload1) return new UploadedFile(x)
  return x ?? null
}

// ── التحقّق
export class Bag {
  constructor(public b: MessageBag = new MessageBag()) {}
  has(k: any) { return this.b.has(s(k)) }
  hasAny(k: any) { return arr(k).vals().some((x) => this.has(x)) }
  add(k: any, v: any) { this.b.add(s(k), s(v)); return this }
  first(k: any = null) { return (k === null ? this.b.all()[0] : this.b.m.get(s(k))?.[0]) ?? '' }
  any() { return !this.b.isEmpty() }
  isEmpty() { return this.b.isEmpty() }
  isNotEmpty() { return !this.b.isEmpty() }
  get(k: any) { return l(...(this.b.m.get(s(k)) ?? [])) }
  all() { return l(...this.b.all()) }
  keys() { return l(...this.b.m.keys()) }
  toArray() { return m(...[...this.b.m].map(([k, v]) => [k, l(...v)] as [string, any])) }
  messages() { return this.toArray() }
}
export class ValidationException extends PhpError {
  static fqcn = 'Illuminate\\Validation\\ValidationException'
  bag = new Bag()
  redirectTo: string | null = null
  constructor(b: any = null) {
    super('Illuminate\\Validation\\ValidationException', '')
    if (b instanceof MessageBag) this.fill(b)
  }
  private fill(b: MessageBag) {
    this.bag = new Bag(b)
    this.message = Invalid1.summarize(b, ctx().locale)
  }
  static withMessages(a: any): any {
    const e = new this()
    const b = new MessageBag()
    for (const [k, v] of each(a)) for (const [, x] of each(arr(v))) b.add(String(k), s(x))
    e.fill(b)
    return e
  }
  errors() { return this.bag.toArray() }
  errorBag() { return 'default' }
}
const rulesOf = (r: any): [string, any][] =>
  [...arr(r)].map(([k, v]) => [String(k), v instanceof PArr ? v.vals().map(ruleItem) : ruleItem(v)] as [string, any])
const ruleItem = (r: any): any =>
  typeof r === 'function' ? (a: string, v: any, fail: any) => r(a, fromC1(v), fail) : r instanceof WhereRule ? r.r : r
export class Validator {
  private v: Validator1
  private ran = false
  constructor(data: any, rules: any, messages: any = null, attributes: any = null) {
    const plain = (x: any) => new Map([...arr(x)].map(([k, v]) => [String(k), v] as [string, any]))
    this.v = new Validator1(toC1(arr(data)), rulesOf(rules), plain(messages) as any, plain(attributes) as any, { locale: ctx().locale, db: ctx().db as any })
  }
  static make(d: any, r: any, a: any = null, b: any = null) { return new Validator(d, r, a, b) }
  after(f: any) { this.v.after(async () => void (await f(this))); return this }
  /** ‎$v->errors()‎ — داخل after هي الحقيبةُ نفسُها التي تُكتب */
  errors() { return new Bag(this.v.messages ?? new MessageBag()) }
  async passes() { this.ran = true; return this.v.passes() }
  async fails() { return !(await this.passes()) }
  async validate() { if (await this.fails()) throw new ValidationException(this.v.messages); return this.validated() }
  validated() { if (!this.ran) throw new Error('validated() قبل الفحص'); return fromC1(this.v.validated()) }
  async safe() { return this.validated() }
}
class WhereRule {
  constructor(public r: any) {}
  where(c: any, v: any = undefined) { typeof c === 'function' ? this.r.where(c) : this.r.where(s(c), v); return this }
  whereNull(c: any) { this.r.whereNull(s(c)); return this }
  ignore(i: any, c: any = 'id') { this.r.ignore(i, s(c)); return this }
}
export const Rule = {
  in: (x: any) => Rules1.in((x instanceof PArr ? x : arr(x)).vals()),
  notIn: (x: any) => Rules1.notIn((x instanceof PArr ? x : arr(x)).vals()),
  exists: (tb: any, c: any = 'NULL') => new WhereRule(Rules1.exists(s(tb), s(c))),
  unique: (tb: any, c: any = 'NULL') => new WhereRule(Rules1.unique(s(tb), s(c))),
}

// ── ذاكرةُ التطبيق (DatabaseStore)
const js = (x: any): any => (x instanceof PArr ? (x.isList() ? x.vals().map(js) : Object.fromEntries([...x].map(([k, v]) => [k, js(v)]))) : x)
const secs = (x: any): number => (x instanceof Carbon ? Math.max(0, Math.round((x.getTimestamp() as number) - Date.now() / 1000)) : int(x))
const FOREVER = 315360000
const cacheGet = (k: string) => getOn(k, ctx().db), cachePut = (k: string, v: unknown, n: number) => putOn(k, v, n, ctx().db), cacheForget = (k: string) => forgetOn(k, ctx().db)
export const Cache = {
  get: async (k: any, d: any = null) => fromJs(await cacheGet(s(k))) ?? value(d),
  has: async (k: any) => (await cacheGet(s(k))) !== null,
  put: async (k: any, v: any, ttl: any = null) => (await cachePut(s(k), js(v), ttl === null ? FOREVER : secs(ttl)), true),
  forever: async (k: any, v: any) => Cache.put(k, v),
  forget: async (k: any) => (await cacheForget(s(k)), true),
  remember: async (k: any, ttl: any, f: any) => {
    const was = await cacheGet(s(k))
    if (was !== null) return fromJs(was)
    const v = await f()
    await Cache.put(k, v, value(ttl))
    return v
  },
  rememberForever: async (k: any, f: any) => Cache.remember(k, FOREVER, f),
}
/** ‎RateLimiter‎ على المخزن نفسه: العدّادُ وموعدُه ‎:timer‎ */
const lim = (k: any) => s(k).replace(/&([a-z])[a-z]+;/gi, '$1')
export const RateLimiter = {
  attempts: async (k: any) => int((await cacheGet(lim(k))) ?? 0),
  tooManyAttempts: async (k: any, max: any) => {
    if ((await RateLimiter.attempts(k)) < int(max)) return false
    if ((await cacheGet(lim(k) + ':timer')) !== null) return true
    await cacheForget(lim(k))
    return false
  },
  hit: async (k: any, decay: any = 60) => {
    const d = int(decay)
    const { db } = await import('../../../t4/env.js')
    const { K } = await import('../../constants.js')
    const key = K.CACHE_PREFIX + lim(k)
    const at = Math.floor(Date.now() / 1000)
    const add = async (x: string, v: number) => ((await db.query('insert into cache as c (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration where c.expiration <= $4', [x, `i:${v};`, at + d, at])).rowCount ?? 0) > 0
    await add(key + ':timer', at + d)
    await add(key, 0)
    const r = await db.query(`update cache set value = 'i:' || (substring(value from 3 for length(value) - 3)::bigint + 1) || ';' where key = $1 returning value`, [key])
    return Number(r.rows[0].value.slice(2, -1))
  },
  availableIn: async (k: any) => Math.max(0, int((await cacheGet(lim(k) + ':timer')) ?? 0) - Math.floor(Date.now() / 1000)),
  clear: async (k: any) => { await cacheForget(lim(k)); await cacheForget(lim(k) + ':timer') },
}

// ── الشبكة (Http → Guzzle)
class Reply {
  constructor(public r: { status: number; body: string }) {}
  status() { return this.r.status }
  body() { return this.r.body }
  ok() { return this.r.status === 200 }
  successful() { return this.r.status >= 200 && this.r.status < 300 }
  failed() { return this.r.status >= 400 }
  serverError() { return this.r.status >= 500 }
  clientError() { return this.r.status >= 400 && this.r.status < 500 }
  json(k: any = null, d: any = null) {
    const v = json_decode(this.r.body, true)
    if (k === null) return v
    let c = v
    for (const p of s(k).split('.')) { if (!(c instanceof PArr) || !c.has(p)) return value(d); c = c.get(p) }
    return c ?? value(d)
  }
}
class Pending {
  h: Record<string, string> = {}
  secs = 30
  constructor(h: any = null) { if (h) this.withHeaders(h) }
  withHeaders(h: any) { for (const [k, v] of each(h)) this.h[String(k)] = s(v); return this }
  withToken(x: any) { this.h.Authorization = `Bearer ${s(x)}`; return this }
  acceptJson() { this.h.Accept = 'application/json'; return this }
  asJson() { return this }
  timeout(n: any) { this.secs = int(n); return this }
  connectTimeout() { return this }
  private async send(method: string, url: string, body?: string): Promise<Reply> {
    try {
      const r = await fetch(target(url), { method, body, headers: { ...this.h, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, signal: AbortSignal.timeout(this.secs * 1000) })
      return new Reply({ status: r.status, body: await r.text() })
    } catch (e: any) {
      throw new PhpError('Illuminate\\Http\\Client\\ConnectionException', String(e?.message ?? e))
    }
  }
  async get(u: any, q: any = null) {
    const qs = q instanceof PArr && q.size ? [...q].filter(([, v]) => v !== null).map(([k, v]) => `${encodeURIComponent(String(k))}=${encodeURIComponent(s(v === false ? 0 : v))}`).join('&') : ''
    return this.send('GET', s(u) + (qs ? (s(u).includes('?') ? '&' : '?') + qs : ''))
  }
  async post(u: any, d: any = null) { return this.send('POST', s(u), json_encode(d ?? l())) }
  async put(u: any, d: any = null) { return this.send('PUT', s(u), json_encode(d ?? l())) }
  async delete(u: any, d: any = null) { return this.send('DELETE', s(u), arr(d).size ? json_encode(d) : undefined) }
}
export const Http: any = {
  withHeaders: (h: any) => new Pending(h),
  withToken: (x: any) => new Pending().withToken(x),
  timeout: (n: any) => new Pending().timeout(n),
  acceptJson: () => new Pending().acceptJson(),
}

// ── المهامّ: تُدرج في jobs كما يدرجها Laravel، بعد تثبيت المعاملة
const scalar = (x: any) => (x instanceof PArr ? js(x) : (x ?? null))
/** ‎Queueable‎: أصلُ كلّ مهمّةٍ مولَّدة */
/** ‎Symfony\Component\HttpFoundation\Cookie‎ — كعكةٌ بكلّ خصائصها، يكتبها `serve` معمّاةً */
export class Cookie {
  static SAMESITE_LAX = 'lax'
  constructor(public name: string, public value: string, /** Unix بالثواني، أو 0 لعمر الجلسة */ public until: number, public path: string, public secure: boolean, public httpOnly: boolean, public sameSite: string | null) {}
  static create(name: any, value: any = null, expire: any = 0, path: any = '/', _domain: any = null, secure: any = null, httpOnly: any = true, _raw: any = false, sameSite: any = 'lax') {
    return new Cookie(s(name), s(value), expire instanceof Carbon ? int(R_unix(expire)) : int(expire), s(path), t(secure), t(httpOnly), sameSite === null ? null : s(sameSite))
  }
}
const R_unix = (c: any): any => c.getTimestamp()
/** ‎Cookie::make‎ (واجهةُ Laravel): العمرُ بالدقائق */
export const CookieJar = {
  make: (name: any, value: any, minutes: any = 0, path: any = null, domain: any = null, secure: any = null, httpOnly: any = true, raw: any = false, sameSite: any = null) =>
    Cookie.create(name, value, int(minutes) === 0 ? 0 : Math.floor(Date.now() / 1000) + int(minutes) * 60, path ?? '/', domain, secure, httpOnly, raw, sameSite ?? 'lax'),
}
export class QueueJob {
  onQueue(q: any) { (this as any).queue = s(q); return this }
  delay(x: any) { (this as any).p$delay = x; return this }
  afterCommit() { (this as any).p$afterCommit = true; return this }
}
/** ما يكتبه SerializesModels: خصائصُ الصنف بلا افتراض، ثمّ ما خالف افتراضه */
export const jobOf = (x: any): Job => {
  const delay = x.p$delay == null ? null : secs(x.p$delay)
  return {
    name: cls(x), tries: x.tries ?? null, backoff: x.backoff instanceof PArr ? x.backoff.vals() : (x.backoff ?? null), timeout: x.timeout ?? null, queue: x.queue ?? null,
    command: new PhpObject(cls(x), [...(x.constructor.own as string[]).map((k) => [k, scalar(x[k])] as [string, unknown]), ...(x.queue ? [['queue', x.queue] as [string, unknown]] : []), ...(delay ? [['delay', delay] as [string, unknown]] : []), ...(x.p$afterCommit ? [['afterCommit', true] as [string, unknown]] : [])]),
  }
}
const later = async (f: () => Promise<any>) => void (ctx().tx ? ctx().after!.push(f) : await f())
/** تُدرج بعد تثبيت المعاملة إن قالت afterCommit، وإلّا الآن على الوصلة نفسها */
export const enqueue = async (x: any) => {
  const go = async () => {
    await push(ctx().db as any, jobOf(x))
  }
  return x.p$afterCommit ? later(go) : void (await go())
}
export const Bus = { dispatch: enqueue }
export const Mail = {
  to: (to: any) => ({
    queue: async (mail: any) => later(async () => push(ctx().db as any, websiteLeadMail(s(to), int(mail.leadId), js(mail.inquiry), { locale: null }))),
  }),
}

// ── الملفُّ المرفوع
export class UploadedFile {
  static fqcn = 'Illuminate\\Http\\UploadedFile'
  constructor(public f: Upload1) {}
  isValid() { return this.f.isValid() }
  getClientOriginalName() { return this.f.name }
  getClientOriginalExtension() { return this.f.clientExtension() }
  extension() { return this.f.guessExtension() ?? '' }
  getMimeType() { return this.f.mimeType() }
  getSize() { return this.f.size() }
  get() { return this.f.bytes() }
  storeAs(dir: any, name: any, disk: any = 'local') {
    const p = `${s(dir).replace(/^\/+|\/+$/g, '')}/${s(name)}`
    return Storage.disk(disk).put(p, this.f.bytes()) ? p : false
  }
}

// ── الصفحةُ (Inertia) والتحويل
export class Page { constructor(public page: string, public props: PArr) {} }
export const Inertia = { render: (p: any, d: any = null) => new Page(s(p), arr(d)) }
export class Redirect extends Response {
  static fqcn = 'Illuminate\\Http\\RedirectResponse'
  flash = new Map<string, any>()
  errors: PArr | null = null
  input = false
  isBack = false
  with(k: any, v: any = null) { if (k instanceof PArr) for (const [a, b] of k) this.flash.set(String(a), b); else this.flash.set(s(k), v); return this }
  withErrors(e: any) { this.errors = e instanceof Bag ? e.toArray() : arr(e); return this }
  withInput() { this.input = true; return this }
  getTargetUrl() { return this.headers.get('location') }
}
const to = (u: any, st: any = 302) => { const r = new Redirect('', int(st)); r.headers.set('Location', s(u)); return r }
export const X = {
  redirect: (u: any = null, st: any = 302): any =>
    u === null ? { away: (x: any, c: any = 302) => to(x, c), to: (x: any, c: any = 302) => to(conf.absolute(s(x)), c), route: (n: any, p: any = null, c: any = 302) => to(route_(s(n), p), c), back: () => X.back() } : to(conf.absolute(s(u)), st),
  back: (st: any = 302) => { const r = to(ctx().session?.get('_previous.url') ?? conf.absolute('/'), st); r.isBack = true; return r },
  csrf_token: () => ctx().session!.get('_token') ?? '',
  csrf_field: () => new HtmlString(`<input type="hidden" name="_token" value="${s(ctx().session!.get('_token') ?? '')}" autocomplete="off">`),
  env: (k: any, d: any = null) => {
    // ‎APP_KEY‎ في عمليّة Node مفتاحُ Adonis لا مفتاحُ Laravel
    const v = s(k) === 'APP_KEY' ? `base64:${appKey.toString('base64')}` : envText(s(k), '\0')
    if (v === '\0') return value(d)
    if (v === null) return null
    const w = v.toLowerCase()
    return w === 'true' || w === '(true)' ? true : w === 'false' || w === '(false)' ? false : w === 'empty' || w === '(empty)' ? '' : v
  },
  validator: (d: any, r: any, a: any = null, b: any = null) => new Validator(d, r, a, b),
  public_path: (p: any = '') => conf.publicPath(s(p)),
  resource_path: (p: any = '') => conf.resourcePath(s(p)),
  base_path: (p: any = '') => conf.resourcePath('../' + s(p)),
  filemtime: (p: any) => { try { return Math.floor(statSync(s(p)).mtimeMs / 1000) } catch { return false } },
  file_get_contents: (p: any) => resource(s(p)) ?? (existsSync(s(p)) ? readFileSync(s(p), 'utf8') : false),
  getimagesize: (p: any) => {
    try { const z = imageSize(readFileSync(s(p))); return z ? l(z.w, z.h) : false } catch { return false }
  },
  function_exists: () => true,
  idn_to_ascii: (h: any) => { const x = s(h); return /^[\x00-\x7f]*$/.test(x) ? x : domainToASCII(x) || false },
  mb_stripos: (h: any, n: any, from: any = 0) => { const i = [...s(h).toLowerCase()].slice(int(from)).join('').indexOf(s(n).toLowerCase()); return i < 0 ? false : [...[...s(h).toLowerCase()].slice(int(from)).join('').slice(0, i)].length + int(from) },
  version_compare: (a: any, b: any, op: any = null) => {
    const p = (x: any) => s(x).split('.').map(Number)
    const [x, y] = [p(a), p(b)]
    let c = 0
    for (let i = 0; !c && i < Math.max(x.length, y.length); i++) c = i >= x.length ? -1 : i >= y.length ? 1 : Math.sign(x[i] - y[i])
    return op === null ? c : { '>=': c >= 0, '>': c > 0, '<': c < 0, '<=': c <= 0, '==': c === 0, 'eq': c === 0 }[s(op)]!
  },
  app: null as any,
}
export { exec, fn, HtmlString, query, resolve, t, View }
