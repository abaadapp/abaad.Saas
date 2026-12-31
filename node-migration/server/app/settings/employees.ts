/** C4 — الموظّفون: Admin\EmployeeController كاملًا، وصفحاتهم من PageController وDemo::employees */
import { shutByLaunch } from '../bio/launch.js'
import { type LaravelRequest, ValidationException } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_employee_controller.js'
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { toInt } from '../core/validation/php.js'
import { roundN } from '../t5/round.js'
import { db } from '../t4/env.js'
import {
  accountEmail,
  accountTaken,
  accountUsername,
  onAccountDomain,
  temporaryPassword,
} from './account.js'
import { endUserSessions, logActivity, NOW } from './activity.js'
import { branchList, branchOptions } from './branches.js'
import {
  enforceLimit,
  featureAllowed,
  featureRefusal,
  inboxAvailable,
  limitCap,
  limitReached,
} from './business.js'
import { C } from './constants.js'
import { diffForHumans } from './human.js'
import {
  Abort,
  avatarUrl,
  back,
  modelNotFound,
  routeUrl,
  userOf,
  type Ctx,
  type Reply,
} from './http.js'
import { flashIssued } from './issued_password.js'
import { endOtherSessions } from '../shell/user_sessions.js'
import { hashPassword } from './password.js'
import * as Policy from './password_policy.js'
import { syncEmployee } from './payroll_sync.js'
import * as P from './permissions.js'
import {
  all,
  column,
  first,
  idParam,
  insertRow,
  rowCount,
  saveRow,
  scalar,
  transaction,
} from './rows.js'

type Row = Record<string, any>
type Tx = Parameters<Parameters<typeof transaction>[0]>[0]
const ACTIVE = 'نشط'
const { VIEW, REPLY, LEVELS } = C.INBOX
const LEVEL_NAMES: Record<string, string> = { [REPLY]: 'مشاهدة ورد', [VIEW]: 'مشاهدة فقط' }

/** أعمدةُ التاريخ نصًّا كما تكتبها PHP؛ والأرقامُ نصٌّ بأصفارها */
const COLUMNS = `u.*, to_char(u.hired_on, 'YYYY-MM-DD') as hired_on, to_char(u.left_on, 'YYYY-MM-DD') as left_on, to_char(u.created_at, 'YYYY-MM-DD') as joined`
const staff = async (
  c: Ctx,
  where = '',
  params: unknown[] = [],
  order = 'u.id'
): Promise<P.User[]> => {
  const found = await all(
    `select ${COLUMNS} from users u where u.business_id = $1 and u.deleted_at is null ${where} order by ${order}`,
    [c.bid, ...params]
  )
  return found.map((row) => userOf(row, c.shop))
}
async function find(c: Ctx): Promise<P.User> {
  const id = c.http.params.id
  const [employee] = await staff(c, "and u.role <> 'super_admin' and u.id = $2", [idParam(id)])
  if (!employee) throw modelNotFound('User', id)
  return employee
}
const refuseTouchingAbove = (c: Ctx, employee: P.User) => {
  const beyond = P.beyond(c.user, employee)
  if (beyond.length)
    throw new Abort(
      403,
      c.t('حساب :name يفتح ما لا تفتحه (:what) — لا يُمسّ إلا ممّن يملكه.', {
        name: employee.name,
        what: beyond
          .slice(0, 4)
          .map((k) => P.labelOf(c.locale, k))
          .join('، '),
      })
    )
}
const readsPayroll = (c: Ctx) => P.may(c.user, C.PERMISSIONS.PAYROLL_VIEW)
const branchIds = (userId: number): Promise<number[]> =>
  column(
    'select b.id::int from branch_user x join branches b on b.id = x.branch_id and b.deleted_at is null where x.user_id = $1 order by b.id',
    [userId]
  )
/** ما أُرسل من فروعٍ وهو من فروع المتجر القائمة */
const ownBranches = (c: Ctx, asked: unknown): Promise<number[]> =>
  column(
    'select id::int from branches where business_id = $1 and deleted_at is null and id = any($2::bigint[]) order by id',
    [c.bid, Object.values((asked ?? {}) as Row).map(String)]
  )
const titles = (c: Ctx): Promise<Row[]> =>
  all('select * from job_titles where business_id = $1 order by name', [c.bid])
const invalid = (c: Ctx, messages: Record<string, string>) =>
  ValidationException.withMessages(messages, c.locale)

