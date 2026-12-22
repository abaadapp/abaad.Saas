/**
 * T5B — عدّةٌ مشتركة لأبواب كتابة المخزون والمنتج: الدخول (الحرّاس + صلاحيّة الفعل + الجلسة)، التحقّق بقوالب Laravel،
 * الوميض والتحويل، المعاملة، StockLosses (القيد + صفّ المصروف) وسجلّ النشاط.
 * ما لا يُنقل يُردّ 501 بلا كتابة (NotPorted) ولا يُخمَّن.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { HttpContext } from '@adonisjs/core/http'
import type { PoolClient } from 'pg'
import { db, K, laravelBase, pocRoot } from '../t4/env.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from '../controllers/t4_controller.js'
import { may } from '../t4/permissions.js'
import { prepare, T5C } from '../t5/validate.js'
import { round3, float14 } from '../t3/money.js'
import { ClosedPeriod, NotPorted, post, Refused, STAMP } from '../t3/sale.js'
import { setLocale } from '../t3d/period.js'

export const C = JSON.parse(readFileSync(resolve(pocRoot, 't5b/data/constants.json'), 'utf8'))
export { ClosedPeriod, NotPorted, Refused, STAMP }
export type Q = PoolClient

/** رفضٌ يعود إلى النموذج بأخطاء (back()->withErrors) */
export class Bad extends Error { constructor(public messages: Record<string, string[]>, public generic = false) { super('validation') } }
/** رفضٌ برسالة على حقلٍ واحد (RuntimeException أو ValidationException::withMessages) */
export const one = (key: string, msg: string) => new Bad({ [key]: [msg] })

const fill = (t: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, String(v)), t)
export { fill }

export const notPorted = (ctx: HttpContext, why: string) => ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(why)).send('T5B: not ported — ' + why)

function expectsJson(ctx: HttpContext): boolean {
  const accept = (ctx.request.header('accept') ?? '').split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const any = accept === '' || accept === '*/*' || accept === '*'
  return /[\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)
}

export type Entry = {
  user: any; session: Record<string, any>; sid: string | null; bid: number; locale: 'ar' | 'en'; M: Record<string, string>
  body: Record<string, any>; raw: Record<string, any>
  back: () => any; closed: (msg: string) => Promise<any>; to: (path: string) => any; fail: (b: Bad) => Promise<any>; toast: (msg: string, type: string, extra?: Record<string, any>) => Promise<void>
  log: (action: string, description: string, subjectId?: number | null, subjectType?: string | null) => Promise<void>
}

/** حرّاس المجموعة → صلاحيّة الفعل (may:) → جلسة الدعم 501 → عملاء JSON 501. يردّ {stop} أو سياق الطلب */
export async function enter(ctx: HttpContext, routeName: string, mayAction: string | null = null): Promise<{ stop: any } | Entry> {
  const g: any = await guard(ctx, routeName, true)
  if ('stop' in g) return { stop: g.stop }
  const { user, session, sid } = g
  if (Object.hasOwn(session, 'impersonator_id')) return { stop: notPorted(ctx, 'support session') }
  const locale = (await localeFor(user, session)) === 'en' ? 'en' : 'ar'
  const M = C.MESSAGES[locale]
  if (mayAction && !may(user, mayAction)) return { stop: ctx.response.abort(M.no_permission, 403) }
  if (expectsJson(ctx)) return { stop: notPorted(ctx, 'JSON client (Accept: application/json) — validation answers differ') }
  const raw = ctx.request.all() as Record<string, any>
  const body = prepare(raw)
  const method = ctx.request.method()
  const status = method === 'POST' ? 302 : 303 // Inertia يحوّل 302 إلى 303 لـPUT/PATCH/DELETE
  const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
  const imp = null
  void imp
  const e: Entry = {
    user, session, sid, bid: Number(user.business_id), locale, M, body, raw,
    back: () => ctx.response.redirect().status(status).toPath(back),
    // ClosedPeriod::render — back()->withErrors(['period'=>…])->with('toast',[… 'danger'])
    closed: async (msg: string) => {
      if (sid) await flash(sid, { errors: { default: { format: ':message', messages: { period: [msg] } } }, _old_input: raw, toast: { msg, type: 'danger' } })
      return ctx.response.redirect().status(status).toPath(back)
    },
    to: (path: string) => ctx.response.redirect().status(status).toPath(laravelBase + path),
    fail: async (b: Bad) => {
      if (sid) await flash(sid, { errors: { default: { format: ':message', messages: b.messages } }, _old_input: raw })
      if (b.generic) ctx.response.header('X-T3-Generic', '1')
      return ctx.response.redirect().status(status).toPath(back)
    },
    toast: async (msg, type, extra = {}) => { if (sid) await flash(sid, { toast: { msg, type, ...extra } }) },
    log: async (action, description, subjectId = null, subjectType = null) => {
      const icon: Record<string, string> = { created: 'plus-circle', updated: 'pencil', deleted: 'trash-2' }
      const color: Record<string, string> = { created: 'success', updated: 'info', deleted: 'danger' }
      await db.query(
        `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
         values ($1,$2,$3,null,null,$4,$5,$6,$7,$8,$9,$10,${STAMP},${STAMP})`,
        [user.business_id, user.id, user.name, action, subjectType, subjectId, [...description].slice(0, 255).join(''), icon[action] ?? 'activity', color[action] ?? 'primary', ctx.request.ip()])
    },
  }
  return e
}

