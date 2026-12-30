/** C9 — ما تلمسه الواجهةُ العامّة ولا تلمسه الأوراق: التحقّق (محرّك C1)، والذاكرةُ المؤقّتة وحدودُ المحاولات (جدول cache)، والشبكة، والتحويل، والملفّاتُ المرفوعة، وإدراجُ المهامّ (C3) */
import { isText } from '../../../purchases/support/plain_text.js'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { domainToASCII } from 'node:url'
import { dirname, resolve } from 'node:path'
import { MessageBag, Rule as Rules1, Validator as Validator1, ValidationException as Invalid1 } from '../../../core/validation/index.js'
import { PhpArray } from '../../../core/validation/php.js'
import { UploadedFile as Upload1 } from '../../../core/validation/files.js'
import { cachePrefix, env as envText } from '../../../console/ctx.js'
import { hashPassword } from '../../../settings/password.js'
import { acquireLock, push, releaseLock, websiteLeadMail, type Job } from '../../../console/laravel_queue.js'
import { PhpObject, serialize, unserialize } from '../../../console/php_serialize.js'
import { cacheForget as forgetOn, cacheGet as getOn, cachePut as putOn } from '../../../website/base.js'
import { imageSize } from '../../../website/image_size.js'
import { target } from '../../../website/outbound.js'
import { arr, cls, each, fn, fromJs, int, l, m, num, PArr, PhpError, s, t, Unsupported } from './core.js'
import { ctx } from './ctx.js'
import { appKey } from '../../../t4/env.js'
import { conf } from '../conf.js'
import { exec, query } from './eloquent.js'
import { Headers, HtmlString, Response, route_, Storage, Str, View } from './facades.js'
import { http_build_query, json_decode, json_encode, value } from './lib.js'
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
  many: async (k: any) => m(...(await Promise.all(arr(k).vals().map(async (x: any) => [x, await Cache.get(x)] as [any, any])))),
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
  pull: async (k: any, d: any = null) => { const v = await Cache.get(k, d); await Cache.forget(k); return v },
  /** ‎DatabaseStore::add‎: لا يُكتب فوق حيّ، والمنتهي يُمحى أوّلًا */
  add: async (k: any, v: any, ttl: any = null) => {
    const key = cachePrefix() + s(k), at = Math.floor(Date.now() / 1000)
    await ctx().db.query('delete from cache where key = $1 and expiration <= $2', [key, at])
    return ((await ctx().db.query('insert into cache (key, value, expiration) values ($1, $2, $3) on conflict do nothing', [key, serialize(js(v)), at + (ttl === null ? FOREVER : secs(ttl))])).rowCount ?? 0) > 0
  },
  lock: (k: any, seconds: any = 0) => new Lock(s(k), int(seconds)),
  /** ‎Cache::store('file')‎ (FileStore): الملفُّ نفسُه الذي يقرؤه Laravel. ولا مخزنَ غيره يُنادى باسمه */
  store: (name: any) => {
    if (s(name) !== 'file') throw new Unsupported(`Cache::store(${s(name)})`)
    const at = (k: any) => { const h = createHash('sha1').update(s(k)).digest('hex'); return resolve(conf.storage('local'), '../../framework/cache/data', h.slice(0, 2), h.slice(2, 4), h) }
    return {
      get: (k: any) => { try { const raw = readFileSync(at(k), 'utf8'); return Number(raw.slice(0, 10)) <= Date.now() / 1000 ? null : fromJs(unserialize(raw.slice(10))) } catch { return null } },
      forever: (k: any, v: any) => { mkdirSync(dirname(at(k)), { recursive: true }); writeFileSync(at(k), '9999999999' + serialize(js(v))); return true },
    }
  },
}
/** ‎Cache::lock‎ — cache_locks، وصاحبُه وحده يحرّره */
class Lock {
  private owner: string | null = null
  constructor(private k: string, private n: number) {}
  async get(f: any = null): Promise<any> {
    this.owner = await acquireLock(ctx().db as any, this.k, this.n)
    if (this.owner === null) return false
    if (f === null) return true
    try { return await f() } finally { await this.release() }
  }
  async block(seconds: any, f: any = null): Promise<any> {
    const until = Date.now() + int(seconds) * 1000
    while (!(await this.get())) {
      if (Date.now() >= until) throw new PhpError('Illuminate\\Contracts\\Cache\\LockTimeoutException', '')
      await new Promise((r) => setTimeout(r, 250))
    }
    if (f === null) return true
    try { return await f() } finally { await this.release() }
  }
  async release(): Promise<boolean> {
    if (this.owner === null) return false
    await releaseLock(ctx().db as any, this.k, this.owner)
    this.owner = null
    return true
  }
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
    const { K } = await import('../../../website/constants.js')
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
  constructor(public r: { status: number; bytes: Buffer }) {}
  status() { return this.r.status }
  /** نصٌّ إن كان UTF-8، وإلّا بايتاتُه كما هي (ملفٌّ نُزّل) */
  body(): any { const x = this.r.bytes.toString('utf8'); return Buffer.from(x, 'utf8').equals(this.r.bytes) ? x : this.r.bytes }
  ok() { return this.r.status === 200 }
  successful() { return this.r.status >= 200 && this.r.status < 300 }
  failed() { return this.r.status >= 400 }
  serverError() { return this.r.status >= 500 }
  clientError() { return this.r.status >= 400 && this.r.status < 500 }
  json(k: any = null, d: any = null) {
    const v = json_decode(this.r.bytes.toString('utf8'), true)
    if (k === null) return v
    let c = v
    for (const p of s(k).split('.')) { if (!(c instanceof PArr) || !c.has(p)) return value(d); c = c.get(p) }
    return c ?? value(d)
  }
}
/** نصُّ عطب الشبكة كما يكتبه cURL — يُحفظ في القاعدة ويراه التاجر */
function curl(e: any, url: string, secs: number): string {
  const c = e?.cause?.code ?? e?.cause?.errors?.[0]?.code ?? e?.code ?? e?.name
  const u = new URL(url)
  const port = u.port || (u.protocol === 'https:' ? '443' : '80')
  const [n, what] =
    c === 'ECONNREFUSED' ? [7, `Failed to connect to ${u.hostname} port ${port} after 0 ms: Could not connect to server`]
      : c === 'ENOTFOUND' || c === 'EAI_AGAIN' ? [6, `Could not resolve host: ${u.hostname}`]
        : c === 'TimeoutError' || c === 'UND_ERR_HEADERS_TIMEOUT' || c === 'UND_ERR_CONNECT_TIMEOUT' ? [28, `Operation timed out after ${secs * 1000} milliseconds with 0 bytes received`]
          : [52, 'Empty reply from server']
  return `cURL error ${n}: ${what} (see https://curl.se/libcurl/c/libcurl-errors.html) for ${url}`
}
class Pending {
  h: Record<string, string> = {}
  secs = 30
  private kind: 'json' | 'form' | 'multipart' = 'json'
  private raw: { body: Buffer; type: string } | null = null
  private parts: { name: string; body: Buffer; file: string | null; type: string | null }[] = []
  constructor(h: any = null) { if (h) this.withHeaders(h) }
  /** ترويسةُ النوع واحدةٌ مهما كُتبت حروفُها: ما يضعه الجسمُ يغلبها (Guzzle) */
  withHeaders(h: any) { for (const [k, v] of each(h)) this.h[/^content-type$/i.test(String(k)) ? 'Content-Type' : String(k)] = s(v); return this }
  withToken(x: any, type: any = 'Bearer') { this.h.Authorization = `${s(type)} ${s(x)}`.trim(); return this }
  acceptJson() { this.h.Accept = 'application/json'; return this }
  asJson() { this.kind = 'json'; return this }
  asForm() { this.kind = 'form'; return this }
  asMultipart() { this.kind = 'multipart'; return this }
  withBody(b: any, type: any = 'application/json') { this.raw = { body: Buffer.isBuffer(b) ? b : Buffer.from(s(b)), type: s(type) }; return this }
  attach(name: any, contents: any, filename: any = null, headers: any = null) {
    this.kind = 'multipart'
    const type = headers ? arr(headers).get('Content-Type') : null
    this.parts.push({ name: s(name), body: Buffer.isBuffer(contents) ? contents : Buffer.from(s(contents)), file: filename === null ? null : s(filename), type: type ? s(type) : null })
    return this
  }
  timeout(n: any) { this.secs = int(n); return this }
  connectTimeout() { return this }
  private async send(method: string, url: string, data: any = undefined): Promise<Reply> {
    const headers: Record<string, string> = { 'User-Agent': 'GuzzleHttp/7', ...this.h }
    let body: any
    if (this.raw) { body = this.raw.body; headers['Content-Type'] = this.raw.type }
    else if (data !== undefined && this.kind === 'json') { body = json_encode(data ?? l()); headers['Content-Type'] = 'application/json' }
    else if (data !== undefined && this.kind === 'form') { body = http_build_query(arr(data)); headers['Content-Type'] = 'application/x-www-form-urlencoded' }
    else if (this.kind === 'multipart') {
      const form = new FormData()
      for (const x of this.parts) x.file === null ? form.append(x.name, x.body.toString('utf8')) : form.append(x.name, new Blob([new Uint8Array(x.body)], { type: x.type ?? 'application/octet-stream' }), x.file)
      if (data !== undefined) for (const [k, v] of arr(data)) v instanceof PArr ? form.append(s(v.get('name')), s(v.get('contents'))) : form.append(String(k), s(v)) // ‎[['name' => …, 'contents' => …]]‎ أو ‎[الاسم => القيمة]‎
      body = form
    }
    try {
      const r = await fetch(allowed(target(url)), { method, body, headers, signal: AbortSignal.timeout(this.secs * 1000) })
      return new Reply({ status: r.status, bytes: Buffer.from(await r.arrayBuffer()) })
    } catch (e: any) {
      if (e instanceof Refused) throw e
      throw new PhpError('Illuminate\\Http\\Client\\ConnectionException', curl(e, url, this.secs))
    }
  }
  /** الاستعلامُ بـRFC 3986 كما يبنيه Guzzle */
  async get(u: any, q: any = null) {
    const qs = q instanceof PArr && q.size ? s(http_build_query(q)).replace(/\+/g, '%20') : ''
    return this.send('GET', qs ? s(u).split('?')[0] + '?' + qs : s(u))
  }
  async post(u: any, d: any = null) { return this.send('POST', s(u), d ?? l()) }
  async put(u: any, d: any = null) { return this.send('PUT', s(u), d ?? l()) }
  async delete(u: any, d: any = null) { return this.send('DELETE', s(u), arr(d).size ? d : undefined) }
}
/** بيئةُ التحويل المعزولة لا تخرج منها رسالة: ما ليس على هذا الجهاز يُرفض قبل أن يُفتح له اتّصال. الإنتاجُ وحده (ABAAD_LARAVEL_ENV) يسمّي مضيفه */
class Refused extends Error {}
function allowed(url: string): string {
  if (!process.env.ABAAD_LARAVEL_ENV && !/^http:\/\/127\.0\.0\.1:\d+(\/|$)/.test(url)) throw new Refused(`t11: نداءٌ خارجيّ مرفوض في البيئة المعزولة: ${new URL(url).host}`)
  return url
}
export const Http: any = Object.fromEntries((['withHeaders', 'withToken', 'timeout', 'acceptJson', 'asForm', 'asMultipart', 'withBody', 'attach', 'get', 'post', 'put', 'delete'] as const).map((n) => [n, (...a: any[]) => (new Pending() as any)[n](...a)]))

