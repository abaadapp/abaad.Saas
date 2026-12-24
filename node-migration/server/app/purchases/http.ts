/** C11 — بابُ المسارات: سلسلةُ C4 (‎merchant‎) ثمّ معالجٌ له اتّصالُه، ومعها حارسُ التصدير والملفّاتُ والترقيم */
import type { HttpContext } from '@adonisjs/core/http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { ClosedPeriod } from '../console/support/ledger.js'
import { deleteFile, diskPath } from '../console/support/files.js'
import { localeFor } from '../controllers/t4_controller.js'
import { expectsJson } from '../core/validation/http.js'
import { UploadedFile, type LaravelRequest } from '../core/validation/index.js'
import { PhpArray, str, type PhpValue } from '../core/validation/php.js'
import { sniffMime } from '../core/validation/mime.js'
import { trans } from '../core/validation/translator.js'
import { queryOf } from '../reports/http.js'
import type { Ctx as ReportCtx } from '../reports/context.js'
import { appNow } from '../reports/context.js'
import { Abort as HttpException } from '../reports/php.js'
import { randomToken } from '../settings/activity.js'
import { Abort, back, merchant, routeUrl, type Reply } from '../settings/http.js'
import { httpBuildQuery } from '../settings/php.js'
import { phpInt, phpJson, resolvePage, type Meta } from '../t5/php.js'
import { db } from '../t4/env.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { K } from './constants.js'
import { Forbidden, PERM, runtimeMessage, Tx } from './ctx.js'
import { stalePage } from './stale_export.js'

export { back, routeUrl, Abort }
export type { Reply, LaravelRequest }
/** كُتب الردُّ (ملفٌّ يُبثّ) فلا يبقى ما يردّه merchant */
class Sent extends Error {}
export type Action = (x: Tx, request: LaravelRequest) => Promise<Reply>

export const behind =
  (action: Action, opts: { export?: 'documents' | 'required' } = {}) =>
  async (ctx: HttpContext): Promise<unknown> => {
    if (opts.export && (await refusedExport(ctx, opts.export === 'required'))) return
    try {
      return await merchant(ctx, (c, request) =>
        action(new Tx(c), request).catch((e) => {
          if (e instanceof Forbidden) throw new Abort(403, e.message)
          if (e instanceof ClosedPeriod) return closedPeriod(ctx, e.message)
          if (e instanceof HttpException) return failed(ctx, e.status, e.message)
          throw e
        })
      )
    } catch (e) {
      if (!(e instanceof Sent)) throw e
    }
  }
/** ‎abort(422, …)‎ من ReportingPeriod: لا صفحةَ خطأٍ لها في Laravel، فالرسالةُ وحدها */
function failed(ctx: HttpContext, status: number, message: string): never {
  const json = expectsJson((n) => ctx.request.header(n))
  ctx.response
    .status(status)
    .header('content-type', json ? 'application/json' : 'text/html; charset=utf-8')
    .send(json ? phpJson({ message }) : message.replace(/</g, '&lt;'))
  throw new Sent()
}
/** ClosedPeriod::render — ما لم يلتقطه المتحكّم */
const closedPeriod = (ctx: HttpContext, message: string): Reply =>
  expectsJson((n) => ctx.request.header(n))
    ? { json: { message, errors: { period: [message] } }, status: 422 }
    : { back: true, errors: { period: message }, input: false, toast: { msg: message, type: 'danger' } }

export function allow(x: Tx, ...actions: string[]): void {
  if (!actions.every((a) => x.may(PERM[a]))) throw new Abort(403)
}
/** ‎back()->withErrors([$field => …])‎ لما تلتقطه catch (RuntimeException) */
export const refusal = (field: string, e: unknown, input = false): Reply => ({
  back: true,
  errors: { [field]: runtimeMessage(e) },
  ...(input ? {} : { input: false }),
})

/** TenantExportGuard: رقمُ المتجر الذي فُتحت عليه الصفحة يُفحص قبل فحص المتجر؛ وغيابُه يُردّ حيث السياسةُ «required» */
async function refusedExport(ctx: HttpContext, required: boolean): Promise<boolean> {
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  const given = queryOf(ctx).expected_business_id
  const missing = given === undefined || given === null
  if (!auth.user || (missing && !required)) return false
  const bid = Number(auth.user.business_id ?? 0)
  const reason =
    missing ? 'missing' : typeof given !== 'string' || !/^\d+$/.test(given) || Number(given) <= 0 ? 'invalid' : bid <= 0 || given !== String(bid) ? 'stale' : null
  if (reason === null) return false
  const locale = await localeFor(auth.user, auth.session)
  const message = trans(locale, 'تغيّرت جلسة النشاط منذ فتح هذه الصفحة. حدّث الصفحة ثم أعد التصدير.')
  if (expectsJson((n) => ctx.request.header(n))) ctx.response.status(409).header('content-type', 'application/json').send(phpJson({ message, reason }))
  else
    ctx.response
      .status(409)
      .header('Cache-Control', 'no-store')
      .header('content-type', 'text/html; charset=UTF-8')
      .send(stalePage(locale, message, reason, routeUrl('admin.dashboard')))
  return true
}