/** معاملةٌ واحدة؛ يُضبط لغة رفض الفترة المقفلة على الاتّصال */
export async function tx<T>(locale: string, work: (c: Q) => Promise<T>): Promise<T> {
  const c = await db.connect()
  setLocale(c, locale)
  try {
    await c.query('begin')
    try {
      const out = await work(c)
      await c.query('commit')
      return out
    } catch (e) { await c.query('rollback'); throw e }
  } finally { c.release() }
}

// ═══ التحقّق ═══
const len = (v: string) => [...v].length
const isInt = (v: any) => typeof v === 'number' ? Number.isInteger(v) : typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(0|[1-9]\d*)[ \t\n\r\v\f]*$/.test(v)
const isNumeric = (v: any) => typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v)
const isDay = (v: any) => { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const [y, m, d] = v.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d }
const phpStr = (v: any) => (v === null || v === undefined ? '' : v === true ? '1' : v === false ? '' : String(v))

/** in_array غير الصارم في PHP بين نصّين: نصّان رقميّان يُقارَنان عدديًّا ('00' == '0') وإلّا نصًّا */
const numLike = (v: string) => /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v)
const looseEq = (a: string, b: string) => (numLike(a) && numLike(b) ? Number(a) === Number(b) : a === b)

export type Spec = Record<string, string[]>
/**
 * قواعد Laravel بترتيبها: required nullable string integer numeric boolean in:… not_in:… min max date + (exists|unique|array تُحسب خارجًا وتُمرَّر مسبقًا في `ext`).
 * `custom` = «الحقل.القاعدة» → نصّ يستبدل القالب (كما في $messages). `ext[field]` = قائمة قواعد خارجيّة فاشلة (['exists']) بالترتيب بعد القواعد العاديّة.
 */
