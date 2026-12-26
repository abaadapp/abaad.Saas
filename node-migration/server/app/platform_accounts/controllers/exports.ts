/** C12 — ReportExportController: الشركاتُ وفواتيرُ الاشتراكات ملفَّ Excel — بكاتب C2 نفسه (reports/xlsx.ts) */
import type { HttpContext } from '@adonisjs/core/http'
import { appNow, type Ctx } from '../../reports/context.js'
import { listFile, listXlsx, type Dataset } from '../../reports/lists.js'
import { listWhere, strOf } from '../../t12/businesses.js'
import type { Ent } from '../../t12/query.js'
import { platform } from '../http.js'
import { num, str, truthy, type P } from '../support/ctx.js'
import { round3 } from '../support/money.js'
import { bagOf } from './pages.js'
import * as V from '../support/views.js'
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const download = (ctx: HttpContext, log: string, build: (x: P, bag: Ent[]) => Promise<Dataset>) => platform(ctx, async (x, _r, c) => {
  const bag = bagOf(c), token = strOf(bag, 'download_token') ?? ''
  await x.log('report', log)
  const data = await build(x, bag), at: Ctx = { db: x.plain as any, bid: 0, locale: x.locale as any, user: x.user as any, now: appNow(), cap: null }
  if (/^[A-Za-z0-9]{6,40}$/.test(token)) c.response.plainCookie('download_token', token, { encode: false, maxAge: 60, expires: new Date(Date.now() + 60000), path: '/', httpOnly: false, secure: false, sameSite: 'lax' })
  return { file: await listXlsx(at, data, 'Abad POS'), type: XLSX, name: listFile(data, 'xlsx') }
})

export default class ExportsController {
  businesses(ctx: HttpContext) {
    return download(ctx, 'صدّر الشركات (Excel)', async (x, bag) => {
      const params: any[] = [], { where, order } = listWhere(bag, params), status = strOf(bag, 'status')
      const rows = await x.q(`select b.*, p.name as plan_name, (select u.email from users u where u.business_id = b.id and u.role = 'admin' and u.deleted_at is null order by u.id limit 1) as owner_email from businesses b left join plans p on p.id = b.plan_id where ${where.join(' and ')} order by ${order}`, params)
      return {
        title: x.__('الشركات'), file: 'businesses', fileParts: [V.today()], branch: null,
        filters: [[x.__('البحث'), V.term(bag)], [x.__('النوع'), strOf(bag, 'type')], [x.__('الباقة'), strOf(bag, 'plan')], [x.__('الحالة'), status === null ? null : x.__(status)]],
        columns: ([['الشركة', 'text'], ['النوع', 'text'], ['المالك', 'text'], ['الهاتف', 'text'], ['البريد', 'text'], ['المدينة', 'text'], ['الباقة', 'text'], ['الحالة', 'text'], ['الفروع', 'int'], ['التسجيل', 'date']] as const).map(([label, kind]) => ({ label: x.__(label), kind })),
        rows: rows.map((b) => ({ cells: [b.name, b.type, b.owner_name, b.phone, b.owner_email ?? b.email, b.city, b.plan_name ?? '—', x.__(str(b.status)), b.branches_count, V.day(b.starts_at) ?? '—'], fill: null })) as any,
        totals: [[x.__('عدد الشركات'), rows.length, 'int']],
      }
    })
  }
  invoices(ctx: HttpContext) {
    return download(ctx, 'صدّر فواتير الاشتراكات (Excel)', async (x, bag) => {
      const list = await V.invoiceRows(x, bag), sum = (status: string) => round3(list.rows.filter((i) => i.status === status).reduce((n, i) => n + num(i.amount), 0)), omr = (label: string) => x.__(label) + ' (OMR)'
      return {
        title: x.__('فواتير الاشتراكات'), file: 'subscription-invoices', fileParts: [V.today()], branch: null, filters: [[x.__('البحث'), list.q], [x.__('الحالة'), truthy(list.status) ? x.__(list.status!) : null]],
        columns: [{ label: x.__('رقم الفاتورة'), kind: 'text' }, { label: x.__('الشركة'), kind: 'text' }, { label: x.__('الباقة'), kind: 'text' }, { label: omr('المبلغ'), kind: 'money' }, { label: x.__('التاريخ'), kind: 'date' }, { label: x.__('الحالة'), kind: 'text' }],
        rows: list.rows.map((i) => ({ cells: [i.number, i.business, i.plan, i.amount, i.date, x.__(str(i.status))], fill: null })) as any,
        totals: [[omr('إجمالي المدفوع'), sum(V.PAID)], [omr('إجمالي غير المدفوع'), sum(V.UNPAID)], [x.__('عدد الفواتير'), list.rows.length, 'int']], totalsColumn: 3,
      }
    })
  }
}
