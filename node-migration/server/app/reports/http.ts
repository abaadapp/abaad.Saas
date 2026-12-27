/** C2 — باب صفحات التقارير: الحرّاس (t4)، ميزةُ الباقة، قراءةُ الرابط كما يراه Laravel بعد وسائطه، والردود. قراءةٌ فقط. */
import { sealHeaders } from '../settings/headers.js'
import type { HttpContext } from '@adonisjs/core/http'
import { db, K } from '../t4/env.js'
import { expectsJson, guard, localeFor, renderShell } from '../controllers/t4_controller.js'
import { resolveLaravelAuth, type LaravelUser, type Resolved } from '../t4/session.js'
import { NotPorted } from '../t3/sale.js'
import {
  planOpens,
  featureMap,
  featureRefusal,
  flagsOf,
  loadShop,
  type Shop,
} from '../settings/business.js'
import { phpJson, rawurlencode } from '../t5/php.js'
import { parseStr, requestAll, urldecode } from '../core/validation/normalise.js'
import { isArr, type PhpValue } from '../core/validation/php.js'
import { C } from './constants.js'
import { appNow, type Ctx } from './context.js'
import { Abort, t, type Locale } from './php.js'
import type { Query } from './period.js'

export type Entered = {
  user: LaravelUser
  session: Record<string, any>
  c: Ctx
  query: Query
  /** المتجرُ بباقته واتفاقه وإضافاته السارية (خدمةُ C4) */
  shop: Shop
  features: () => Promise<Record<string, boolean>>
  /** جلسةُ دعم: مديرُ المنصّة الذي دخل باسم المستخدم — يُكتب معه في سجلّ النشاط (Activity::log) */
  impersonator: { id: number; name: string } | null
}

/** User::find: المحذوفُ لا يُسمّى */
async function impersonatorOf(session: Record<string, any>): Promise<Entered['impersonator']> {
  if (!session.impersonator_id) return null
  const { rows } = await db.query(
    'select id, name from users where id = $1 and deleted_at is null',
    [session.impersonator_id]
  )
  return rows[0] ? { id: Number(rows[0].id), name: rows[0].name } : null
}

const rawQuery = (ctx: HttpContext) => {
  const url = ctx.request.request.url ?? ''
  return url.includes('?') ? url.slice(url.indexOf('?') + 1) : ''
}
/** الاستعلامُ كما يراه المتحكّم بعد وسائط Laravel (محرّك C1): تفسيرُ الأقواس، والتشذيب، والفارغُ null، والأرقامُ العربيّة لاتينيّة */
export function queryOf(ctx: HttpContext): Query {
  const seen = requestAll({ method: 'GET', query: parseStr(rawQuery(ctx)) })
  return Object.fromEntries(
    [...seen.entries()].map(([k, v]) => [String(k), isArr(v) ? v.values() : v])
  )
}
/** http_build_query(…, PHP_QUERY_RFC3986) */
function buildQuery(value: PhpValue, name: string): string[] {
  if (value === null || value === undefined) return []
  if (!isArr(value)) return [`${rawurlencode(name)}=${rawurlencode(String(value))}`]
  return [...value.entries()].flatMap(([k, v]) => buildQuery(v, `${name}[${k}]`))
}
/** Symfony Request::normalizeQueryString: مفاتيحُ مرتّبة، والنقطةُ والمسافةُ في الاسم تبقيان (الاسمُ يُمرَّر بالسداسيّ عبر parse_str) */
export function normalizedQuery(raw: string): string {
  const hexed = raw
    .split('&')
    .filter((part) => part !== '')
    .map((part) => {
      const eq = part.indexOf('=')
      const key = urldecode(eq < 0 ? part : part.slice(0, eq))
      const bracket = key.indexOf('[')
      const base = bracket < 0 ? key : key.slice(0, bracket)
      const rest = bracket < 0 ? '' : rawurlencode(key.slice(bracket))
      return Buffer.from(base).toString('hex') + rest + (eq < 0 ? '' : part.slice(eq))
    })
  return [...parseStr(hexed.join('&')).entries()]
    .map(([k, v]) => {
      // قوسٌ لم يُغلق: يعيده PHP شرطةً سفليّة فيردّها Symfony قوسًا
      const [base, ...unclosed] = String(k).split('_')
      const name = Buffer.from(base, 'hex').toString()
      return [unclosed.length ? `${name}[${unclosed.join('_')}` : name, v] as [string, PhpValue]
    })
    .sort((a, b) => Buffer.compare(Buffer.from(a[0]), Buffer.from(b[0])))
    .flatMap(([k, v]) => buildQuery(v, k))
    .join('&')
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
export async function staleExport(
  ctx: HttpContext,
  auth: Resolved
): Promise<{ reason: string; locale: Locale } | null> {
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
export const stalePage = (
  l: Locale,
  message: string,
  reason: string,
  home: string
) => `<!doctype html>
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
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (opts.export) {
    const bad = await staleExport(ctx, auth)
    if (bad) {
      sealHeaders(ctx, () => true) // رُدّ بعد وسيط الأمان وقبل بابِ T4 الذي يكتبها
      const message = t(
        bad.locale,
        'تغيّرت جلسة النشاط منذ فتح هذه الصفحة. حدّث الصفحة ثم أعد التصدير.'
      )
      return expectsJson(ctx)
        ? json(ctx, 409, { message, reason: bad.reason })
        : ctx.response
            .status(409)
            .header('Cache-Control', 'no-store, private')
            .header('content-type', 'text/html; charset=utf-8')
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
  const shop = await loadShop(auth.user?.business_id ? Number(auth.user.business_id) : null)
  // ‎t4‎ يقرأ علمَي «صندوق واتساب» و«يمسك البوتيك» من ملفٍّ يُولَّد عند الإعداد: متجرٌ اشترى إضافةً بعده يُقرأ هنا من القاعدة
  if (shop) K.UNPORTED_BUSINESS_FLAGS[String(shop.business.id)] = flagsOf(shop)
  let g: any
  try {
    g = await guard(ctx, routeName)
  } catch (err: any) {
    if (err?.status === 403 && expectsJson(ctx))
      return json(ctx, 403, { message: String(err.message) })
    throw err
  }
  if ('stop' in g) return g.stop
  const locale = (await localeFor(g.user, g.session)) as Locale
  const e: Entered = {
    user: g.user,
    session: g.session,
    query: queryOf(ctx),
    shop: shop!,
    features: async () => featureMap(shop),
    impersonator: await impersonatorOf(g.session),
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
/** PlanFeatures::enforce — والرفضُ يسمّي الميزة والباقة، أو الاشتراكَ لمن اشترى بالإضافات */
export async function enforce(e: Entered, key: string): Promise<void> {
  if (!(await planOpens(db, e.shop, key, ''))) throw new Abort(403, featureRefusal(e.c.locale, e.shop, key))
}

export async function page(
  ctx: HttpContext,
  e: Entered,
  component: string,
  props: Record<string, any>
) {
  // Inertia\Response::getUrl: الاستعلامُ مطبَّعٌ (مفاتيح مرتّبة) لا كما كُتب
  const qs = normalizedQuery(rawQuery(ctx))
  const path = ctx.request.url(false)
  ;(ctx.request as any).url = (withQs?: boolean) => (withQs && qs ? path + '?' + qs : path)
  return renderShell(ctx, e.user, e.session, component, props, null, await e.features())
}
