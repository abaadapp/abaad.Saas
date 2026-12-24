// T5B — عدّة المقارنة: تعيد استعمال t3c/lib.mjs (كلّ حالةٍ على Laravel ثمّ تُردّ القاعدة ثمّ على AdonisJS من الحال نفسها؛ مقارنة كلّ صفّ وكلّ قيد والردّين)
import { setMask } from '../t3c/lib.mjs'
export * from '../t3c/lib.mjs'
import { q, page } from '../t3c/lib.mjs'

// حقولٌ عشوائيّة في Laravel نفسه: مرجع SHR-<الوقت>-<3 أرقام> للمصروف، ورمز المنتج والباركود المولَّدان
setMask((t, o) => {
  if (t === 'expenses' && typeof o.reference === 'string') o.reference = o.reference.replace(/^SHR-\d{14}-\d{3}$/, 'SHR-##############-###')
  if (t === 'orders' && typeof o.client_uuid === 'string') o.client_uuid = '<uuid>'
  if (t === 'inventory_movements' && process.env.T5B_MASK_GENERATED && typeof o.sku === 'string' && /^[A-Z]{2,5}-\d{5}$/.test(o.sku)) o.sku = o.sku.replace(/\d{5}$/, '#####')
  if (t === 'products' && process.env.T5B_MASK_GENERATED) {
    if (typeof o.sku === 'string' && /^[A-Z]{2,5}-\d{5}$/.test(o.sku)) o.sku = o.sku.replace(/\d{5}$/, '#####')
    if (typeof o.barcode === 'string' && /^628\d{10}$/.test(o.barcode)) o.barcode = '628##########'
  }
  return o
})

export const setLocale = (email, locale) => q('update users set locale = $2 where email = $1', [email, locale])
export const REF = { adjust: '/admin/inventory/adjustments', stocktake: '/admin/inventory/stocktake', movements: '/admin/inventory/movements', products: '/admin/products' }
export const send = (jar, method, path, body, opts = {}) => (base) => page(base, jar, method, path, body, { referer: opts.referer ?? '/admin/inventory/adjustments', ...opts })
export const today = async () => (await q(`select (now() at time zone 'Asia/Muscat')::date::text d`))[0].d
export const dayShift = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
