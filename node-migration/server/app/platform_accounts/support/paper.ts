/** C12 — app/Support/Platform/PlatformPaper.php: تجميدُ ورقة الفاتورة، وما يُقرأ منها، ورابطُها الآمن. (رسمُ HTML في paper_html.ts) */
import { createHash } from 'node:crypto'
import { K } from '../constants.js'
import { decryptString, encryptString } from './crypt.js'
import { designSnapshot, paperLanguage } from './design.js'
import { DomainException, int, json, now, num, parse, random, routeUrl, stamp, truthy, trim, type P, type Row } from './ctx.js'
import { baisa, toMoney } from './money.js'
const PP = K.PlatformPaper, B = K.Billing
export const sha = (s: string | Buffer): string => createHash('sha256').update(s).digest('hex')

/** Plan::nameIn */
export const planName = (p: Row, lang: string): string => { const en = trim(p.name_en); return lang === 'en' && en !== '' ? en : String(p.name) }
/** نصٌّ بلغة ورق المنصّة */
export const worded = async (x: P, key: string, replace: Record<string, any> = {}): Promise<string> => x.inLanguage(await paperLanguage(x), () => x.__(key, replace))

export type Line = { type?: string; code?: string | null; capability?: string | null; name: string; quantity?: number; unit: number; recurring?: boolean }
export async function freeze(x: P, invoice: Row, purpose: string, lines: Line[], cycle: string | null = null, plan: string | null = null): Promise<Row> {
  try {
    const business = await x.find('businesses', invoice.business_id), reference = business ? await x.find('plans', business.plan_id) : null, language = await paperLanguage(x)
    let sum = 0
    const rows = lines.map((l) => {
      const q = Math.max(1, int(l.quantity ?? 1)), unit = baisa(num(l.unit))
      sum += unit * q
      return { type: l.type ?? 'custom', code: l.code ?? null, capability: l.capability ?? null, name: String(l.name), quantity: q, unit: toMoney(unit), total: toMoney(unit * q), recurring: l.recurring ?? true }
    })
    const total = num(invoice.amount)
    if (!rows.length || sum !== baisa(total)) throw new DomainException(x.__('بنودُ الفاتورة :n لا تساوي مبلغَها — لم تصدر. راجع السعرَ وأعد المحاولة.', { n: invoice.number }))
    const recurring = toMoney(rows.reduce((s, r) => s + (r.recurring ? baisa(r.total) : 0), 0))
    await x.save('invoices', invoice, { paper: {
      revision: 1, language, purpose: PP.PURPOSES.includes(purpose) ? purpose : 'renewal', issued_at: invoice.issued_at ?? now().toFormat('yyyy-MM-dd'),
      customer: {
        company: business?.name ?? null, type: business?.type ?? null, city: business?.city ?? null, address: business?.address ?? null,
        owner: business?.owner_name ?? null, phone: business?.phone ?? null, email: business?.email ?? null,
      },
      paper: { version: PP.VERSION, design: await designSnapshot(x) }, custom: false, notes: null,
      quote: {
        mode: 'paid', cycle, policy: null, plan: { id: invoice.plan_id ?? business?.plan_id ?? null, name: plan ?? (reference ? planName(reference, language) : null) },
        lines: rows, usage: [], subtotal: total, discount: { type: null, value: null, amount: 0 }, tax: { rate: 0, amount: 0, applicable: false },
        total, renewal: recurring, currency: 'OMR', limits: [], features: [],
      },
    } }, { paper: 'json' })
  } catch (e: any) {
    x.note('error', 'platform invoice paper not frozen', { invoice: invoice.number, error: e.message })
    if (e instanceof DomainException) throw e
    throw new DomainException(x.__('تعذّر تثبيتُ بيانات الفاتورة :n فلم تصدر — لم يُكتب شيء. أعد المحاولة.', { n: invoice.number }))
  }
  return invoice
}

