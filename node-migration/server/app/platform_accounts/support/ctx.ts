/**
 * C12 — سياق طلبٍ واحد من لوحة المنصّة: يرث Ctx من C3 (معاملاتٌ متداخلة بنقاط حفظ، وEloquent: لا يُكتب إلّا ما تبدّل) ويزيد ما للطلب:
 * الداخلُ وعنوانُه (Activity::log)، ولغةٌ تتبدّل أثناء العمل (app()->setLocale)، وما يُؤجَّل إلى ما بعد الإيداع (DB::afterCommit).
 */
import { randomBytes } from 'node:crypto'
import type pg from 'pg'
import { jsonEncode, PhpArray } from '../../core/validation/php.js'
import { ValidationException } from '../../core/validation/index.js'
import { carbonParse } from '../../core/validation/timelib.js'
import { Ctx, equivalent, translate, type Casts, type Row } from '../../console/ctx.js'
import { APP_TZ, DateTime, now, parse, stamp } from '../../console/clock.js'
import { COLORS, ICONS } from '../../console/support/activity.js'
import { db, laravelBase, ziggy } from '../../t4/env.js'
import { tr } from '../../t5/lang.js'
import { rawurlencode } from '../../t5/php.js'
export { now, parse, stamp, DateTime, type Row, type Casts }

/** \DomainException — رفضٌ يُقال لصاحبه في الشاشة */
export class DomainException extends Error {}
/** \RuntimeException */
export class RuntimeException extends Error {}
/** ما يصير 404 (findOrFail) */
export class NotFound extends Error { constructor(table: string, readonly id: unknown = undefined) { super(table) } }
/** abort(403) */
export class Forbidden extends Error {}

/** abort($status, $message) */
export class HttpAbort extends Error { constructor(readonly status: number, message: string) { super(message) } }

export type User = { id: number; name: string; business_id: number | null; role: string; [k: string]: any }

/** json_encode كما يخزّن Eloquent عمود array: كائنٌ فارغ في PHP هو []، والترتيب محفوظ */
export function J(v: any): string {
  const fix = (x: any): any =>
    x === undefined ? null
    : Array.isArray(x) ? x.map(fix)
    : x && typeof x === 'object' && x.constructor === Object ? (Object.keys(x).length ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, fix(y)])) : [])
    : x
  return jsonEncode(fix(v))
}
/** json_encode($v, JSON_UNESCAPED_UNICODE) — للبصمات */
export const JU = (v: any): string => J(v).replace(/\\u([0-9a-f]{4})/g, (_m, h) => { const c = String.fromCharCode(Number.parseInt(h, 16)); return c < ' ' ? _m : c })

/** أعمدة JSON تُقرأ نصًّا (Ctx)؛ هذه تفكّها */
export const json = (v: any): any => (typeof v === 'string' ? JSON.parse(v) : v ?? null)
export const str = (v: any): string => (v === null || v === undefined || v === false ? '' : v === true ? '1' : String(v))
/** trim() في PHP */
export const trim = (v: any): string => str(v).replace(/^[ \n\r\t\v\0]+|[ \n\r\t\v\0]+$/g, '')
/** Str::trim ⇒ filled(): ليس null ولا نصًّا فارغًا بعد القصّ */
export const filled = (v: any): boolean => !(v === null || v === undefined || (typeof v === 'string' && trim(v) === '') || (Array.isArray(v) && !v.length))
/** `?:` في PHP */
export const truthy = (v: any): boolean => !(v === null || v === undefined || v === false || v === 0 || v === '' || v === '0' || (Array.isArray(v) && !v.length))
export const mbSub = (s: string, n: number): string => [...s].slice(0, n).join('')
export const mbLen = (s: string): number => [...s].length
export const num = (v: any): number => { if (v === null || v === undefined || v === '') return 0; if (v === true) return 1; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
export const int = (v: any): number => Math.trunc(num(v))

/** Str::random */
export const random = (n: number): string => {
  let out = ''
  while (out.length < n) out += randomBytes(n).toString('base64').replace(/[/+=]/g, '')
  return out.slice(0, n)
}
/** Carbon::parse($s) لمدخلٍ من الطلب اجتاز قاعدة date */
export function carbon(s: any): DateTime {
  const r = carbonParse(str(s), { sse: Math.floor(now().toSeconds()), us: 0 })
  if (!r) throw new Error(`Could not parse '${s}'`)
  return DateTime.fromSeconds(r.sse, { zone: APP_TZ })
}
/** ما يكتبه cast ‎`date`‎/‎`datetime`‎ لقيمةٍ من الطلب (HasAttributes::fromDateTime): نصُّ التاريخ وحده، والعددُ لحظةٌ */
export function castDate(v: any): string | null {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number' || /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(String(v))) return stamp(DateTime.fromSeconds(Math.trunc(Number(v)), { zone: APP_TZ }))
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(v))
  if (m) return stamp(DateTime.fromObject({ year: +m[1], month: 1, day: 1 }, { zone: APP_TZ }).plus({ months: +m[2] - 1 }).plus({ days: +m[3] - 1 }))
  return stamp(carbon(v))
}
/** أوّل خطأٍ من ValidationException::withMessages */
export const invalid = (x: P, messages: Record<string, string | string[]>) => ValidationException.withMessages(messages, x.locale)

