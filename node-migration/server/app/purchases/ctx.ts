/**
 * C11 — سياقُ طلبٍ واحد في قسم المشتريات: اتّصالُ C3 (معاملاتٌ بنقاط حفظ، insert/update كما يحكم Eloquent، والدفتر) ومعه من طلب.
 * وختمُ LiveStamp كما في Laravel: يُسمع كلُّ استعلامِ كتابةٍ على جدولٍ غير صامت، ولو تُراجع عنه بعدها.
 */
import pg, { type PoolClient } from 'pg'
import { Ctx as Console, type Row } from '../console/ctx.js'
import { LedgerRefused } from '../console/support/ledger.js'
import { DateTime, now, APP_TZ } from '../console/clock.js'
import { carbonParse, createFromFormat, parseTime, tzOffset } from '../core/validation/timelib.js'
import { isNumericStr, str, type PhpValue } from '../core/validation/php.js'
import { C } from '../settings/constants.js'
import { logActivity } from '../settings/activity.js'
import { Abort, type Ctx as Http } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { db } from '../t4/env.js'
import { K } from './constants.js'

export type { Row } from '../console/ctx.js'
export { num } from '../console/ctx.js'
export { now, DateTime }
export const PERM = C.PERMISSIONS as unknown as Record<string, string>
/** كما في console/ctx.ts: numeric والتواريخُ نصوصٌ كما هي، وbigint عدد */
const RAW = new Set([1700, 1082, 1114, 1184, 114, 3802])
const types = {
  getTypeParser: (oid: number, format?: any) =>
    RAW.has(oid) ? (v: any) => v : oid === 20 ? Number : pg.types.getTypeParser(oid, format),
}
const WRITES = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(\w+)/i

/** RuntimeException برسالةٍ تُعرض: يلتقطها المتحكّم فتعود إلى النموذج */
export class Refused extends Error {}
/** App\Support\ReceiveRefused */
export class ReceiveRefused extends Refused {
  constructor(
    message: string,
    readonly tone: 'danger' | 'info' = 'danger'
  ) {
    super(message)
  }
}
/** AuthorizationException */
export class Forbidden extends Error {}
/**
 * ما تلتقطه ‎`catch (RuntimeException $e)`‎ في PHP: الرفضُ، ورفضُ الدفتر، و«لا نتيجة» (findOrFail)، وخطأُ القاعدة (QueryException).
 * ورسالةُ خطأ القاعدة لا تُعاد كما يعيدها Laravel: فيها نصُّ الاستعلام واسمُ المضيف (LARAVEL-DIFFERENCES، C11).
 */
export function runtimeMessage(e: unknown): string {
  if (e instanceof Refused || e instanceof LedgerRefused) return e.message
  if (e instanceof Abort && e.status === 404) return e.message
  const code = (e as { code?: unknown })?.code
  if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return `SQLSTATE[${code}]`
  throw e
}

/**
 * الاستعلامُ خارج المعاملة من المجمع مباشرةً، والاتّصالُ لا يُحجز إلّا ما دامت معاملة. فطلبٌ يحجز اتّصالًا ثمّ يطلب ثانيًا من
 * المجمع نفسه (وحداتُ القراءة المشتركة تفعل) يوقف الخادم كلّه متى تزامن بعدد المجمع (أربعة).
 */
export class Tx extends Console {
  private client: PoolClient | null = null
  private level = 0
  constructor(readonly http: Http) {
    super(null as unknown as PoolClient, http.locale, () => {})
  }
  /** اتّصالُ المعاملة المفتوحة، لما يُستعار من وحداتٍ تأخذه (t5/stock) */
  get conn(): PoolClient {
    if (!this.client) throw new Error('خارج المعاملة')
    return this.client
  }
  get bid(): number {
    return this.http.bid
  }
  get user(): P.User {
    return this.http.user
  }
  override async exec(text: string, values: any[] = []) {
    const result = await (this.client ?? db).query({ text, values, types } as any)
    const r = { rows: result.rows as Row[], count: result.rowCount ?? 0 }
    const table = WRITES.exec(text)?.[1]
    if (table && !(K.QUIET as readonly string[]).includes(table)) this.http.wrote = true
    return r
  }
  /** DB::transaction — المتداخلةُ نقطةُ حفظ */
  override async tx<T>(work: () => Promise<T>): Promise<T> {
    const outer = this.level === 0
    const client = (this.client ??= await db.connect())
    const point = `trans${this.level + 1}`
    try {
      await client.query(outer ? 'begin' : `savepoint ${point}`)
      this.level++
      try {
        const out = await work()
        if (outer) await client.query('commit')
        return out
      } catch (e) {
        await client.query(outer ? 'rollback' : `rollback to savepoint ${point}`)
        throw e
      } finally {
        this.level--
      }
    } finally {
      if (outer) {
        this.client = null
        client.release()
      }
    }
  }
  may(action: string): boolean {
    return P.may(this.user, action)
  }
  /** Activity::log */
  async log(action: string, description: string, subject: { id?: number; type?: string } = {}) {
    await logActivity(this.client ?? db, this.http, action, description, {
      subjectId: subject.id,
      subjectType: subject.type,
    })
  }
  scalar = async (text: string, values: any[] = []): Promise<any> => {
    const row = await this.one(text, values)
    return row ? Object.values(row)[0] : null
  }
}
/** معرّفٌ من المسار أو المدخل: ما ليس عددًا صحيحًا في مدى bigint لا صفَّ له */
export const key = (v: unknown): string => (/^\d{1,18}$/.test(String(v ?? '')) ? String(v) : '0')
export const notFound = (model: string, id: unknown) =>
  new Abort(404, `No query results for model [App\\Models\\${model}] ${id}`)