/** أللفاتورة لقطةٌ مجمَّدة بورق المنصّة الجديد؟ — لقطتُها أو لقطةُ وثيقة طلب التسجيل */
export async function snapshotOf(x: P, invoice: Row): Promise<{ snapshot: any; own: any; document: Row | null } | null> {
  const own = json(invoice.paper), has = own !== null && typeof own === 'object' && Object.keys(own).length > 0
  const document = invoice.signup_document_id ? await x.find('signup_request_documents', invoice.signup_document_id) : null
  const snapshot = has ? own : document ? (json(document.snapshot) ?? {}) : {}
  return int(snapshot.paper?.version ?? 0) < PP.VERSION ? null : { snapshot, own: has ? own : null, document }
}
export async function linkDays(x: P, days: number | null = null): Promise<number> {
  const d = days ?? int(await x.value('select value from settings where business_id is null and key = $1 limit 1', [PP.LINK_DAYS_SETTING]))
  return d >= 1 ? Math.min(PP.LINK_DAYS_MAX, d) : PP.LINK_DAYS_DEFAULT
}
export async function shareState(x: P, i: Row): Promise<'unavailable' | 'revoked' | 'none' | 'expired' | 'active'> {
  if (i.status !== B.PAID || (await snapshotOf(x, i)) === null) return 'unavailable'
  if (i.share_token_enc === null) return i.share_revoked_at !== null ? 'revoked' : 'none'
  return i.share_expires_at !== null && parse(i.share_expires_at) < now() ? 'expired' : 'active'
}
const shareUrlOf = (token: string) => routeUrl('platform-invoice.show', { token })
export async function shareUrl(x: P, invoice: Row): Promise<string | null> {
  let state = await shareState(x, invoice)
  if (state === 'none') {
    const token = random(48)
    await x.exec('update invoices set share_token_hash = $1, share_token_enc = $2, share_expires_at = $3, updated_at = $4 where id = $5 and share_token_hash is null and share_revoked_at is null',
      [sha(token), encryptString(token), stamp(now().plus({ days: await linkDays(x) }).endOf('day')), stamp(), invoice.id])
    Object.assign(invoice, await x.find('invoices', invoice.id))
    state = await shareState(x, invoice)
  }
  return state === 'active' ? shareUrlOf(decryptString(String(invoice.share_token_enc))) : null
}
export async function revokeShare(x: P, invoice: Row): Promise<Row> {
  return x.tx(async () => {
    const i = (await x.lock('invoices', invoice.id))!, had = i.share_token_hash !== null
    await x.save('invoices', i, { share_token_hash: null, share_token_enc: null, share_expires_at: null, share_revoked_at: stamp() }, { share_expires_at: 'datetime', share_revoked_at: 'datetime' })
    if (had) await x.log('updated', 'ألغى الرابطَ الآمن للفاتورة ' + i.number + ' — لم يعد يفتحها', { business_id: null, subject_id: i.business_id, subject_type: 'business' })
    return i
  })
}
export async function reissueShare(x: P, invoice: Row, days: number | null = null): Promise<string> {
  return x.tx(async () => {
    const i = (await x.lock('invoices', invoice.id))!
    if ((await shareState(x, i)) === 'unavailable') throw new DomainException((await shareBlocker(x, i)) ?? x.__('لا رابطَ لهذه الفاتورة.'))
    const token = random(48)
    await x.save('invoices', i, { share_token_hash: sha(token), share_token_enc: encryptString(token), share_expires_at: stamp(now().plus({ days: await linkDays(x, days) }).endOf('day')), share_revoked_at: null }, { share_expires_at: 'datetime', share_revoked_at: 'datetime' })
    await x.log('updated', 'أصدر رابطًا آمنًا جديدًا للفاتورة ' + i.number + ' — الرابط السابق لم يعد يعمل', { business_id: null, subject_id: i.business_id, subject_type: 'business' })
    return shareUrlOf(token)
  })
}
export async function shareBlocker(x: P, i: Row): Promise<string | null> {
  if (i.status === B.CANCELLED) return x.__('الفاتورة ملغاة.')
  if ((await snapshotOf(x, i)) === null) return x.__('هذه فاتورةٌ قديمةٌ بلا لقطةٍ مجمَّدة — لا رابطَ آمنًا لها؛ أرسل ملفَّها.')
  if (i.status !== B.PAID) return x.__('الفاتورة :n لم تُسدَّد بعد — رابطُ الفاتورة النهائيّة يُعطى بعد تأكيد السداد.', { n: i.number })
  const s = await shareState(x, i)
  return s === 'revoked' ? x.__('رابطُ هذه الفاتورة ملغى — أعد إصدارَه أوّلًا.') : s === 'expired' ? x.__('انتهت صلاحيّةُ رابط هذه الفاتورة — أعد إصدارَه أوّلًا.') : null
}
export { truthy }
