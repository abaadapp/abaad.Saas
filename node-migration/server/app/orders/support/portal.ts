/** C8 — «بوابة عملاء RIBBON» من جهة المتجر: Portal وAccess (الرابط والإيقاف والأجهزة). لمتجرٍ واحدٍ يسمّيه الإعداد */
import { createHash, createHmac, randomBytes } from 'node:crypto'
import type { PoolClient } from 'pg'
import { appKeyRaw, db } from '../../t4/env.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import type { Queryable } from '../../settings/business.js'
import { NOW } from '../../settings/activity.js'
import type { Ctx } from '../../settings/http.js'
import * as P from '../../settings/permissions.js'
import { all, column, exists, first, scalar, transaction } from '../../settings/rows.js'
import { trim } from '../../core/validation/php.js'
import { C } from '../constants.js'
import { western } from './customer_phone.js'
import { isFilled } from './php.js'

type Row = Record<string, any>
export const STOPPED = 'staff'
const LIFTED = 'staff_lifted'
export const hash = (s: string): string => createHash('sha256').update(s).digest('hex')
export const token = (): string => randomBytes(32).toString('hex')
/** Access::secret: مفتاحٌ مشتقٌّ من مفتاح التطبيق */
const secret = createHmac('sha256', appKeyRaw).update('ribbon-customer-portal').digest()
export const phoneHash = (phone: string): string =>
  createHmac('sha256', secret)
    .update('phone|' + phone)
    .digest('hex')
export const normalize = (raw: string): string | null => whatsappPhone(western(raw))
export const shown = (customer: Row): string =>
  String((isFilled(customer.phone) ? customer.phone : customer.contact_phone) ?? '')
export const phoneOf = (customer: Row): string | null => normalize(shown(customer))

/** Portal::on — الإعدادُ يسمّي المتجر، وعنوانُه الفرعيّ له وحده */
export async function portalOn(businessId: number | null): Promise<boolean> {
  if (process.env.RIBBON_CUSTOMER_PORTAL === 'false') return false
  if (businessId === null || businessId !== C.PORTAL.BUSINESS) return false
  const holders = await column('select id from businesses where id = $1 or site_slug = $2', [
    businessId,
    C.PORTAL.LABEL,
  ])
  return holders.length === 1 && Number(holders[0]) === businessId
}
async function staff(businessId: number): Promise<{ share: number[]; manage: number[] }> {
  const raw = await scalar(
    "select value from settings where business_id = $1 and key = 'ribbon_portal_staff' limit 1",
    [businessId]
  )
  let saved: Row = {}
  try {
    saved = (JSON.parse(raw ?? 'null') as Row | null) ?? {}
  } catch {
    // نصٌّ فاسد: لا أحدَ مأذون
  }
  const ids = (key: string) => [saved[key] ?? []].flat().map(Number).filter(Boolean)
  return { share: ids('share'), manage: ids('manage') }
}
async function granted(c: Ctx, keys: ('share' | 'manage')[]): Promise<boolean> {
  if (!(await portalOn(c.user.business_id))) return false
  if (P.isOwner(c.user)) return true
  const list = await staff(c.bid)
  return keys.some((k) => list[k].includes(c.user.id))
}
export const mayShare = (c: Ctx): Promise<boolean> => granted(c, ['share', 'manage'])
export const mayManage = (c: Ctx): Promise<boolean> => granted(c, ['manage'])

/** InvoiceBranding::name */
export async function shopName(businessId: number): Promise<string> {
  const display = await scalar(
    "select value from settings where business_id = $1 and key = 'invoice_display_name' limit 1",
    [businessId]
  )
  if (trim(display ?? '') !== '') return trim(display)
  return trim((await scalar('select name from businesses where id = $1', [businessId])) ?? '')
}

// ───── الدخول: رابطٌ واحدٌ قائم لكلّ عميل، تحته أجهزتُه ─────
const LINK = `select *, to_char(created_at, 'YYYY-MM-DD HH24:MI') as since, to_char(last_used_at, 'YYYY-MM-DD HH24:MI') as used
  from customer_portal_links where business_id = $1 and customer_id = $2`
export const stopped = (customer: Row, on?: Queryable): Promise<boolean> =>
  exists(
    'select 1 from customer_portal_links where business_id = $1 and customer_id = $2 and revoked_why = $3 limit 1',
    [customer.business_id, customer.id, STOPPED],
    on
  )
