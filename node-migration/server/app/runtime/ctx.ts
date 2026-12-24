/** C15 — سياقُ الرسم: ما هو في Laravel حالةٌ عامّة (اللغة، القارئ، الطلب، القاعدة، الآن) لكلّ طلبٍ على حدة */
import { Unsupported } from './core.js'
import { AsyncLocalStorage } from 'node:async_hooks'
import type { Pool, PoolClient } from 'pg'

export type Ctx = {
  db: Pick<Pool | PoolClient, 'query'>
  /** المعاملةُ مفتوحةٌ على db (client) — فالمتداخلةُ نقطةُ حفظ */
  tx?: boolean
  locale: string
  /** ساعة التطبيق (مسقط) ساذجةً بالميلّي ثانية؛ null = الساعة الحيّة */
  now?: number | null
  /** نموذج المستخدم الحاليّ (User) أو null */
  user?: any
  /** request() كما يقرؤه بُناة الورق */
  request?: any
  session?: Map<string, any>
  /** جذرُ الروابط: request()->root() في الويب، وAPP_URL خارجه */
  baseUrl: string
  /** app()->runningInConsole() — فروعٌ قليلة تسأل عنها */
  console?: boolean
  /** قيمٌ ثابتةٌ لعمر الطلب (statics في PHP تموت معه) */
  memo?: Map<any, any>
  /** مفاتيحُ الجلسة التي كتبها المتحكّم (‎session()->put‎) */
  put?: Set<string>
  /** الجداولُ التي كُتب فيها (LiveStamp) */
  wrote?: Set<string>
  /** ما ينتظر تثبيتَ المعاملة */
  after?: (() => any)[]
}
const als = new AsyncLocalStorage<Ctx>()
export const withCtx = <A>(c: Ctx, f: () => Promise<A>): Promise<A> =>
  als.run({ memo: new Map(), session: new Map(), ...c }, f)
export function ctx(): Ctx {
  const c = als.getStore()
  if (!c) throw new Unsupported('C15: رسمٌ بلا سياق — لُفَّه بـwithCtx')
  return c
}
/** ساعةُ ‎setTestNow‎ لهذا الطلب، أو null */
export const testNow = (): number | null => als.getStore()?.now ?? null
export const clock = (): number => ctx().now ?? Date.now() + 4 * 3600 * 1000
