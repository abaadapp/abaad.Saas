/** C6 — مكتبةُ C15 (`pdf/runtime`) وما تزيده أفعالُ القسم عليها: ‎Inertia::render‎، والتحويلُ ووميضُه، والتحقّقُ بمكتبة C1، والمرفقات، ورابطُ الدفع */
import { randomBytes } from 'node:crypto'
import * as base from '../../pdf/runtime/index.js'
import { ctx } from '../../pdf/runtime/ctx.js'
import { ValidationException as Failed } from '../../core/validation/index.js'
import { Rule as Rules } from '../../core/validation/rule.js'
import type { UploadedFile } from '../../core/validation/files.js'
import { sniffMime } from '../../core/validation/mime.js'
import { disposition } from '../../t11/gen/ascii.js'
import { storeShrunk } from '../../settings/images.js'
import { NotPorted } from '../../t3/sale.js'
import { whenReleased } from '../guided.js'
import { env } from '../../console/ctx.js'
import { acquireLock, push, releaseLock } from '../../console/laravel_queue.js'
import { PhpObject } from '../../console/php_serialize.js'
export * from '../../pdf/runtime/index.js'
export { list } from '../../pdf/runtime/core.js'
export { Response, View } from '../../pdf/runtime/facades.js'
/** استثناءاتُ App تُسأل بأصنافها: مكتبةُ C15 تسأل ‎kind‎ وحده فتقع ‎catch (AlreadySigned)‎ على ‎RuntimeException‎ */
export const R = {
  ...base.R,
  isA(x: any, name: string): boolean {
    // ما ترميه مكتبةُ C1 (‎withMessages‎): بلا هذا لا يلتقطه ‎catch (ValidationException)‎ في المولَّد فيصير ردًّا 422
    if (x instanceof Failed) return name === 'Illuminate\\Validation\\ValidationException' || name === 'Throwable' || name === 'Exception'
    if (x instanceof base.R.PhpError) for (let p: any = x.constructor; p && p !== base.R.PhpError; p = Object.getPrototypeOf(p)) if (Object.hasOwn(p, 'fqcn') && p.fqcn === name) return true
    // ‎ModelNotFoundException‎ من ‎RuntimeException‎: ‎findOrFail‎ داخل ‎try‎ يلتقطه ‎catch (RuntimeException)‎ فيصير رسالةً لا 404
    if (x instanceof base.R.PhpError && name === 'RuntimeException' && /(ModelNotFound|RecordsNotFound|MultipleRecordsFound)Exception$/.test(x.kind)) return true
    return base.R.isA(x, name)
  },
  call(x: any, name: string, args: any[] = [], nullsafe = false): any {
    if (x instanceof Failed && name === 'errors') return base.R.fromJs(x.errors)
    return base.R.call(x, name, args, nullsafe)
  },
}

// ───── الصفحة والتحويل ─────
/** ما يردّه ‎Inertia::render‎: يُرسله الباب */
export class Page {
  constructor(
    readonly component: string,
    readonly props: any
  ) {}
}
export class Inertia {
  static render(component: any, props: any): Page {
    return new Page(R.s(component), props)
  }
}
/** ‎back()‎ و‎redirect()‎: الوجهةُ (null = من حيث جاء) والوميضُ والأخطاء */
export class Redirect {
  flash: Record<string, any> = {}
  errors: Record<string, string | string[]> | null = null
  input: any = false
  cookies: Cookie[] = []
  constructor(public to: string | null = null) {}
  route(name: any, params: any = null) {
    this.to = base.F.route(name, params)
    return this
  }
  with(key: any, value: any) {
    this.flash[R.s(key)] = JSON.parse(F.json_encode(value))
    return this
  }
  withErrors(given: any) {
    this.errors = given instanceof Checked ? given.failed!.errors : (R.toJs(given) as Record<string, string>)
    return this
  }
  withInput(input: any = true) {
    this.input = input
    return this
  }
  withCookie(cookie: Cookie) {
    this.cookies.push(cookie)
    return this
  }
}
export type Cookie = { name: string; value: string; minutes: number; path: string; secure: boolean }

