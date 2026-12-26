/** C8 — بوّابةُ العملاء من جهة المتجر: Admin\RibbonPortalController (إيقافُ عميلٍ والسماحُ له، وملصقُ الرمز) */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { sniffMime } from '../core/validation/mime.js'
import { diskPath, storage } from '../console/support/files.js'
import { db, laravelBase } from '../t4/env.js'
import { logActivity } from '../settings/activity.js'
import { Abort, type Ctx, type Reply } from '../settings/http.js'
import { scalar } from '../settings/rows.js'
import { C } from './constants.js'
import { findCustomer } from './customers.js'
import type { Raw } from './gate.js'
import * as Portal from './support/portal.js'

/** متجرٌ بلا بوّابةٍ لا مسارَ له (404)، ومن لم يُؤذن له يُمنع (403) */
async function open(c: Ctx, may: (c: Ctx) => Promise<boolean>): Promise<void> {
  if (!(await Portal.portalOn(c.user.business_id))) throw new Abort(404)
  if (!(await may(c))) throw new Abort(403)
}
async function change(
  c: Ctx,
  what: string,
  act: (customer: Record<string, any>) => Promise<void>
): Promise<Reply> {
  await open(c, Portal.mayManage)
  const customer = await findCustomer(c)
  await act(customer)
  await logActivity(db, c, 'updated', `${what} — ${customer.name}`, {
    subjectId: Number(customer.id),
    subjectType: 'customer',
  })
  c.http.response.header('Cache-Control', 'no-store, private')
  return { json: { state: await Portal.state(c, customer) } }
}
export const stop = (c: Ctx): Promise<Reply> =>
  change(c, 'أوقف دخول العميل إلى بوابته', (x) => Portal.stop(x, c.user.id))
export const allow = (c: Ctx): Promise<Reply> =>
  change(c, 'سمح بدخول العميل إلى بوابته', Portal.allow)

const escape = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
/** StoreAsset::url: ختمُ الملفّ من وقت تعديله في مجلّد Laravel العامّ */
function stamped(name: string): string {
  const file = resolve(storage(), '../../public/fonts', name)
  if (!existsSync(file)) return name
  const at = String(Math.floor(statSync(file).mtimeMs / 1000))
  return `${name}?v=${createHash('md5').update(at).digest('hex').slice(0, 8)}`
}
/** InvoiceBranding::logo: مضمَّنٌ إن وُجد ملفُّه ولم يتجاوز ميجابايتين */
async function logo(bid: number): Promise<string | null> {
  const raw = String((await scalar('select logo from businesses where id = $1', [bid])) ?? '').trim()
  if (raw === '' || raw.startsWith('http') || raw.startsWith('data:')) return raw || null
  const file = diskPath('public', raw)
  if (existsSync(file) && statSync(file).size <= 2097152) {
    const bytes = readFileSync(file)
    return `data:${sniffMime(bytes) || 'image/png'};base64,${bytes.toString('base64')}`
  }
  return `${laravelBase}/storage/${raw}`
}
export async function poster(c: Ctx): Promise<Raw> {
  await open(c, Portal.mayShare)
  const values: Record<string, string> = {
    SHOP: escape(await Portal.shopName(c.bid)),
    LOGO: escape((await logo(c.bid)) ?? `${laravelBase}/brand/ribbon/logo.svg`),
    FONT: stamped('ibm-plex-arabic.css'),
  }
  const html = C.PORTAL.POSTER.replace(/@@(SHOP|LOGO|FONT)@@/g, (_, k: string) => values[k])
  return { raw: html, type: 'text/html; charset=UTF-8' }
}
