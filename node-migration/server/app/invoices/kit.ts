/**
 * C6 — ما تشترك فيه أبوابُ الفواتير والعروض والمشاريع: اتّصالٌ واحد لكلّ طلب، ونظيرُ RuntimeException، وقراءةُ الاستعلام، والبحثُ المطويّ، والترقيم.
 * الدفترُ والمعاملاتُ المتداخلة من سياق C3 (`console/ctx.ts`)، والبابُ والردُّ من C4 (`settings/http.ts`).
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import type { PoolClient } from 'pg'
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import { isArr, toJs } from '../core/validation/php.js'
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { Ctx as Books, num, type Row } from '../console/ctx.js'
import { paginateMeta, phpInt, phpTrim, resolvePage, type Meta } from '../t5/php.js'
import { round3 } from '../t3/money.js'
import { NotPorted } from '../t3/sale.js'
import { db } from '../t4/env.js'
import { logActivity } from '../settings/activity.js'
import { Abort, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { ClosedPeriod, LedgerRefused } from '../console/support/ledger.js'

import { released } from './guided.js'
import { Invalid, Missing, Refused, wordsOf } from './pure.js'

export * from './pure.js'
export { Books, num, round3, NotPorted, type Row, type Ctx, type Reply, type LaravelRequest }

/** معرّفٌ من المسار أو المدخل: ما فوق bigint لا صفَّ له */
export const key = (v: unknown): number => {
  const n = phpInt(v)
  return Number.isSafeInteger(n) ? n : 0
}

export type Api = {
  c: Ctx
  x: Books
  bid: number
  request: LaravelRequest
  /** ‎__()‎ */
  t: Ctx['t']
  log: (action: string, description: string, subjectId?: number, subjectType?: string) => Promise<void>
}
/** جداولُ لا يسمعها ختمُ المتجر (‎LiveStamp::QUIET‎) ممّا يكتبه هذا القسم */
export const QUIET = new Set(['sessions', 'cache', 'cache_locks', 'jobs', 'print_jobs'])
export const WRITES = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(\w+)/i
/** اتّصالُ الطلب: كلُّ جملةِ كتابةٍ نجحت تبدّل ختمَ المتجر، ولو أُعيدت معاملتُها أو لم تمسّ صفًّا — كما يسمعها Laravel */
class Heard extends Books {
  constructor(client: PoolClient, private owner: Ctx) {
    super(client, owner.locale, () => {})
  }
  override async exec(sql: string, values: any[] = []) {
    const out = await super.exec(sql, values)
    const table = WRITES.exec(sql)?.[1]
    if (table && !QUIET.has(table)) this.owner.wrote = true
    return out
  }
}
type Action = (a: Api) => Promise<Reply>
/** لغةُ الطلب الجاري — لرسالةٍ تُقال من غير أن يحمل كلُّ مُنادٍ (وC7 منهم) مترجمَه */
const speaking = new AsyncLocalStorage<Api['t']>()
/** يفتح للطلب اتّصالًا واحدًا، ويترجم ما يُرمى خارج try المتحكّم. لا يُنادى في داخله قارئٌ يأخذ من المجمّع (C2/C8)؛ يثبته التشغيلُ بـABAAD_DB_POOL=1 */
export async function inside<T>(c: Ctx, request: LaravelRequest, work: (a: Api) => Promise<T>): Promise<T> {
  const client = await db.connect()
  // قواعدُ exists/unique تسأل من هذا الاتّصال نفسِه: طلبٌ يحجز اتّصالًا وينتظر آخر من المجمّع (سعتُه 4) يعلّق الخادمَ عند أربعة طلباتٍ معًا
  const { opt } = request, pool = opt.db
  opt.db = client
  try {
    const log: Api['log'] = (what, text, subjectId, subjectType) => logActivity(client, c, what, text, { subjectId, subjectType })
    return await speaking.run(c.t, () => work({ c, x: new Heard(client, c), bid: c.bid, request, t: c.t, log }))
  } finally {
    opt.db = pool
    client.release()
  }
}
export const action =
  (work: Action): Handler =>
  async (c, request) => {
    try {
      return await released(() => inside(c, request, work))
    } catch (e) {
      if (e instanceof Missing) throw new Abort(404, e.message)
      if (e instanceof Invalid) throw ValidationException.withMessages({ [e.field]: e.message }, c.locale)
      // ‎ClosedPeriod::render‎
      if (e instanceof ClosedPeriod) {
        if (request.expectsJson()) return { json: { message: e.message, errors: { period: [e.message] } }, status: 422 }
        return { back: true, errors: { period: e.message }, input: false, toast: { msg: e.message, type: 'danger' } }
      }
      throw e
    }
  }
