import * as core from './core.js'
import * as Lib from './lib.js'
import { enqueue, QueueJob, X } from './ext.js'
import { ctx } from './ctx.js'
import { viteTags } from '../vite.js'
import { classOf, dyn, Model, noteMethod, observe, on, register as reg } from './eloquent.js'
/** نداءُ دالّةٍ على كائن: يسجّل اسمها أوّلًا (Laravel يستنبط مفتاح belongsTo من اسم الدالّة) */
const call = (x: any, n: string, a: any[] = [], ns = false) => {
  noteMethod(x instanceof core.Optional ? x.v : x, n)
  return core.call(x, n, a, ns)
}
/** statics الأصناف والدوالّ تموت في PHP مع الطلب؛ هنا في سياقه — وإلّا تسرّب متجرٌ إلى متجر */
const bag = (k: any, init: () => any): any => {
  const m = ctx().memo!
  if (!m.has(k)) m.set(k, init())
  return m.get(k)
}
const fields = (c: any) => bag(c, () => ({}))
const sget = (c: any, k: string, init: () => any) => {
  const f = fields(c)
  return k in f ? f[k] : (f[k] = init())
}
const sset = (c: any, k: string, v: any) => void (fields(c)[k] = v)
/** ‎app(X::class)‎ — ومنها Vite: وسومُ ما بُني */
const app = (x: any = null, p: any = null): any => (x === 'Illuminate\\Foundation\\Vite' ? viteTags : Lib.app(x, p))
/** ‎Job::dispatch(…)->onQueue(…)‎ */
const dispatch = async (job: any, chain: [string, any[]][] = []) => { for (const [n, a] of chain) job[n](...a); return enqueue(job) }
export const R = { ...core, dyn, classOf, bag, sget, sset, call, Model, register: reg, on, observe, dispatch, Job: QueueJob }
export const F = { ...Lib, ...X, app } as unknown as Record<string, (...a: any[]) => any>
export { Builder, DB, EloquentCollection, Model } from './eloquent.js'
export { Collection } from './collection.js'
export { Carbon, CarbonImmutable } from './carbon.js'
export {
  Arr,
  Attribute,
  Auth,
  BigInteger, Collator, DomainException, HttpException, MessageSelector, PDO, ZipArchive,
  Crypt,
  Exception,
  File,
  HtmlString,
  InvalidArgumentException,
  Js,
  Lang,
  Log,
  LogicException,
  NotFoundHttpException,
  PhpWeakMap,
  Response,
  Route,
  RuntimeException,
  Schema,
  Storage,
  Str,
  URL,
  View,
  RequestFacade,
} from './facades.js'
export { StdClass } from './core.js'
export { Req } from './request.js'
export { Bus, Cache, Cookie, CookieJar, Http, Inertia, Mail, RateLimiter, Rule, UploadedFile, ValidationException, Validator } from './ext.js'