export const routeUrl = (name: string, params: Record<string, unknown> = {}, query: Record<string, any> = {}): string => {
  const uri = String(ziggy.routes[name].uri).replace(/\{(\w+)\??\}/g, (_: string, k: string) => rawurlencode(String(params[k])))
  const qs = Object.entries(query).map(([k, v]) => `${rawurlencode(k)}=${rawurlencode(String(v))}`).join('&')
  return laravelBase + '/' + uri.replace(/^\/+/, '') + (qs ? '?' + qs : '')
}

type LogOpts = { business_id?: number | null; by?: string; subject_type?: string | null; subject_id?: number | null; icon?: string; color?: string }

export class P extends Ctx {
  lang: string
  private level = 0
  private later: (() => Promise<void>)[] = []
  constructor(readonly client: pg.PoolClient, readonly user: User | null, readonly ip: string, locale: string, readonly impersonator: { id: number; name: string } | null = null) {
    super(client, locale, () => {})
    this.lang = locale
  }
  override __(key: string, replace: Record<string, any> = {}): string { return translate(tr(this.lang, key), Object.fromEntries(Object.entries(replace).map(([k, v]) => [k, v === null ? null : str(v)]))) }
  /** يعمل بلغةٍ ثمّ يعيدها — app()->setLocale داخل try/finally */
  async inLanguage<T>(lang: string, fn: () => T | Promise<T>): Promise<T> {
    const was = this.lang
    this.lang = lang === 'en' ? 'en' : 'ar'
    try { return await fn() } finally { this.lang = was }
  }
  override async tx<T>(fn: () => Promise<T>): Promise<T> {
    const mark = this.later.length
    this.level++
    let out: T
    try { out = await super.tx(fn) } catch (e) { this.level--; this.later.length = mark; throw e }
    this.level--
    if (this.level === 0) { const run = this.later.splice(0); for (const f of run) await f() }
    return out
  }
  /** وصلةُ هذا الطلب لمن ينتظر مجمعًا (أصنافُ C15): لا يُطلب من المجمع ثانيةٌ والأولى في اليد */
  get own(): { query: any; connect: () => Promise<any> } { const query = (...a: any[]) => (this.client.query as any)(...a); return { query, connect: async () => ({ query, release: () => {} }) } }
  get inTx(): boolean { return this.level > 0 }
  /** كُتب على الوصلة من خارج هذا السياق (أصنافُ C16) في جدولٍ يراه كلُّ المتاجر */
  heard(): void { this.loud = true }
  /** DB::afterCommit — فورًا إن لم تكن معاملة */
  async afterCommit(fn: () => Promise<void>): Promise<void> { if (this.level > 0) this.later.push(fn); else await fn() }

  /** الجدولُ كما تراه وحداتُ C4 (loadShop…) — أنواعُ pg الافتراضيّة */
  readonly plain = { query: (sql: string, params?: any[]) => this.client.query(sql, params) as any }

  async find(table: string, id: any): Promise<Row | null> {
    if (id === null || id === undefined || !/^-?\d{1,18}$/.test(String(id))) return null
    return this.one(`select * from "${table}" where id = $1`, [String(id)])
  }
  async findOrFail(table: string, id: any): Promise<Row> {
    const r = await this.find(table, id)
    if (!r) throw new NotFound(table, id)
    return r
  }
  async lock(table: string, id: any): Promise<Row | null> { return this.one(`select * from "${table}" where id = $1 for update`, [id]) }
  async value(sql: string, params: any[] = []): Promise<any> { const r = await this.one(sql, params); return r ? Object.values(r)[0] : null }
  async column(sql: string, params: any[] = []): Promise<any[]> { return (await this.q(sql, params)).map((r) => Object.values(r)[0]) }
  async exists(sql: string, params: any[] = []): Promise<boolean> { return (await this.one(sql, params)) !== null }

