/** C4 — سجلُّ نشاط الموظّفين: ActivityController::adminIndex، ويقرؤه أيضًا قسمُ «النشاط» في الإعدادات */
import { type LaravelRequest } from '../core/validation/index.js'
import { str, trim } from '../core/validation/php.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import { db } from '../t4/env.js'
import { C } from './constants.js'
import { diffForHumans } from './human.js'
import type { Ctx, Reply } from './http.js'
import * as P from './permissions.js'
import { scalar } from './rows.js'

const PER_PAGE = 15
export async function activityData(c: Ctx, request: LaravelRequest) {
  const term = trim(str(request.input('q')).replaceAll('%', ''))
  const action = str(request.input('action'))
  const params: unknown[] = [c.bid, C.TILL_REVIEW_SUBJECT]
  const bind = (v: unknown) => `$${params.push(v)}`
  let where = `l.business_id = $1 and l.impersonator_id is null
    and (l.user_id not in (select id from users where role in ('admin', 'super_admin') and deleted_at is null) or l.subject_type = $2)`
  // till_review_owner_only: مراجعاتُ الصندوق لصاحب النشاط
  if (!P.isSuperAdmin(c.user) && !P.isOwner(c.user))
    where += ' and l.subject_type is distinct from $2'
  if (term !== '' && term !== '0') {
    const like = bind(`%${term}%`)
    // ما تُخفى مبالغُه لا يُبحث فيه: نتيجةُ البحث تفشيها
    const hidden = P.readsBoutiqueDues(c.user)
      ? ''
      : ` and (l.subject_type is null or not (l.subject_type = any(${bind(C.BOUTIQUE_SUBJECTS)})))`
    where += ` and ((l.description ilike ${like}${hidden}) or l.user_name ilike ${like})`
  }
  if (action !== '' && action !== '0') where += ` and l.action = ${bind(action)}`
  const total = await scalar(
    `select count(*)::int as n from activity_logs l where ${where}`,
    params
  )
  const page = resolvePage(request.input('page') === null ? undefined : str(request.input('page')))
  const { rows } = await db.query(
    `select l.*, to_char(l.created_at, 'YYYY-MM-DD HH24:MI:SS') as at, to_char(now() at time zone '${C.APP_TZ}', 'YYYY-MM-DD HH24:MI:SS') as now
       from activity_logs l where ${where} order by l.id desc limit ${PER_PAGE} offset ${bind((page - 1) * PER_PAGE)}`,
    params
  )
  const query = [...request.all.entries()].map(
    ([k, v]) => [String(k), v === null ? null : str(v)] as [string, string | null]
  )
  const filters = Object.fromEntries(
    query
      .filter(([k]) => k === 'q' || k === 'action')
      .sort(([a], [b]) => (a === b ? 0 : a === 'q' ? -1 : 1))
  )
  const url = `${c.http.request.protocol()}://${c.http.request.host()}${c.http.request.url()}`
  return {
    logs: rows.map((l) => ({
      user: l.user_name,
      action: l.action,
      description: P.activityText(l.subject_type, l.description, c.user),
      via: l.impersonator_name,
      icon: l.icon,
      color: l.color,
      ip: l.ip,
      time: l.at?.slice(0, 16) ?? null,
      ago: l.at ? diffForHumans(l.at, l.now, c.locale) : null,
    })),
    pagination: paginateMeta(total, PER_PAGE, page, rows.length, url, query),
    filters: Object.keys(filters).length ? filters : [],
  }
}
export const index = async (c: Ctx, request: LaravelRequest): Promise<Reply> => ({
  page: 'Admin/Activity',
  props: await activityData(c, request),
})
