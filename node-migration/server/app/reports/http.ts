/** C2 — باب صفحات التقارير: الحرّاس (t4)، ميزةُ الباقة، قراءةُ الرابط كما يراه Laravel بعد وسائطه، والردود. قراءةٌ فقط. */
import type { HttpContext } from '@adonisjs/core/http'
import { db } from '../t4/env.js'
import { expectsJson, guard, localeFor, renderShell } from '../controllers/t4_controller.js'
import { resolveLaravelAuth, type LaravelUser } from '../t4/session.js'
import { NotPorted } from '../t3/sale.js'
import { featureMap } from '../t5/plan.js'
import { normalizeQueryString, phpJson } from '../t5/php.js'
import { C } from './constants.js'
import { appNow, type Ctx } from './context.js'
import { Abort, t, type Locale } from './php.js'
import type { Query } from './period.js'

export type Entered = {
  user: LaravelUser
  session: Record<string, any>
  c: Ctx
  query: Query
  features: () => Promise<Record<string, boolean>>
}

/** TrimStrings ثمّ ConvertEmptyStringsToNull؛ والمصفوفةُ (`k[]=`) تُحمل مصفوفةً فلا تُقرأ نصًّا */
export function queryOf(ctx: HttpContext): Query {
  const out: Query = {}
  for (const [k, v] of new URL(ctx.request.completeUrl(true)).searchParams) {
    const at = k.indexOf('[')
    const key = (at > 0 ? k.slice(0, at) : k).replace(/[. ]/g, '_')
    const s = v.replace(/^[\s\uFEFF\u200B\u200E]+|[\s\uFEFF\u200B\u200E]+$/gu, '')
    out[key] = at > 0 ? [s] : s === '' ? null : s
  }
  return out
}
export const json = (ctx: HttpContext, status: number, body: unknown) => {
  ctx.response.removeHeader('location')
  return ctx.response.status(status).header('content-type', 'application/json').send(phpJson(body))
}
export const notPorted = (ctx: HttpContext, why: string) =>
  ctx.response
    .status(501)
    .header('X-T5-Not-Ported', encodeURIComponent(why))
    .send('C2: not ported — ' + why)
function refuse(ctx: HttpContext, status: number, message: string) {
  return expectsJson(ctx)
    ? json(ctx, status, { message })
    : ctx.response.abort(
        message || (status === 404 ? 'Not Found' : status === 403 ? 'Forbidden' : 'Error'),
        status
      )
}

/** TenantExportGuard: الملفُّ يحمل رقمَ النشاط الذي فُتحت عليه الصفحة، وإلّا 409 — قبل فحص المتجر والاشتراك كما في سلسلة Laravel */
async function staleExport(ctx: HttpContext): Promise<{ reason: string; locale: Locale } | null> {
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (!auth.user) return null
  const v = queryOf(ctx).expected_business_id
  const bid = Number(auth.user.business_id ?? 0)
  const reason =
    v === undefined || v === null
      ? 'missing'
      : typeof v !== 'string' || !/^\d+$/.test(v) || Number(v) <= 0
        ? 'invalid'
        : bid <= 0 || v !== String(bid)
          ? 'stale'
          : null
  return reason ? { reason, locale: (await localeFor(auth.user, auth.session)) as Locale } : null
}

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
/** resources/views/stale-export.blade.php كما هي */
const stalePage = (l: Locale, message: string, reason: string, home: string) => `<!doctype html>
<html lang="${l}" dir="${l === 'en' ? 'ltr' : 'rtl'}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>${esc(t(l, 'حدّث الصفحة'))}</title>
    <style>
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
            background: #f7f7f8; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; }
        main { max-width: 440px; margin: 16px; padding: 28px 24px; background: #fff; border: 1px solid #e8e8e8;
            border-radius: 14px; text-align: center; }
        h1 { font-size: 18px; margin: 0 0 8px; }
        p { font-size: 14px; line-height: 1.7; color: #4b5563; margin: 0 0 20px; }
        a { display: inline-block; padding: 10px 18px; border-radius: 10px; background: #111; color: #fff;
            text-decoration: none; font-size: 14px; }
    </style>
</head>
<body>
    <main data-stale-export="${esc(reason)}">
        <h1>${esc(t(l, 'حدّث الصفحة'))}</h1>
        <p>${esc(message)}</p>
        <a href="${esc(home)}">${esc(t(l, 'العودة إلى اللوحة'))}</a>
    </main>
</body>
</html>
`