async function close(tx: Queryable, link: Row, by: number | null, why: string): Promise<void> {
  await tx.query(
    `update customer_portal_links set revoked_at = ${NOW}, revoked_by = $2, revoked_why = $3, updated_at = ${NOW} where id = $1`,
    [link.id, by, why]
  )
  await tx.query(
    `update customer_portal_sessions set revoked_at = ${NOW}, updated_at = ${NOW} where link_id = $1 and revoked_at is null`,
    [link.id]
  )
}
/** Access::stands: رابطٌ ذهب صاحبُه أو تبدّل هاتفُه أو أُوقف يُغلق ساعةَ يُقرأ */
export async function stands(link: Row, wrote: () => void): Promise<boolean> {
  if (link.revoked_at !== null) return false
  const customer = await first('select * from customers where id = $1 and deleted_at is null', [
    link.customer_id,
  ])
  const why =
    customer === null || Number(customer.business_id) !== Number(link.business_id)
      ? 'customer_gone'
      : link.phone_hash !== phoneHash(phoneOf(customer) ?? '')
        ? 'phone_changed'
        : (await stopped(customer))
          ? 'stopped'
          : null
  if (why === null) return true
  wrote()
  await close(db, link, null, why)
  return false
}
export async function live(customer: Row, wrote: () => void): Promise<Row | null> {
  const link = await first(`${LINK} and revoked_at is null limit 1`, [
    customer.business_id,
    customer.id,
  ])
  return link && (await stands(link, wrote)) ? link : null
}
export async function writeLink(tx: PoolClient, customer: Row, stop?: { by: number }) {
  const end = stop ? `${NOW}, $6, '${STOPPED}'` : 'null, $6, null'
  const { rows } = await tx.query(
    `insert into customer_portal_links (business_id, customer_id, nonce, token_hash, phone_hash, revoked_at, revoked_by, revoked_why, created_at, updated_at)
     values ($1, $2, $3, $4, $5, ${end}, ${NOW}, ${NOW}) returning *`,
    [
      customer.business_id,
      customer.id,
      token(),
      hash(token()),
      phoneHash(phoneOf(customer) ?? ''),
      stop?.by ?? null,
    ]
  )
  return rows[0] as Row
}
export async function stop(customer: Row, by: number): Promise<void> {
  await transaction(async (tx) => {
    const open = await all(
      `${LINK} and revoked_at is null for update`,
      [customer.business_id, customer.id],
      tx
    )
    for (const link of open) await close(tx, link, by, STOPPED)
    if (!(await stopped(customer, tx))) await writeLink(tx, customer, { by })
  })
}
export const allow = async (customer: Row): Promise<void> =>
  void (await db.query(
    `update customer_portal_links set revoked_why = $4, updated_at = ${NOW} where business_id = $1 and customer_id = $2 and revoked_why = $3`,
    [customer.business_id, customer.id, STOPPED, LIFTED]
  ))
const devices = async (link: Row): Promise<number> =>
  await scalar(
    `select count(*)::int from customer_portal_sessions where link_id = $1 and revoked_at is null and expires_at > ${NOW}`,
    [link.id]
  )

/** RibbonPortalController::state */
export async function state(c: Ctx, customer: Row) {
  const link = await live(customer, () => (c.wrote = true))
  const inside = link !== null && link.used !== null
  return {
    manage: (await mayManage(c)) ? `/admin/customers/${customer.id}/portal` : null,
    url: C.PORTAL.URL,
    phone: phoneOf(customer) === null ? null : shown(customer),
    stopped: await stopped(customer),
    since: inside ? link.since : null,
    used: inside ? link.used : null,
    devices: link ? await devices(link) : 0,
  }
}

// ───── من جهة العميل: الدخولُ برقم هاتفه، وجهازٌ يُذكر تسعين يومًا ─────
const DAYS = `interval '90 days'`
/** Access::holder: صاحبُ الرقم — وإن تعدّدوا فأحدثُهم شراءً */
export async function holder(
  businessId: number,
  phone: string,
  lastSale: (customer: number) => Promise<string>
): Promise<Row | null> {
  const people = await all(
    `select * from customers where business_id = $1 and deleted_at is null and (phone <> '' or contact_phone <> '') order by id`,
    [businessId]
  )
  const found = people.filter((c) => phoneOf(c) === phone)
  if (found.length < 2) return found[0] ?? null
  const dated = await Promise.all(found.map(async (c) => ({ c, at: await lastSale(Number(c.id)) })))
  return dated.sort((a, b) => (a.at === b.at ? 0 : a.at < b.at ? 1 : -1))[0].c
}
/** الرابطُ القائم أو جديد؛ والفهرسُ الفريد يحسم طلبين معًا */
export async function grant(customer: Row, wrote: () => void): Promise<Row | null> {
  const standing = await live(customer, wrote)
  if (standing) return standing
  wrote()
  try {
    return await transaction((tx) => writeLink(tx, customer))
  } catch (e) {
    if ((e as { code?: string }).code !== '23505') throw e
    return live(customer, wrote)
  }
}
export async function openDevice(link: Row): Promise<string> {
  const raw = token()
  await db.query(
    `insert into customer_portal_sessions (business_id, customer_id, link_id, token_hash, expires_at, created_at, updated_at)
      values ($1, $2, $3, $4, ${NOW} + ${DAYS}, ${NOW}, ${NOW})`,
    [link.business_id, link.customer_id, link.id, hash(raw)]
  )
  return raw
}
export const closeDevice = async (id: number): Promise<void> =>
  void (await db.query(
    `update customer_portal_sessions set revoked_at = ${NOW}, updated_at = ${NOW} where id = $1`,
    [id]
  ))
export type Device = { id: number; customer: Row }
/** Access::session: جهازٌ لم يُغلق ورابطُه قائم — ويُجدَّد عمرُه كلَّ ساعة */
export async function device(
  businessId: number,
  tokens: (string | null)[],
  wrote: () => void
): Promise<Device | null> {
  for (const raw of new Set(tokens)) {
    if (raw === null) continue
    const s = await first(
      `select *, (last_seen_at is null or last_seen_at < ${NOW} - interval '1 hour') as stale from customer_portal_sessions
        where token_hash = $1 and business_id = $2 and revoked_at is null and expires_at > ${NOW} limit 1`,
      [hash(raw), businessId]
    )
    const link = s && (await first('select * from customer_portal_links where id = $1', [s.link_id]))
    if (!link || Number(link.customer_id) !== Number(s.customer_id) || !(await stands(link, wrote)))
      continue
    if (s.stale) {
      wrote()
      await db.query(
        `update customer_portal_sessions set last_seen_at = ${NOW}, expires_at = ${NOW} + ${DAYS}, updated_at = ${NOW} where id = $1`,
        [s.id]
      )
      await db.query(
        `update customer_portal_links set last_used_at = ${NOW}, updated_at = ${NOW} where id = $1`,
        [link.id]
      )
    }
    const customer = await first('select * from customers where id = $1', [link.customer_id])
    return { id: Number(s.id), customer: customer! }
  }
  return null
}
