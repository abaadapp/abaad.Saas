/**
 * نقلٌ يدويّ لمنطق القرار من app/Support/Permissions.php و User::allows/may.
 * الجداول نفسها (MAP, ACTION_ROLES, …) ليست منسوخة باليد: مُصدَّرة من PHP إلى constants.json.
 * غير منقول (يؤخذ من Laravel مدخلًا ويُذكر في التقرير): WhatsAppInbox::available ، Boutiques::holds.
 */
import { BIO, bioOpen, shutByLaunch } from '../bio/launch.js'
import { permissionList } from '../shell/permission_list.js'
import { closedSections } from '../settings/business.js'
import { tr } from '../t5/lang.js'
import { K, ziggy, laravelBase } from './env.js'
import type { LaravelUser } from './session.js'

const isSuper = (u: LaravelUser) => u.role === 'super_admin'
/** ‎App\Casts\PermissionList‎: ‎null‎ بلا قائمة، وما رُمّز مرّتين يُفكّ — لا «بلا قائمة» يرث صلاحيات الدور */
const manual = (u: LaravelUser): string[] | null => { const list = permissionList(u.permissions); return list === null ? null : (Object.values(list) as string[]) }
const flags = (u: LaravelUser) => K.UNPORTED_BUSINESS_FLAGS[String(u.business_id)] ?? { inboxAvailable: false, boutiquesHold: false }

function roleAllows(role: string | null, section: string): boolean {
  if (role === 'super_admin') return true
  const abilities: string[] = K.MAP[role ?? ''] ?? []
  if (abilities.includes('*')) return true
  if (K.ALWAYS_OPEN.includes(section)) return true
  return abilities.includes(section)
}

export function allows(u: LaravelUser, section: string): boolean {
  if (isSuper(u)) return true
  const list = manual(u)
  const allowed = list ? list.includes(section) || inheritsSection(u, section) : roleAllows(u.role, section)
  if (allowed && section === 'dashboard' && hidesSales(u)) return false
  if (allowed && closedSections(u.agreement_features).includes(section)) return false // ‎Addons\Modules::closes‎
  if (allowed && section === BIO && !bioOpen(u.business_id)) return false
  return allowed
}

/** قائمةٌ يدويّةٌ حُفظت قبل أن يوجد هذا القسم: يرثه من كان له الفعلُ المذكور */
function inheritsSection(u: LaravelUser, section: string): boolean {
  const rule = K.INHERITED_SECTIONS[section]
  return rule !== undefined && savedBefore(u.permissions_known ?? null, rule.since) && rule.actions.some((a: string) => may(u, a))
}

export const productsOnly = (u: LaravelUser) => !['orders', 'inventory', 'expenses', 'finance', 'reports'].some((s) => allows(u, s))
function hidesSales(u: LaravelUser): boolean {
  return productsOnly(u) && flags(u).boutiquesHold
}

export const isOwner = (u: LaravelUser) => u.role === 'admin' && manual(u) === null

function inboxMay(u: LaravelUser, action: string): boolean {
  if (isOwner(u)) return true
  const level = u.whatsapp_inbox
  if (action === K.INBOX_VIEW) return K.INBOX_LEVELS.includes(level)
  if (action === K.INBOX_REPLY) return level === K.INBOX_REPLY_LEVEL
  return false
}

// strcmp(known, since) < 0 — مقارنة بايتات كما في PHP
const savedBefore = (known: string | null, since: string) =>
  known === null || known === '' || Buffer.compare(Buffer.from(known), Buffer.from(since)) < 0

function inheritsFromSections(u: LaravelUser, action: string): boolean {
  const rule = K.INHERITED_FROM_SECTIONS[action]
  if (!rule || !savedBefore(u.permissions_known ?? null, rule.since)) return false
  for (const s of rule.sections) if (allows(u, s)) return true
  for (const held of rule.actions ?? []) if (may(u, held)) return true
  return false
}

