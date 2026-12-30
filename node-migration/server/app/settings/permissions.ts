/**
 * C4 — app/Support/Permissions.php كاملًا، ومعه User::allows/may وBoutiqueAccess وRoles::label: دالّةً بدالّة.
 * الجداول كلّها من Laravel (constants.ts المولَّد). والدوالّ نقيّة: ما يحتاج القاعدة (أمتاح صندوق واتساب، أخلف البوتيك شيء) يُحسب
 * مرّةً لكلّ طلب في business.ts ويصل في `flags`.
 */
import { shutByLaunch } from '../bio/launch.js'
import { trans } from '../core/validation/translator.js'
import { permissionList } from '../shell/permission_list.js'
import { C } from './constants.js'

const P = C.PERMISSIONS
type Table<T> = Record<string, T>
const MAP = P.MAP as Table<string[]>
const ACTION_ROLES = P.ACTION_ROLES as Table<string[]>
const INHERITED = P.INHERITED_FROM_SECTIONS as Table<{
  since: string
  sections: string[]
  actions?: string[]
}>
const LEGACY = P.LEGACY_SECTION_ACTIONS as Table<string[]>
const ROUTES = P.ROUTES as Table<string>
const ACTIONS = P.ACTIONS as Table<string>
export const SECTIONS: string[] = P.SECTIONS
export const ACTION_KEYS: string[] = Object.keys(ACTIONS)
/**
 * رقمُ القوائم الذي تُختم به قائمةٌ تُحفظ الآن. ومتجرٌ لم تُطلق له صفحةُ الروابط بعدُ يُختم بما قبلها: قائمتُه حُفظت ولم يُعرض فيها
 * القسمُ على أحد، فهي من «قبل الإطلاق» وإن ركّب كودُه، ويرثه صاحبُها حين يُفتح
 */
const BEFORE_BIO = '2027-01'
export const actionsVersion = (closed: string[]): string => (closed.includes('bio') ? BEFORE_BIO : P.ACTIONS_VERSION)
/** أقسامٌ أُضيفت بعد أن حُفظت القوائم، يرثها من كان له فعلٌ بعينه */
const INHERITED_SECTIONS = P.INHERITED_SECTIONS as Table<{ since: string; actions: string[] }>

/** ما يُحسب من القاعدة لمتجر المستخدم */
export type Flags = {
  inboxAvailable: boolean
  boutiquesHold: boolean
  /** أقسامٌ أغلقها اتفاقُ الشركة */
  closed: string[]
}
export type User = {
  id: number
  business_id: number | null
  role: string | null
  permissions: unknown
  permissions_known: string | null
  whatsapp_inbox: string | null
  dashboard_money: boolean | null
  flags: Flags
  [column: string]: any
}

/**
 * العمودُ كما يقرؤه cast النموذج في Laravel **المرجع**: ‎`PermissionList`‎ (تفكّ ما رُمِّز أكثر من مرّة، وما لا يُفهم قائمةٌ فارغة) متى دخلت main،
 * و‎`array`‎ قبلها. والثابتُ يُولَّد من Laravel فلا يتبدّل المعنى هنا قبله ولا يتأخّر عنه: ‎`gen-constants --check`‎ يسقط إن افترقا.
 */
const stored = (value: unknown): unknown => (C.PERMISSION_LIST_CAST ? permissionList(value) : value)
/** كائن JSON مصفوفةٌ في PHP أيضًا؛ وغيره (نصّ، رقم) ليس قائمةً يدويّة */
export function manualList(u: Pick<User, 'permissions'>): unknown[] | null {
  const v = stored(u.permissions)
  return v !== null && typeof v === 'object' ? Object.values(v) : null
}
/** ‎array_unique‎ لقوائم المفاتيح: الأوّل يبقى في موضعه */
export const unique = <T>(list: T[]): T[] => [...new Set(list)]
const byBytes = (a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b))
const sorted = (list: string[]) => unique(list).sort(byBytes)
const sameSet = (a: string[], b: string[]) => {
  const [x, y] = [sorted(a), sorted(b)]
  return x.length === y.length && x.every((v, i) => v === y[i])
}

