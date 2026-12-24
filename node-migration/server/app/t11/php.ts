/** T11 — ما تفعله PHP/Laravel بالمدخلات ويلزم تقليده: parse_str للاستعلام، TrimStrings، ConvertEmptyStringsToNull، Numerals. */
import { createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto'
import { appKey } from '../t4/env.js'

/** Str::trim — يحذف المسافات ومحارف FEFF/200B/200E من الطرفين (كما في t5a) */
export const laravelTrim = (s: string) => s.replace(/^[\s\uFEFF\u200B\u200E]+|[\s\uFEFF\u200B\u200E]+$/gu, '')

export type QueryValue = string | null | { array: true }
/**
 * Request::query() بعد TrimStrings وConvertEmptyStringsToNull: parse_str يحوّل «.» والمسافة في اسم المفتاح إلى «_» وآخر قيمةٍ لمفتاحٍ مكرّر تفوز.
 * مفتاحٌ بأقواس [] يصير مصفوفة (يُعلَّم {array:true} ولا تُحاكى محتوياتها).
 */
export function phpQuery(rawQuery: string): Map<string, QueryValue> {
  const out = new Map<string, QueryValue>()
  for (const part of rawQuery.replace(/^\?/, '').split('&')) {
    if (part === '') continue
    const eq = part.indexOf('=')
    const dec = (x: string) => { try { return decodeURIComponent(x.replace(/\+/g, ' ')) } catch { return x } }
    let k = dec(eq < 0 ? part : part.slice(0, eq))
    const v = eq < 0 ? '' : dec(part.slice(eq + 1))
    k = k.replace(/^ +/, '')
    const br = k.indexOf('[')
    const base = (br >= 0 ? k.slice(0, br) : k).replace(/[. ]/g, '_')
    if (base === '') continue
    if (br >= 0) { out.set(base, { array: true }); continue }
    const t = laravelTrim(v)
    // NormalizeNumbers: على GET مصدر المدخلات هو الاستعلام نفسه فيُحوَّل الهنديّ إلى ASCII إلا في مفاتيح password/secret/token
    const lk = base.toLowerCase()
    out.set(base, t === '' ? null : UNTOUCHED.some((n) => lk.includes(n)) ? t : numeralsToAscii(t))
  }
  return out
}

/** hash_equals */
export function hashEquals(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Crypt::decryptString (بلا unserialize) — صيغة Laravel: base64(JSON{iv,value,mac,tag}) وAES-256-CBC وHMAC-SHA256 */
export function decryptString(payload: string | null): string | null {
  if (payload === null || payload === undefined) return null
  const p = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'))
  const mac = createHmac('sha256', appKey).update(p.iv + p.value).digest('hex')
  if (!hashEquals(mac, String(p.mac))) throw new Error('The MAC is invalid.')
  const d = createDecipheriv('aes-256-cbc', appKey, Buffer.from(p.iv, 'base64'))
  return Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()]).toString('utf8')
}
/** Crypt::encryptString — لاختبارات الطرف الآخر فقط */
export function encryptString(plain: string, iv = Buffer.alloc(16, 7)): string {
  const c = createCipheriv('aes-256-cbc', appKey, iv)
  const value = Buffer.concat([c.update(Buffer.from(plain)), c.final()]).toString('base64')
  const ivb = iv.toString('base64')
  return Buffer.from(JSON.stringify({ iv: ivb, value, mac: createHmac('sha256', appKey).update(ivb + value).digest('hex'), tag: '' })).toString('base64')
}

const NUMERALS: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٫': '.', '٬': ',' }
export const numeralsToAscii = (s: string) => s.replace(/[٠-٩۰-۹٫٬]/gu, (c) => NUMERALS[c])
/** NormalizeNumbers::FIELDS — الحقول التي يُطبَّق عليها تطبيعٌ رقميٌّ إضافيّ (لا يُحاكى هنا: وجودها في حمولة إشعار ⇒ 501) */
export const NORMALIZED_FIELDS = new Set(['price', 'cost', 'amount', 'discount', 'tax', 'total', 'subtotal', 'delivery_fee', 'opening_balance', 'monthly', 'yearly', 'monthly_price', 'yearly_price', 'free_threshold', 'fee', 'paid', 'unit_price', 'balance', 'sellable', 'damaged', 'addon_price', 'min_order', 'value', 'salvage_value', 'paid_now', 'credit_limit', 'tax_amount', 'renewal_price', 'paid_amount', 'pay_amount', 'gross', 'net', 'store_delivery_fee', 'store_free_delivery_over', 'store_gift_card_price', 'salary', 'basic_salary', 'basic', 'allowances', 'deductions', 'overtime', 'vat_rate', 'loyalty_earn_rate', 'percent', 'loyalty_redeem_value', 'loyalty_redeem_percent', 'loyalty_redeem_min_invoice', 'loyalty_redeem_points', 'loyalty_redeem_min', 'loyalty_redeem_max_pct', 'loyalty_redeem_max_amount', 'redeem_discount', 'expected_total', 'wastage_percent', 'threshold', 'monthly_target', 'commission_rate', 'rate_percent', 'ceiling', 'quantity', 'inventory_quantity', 'supplier_discount', 'shipping_cost', 'units_per_purchase_unit', 'tax_rate', 'expected_value', 'whatsapp_pack_price', 'default_amount', 'budget'])
const UNTOUCHED = ['password', 'secret', 'token']
const TRIM_EXCEPT = new Set(['current_password', 'password', 'password_confirmation'])

export class NotPorted extends Error {}

/**
 * مسار المدخلات في مجموعة web لجسم JSON: TrimStrings (باستثناء كلمات المرور) ثمّ ConvertEmptyStringsToNull ثمّ NormalizeNumbers
 * (Numerals::toAscii لكلّ نصّ ليس مفتاحه password/secret/token؛ ومفاتيح FIELDS تُطبَّع بدالّة أخرى لا تُحاكى ⇒ NotPorted).
 */
export function normalizeInput(v: any, key = ''): any {
  if (Array.isArray(v)) return v.map((x) => normalizeInput(x, ''))
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalizeInput(x, k)]))
  if (typeof v !== 'string') return v
  let s = TRIM_EXCEPT.has(key) ? v : laravelTrim(v)
  if (s === '') return null
  const k = key.toLowerCase()
  if (UNTOUCHED.some((n) => k.includes(n))) return s
  s = numeralsToAscii(s)
  if (NORMALIZED_FIELDS.has(key)) throw new NotPorted(`NormalizeNumbers field «${key}»`)
  return s
}
