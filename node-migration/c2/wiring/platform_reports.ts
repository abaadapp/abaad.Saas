/**
 * C2 — تقاريرُ المنصّة (PageController::reports وreportsFeed) وملفّا CSV للشركات والفواتير (ExportController). فوق باب C12 وقوائمه، وسلسلةِ إيرادات T12،
 * وكاتبِ CSV في reports/lists.ts. يُنسخ إلى server/app/reports/platform_reports.ts حيث يوجد C12 (c2/hooks.py).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { bagOf } from '../platform_accounts/controllers/pages.js'
import { platform, type Reply } from '../platform_accounts/http.js'
import { num, str, truthy, type P, type Row } from '../platform_accounts/support/ctx.js'
import * as Views from '../platform_accounts/support/views.js'
import { listWhere, strOf } from '../t12/businesses.js'
import { revenueSeries } from '../t12/dashboard.js'
import type { Ent } from '../t12/query.js'
import { platformCurrency } from '../t12/shared.js'
import { appNow } from './context.js'
import { listCsv, listFile, type Dataset } from './lists.js'
import { his, round } from './php.js'

const ACTIVE = 'نشط'

/** groupBy بترتيب أوّل ظهور؛ واسمٌ كلُّه رقمٌ يصير مفتاحُه في PHP عددًا */
function groupByPlan(x: P, rows: Row[]) {
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const name = row.plan_name ?? x.__('بدون باقة')
    groups.set(name, [...(groups.get(name) ?? []), row])
  }
  return [...groups].map(([name, members]) => ({
    name: /^(0|-?[1-9]\d{0,14})$/.test(name) ? Number(name) : name,
    members,
  }))
}

/** PageController::planSummary — الاشتراكاتُ النشطة بباقاتها */
async function planSummary(x: P) {
  const rows = await x.q(
    `select s.amount, (select name from plans where id = s.plan_id) as plan_name
       from subscriptions s where s.status = $1`,
    [ACTIVE]
  )
  return groupByPlan(x, rows).map(({ name, members }) => {
    const monthly = members.reduce((total, s) => total + num(s.amount), 0)
    return {
      plan: name,
      subs: members.length,
      monthly,
      yearly: monthly * 12,
      pct: round((members.length / rows.length) * 100),
    }
  })
}

/** PageController::reportsPayload */
async function payload(x: P) {
  const money = await Views.money(x)
  const paid = await x.value('select sum(amount) from invoices where status = $1', [Views.PAID])
  // `select *` كما في Laravel: بلا ORDER BY فترتيبُ الباقات ترتيبُ القاعدة في النظامين
  const shops = await x.q(
    `select b.*, (select name from plans where id = b.plan_id) as plan_name
       from businesses b where ${Views.REAL}`
  )
  const plans = groupByPlan(x, shops)
  const card = (title: string, desc: string, icon: string, color: string, value: string) => ({
    title: x.__(title),
    desc: x.__(desc),
    icon,
    color,
    value,
  })
  // المشتركون وفي التجربة والمنتهية معًا = كلُّ شركةٍ حقيقيّة (Demo::subscriptionStats)
  const real = String(shops.length)
  const logs = String(await x.value('select count(*) from activity_logs'))
  return {
    cards: [
      card(
        'تقرير الإيرادات',
        'إجمالي إيرادات الاشتراكات',
        'wallet',
        'primary',
        money(num(paid))
      ),
      card(
        'تقرير الاشتراكات',
        'الاشتراكات النشطة والمنتهية',
        'refresh-cw',
        'success',
        real
      ),
      card('تقرير الشركات', 'الشركات المسجلة في المنصة', 'building-2', 'info', real),
      card('تقرير الأنشطة', 'سجل الأنشطة والعمليات', 'activity', 'warning', logs),
    ],
    revenueSeries: await revenueSeries(x.locale),
    planDistribution: {
      labels: plans.map((g) => g.name),
      series: plans.map((g) => g.members.length),
    },
    planSummary: await planSummary(x),
  }
}

/** Exports::csv — بلا سطرٍ في السجلّ */
const download = (ctx: HttpContext, build: (x: P, bag: Ent[]) => Promise<Dataset>) =>
  platform(ctx, async (x, _request, http): Promise<Reply> => {
    const bag = bagOf(http)
    const data = await build(x, bag)
    const token = strOf(bag, 'download_token') ?? ''
    if (/^[A-Za-z0-9]{6,40}$/.test(token))
      http.response.plainCookie('download_token', token, {
        encode: false,
        maxAge: 60,
        expires: new Date(Date.now() + 60000),
        path: '/',
        httpOnly: false,
        secure: false,
        sameSite: 'lax',
      })
    return {
      file: Buffer.from(listCsv(data), 'utf8'),
      type: 'text/csv; charset=UTF-8',
      name: listFile(data, 'csv'),
    }
  })
const plain = { branch: null, filters: [], totals: [] }

export default class PlatformReportsController {
  index(ctx: HttpContext) {
    return platform(ctx, async (x) => ({ page: 'Platform/Reports/Index', props: await payload(x) }))
  }
  feed(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const data = await payload(x)
      return { json: { ...data, currency: await platformCurrency(), updated_at: his(appNow()) } }
    })
  }
  businesses(ctx: HttpContext) {
    return download(ctx, async (x, bag) => {
      const params: any[] = []
      const { where, order } = listWhere(bag, params)
      const rows = await x.q(
        `select b.*, p.name as plan_name,
                (select u.email from users u where u.business_id = b.id and u.role = 'admin' and u.deleted_at is null order by u.id limit 1) as owner_email
           from businesses b left join plans p on p.id = b.plan_id
          where ${where.join(' and ')} order by ${order}`,
        params
      )
      const heads = ['الشركة', 'النوع', 'المالك', 'الهاتف', 'البريد', 'المدينة', 'الباقة', 'الحالة']
      return {
        ...plain,
        fileParts: [Views.today()],
        title: x.__('الشركات'),
        file: 'businesses',
        columns: [
          ...heads.map((label) => ({ label: x.__(label), kind: 'text' as const })),
          { label: x.__('الفروع'), kind: 'int' as const },
          { label: x.__('التسجيل'), kind: 'date' as const },
        ],
        rows: rows.map((b) => ({
          cells: [
            b.name,
            b.type,
            b.owner_name,
            b.phone,
            b.owner_email ?? b.email,
            b.city,
            b.plan_name ?? '—',
            x.__(str(b.status)),
            b.branches_count,
            Views.day(b.starts_at) ?? '—',
          ],
          fill: null,
        })),
      } as Dataset
    })
  }
  invoices(ctx: HttpContext) {
    return download(ctx, async (x, bag) => {
      const list = await Views.invoiceRows(x, bag)
      return {
        ...plain,
        fileParts: [Views.today()],
        title: x.__('فواتير الاشتراكات'),
        file: 'subscription-invoices',
        columns: [
          { label: x.__('رقم الفاتورة'), kind: 'text' },
          { label: x.__('الشركة'), kind: 'text' },
          { label: x.__('الباقة'), kind: 'text' },
          { label: x.__('المبلغ') + ' (OMR)', kind: 'money' },
          { label: x.__('التاريخ'), kind: 'date' },
          { label: x.__('الحالة'), kind: 'text' },
        ],
        rows: list.rows.map((i) => ({
          cells: [
            i.number,
            i.business,
            i.plan,
            i.amount,
            i.date,
            truthy(i.status) ? x.__(str(i.status)) : '',
          ],
          fill: null,
        })),
      } as Dataset
    })
  }
}