// ── المهامّ: تُدرج في jobs كما يدرجها Laravel، بعد تثبيت المعاملة
const scalar = (x: any) => (x instanceof PArr ? js(x) : (x ?? null))
/** ‎Queueable‎: أصلُ كلّ مهمّةٍ مولَّدة */
export class QueueJob {
  onQueue(q: any) { (this as any).queue = s(q); return this }
  delay(x: any) { (this as any).p$delay = x; return this }
  afterCommit() { (this as any).p$afterCommit = true; return this }
  /** ما يعرفه العاملُ عن المحاولة: يضبطه من يشغّل المهمّة */
  tried = 1
  released: number | null = null
  attempts() { return this.tried }
  release(seconds: any = 0) { this.released = int(seconds) }
}
/** ‎Illuminate\Console\Command‎: خياراتُ النداء، وما يُطبع سطرًا سطرًا */
export class Command {
  static SUCCESS = 0
  static FAILURE = 1
  options: Record<string, string | boolean | null> = {}
  /** أين يُطبع: يضبطه من يشغّل الأمر (gen/commands.ts) */
  write: (kind: 'line' | 'info' | 'warn', text: string) => void = () => {}
  option(n: any) { return this.options[s(n)] ?? null }
  line(x: any) { this.write('line', s(x)) }
  info(x: any) { this.write('info', s(x)) }
  warn(x: any) { this.write('warn', s(x)) }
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
  getClientMimeType() { return this.f.clientMime }
  /** المتحكّماتُ لا تفعل به إلّا ‎file_get_contents‎: هو الملفُّ نفسُه */
  getRealPath(): any { return this }
  getSize() { return this.f.size() }
  get() { return this.f.bytes() }
  /** ‎store‎: اسمٌ عشوائيٌّ وامتدادٌ من البايتات */
  store(dir: any = '', disk: any = 'local') {
    const e = this.f.guessExtension() ?? (isText(this.f.bytes()) ? 'txt' : null) // نصٌّ باسم صورة: القاعدةُ تنظر في اسمه لا في بايتاته
    return this.storeAs(dir, Str.random(40) + (e ? '.' + e : ''), disk)
  }
  storeAs(dir: any, name: any, disk: any = 'local') {
    const p = `${s(dir).replace(/^\/+|\/+$/g, '')}/${s(name)}`
    return Storage.disk(disk).put(p, this.f.bytes()) ? p : false
  }
}

