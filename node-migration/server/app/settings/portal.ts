/** C4 — «بوّابة العملاء» في الإعدادات: RibbonPortalController (الإعدادات وحدها) وPortal وما يلزم من Access. لمتجرٍ واحدٍ في الضبط، ولغيره 404 */
import { createHash, createHmac, randomBytes } from 'node:crypto'
import type { LaravelRequest } from '../core/validation/index.js'
import { toAscii } from '../core/validation/normalise.js'
import { str, toInt, type PhpValue } from '../core/validation/php.js'
import { whatsappPhone } from '../core/validation/custom_rules.js'
import * as rules from '../core/validation/generated/admin_ribbon_portal_controller.js'
import { env } from '../console/ctx.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import { appKeyRaw, db } from '../t4/env.js'
import { logActivity, NOW } from './activity.js'
import { C } from './constants.js'
import { Abort, back, modelNotFound, routeUrl, userOf, type Ctx, type Reply } from './http.js'
import * as P from './permissions.js'
import { all, column, exists, first, idParam, insertRow, rowCount, transaction } from './rows.js'
import { readSetting, writeSetting } from './settings.js'

type Row = Record<string, any>
type Staff = { share: number[]; manage: number[] }
const { BUSINESS, LABEL, STAFF, STOPPED, LIFTED, URL, QR } = C.PORTAL
const PER_PAGE = 20

/** مشغَّلةٌ لهذا المتجر: هو صاحبُها في الضبط، واسمُ نطاقها له وحده */
async function isOn(bid: number): Promise<boolean> {
  if (
    bid !== BUSINESS ||
    !['true', '1', 'on', 'yes', '(true)'].includes(
      (env('RIBBON_CUSTOMER_PORTAL', 'true') ?? '').toLowerCase()
    )
  )
    return false
  const holders = await column('select id::int from businesses where id = $1 or site_slug = $2', [
    bid,
    LABEL,
  ])
  return holders.length === 1 && holders[0] === bid
}
async function staffOf(bid: number): Promise<Staff> {
  let saved: any = null
  try {
    saved = JSON.parse((await readSetting(bid, STAFF)) ?? 'null')
  } catch {
    /* قيمةٌ لا تُقرأ: لا أحد */
  }
  const ids = (list: unknown) =>
    P.unique([list ?? []].flat().map((v) => Number(toInt(v as PhpValue)))).filter((n) => n !== 0)
  return { share: ids(saved?.share), manage: ids(saved?.manage) }
}
/** ‎Portal::mayManage‎ */
export async function mayManage(c: Ctx): Promise<boolean> {
  if (!(await isOn(c.bid))) return false
  if (P.isOwner(c.user)) return true
  const { manage } = await staffOf(c.bid)
  return manage.includes(c.user.id)
}
/** يفتحها صاحبُ النشاط ومن وُكّل إليه أن يديرها */
async function open(c: Ctx): Promise<Staff> {
  if (!(await isOn(c.bid))) throw new Abort(404)
  const staff = await staffOf(c.bid)
  if (!P.isOwner(c.user) && !staff.manage.includes(c.user.id)) throw new Abort(403)
  return staff
}
const path = (name: string, params = {}) => new globalThis.URL(routeUrl(name, params)).pathname

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const staff = await open(c)
  const where = `l.business_id = $1 and (l.revoked_why = $2 or (l.revoked_at is null and l.last_used_at is not null))`
  const [total] = await column(`select count(*)::int from customer_portal_links l where ${where}`, [
    c.bid,
    STOPPED,
  ])
  const page = resolvePage(request.input('page') === null ? undefined : str(request.input('page')))
  const links = await all(
    `select l.id::int as id, coalesce(c.name, '—') as customer, case when l.last_used_at is not null then to_char(l.created_at, 'YYYY-MM-DD HH24:MI') end as since,
            to_char(l.last_used_at, 'YYYY-MM-DD HH24:MI') as used, l.revoked_at is not null as stopped,
            (select count(*)::int from customer_portal_sessions s where s.link_id = l.id and s.revoked_at is null and s.expires_at > now() at time zone '${C.APP_TZ}') as devices
       from customer_portal_links l left join customers c on c.id = l.customer_id and c.deleted_at is null
      where ${where} order by l.last_used_at is null, l.last_used_at desc, l.id desc limit ${PER_PAGE} offset $3`,
    [c.bid, STOPPED, (page - 1) * PER_PAGE]
  )
  const people = await all(
    "select * from users where business_id = $1 and deleted_at is null and status = 'نشط' order by name",
    [c.bid]
  )
  const name =
    ((await readSetting(c.bid, 'invoice_display_name')) ?? '').trim() || c.shop.business.name.trim()
  const url = `${c.http.request.protocol()}://${c.http.request.host()}${c.http.request.url()}`
  return {
    page: 'Admin/Settings/CustomerPortal',
    props: {
      portal: { url: URL, qr: QR, poster: routeUrl('admin.customers.portal.poster'), name },
      urls: {
        self: path('admin.settings.portal.index'),
        staff: path('admin.settings.portal.staff'),
        signOut: path('admin.settings.portal.signOut'),
      },
      links: links.map((l) => ({ ...l, url: path('admin.settings.portal.link', { link: l.id }) })),
      pagination: paginateMeta(total, PER_PAGE, page, links.length, url, []),
      employees: people
        .map((u) => userOf(u, c.shop))
        .filter((u) => !P.isOwner(u))
        .map((u) => ({
          id: u.id,
          name: u.name,
          role: P.roleLabel(c.locale, u.role),
          share: staff.share.includes(u.id),
          manage: staff.manage.includes(u.id),
        })),
      mayGrant: P.isOwner(c.user),
    },
  }
}
export async function saveStaff(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await open(c)
  if (!P.isOwner(c.user)) throw new Abort(403)
  const data = await request.validateSet(rules.staff())
  const people = await all(
    'select * from users where business_id = $1 and deleted_at is null order by id',
    [c.bid]
  )
  const mine = people
    .map((u) => userOf(u, c.shop))
    .filter((u) => !P.isOwner(u))
    .map((u) => u.id)
  const keep = (asked: unknown) => {
    const ids = Object.values(asked as Row).map(Number)
    return mine.filter((id) => ids.includes(id))
  }
  await transaction(async (tx) => {
    await writeSetting(
      tx,
      c.bid,
      STAFF,
      JSON.stringify({ share: keep(data.share), manage: keep(data.manage) })
    )
    await logActivity(tx, c, 'updated', 'عدّل صلاحيات بوابة العملاء')
  })
  return back({ msg: c.t('حُفظت صلاحيات بوابة العملاء'), type: 'success' })
}

