/**
 * C4 — صفحةُ الإعدادات: PageController::settingsIndex وأقسامُها. الجرسُ من C10 (shell/bell.ts)، وشجرةُ الحسابات من C7 (finance/chart.ts).
 */
import type { LaravelRequest } from '../core/validation/index.js'
import { trim } from '../core/validation/php.js'
import { env } from '../console/ctx.js'
import { X } from '../finance/core.js'
import { panelData as chartData } from '../finance/chart.js'
import { allNotifications } from '../shell/bell.js'
import { mailConfigured } from '../shell/mail.js'
import type { Web } from '../shell/web.js'
import { db } from '../t4/env.js'
import { blockReason } from '../t4/tenancy.js'
import { activityData } from './activity_page.js'
import * as panel from './backup_panel.js'
import { branchList } from './branches.js'
import { featureAllowed } from './business.js'
import { C } from './constants.js'
import { devicesData } from './devices.js'
import { employeesData } from './employees.js'
import { avatarUrl, routeUrl, userOf, type Ctx, type Reply } from './http.js'
import * as P from './permissions.js'
import { policiesPanel } from './policies.js'
import * as portal from './portal.js'
import { all, scalar } from './rows.js'
import { approvers } from './settings.js'
import { vatEnabled } from './setup.js'
import { displayImage } from './public_disk.js'
import * as store from './store_summary.js'
import { templateList } from './templates.js'
import { trashData } from './trash.js'