// ───── القراءة ─────
/** ‎Demo::employees()‎ — بلا فرعٍ ولا فترة: مبيعاتُ الشهر الجاري والعمر كلّه */
async function employees(c: Ctx) {
  const start = `date_trunc('month', now() at time zone '${C.APP_TZ}')`
  const sums = await db.query(
    `select user_id, sum(total) as life, sum(total) filter (where ordered_at >= ${start} and ordered_at < ${start} + interval '1 month') as month
       from orders where business_id = $1 and is_held = false and status <> $2 and user_id is not null group by user_id`,
    [c.bid, C.ORDER_CANCELLED]
  )
  const sold = new Map(sums.rows.map((r) => [Number(r.user_id), r]))
  const people = await staff(c, "and u.role <> 'super_admin'")
  return people.map((u) => {
    const achieved = Number(sold.get(u.id)?.month ?? 0)
    const target = Number(u.monthly_target)
    return {
      id: u.id,
      name: u.name,
      avatar: avatarUrl(u.avatar),
      role: u.job_title || P.roleLabel(c.locale, u.role),
      branch: u.branch ?? c.t('الفرع الرئيسي'),
      phone: u.phone,
      email: u.email,
      sales: Number(sold.get(u.id)?.life ?? 0),
      status: u.status,
      joined: u.joined ?? '—',
      achieved,
      target,
      target_pct: target > 0 ? roundN((achieved / target) * 100, 1) : null,
      may_touch: P.mayTouch(c.user, u),
      is_me: u.id === c.user.id,
    }
  })
}
/** ‎employeesData()‎ — تقرؤها أيضًا الإعدادات ← الموظّفون */
export async function employeesData(c: Ctx) {
  const holders = await all(
    'select job_title, count(*)::int as n from users where business_id = $1 and deleted_at is null group by job_title',
    [c.bid]
  )
  const usage = new Map(holders.map((r) => [r.job_title, r.n]))
  const jobTitles = await titles(c)
  return {
    employees: await employees(c),
    jobTitles: jobTitles.map((t) => ({
      id: Number(t.id),
      name: t.name,
      role: t.role,
      roleLabel: P.roleLabel(c.locale, t.role),
      description: t.description,
      usage: usage.get(t.name) ?? 0,
    })),
  }
}
async function inboxRoster(c: Ctx) {
  if (!P.grantsInbox(c.user) || !inboxAvailable(c.shop)) return null
  const others = await staff(c, 'and u.id <> $2', [c.user.id], 'u.name')
  return {
    staff: others
      .filter((u) => !P.isOwner(u) && P.mayTouch(c.user, u))
      .map((u) => ({
        id: u.id,
        name: u.name,
        job_title: u.job_title,
        active: u.status === ACTIVE,
        level: u.whatsapp_inbox || 'none',
      })),
  }
}
export const index = async (c: Ctx): Promise<Reply> => ({
  page: 'Admin/Employees/Index',
  props: { ...(await employeesData(c)), inboxAccess: await inboxRoster(c) },
})

const inboxField = (c: Ctx, e: P.User | null) =>
  inboxAvailable(c.shop)
    ? {
        level: e?.whatsapp_inbox || 'none',
        can_grant: P.grantsInbox(c.user) && e?.id !== c.user.id && !P.isOwner(e),
      }
    : null
