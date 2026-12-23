/**
 * C7 — باب مسارات الماليّة والرواتب: سلسلةُ C4 (`merchant`) ثمّ `may:` إن وُجد، ثمّ المعالجُ باتّصالٍ واحدٍ بالقاعدة (كما لطلب Laravel)
 * فتعمل عليه خدماتُ الدفتر المنقولة (C3) بمعاملاتها المتداخلة نفسها.
 */
import type { HttpContext } from '@adonisjs/core/http'
import type { PoolClient } from 'pg'
import { Ctx as Base, type Row } from '../console/ctx.js'
import { ClosedPeriod, LedgerRefused } from '../console/support/ledger.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { isArr, str, trim } from '../core/validation/php.js'
import { logActivity } from '../settings/activity.js'
import { Abort, merchant, modelNotFound, type Ctx as Web, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { idParam } from '../settings/rows.js'
import { db } from '../t4/env.js'
import { currentBranchId } from '../t5/shared.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import { MODELS } from './constants.js'
export { carbon, dateColumn, today } from './support/dates.js'

/** LiveStamp::QUIET — ما لا يحرّك ختمَ الشاشات ممّا قد يُكتب هنا */
const QUIET = new Set(['sessions', 'cache', 'cache_locks', 'jobs', 'notification_states'])
const WRITES = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(\w+)/i

/**
 * اتّصالُ الطلب: خارج المعاملة من المجمّع لكلّ استعلام، وداخلها اتّصالٌ واحدٌ محجوزٌ من ‎begin‎ إلى آخرها.
 * لا يُحجز اتّصالٌ للطلب كلّه: ما يقرأ من المجمّع أثناءه (التحقّقُ وخدماتُ التقارير والجلسة) ينتظر حينئذٍ ما يمسكه الطلبُ نفسه،
 * وبضعةُ طلباتٍ معًا تُجمّد الخادم (c7/pages.mjs يفحصه).
 */
class Lease {
  private client: PoolClient | null = null
  async query(text: any, values?: any[]): Promise<any> {
    if (text === 'begin') {
      this.client = await db.connect()
      return this.client.query(text)
    }
    if (text !== 'commit' && text !== 'rollback') return (this.client ?? db).query(text, values)
    const client = this.client!
    this.client = null
    try {
      return await client.query(text)
    } finally {
      client.release()
    }
  }
}

export class X extends Base {
  constructor(readonly web: Web) {
    super(new Lease() as unknown as PoolClient, web.locale, () => {})
  }
  async exec(text: string, values: any[] = []) {
    const r = await super.exec(text, values)
    const table = WRITES.exec(text)?.[1]
    if (table && !QUIET.has(table)) this.web.wrote = true
    return r
  }
  /** لمن يطلب `{ query }` */
  readonly on = {
    query: async (text: string, values: any[] = []) => {
      const r = await this.exec(text, values)
      return { rows: r.rows, rowCount: r.count }
    },
  } as any
  async value(text: string, values: any[] = []): Promise<any> {
    const r = await this.one(text, values)
    return r ? Object.values(r)[0] : null
  }
  async has(text: string, values: any[] = []): Promise<boolean> {
    return (await this.one(text, values)) !== null
  }
  async count(text: string, values: any[] = []): Promise<number> {
    return Number(await this.value(text, values))
  }
  /** ‎Activity::log()‎ */
  log(action: string, description: string, o: { subjectId?: number; subjectType?: string } = {}) {
    return logActivity(this.on, this.web, action, description, o)
  }
}

export type F = {
  c: Web
  x: X
  r: LaravelRequest
  bid: number
  uid: number
  t: Web['t']
  may: (action: string) => boolean
}
export type Handler = (f: F) => Promise<Reply>

/** ‎back()->withErrors([...])‎ بلا المدخل */
export const errors = (e: Record<string, string>): Reply => ({ back: true, errors: e, input: false })
export const toast = (msg: string, type = 'success'): Reply => ({ back: true, toast: { msg, type } })

export const fin =
  (handler: Handler, action?: string) =>
  (http: HttpContext): Promise<unknown> =>
    merchant(http, async (c, r) => {
      if (action && !P.may(c.user, action))
        throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
      try {
        return await handler({
          c,
          x: new X(c),
          r,
          bid: c.bid,
          uid: c.user.id,
          t: c.t,
          may: (a) => P.may(c.user, a),
        })
      } catch (e) {
        // ClosedPeriod::render
        if (e instanceof ClosedPeriod)
          return r.expectsJson()
            ? { json: { message: e.message, errors: { period: [e.message] } }, status: 422 }
            : {
                back: true,
                errors: { period: e.message },
                input: false,
                toast: { msg: e.message, type: 'danger' },
              }
        throw e
      }
    })

/** ما يلتقطه ‎`catch (RuntimeException)`‎: رفضُ الدفتر، وخطأُ القاعدة أيضًا (QueryException منه) — ونصُّ الثاني في Laravel يحمل SQL كاملًا (LARAVEL-DIFFERENCES ج٧) */
export function runtimeMessage(e: unknown): string {
  if (e instanceof LedgerRefused) return e.message
  if (e instanceof Error && e.constructor === Error) return e.message
  const pg = e as { code?: string; message?: string; severity?: string }
  if (pg?.severity && pg.code) return `SQLSTATE[${pg.code}]: ${pg.message}`
  throw e
}

/** ‎Model::where('business_id')->findOrFail($id)‎ */
export async function findOrFail(f: F, model: string, id: unknown, lock = false): Promise<Row> {
  const row = await f.x.one(
    `select * from "${MODELS[`App\\Models\\${model}`].table}" where "business_id" = $1 and "id" = $2${MODELS[`App\\Models\\${model}`].soft ? ' and "deleted_at" is null' : ''} limit 1${lock ? ' for update' : ''}`,
    [f.bid, idParam(id)]
  )
  if (!row) throw modelNotFound(model, id)
  return row
}
export const id = (f: F) => f.c.http.params.id

/** Demo::currentBranchId */
export const branchId = (f: F) => currentBranchId(f.bid, f.c.session)

// ── الرابط
/** ‎$request->query($k)‎ في طلب GET، نصًّا أو null */
export const query = (f: F, key: string): string | null => {
  const v = f.r.input(key)
  return v === null || isArr(v) ? null : str(v)
}
/** صدقُ PHP لقيمةٍ من الرابط */
export const given = (v: string | null): v is string => v !== null && v !== '' && v !== '0'
/** ‎Search::term‎ */
export const term = (f: F, key = 'q') => trim((query(f, key) ?? '').replaceAll('%', ''))
/** ‎$request->only(...)‎ */
export const only = (f: F, ...keys: string[]): Record<string, string | null> =>
  Object.fromEntries(keys.filter((k) => f.r.all.has(k)).map((k) => [k, query(f, k)]))
/** ‎Sort::params‎ */
export const sortParams = (f: F, allowed: Record<string, unknown>) => ({
  sort: Object.hasOwn(allowed, query(f, 'sort') ?? '') ? query(f, 'sort') : null,
  dir: query(f, 'dir') === 'asc' ? 'asc' : 'desc',
})
/** ‎Sort::apply‎ */
export function orderBy(f: F, allowed: Record<string, string | string[]>, fallback: string): string {
  const key = query(f, 'sort') ?? ''
  if (key === '' || !Object.hasOwn(allowed, key)) return fallback
  const dir = query(f, 'dir') === 'asc' ? 'asc' : 'desc'
  return [allowed[key]].flat().map((col) => `${col} ${dir}`).join(', ')
}
/** ‎Pagination::perPage‎ */
export function perPage(f: F, fallback: number, max = 100): number {
  const raw = query(f, 'per_page')
  if (raw === null || raw === '' || !/^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i.test(raw)) return fallback
  const asked = Math.trunc(Number(raw))
  return asked < 1 ? fallback : Math.min(max, asked)
}
/** ‎paginate()->withQueryString()‎: العدُّ ثمّ الصفحة، والروابطُ باستعلام الطلب */
export async function paginate(
  f: F,
  o: { select: string; from: string; order: string; values: unknown[]; per: number; name?: string }
) {
  const total = await f.x.count(`select count(*) as aggregate ${o.from}`, o.values as any[])
  const page = resolvePage(query(f, o.name ?? 'page') ?? undefined)
  const rows = total
    ? await f.x.q(
        `${o.select} ${o.from} order by ${o.order} limit ${o.per} offset ${(page - 1) * o.per}`,
        o.values as any[]
      )
    : []
  const http = f.c.http.request
  const pairs = [...f.r.all.entries()]
    .filter(([, v]) => !isArr(v))
    .map(([k, v]) => [String(k), v === null ? null : str(v)] as [string, string | null])
  const url = `${http.protocol()}://${http.host()}${http.url()}`
  return { rows, total, meta: paginateMeta(total, o.per, page, rows.length, url, pairs) }
}
/** json_encode(…, JSON_UNESCAPED_UNICODE) */
export const jsonUnicode = (v: unknown) =>
  JSON.stringify(v)
    .replace(/\//g, '\\/')
    .replace(/[\u2028\u2029]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16))
