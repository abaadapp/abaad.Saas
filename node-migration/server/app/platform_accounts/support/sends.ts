/** C12 — app/Support/Platform/{SubscriptionFile, InvoiceSends}.php: ملفُّ الاشتراك وروابطُه وطلبُ إرساله. (ملفّاتُ PDF نفسُها غيرُ منقولة) */
import { createHash } from 'node:crypto'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { env } from '../../console/ctx.js'
import { push, type Job } from '../../console/laravel_queue.js'
import { PhpObject } from '../../console/php_serialize.js'
import { K } from '../constants.js'
import { NotPortedData } from '../../t12/panel_props.js'
import * as Agreements from './agreements.js'
import { filled, json, now, parse, routeUrl, stamp, str, truthy, type P, type Row } from './ctx.js'
import { decryptString } from './crypt.js'
import * as Docs from './documents.js'
import * as Files from './files.js'
import { linkDays, shareBlocker, shareState, shareUrl, snapshotOf } from './paper.js'
const B = K.Billing, DOC = K.PlatformDocument, SF = K.SubscriptionFile, IS = K.InvoiceSends, R = 'super-admin.businesses.'

// ───── SubscriptionFile ─────
export async function pick(x: P, business: Row, id: any = null): Promise<Row | null> {
  if (truthy(id)) return x.one('select * from invoices where business_id = $1 and id = $2', [business.id, String(id)])
  return (await x.one('select * from invoices where business_id = $1 and signup_document_id is not null order by id limit 1', [business.id])) ?? x.one('select * from invoices where business_id = $1 and kind = $2 order by id limit 1', [business.id, B.KIND_SUBSCRIPTION])
}
type Linked = { agreement: Row | null; own: Row[]; addenda: Row[] }
export async function linked(x: P, i: Row): Promise<Linked> {
  const signed = (d: Row | null) => (d !== null && d.status === DOC.SIGNED ? d : null)
  let doc = i.agreement_document_id ? await x.find('platform_documents', i.agreement_document_id) : null
  doc ??= i.signup_document_id ? await x.one('select * from platform_documents where signup_document_id = $1 and kind = $2 and status = $3 order by id desc limit 1', [i.signup_document_id, DOC.KIND_AGREEMENT, DOC.SIGNED]) : await Agreements.addendumOf(x, i)
  doc = signed(doc)
  if (doc === null) return { agreement: null, own: [], addenda: [] }
  if (doc.kind === DOC.KIND_ADDENDUM) return { agreement: signed(await x.find('platform_documents', doc.parent_document_id)), own: [doc], addenda: [] }
  return { agreement: doc, own: [], addenda: await x.q('select * from platform_documents where parent_document_id = $1 and kind = $2 and status = $3 order by id', [doc.id, DOC.KIND_ADDENDUM, DOC.SIGNED]) }
}
const keptRow = (x: P, businessId: any, kind: string, ref: string) => x.one('select * from platform_attachments where business_id = $1 and kind = $2 and ref = $3 order by id desc limit 1', [businessId, kind, ref])
/** أصلٌ محفوظٌ ببصمته — أو null إن غاب أو تغيّر */
export async function kept(x: P, businessId: any, kind: string, ref: string): Promise<Buffer | null> {
  const row = await keptRow(x, businessId, kind, ref), bytes = row ? Files.read('local', row.path) : null
  return row && bytes && row.sha256 !== null && row.sha256 === createHash('sha256').update(bytes).digest('hex') ? bytes : null
}
export async function archiveState(x: P, i: Row): Promise<string> {
  if (i.status !== B.PAID) return 'not_due'
  const n = Number(await x.value('select count(*) from platform_attachments where business_id = $1 and kind = $2 and ref = $3', [i.business_id, SF.FINAL_INVOICE, i.number]))
  if (n === 0) return 'missing'
  return (await kept(x, i.business_id, SF.FINAL_INVOICE, i.number)) === null ? 'lost' : n > 1 ? 'regenerated' : 'kept'
}
export async function parts(x: P, business: Row, given: Row | null = null) {
  const invoice = given ?? (await pick(x, business)), l: Linked = invoice ? await linked(x, invoice) : { agreement: null, own: [], addenda: [] }, missing: string[] = []
  if (invoice === null) missing.push(x.__('لا فاتورةَ اشتراكٍ لهذه الشركة.'))
  else if (invoice.status !== B.PAID) missing.push(x.__('الفاتورة :n لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.', { n: invoice.number }))
  if (l.agreement === null && !l.own.length) missing.push(x.__('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.'))
  return { invoice, ...l, missing }
}
export async function describe(x: P, i: Row): Promise<Record<string, any>> {
  const purpose = json(i.paper)?.purpose ?? null
  return {
    id: i.id, number: i.number, amount: str(i.amount), issued_at: i.issued_at, paid: i.status === B.PAID,
    kind: i.signup_document_id !== null ? 'first' : K.PlatformPaper.PURPOSES.includes(purpose) ? purpose : i.kind === B.KIND_ADDON ? 'addon' : i.kind === B.KIND_MESSAGES ? 'messages' : 'subscription',
    note: i.note, new_paper: (await snapshotOf(x, i)) !== null, archive: await archiveState(x, i),
  }
}
async function pendingAddendum(x: P, i: Row) {
  if (!(await Agreements.consentNeeded(x, i))) return null
  let doc = await Agreements.addendumOf(x, i)
  if (doc !== null && (await Agreements.cancelIfSuperseded(x, doc))) doc = null
  return { required: await Agreements.required(x), number: doc?.number ?? null, status: doc ? Docs.stateOf(doc) : 'none', show_url: doc ? routeUrl('super-admin.documents.show', { id: doc.id }) : null, blockers: doc ? [] : await Agreements.invoiceAddendumBlockers(x, i) }
}
export async function summary(x: P, business: Row | null, chosen: Row | null = null): Promise<Record<string, any> | null> {
  if (business === null) return null
  const p = await parts(x, business, chosen), i = p.invoice, query: Record<string, any> = i ? { invoice: i.id } : {}
  const doc = (d: Row) => ({ number: d.number, signer: d.signer_name ?? null, signer_role: d.signer_role, signed_at: d.signed_at === null ? null : d.signed_at.slice(0, 16), url: routeUrl('super-admin.documents.pdf', { id: d.id }) })
  const invoices = []
  for (const row of await x.q('select * from invoices where business_id = $1 and status <> $2 order by id desc limit 100', [business.id, B.CANCELLED])) invoices.push(await describe(x, row))
  const of = (name: string) => (i ? routeUrl(R + name, { business: business.id, invoice: i.id }) : null)
  return {
    invoice: i ? { ...(await describe(x, i)), url: routeUrl(R + 'final-invoice', { business: business.id }, query) } : null, invoices, agreement: p.agreement ? doc(p.agreement) : null, own: p.own.map(doc), addenda: p.addenda.map(doc),
    pending_addendum: i ? await pendingAddendum(x, i) : null, missing: p.missing, full_url: routeUrl(R + 'subscription-file', { business: business.id }, query), send_url: routeUrl(R + 'send-documents', { business: business.id }),
    archive_url: of('archive-invoice'), addendum_url: of('invoice-addendum'), link_revoke_url: of('invoice-link.revoke'), link_reissue_url: of('invoice-link.reissue'),
  }
}