// ───── التحقّق ─────
/** ‎Rule::in‎ و‎Rule::exists‎ ‏بمقابلاتها عند C1 */
export const Rule = {
  in: (values: any) => Rules.in(R.vals(values)),
  notIn: (values: any) => Rules.notIn(R.vals(values)),
  exists: (table: any, column: any = undefined) => Rules.exists(R.s(table), column),
  unique: (table: any, column: any = undefined) => Rules.unique(R.s(table), column),
}
/** ما يُسأل عنه ‎Validator::make‎ بعد ‎fails()‎ */
export class Checked {
  failed: Failed | null = null
  private data: any = null
  constructor(private readonly work: () => Promise<any>) {}
  async fails(): Promise<boolean> {
    try {
      this.data = await this.work()
      return false
    } catch (e) {
      if (!(e instanceof Failed)) throw e
      this.failed = e
      return true
    }
  }
  validated() {
    return this.data
  }
  errors() {
    return { first: () => Object.values(this.failed!.errors)[0][0] }
  }
}
export const Validator = {
  make: (_data: any, rules: any, messages: any = null, attributes: any = null) => new Checked(() => ctx().request.validate(rules, messages, attributes)),
}
export const ValidationException = {
  withMessages: (messages: any) => Failed.withMessages(R.toJs(messages) as Record<string, string>, ctx().locale),
}
/** الاستثناءاتُ المسمّاةُ في App ترثه وتكتب رسالتَها بـ‎parent::__construct‎ */
export class RuntimeException extends base.RuntimeException {
  constructor(message: any = '', _code: any = 0, previous: any = null) {
    super(message, previous)
  }
  __construct(message: any) {
    this.message = R.s(message)
  }
}
export class AuthorizationException extends base.R.PhpError {
  constructor(message: any = 'This action is unauthorized.') {
    super('Illuminate\\Auth\\Access\\AuthorizationException', R.s(message))
  }
}

// ───── الملفّات ─────
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const random = (n: number): string => { let out = ''; while (out.length < n) for (const b of randomBytes(n)) if (b < 248 && out.length < n) out += ABC[b % 62]; return out }
/** ملفٌّ مرفوع كما تقرؤه شيفرةُ PHP */
export class Upload {
  static fqcn = 'Illuminate\\Http\\UploadedFile'
  constructor(readonly file: UploadedFile) {}
  getClientOriginalName() {
    return this.file.name
  }
  getClientMimeType() {
    return this.file.clientMime
  }
  getSize() {
    return this.file.size()
  }
  /** ‎hashName‎: أربعون حرفًا بامتدادٍ من المحتوى */
  store(folder: any, disk: any = 'local') {
    const extension = this.file.guessExtension(), path = `${R.s(folder).replace(/^\/+|\/+$/g, '')}/${random(40)}${extension ? '.' + extension : ''}`
    base.Storage.disk(disk).put(path, this.file.bytes())
    return path
  }
}
export const Storage = {
  ...base.Storage,
  disk: (name: any = null) => {
    const disk = base.Storage.disk(name)
    return {
      ...disk,
      /** ‎FilesystemAdapter::response‎ */
      response: (path: any, name: any = null, headers: any = null, how: any = 'inline') => {
        const bytes: Buffer = disk.get(path)!
        return new base.Response(bytes, 200, R.m(['Content-Type', sniffMime(bytes) ?? 'application/octet-stream'], ['Content-Length', String(bytes.length)], ['Content-Disposition', disposition(R.s(name ?? R.s(path).split('/').at(-1)), R.s(how))], R.spread(headers ?? R.l())))
      },
    }
  },
}
const SEND = 'App\\Jobs\\SendWhatsAppMessage'
const refuse = (message: string): never => {
  throw new RuntimeException(message)
}

const digits = (v: any): number[] => R.s(v).replace(/^v/i, '').split('.').map((x: string) => Number(x) || 0)
/** رابطُ الدفع يُنشئه links.ts؛ يُوصل من bridge.ts (استيرادٌ من هنا دائرة) */
export const wires: { link: (invoice: any) => Promise<any> } = { link: () => Promise.reject(new Error('payment_link')) }

// ───── المعاملة ─────
const waiting = new WeakMap<object, any[]>()
/**
 * ‎DB::afterCommit‎: يُنفَّذ قبيل إتمام المعاملة الخارجيّة وعلى اتّصالها، في نقطة حفظ. فما لم يُنقل (501) يُعيد الكتابةَ كلَّها ولا يترك نصفَها؛
 * وخطأٌ آخرُ فيه يُتمّ ما قبله ثمّ يُرمى، كما في Laravel.
 */