const moneyField = (c: Ctx, e: P.User | null) => ({
  value: e === null ? false : e.dashboard_money,
  sees: e !== null && P.seesDashboardMoney(e),
  can_grant: P.isOwner(c.user) && !P.isOwner(e) && e?.id !== c.user.id,
  always: P.isOwner(e),
})
/** ما تشترك فيه صفحتا الإضافة والتعديل */
async function formProps(c: Ctx, e: P.User | null) {
  const list = await titles(c)
  const titleGrants = Object.fromEntries(list.map((t) => [t.name, P.roleGrants(t.role, c.user.flags.closed)]))
  // من لا قائمةَ يدويّة له: وظائفُ دوره تعرض ما يفتحه حسابُه فعلًا (ومعه ما ورثه من أقسامه)
  if (e && !P.hasManualPermissions(e))
    for (const t of list) if (t.role === e.role) titleGrants[t.name] = P.shownRoleGrants(e)
  return {
    sections: P.launched(c.user.flags.closed, P.sectionLabels(c.locale)),
    actions: P.launched(c.user.flags.closed, P.actionLabelsFor(c.locale, c.shop.boutiquesHold, c.shop.stockScreenOpen)),
    actionHints: P.actionHints(c.locale),
    grantable: P.grantable(c.user),
    blockedTitles: list.filter((t) => !P.mayAssignRole(c.user, t.role)).map((t) => t.name),
    titleGrants: list.length ? titleGrants : [],
    may_read_payroll: readsPayroll(c),
    inbox: inboxField(c, e),
    dashboardMoney: moneyField(c, e),
    branches: await branchList(c.bid),
    branchOptions: await branchOptions(c.bid),
    jobTitles: list.map((t) => t.name),
  }
}
export async function create(c: Ctx): Promise<Reply> {
  const current = Math.trunc(Number(c.session.current_branch ?? 0)) || 0
  const name =
    current > 0
      ? await scalar(
          'select name from branches where id = $1 and business_id = $2 and deleted_at is null',
          [current, c.bid]
        )
      : null
  return {
    page: 'Admin/Employees/Create',
    props: { ...(await formProps(c, null)), currentBranchName: name ?? c.t('كل الفروع'), may_set_password: Policy.issuesFirst(c.user) },
  }
}
export async function edit(c: Ctx): Promise<Reply> {
  const e = await find(c)
  refuseTouchingAbove(c, e)
  const pay = (v: unknown) => (readsPayroll(c) ? v : null)
  const employee = {
    id: e.id,
    name: e.name,
    job_title: e.job_title,
    branch: e.branch,
    phone: e.phone,
    email: e.email,
    username: accountUsername(e.email ?? ''),
    on_domain: onAccountDomain(e.email),
    branches: await branchIds(e.id),
    avatar: avatarUrl(e.avatar),
    status: e.status,
    may_set_password: Policy.setsInForm(c.user, e),
    monthly_target: e.monthly_target,
    basic_salary: pay(e.basic_salary),
    allowances: pay(e.allowances),
    hired_on: pay(e.hired_on),
    left_on: pay(e.left_on),
    covered_by_art61: pay(e.covered_by_art61),
    social_protection_covered: pay(e.social_protection_covered),
    permissions: P.shownList(e),
    role_permissions: P.shownRoleGrants(e),
  }
  return { page: 'Admin/Employees/Edit', props: { employee, ...(await formProps(c, e)) } }
}
export async function show(c: Ctx): Promise<Reply> {
  const id = Number(idParam(c.http.params.id))
  const people = await employees(c)
  const employee = people.find((u) => u.id === id)
  if (!employee) throw new Abort(404)
  const [user] = await staff(c, 'and u.id = $2', [id])
  const sections = P.sectionLabels(c.locale)
  const actions = P.actionLabels(c.locale)
  return {
    page: 'Admin/Employees/Show',
    props: {
      employee,
      orderCount: await scalar(
        'select count(*)::int as n from orders where user_id = $1 and is_held = false and status <> $2',
        [id, C.ORDER_CANCELLED]
      ),
      salesSeries: await salesSeries(c, id),
      activities: await activities(c, id),
      permissions: [
        ...Object.keys(sections)
          .filter((k) => P.allows(user, k))
          .map((k) => sections[k]),
        ...Object.keys(actions)
          .filter((k) => P.may(user, k))
          .map((k) => actions[k]),
      ],
      permissions_are_manual: P.hasManualPermissions(user),
      may_touch: P.mayTouch(c.user, user),
      may_reset_password: Policy.resets(c.user, user as any),
    },
  }
}
/** ‎employeeSalesSeries‎: أشهرُ السنة الجارية، وما لم يأتِ منها فراغٌ لا صفر */
async function salesSeries(c: Ctx, userId: number) {
  const now = `(now() at time zone '${C.APP_TZ}')`
  const { rows } = await db.query(
    `select m::int as month, m > extract(month from ${now}) as ahead, (select sum(total) from orders where business_id = $1 and user_id = $2 and is_held = false and status <> $3
              and ordered_at between date_trunc('year', ${now}) and ${now} and extract(month from ordered_at) = m) as total
       from generate_series(1, 12) m order by m`,
    [c.bid, userId, C.ORDER_CANCELLED]
  )
  const label = (m: number) =>
    c.locale === 'ar'
      ? (C.AR_MONTHS as Record<string, string>)[m]
      : new Date(Date.UTC(2026, m - 1, 1)).toLocaleString('en-US', {
          month: 'long',
          timeZone: 'UTC',
        })
  return {
    labels: rows.map((r) => label(r.month)),
    data: rows.map((r) => (r.ahead ? null : Number(r.total ?? 0))),
  }
}
async function activities(c: Ctx, userId: number) {
  // till_review_owner_only: مراجعاتُ الصندوق لصاحب النشاط ومدير المنصّة
  const everything = P.isSuperAdmin(c.user) || P.isOwner(c.user)
  const { rows } = await db.query(
    `select subject_type, description, icon, color, to_char(created_at, 'YYYY-MM-DD HH24:MI:SS') as at, to_char(now() at time zone '${C.APP_TZ}', 'YYYY-MM-DD HH24:MI:SS') as now
       from activity_logs where user_id = $1 and ($2 or subject_type is distinct from $3) order by id desc limit 20`,
    [userId, everything, C.TILL_REVIEW_SUBJECT]
  )
  return rows.map((r) => ({
    text: P.activityText(r.subject_type, r.description, c.user),
    time: r.at ? diffForHumans(r.at, r.now, c.locale) : '—',
    icon: r.icon,
    color: r.color,
  }))
}