// ───── الأدوار والأقسام ─────
export const isSuperAdmin = (u: Pick<User, 'role'>) => u.role === 'super_admin'
/** User::isAdmin */
export const isAdmin = (u: Pick<User, 'role'>) => u.role === 'admin' || u.role === 'manager'
export const roleLabel = (locale: string, role: string | null): string => {
  const label = (C.ROLES.LABELS as Table<string>)[role ?? '']
  return label === undefined ? String(role ?? '') : trans(locale, label)
}
export const abilities = (role: string | null): string[] => MAP[role ?? ''] ?? []
export function roleAllows(role: string | null, section: string): boolean {
  if (role === 'super_admin') return true
  const list = abilities(role)
  return (
    list.includes('*') || (P.ALWAYS_OPEN as string[]).includes(section) || list.includes(section)
  )
}
export const allowsAction = (role: string | null, action: string): boolean =>
  (ACTION_ROLES[action] ?? []).includes(role as string)

// ───── User::allows / User::may ─────
/** BoutiqueAccess::productsOnly */
export const productsOnly = (u: User): boolean =>
  !['orders', 'inventory', 'expenses', 'finance', 'reports'].some((s) => allows(u, s))
export function allows(u: User, section: string): boolean {
  if (isSuperAdmin(u)) return true
  const manual = manualList(u)
  const allowed = manual ? manual.includes(section) || inheritsSection(u, section) : roleAllows(u.role, section)
  // BoutiqueAccess::hidesSales
  return (
    allowed &&
    !u.flags.closed.includes(section) &&
    !(section === 'dashboard' && u.flags.boutiquesHold && productsOnly(u))
  )
}
/** قائمةٌ يدويّةٌ حُفظت قبل أن يوجد هذا القسم */
const inheritsSection = (u: User, section: string): boolean => {
  const rule = INHERITED_SECTIONS[section]
  return rule !== undefined && savedBefore(u.permissions_known, rule.since) && rule.actions.some((a) => may(u, a))
}
export function may(u: User, action: string): boolean {
  if (isSuperAdmin(u)) return true
  if ((P.INBOX_ACTIONS as string[]).includes(action)) return inboxMay(u, action)
  if (shutByLaunch(u.flags.closed, action)) return false
  const manual = manualList(u)
  const granted = manual ? manual.includes(action) : allowsAction(u.role, action)
  return granted || inheritsFromSections(u, action)
}

/** strcmp($known, $since) < 0، وما لم يُختم يُعدّ أقدم */
export const savedBefore = (known: string | null, since: string): boolean =>
  known === null || known === '' || byBytes(known, since) < 0
export function inheritsFromSections(u: User, action: string): boolean {
  const rule = INHERITED[action] ?? null
  if (rule === null || !savedBefore(u.permissions_known, rule.since)) return false
  return rule.sections.some((s) => allows(u, s)) || (rule.actions ?? []).some((a) => may(u, a))
}
export function inheritedActions(u: User): string[] {
  const list = manualList(u)
  return Object.keys(INHERITED).filter(
    (a) => !(list ? list.includes(a) : allowsAction(u.role, a)) && inheritsFromSections(u, a)
  )
}

/** ما كانت الأقسامُ تفتحه قبل أن تصير أفعالًا */
export function withLegacyActions(list: string[]): string[] {
  const out = [...list]
  for (const [section, actions] of Object.entries(LEGACY))
    if (out.includes(section)) out.push(...actions)
  return unique(out)
}

// ───── المالك وواتساب واللوحة ─────
export const hasManualPermissions = (u: User): boolean => manualList(u) !== null
export const isOwner = (u: User | null): boolean =>
  u !== null && u.role === 'admin' && !hasManualPermissions(u)
export function inboxMay(u: User, action: string): boolean {
  if (isOwner(u)) return true
  if (action === P.INBOX_VIEW) return C.INBOX.LEVELS.includes(u.whatsapp_inbox as string)
  return action === P.INBOX_REPLY && u.whatsapp_inbox === C.INBOX.REPLY
}
export function grantsInbox(actor: User | null): boolean {
  if (isOwner(actor)) return true
  return (
    actor !== null &&
    actor.business_id !== null &&
    isAdmin(actor) &&
    allows(actor, 'employees') &&
    inboxMay(actor, P.INBOX_REPLY)
  )
}
export function seesDashboardMoney(u: User | null): boolean {
  if (u === null) return false
  return isSuperAdmin(u) || isOwner(u) || u.dashboard_money !== false
}

// ───── ما يُمنح ومَن يُمسّ ─────
/** ما يملكه الموظّف ولا يملكه الفاعل — والفارغةُ إذنٌ بالمسّ */
export function beyond(actor: User | null, employee: User): string[] {
  if (!actor) return ['*']
  if (isOwner(actor) || actor.id === employee.id) return []
  return [
    ...SECTIONS.filter((s) => allows(employee, s) && !allows(actor, s)),
    ...ACTION_KEYS.filter((a) => may(employee, a) && !may(actor, a)),
    ...(P.INBOX_ACTIONS as string[]).filter((a) => may(employee, a) && !may(actor, a)),
  ]
}
export const mayTouch = (actor: User | null, employee: User): boolean =>
  beyond(actor, employee).length === 0
