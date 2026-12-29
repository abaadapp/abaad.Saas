/**
 * T12 — لوحة المنصّة (super-admin/*): القراءة أوّلًا. كلّ ما لا يُنقل بأمانة يُرجَع 501 «غير منقول» ولا يُختلق.
 * الحرّاس في t12/guard.ts (super: role:super_admin — sales: role:platform_sales + tenant).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K } from '../t4/env.js'
import { renderShell } from './t4_controller.js'
import { amendSession } from '../settings/session.js'
import { abortPage, platformGuard, type Kind } from '../t12/guard.js'
import { C12, featureMapNoBusiness, paginateBag, pinNormalizedUrl, platformCurrency, queryBag } from '../t12/shared.js'
import { phpValue, scalarOf } from '../t12/query.js'
import { localeFor } from './t4_controller.js'
import { tr } from '../t5/lang.js'
import { resolvePage } from '../t5/php.js'
import { rawurlencode } from '../t5/php.js'
import { roundN } from '../t5/round.js'
import { NotPortedData, platformShared } from '../t12/panel_props.js'
import * as dash from '../t12/dashboard.js'
import * as biz from '../t12/businesses.js'
import * as usr from '../t12/users.js'
import { diffForHumans } from '../t12/human.js'
import { phpJson } from '../t5/php.js'

async function page(ctx: HttpContext, route: string, kind: Kind, component: string, build: (g: { user: any; session: any }) => Promise<Record<string, any> | null>) {
  const g = await platformGuard(ctx, route, kind)
  if ('stop' in g) return g.stop
  if (!pinNormalizedUrl(ctx)) return ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent('unbalanced brackets in a query key (parse_str)')).send('T12: not ported')
  const props = await build(g as any)
  if (props === null) return ctx.response // الردّ أُرسل (abort)
  let shared: Record<string, any>
  try { shared = await platformShared(ctx, g.user, await localeFor(g.user, g.session)) } catch (e) {
    if (e instanceof NotPortedData) return ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(e.message)).send('T12: not ported')
    throw e
  }
  // Inertia::clearHistory() مرّةً بعد الدخول: العلامةُ تُستهلك من الجلسة كما يفعل Laravel، وإلّا مُحي سجلُّ المتصفّح في كلّ صفحة
  const { clear_history: clear, ...inertia } = g.session.inertia ?? {}
  if (clear && g.sid) {
    ctx.inertia.clearHistory()
    await amendSession(g.sid, { put: { inertia: Object.keys(inertia).length ? inertia : [] } })
  }
  return renderShell(ctx, g.user, g.session, component, { ...props, ...shared }, null, featureMapNoBusiness())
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
    if (id !== undefined) return ctx.response.redirect().clearQs().status(302).toPath(`${base}/${rawurlencode(id)}${tail}`)
    if (ctx.request.url().endsWith('/create')) return ctx.response.redirect().clearQs().status(302).toPath(`${base}/create`)
    return ctx.response.redirect().clearQs().status(302).toPath(`${base}?type=${rawurlencode('محل ورود')}`)
  }

  /** DashboardController::superStats — JSON: البطاقات والرسمان + updated_at */
  async dashboardStats(ctx: HttpContext) {
    const g = await platformGuard(ctx, 'super-admin.dashboard.stats', 'super')
    if ('stop' in g) return g.stop
    const locale = await localeFor(g.user, g.session)
    const body = { ...(await dash.platformMetrics(locale)), updated_at: (await db.query(`select to_char(${nowLocal}, 'HH24:MI:SS') n`)).rows[0].n }
    return ctx.response.status(200).header('content-type', 'application/json').send(phpJson(body))
  }

  /** BusinessController::index */
  async businessesIndex(ctx: HttpContext) {
    return page(ctx, 'super-admin.businesses.index', 'super', 'Platform/Businesses/Index', async () => {
      const bag = queryBag(ctx)!
      const params: any[] = []
      const { where, order } = biz.listWhere(bag, params)
      const sortP = biz.sortParams(bag)
      const total = await biz.totalOf(where, params)
      const perPage = 10
      const pg = scalarOf(bag, 'page')
      const pageNo = resolvePage(pg === 'array' || pg === null ? undefined : pg)
      const businesses = await biz.indexRows(where, order, params, perPage, (pageNo - 1) * perPage)
      const filters: Record<string, any> = {}
      for (const k of ['q', 'type', 'plan', 'status']) { const e = bag.find((x) => x[0] === k); if (e) filters[k] = phpValue(e[1]) }
      // Inertia::render مباشرةً (لا page() فلا currency)
      return ({
        businesses,
        pagination: paginateBag(total, perPage, pageNo, businesses.length, ctx.request.completeUrl(false), bag),
        filters: { ...filters, sort: sortP.sort, dir: sortP.dir },
        sorts: Object.keys(biz.SORTS),
        options: await biz.filterOptions(),
        purge: biz.purgeEnabled(),
        selfSignups: { stats: await biz.selfSignupStats(), recent: await biz.selfSignupRecent(5) },
      })
    })
  }

  /** UserController::index */
  async usersIndex(ctx: HttpContext) {
    return page(ctx, 'super-admin.users.index', 'super', 'Platform/Users/Index', async ({ user, session }) => {
      const locale = await localeFor(user, session)
      const bag = queryBag(ctx)!
      const params: any[] = []
      const { where, order } = usr.userWhere(bag, params)
      const sortP = usr.userSortParams(bag)
      const total = await usr.userTotal(where, params)
      const perPage = 10
      const pg = scalarOf(bag, 'page')
      const pageNo = resolvePage(pg === 'array' || pg === null ? undefined : pg)
      const users = await usr.userRows(locale, where, order, params, perPage, (pageNo - 1) * perPage)
      const filters: Record<string, any> = {}
      for (const k of ['q', 'role', 'status']) { const e = bag.find((x) => x[0] === k); if (e) filters[k] = phpValue(e[1]) }
      return {
        users,
        pagination: paginateBag(total, perPage, pageNo, users.length, ctx.request.completeUrl(false), bag),
        filters: { ...filters, sort: sortP.sort, dir: sortP.dir },
        sorts: Object.keys(usr.USER_SORTS),
        roles: usr.roleOptions(locale),
        businesses: await usr.realBusinessOptions(),
      }
    })
  }

  /** PageController::usersShow */
  async usersShow(ctx: HttpContext) {
    return page(ctx, 'super-admin.users.show', 'super', 'Platform/Users/Show', async ({ user, session }) => {
      const locale = await localeFor(user, session)
      const m = (await db.query('select u.*, b.name as bname, p.name as pname, to_char(u.last_login_at, \'YYYY-MM-DD HH24:MI\') login_fmt, to_char(u.created_at, \'YYYY-MM-DD\') cr_fmt from users u left join businesses b on b.id = u.business_id left join plans p on p.id = b.plan_id where u.id = $1 and u.deleted_at is null', [Number(ctx.params.id)])).rows[0]
      if (!m) { abortPage(ctx, 404); return null }
      const now = (await db.query(`select to_char(${nowLocal}, 'YYYY-MM-DD HH24:MI:SS') n`)).rows[0].n as string
      return withCurrency({
        user: {
          id: Number(m.id), name: m.name, email: m.email, phone: m.phone, business_id: m.business_id === null ? null : Number(m.business_id),
          business: m.bname ?? tr(locale, 'المنصة'), role: usr.roleLabel(locale, m.role), status: m.status, last_login: m.login_fmt ?? '—', created: m.cr_fmt ?? '—',
          role_key: m.role, business_plan: m.pname ?? null, can_enter: !(await usr.refusal({ ...m })),
        },
        activities: await usr.userActivities(locale, Number(m.id), now, diffForHumans),
        roles: usr.roleOptions(locale),
        businesses: await usr.allBusinessOptions(),
        permissions: await usr.permissionsFor(locale, { ...m }),
        permissions_manual: Array.isArray(m.permissions),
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
      const bag = queryBag(ctx)!
      const sc = scalarOf(bag, 'scope')
      // (string) على مصفوفة في Laravel: ErrorException ⇒ 500
      if (sc === 'array') throw new Error('Array to string conversion')
      const scope = sc ?? 'open'
      const late = `t.due_at < ${nowLocal}`
      const where = scope === 'overdue' ? `t.status = 'open' and ${late}` : scope === 'mine' ? `t.status = 'open' and t.assigned_to = $1` : scope === 'done' ? `t.status = 'done'` : `t.status = 'open'`
      const params = scope === 'mine' ? [user.id] : []
      const total = Number((await db.query(`select count(*) c from crm_tasks t where ${where}`, params)).rows[0].c)
      const perPage = 20
      const pg = scalarOf(bag, 'page')
      const pageNo = resolvePage(pg === 'array' || pg === null ? undefined : pg)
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
        pagination: paginateBag(total, perPage, pageNo, rows.length, ctx.request.completeUrl(false), bag),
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

  /** CrmController::pipeline */
  async crmPipeline(ctx: HttpContext) {
    return page(ctx, 'super-admin.crm.pipeline', 'sales', 'Platform/Crm/Pipeline', async ({ user, session }) => {
      const locale = await localeFor(user, session)
      const asg = scalarOf(queryBag(ctx)!, 'assignment')
      if (asg === 'array') throw new Error('Array to string conversion')
      const assignment = asg ?? 'all'
      const base = `${ctx.request.protocol()}://${ctx.request.host()}`
      const columns = []
      for (const stage of C12.crm.boardStages) {
        const where = assignment === 'mine' ? 'l.stage = $1 and l.assigned_to = $2' : assignment === 'unassigned' ? 'l.stage = $1 and l.assigned_to is null' : 'l.stage = $1'
        const params = assignment === 'mine' ? [stage, user.id] : [stage]
        const total = Number((await db.query(`select count(*) c from crm_leads l where ${where}`, params)).rows[0].c)
        const cards = (
          await db.query(
            `select l.*, u.name as assignee_name, p.name as plan_name,
                    to_char(l.next_follow_up_at, 'YYYY-MM-DD HH24:MI') as nf, to_char(l.last_contact_at, 'YYYY-MM-DD HH24:MI') as lc,
                    (l.status = $${params.length + 1} and l.next_follow_up_at is not null and l.next_follow_up_at < ${nowLocal}) as overdue
               from crm_leads l left join users u on u.id = l.assigned_to and u.deleted_at is null left join plans p on p.id = l.interested_plan_id
              where ${where} order by l.last_contact_at desc, l.id desc limit 50`,
            [...params, C12.crmActive]
          )
        ).rows
        columns.push({
          stage, label: tr(locale, C12.crm.stageLabel[stage]), tone: C12.crm.stageTone[stage], total, hidden: Math.max(0, total - 50),
          cards: cards.map((l: any) => ({
            id: Number(l.id), name: String(l.name || l.business_name || l.phone_raw || l.phone || ''), businessName: l.business_name,
            source: tr(locale, C12.crm.sourceLabel[l.source] ?? l.source), assignee: l.assignee_name ?? null, plan: l.plan_name ?? null,
            expectedValue: l.expected_value !== null ? Number(l.expected_value) : null, nextFollowUpAt: l.nf, followUpOverdue: Boolean(l.overdue), lastContactAt: l.lc,
            url: `${base}/super-admin/crm/leads/${l.id}`,
          })),
        })
      }
      return { columns, assignment, lostReasons: C12.crm.lostReasons.map((r) => ({ value: r, label: tr(locale, C12.crm.lostReasonLabel[r]) })) }
    })
  }

  /** CrmController::reports */
  async crmReports(ctx: HttpContext) {
    return page(ctx, 'super-admin.crm.reports', 'sales', 'Platform/Crm/Reports', async ({ user, session }) => {
      const locale = await localeFor(user, session)
      const sources = (await db.query('select source, count(*) n from crm_leads group by source order by n desc')).rows
      const lost = (await db.query('select lost_reason, count(*) n from crm_leads where lost_reason is not null group by lost_reason order by n desc')).rows
      const reached: Record<string, number> = {}
      for (const r of (await db.query('select to_stage, count(distinct lead_id) n from crm_stage_events group by to_stage')).rows) reached[r.to_stage] = Number(r.n)
      const funnel = [...C12.crm.boardStages, C12.crmStages.won].map((s) => ({ key: s, label: tr(locale, C12.crm.stageLabel[s] ?? s), n: reached[s] ?? 0 }))
      const staff = (await db.query("select id, name from users where role in ('super_admin', 'platform_sales') and deleted_at is null order by name")).rows
      const count = async (sql: string, p: any[]) => Number((await db.query(sql, p)).rows[0].c)
      const staffRows = []
      for (const u of staff) {
        staffRows.push({
          id: Number(u.id), name: u.name,
          active: await count('select count(*) c from crm_leads where status = $1 and assigned_to = $2', [C12.crmActive, u.id]),
          won: await count('select count(*) c from crm_leads where assigned_to = $1 and stage = $2', [u.id, C12.crmStages.won]),
          lost: await count('select count(*) c from crm_leads where assigned_to = $1 and stage = $2', [u.id, C12.crmStages.lost]),
        })
      }
      return {
        sources: sources.map((r: any) => ({ key: r.source, label: tr(locale, C12.crm.sourceLabel[r.source] ?? r.source), n: Number(r.n) })),
        lostReasons: lost.map((r: any) => ({ key: r.lost_reason, label: tr(locale, C12.crm.lostReasonLabel[r.lost_reason] ?? r.lost_reason), n: Number(r.n) })),
        funnel,
        staff: staffRows,
        whatsappLeads: await count("select count(*) c from crm_leads where source = 'whatsapp'", []),
        trialToPaid: {
          trials: reached[C12.crmStages.trial] ?? 0,
          won: await count('select count(distinct lead_id) c from crm_stage_events where to_stage = $1 and lead_id in (select lead_id from crm_stage_events where to_stage = $2)', [C12.crmStages.won, C12.crmStages.trial]),
        },
      }
    })
  }
}