/** ‎App\Support\Refusal‎ — خطأُ القاعدة يُقيَّد في السجلّ ويُقال لصاحبه «أعد المحاولة»، لا نصُّه */
const FAILED = 'تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.'
export const isDatabase = (e: unknown): boolean => /^[0-9A-Z]{5}$/.test(String((e as any)?.code))
export function failed(e: unknown, t: (key: string) => string = speaking.getStore() ?? ((key) => key)): string {
  console.error('report()', e)
  return t(FAILED)
}
/** رسالةُ ما يلتقطه ‎catch (RuntimeException)‎ في Laravel، أو null لما لا يلتقطه. و‎abort()‎ منه: HttpException فرسالتُها (الفارغةُ غالبًا) تحت الحقل */
export const refusal = (e: unknown): string | null =>
  isDatabase(e) ? failed(e) : e instanceof Refused || e instanceof LedgerRefused || e instanceof Abort ? (e as Error).message : null
/** ‎try { … } catch (RuntimeException $e) { return back()->withErrors([$field => $e->getMessage()]) }‎ */
export async function guarded(field: string, work: () => Promise<Reply>): Promise<Reply> {
  try {
    return await work()
  } catch (e) {
    const message = refusal(e)
    if (message === null) throw e
    return { back: true, errors: { [field]: message }, input: false }
  }
}

/** ‎(string) $request->query($key)‎ — والمصفوفةُ لا نصَّ لها (Laravel يسقط بخطأ خادم) */
export function text(r: LaravelRequest, k: string): string {
  const v = r.input(k)
  if (isArr(v)) throw new Error('Array to string conversion')
  return v === null || v === false ? '' : v === true ? '1' : String(v)
}
/** ‎$request->only(...)‎ — الغائبُ يسقط والفارغُ null؛ ولا شيءَ منها مصفوفةٌ فارغة */
export function only(r: LaravelRequest, ...keys: string[]): Row | [] {
  const all = toJs(r.all) as Row
  const kept = Object.fromEntries(keys.filter((k) => !Array.isArray(all) && Object.hasOwn(all, k)).map((k) => [k, all[k]]))
  return Object.keys(kept).length ? kept : []
}
/** ‎$request->integer($key)‎ */
export const integer = (r: LaravelRequest, k: string): number => { const v = r.input(k); return isArr(v) ? (v.size ? 1 : 0) : v === true ? 1 : phpInt(v) }
/** ‎Carbon::parse($v)->toDateString()‎ لما أجازته قاعدةُ `date` */
export function dateOf(v: unknown): string {
  const at = carbonParse(String(v))
  if (!at) throw new Error(`Could not parse '${v}'`)
  return formatTime(at, 'Y-m-d')
}
/** ‎(float)‎ أو null كما هي */
export const maybe = (v: unknown): number | null => (v === null || v === undefined ? null : num(v))

/** ‎Search::words(Search::term())‎ */
export const words = (r: LaravelRequest, k = 'q'): string[] => {
  return wordsOf(phpTrim(text(r, k).replaceAll('%', '')))
}
/** ‎->paginate($per)->withQueryString()‎ — `from` من «from» إلى آخر الشروط */
const flat = (k: string, v: unknown): [string, string | null][] =>
  v !== null && typeof v === 'object' ? Object.entries(v).flatMap(([i, x]) => flat(`${k}[${i}]`, x)) : [[k, v === null ? null : String(v)]]
export async function paginate(a: Api, select: string, from: string, order: string, values: unknown[], per: number): Promise<{ rows: Row[]; meta: Meta }> {
  const total = Number((await a.x.one(`select count(*) as n ${from}`, values))!.n)
  const asked = a.request.input('page')
  const page = resolvePage(asked === null || isArr(asked) ? undefined : String(asked))
  const rows = total ? await a.x.q(`select ${select} ${from} order by ${order} limit ${per} offset ${BigInt(page - 1) * BigInt(per)}`, values) : []
  const query = toJs(a.request.all) as Row
  // ‎http_build_query‎: قائمةٌ في العنوان تعود عناصرَ ‎k[0]=…‎، وعنصرُها الفارغ يسقط
  const pairs = Array.isArray(query) ? [] : Object.entries(query).flatMap(([k, v]) => flat(k, v))
  const { http } = a.c
  const path = `${http.request.protocol()}://${http.request.host()}${http.request.url(false).split('?')[0]}`
  return { rows, meta: paginateMeta(total, per, page, rows.length, path, pairs) }
}
/** ‎redirect()->route()->with('toast')‎ والعودةُ بنجاح */
export const done = (msg: string): Reply => ({ back: true, toast: { msg, type: 'success' } })
export const goTo = (to: string, msg: string): Reply => ({ to, toast: { msg, type: 'success' } })

/** ‎DocumentSequence::next‎ — الأكبرُ عددًا لا الأحدثُ صفًّا، تحت قفل المتجر */
export async function nextNumber(x: Books, bid: number, table: string, prefix: string, pad = 6): Promise<string> {
  await x.q('select id from businesses where id = $1 for update', [bid])
  const rows = await x.q(`select number from ${table} where business_id = $1 and number like $2`, [bid, prefix + '%'])
  // لا أرقامَ أصلًا: ‎(int) null‎ صفر
  const highest = rows.length ? Math.max(...rows.map((r) => phpInt(String(r.number).slice(prefix.length)))) : 0
  return prefix + String(highest + 1).padStart(pad, '0')
}