// ───── InvoiceSends ─────
const phoneOf = (b: Row) => whatsappPhone(str(b.phone))
async function lead(x: P, b: Row): Promise<Row | null> {
  const via = await x.value('select crm_lead_id from signup_requests where business_id = $1 and crm_lead_id is not null order by id desc limit 1', [b.id]), phone = phoneOf(b)
  return (via ? await x.find('crm_leads', via) : null) ?? (await x.one('select * from crm_leads where converted_business_id = $1 order by id desc limit 1', [b.id])) ?? (phone ? await x.one('select * from crm_leads where phone = $1 order by id desc limit 1', [phone]) : null)
}
export const windowOpen = async (x: P, b: Row): Promise<boolean> => { const l = await lead(x, b); return l !== null && l.whatsapp_window_at !== null && parse(l.whatsapp_window_at) > now().minus({ hours: 24 }) }
/** WhatsAppConnection::isUsable لخطٍّ تملكه المنصّة: موصولٌ برمزٍ لم ينتهِ. قفلُ الفوترة لأرقام المتاجر وحدها (WhatsAppBillingLock::applies) */
function usable(c: Row): boolean {
  if (c.link_type === 'own_app') throw new NotPortedData('platform line linked as own_app (WhatsAppOwnApp::sendAccount) — C16')
  return ['active', 'reauthorization_required'].includes(c.status) && filled(c.phone_number_id) && filled(c.access_token) && filled(decryptString(c.access_token)) && (c.token_expires_at === null || parse(c.token_expires_at) > now())
}
/** CrmWhatsApp::line — رقمُ مبيعات أبعاد الموصول، أو رقمُ الإشعارات إن سُمح بمشاركته */
export async function crmLine(x: P): Promise<Row | null> {
  const line = (purpose: string) => x.one(`select * from whatsapp_connections where owner_type = 'platform' and purpose = $1 and status = 'active' order by id desc limit 1`, [purpose]), own = await line('crm_sales')
  if (own && usable(own)) return own
  if (String((await x.value("select value from settings where business_id is null and key = 'crm_whatsapp_shared' limit 1")) ?? '') !== '1') return null
  const notices = await line('notifications')
  return notices && usable(notices) ? notices : null
}
export async function contentBlocker(x: P, i: Row, kind: string): Promise<string | null> {
  if (i.status === B.CANCELLED) return x.__('الفاتورة ملغاة.')
  if (i.status !== B.PAID) return x.__('الفاتورة :n لم تُسدَّد بعد — الإرسالُ للعميل بعد تأكيد السداد. قبلَه حمّل الملفَّ أو شارك الوثيقةَ المبدئيّة يدويًّا.', { n: i.number })
  if (kind === IS.INVOICE) return null
  if (kind === IS.LINK) return shareBlocker(x, i)
  const l = await linked(x, i)
  return l.agreement === null && !l.own.length ? x.__('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.') : null
}
export async function unavailable(x: P, b: Row, i: Row, kind: string): Promise<string | null> {
  const why = await contentBlocker(x, i, kind)
  if (why !== null) return why
  if (phoneOf(b) === null) return x.__('رقمُ العميل غيرُ صالح.')
  if ((await crmLine(x)) === null) return x.__('رقم مبيعات أبعاد غير موصول — شارك الملفّ أو الرابط يدويًّا.')
  return (await windowOpen(x, b)) ? null : x.__('نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.')
}
/** SendPlatformInvoiceWhatsApp::dispatch — صفُّ طابور Laravel نفسُه، يعالجه عاملُه */
export const sendJob = (sendId: number): Job => {
  const queue = env('META_WHATSAPP_QUEUE', 'whatsapp')!
  return { name: 'App\\Jobs\\SendPlatformInvoiceWhatsApp', tries: 3, backoff: [30, 120], timeout: null, queue, command: new PhpObject('App\\Jobs\\SendPlatformInvoiceWhatsApp', [['sendId', sendId], ['queue', queue], ['afterCommit', true]]) } as Job
}
export async function send(x: P, business: Row, invoice: Row, kind: string, by: { id: number; name: string }, language: string): Promise<{ kind: string; state: string; message: string | null }> {
  const lang = language === 'en' ? 'en' : 'ar', why = await unavailable(x, business, invoice, kind)
  const { row, fresh } = await x.tx(async () => {
    await x.lock('businesses', business.id)
    const recent = await x.one('select * from platform_invoice_sends where invoice_id = $1 and kind = $2 and status = any($3) and created_at >= $4 order by id desc limit 1', [invoice.id, kind, IS.IN_FLIGHT, stamp(now().minus({ seconds: IS.DEDUPE_SECONDS }))])
    if (recent) return { row: recent, fresh: false }
    const made = await x.create('platform_invoice_sends', { business_id: business.id, invoice_id: invoice.id, kind, language: lang, phone: phoneOf(business) ?? '', status: why === null ? 'queued' : 'unavailable', error: why, requested_by: by.id, requested_by_name: by.name })
    await x.log('created', 'طلب إرسال الفاتورة ' + invoice.number + ' عبر واتساب (' + kind + '): ' + made.status, { business_id: null, subject_id: business.id, subject_type: 'business' })
    if (why === null) await x.afterCommit(async () => void (await push(x.client, sendJob(Number(made.id)))))
    return { row: made, fresh: true }
  })
  return { kind: row.kind, state: row.status, message: fresh ? row.error : x.__('أُرسلت قبل لحظات — لم تُكرَّر.') }
}
export async function sendsState(x: P, b: Row, i: Row | null): Promise<Record<string, any>> {
  const phone = phoneOf(b), blocked: Record<string, string | null> = {}, has: Record<string, boolean> = {}
  for (const k of IS.KINDS) { blocked[k] = i ? await unavailable(x, b, i, k) : x.__('لا فاتورةَ لهذه الشركة.'); if (i) has[k] = (await contentBlocker(x, i, k)) === null }
  const link = i ? await shareUrl(x, i) : null
  return {
    line: (await crmLine(x)) !== null, window_open: await windowOpen(x, b), blocked, paid: i?.status === B.PAID, has: i ? has : [], chat_url: phone ? 'https://wa.me/' + phone : null, link_url: link,
    link: i ? { state: await shareState(x, i), expires_at: link ? (i.share_expires_at?.slice(0, 10) ?? null) : null, days: await linkDays(x) } : null,
    sends: (await x.q('select s.*, i.number as invoice_number from platform_invoice_sends s left join invoices i on i.id = s.invoice_id where s.business_id = $1 order by s.id desc limit 12', [b.id])).map((s) => ({
      id: s.id, kind: s.kind, status: s.status, error: s.error, invoice: s.invoice_number, at: s.created_at === null ? null : s.created_at.slice(0, 16) })),
  }
}
