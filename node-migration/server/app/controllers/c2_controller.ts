/** C2 — صفحات التقارير وتغذيتُها وملفُّ CSV. الأرقامُ من server/app/reports (مُثبَتة بأوراكل Laravel)؛ وهنا الحرّاسُ وشكلُ الردّ. */
import { DIAGNOSTICS } from '../core/diagnostics.js'
import type { HttpContext } from '@adonisjs/core/http'
import * as P from '../t4/permissions.js'
import { logActivity } from '../reports/activity_log.js'
import { C } from '../reports/constants.js'
import { enforce, json, open, page, type Entered } from '../reports/http.js'
import {
  Abort,
  filterInt,
  his,
  intOf,
  numberFormat,
  round,
  t,
  truthy,
  ymd,
} from '../reports/php.js'
import { categoryName, ln, one, q, type Ctx } from '../reports/context.js'
import type { Report } from '../reports/common.js'
import { rangeLabel, rangeOf } from '../reports/period.js'
import { build, DATA, filtersFor, periodFor, periodProp } from '../reports/reports.js'
import { displayMoney } from '../reports/money.js'
import {
  csv,
  csvLines,
  filename,
  has,
  reportFile,
  reportWorkbook,
  sectioned,
  title,
} from '../reports/columns.js'
import { pluck, raw, sql } from '../reports/sql.js'
import * as Costs from '../reports/costs.js'
import * as Dashboard from '../reports/dashboard.js'
import { dashboardPage } from '../reports/dashboard_page.js'
import { ziggy } from '../t4/env.js'
import T4Controller from './t4_controller.js'
import * as Waste from '../reports/waste.js'
import { customersList, productsList } from '../reports/catalog_lists.js'
import * as Lists from '../reports/lists.js'
import { expensesList, expensesMonth, ordersList } from '../reports/sale_lists.js'
import * as Sales from '../reports/sales.js'
import { salesBook } from '../reports/sales_book.js'
import { channelLabel } from '../reports/report_data.js'

const FEATURE = C.FEATURE_OF as Record<string, string>
const SECTION = Object.fromEntries(C.REPORTS.map((r) => [r.key, r.section])) as Record<
  string,
  string
>
const SCREEN = (key: string) => 'Admin/Reports/' + key[0].toUpperCase() + key.slice(1)