const text = (v: unknown) => String(v ?? '')
/** أسماءُ الحقول في كلّ قسمٍ من الشاشة */
function fieldsBySection(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [key, { section }] of Object.entries(
    C.SETTINGS.KEYS as Record<string, { section: string }>
  ))
    (out[section] ??= []).push(key)
  return out
}
/** ‎Demo::allNotifications‎ يقرأ من الطلب صاحبَه ومتجرَه ولغتَه وعملةَ العرض وحدها؛ فيُعطاها من سياقنا */
function notifications(c: Ctx) {
  const { user, shop, bid, locale, t } = c
  const supporting = Object.hasOwn(c.session, 'impersonator_id')
  const session = { get: (key: string) => c.session[key] ?? null }
  const reader = { user, shop, bid, locale, t, supporting, session, ip: c.http.request.ip() }
  return allNotifications(reader as unknown as Web)
}
/** تُنشئ حساباتِ النظام الناقصة كما يفعل Laravel عند فتح الشجرة */
async function chart(c: Ctx) {
  const client = await db.connect()
  try {
    return await chartData({ x: new X(client, c), bid: c.bid })
  } finally {
    client.release()
  }
}
async function sectionProps(
  c: Ctx,
  name: string | null,
  request: LaravelRequest
): Promise<Record<string, unknown>> {
  switch (name) {
    case 'branches':
      return { branches: await branchList(c.bid) }
    case 'employees':
      return employeesData(c)
    case 'devices': {
      const { branches, ...rest } = await devicesData(c)
      return { ...rest, branchOptions: branches }
    }
    case 'activity':
      return activityData(c, request)
    case 'trash':
      return trashData(c)
    case 'policies':
      return { accountingPolicies: await policiesPanel(c) }
    case 'backup':
      return { archive: await panel.archives(c), backups: await panel.backups(c) }
    case 'chart':
      return P.allows(c.user, 'finance') ? chart(c) : {}
    default:
      return {}
  }
}

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { t, bid } = c
  const [shop] = await all(
    `select *, to_char(created_at, 'YYYY-MM-DD HH24:MI:SS') as created from businesses where id = $1`,
    [bid]
  )
  const site = await store.siteSettings(bid)
  const rows = await all('select key, value from settings where business_id = $1 order by id', [
    bid,
  ])
  const saved: Record<string, string | null> = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  const themed = store.themeOf(shop) !== null
  const pay = await store.gateway(bid, themed)
  const locked =
    (await blockReason({ role: 'admin', status: 'نشط', business: shop })) === 'subscription_expired'
  const serving = shop.status === 'نشط' && featureAllowed(c.shop, 'website') && !locked
  const products = await all(
    'select id::int as id, name, image, active, published from products where business_id = $1 and deleted_at is null order by published desc, name',
    [bid]
  )
  const alerts = await all(
    `select id::int as id, type, message, section, metric, operator, threshold, color, to_char(due_at, 'YYYY-MM-DD"T"HH24:MI') as due_at, active from custom_alerts where business_id = $1 order by id desc`,
    [bid]
  )
  const people = await all(
    "select * from users where business_id = $1 and role <> 'super_admin' and deleted_at is null order by name",
    [bid]
  )
  const recovery = await scalar(
    "select to_char(recovery_email_verified_at, 'YYYY-MM-DD HH24:MI') from users where id = $1",
    [c.user.id]
  )
  const hasEmail = trim(text(shop.email)) !== ''
  const asked = request.input('section')
  const name = typeof asked === 'string' ? asked : null
  return {
    page: 'Admin/Settings/Index',
    props: {
      settings: {
        ...saved,
        vat_enabled: vatEnabled(saved.vat_enabled ?? null, shop.created) ? '1' : '0',
      },
      settingsFields: fieldsBySection(),
      business: {
        name: shop.name,
        name_en: shop.name_en,
        phone: shop.phone,
        email: shop.email,
        address: shop.address,
        logo: shop.logo ? avatarUrl(shop.logo) : null,
      },
      site,
      fieldStates: store.fieldStates(site),
      fulfilments: store.fulfilments(site),
      storeBranches: await all(
        'select id::int as id, name from branches where business_id = $1 and deleted_at is null order by id',
        [bid]
      ),
      pageSections: store.pageOrder(bid, site),
      mail: {
        deliverable: mailConfigured() && hasEmail,
        reason: !mailConfigured()
          ? t('إرسالُ البريد غير مضبوط على الخادم — تُحفظ هذه الخيارات ولا يصل منها شيء حتى يُضبط.')
          : hasEmail
            ? null
            : t('لا بريد إلكتروني لنشاطك — اكتبه في «بيانات النشاط» ليصلك ما تفتحه هنا.'),
      },
      store: {
        slug: shop.site_slug,
        domain: env('STOREFRONT_DOMAIN', 'abaadapp.om'),
        themes: Object.entries(C.STORE.THEMES).map(([value, { label, accent }]) => ({
          value,
          label: t(label),
          accent,
        })),
        suggestion: store.slug(text(shop.name)),
        productCount: products.filter((p) => p.active && p.published).length,
        products: products.map((p) => ({
          ...p,
          image: trim(text(p.image)) === '' ? null : displayImage(p.image),
        })),
        path: store.addressPath(shop, site),
        pricing: store.pricing(),
        serves: await store.serves(c, site, serving),
        readiness: themed ? await store.readiness(c, site, pay.card_ready) : null,
        themed: themed ? { omit: C.STORE.OMITTED } : null,
        gateway: pay,
        checkout: themed,
      },
      templates: templateList(c),
      recovery: {
        email: c.user.recovery_email,
        verified: recovery !== null,
        verified_at: recovery,
        mail_ready: mailConfigured(),
      },
      notificationsAll: await notifications(c),
      customAlerts: alerts.map((a) => ({
        ...a,
        threshold: a.threshold === null ? null : Number(a.threshold),
      })),
      alertMetrics: Object.entries(C.ALERTS.METRICS).map(([key, m]) => ({
        key,
        label: t(m.label),
        unit: m.unit,
        section: m.section,
      })),
      alertSections: P.sectionLabels(c.locale),
      dualApproval: { owner: P.isOwner(c.user), others: await approvers(c, c.user.id) },
      staffPermissions: people
        .map((row) => userOf(row, c.shop))
        .map((u) => ({
          id: u.id,
          name: u.name,
          job_title: u.job_title || P.roleLabel(c.locale, u.role),
          manual: P.hasManualPermissions(u),
          count: P.manualList(u)?.length ?? 0,
        })),
      section: name,
      ...(await sectionProps(c, name, request)),
      ...((await portal.mayManage(c))
        ? { portalUrl: routeUrl('admin.settings.portal.index') }
        : {}),
    },
  }
}