/** سياقُ قراءةٍ لوحدات C2 (الفترة والعملة) */
export const reading = (x: Tx): ReportCtx => ({ db, bid: x.bid, locale: x.locale === 'en' ? 'en' : 'ar', user: null, now: appNow(), cap: null })
export const query = (x: Tx) => queryOf(x.http.http)
/** قيمةٌ نصّيّة من الرابط، أو null */
export const text = (request: LaravelRequest, key: string): string | null => {
  const v = request.input(key)
  return v === null || v instanceof PhpArray ? null : str(v as PhpValue)
}
/** ‎$request->only(...$keys)‎ — ما حضر من المفاتيح وحدَه */
export const only = (request: LaravelRequest, keys: string[]) =>
  Object.fromEntries(keys.filter((k) => request.all.has(k)).map((k) => [k, text(request, k)]))

// ───── الترقيم ─────
export function perPage(request: LaravelRequest, dflt: number): number {
  const raw = text(request, 'per_page')
  if (raw === null || raw === '' || !/^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(raw)) return dflt
  const asked = phpInt(raw)
  return asked < 1 ? dflt : Math.min(K.PAGINATION.MAX, asked)
}
export const pageNumber = (request: LaravelRequest): number => resolvePage(text(request, 'page') ?? undefined)
/** Pagination::meta لصفحةٍ تحمل استعلامَ الرابط */
export function meta(x: Tx, request: LaravelRequest, total: number, per: number, page: number, count: number): Meta {
  const last = Math.max(Math.ceil(total / per), 1)
  const path = x.http.http.request.completeUrl(false)
  const url = (n: number) => {
    const q = request.all.clone()
    q.delete('page')
    q.set('page', n)
    return `${path}?${httpBuildQuery(q)}`
  }
  const from = count > 0 ? (page - 1) * per + 1 : null
  return {
    current_page: page,
    last_page: last,
    from,
    to: from === null ? null : from + count - 1,
    total,
    prev_page_url: page > 1 ? url(page - 1) : null,
    next_page_url: page < last ? url(page + 1) : null,
  }
}

// ───── القرص المحلّيّ (storage/app/private) ─────
/**
 * نوعُ ما لا يعرفه sniffMime كما تسمّيه libmagic: نصٌّ أو مجهول. والمرفقُ يُقبل بامتداده لا بمحتواه، فيبلغ هنا أيُّ ملفّ.
 * وما قد يكون صفحةً حيّة (وسمٌ في أوّله) لا يُسمّى باسمه ولا يُعرض: Laravel يعرضه text/html في نطاق اللوحة (LARAVEL-DIFFERENCES، C11-9).
 */
export function kindOf(bytes: Buffer): { mime: string | null; ext: string | null } {
  const known = sniffMime(bytes)
  if (known && !/html|xml|svg/.test(known)) return { mime: known, ext: null }
  if (!bytes.length) return { mime: null, ext: null }
  const text = !bytes.some((b) => (b < 32 && !(b >= 7 && b <= 13) && b !== 27) || b === 127)
  if (known || (text && /^\s*(\xef\xbb\xbf)?\s*</.test(bytes.toString('latin1', 0, 1024)))) return { mime: 'application/octet-stream', ext: null }
  return text ? { mime: 'text/plain', ext: 'txt' } : { mime: 'application/octet-stream', ext: 'bin' }
}
/** ‎$file->store($dir, 'local')‎ */
export function storeFile(file: UploadedFile, dir: string): string {
  const ext = file.guessExtension() ?? kindOf(file.bytes()).ext
  const path = `${dir}/${randomToken(40)}${ext ? '.' + ext : ''}`
  const full = diskPath('private', path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, file.bytes())
  return path
}
export const forgetFile = (path: string | null | undefined): void => {
  if (path) deleteFile('private', path)
}
/** FinancialAttachmentController::stream — معروضًا في الصفحة لا منزَّلًا؛ والاسمُ لا يُرسل لأنّ الترويسةَ مضبوطة */
export function download(x: Tx, bytes: Buffer, type: string, name: string): Reply {
  if (x.http.http.request.header('x-inertia')) return { back: true }
  x.http.http.response.status(200).header('content-type', type).header('content-disposition', `attachment; filename=${name}`).header('cache-control', 'no-cache, private').send(bytes)
  throw new Sent()
}
export function streamFile(x: Tx, path: string | null): Reply {
  const full = path === null ? null : diskPath('private', path)
  if (full === null || !existsSync(full)) throw new Abort(404)
  // وسيطُ Inertia: ردٌّ يُبثّ لا محتوى له عنده ⇒ onEmptyResponse يعيد إلى الخلف
  if (x.http.http.request.header('x-inertia')) return { back: true }
  const bytes = readFileSync(full)
  const { mime } = kindOf(bytes)
  x.http.http.response
    .status(200)
    .header('content-type', mime === 'text/plain' ? `${mime}; charset=utf-8` : (mime ?? ''))
    .header('content-disposition', 'inline')
    .send(bytes)
  throw new Sent()
}
