/** C6 — إشعارُ Paymob كما يصل: قراءةُ حقوله وتوقيعُه (‎Paymob::signature/verify‎) */
import { createHmac, timingSafeEqual } from 'node:crypto'

const FIELDS = ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending',
  'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success']

export type Obj = Record<string, any>
export const get = (o: Obj, path: string): any => path.split('.').reduce<any>((v, k) => (v !== null && typeof v === 'object' ? (v[k] ?? null) : null), o)
export const text = (o: Obj, path: string): string => { const v = get(o, path); return v === null || typeof v === 'object' ? '' : String(v).trim() }
/** ‎filter_var(…, FILTER_VALIDATE_BOOL)‎ */
export const flag = (o: Obj, path: string): boolean => /^(1|true|on|yes)$/i.test(text(o, path))

/** ‎Paymob::signature‎ — الحقولُ بترتيبٍ تفرضه البوّابة */
export const signature = (o: Obj, secret: string): string =>
  createHmac('sha512', secret).update(FIELDS.map((f) => { const v = get(o, f); return v === null || typeof v === 'object' ? '' : String(v) }).join('')).digest('hex')
export function verified(o: Obj, given: unknown, secret: string): boolean {
  if (secret === '' || typeof given !== 'string' || given === '') return false
  const a = Buffer.from(signature(o, secret)), b = Buffer.from(given.toLowerCase())
  return a.length === b.length && timingSafeEqual(a, b)
}