/** ReportPageController::seesAllTransfers */
function seesAllTransfers(e: Entered) {
  if (!P.isOwner(e.user) && !P.may(e.user, C.STR.TRANSFER_VIEW_ALL))
    throw new Abort(403, t(e.c.locale, 'سجل نقل المخزون لمن يشاهد جميع تحويلات النشاط.'))
}
/** ReportPageController::guard — صلاحيّةُ قسم التقرير لا «التقارير» وحدها */
function mayRead(e: Entered, key: string) {
  const section = SECTION[key]
  if (section === undefined) throw new Abort(404)
  if (!P.allows(e.user, section))
    throw new Abort(403, t(e.c.locale, 'ليس لديك صلاحية للوصول إلى قسم «:section».', { section }))
}
const salesReport = async (e: Entered) => {
  const p = periodFor(e.c, 'sales', e.query)!
  return {
    p,
    report: await Sales.salesReport(
      e.c,
      p,
      e.query.channel,
      e.query.boutique,
      await Sales.tillOf(e.c, e.session.current_branch)
    ),
  }
}
/** Workbook::signal — كعكةٌ يقرؤها زرُّ التصدير ليعرف أنّ الملفّ بدأ (غير مشفّرة كما في Laravel) */
function signal(ctx: HttpContext, e: Entered) {
  const token = e.query.download_token
  if (typeof token === 'string' && /^[A-Za-z0-9]{6,40}$/.test(token))
    ctx.response.plainCookie('download_token', token, {
      encode: false,
      maxAge: 60,
      path: '/',
      httpOnly: false,
      secure: false,
      sameSite: 'lax',
    })
}
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const file = (ctx: HttpContext, name: string, body: string | Buffer) => {
  ctx.response
    .header('content-type', name.endsWith('.xlsx') ? XLSX : 'text/csv; charset=UTF-8')
    .header('content-disposition', `attachment; filename=${name}`)
  return ctx.response.status(200).send(Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8'))
}

/** القوائمُ التي تُصدَّر ملفًّا (App\Support\Lists) */
const LISTS = {
  inventory: async (e: Entered) =>
    Lists.inventoryList(e.c, e.query, await Sales.tillOf(e.c, e.session.current_branch)),
  suppliers: (e: Entered) => Lists.suppliersList(e.c, e.query),
  transactions: (e: Entered) => Lists.transactionsList(e.c, e.query, t(e.c.locale, 'كل الفروع')),
  products: (e: Entered) => productsList(e.c, e.query),
  customers: (e: Entered) => customersList(e.c, e.query),
  orders: async (e: Entered) =>
    ordersList(e.c, e.query, await Sales.tillOf(e.c, e.session.current_branch)),
  expenses: (e: Entered) => expensesList(e.c, e.query),
}
type Loaded = {
  c: Ctx
  key: string
  period: string
  data: Report
  money: (v: number) => string
  business: string
}
/** ReportDownloadController::load ثمّ الملفّ: كلُّ ما طابق بلا سقف الشاشة، وسطرٌ في سجلّ النشاط */
function exportReport(
  ctx: HttpContext,
  ext: 'csv' | 'xlsx',
  label: string,
  render: (x: Loaded) => Promise<Buffer>
) {
  const key = String(ctx.params.report)
  const openExport = (C.OPEN_EXPORTS as readonly string[]).includes(key)
  const feature = openExport ? null : C.EXPORT_FEATURE
  return open(ctx, `admin.reports.export.${ext}`, { feature, export: true }, async (e) => {
    if (!has(key) && !sectioned(key)) throw new Abort(404)
    mayRead(e, key)
    if (FEATURE[key]) await enforce(e, FEATURE[key])
    if (key === 'transfers') seesAllTransfers(e)
    const c = { ...e.c, cap: null }
    const p = periodFor(c, key, e.query)
    const data = await build(c, key, e.query)
    const period = data.periodLabel ?? p?.label() ?? rangeLabel(c, rangeOf(e.query.range))
    const money = await displayMoney(c, e.session.display_currency ?? null)
    const business = String(e.user.business?.name ?? '')
    const body = await render({ c, key, period, data, money, business })
    await logActivity(ctx, e, 'report', `صدّر ${title(c, key)} (${label})`)
    signal(ctx, e)
    return file(ctx, reportFile(c, key, p, e.query.range, ext), body)
  })
}

/** ملفّاتٌ يرسلها Laravel صفًّا صفًّا: ما يقع بعد الرأس لا يُرى */
const STREAMED: string[] = ['orders', 'expenses', 'transactions']
/** نصٌّ ليس في Laravel فلا مفتاحَ له في lang/en.json (ملفُّ Laravel لا يُعدَّل من هنا) — ترجمتُه معه */
const SORT_REFUSED = {
  ar: 'ترتيب القائمة في الرابط غير صالح، فلم يُصدَّر الملف. ارجع إلى القائمة واختر الترتيب منها ثم أعد التصدير.',
  en: 'The sort order in this link is not valid, so the file was not exported. Go back to the list, choose the sort order there, then export again.',
}
const LINKS_LOG = 'صدّر تحصيلات روابط الدفع (Excel)'
const LIST_FILTERS: Record<keyof typeof LISTS, string[]> = {
  inventory: ['stock'],
  suppliers: [],
  transactions: ['kind'],
  products: ['status', 'stock', 'boutique'],
  customers: ['missing'],
  orders: ['status', 'payment', 'channel', 'when'],
  expenses: ['status'],
}
/**
 * مرشِّحٌ على شكل مصفوفة (`status[]=x`) ينتهي في Laravel بـ500 (C2-9). ويُستثنى: نوعُ المصروف وقسمُ المنتج في CSV
 * (أوّلُ عنصر؛ وفي Excel يفشل سطرُ المرشِّح فـ500)، والبوتيك في متجرٍ بلا بوتيكات (لا يُقرأ).
 */
async function plainFilters(e: Entered, name: keyof typeof LISTS, excel: boolean) {
  const query = { ...e.query }
  if (Array.isArray(query.boutique)) {
    const shown = await Sales.boutiqueOptions(e.c)
    if (!shown.length) query.boutique = null
  }
  // قرارُ المالك 2026-12-23 (C2-10): Laravel ينزّل هنا ملفًّا ناقصًا بلا تنبيه؛ Node يرفض برسالة كرفضه الفترةَ غير الصالحة
  if (!excel && STREAMED.includes(name) && Array.isArray(query.sort))
    throw new Abort(422, SORT_REFUSED[e.c.locale])
  if (['q', 'sort', ...LIST_FILTERS[name]].some((k) => Array.isArray(query[k])))
    throw new Abort(500)
  const first = { expenses: 'type', products: 'category' }[name as string]
  const given = first ? query[first] : null
  if (!first || !Array.isArray(given)) return query
  if (excel) throw new Abort(500)
  return { ...query, [first]: given[0] ?? null }
}

export default class C2Controller {
  /** GET /admin/reports/<key> — ReportPageController::<key> */
  static screen(key: string) {
    return (ctx: HttpContext) =>
      open(ctx, `admin.reports.${key}`, { feature: FEATURE[key] }, async (e) => {
        if (key === 'transfers') seesAllTransfers(e) // قبل صلاحيّة القسم كما في الشاشة؛ وبعدها في الملفّ
        mayRead(e, key)
        const c = e.c
        const f = filtersFor(c, key, e.query)
        const data = await DATA[key](c, f)
        const { _period: chosen, ...filters } = f
        const p = chosen ?? null
        const shell = p
          ? { range: p.range(), rangeLabel: p.label(), period: await periodProp(c, key, p) }
          : {
              range: rangeOf(e.query.range),
              rangeLabel: rangeLabel(c, e.query.range),
              period: null,
            }
        return page(ctx, e, SCREEN(key), { ...shell, ...data, filters, limit: C.LIMIT })
      })
  }
  index(ctx: HttpContext) {
    return open(ctx, 'admin.reports.index', {}, async (e) => {
      const on = await e.features()
      const base = `${ctx.request.protocol()}://${ctx.request.host()}`
      const l = e.c.locale
      const uri: Record<string, string> = { branchesWeekly: 'branches-weekly' }
      return page(ctx, e, 'Admin/Reports/Index', {
        reports: C.REPORTS.filter(
          (r) => P.allows(e.user, r.section) && (!FEATURE[r.key] || on[FEATURE[r.key]])
        ).map((r) => ({
          key: r.key,
          category: r.category,
          title: t(l, r.title),
          desc: t(l, r.desc),
          icon: r.icon,
          href: `${base}/admin/reports/${uri[r.key] ?? r.key}`,
        })),
        categories: Object.fromEntries(Object.entries(C.CATEGORIES).map(([k, v]) => [k, t(l, v)])),
      })
    })
  }
  sales(ctx: HttpContext) {
    return open(ctx, 'admin.reports.sales', {}, async (e) =>
      page(ctx, e, 'Admin/Reports/Sales', await pluck(salesReport(e), 'report'))
    )
  }
  feed(ctx: HttpContext) {
    return open(ctx, 'admin.reports.feed', {}, async (e) =>
      json(ctx, 200, { ...(await pluck(salesReport(e), 'report')), updated_at: his(e.c.now) })
    )
  }

  /** GET /admin/dashboard — DashboardController::admin */
  dashboard(ctx: HttpContext) {
    // اختبارُ الشريط الجانبيّ (t4) يطلب جسمًا ملتقَطًا من Laravel بترويسةٍ صريحة
    if (DIAGNOSTICS && ctx.request.header('x-t4-passthrough')) return new T4Controller().entry(ctx)
    return open(ctx, 'admin.dashboard', {}, async (e) => {
      const { branch } = await Sales.tillOf(e.c, e.session.current_branch)
      const base = `${ctx.request.protocol()}://${ctx.request.host()}/`
      const dismissed = e.session.phone_review_dismissed?.[e.c.bid]?.[e.user.id] ?? null
      return page(
        ctx,
        e,
        'Admin/Dashboard',
        await dashboardPage(e.c, e.query, {
          branch,
          display: e.session.display_currency ?? null,
          phoneReviewDismissed: dismissed !== null,
          link: (route) => base + String(ziggy.routes[route]?.uri ?? '').replace(/^\//, ''),
        })
      )
    })
  }
  /** GET /admin/dashboard/stats — DashboardController::adminStats */
  dashboardStats(ctx: HttpContext) {
    return open(ctx, 'admin.dashboard.stats', {}, async (e) => {
      const { branch } = await Sales.tillOf(e.c, e.session.current_branch)
      const display = e.session.display_currency ?? null
      const stats = await Dashboard.snapshot(e.c, e.query, branch, display)
      return json(ctx, 200, { ...stats, updated_at: his(e.c.now) })
    })
  }

  costs(ctx: HttpContext) {
    return open(ctx, 'admin.reports.costs', {}, async (e) => {
      mayRead(e, 'costs')
      const f = filtersFor(e.c, 'costs', e.query)
      const data = await Costs.costs(e.c, f)
      const s = data.scope
      return page(ctx, e, 'Admin/Reports/Costs', {
        ...data,
        period: await periodProp(e.c, 'costs', f._period!),
        filters: {
          from: s.from,
          to: s.to,
          branch_id: s.branch_id === null ? null : String(s.branch_id),
          category: s.category,
        },
      })
    })
  }
  costLines(ctx: HttpContext) {
    return open(ctx, 'admin.reports.costs.lines', {}, async (e) => {
      mayRead(e, 'costs')
      const scope = await Costs.scopeOf(e.c, filtersFor(e.c, 'costs', e.query))
      const given = e.query.account_id
      let account: number | null = null
      if (typeof given === 'string' && given !== '') {
        const id = filterInt(given)
        if (
          id === false ||
          !(await one(
            e.c,
            sql`select 1 as x from accounts where business_id = ${e.c.bid} and accounts.id = ${id} limit 1`
          ))
        )
          throw new Abort(404)
        account = id
      }
      const pg = e.query.page
      return json(
        ctx,
        200,
        await Costs.drill(
          e.c,
          scope,
          account,
          pg === undefined ? 1 : typeof pg === 'string' ? intOf(pg) : pg === null ? 0 : 1
        )
      )
    })
  }
  waste(ctx: HttpContext) {
    return open(ctx, 'admin.reports.waste', {}, async (e) => {
      const c = e.c
      const p = periodFor(c, 'waste', e.query)!
      const from = p.fromDate()
      const to = p.toDate()
      const get = (k: string) => (truthy(e.query[k]) ? e.query[k] : null)
      const filters: Waste.Scope = {
        from,
        to,
        branch_id: get('branch_id'),
        category_id: get('category_id'),
        product_id: get('product_id'),
        reason: get('reason'),
      }
      const totals = await Waste.totals(c, filters)
      const previous =
        from !== null && to !== null
          ? await Waste.totals(c, { ...filters, ...Waste.previousWindow(from, to) })
          : null
      const opt = async (table: string, order: string, name: (r: any) => string) =>
        await q(
          c,
          sql`select *
      from ${raw(table)}
      where business_id = ${c.bid}${raw(table === 'categories' ? '' : ' and deleted_at is null')}
      order by ${raw(order)} asc`
        ).then((found) => found.map((r) => ({ value: r.id, label: name(r) })))
      return page(ctx, e, 'Admin/Reports/Waste', {
        totals,
        previous,
        change:
          previous !== null && previous.value > 0
            ? round(((totals.value - previous.value) / previous.value) * 100, 1)
            : null,
        byProduct: await Waste.groupedBy(c, 'product', filters),
        byCategory: await Waste.groupedBy(c, 'category', filters),
        byBranch: await Waste.groupedBy(c, 'branch', filters),
        byReason: await Waste.groupedBy(c, 'reason', filters),
        overTime: await Waste.overTime(c, filters),
        versusConsumption: await Waste.versusConsumption(c, filters),
        insights: await Waste.insights(c, filters),
        suspicious: await Waste.suspiciousRows(c),
        filters,
        period: await periodProp(c, 'waste', p),
        options: {
          branches: await opt('branches', 'id', (r) => r.name),
          categories: await opt('categories', 'name', (r) =>
            categoryName(c.locale, r.name, r.name_en)
          ),
          products: await opt('products', 'name', (r) => ln(c.locale, r.name, r.name_en)),
          reasons: C.WASTE_REASONS,
        },
      })
    })
  }

  /** GET /admin/reports/{report}/export/csv — ReportDownloadController::csv */
  exportCsv(ctx: HttpContext) {
    return exportReport(ctx, 'csv', 'CSV', async ({ c, key, period, data, money }) =>
      Buffer.from(csv(csvLines(c, key, period, data, money)), 'utf8')
    )
  }
  /** GET /admin/reports/{report}/export/xlsx — ReportDownloadController::xlsx */
  exportXlsx(ctx: HttpContext) {
    return exportReport(ctx, 'xlsx', 'Excel', async ({ c, key, period, data, money, business }) => {
      const book = await reportWorkbook(c, key, period, data, business, money)
      return book.bytes()
    })
  }
  /** ExportController وReportExportController: القوائمُ ملفًّا. CSV بلا سطرٍ في السجلّ، وExcel بسطر */
  static list(name: keyof typeof LISTS, route: string, log: string | null) {
    return (ctx: HttpContext) =>
      open(ctx, route, { export: true }, async (e) => {
        const month = name === 'expenses' ? ` — ${expensesMonth(e.c, e.query) ?? 'كل الشهور'}` : ''
        const record = async () => {
          if (log === null) return
          const links = name === 'orders' && e.query.channel === C.SALE.LINK_SOURCE
          await logActivity(ctx, e, 'report', links ? LINKS_LOG : log + month)
        }
        let data: Lists.Dataset
        try {
          data = await LISTS[name]({ ...e, query: await plainFilters(e, name, log !== null) })
        } catch (err) {
          // Laravel يكتب سطرَ السجلّ قبل بناء الملفّ، فيبقى وإن رُفض الرابط
          if (err instanceof Abort) await record()
          throw err
        }
        signal(ctx, e)
        if (log === null) return file(ctx, Lists.listFile(data, 'csv'), Lists.listCsv(data))
        await record()
        const book = await Lists.listXlsx(e.c, data, String(e.user.business?.name ?? ''))
        return file(ctx, Lists.listFile(data, 'xlsx'), book)
      })
  }
  /** GET /admin/export/reports — ExportController::reports: ملخّصُ المبيعات CSV. لا يكتب شيئًا */
  /** ReportExportController::xlsx — ورقةُ تقرير المبيعات */
  salesXlsx(ctx: HttpContext) {
    const gate = { feature: C.SALES_EXPORT_FEATURE, export: true }
    return open(ctx, 'admin.reports.xlsx', gate, async (e) => {
      const { p, report } = await salesReport(e)
      const body = await salesBook(e.c, p, report, String(e.user.business?.name ?? ''))
      await logActivity(ctx, e, 'report', 'صدّر تقرير المبيعات (Excel)')
      signal(ctx, e)
      const parts = [...p.fileParts(), ...(p.preset ? [ymd(e.c.now)] : [])]
      return file(ctx, filename('sales-report', parts, 'xlsx'), body)
    })
  }
  exportSales(ctx: HttpContext) {
    return open(
      ctx,
      'admin.export.reports',
      { feature: C.SALES_EXPORT_FEATURE, export: true },
      async (e) => {
        const { p, report: r } = await salesReport(e)
        const c = e.c
        const l = c.locale
        const m = (v: number) => numberFormat(v, 3).replaceAll(',', '')
        const T0 = (s: string) => t(l, s)
        const rows: unknown[][] = [
          [T0('العنصر'), T0('القيمة 1'), T0('القيمة 2')],
          [T0('الفرع'), r.branchName, ''],
          [T0('القناة'), r.channel === null ? T0('كل القنوات') : channelLabel(c, r.channel), ''],
        ]
        if (r.boutiques.length) rows.push([T0('نطاق التقرير'), r.boutiqueLabel, ''])
        rows.push(
          [T0('الفترة'), p.label(), ''],
          ['', '', ''],
          [T0('— المؤشرات الرئيسية —'), '', ''],
          [T0('المؤشر'), T0('القيمة'), '']
        )
        for (const s of Sales.rowsFor(c, r))
          rows.push([s.label, s.money ? m(s.value) : s.value, ''])
        rows.push(
          ['', '', ''],
          [T0('— المبيعات —'), '', ''],
          [T0('الفترة'), T0('المبيعات'), T0('عدد الطلبات')]
        )
        r.salesSeries.full.forEach((label, i) => {
          const v = r.salesSeries.data[i]
          if (v !== null) rows.push([label, m(v), r.salesSeries.counts[i] ?? 0])
        })
        rows.push(['', '', ''], [T0('— توزيع وسائل الدفع —'), '', ''])
        if (r.boutique !== null)
          rows.push([T0('لا يُنسب إلى بوتيك: الدفع يُسجَّل على الطلب كاملًا.'), '', ''])
        else {
          rows.push([T0('الوسيلة'), T0('الإجمالي'), T0('عدد العمليات')])
          for (const x of await Sales.paymentBreakdown(c, p, r.channel, r.branchId))
            rows.push([x.name, m(x.total), x.count])
        }
        rows.push(
          ['', '', ''],
          [T0('— الأكثر مبيعًا —'), '', ''],
          [T0('المنتج'), T0('المُباع'), T0('الإيراد')]
        )
        for (const x of r.topSellingProducts) rows.push([x.name, x.sold, m(x.revenue)])
        return file(
          ctx,
          `abadpos-sales-report-${p.fileParts().join('-')}-${ymd(c.now)}.csv`,
          csv(rows)
        )
      }
    )
  }
}
