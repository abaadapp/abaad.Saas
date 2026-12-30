/**
 * C2 — ملفّا CSV لشركات المنصّة وفواتيرها (ExportController) — وصفحةُ التقارير من متحكّمها المولَّد. فوق باب C12 وقوائمه،
 * وكاتبِ CSV في reports/lists.ts. يُنسخ إلى server/app/reports/platform_reports.ts حيث يوجد C12 (c2/hooks.py).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { bagOf } from '../platform_accounts/controllers/pages.js'
import { platform, type Reply } from '../platform_accounts/http.js'
import { str, truthy, type P } from '../platform_accounts/support/ctx.js'
import * as Views from '../platform_accounts/support/views.js'
import { listWhere, strOf } from '../t12/businesses.js'
import type { Ent } from '../t12/query.js'
import { listCsv, listFile, type Dataset } from './lists.js'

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