// ── الصفحةُ (Inertia) والتحويل
export class Page {
  headers = new Headers()
  constructor(public page: string, public props: PArr) {}
  toResponse() { return this }
}
/** ‎Inertia::location‎: 409 وترويسةٌ لطلب Inertia، وتحويلٌ لغيره */
export const Inertia = {
  render: (p: any, d: any = null) => new Page(s(p), arr(d)),
  location: (u: any) => {
    if (ctx().request?.header('x-inertia')) { const r = new Response('', 409); r.headers.set('X-Inertia-Location', s(u)); return r }
    return X.redirect().away(s(u))
  },
}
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
  back: (st: any = 302) => { const r = to(((ctx().request as any)?.http?.request?.header?.('referer') || null) /* ‎UrlGenerator::previous‎: الترويسةُ ثمّ الجلسة */ ?? ctx().session?.get('_previous.url') ?? conf.absolute('/'), st); r.isBack = true; return r },
  csrf_token: () => ctx().session!.get('_token') ?? '',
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
  file_get_contents: (p: any) => p instanceof UploadedFile ? p.get() : (existsSync(s(p)) ? readFileSync(s(p), 'utf8') : false),
  getimagesize: (p: any) => {
    try { const z = imageSize(readFileSync(s(p))); return z ? l(z.w, z.h) : false } catch { return false }
  },
  // ملفّاتُ الأرشيف (Archive\\Builder)
  filesize: (p: any) => { try { return statSync(s(p)).size } catch { return false } },
  realpath: (p: any) => { try { return realpathSync(s(p)) } catch { return false } },
  hash_file: (a: any, p: any) => { try { const h = createHash(s(a)), fd = openSync(s(p), 'r'), b = Buffer.allocUnsafe(1 << 20); try { for (let n; (n = readSync(fd, b, 0, b.length, null)) > 0; ) h.update(b.subarray(0, n)) } finally { closeSync(fd) } return h.digest('hex') } catch { return false } },
  /** مقبضُ قراءةٍ يُعطى للقرص كاملًا (‎Storage::put($path, $handle)‎) */
  fopen: (p: any, _mode: any) => ({ handle: s(p) }),
  is_resource: (h: any) => Boolean(h?.handle),
  fclose: (_h: any) => true,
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

