/**
 * C1 — طلبُ Laravel في AdonisJS: المدخل كما يراه المتحكّم هناك، و‎`$request->validate()`‎ بجوابه نفسه عند الفشل:
 *   عميل JSON ⇒ 422 ‎{"message","errors"}‎؛ وغيره (HTML وInertia) ⇒ تحويلٌ إلى الصفحة السابقة وفي الجلسة الأخطاءُ والمدخلُ السابق بلا كلمات السرّ والملفّات.
 * الاستعمال في docs/VALIDATION-HOWTO.md.
 */
import type { HttpContext } from '@adonisjs/core/http'
import * as Arr from './arr.js'
import type { DbClient } from './database.js'
import { UploadedFile } from './files.js'
import { boundaryOf, parseMultipart } from './multipart.js'
import { takenBody } from '../spoofed_method.js'
import { parseStr, requestAll } from './normalise.js'
import { PhpArray, fromJs, isArr, jsonDecode, jsonEncode, str, trim, type PhpValue } from './php.js'
import type { Rules } from './rule.js'
import type { RuleSet } from './rule_set.js'
import { ValidationException, Validator, type Messages } from './validator.js'

/** ‎KeepSecretsOutOfTheSession::FIELDS‎ — لا يُكتب في الجلسة بأيّ عمق: كلماتُ المرور، ورمزا استعادتها، ومفتاحُ Google، ومفاتيحُ Paymob، ورمزُ واتساب وسرُّ تطبيقه */
const DONT_FLASH = ['password', 'password_confirmation', 'current_password', 'login_password', 'token', 'challenge', 'google_api_key', 'secret_key', 'hmac_secret', 'api_key', 'access_token', 'app_secret', 'pin']
/** php.ini: «2M» ⇒ بايتات */
const bytes = (v: string | undefined, dflt: number) => {
  const m = /^\s*(\d+)\s*([kmg])?/i.exec(v ?? '')
  return m ? Number(m[1]) * 1024 ** ' kmg'.indexOf((m[2] ?? ' ').toLowerCase()) : dflt
}