export const grantable = (actor: User | null): string[] =>
  actor
    ? [...SECTIONS.filter((s) => allows(actor, s)), ...ACTION_KEYS.filter((a) => may(actor, a))]
    : []
/** `closed`: ما أُغلق على المتجر. قسمٌ لم يُطلق بعدُ لا يُعدّ ممّا يمنحه الدور، وإلّا مُنع من لا يملكه من تعيين مديرٍ بسببه */
export const roleGrants = (role: string, closed: string[] = []): string[] =>
  [
    ...SECTIONS.filter((s) => roleAllows(role, s)),
    ...ACTION_KEYS.filter((a) => allowsAction(role, a)),
  ].filter((k) => !shutByLaunch(closed, k))
export function mayAssignRole(actor: User | null, role: string): boolean {
  const mine = new Set(grantable(actor))
  return roleGrants(role, actor?.flags.closed).every((k) => mine.has(k))
}

// ───── ما يُعرض ويُحفظ من القائمة اليدويّة ─────
export function shownList(u: User): string[] | null {
  const list = manualList(u) as string[] | null
  if (list === null) return null
  return unique([...list, ...Object.keys(INHERITED_SECTIONS).filter((s) => allows(u, s)), ...inheritedActions(u)])
}
export const shownRoleGrants = (u: User): string[] =>
  unique([...roleGrants(u.role ?? '', u.flags.closed), ...(manualList(u) ? [] : inheritedActions(u))])
export function permissionsChange(employee: User, submitted: string[] | null): boolean {
  const before = shownList(employee)
  if ((before === null) !== (submitted === null)) return true
  return submitted !== null && !sameSet(before!, submitted)
}
export const permissionsChangeFingerprint = (before: string[], after: string[]): string | null =>
  sameSet(before, after) ? null : `v1:${sorted(before).join(',')}>${sorted(after).join(',')}`

export type PermissionsPlan = {
  writes: boolean
  permissions: unknown
  known: string | null
  before: string[]
  after: string[]
  fingerprint: string | null
}
/** ما سيُكتب من صلاحيات الموظّف عند الحفظ، وما كان وما سيصير، وبصمةُ التغيير إن وجب تأكيده */
export function permissionsPlan(
  employee: User,
  role: string,
  submittedPresent: boolean,
  submitted: string[] | null
): PermissionsPlan {
  const before = shownList(employee) ?? shownRoleGrants(employee)
  let permissions: unknown = stored(employee.permissions)
  let known = employee.permissions_known
  // لا ينزل رقمُ قائمةٍ عمّا خُتمت به: من نُزعت منه الصفحةُ بعد إطلاقها لا يرثها لأنّ المفتاح أُغلق وفُتح
  const now = actionsVersion(employee.flags.closed)
  const version = savedBefore(known, now) ? now : known!
  let writes = false
  if (submittedPresent && permissionsChange(employee, submitted)) {
    ;[permissions, known, writes] = [submitted, version, true]
  } else if (role !== employee.role && savedBefore(known, version)) {
    ;[permissions, known, writes] = [shownList(employee), version, true]
  }
  const next: User = { ...employee, role, permissions, permissions_known: known }
  const after = shownList(next) ?? shownRoleGrants(next)
  const asks =
    role !== employee.role ||
    (manualList({ permissions }) !== null) !== hasManualPermissions(employee)
  return {
    writes,
    permissions,
    known,
    before,
    after,
    fingerprint: asks ? permissionsChangeFingerprint(before, after) : null,
  }
}

// ───── الأسماء ─────
const labelled = (locale: string, table: Table<string>): Table<string> =>
  Object.fromEntries(Object.entries(table).map(([k, v]) => [k, trans(locale, v)]))
export const sectionLabels = (locale: string) => labelled(locale, C.SECTION_LABELS)
export const actionLabels = (locale: string) => labelled(locale, ACTIONS)
/** بلا ما لم يُطلق بعدُ لهذا المتجر */
export const launched = (closed: string[], labels: Table<string>): Table<string> =>
  Object.fromEntries(Object.entries(labels).filter(([k]) => !shutByLaunch(closed, k)))