export function rules(input: Record<string, any>, spec: Spec, locale: 'ar' | 'en', custom: Record<string, string> = {}, ext: Record<string, string[]> = {}): Record<string, string[]> {
  const tpl = T5C.VALIDATION[locale]; const mine = C.MESSAGES[locale]
  const out: Record<string, string[]> = {}
  for (const [field, list] of Object.entries(spec)) {
    const present = Object.hasOwn(input, field)
    const value = present ? input[field] : undefined
    const nullable = list.includes('nullable')
    const numericType = list.includes('numeric') || list.includes('integer')
    const wild = field.replace(/\.[^.]+$/, '.*')
    const label = mine.attributes?.[field] ?? tpl.attributes?.[field] ?? tpl.attributes?.[wild] ?? mine.attributes?.[wild] ?? field.replaceAll('_', ' ')
    const say = (rule: string, tplKey: string, extra: Record<string, string | number> = {}) => {
      const t: string = custom[`${field}.${rule}`] ?? tpl[tplKey] ?? mine['v_' + tplKey]
      ;(out[field] ??= []).push(fill(t, { attribute: label, ...extra }))
    }
    const size = () => (numericType && isNumeric(value) ? Number(value) : len(phpStr(value)))
    let stop = false
    const sometimes = list.includes('sometimes')
    if (sometimes && !present) continue
    for (const rule of list) {
      if (stop) break
      const [name, param] = rule.split(':')
      if (name === 'nullable' || name === 'sometimes') continue
      const implicit = name === 'required'
      if (typeof value === 'string' && value.trim() === '') { if (!implicit) continue } else if (!present && !implicit) continue
      if (nullable && value === null) continue
      switch (name) {
        case 'required': if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0) || (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)) { say('required', 'required'); stop = true } continue
        case 'string': if (typeof value !== 'string') say('string', 'string'); continue
        case 'numeric': if (!isNumeric(value)) say('numeric', 'numeric'); continue
        case 'integer': if (!isInt(value)) say('integer', 'integer'); continue
        case 'boolean': if (![true, false, 0, 1, '0', '1'].includes(value)) say('boolean', 'boolean'); continue
        case 'array': if (value === null || typeof value !== 'object') say('array', 'array'); continue
        case 'in': if (!param.split(',').some((x) => looseEq(phpStr(value), x))) say('in', 'in'); continue
        case 'not_in': if (param.split(',').some((x) => looseEq(phpStr(value), x))) say('not_in', 'not_in'); continue
        case 'min': if (!(size() >= Number(param))) say('min', numericType ? 'min.numeric' : 'min.string', { min: param }); continue
        case 'max': if (!(size() <= Number(param))) say('max', numericType ? 'max.numeric' : 'max.string', { max: param }); continue
        case 'date':
          if (!isDay(value)) {
            if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) throw new NotPorted(`date format of ${field}`)
            say('date', 'date')
          }
          continue
        case 'ext': for (const k of ext[field] ?? []) say(k, k); continue
        default: throw new Error('قاعدة غير منقولة: ' + rule)
      }
    }
  }
  return out
}

/** الوقت الحاليّ بتوقيت التطبيق: «YYYY-MM-DD HH:MM:SS» (Carbon::now()) */
export async function nowStamp(c: Pick<Q, 'query'>): Promise<string> {
  return (await c.query(`select to_char(date_trunc('second', now() at time zone '${K.APP_TZ}'), 'YYYY-MM-DD HH24:MI:SS') t`)).rows[0].t
}

/**
 * StockLosses::record — قيدٌ (فاقد: مدين other_expenses دائن inventory | زيادة: مدين inventory دائن cogs) ثمّ صفّ مصروفٍ للفاقد فقط.
 * `at` ختمٌ بالثانية (Carbon)؛ المصدر sourceable = {type,id} أو null.
 */
export async function recordLoss(c: Q, o: {
  bid: number; value: number; loss: boolean; description: string; at: string; branchId: number | null; userId: number | null; employee: string | null
  expenseType: string; sourceable: { type: string; id: number } | null
}): Promise<void> {
  const value = round3(o.value)
  if (value <= 0) return
  const lines = o.loss
    ? [{ account: 'other_expenses', debit: value }, { account: 'inventory', credit: value }]
    : [{ account: 'inventory', debit: value }, { account: 'cogs', credit: value }]
  await post(c, o.bid, o.description, lines, o.at, C.LOSS_SOURCE, o.branchId, o.userId, o.sourceable?.id ?? null, o.sourceable?.type ?? null)
  if (!o.loss) return
  const ref = 'SHR-' + o.at.replace(/[-: ]/g, '') + '-' + (100 + Math.floor(Math.random() * 900))
  await c.query(
    `insert into expenses (business_id, branch_id, reference, type, description, amount, method, employee_name, spent_at, updated_at, created_at)
     values ($1,$2,$3,$4,$5,$6::numeric,$7,$8,$9::timestamp::date,${STAMP},${STAMP})`,
    [o.bid, o.branchId, ref, o.expenseType, o.description, float14(value), C.LOSS_METHOD, o.employee, o.at])
}

/** BranchStock::bookOf */
export async function bookOf(c: Q, bid: number, productId: number, branchId: number): Promise<number> {
  const { books } = await import('../t5/stock.js')
  return Number((await books(c, bid))[productId]?.[branchId] ?? 0)
}