export type Session = { sid: string | null; data: Record<string, any> }
export type LaravelOptions = {
  locale: string
  db: DbClient
  session?: Session
  /** جذر Laravel (url('/')) — إليه يعود من لا صفحةَ سابقة له */
  base?: string
  currentPassword?: (plain: string) => boolean | Promise<boolean>
}
/** Request::expectsJson(): XHR يقبل كلّ شيء، أو طلبٌ أوّلُ ما يقبله JSON */
export function expectsJson(header: (name: string) => string | undefined): boolean {
  // AcceptHeader: الأعلى جودةً أوّلًا، وعند التساوي بترتيب الورود
  const items = (header('accept') ?? '')
    .split(',')
    .map((s, i) => {
      const [t, ...p] = s.split(';').map((x) => x.trim())
      const q = p.find((x) => /^q=/i.test(x))
      return { t, q: q ? Number(q.slice(2)) || 0 : 1, i }
    })
    .filter((x) => x.t !== '')
    .sort((a, b) => b.q - a.q || a.i - b.i)
  const first = items[0]?.t
  const ajax = header('x-requested-with') === 'XMLHttpRequest'
  if (
    ajax &&
    header('x-pjax') !== 'true' &&
    (first === undefined || first === '*/*' || first === '*')
  )
    return true
  return first !== undefined && /[/+]json/i.test(first)
}
/** url()->to($path) لما يأتي في Referer */
const urlTo = (base: string, path: string) =>
  /^(#|\/\/|https?:\/\/|(mailto|tel|sms):)/.test(path) ||
  /^[a-z][a-z0-9+.-]*:\/\/[^\s/?#]+/i.test(path)
    ? path
    : `${base.replace(/\/+$/, '')}/${path.replace(/^\/+|\/+$/g, '')}`.replace(/\/$/, '')
const html = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')

export class LaravelRequest {
  /** المدخل بعد كلّ وسائط Laravel (`$request->all()`) */
  private constructor(
    private readonly ctx: HttpContext,
    readonly all: PhpArray,
    readonly opt: LaravelOptions
  ) {}

  static async from(ctx: HttpContext, opt: LaravelOptions): Promise<LaravelRequest> {
    const req = ctx.request.request
    const type = ctx.request.header('content-type') ?? ''
    const url = req.url ?? ''
    const q = url.indexOf('?')
    const query = parseStr(q < 0 ? '' : url.slice(q + 1))
    let body = new PhpArray()
    let files = new PhpArray()
    const json = /[/+]json/i.test(type)
    if (/^multipart\/form-data/i.test(type)) {
      const ready = takenBody(ctx)
      if (!ready && (req.readableEnded || req.readableDidRead))
        throw new Error(
          `LaravelRequest: جسمُ multipart قُرئ قبل هذا المسار — أضف نمطه إلى multipart.processManually في config/bodyparser.ts`
        )
      const chunks: Buffer[] = ready ? [ready] : []
      if (!ready) for await (const c of req) chunks.push(c as Buffer)
      const b = boundaryOf(type)
      if (b)
        ({ fields: body, files } = parseMultipart(Buffer.concat(chunks), b, {
          maxFile: bytes(process.env.T5_PHP_UPLOAD_MAX_FILESIZE, 2 * 1024 * 1024),
          maxFiles: 20,
        }))
    } else if (json) {
      let v: PhpValue
      try {
        v = jsonDecode(ctx.request.raw() || '[]')
      } catch {
        v = null
      }
      body = isArr(v) ? v : v === null ? new PhpArray() : PhpArray.list([v]) // (array) json_decode(…)
    } else if (/^application\/x-www-form-urlencoded/i.test(type))
      body = parseStr(ctx.request.raw() ?? '')
    return new LaravelRequest(
      ctx,
      requestAll({ method: ctx.request.method(), json, query, body, files }),
      opt
    )
  }

  input(key: string, dflt: PhpValue = null): PhpValue {
    return Arr.get(this.all, key, dflt) as PhpValue
  }
  /** ‎$request->filled()‎: موجودٌ وليس نصًّا فارغًا (ولا null) */
  filled(key: string): boolean {
    const v = this.input(key)
    return v !== null && !(typeof v === 'string' && trim(v) === '')
  }
  /** ‎$request->boolean()‎: ‎1 true on yes‎ */
  boolean(key: string): boolean {
    const v = this.input(key)
    return (
      v !== null &&
      !isArr(v) &&
      !(v instanceof UploadedFile) &&
      /^(1|true|on|yes)$/i.test(trim(str(v)))
    )
  }
  file(key: string): UploadedFile | null {
    const v = this.input(key)
    return v instanceof UploadedFile ? v : null
  }

  /** ‎$request->validate($rules, $messages, $attributes)‎ — البيانات المصادَق عليها، أو ValidationException يُردّ بـinvalid() */
  async validate(
    rules: Rules,
    messages: Messages = {},
    attributes: Messages = {}
  ): Promise<Record<string, any>> {
    return this.validator(rules, messages, attributes).validate()
  }
  /** التحقّق بمجموعةٍ مولَّدة من generated/ */
  validateSet(set: RuleSet): Promise<Record<string, any>> {
    const l = this.opt.locale === 'en' ? 'en' : 'ar'
    return this.validate(set.rules, set.messages?.[l], set.attributes?.[l])
  }
  validator(rules: Rules, messages: Messages = {}, attributes: Messages = {}): Validator {
    return new Validator(this.all, rules, messages, attributes, {
      locale: this.opt.locale,
      db: this.opt.db,
      currentPassword: this.opt.currentPassword,
    })
  }
  expectsJson(): boolean {
    return expectsJson((n) => this.ctx.request.header(n))
  }
  /** url()->previous() */
  previous(): string {
    const base = this.opt.base ?? ''
    const ref = this.ctx.request.header('referer')
    return ref ? urlTo(base, ref) : (this.opt.session?.data?._previous?.url ?? (base || '/'))
  }
  /** جوابُ Laravel لفشل التحقّق (Handler::convertValidationExceptionToResponse) */
  async invalid(e: ValidationException): Promise<void> {
    const { response, request } = this.ctx
    if (this.expectsJson()) {
      response.status(e.status).header('content-type', 'application/json')
      return void response.send(jsonEncode({ message: e.message, errors: e.errors }))
    }
    const bag = this.input('_error_bag')
    if (this.opt.session?.sid)
      await flashInvalid(
        this.opt.db,
        this.opt.session.sid,
        bag === null ? e.errorBag : str(bag),
        e.errors,
        this.oldInput()
      )
    const to = e.redirectTo ?? this.previous()
    // Inertia: ‎302‎ بعد PUT/PATCH/DELETE تصير ‎303
    const status =
      request.header('x-inertia') && ['PUT', 'PATCH', 'DELETE'].includes(request.method())
        ? 303
        : 302
    response
      .status(status)
      .header('location', to)
      .header('content-type', 'text/html; charset=utf-8')
    const u = html(to)
    response.send(
      `<!DOCTYPE html>\n<html>\n    <head>\n        <meta charset="UTF-8" />\n        <meta http-equiv="refresh" content="0;url='${u}'" />\n\n        <title>Redirecting to ${u}</title>\n    </head>\n    <body>\n        Redirecting to <a href="${u}">${u}</a>.\n    </body>\n</html>`
    )
  }
  /** withInput(): كلّ المدخل إلّا ما لا يُحفظ والملفّات */
  oldInput(): PhpArray {
    const strip = (a: PhpArray): PhpArray => {
      const o = new PhpArray()
      for (const [k, v] of a.entries())
        if (!(v instanceof UploadedFile) && !DONT_FLASH.includes(String(k))) o.set(k, isArr(v) ? strip(v) : v)
      return o
    }
    return strip(this.all)
  }
}

/**
 * وميضُ الأخطاء والمدخل السابق في صفّ جلسة Laravel، بترتيب المفاتيح كما يكتبه PHP (أوّلُ خطأٍ يُعرض هو أوّلُ حقل).
 * لا يمرّ بـjsonb لأنّه يعيد ترتيب المفاتيح ويردّ ‎\u0000‎؛ والصفُّ يُقفل بين القراءة والكتابة فلا تضيع كتابةٌ بينهما.
 */
export async function flashInvalid(
  db: DbClient,
  sid: string,
  bag: string,
  errors: Record<string, string[]>,
  old: PhpArray
): Promise<void> {
  const pool = db as DbClient & {
    connect?: () => Promise<DbClient & { release(): void }>
    totalCount?: number
  }
  const own = pool.connect && pool.totalCount !== undefined ? await pool.connect() : null // Pool ⇒ اتّصالٌ ومعاملة؛ وClient داخل معاملة المتحكّم كما هو
  const c: DbClient = own ?? db
  try {
    if (own) await c.query('begin')
    const { rows } = await c.query('select payload from sessions where id = $1 for update', [sid])
    if (rows.length) {
      const decoded = jsonDecode(Buffer.from(rows[0].payload, 'base64').toString('utf8'))
      const s = isArr(decoded) ? decoded : new PhpArray()
      const flash = s.get('_flash')
      const kept =
        isArr(flash) && isArr(flash.get('old')) ? (flash.get('old') as PhpArray).values() : []
      const bags = isArr(s.get('errors')) ? (s.get('errors') as PhpArray) : new PhpArray()
      bags.set(
        bag,
        PhpArray.of([
          ['format', ':message'],
          ['messages', fromJs(new Map(Object.entries(errors)))],
        ])
      )
      s.set('_old_input', old)
      s.set('errors', bags)
      s.set(
        '_flash',
        PhpArray.of([
          [
            'old',
            PhpArray.list([
              ...kept.filter((k) => k !== '_old_input' && k !== 'errors'),
              '_old_input',
              'errors',
            ]),
          ],
          ['new', new PhpArray()],
        ])
      )
      await c.query('update sessions set payload = $2, last_activity = $3 where id = $1', [
        sid,
        Buffer.from(jsonEncode(s)).toString('base64'),
        Math.floor(Date.now() / 1000),
      ])
    }
    if (own) await c.query('commit')
  } catch (e) {
    if (own) await c.query('rollback')
    throw e
  } finally {
    own?.release()
  }
}

/**
 * مختصر المتحكّم: ينفّذ العمل، وما يُطلقه من ValidationException (من validate() أو withMessages()) يُردّ بجواب Laravel.
 *   return handle(ctx, opt, async (request) => { const data = await request.validate({...}); … })
 */
export async function handle<T>(
  ctx: HttpContext,
  opt: LaravelOptions,
  work: (request: LaravelRequest) => Promise<T>
): Promise<T | void> {
  const request = await LaravelRequest.from(ctx, opt)
  try {
    return await work(request)
  } catch (e) {
    if (e instanceof ValidationException) return request.invalid(e)
    throw e
  }
}
