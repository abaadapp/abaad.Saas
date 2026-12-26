/** C12 — ولادةُ الشركة وحسابُها: Business::creating، MerchantAccount، JobTitle::seedDefaults، BusinessTypes::provision، NewMerchantSubscription */
import { accountEmail, accountTaken } from '../../settings/account.js'
import { C as SETTINGS } from '../../settings/constants.js'
import { hashPassword } from '../../settings/password.js'
import { K } from '../constants.js'
import * as Orders from './addon_orders.js'
import { BUSINESS, renew } from './billing.js'
import { carbon, int, invalid, mbSub, now, num, parse, stamp, str, trim, truthy, type P, type Row } from './ctx.js'
import { forNewMerchant, sectorForNew, sectorFits, sectorRefusal } from './pricing.js'
const N = K.NewMerchantSubscription, B = K.Business
type By = { id: number; name: string }

/** Business::create — سياسةُ التسعير والقطاعُ يُختمان عند الولادة، والباقةُ من القطاع */
export async function createBusiness(x: P, data: Row): Promise<Row> {
  const row: Row = { is_demo: false, ...data }
  if (trim(row.pricing_policy) === '') row.pricing_policy = await forNewMerchant(x)
  if (trim(row.sector_id) === '') row.sector_id = await sectorForNew(x, row.plan_id ?? null)
  else if (!(await sectorFits(x, row.sector_id, row.plan_id ?? null))) throw invalid(x, { plan_id: sectorRefusal(x) })
  return x.create('businesses', row, BUSINESS)
}
export const ownerOf = (x: P, businessId: any): Promise<Row | null> => x.one(`select * from users where business_id = $1 and role = 'admin' and deleted_at is null order by id limit 1`, [businessId])
/** MerchantAccount::provision — والوظائفُ المبدئيّة قبله */
export async function provisionOwner(x: P, business: Row, email: string, password: string, name: string | null = null): Promise<Row> {
  const covered = await x.column('select role from job_titles where business_id = $1', [business.id]), labels = SETTINGS.ROLES.LABELS as Record<string, string>
  for (const role of SETTINGS.ROLES.STAFF as string[]) {
    if (covered.includes(role) || (await x.exists('select 1 from job_titles where business_id = $1 and name = $2 limit 1', [business.id, labels[role]]))) continue
    await x.create('job_titles', { business_id: business.id, name: labels[role], role })
  }
  return x.create('users', {
    business_id: business.id, name: truthy(name) ? name : truthy(business.owner_name) ? business.owner_name : business.name, email: trim(email).toLowerCase(), phone: business.phone, role: 'admin', job_title: labels.admin ?? 'admin', status: 'نشط', password: await hashPassword(password),
  })
}
export const createOwner = (x: P, business: Row, username: string, password: string) => provisionOwner(x, business, accountEmail(username), password)
export const usernameTaken = (x: P, username: string, except: number | null = null) => accountTaken(x.plain, username, except)
/** أقسامُ البداية لنوع النشاط — لمتجرٍ بلا أقسام */
export async function provisionCategories(x: P, business: Row): Promise<void> {
  if (await x.exists('select 1 from categories where business_id = $1 limit 1', [business.id])) return
  for (const [name, icon, color] of K.BusinessTypes.STARTER[business.type] ?? K.BusinessTypes.GENERIC) await x.create('categories', { business_id: business.id, name, icon, color })
}
/** TillTicket::onUserUpdated لتغيير كلمة المرور */
export const revokeTillTickets = (x: P, userId: any, reason: string) =>
  x.exec('update pos_till_tickets set revoked_at = $1, revoked_reason = $2, updated_at = $1 where revoked_at is null and (user_id = $3 or cashier_id = $3)', [stamp(), reason, userId])

// ───── NewMerchantSubscription ─────
export const trialDays = async (x: P): Promise<number> => Math.max(1, int(await x.platform('trial_days', K.TRIAL_DAYS)))
/** حالُ الشركة الجديدة ومدّتُها من طريقة اشتراكها */
export async function shape(x: P, d: Row, planId: any = null): Promise<Row> {
  const today = now().startOf('day'), D = 'yyyy-MM-dd', from = today.toFormat(D)
  if (d.subscription_mode === N.TRIAL) return { plan_id: (await x.value('select id from plans where code = $1 limit 1', [K.Plan.CODE_BASIC])) ?? (truthy(planId) ? planId : null), status: 'نشط', starts_at: from, ends_at: today.plus({ days: await trialDays(x) }).toFormat(D) }
  if (d.subscription_mode === N.PAID) return { status: B.AWAITING_PAYMENT, starts_at: from, ends_at: from }
  return { status: 'نشط', starts_at: from, ends_at: carbon(d.grant_until).toFormat(D) }
}
export async function start(x: P, business: Row, d: Row, by: By): Promise<string[]> {
  const invoices: string[] = []
  if (d.subscription_mode === N.TRIAL) return invoices
  if (truthy(d.cycle)) invoices.push((await renew(x, business, d.cycle)).invoice.number)
  for (const row of Object.values(d.addons ?? {}) as any[]) {
    const order = await Orders.orderFor(x, business, await x.findOrFail('subscription_addons', row.addon_id), d.cycle, int(row.quantity ?? 1), by, row.unit_price !== undefined && row.unit_price !== null && row.unit_price !== '' ? num(row.unit_price) : null, row.note ?? null)
    if (order.invoice_id) invoices.push(await x.value('select number from invoices where id = $1', [order.invoice_id]))
  }
  if (d.subscription_mode === N.GRANT) {
    const plan = await x.find('plans', business.plan_id)
    await x.log('created', 'منح «' + business.name + '» اشتراك «' + str(plan?.name) + '» بلا سداد حتى ' + str(business.ends_at) + ' — ' + mbSub(trim(d.grant_reason), 150), { business_id: null, subject_id: business.id, subject_type: 'business' })
  }
  return invoices
}
/** Vat::enabled — المفتاحُ المكتوب، وإلّا فالمتاجرُ الأقدم من تاريخ الإطفاء مفعَّلة */
export async function vatEnabled(x: P, business: Row): Promise<boolean> {
  const v = await x.value(`select value from settings where business_id = $1 and key = 'vat_enabled' limit 1`, [business.id])
  return v !== null ? String(v) === '1' : business.created_at !== null && parse(business.created_at) < parse(K.VAT_DEFAULT_OFF_FROM)
}
/** Tenancy::expired — نهايةُ يوم الانتهاء مضت */
export const expiredShop = (b: Row): boolean => b.ends_at !== null && parse(b.ends_at).endOf('day') < now()

