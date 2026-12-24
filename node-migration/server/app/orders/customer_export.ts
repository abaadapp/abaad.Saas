/** C8 — ملفُّ Excel الذي يُصدَّر من قائمة العملاء ويُقبل استيرادُه (CustomerImportExportController::exportXlsx). وملفُّ PDF عند C15 */
import type { LaravelRequest } from '../core/validation/index.js'
import { raw, sql } from '../reports/sql.js'
import { logActivity } from '../settings/activity.js'
import type { Ctx } from '../settings/http.js'
import { db } from '../t4/env.js'
import { filter, SORTS } from './customer_pages.js'
import type { Raw } from './gate.js'
import * as X from './support/ctx.js'
import { today } from './support/php.js'
import { PURCHASES } from './support/purchases.js'
import { workbook } from './support/workbook.js'

const COLUMNS = ['الاسم', 'الهاتف', 'البريد', 'العنوان', 'الفرع', 'النقاط', 'اللغة', 'تاريخ الميلاد']
const LANGUAGES: Record<string, string> = { ar: 'العربية', en: 'English' }
/** CustomerFlags::formatBirthday */
function birthday(c: Record<string, any>): string {
  if (c.birth_day === null || c.birth_month === null) return ''
  const two = (n: unknown) => String(n).padStart(2, '0')
  return `${two(c.birth_day)}/${two(c.birth_month)}${c.birth_year ? `/${c.birth_year}` : ''}`
}
/** Workbook::signal — كعكةٌ يقرؤها زرُّ التصدير ليعرف أنّ الملفّ بدأ (غير مشفّرة كما في Laravel) */
function signal(c: Ctx, token: unknown): void {
  if (typeof token !== 'string' || !/^[A-Za-z0-9]{6,40}$/.test(token)) return
  c.http.response.plainCookie('download_token', token, {
    encode: false,
    maxAge: 60,
    path: '/',
    httpOnly: false,
    secure: false,
    sameSite: 'lax',
  })
}
export async function xlsx(c: Ctx, request: LaravelRequest): Promise<Raw> {
  const r = X.reading(c)
  const q = X.queryOf(request)
  const people = await X.rows(
    r,
    sql`select x.*, b.name as branch_name from (
        select customers.*, ${PURCHASES}, row_number() over (order by ${raw(X.sortSql(q, SORTS, 'id desc'))}, id desc) as place ${await filter(r, q)}
      ) x left join branches b on b.id = x.branch_id and b.deleted_at is null order by x.place`
  )
  const rows = people.map((p) => [
    p.name,
    p.phone ?? '',
    p.email ?? '',
    p.address ?? '',
    p.branch_name ?? '',
    Number(p.points),
    LANGUAGES[p.language] ?? '',
    birthday(p),
  ])
  const body = workbook(c.t('العملاء'), [COLUMNS.map((x) => c.t(x)), ...rows])
  await logActivity(db, c, 'report', 'صدّر قائمة العملاء (Excel)')
  signal(c, q.download_token)
  return {
    raw: body,
    stream: true,
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    headers: { 'content-disposition': `attachment; filename=customers-import-${today()}.xlsx` },
  }
}