// ───── ما يُمنع منحُه ─────
const keysOf = (v: unknown): string[] => P.unique(Object.values((v ?? {}) as Row)) as string[]
const sameList = (a: string[], b: string[]) =>
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
function refuseBeyondPlan(
  c: Ctx,
  role: string,
  manual: string[] | null,
  employee: P.User | null = null
) {
  if (manual === null || sameList(P.roleGrants(role, c.user.flags.closed), manual)) return
  if (employee && sameList(P.unique(P.shownList(employee) ?? []), manual)) return
  if (featureAllowed(c.shop, 'custom_permissions')) return
  throw invalid(c, { permissions: featureRefusal(c.locale, c.shop, 'custom_permissions') })
}
/** لا يمنح أحدٌ ما لا يملك — لا بالقائمة ولا بالوظيفة */
function refuseGrantingMore(
  c: Ctx,
  role: string,
  manual: string[] | null,
  employee: P.User | null = null
) {
  if (P.isOwner(c.user)) return
  // ما في قائمته من قبلُ ولم يُطلق الآن (صفحةُ الروابط أُغلقت بعد فتحها) يبقى فيها: ليس منحًا، ولا يفتح شيئًا
  const had = employee ? (P.manualList(employee) ?? []) : []
  const mine = P.grantable(c.user)
  const beyond = P.unique([...P.roleGrants(role, c.user.flags.closed), ...(manual ?? [])]).filter(
    (k) => !mine.includes(k) && !(had.includes(k) && shutByLaunch(c.user.flags.closed, k))
  )
  if (beyond.length)
    throw new Abort(
      403,
      c.t('لا تملك صلاحية منح: :sections', {
        sections: beyond.map((k) => P.labelOf(c.locale, k)).join('، '),
      })
    )
}
function refuseRaisingMyself(
  c: Ctx,
  e: P.User,
  role: string,
  request: LaravelRequest
): string | null {
  if (e.id !== c.user.id || P.isOwner(c.user)) return null
  if (role !== e.role) return c.t('لا يمكنك تغيير وظيفتك بنفسك.')
  for (const flag of ['covered_by_art61', 'social_protection_covered'])
    if (readsPayroll(c) && request.all.has(flag) && request.boolean(flag) !== e[flag])
      return c.t('لا يمكنك تغيير علم المكافأة أو الحماية الاجتماعية لنفسك.')
  for (const field of ['basic_salary', 'allowances'])
    if (request.all.has(field) && Number(request.input(field) ?? 0) > Number(e[field]))
      return c.t('لا يمكنك رفع راتبك أو بدلاتك بنفسك.')
  return null
}
/** ‎[أُرسل، المستوى]‎ */
async function inboxGrant(
  c: Ctx,
  request: LaravelRequest,
  e: P.User | null
): Promise<[boolean, string | null]> {
  if (!request.all.has('whatsapp_inbox')) return [false, e?.whatsapp_inbox ?? null]
  await request.validateSet(rules.inboxGrant())
  const asked = request.input('whatsapp_inbox') as string | null
  const wanted = asked !== null && (LEVELS as string[]).includes(asked) ? asked : null
  if (wanted === (e?.whatsapp_inbox || null)) return [true, wanted]
  const refusal = !P.grantsInbox(c.user)
    ? 'صلاحيات المحادثات يمنحها صاحب النشاط، أو مديرٌ منحه هو الردّ على المحادثات.'
    : P.isOwner(e)
      ? 'صاحب النشاط يملك المحادثات بدوره — لا تُعدَّل صلاحيته.'
      : e?.id === c.user.id
        ? 'لا يمكنك تعديل صلاحيات حسابك الخاص.'
        : wanted !== null && !inboxAvailable(c.shop)
          ? 'صندوق محادثات واتساب غير متاحٍ لمتجرك — باقتك لا تشمل واتساب، أو واتساب مطفأ لحسابك.'
          : null
  if (refusal) throw invalid(c, { whatsapp_inbox: c.t(refusal) })
  return [true, wanted]
}
async function moneyGrant(
  c: Ctx,
  request: LaravelRequest,
  e: P.User | null
): Promise<[boolean, boolean | null]> {
  const current = e === null ? false : e.dashboard_money
  if (request.input('dashboard_money') === null) return [false, current]
  await request.validateSet(rules.moneyGrant())
  const wanted = request.boolean('dashboard_money')
  if (wanted === current) return [false, current]
  const refusal = !P.isOwner(c.user)
    ? 'صلاحية عرض الأرقام المالية في لوحة التحكم يمنحها صاحب النشاط وحده.'
    : P.isOwner(e)
      ? 'صاحب النشاط يرى الأرقام المالية دائمًا — لا تُعدَّل صلاحيته.'
      : e?.id === c.user.id
        ? 'لا يمكنك تعديل صلاحيات حسابك الخاص.'
        : null
  if (refusal) throw invalid(c, { dashboard_money: c.t(refusal) })
  return [true, wanted]
}
async function logInboxGrant(
  tx: Tx,
  c: Ctx,
  id: number,
  name: string,
  before: string | null,
  after: string | null
) {
  const [was, now] = [before || null, after || null]
  if (was === now) return
  const label = (l: string | null) => LEVEL_NAMES[l ?? ''] ?? 'بدون صلاحية'
  await logActivity(tx, c, 'updated', `محادثات واتساب لـ«${name}»: ${label(was)} ← ${label(now)}`, {
    subjectId: id,
  })
}
async function logMoneyGrant(
  tx: Tx,
  c: Ctx,
  id: number,
  name: string,
  before: boolean | null,
  after: boolean | null
) {
  if (before === after) return
  const label = (sees: boolean | null) => (sees === false ? 'لا يراها' : 'يراها')
  await logActivity(
    tx,
    c,
    'updated',
    `عرض الأرقام المالية في لوحة التحكم لـ«${name}»: ${label(before)} ← ${label(after)}`,
    { subjectId: id }
  )
}