export const DB = {
  ...base.DB,
  transactionLevel: (): number => (ctx().tx ? 1 : 0),
  afterCommit(work: any): any {
    const queue = waiting.get(ctx())
    return queue ? void queue.push(work) : work()
  },
  async transaction(work: any, _attempts: any = 1): Promise<any> {
    const c = ctx(), outer = waiting.get(c)
    if (outer) {
      const held = outer.length
      try {
        return await base.DB.transaction(work)
      } catch (e) {
        outer.length = held
        throw e
      }
    }
    const queue: any[] = []
    let late: unknown = null
    waiting.set(c, queue)
    try {
      const out = await base.DB.transaction(async () => {
        const answer = await work()
        for (let i = 0; i < queue.length && !late; i++)
          await base.DB.transaction(queue[i]).catch((e: unknown) => {
            if (e instanceof NotPorted) throw e
            late = e
          })
        return answer
      })
      if (late) throw late
      return out
    } finally {
      waiting.delete(c)
    }
  },
}
export const Cache = {
  ...base.Cache,
  /** ‎DatabaseLock‎: صفُّ cache_locks نفسُه، فيمنع كلٌّ من النظامين الآخر. ‎block‎ ينتظر ربعَ ثانيةٍ بعد ربع ثمّ يرمي */
  lock(key: any, seconds: any) {
    const name = R.s(key)
    let owner: string | null = null
    return {
      async block(wait: any): Promise<boolean> {
        for (const until = Date.now() + Number(wait) * 1000; ; await new Promise((r) => setTimeout(r, 250))) {
          if ((owner = await acquireLock(ctx().db as any, name, Number(seconds))) !== null) return true
          if (Date.now() + 250 >= until) throw new base.R.PhpError('Illuminate\\Contracts\\Cache\\LockTimeoutException', '')
        }
      },
      release: async (): Promise<void> => void (owner !== null && (await releaseLock(ctx().db as any, name, owner))),
    }
  },
}
export const F = {
  ...base.F,
  /** العمقُ (ثالثُ المعاملات) لا يُبلغ */
  json_encode: (x: any, flags: any = 0, _depth: any = 512): any => base.F.json_encode(x, flags),
  csrf_field: (): string => `<input type="hidden" name="_token" value="${base.F.e(ctx().session?.get('_token') ?? '')}" autocomplete="off">`,
  /** ‎Arr::get‎: ما أُرسل فارغًا (null) يبقى null ولا يعود إلى البديل */
  old(key: any, fallback: any = null): any {
    let at: any = ctx().session?.get('_old_input') ?? null
    for (const part of R.s(key).split('.')) {
      if (!(at instanceof R.PArr) || !at.has(part)) return fallback
      at = at.get(part)
    }
    return at
  },
  /** ‎session()->flash()‎ يُحمل مع الردّ */
  session: (key: any = null, fallback: any = null): any =>
    key === null ? { ...base.F.session(), flash: (name: any, value: any) => void ((ctx().request.flashed ??= {})[R.s(name)] = value) } : base.F.session(key, fallback),
  /** معاملٌ بالمرجع: المصفوفةُ التي مرّرها المنادي تُملأ هي نفسُها */
  refill: (given: any) => (...entries: [any, any][]) => {
    if (!(given instanceof R.PArr)) return R.m(...entries)
    for (const [k, v] of entries) given.set(k, v)
    return given
  },
  back: () => new Redirect(),
  redirect: (to: any = null) => new Redirect(to === null ? null : R.s(to)),
  cookie: (name: any, value: any, minutes: any, path: any, _domain: any, secure: any, ..._more: any[]): Cookie => ({ name: R.s(name), value: R.s(value), minutes: Number(minutes), path: R.s(path), secure: R.t(secure) }),
  /** لأرقام الإصدارات وحدها (‎v22.0‎) — وهي كلُّ ما يُسأل عنه */
  version_compare(a: any, b: any, op: any): boolean {
    const [x, y] = [digits(a), digits(b)]
    let d = 0
    for (let i = 0; i < Math.max(x.length, y.length) && d === 0; i++) d = Math.sign((x[i] ?? 0) - (y[i] ?? 0))
    const answers: Record<string, boolean> = { '>=': d >= 0, '>': d > 0, '<=': d <= 0, '<': d < 0, '==': d === 0 }
    return answers[R.s(op)]
  },
  /** ‎PlatformDocuments::decodeSignature‎ */
  signature_bytes(given: any): Buffer {
    const why = base.F.__('أضف توقيعك.'), text = R.s(given), prefix = 'data:image/png;base64,'
    const coded = text.startsWith(prefix) ? text.slice(prefix.length).replace(/[ \t\r\n]/g, '') : refuse(why)
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(coded) || (coded.includes('=') && coded.length % 4)) refuse(why)
    const png = Buffer.from(coded, 'base64')
    if (png.length < 100 || png.length > 400_000 || png.subarray(0, 8).toString('latin1') !== '\x89PNG\r\n\x1a\n') refuse(why)
    const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)] // IHDR — ما يقرؤه getimagesize من PNG
    if (width < 50 || height < 20 || width > 4000 || height > 2000) refuse(why)
    return png
  },
  /** ‎StoreImageUpload::storeShrunk‎ من نقل C4 */
  store_image: (file: Upload, folder: any, side: any): Promise<string> => storeShrunk(file.file, R.s(folder), R.int(side)),
  payment_link: (invoice: any) => wires.link(invoice),
  /** ‎report()‎ في ‎catch‎ يبتلع: وما لم يُنقل لا يُبتلع، وإلّا قيل «تمّ» وقد نقص الأثر */
  report(e: any): void {
    if (e instanceof NotPorted) throw e
    console.error('report()', e)
  },
  /** ‎SendWhatsAppMessage::dispatch()->onQueue()‎: صفٌّ في jobs على اتّصال المعاملة نفسِه — يُثبَّت معها أو لا يكون (‎afterCommit‎)، وعاملُ الطابور (C16) يرسل. لا إرسالَ من هنا */
  async whatsapp_dispatch(id: any, queue: any): Promise<null> {
    if (env('QUEUE_CONNECTION', 'database') !== 'database') throw new NotPorted('SendWhatsAppMessage على طابورٍ غير database')
    const messageId = Number(id), name = R.s(queue)
    await push(ctx().db as any, { name: SEND, tries: 3, backoff: [60, 300, 900], timeout: null, queue: name, command: new PhpObject(SEND, [['messageId', messageId], ['queue', name], ['afterCommit', true]]) })
    return null
  },
  /** بعد التثبيت وتحرير الاتّصال (guided.ts) */
  whatsapp_order: (invoice: any): Promise<void> => whenReleased(Number(invoice), ctx().locale),
}