export const actionHints = (locale: string) => labelled(locale, P.ACTION_HINTS)
export function actionLabelsFor(
  locale: string,
  boutiquesHold: boolean,
  stockScreenOpen: boolean
): Table<string> {
  const labels = actionLabels(locale)
  if (!boutiquesHold) for (const k of P.BOUTIQUE_ACTIONS as string[]) delete labels[k]
  if (!stockScreenOpen) delete labels[P.STOCK_COUNT_APPROVE]
  return labels
}
/** اسمُ قسمٍ أو فعل، وما لا اسمَ له يُكتب بمفتاحه */
export function labelOf(locale: string, key: string): string {
  const label = (C.SECTION_LABELS as Table<string>)[key] ?? ACTIONS[key]
  return label === undefined ? key : trans(locale, label)
}
export function permissionsChangeSummary(
  locale: string,
  before: string[],
  after: string[]
): string {
  const names = (keys: string[]) =>
    keys.length ? keys.map((k) => labelOf(locale, k)).join('، ') : '—'
  return trans(
    locale,
    'هذا التبديل يغيّر صلاحيات الموظف — راجع المقارنة وأكّدها قبل الحفظ. يُسحب: :lost. ويُمنح: :gained.',
    {
      lost: names(before.filter((k) => !after.includes(k))),
      gained: names(after.filter((k) => !before.includes(k))),
    }
  )
}

// ───── الدخول إلى اللوحة والمسارات ─────
export function entersBySections(u: User | null): boolean {
  if (u === null) return false
  if (isSuperAdmin(u) || (P.PANEL_ROLES as string[]).includes(u.role as string)) return true
  return (manualList(u) ?? []).some(
    (s) => SECTIONS.includes(s as string) && !(P.OUTSIDE_PANEL as string[]).includes(s as string)
  )
}
/** WhatsAppInbox::canView */
export const inboxCanView = (u: User | null): boolean =>
  u !== null && u.business_id !== null && may(u, P.INBOX_VIEW) && u.flags.inboxAvailable
export const entersPanel = (u: User | null): boolean => entersBySections(u) || inboxCanView(u)
/** اسمُ المسار الذي تُفتح به اللوحة (route() عند المستدعي) */
export function panelEntry(u: User | null): string | null {
  if (u === null || !entersPanel(u)) return null
  if (isSuperAdmin(u)) return 'super-admin.dashboard'
  if (!entersBySections(u)) return 'admin.whatsappInbox.index'
  for (const s of SECTIONS)
    if (!(P.OUTSIDE_PANEL as string[]).includes(s) && allows(u, s) && ROUTES[s]) return ROUTES[s]
  return null
}
export function homeFor(u: User): string {
  if (isSuperAdmin(u)) return 'super-admin.dashboard'
  if (u.role === 'platform_sales') return 'super-admin.crm.leads.index'
  if (entersBySections(u) && allows(u, 'dashboard')) return ROUTES.dashboard
  if (allows(u, 'pos')) return ROUTES.pos
  return panelEntry(u) ?? 'login'
}
export const isShell = (route: string | null): boolean =>
  route !== null && (P.SHELL as string[]).includes(route)
export function routeAction(route: string | null): string | null {
  const [head, second] = (route ?? '').split('.')
  return head === 'admin' ? ((P.ACTION_ROUTES as Table<string>)[second ?? ''] ?? null) : null
}
export function sectionFromRoute(route: string | null): string {
  if (!route || route === '0') return 'dashboard'
  if (route === 'pos.payments') return 'finance'
  if (route.startsWith('pos.')) return 'pos'
  const [, section = 'dashboard', third = ''] = route.split('.')
  if (section === 'export') return (P.EXPORT_ALIASES as Table<string>)[third] ?? 'settings'
  return (P.ALIASES as Table<string>)[section] ?? section
}

// ───── BoutiqueAccess (ما يلزم سجلَّ الحركة) ─────
export const readsBoutiqueDues = (u: User | null): boolean => u !== null && may(u, P.BOUTIQUE_DUES)
/** نصُّ الحركة بلا مبالغ البوتيك عمّن لا يقرأ مستحقّاته */
export function activityText(
  subjectType: string | null,
  text: string | null,
  u: User | null
): string {
  const t = text ?? ''
  if (!(C.BOUTIQUE_SUBJECTS as string[]).includes(subjectType as string) || readsBoutiqueDues(u))
    return t
  return t.replace(/ بمبلغ .*$/su, '').replace(/^(شرط مرتجع البوتيك [^:]*):.*$/su, '$1')
}
