/** C6 — عميلٌ يُضاف من شاشة الفاتورة، والعميلُ الافتراضيّ لها */
import { defaultCustomer as defaultRules, storeCustomer as storeRules } from '../core/validation/generated/admin_customer_invoice_controller.js'
import { stamp } from '../console/clock.js'
import { cachePrefix } from '../console/ctx.js'
import { Abort } from '../settings/http.js'
import { allows } from '../settings/permissions.js'
import { action, blank, done } from './kit.js'

export const storeCustomer = action(async (a) => {
  const { x, bid, t } = a
  const data = await a.request.validateSet(storeRules({ bid }))
  const customer = await x.insert('customers', { ...data, name: String(data.name).trim(), business_id: bid, customer_type: data.customer_type ?? 'شركة' })
  // ‎Customer::saved‎ ← ‎CustomerPhone::forget‎
  await x.q('delete from cache where key = $1', [`${cachePrefix()}customer-phone-review-ids:${bid}`])
  await a.log('created', 'أضاف عميلًا: ' + customer.name)
  return { back: true, flash: { new_customer_id: customer.id }, toast: { msg: t('أُضيف العميل'), type: 'success' } }
})
export const defaultCustomer = action(async (a) => {
  const { x, bid, c, t } = a
  if (!allows(c.user, 'settings')) throw new Abort(403)
  const { customer_id: id } = await a.request.validateSet(defaultRules({ bid }))
  const value = id === null || id === undefined ? '' : String(id), key = 'default_customer_id'
  const row = await x.one('select * from settings where business_id = $1 and key = $2 limit 1', [bid, key])
  if (!row) await x.insert('settings', { business_id: bid, key, value })
  else if ((row.value ?? null) !== value) await x.q('update settings set value = $2, updated_at = $3 where id = $1', [row.id, value, stamp()])
  await a.log('settings', blank(id) ? 'رفع العميل الافتراضي لفواتير العملاء' : 'ضبط العميل الافتراضي لفواتير العملاء')
  return done(blank(id) ? t('رُفع العميل الافتراضي') : t('حُفظ العميل الافتراضي'))
})