// ───── الكتابة ─────
/** ما لا يراه من لا يقرأ الرواتب لا يكتبه: يُتجاهل بلا رفض */
const PAYROLL_FIELDS = [
  'basic_salary',
  'allowances',
  'hired_on',
  'left_on',
  'covered_by_art61',
  'social_protection_covered',
]
const withoutPayroll = (c: Ctx, data: Row): Row =>
  readsPayroll(c)
    ? data
    : Object.fromEntries(Object.entries(data).filter(([k]) => !PAYROLL_FIELDS.includes(k)))
/** cast ‎`date`‎: ما قبلته القاعدة ‎`date`‎ يُكتب يومًا */
const dateOf = (v: string | null | undefined): string | null =>
  v ? formatTime(carbonParse(String(v))!, 'Y-m-d') : null
const truthy = (v: unknown) => v === true || v === 1 || v === '1'
const findTitle = (c: Ctx, name: string): Promise<Row | null> =>
  first('select * from job_titles where business_id = $1 and name = $2 order by id limit 1', [
    c.bid,
    name,
  ])
const hireContext = (request: LaravelRequest) => ({
  context: request.filled('hired_on') ? ('hire-date' as const) : ('no-hire-date' as const),
})
/** ‎branches()->sync()‎ بفروع المتجر وحدها */
async function syncBranches(c: Ctx, userId: number, asked: unknown) {
  const valid = await ownBranches(c, asked)
  const removed = await rowCount(
    'delete from branch_user where user_id = $1 and not (branch_id = any($2::bigint[]))',
    [userId, valid]
  )
  const added = await rowCount(
    'insert into branch_user (user_id, branch_id) select $1, b from unnest($2::bigint[]) b where not exists (select 1 from branch_user x where x.user_id = $1 and x.branch_id = b) order by b',
    [userId, valid]
  )
  if (removed + added > 0) c.wrote = true
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  let data: Row = await request.validateSet(rules.store(hireContext(request)))
  if (await accountTaken(db, data.login_username))
    return { back: true, errors: { login_username: c.t('هذا الاسم مستخدَم — اختر غيره.') } }
  const title = await findTitle(c, data.job_title)
  if (!title) return { back: true, errors: { job_title: c.t('الوظيفة المحددة غير موجودة.') } }
  const manual = request.boolean('manual_permissions') ? keysOf(data.permissions) : null
  refuseBeyondPlan(c, title.role, manual)
  refuseGrantingMore(c, title.role, manual)
  const [, inbox] = await inboxGrant(c, request, null)
  const [, money] = await moneyGrant(c, request, null)
  await enforceLimit(db, c.locale, c.shop, 'employees')
  data = withoutPayroll(c, data)
  const mayIssue = Policy.issuesFirst(c.user)
  if (!mayIssue && data.password) throw invalid(c, { password: c.t(Policy.REFUSAL) })
  const issued = data.password ? null : temporaryPassword()
  const row = {
    business_id: c.bid,
    name: data.name,
    email: accountEmail(data.login_username),
    phone: data.phone ?? null,
    role: title.role,
    job_title: title.name,
    branch: data.branch ?? 'الفرع الرئيسي',
    status: ACTIVE,
    password: '',
    basic_salary: data.basic_salary ?? 0,
    allowances: data.allowances ?? 0,
    hired_on: dateOf(data.hired_on),
    left_on: dateOf(data.left_on),
    covered_by_art61: truthy(data.covered_by_art61),
    social_protection_covered: truthy(data.social_protection_covered),
    permissions: manual,
    permissions_known: P.actionsVersion(c.user.flags.closed),
    whatsapp_inbox: inbox,
    dashboard_money: money,
  }
  row.password = await hashPassword(issued ?? data.password)
  const id = await transaction((tx) => insertRow(tx, 'users', row))
  await syncBranches(c, id, data.branches)
  await syncEmployee(c.bid, id, c.locale)
  await transaction(async (tx) => {
    await logActivity(tx, c, 'created', 'أضاف موظفًا: ' + data.name)
    await logInboxGrant(tx, c, id, row.name, null, inbox)
    await logMoneyGrant(tx, c, id, row.name, null, money)
  })
  if (!mayIssue)
    return {
      to: routeUrl('admin.employees.show', { id }),
      toast: { msg: c.t('أُضيف الموظف — يدخل بعد أن يُصدر له صاحب النشاط كلمة مروره من هذه الصفحة'), type: 'success' },
    }
  if (issued !== null)
    return {
      to: routeUrl('admin.employees.show', { id }),
      flash: flashIssued(issued),
      toast: { msg: c.t('أُضيف الموظف — انسخ كلمة مروره قبل إغلاق النافذة'), type: 'success' },
    }
  return {
    to: routeUrl('admin.employees.index'),
    toast: { msg: c.t('تم إضافة الموظف بنجاح'), type: 'success' },
  }
}

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const e = await find(c)
  refuseTouchingAbove(c, e)
  const mine = e.id === c.user.id
  const has = (k: string) => request.all.has(k)
  const data: Row = await request.validateSet(rules.update(hireContext(request)))
  if (data.login_username) {
    if (await accountTaken(db, data.login_username, e.id))
      return { back: true, errors: { login_username: c.t('هذا الاسم مستخدَم — اختر غيره.') } }
    data.email = accountEmail(data.login_username)
  }
  const title = await findTitle(c, data.job_title)
  // وظيفةٌ قديمة حُذفت من القائمة تبقى لصاحبها حتى تُبدَّل
  if (!title && data.job_title !== e.job_title)
    return { back: true, errors: { job_title: c.t('الوظيفة المحددة غير موجودة.') } }
  const sent = has('manual_permissions')
  const manual = sent && request.boolean('manual_permissions') ? keysOf(data.permissions) : null
  const role: string = title?.role ?? e.role
  refuseBeyondPlan(c, role, manual, e)
  refuseGrantingMore(c, role, manual, e)
  const raising = refuseRaisingMyself(c, e, role, request)
  if (raising) return { back: true, errors: { job_title: raising } }

  if (data.password && !Policy.setsInForm(c.user, e))
    throw invalid(c, { password: c.t(Policy.REFUSAL) })
  const wantsActive = has('status') ? request.boolean('status') : null
  if (wantsActive === false && mine)
    return { back: true, errors: { status: c.t('لا يمكنك تعطيل حسابك الخاص') } }
  if (sent && mine)
    return { back: true, errors: { permissions: c.t('لا يمكنك تعديل صلاحيات حسابك الخاص.') } }

  const next = withoutPayroll(c, changesOf(data, title, e))
  if (wantsActive !== null) next.status = wantsActive ? ACTIVE : 'معطل'
  const plan = P.permissionsPlan(e, next.role ?? e.role, sent, manual)
  if (
    plan.fingerprint !== null &&
    !(
      request.boolean('permissions_change_confirmed') &&
      request.input('permissions_change_fingerprint') === plan.fingerprint
    )
  )
    throw invalid(c, {
      permissions_change: P.permissionsChangeSummary(c.locale, plan.before, plan.after),
      permissions_change_fingerprint: plan.fingerprint,
    })
  Object.assign(next, { permissions: plan.permissions, permissions_known: plan.known })
  if (has('branches') && mine && !P.isOwner(c.user)) {
    const [now, asked] = [await branchIds(e.id), await ownBranches(c, data.branches)]
    if (String(now) !== String(asked))
      throw invalid(c, {
        branches: c.t('لا تغيّر فروعك بنفسك — يغيّرها صاحب النشاط أو من يدير الموظفين.'),
      })
  }
  // كما في Laravel: الفروعُ تُكتب قبل فحص واتساب والأرقام الماليّة، فتبقى وإن رُفض الحفظ بعدها (LARAVEL-DIFFERENCES ← C4)
  if (has('branches')) await syncBranches(c, e.id, data.branches)
  const [inboxSent, inbox] = await inboxGrant(c, request, e)
  if (inboxSent) next.whatsapp_inbox = inbox
  const [moneySent, money] = await moneyGrant(c, request, e)
  if (moneySent) next.dashboard_money = money
  if (data.password) next.password = await hashPassword(data.password)

  const name = next.name
  const saved = await transaction(async (tx) => {
    if (await leavesNoOwner(tx, c, e, next)) return false
    const changed = await saveRow(tx, 'users', e, next)
    await revokeTillTickets(tx, e, changed)
    await logActivity(tx, c, 'updated', 'عدّل بيانات الموظف: ' + name, { subjectId: e.id })
    await logInboxGrant(tx, c, e.id, name, e.whatsapp_inbox, inboxSent ? inbox : e.whatsapp_inbox)
    await logMoneyGrant(tx, c, e.id, name, e.dashboard_money, moneySent ? money : e.dashboard_money)
    if (!mine && ((e.status === ACTIVE && (next.status ?? e.status) !== ACTIVE) || next.password))
      await endUserSessions(tx, e.id)
    else if (mine && next.password) await endOtherSessions(tx, e as any, c.sid)
    return true
  })
  if (!saved)
    return {
      back: true,
      errors: { [next.status === 'معطل' ? 'status' : 'permissions']: c.t(LAST_OWNER) },
    }
  await syncEmployee(c.bid, e.id, c.locale)
  return {
    to: routeUrl('admin.employees.show', { id: e.id }),
    toast: { msg: c.t('تم تحديث بيانات الموظف'), type: 'success' },
  }
}
/** أعمدةُ المستخدم ممّا أُرسل وحده */
function changesOf(data: Row, title: Row | null, e: P.User): Row {
  const next: Row = {}
  for (const k of ['name', 'email', 'phone', 'branch']) if (k in data) next[k] = data[k]
  for (const k of ['monthly_target', 'basic_salary', 'allowances'])
    if (k in data) next[k] = data[k] ?? 0
  for (const k of ['hired_on', 'left_on']) if (k in data) next[k] = dateOf(data[k])
  for (const k of ['covered_by_art61', 'social_protection_covered'])
    if (k in data) next[k] = truthy(data[k])
  if (title) {
    next.job_title = title.name
    // صاحبُ النشاط لا يفقد دوره بتبديل وظيفته
    if (e.role !== 'admin') next.role = title.role
  }
  return next
}
/** TillTicket::onUserUpdated: ما باعه قبل التغيير يبقى باسمه، وتذكرتُه لا تشهد لما بعده */
async function revokeTillTickets(tx: Tx, before: Row, changed: Row) {
  const reason =
    'status' in changed && before.status === ACTIVE && changed.status !== ACTIVE
      ? 'disabled'
      : 'password' in changed
        ? 'password'
        : 'role' in changed || 'permissions' in changed
          ? 'permissions'
          : null
  if (reason)
    await tx.query(
      `update pos_till_tickets set revoked_at = ${NOW}, revoked_reason = $2, updated_at = ${NOW} where revoked_at is null and (user_id = $1 or cashier_id = $1)`,
      [before.id, reason]
    )
}