/** ‎Hash‎ — ‏bcrypt بكلفة Laravel */
export const Hash = { make: (plain: any): Promise<string> => hashPassword(s(plain)) }
/** ‎SplPriorityQueue‎ لأولويّاتٍ لا تتساوى (المتساوي ترتيبُه في PHP غيرُ معرَّف، فيُرفض ولا يُخمَّن) */
export class SplPriorityQueue {
  private heap: [number, any][] = []
  isEmpty(): boolean { return this.heap.length === 0 }
  count(): number { return this.heap.length }
  insert(value: any, priority: any): true {
    const h = this.heap, p = num(priority)
    let i = h.push([p, value]) - 1
    while (i > 0) { const up = (i - 1) >> 1; if (h[up][0] === p) throw new Unsupported('SplPriorityQueue: أولويّتان متساويتان'); if (h[up][0] > p) break; [h[up], h[i]] = [h[i], h[up]]; i = up }
    return true
  }
  extract(): any {
    const h = this.heap
    if (!h.length) throw new PhpError('RuntimeException', "Can't extract from an empty heap")
    const top = h[0][1], last = h.pop()!
    if (h.length) { h[0] = last; for (let i = 0; ;) { let k = 2 * i + 1; if (k >= h.length) break; if (k + 1 < h.length && h[k + 1][0] > h[k][0]) k++; if (h[k][0] <= h[i][0]) break; [h[k], h[i]] = [h[i], h[k]]; i = k } }
    return top
  }
}