/** ‎BigInteger::toInt‎: ما يفيض عن 64 بتًّا استثناءٌ (من ‎RuntimeException‎) لا عددٌ مبتور */
const { toInt } = base.BigInteger.prototype
base.BigInteger.prototype.toInt = function (this: any) {
  if (this.n !== BigInt.asIntN(64, this.n)) throw new RuntimeException(`${this.n} is out of range [-9223372036854775808, 9223372036854775807] and cannot be represented as an integer.`)
  return toInt.call(this)
}

// ───── ما تطلبه هذه الأفعالُ من المجموعات والنماذج ولم تحتجه الأوراق ─────
Object.assign(base.Collection.prototype, {
  /** ‎Collection::countBy()‎ بلا دالّة: قيمةٌ ← عددُها */
  countBy(this: any) {
    const out = new base.R.PArr()
    for (const v of this.all().vals()) out.set(v, (out.get(v) ?? 0) + 1)
    return new base.Collection(out)
  },
})
Object.assign(base.Model.prototype, {
  /** لا نطاقَ عامًّا على مصادر القيود */
  newQueryWithoutScopes(this: any) {
    return this.newQuery()
  },
  /** ‎Model::increment‎: زيادةٌ في القاعدة نفسِها لا كتابةُ ما قُرئ؛ ولا حدثَ ‎saved‎ */
  async increment(this: any, column: any, amount: any = 1): Promise<number> {
    const name = R.s(column), by = Number(amount), { meta } = this.constructor, stamp = base.Carbon.now().toDateTimeString()
    if (!/^\w+$/.test(name) || !Number.isFinite(by)) throw new Error('increment: عمودٌ أو قدرٌ غير صالح')
    const { rowCount } = await (ctx().db as any).query({ text: `update "${meta.table}" set "${name}" = "${name}" + $1${meta.timestamps ? ', "updated_at" = $3' : ''} where "${meta.key}" = $2`, values: [by, this.getKey(), ...(meta.timestamps ? [stamp] : [])] })
    this.attributes[name] = this.original[name] = Number(this.attributes[name] ?? 0) + by
    return rowCount
  },
  decrement(this: any, column: any, amount: any = 1): Promise<number> {
    return this.increment(column, -Number(amount))
  },
})
/** ‎Builder::fromRaw‎ */
Object.assign(base.Builder.prototype, {
  fromRaw(this: any, sql: any) {
    return this.from(base.DB.raw(sql))
  },
})
Object.assign(base.Response.prototype, {
  withCookie(this: any, cookie: Cookie) {
    ;(this.cookies ??= []).push(cookie)
    return this
  },
})
/** ‎$errors‎ في القوالب */
export class ErrorBag {
  constructor(private readonly messages: Record<string, string[]>) {}
  getBag() {
    return this
  }
  any() {
    return Object.keys(this.messages).length > 0
  }
  has(field: any) {
    return Object.hasOwn(this.messages, R.s(field))
  }
  first(field: any = null) {
    return (field === null ? Object.values(this.messages)[0] : this.messages[R.s(field)])?.[0] ?? ''
  }
}