const LAST_OWNER = 'لا يبقى المتجر بلا صاحب نشاطٍ يعمل — هذا آخرهم. فعّل صاحبًا آخر أوّلًا.'
/**
 * ‎EmployeeController::saveKeepingAnOwner‎: أينزع هذا الحفظُ آخرَ صاحب نشاطٍ يعمل؟ يُسأل تحت قفل المتجر: صاحبان يعطّل كلٌّ منهما الآخرَ معًا
 * ينتظر ثانيهما الأوّلَ ثمّ يرى ما كتبه.
 */
async function leavesNoOwner(tx: Tx, c: Ctx, e: P.User, next: Row): Promise<boolean> {
  const works = (u: Row) => u.status === ACTIVE && P.isOwner(u as P.User)
  if (e.role !== 'admin' || works({ ...e, ...next })) return false
  await tx.query('select id from businesses where id = $1 for update', [c.bid])
  const admins = await all(
    `select id::int as id, role, status, permissions from users where business_id = $1 and role = 'admin' and deleted_at is null`,
    [c.bid],
    tx
  )
  const working = admins.filter(works)
  return working.length === 1 && working[0].id === e.id
}

export async function toggle(c: Ctx): Promise<Reply> {
  const e = await find(c)
  refuseTouchingAbove(c, e)
  if (e.id === c.user.id) return back({ msg: c.t('لا يمكنك تعطيل حسابك الخاص'), type: 'danger' })
  if (e.status !== ACTIVE && (await limitReached(db, c.shop, 'employees')))
    return back({
      msg: c.t('بلغت حدّ باقة «:plan»: :cap من الموظفين النشطين. عطّل غيره أو رقِّ الباقة.', {
        plan: c.shop.plan?.name,
        cap: limitCap(c.shop, 'employees'),
      }),
      type: 'danger',
    })
  const on = e.status !== ACTIVE
  const status = on ? ACTIVE : 'معطل'
  const saved = await transaction(async (tx) => {
    if (await leavesNoOwner(tx, c, e, { status })) return false
    await revokeTillTickets(tx, e, await saveRow(tx, 'users', e, { status }))
    if (!on) await endUserSessions(tx, e.id)
    await logActivity(tx, c, 'status', `${on ? 'فعّل' : 'عطّل'} حساب الموظف: ${e.name}`, {
      subjectId: e.id,
    })
    return true
  })
  if (!saved) return back({ msg: c.t(LAST_OWNER), type: 'danger' })
  await syncEmployee(c.bid, e.id, c.locale)
  return back({
    msg: c.t(on ? 'تم تفعيل الحساب' : 'تم تعطيل الحساب'),
    type: on ? 'success' : 'warning',
  })
}

