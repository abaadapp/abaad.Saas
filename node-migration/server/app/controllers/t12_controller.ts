/**
 * T12 — لوحة المنصّة (super-admin/*): القراءة أوّلًا. كلّ ما لا يُنقل بأمانة يُرجَع 501 «غير منقول» ولا يُختلق.
 * الحرّاس في t12/guard.ts (super: role:super_admin — sales: role:platform_sales + tenant).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K } from '../t4/env.js'
import { renderShell } from './t4_controller.js'
import { platformGuard, type Kind } from '../t12/guard.js'
import { C12, featureMapNoBusiness, pinNormalizedUrl, platformCurrency, queryGet, queryPairs } from '../t12/shared.js'
import { localeFor } from './t4_controller.js'
import { tr } from '../t5/lang.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import { rawurlencode } from '../t5/php.js'
import { roundN } from '../t5/round.js'

async function page(ctx: HttpContext, route: string, kind: Kind, component: string, build: (g: { user: any; session: any }) => Promise<Record<string, any>>) {
  const g = await platformGuard(ctx, route, kind)
  if ('stop' in g) return g.stop
  const props = await build(g as any)
  if (!pinNormalizedUrl(ctx)) return ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent('bracketed query keys (parse_str arrays)')).send('T12: not ported')
  return renderShell(ctx, g.user, g.session, component, props, null, featureMapNoBusiness())
}
const withCurrency = async (props: Record<string, any>) => ({ ...props, currency: await platformCurrency() })
const nowLocal = `(now() at time zone '${K.APP_TZ}')`

export default class T12Controller {
  /** flower-shops/*: تحويلات بلا صفحة (Closure في web.php) — 302 إلى مسار الشركات */
  async flowerShops(ctx: HttpContext) {
    const g = await platformGuard(ctx, 'super-admin.flower-shops', 'super')
    if ('stop' in g) return g.stop
    const base = `${ctx.request.protocol()}://${ctx.request.host()}/super-admin/businesses`
    const id = ctx.params.id as string | undefined
    const tail = ctx.request.url().endsWith('/edit') ? '/edit' : ''
    if (id !== undefined) return ctx.response.redirect().status(302).toPath(`${base}/${rawurlencode(id)}${tail}`)
    if (ctx.request.url().endsWith('/create')) return ctx.response.redirect().status(302).toPath(`${base}/create`)
    return ctx.response.redirect().status(302).toPath(`${base}?type=${rawurlencode('محل ورود')}`)
  }

  /** SectorController::index */
  async sectorsIndex(ctx: HttpContext) {
    return page(ctx, 'super-admin.sectors.index', 'super', 'Platform/Sectors/Index', async () => {
      const rows = (
        await db.query(
          `select s.*, (select count(*) from plans p where p.sector_id = s.id) as plans_count,
                  (select count(*) from businesses b where b.sector_id = s.id and b.is_demo = false) as businesses_count
             from sectors s order by s.sort, s.id`
        )
      ).rows
      return withCurrency({
        sectors: rows.map((s: any) => ({
          id: Number(s.id), code: s.code, name: s.name, name_en: s.name_en,
          icon: C12.sectorIcons.includes(s.icon) ? s.icon : 'store',
          sort: Number(s.sort ?? 0), active: Boolean(s.active),
          system: C12.sectorSystems[s.system]?.name ?? s.system,
          plans_count: Number(s.plans_count), businesses_count: Number(s.businesses_count),
        })),
        icons: C12.sectorIcons,
      })
    })
  }

  /** CrmController::dashboard */
  async crmDashboard(ctx: HttpContext) {
    return page(ctx, 'super-admin.crm.dashboard', 'sales', 'Platform/Crm/Dashboard', async ({ user }) => {
      const by: Record<string, number> = {}
      for (const r of (await db.query('select stage, count(*) n from crm_leads group by stage')).rows) by[r.stage] = Number(r.n)
      const one = async (sql: string, p: any[] = []) => Number((await db.query(sql, p)).rows[0].c)
      const ACTIVE = C12.crmActive
      const won = by[C12.crmStages.won] ?? 0, lost = by[C12.crmStages.lost] ?? 0, closed = won + lost
      return {
        metrics: {
          total: await one('select count(*) c from crm_leads'),
          active: await one('select count(*) c from crm_leads where status = $1', [ACTIVE]),
          new: by[C12.crmStages.new] ?? 0,
          interested: by[C12.crmStages.interested] ?? 0,
          qualified: by[C12.crmStages.qualified] ?? 0,
          trial: by[C12.crmStages.trial] ?? 0,
          quotation: by[C12.crmStages.quotation] ?? 0,
          won, lost,
          conversionRate: closed > 0 ? roundN((won / closed) * 100, 1) : null,
          overdueFollowUps: await one(`select count(*) c from crm_leads where status = $1 and next_follow_up_at is not null and next_follow_up_at < ${nowLocal}`, [ACTIVE]),
          overdueTasks: await one(`select count(*) c from crm_tasks where status = 'open' and due_at < ${nowLocal}`),
          unassigned: await one('select count(*) c from crm_leads where status = $1 and assigned_to is null', [ACTIVE]),
        },
        mine: {
          leads: await one('select count(*) c from crm_leads where status = $1 and assigned_to = $2', [ACTIVE, user.id]),
          tasks: await one("select count(*) c from crm_tasks where status = 'open' and assigned_to = $1", [user.id]),
          overdue: await one(`select count(*) c from crm_tasks where status = 'open' and assigned_to = $1 and due_at < ${nowLocal}`, [user.id]),
        },
      }
    })
  }

  /** CrmController::tasks */
  async crmTasks(ctx: HttpContext) {
    return page(ctx, 'super-admin.crm.tasks', 'sales', 'Platform/Crm/Tasks', async ({ user, session }) => {
      const locale = await localeFor(user, session)
      const pairs = queryPairs(ctx)
      const scope = queryGet(pairs, 'scope') ?? 'open'
      const late = `t.due_at < ${nowLocal}`
      const where = scope === 'overdue' ? `t.status = 'open' and ${late}` : scope === 'mine' ? `t.status = 'open' and t.assigned_to = $1` : scope === 'done' ? `t.status = 'done'` : `t.status = 'open'`
      const params = scope === 'mine' ? [user.id] : []
      const total = Number((await db.query(`select count(*) c from crm_tasks t where ${where}`, params)).rows[0].c)
      const perPage = 20
      const pageNo = resolvePage(queryGet(pairs, 'page'))
      const rows = (
        await db.query(
          `select t.*, to_char(t.due_at, 'YYYY-MM-DD HH24:MI') as due_fmt, (t.status = 'open' and ${late}) as is_overdue, u.name as assignee_name,
                  l.id as l_id, l.name as l_name, l.business_name as l_bname, l.phone as l_phone, l.phone_raw as l_raw, l.stage as l_stage
             from crm_tasks t left join users u on u.id = t.assigned_to and u.deleted_at is null left join crm_leads l on l.id = t.lead_id
            where ${where} order by t.due_at limit ${perPage} offset ${(pageNo - 1) * perPage}`,
          params
        )
      ).rows
      const one = async (sql: string, p: any[] = []) => Number((await db.query(sql, p)).rows[0].c)
      return {
        tasks: rows.map((t: any) => ({
          id: Number(t.id), title: t.title, status: t.status, statusLabel: tr(locale, C12.crm.taskStatusLabel[t.status] ?? t.status),
          priority: t.priority, priorityLabel: tr(locale, C12.crm.taskPriorityLabel[t.priority] ?? t.priority),
          assignee: t.assignee_name ?? null, dueAt: t.due_fmt, overdue: Boolean(t.is_overdue), notes: t.notes,
          lead: t.l_id === null ? null : { id: Number(t.l_id), name: String(t.l_name || t.l_bname || t.l_raw || t.l_phone || ''), stage: tr(locale, C12.crm.stageLabel[t.l_stage] ?? t.l_stage), url: `${ctx.request.protocol()}://${ctx.request.host()}/super-admin/crm/leads/${t.l_id}` },
        })),
        pagination: paginateMeta(total, perPage, pageNo, rows.length, ctx.request.completeUrl(false), pairs),
        scope,
        counts: {
          open: await one("select count(*) c from crm_tasks where status = 'open'"),
          overdue: await one(`select count(*) c from crm_tasks where status = 'open' and due_at < ${nowLocal}`),
          mine: await one("select count(*) c from crm_tasks where status = 'open' and assigned_to = $1", [user.id]),
          done: await one("select count(*) c from crm_tasks where status = 'done'"),
        },
      }
    })
  }
}