/** ‎Model::where('business_id', …)->findOrFail($id)‎ */
export async function find(x: Tx, table: string, model: string, id: unknown, lock = false) {
  const row = await x.one(
    `select * from "${table}" where business_id = $1 and id = $2 limit 1${lock ? ' for update' : ''}`,
    [x.bid, key(id)]
  )
  if (!row) throw notFound(model, id)
  return row as Row
}
export const lockShop = async (x: Tx) => {
  await x.q('select id from businesses where id = $1 for update', [x.bid])
}

// ───── الأعداد والتواريخ ─────
/** ‎(float) $v‎ */
export const float = (v: unknown): number => {
  if (v === null || v === undefined || v === '' || v === false) return 0
  if (v === true) return 1
  const n = Number.parseFloat(String(v).replace(/^[ \t\n\r\v\f]+/, ''))
  return Number.isNaN(n) ? 0 : n
}
/** ‎(int) $v‎ لما اجتاز قاعدة integer/numeric */
export const int = (v: unknown): number => Math.trunc(float(v)) || 0
export const phpTrim = (s: unknown) =>
  String(s ?? '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')

const wall = (sse: number, input: string | null): DateTime => {
  const t = input === null ? null : parseTime(input)
  if (!t || !t.haveZone) return DateTime.fromSeconds(sse, { zone: APP_TZ })
  const offset = t.zone === 3 && t.tz ? tzOffset(t.tz, sse) : t.z + (t.zone === 2 ? t.dst * 3600 : 0)
  return DateTime.fromSeconds(sse, { zone: `UTC${offset < 0 ? '-' : '+'}${Math.floor(Math.abs(offset) / 3600)}:${String(Math.floor((Math.abs(offset) % 3600) / 60)).padStart(2, '0')}` })
}
/** ‎Carbon::parse($v)‎ — والوقتُ يبقى بمنطقة النصّ إن كتبها، فيومُه يومُها */
export function parseDate(v: unknown): DateTime {
  const s = str(v as PhpValue)
  const at = carbonParse(s)
  if (!at) throw new Error(`Could not parse '${s}'`)
  return wall(at.sse, s)
}
/** ‎Model::asDateTime‎ لعمودٍ تاريخيّ: العددُ ختمٌ زمنيّ، و‎Y-m-d‎ أوّلُ يومه، وما سواه Carbon::parse. يعيد نصَّ ما يُكتب */
export function columnDate(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null
  const s = str(v as PhpValue)
  let d: DateTime
  if (isNumericStr(s)) d = DateTime.fromSeconds(Math.floor(Number(s)), { zone: APP_TZ })
  else if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const at = createFromFormat('Y-m-d', s)
    d = at ? wall(at.sse, null).startOf('day') : parseDate(s)
  } else {
    const at = createFromFormat('Y-m-d H:i:s', s)
    d = at ? wall(at.sse, null) : parseDate(s)
  }
  return d.toFormat('yyyy-MM-dd HH:mm:ss')
}
/** ‎now()->toDateString()‎ */
export const today = (): string => now().toFormat('yyyy-MM-dd')
export const dayOf = (v: string | null): string | null => (v === null ? null : v.slice(0, 10))
/** ‎$s ?: null‎ */
export const orNull = <T>(v: T): T | null =>
  v === undefined || v === null || (v as unknown) === '' || (v as unknown) === '0' || (v as unknown) === 0 || (v as unknown) === false
    ? null
    : v
