/** C15 — request() كما يسأله بُناة الورق: الاستعلامُ بعد TrimStrings وConvertEmptyStringsToNull، والجلسةُ والكوكيز */
import { arr, m, num, PArr, s, t } from './core.js'
import { Carbon } from './carbon.js'
import { ctx } from './ctx.js'
/** ‎$request->attributes‎ — ما ختمه وسيطٌ على الطلب */
export class Bag {
  h = new Map<string, any>()
  get(k: any, d: any = null) {
    return this.h.get(s(k)) ?? d
  }
  set(k: any, v: any) {
    this.h.set(s(k), v)
  }
  has(k: any) {
    return this.h.has(s(k))
  }
}
export class Req {
  static phpName = 'Request'
  static fqcn = 'Illuminate\\Http\\Request'
  attributes = new Bag()
  constructor(
    public q: PArr = new PArr(),
    public cookies: Record<string, string> = {},
    public path_ = '/',
    public ip_: string | null = '127.0.0.1',
    public params: Record<string, any> = {},
    public routeName: string | null = null,
    public headers: Record<string, any> = {}
  ) {}
  private g(k: any, d: any = null): any {
    let c: any = this.q
    for (const p of s(k).split('.')) {
      if (!(c instanceof PArr)) return d
      c = c.get(p)
      if (c === undefined || c === null) return d
    }
    return c
  }
  query(k: any = null, d: any = null) {
    return k === null ? this.q : this.g(k, d)
  }
  input(k: any = null, d: any = null) {
    return k === null ? this.q : this.g(k, d)
  }
  get(k: any, d: any = null) {
    return this.g(k, d)
  }
  all(k: any = null) {
    return k === null ? this.q : this.only(k)
  }
  only(...k: any[]) {
    const ks = k[0] instanceof PArr ? k[0].vals() : k
    return m(...ks.filter((x: any) => this.q.has(x)).map((x: any) => [x, this.q.get(x)]))
  }
  except(...k: any[]) {
    const ks = (k[0] instanceof PArr ? k[0].vals() : k).map(s)
    return m(...[...this.q].filter(([x]) => !ks.includes(String(x))))
  }
  has(...k: any[]) {
    return (k[0] instanceof PArr ? k[0].vals() : k).every((x: any) => this.q.has(x))
  }
  filled(...k: any[]) {
    return (k[0] instanceof PArr ? k[0].vals() : k).every((x: any) => {
      const v = this.g(x)
      return v !== null && !(typeof v === 'string' && v.trim() === '')
    })
  }
  boolean(k: any, d: any = false) {
    const v = this.g(k)
    return v === null
      ? t(d)
      : ['1', 'true', 'on', 'yes', 1, true].includes(typeof v === 'string' ? v.toLowerCase() : v)
  }
  integer(k: any, d: any = 0) {
    return Math.trunc(num(this.g(k, d)))
  }
  string(k: any, d: any = '') {
    return s(this.g(k, d))
  }
  date(k: any) {
    return this.filled(k) ? Carbon.parse(this.g(k)) : null
  }
  collect(k: any = null) {
    return arr(k === null ? this.q : this.g(k))
  }
  cookie(k: any, d: any = null) {
    return this.cookies[s(k)] ?? d
  }
  header(k: any, d: any = null) {
    return this.headers[s(k).toLowerCase()] ?? d
  }
  route(k: any = null, d: any = null) {
    return k === null
      ? {
          getName: () => this.routeName,
          parameter: (x: any) => this.params[s(x)] ?? null,
          named: (...x: any[]) => x.some((y) => s(y) === this.routeName),
        }
      : (this.params[s(k)] ?? d)
  }
  routeIs(...p: any[]) {
    return p.some((x) =>
      new RegExp('^' + s(x).replace(/[.]/g, '\\.').replace(/\*/g, '.*') + '$').test(
        this.routeName ?? ''
      )
    )
  }
  hasSession() {
    return ctx().session !== undefined
  }
  session() {
    return {
      get: (k: any, d: any = null) => ctx().session!.get(s(k)) ?? d,
      has: (k: any) => ctx().session!.get(s(k)) != null,
    }
  }
  user() {
    return ctx().user ?? null
  }
  ip() {
    return this.ip_
  }
  userAgent() {
    return this.header('user-agent')
  }
  isSecure() {
    return ctx().baseUrl.startsWith('https:')
  }
  root() {
    return ctx().baseUrl
  }
  path() {
    return this.path_.replace(/^\//, '') || '/'
  }
  url() {
    return ctx().baseUrl + this.path_.replace(/\/$/, '')
  }
  is(...p: any[]) {
    return p.some((x) => new RegExp('^' + s(x).replace(/\*/g, '.*') + '$').test(this.path()))
  }
  wantsJson() {
    return /json/.test(this.header('accept') ?? '')
  }
  expectsJson() {
    return this.wantsJson()
  }
}