export function may(u: LaravelUser, action: string): boolean {
  if (isSuper(u)) return true
  if (K.INBOX_ACTIONS.includes(action)) return inboxMay(u, action)
  if (shutByLaunch(bioOpen(u.business_id) ? [] : [BIO], action)) return false
  const list = manual(u)
  const granted = list ? list.includes(action) : (K.ACTION_ROLES[action] ?? []).includes(u.role)
  return granted || inheritsFromSections(u, action)
}

export function entersBySections(u: LaravelUser | null): boolean {
  if (!u) return false
  if (isSuper(u) || K.PANEL_ROLES.includes(u.role)) return true
  return (manual(u) ?? []).some((s) => K.SECTIONS.includes(s) && !K.OUTSIDE_PANEL.includes(s))
}

export const inboxCanView = (u: LaravelUser | null) =>
  !!u && u.business_id !== null && may(u, K.INBOX_VIEW) && (u.business?.whatsapp_enabled ?? true) && flags(u).inboxAvailable

export const entersPanel = (u: LaravelUser | null) => entersBySections(u) || inboxCanView(u)

const routeUrl = (name: string) => laravelBase + '/' + String(ziggy.routes[name]?.uri ?? '').replace(/^\//, '')

export function panelEntry(u: LaravelUser | null): string | null {
  if (!u || !entersPanel(u)) return null
  if (isSuper(u)) return routeUrl('super-admin.dashboard')
  if (!entersBySections(u)) return routeUrl('admin.whatsappInbox.index')
  for (const s of K.SECTIONS as string[]) {
    if (K.OUTSIDE_PANEL.includes(s) || !allows(u, s)) continue
    if (K.ROUTES[s]) return routeUrl(K.ROUTES[s])
  }
  return null
}

export const isShell = (route: string | null) => route !== null && K.SHELL.includes(route)

export function routeAction(route: string | null): string | null {
  const parts = String(route ?? '').split('.')
  return parts[0] === 'admin' ? (K.ACTION_ROUTES[parts[1] ?? ''] ?? null) : null
}

export function sectionFromRoute(route: string | null): string {
  if (!route) return 'dashboard'
  if (route === 'pos.payments') return 'finance'
  if (route.startsWith('pos.')) return 'pos'
  const parts = route.split('.')
  const section = parts[1] ?? 'dashboard'
  if (section === 'export') return K.EXPORT_ALIASES[parts[2] ?? ''] ?? 'settings'
  return K.ALIASES[section] ?? section
}

/** auth كما في HandleInertiaRequests::share — عدا planFeatures (غير منقول) */
export function authProps(u: LaravelUser, session: Record<string, any>, locale = 'ar') {
  const bySections = entersBySections(u)
  const canView = inboxCanView(u)
  let abilities = (K.SECTIONS as string[]).filter((s) => allows(u, s))
  if (!bySections && canView) abilities = abilities.filter((s) => K.OUTSIDE_PANEL.includes(s))
  return {
    user: {
      id: Number(u.id),
      name: u.name,
      email: u.email,
      role: u.role,
      roleLabel: tr(locale, K.ROLE_LABELS[u.role] ?? String(u.role)),
      avatar: u.avatar ? (String(u.avatar).startsWith('http') ? u.avatar : '/storage/' + u.avatar) : '',
      branch: u.branch,
      businessId: u.business_id === null ? null : Number(u.business_id),
      crmOnly: u.role === 'platform_sales',
    },
    entersPanel: bySections || canView,
    isEmployee: u.business_id !== null && u.role !== 'admin',
    panelUrl: panelEntry(u),
    impersonating: Object.hasOwn(session, 'impersonator_id'),
    impersonationLimit: null,
    abilities,
    mayActions: [...(K.ACTION_KEYS as string[]), ...(K.INBOX_ACTIONS as string[])].filter((a) => may(u, a)),
  }
}
