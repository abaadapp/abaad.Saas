/**
 * T12 — لوحة المنصّة (super-admin/*): القراءة أوّلًا. كلّ ما لا يُنقل بأمانة يُرجَع 501 «غير منقول» ولا يُختلق.
 * الحرّاس في t12/guard.ts (super: role:super_admin — sales: role:platform_sales + tenant).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K } from '../t4/env.js'
import { renderShell } from './t4_controller.js'
import { platformGuard, type Kind } from '../t12/guard.js'
import { C12, featureMapNoBusiness, pinNormalizedUrl, platformCurrency } from '../t12/shared.js'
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
}