/** صاحبُ الرابط، ولو حُذف من العملاء */
async function linked(c: Ctx, why: string | null): Promise<Row> {
  await open(c)
  const id = c.http.params.link
  const link = await first(
    'select * from customer_portal_links where business_id = $1 and id = $2 and revoked_why is not distinct from $3',
    [c.bid, idParam(id), why]
  )
  if (!link) throw modelNotFound('CustomerPortalLink', id)
  const customer = await first('select * from customers where business_id = $1 and id = $2', [
    c.bid,
    link.customer_id,
  ])
  if (!customer) throw modelNotFound('Customer', link.customer_id)
  return customer
}
const hash = (v: string) => createHash('sha256').update(v).digest('hex')
const phoneHash = (customer: Row): string => {
  const secret = createHmac('sha256', appKeyRaw).update('ribbon-customer-portal').digest()
  const phone =
    whatsappPhone(
      toAscii(customer.phone?.trim() ? customer.phone : (customer.contact_phone ?? ''))
    ) ?? ''
  return createHmac('sha256', secret)
    .update('phone|' + phone)
    .digest('hex')
}
const logCustomer = (c: Ctx, on: Parameters<typeof logActivity>[0], what: string, customer: Row) =>
  logActivity(on, c, 'updated', `${what} — ${customer.name}`, {
    subjectId: Number(customer.id),
    subjectType: 'customer',
  })

/** ‎Access::stop‎: روابطُه تُغلق ويخرج من أجهزته، ويبقى سطرٌ يمنع دخوله */
export async function stop(c: Ctx): Promise<Reply> {
  const customer = await linked(c, null)
  const mine = [c.bid, customer.id]
  await transaction(async (tx) => {
    const live = await column(
      'select id from customer_portal_links where business_id = $1 and customer_id = $2 and revoked_at is null for update',
      mine,
      tx
    )
    await tx.query(
      `update customer_portal_links set revoked_at = ${NOW}, revoked_by = $2, revoked_why = $3, updated_at = ${NOW} where id = any($1)`,
      [live, c.user.id, STOPPED]
    )
    await tx.query(
      `update customer_portal_sessions set revoked_at = ${NOW}, updated_at = ${NOW} where link_id = any($1) and revoked_at is null`,
      [live]
    )
    if (
      !(await exists(
        'select 1 from customer_portal_links where business_id = $1 and customer_id = $2 and revoked_why = $3 limit 1',
        [...mine, STOPPED],
        tx
      ))
    ) {
      const row = {
        business_id: c.bid,
        customer_id: customer.id,
        nonce: randomBytes(32).toString('hex'),
        token_hash: hash(randomBytes(32).toString('hex')),
        phone_hash: phoneHash(customer),
        revoked_by: c.user.id,
        revoked_why: STOPPED,
      }
      const id = await insertRow(tx, 'customer_portal_links', row)
      await tx.query(`update customer_portal_links set revoked_at = ${NOW} where id = $1`, [id])
    }
    await logCustomer(c, tx, 'أوقف دخول العميل إلى بوابته', customer)
  })
  return back({ msg: c.t('أُوقف الدخول وخرج العميل من أجهزته'), type: 'success' })
}
export async function allow(c: Ctx): Promise<Reply> {
  const customer = await linked(c, STOPPED)
  await transaction(async (tx) => {
    await tx.query(
      `update customer_portal_links set revoked_why = $4, updated_at = ${NOW} where business_id = $1 and customer_id = $2 and revoked_why = $3`,
      [c.bid, customer.id, STOPPED, LIFTED]
    )
    await logCustomer(c, tx, 'سمح بدخول العميل إلى بوابته', customer)
  })
  return back({ msg: c.t('سُمح بالدخول، وتفتح صفحة العميل برقم هاتفه'), type: 'success' })
}
export async function signOutAll(c: Ctx): Promise<Reply> {
  await open(c)
  const n = await rowCount(
    `update customer_portal_sessions set revoked_at = ${NOW}, updated_at = ${NOW} where business_id = $1 and revoked_at is null and expires_at > now() at time zone '${C.APP_TZ}'`,
    [c.bid]
  )
  await logActivity(db, c, 'updated', `أخرج عملاء البوابة كلَّهم من أجهزتهم (${n})`)
  return back({ msg: c.t('خرج العملاء من أجهزتهم: :n', { n }), type: 'success' })
}