export async function resetPassword(c: Ctx): Promise<Reply> {
  const e = await find(c)
  refuseTouchingAbove(c, e)
  if (e.id === c.user.id)
    return back({
      msg: c.t(Policy.changesOwn(e as any) ? 'استخدم صفحة «الملف الشخصي» لتغيير كلمة مرورك' : Policy.REFUSAL),
      type: 'warning',
    })
  if (!Policy.resets(c.user, e)) throw new Abort(403, c.t(Policy.REFUSAL))
  const issued = temporaryPassword()
  const password = await hashPassword(issued)
  await transaction(async (tx) => {
    await revokeTillTickets(tx, e, await saveRow(tx, 'users', e, { password }))
    await endUserSessions(tx, e.id)
    await logActivity(tx, c, 'updated', 'أعاد تعيين كلمة مرور الموظف: ' + e.name, {
      subjectId: e.id,
    })
  })
  return back(
    { msg: c.t('وُلِّدت كلمة مرور جديدة — انسخها قبل إغلاق النافذة'), type: 'info' },
    flashIssued(issued)
  )
}

/** قائمةُ مستويات واتساب للموظّفين دفعةً واحدة */
export async function inboxAccess(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!inboxAvailable(c.shop)) throw new Abort(404)
  if (!P.grantsInbox(c.user))
    throw new Abort(
      403,
      c.t('صلاحيات المحادثات يمنحها صاحب النشاط، أو مديرٌ منحه هو الردّ على المحادثات.')
    )
  const data = await request.validateSet(rules.inboxAccess())
  const wanted = new Map(
    Object.entries(data.levels as Row).map(([id, level]) => [
      // ما جاوز المدى الآمن لا موظّفَ له، ولا يُسأل عنه عمودُ bigint
      Number(toInt(id)),
      level === 'none' ? null : String(level),
    ])
  )
  const found = await staff(c, 'and u.id = any($2::bigint[])', [
    [...wanted.keys()].filter(Number.isSafeInteger),
  ])
  const above = found.find((u) => !P.mayTouch(c.user, u))
  const refusal =
    found.length < wanted.size
      ? c.t('موظفٌ ليس في متجرك.')
      : wanted.has(c.user.id)
        ? c.t('لا يمكنك تعديل صلاحيات حسابك الخاص.')
        : found.some((u) => P.isOwner(u))
          ? c.t('صاحب النشاط يملك المحادثات بدوره — لا تُعدَّل صلاحيته.')
          : above
            ? c.t('حساب :name يفتح ما لا تفتحه — لا يُمسّ إلا ممّن يملكه.', { name: above.name })
            : null
  if (refusal !== null) throw invalid(c, { levels: refusal })
  const n = await transaction(async (tx) => {
    let changed = 0
    for (const u of found) {
      const after = wanted.get(u.id)!
      if ((u.whatsapp_inbox || null) === after) continue
      await saveRow(tx, 'users', u, { whatsapp_inbox: after })
      await logInboxGrant(tx, c, u.id, u.name, u.whatsapp_inbox, after)
      changed++
    }
    return changed
  })
  return back(
    n === 0
      ? { msg: c.t('لم يتغيّر شيء في صلاحيات المحادثات'), type: 'info' }
      : { msg: c.t('حُدّثت صلاحيات المحادثات لـ:n موظف', { n }), type: 'success' }
  )
}