  /** Model::create؛ أعمدةُ JSON (`casts`) تُكتب كما يكتبها PHP */
  async create(table: string, row: Row, casts: Casts = {}): Promise<Row> {
    return this.insert(table, Object.fromEntries(Object.entries(row).map(([k, v]) => [k, casts[k] === 'json' && v !== null && v !== undefined ? J(v) : v === undefined ? null : v])))
  }
  /** Model::update — أعمدةُ JSON تُقارَن بنصّ PHP نفسه */
  async save(table: string, current: Row, changes: Row, casts: Casts = {}): Promise<boolean> {
    const plain: Casts = {}, set: Row = {}
    for (const [k, v] of Object.entries(changes)) {
      if (casts[k] === 'json') {
        const next = v === null || v === undefined ? null : J(v), was = current[k] === null || current[k] === undefined ? null : J(json(current[k]))
        if (next !== was) set[k] = next
      } else { if (casts[k]) plain[k] = casts[k]; if (!equivalent(v ?? null, current[k], casts[k])) set[k] = v ?? null }
    }
    if (!Object.keys(set).length) return false
    // كلُّ ما في set متبدّلٌ حقًّا: يُكتب كما هو
    const keys = Object.keys(set), at = stamp()
    const vals = keys.map((k) => bindValue(set[k]))
    const rows = await this.q(`update "${table}" set ${keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ')}, "updated_at" = $${keys.length + 1} where "id" = $${keys.length + 2} returning *`, [...vals, at, current.id])
    if (rows[0]) Object.assign(current, rows[0])
    return true
  }

  /** Tenancy::platform */
  async platform(key: string, dflt: any = null): Promise<any> {
    const v = await this.value('select value from settings where business_id is null and key = $1 limit 1', [key])
    return v === null || v === '' ? dflt : v
  }
  /** Setting::updateOrCreate(['business_id' => null, 'key' => …], ['value' => …]) */
  async putPlatform(key: string, value: string): Promise<void> {
    const row = await this.one('select * from settings where business_id is null and key = $1 limit 1', [key])
    if (row) await this.save('settings', row, { value })
    else await this.create('settings', { business_id: null, key, value })
  }

  /** Activity::log */
  async log(action: string, description: string, o: LogOpts = {}): Promise<void> {
    await this.insert('activity_logs', {
      business_id: o.business_id ?? this.user?.business_id ?? null, user_id: o.by !== undefined ? null : (this.user?.id ?? null), user_name: o.by ?? this.user?.name ?? 'زائر',
      impersonator_id: this.impersonator?.id ?? null, impersonator_name: this.impersonator?.name ?? null, action, subject_type: o.subject_type ?? null, subject_id: o.subject_id ?? null,
      description: mbSub(description, 255), icon: o.icon ?? ICONS[action] ?? 'activity', color: o.color ?? COLORS[action] ?? 'primary', ip: this.ip,
    })
  }
  /** Log::warning/error — سطرُ JSON في سجلّ العمليّة */
  note(level: 'warning' | 'error', message: string, context: Row = {}): void { process.stderr.write(JSON.stringify({ level, at: stamp(), message, ...context }) + '\n') }
}
const bindValue = (v: any) => (typeof v === 'number' && !Number.isInteger(v) ? String(Number(v.toPrecision(14))) : v !== null && typeof v === 'object' && !Array.isArray(v) ? J(v) : v)

/** قاعدةٌ واحدة لطلبٍ واحد. ختمُ LiveStamp العامّ يُكتب عند الانتهاء كما يفعل AppServiceProvider */
export async function withP<T>(user: User | null, ip: string, locale: string, impersonator: P['impersonator'], fn: (x: P) => Promise<T>): Promise<T> {
  await seat()
  try {
    const c = await db.connect(), x = new P(c, user, ip, locale, impersonator)
    try { return await fn(x) } finally { try { await x.flush() } finally { c.release() } }
  } finally { leave() }
}
/**
 * من يمسك وصلةً قد يحتاج ثانيةً من المجمع نفسه (قراءاتُ T12 وC4، وإنشاءُ جلسة الدخول كتاجر). لو أمسكها كلُّهم معًا لانتظر بعضُهم بعضًا بلا نهاية؛
 * فتبقى وصلةٌ خارج أيديهم دائمًا.
 */
const SEATS = Math.max(1, Number(db.options.max ?? 10) - 1), queue: (() => void)[] = []
let seated = 0
const seat = async (): Promise<void> => { if (seated < SEATS) seated++; else await new Promise<void>((go) => queue.push(go)) }
const leave = (): void => { const next = queue.shift(); if (next) next(); else seated-- }

/** معاملُ مسارٍ نوعُه int في PHP: ما جاوز 64 بتًّا TypeError ‏(500) لا 404 */
export function intId(v: any): string { if (BigInt(v) > 9223372036854775807n) throw new TypeError('Argument ($id) must be of type int, string given'); return String(v) }

/** رمزُ PostgreSQL لمخالفة قيدٍ فريد */
export const isUnique = (e: any) => e?.code === '23505'
/** Contention::attempt / retry */
export async function attempt<T>(x: P, write: () => Promise<T>): Promise<T | null> { try { return await x.tx(write) } catch (e) { if (isUnique(e)) return null; throw e } }
export async function retry<T>(x: P, write: () => Promise<T>, times = 5): Promise<T> {
  for (let i = 1; ; i++) try { return await x.tx(write) } catch (e) { if (!isUnique(e) || i === times) throw e }
}
export { PhpArray }
/** Carbon::toIso8601String */
export const iso = (v: string | null): string | null => (v === null ? null : parse(v).toFormat("yyyy-MM-dd'T'HH:mm:ssZZ"))
