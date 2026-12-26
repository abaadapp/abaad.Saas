/**
 * C6 — ‎Paymob\QuickLink‎: طلبُ رابط دفع. العنوانُ من `ABAAD_PAYMOB_BASE` وحده: بلا ضبطه لا يخرج اتّصال، ويُقال «تعذّر الاتصال» كما يقوله Laravel حين لا يبلغ Paymob، فلا يُنشئ تشغيلٌ تجريبيّ رابطًا حقيقيًّا.
 */
import { strLimit } from '../console/support/str.js'
import { empty, Refused, type Api, type Row } from './kit.js'

/** ‎QuickLinkFailed‎ — `uncertain`: انقطع الجوابُ بعد طلب الإنشاء، فقد يكون الرابطُ أُنشئ هناك */
export class LinkFailed extends Refused {
  constructor(message: string, readonly uncertain = false) {
    super(message)
  }
}
export type Made = { id: string; url: string; order: string | null; expires: unknown; state: unknown }
const str = (v: unknown) => (v === null || v === undefined || typeof v === 'object' ? '' : v === true ? '1' : v === false ? '' : String(v)).trim()
const strings = (v: unknown): string[] => (typeof v === 'string' ? [v] : v !== null && typeof v === 'object' ? Object.values(v).flatMap(strings) : [])

async function send(a: Api, path: string, init: RequestInit, kind: { auth?: true; creates?: true }): Promise<Row> {
  const base = process.env.ABAAD_PAYMOB_BASE, { t } = a, creates = kind.creates === true
  // رفضٌ يفهمه المنادي لا 501: الفاتورةُ حُفظت قبل طلب رابطها، فمن رأى صفحةَ عطبٍ أعاد الحفظ وكرّرها
  if (!base) {
    console.error('paymob: ABAAD_PAYMOB_BASE غير مضبوط — لا رابطَ يُنشأ')
    throw new LinkFailed(t('تعذّر الاتصال بـ Paymob — حاول مرّة أخرى بعد قليل.'))
  }
  let status: number, body: any
  try {
    const r = await fetch(base + path, { method: 'POST', signal: AbortSignal.timeout(20000), ...init })
    status = r.status
    const raw = await r.text()
    try { body = JSON.parse(raw) } catch { body = null }
  } catch {
    throw new LinkFailed(t('تعذّر الاتصال بـ Paymob — حاول مرّة أخرى بعد قليل.'), creates)
  }
  const readable = body !== null && typeof body === 'object'
  if (status >= 200 && status < 300) {
    if (!readable) throw new LinkFailed(t('ردّت Paymob بما لا يُقرأ — لم يُنشأ الرابط.'), creates)
    return body
  }
  if (status === 401 || status === 403 || kind.auth) throw new LinkFailed(t('رفضت Paymob مفتاح API — راجعه في إعدادات Paymob.'), creates && status >= 500)
  if (status === 404) throw new LinkFailed(t('رقمُ تكاملٍ لا يطابق بيئة الحساب (Test أو Live) — راجع إعدادات Paymob.'))
  if (status >= 500) throw new LinkFailed(t('Paymob غير متاحة الآن — حاول مرّة أخرى بعد قليل.'), creates)
  const said = readable ? (body.detail ?? body.message ?? strings(body)[0]) : null
  throw new LinkFailed(t('رفضت Paymob الطلب: :why', { why: strLimit(typeof said === 'string' ? said.replace(/<[^>]*>/g, '') : t('خطأٌ غير معروف'), 160) }))
}
async function tokenOf(a: Api, apiKey: string): Promise<string> {
  const auth = await send(a, '/api/auth/tokens', { headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: apiKey }) }, { auth: true })
  const token = str(auth.token)
  if (token === '') throw new LinkFailed(a.t('رفضت Paymob مفتاح API — راجعه في إعدادات Paymob.'))
  return token
}
/** ‎QuickLink::cancel‎ — نعم صريحةٌ وحدها إلغاء */
export async function cancelLink(a: Api, apiKey: string, linkId: string): Promise<boolean> {
  const token = await tokenOf(a, apiKey)
  const said = await send(a, '/api/ecommerce/payment-links/cancel', { headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify({ payment_link_id: linkId }) }, {})
  return /^(1|true|on|yes)$/i.test(str(said.success))
}
export async function requestLink(a: Api, apiKey: string, fields: [string, string | null][], methods: number[], live: boolean): Promise<Made> {
  const token = await tokenOf(a, apiKey)
  const form = new FormData()
  for (const [name, value] of fields) if (!empty(value) || value === '0') form.append(name, value!)
  for (const id of methods) form.append('payment_methods', String(id))
  form.append('is_live', String(live))
  const made = await send(a, '/api/ecommerce/payment-links', { headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, body: form }, { creates: true })
  const id = str(made.id), url = str(made.shorten_url)
  if (id === '' || !URL.canParse(url)) throw new LinkFailed(a.t('ردّت Paymob بلا رابطٍ صالح — لم يُنشأ الرابط.'), id !== '')
  return { id, url, order: str(made.order) || null, expires: made.expires_at ?? null, state: made.state ?? null }
}