type Opts = { feature?: string | null; export?: boolean }
/** يفتح الطلب ثمّ يشغّل المعالج؛ ورفضُ الخدمة (404/403/422) يُردّ كما يردّه Laravel */
export async function open(
  ctx: HttpContext,
  routeName: string,
  opts: Opts,
  run: (e: Entered) => Promise<unknown>
): Promise<unknown> {
  if (opts.export) {
    const bad = await staleExport(ctx)
    if (bad) {
      const message = t(
        bad.locale,
        'تغيّرت جلسة النشاط منذ فتح هذه الصفحة. حدّث الصفحة ثم أعد التصدير.'
      )
      return expectsJson(ctx)
        ? json(ctx, 409, { message, reason: bad.reason })
        : ctx.response
            .status(409)
            .header('Cache-Control', 'no-store')
            .header('content-type', 'text/html; charset=UTF-8')
            .send(
              stalePage(
                bad.locale,
                message,
                bad.reason,
                `${ctx.request.protocol()}://${ctx.request.host()}/admin/dashboard`
              )
            )
    }
  }
  let g: any
  try {
    g = await guard(ctx, routeName)
  } catch (err: any) {
    if (err?.status === 403 && expectsJson(ctx))
      return json(ctx, 403, { message: String(err.message) })
    throw err
  }
  if ('stop' in g) return g.stop
  if (Object.hasOwn(g.session, 'impersonator_id')) return notPorted(ctx, 'support session')
  const locale = (await localeFor(g.user, g.session)) as Locale
  let map: Promise<Record<string, boolean>> | null = null
  const e: Entered = {
    user: g.user,
    session: g.session,
    query: queryOf(ctx),
    features: () => (map ??= featureMap(g.user.business)),
    c: { db, bid: Number(g.user.business_id), locale, user: g.user, now: appNow(), cap: C.LIMIT },
  }
  try {
    if (opts.feature) await enforce(e, opts.feature)
    return await run(e)
  } catch (err) {
    if (err instanceof Abort) return refuse(ctx, err.status, err.message)
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}
/** PlanFeatures::enforce — والرفضُ يسمّي الميزة والباقة */
export async function enforce(e: Entered, key: string): Promise<void> {
  if ((await e.features())[key]) return
  const l = e.c.locale
  const plan = e.user.business?.plan_id
    ? (await db.query('select name from plans where id = $1', [e.user.business.plan_id])).rows[0]
        ?.name
    : null
  throw new Abort(
    403,
    t(l, '«:feature» ليست في باقة «:plan». رقِّ الباقة لفتحها.', {
      feature: t(l, (C.FEATURE_LABELS as Record<string, string>)[key] ?? key),
      plan: plan ?? t(l, 'الحالية'),
    })
  )
}

export async function page(
  ctx: HttpContext,
  e: Entered,
  component: string,
  props: Record<string, any>
) {
  // Inertia\Response::getUrl: الاستعلامُ مطبَّعٌ (مفاتيح مرتّبة) لا كما كُتب
  const full = ctx.request.url(true)
  const qs = full.includes('?') ? normalizeQueryString(full.slice(full.indexOf('?'))) : ''
  if (qs === null) return notPorted(ctx, 'bracketed query keys (parse_str arrays)')
  const path = ctx.request.url(false)
  ;(ctx.request as any).url = (withQs?: boolean) => (withQs && qs ? path + '?' + qs : path)
  return renderShell(ctx, e.user, e.session, component, props, null, await e.features())
}
