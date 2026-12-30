/** C12 — ما يقرؤه ملفُّ العميل المحتمل (CRM) من طلبات التسجيل ويرسله منها: SignupFile::request وSignupQuoteWhatsApp::send. والطلبُ نفسُه من متحكّمه المولَّد (start/routes_c12.ts) */
import { randomInt } from 'node:crypto'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { env } from '../../console/ctx.js'
import { push, type Job } from '../../console/laravel_queue.js'
import { PhpObject } from '../../console/php_serialize.js'
import { rawurlencode } from '../../t5/php.js'
import { K } from '../constants.js'
import { decryptString } from './crypt.js'
import { int, iso, JU, json, now, num, parse, routeUrl, stamp, str, trim, truthy, type P, type Row } from './ctx.js'
import { phpBool } from './design.js'
import * as Files from './files.js'
import { plain3 } from './money.js'
import { sha, shareUrl } from './paper.js'
import { hasSalesLine } from './whatsapp.js'
import * as Sends from './sends.js'
const S = K.SignupRequests, D = K.SignupDocuments, W = K.SignupQuoteWhatsApp, A = K.Agreement
const obj = (v: any): Record<string, any> => (v !== null && v !== undefined && typeof v === 'object' ? v : {})
const rowsOf = (v: any): any[] => (v !== null && v !== undefined && typeof v === 'object' ? Object.values(v) : [])
type By = { id: number; name: string }
const about = (r: Row) => ({ business_id: null, subject_id: r.id, subject_type: 'signup_request' })

// ───── المدخل ─────
const phoneOf = (payload: any): string | null => whatsappPhone(str(payload?.owner?.phone ?? ''))
/** ما يحكم الوثيقةَ من مدخلات الاتفاق — مطبَّعًا، ومنه البصمة */
function inputs(payload: any): Record<string, any> {
  const money = (v: any) => (v === null || v === undefined || v === '' ? null : plain3(num(v))), fee = (v: any) => (v === null || v === undefined || v === '' || num(v) === 0 ? null : plain3(num(v))), text = (v: any) => (trim(v ?? '') === '' ? null : trim(v))
  const biz = obj(payload.business), owner = obj(payload.owner), sub = obj(payload.subscription), agreement = obj(payload.agreement), pricing = obj(payload.pricing), custom = truthy(agreement.custom)
  const sortKeys = (o: Row) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b)))), features: Row = {}, limits: Row = {}
  if (custom) {
    for (const [k, v] of Object.entries(obj(agreement.features))) if (typeof v === 'boolean') features[k] = v
    for (const [k, row] of Object.entries(obj(agreement.limits)) as [string, any][]) { const mode = row !== null && typeof row === 'object' ? (row.mode ?? A.PLAN) : A.PLAN; if (mode !== A.PLAN) limits[k] = { mode, value: mode === A.CUSTOM ? int(row.value ?? 0) : null } }
  }
  const addons = rowsOf(payload.addons).map((r) => ({ addon_id: int(r.addon_id ?? 0), quantity: Math.max(1, int(r.quantity ?? 1)), unit_price: money(r.unit_price), setup_fee: fee(r.setup_fee), usage_fee: money(r.usage_fee), usage_unit: text(r.usage_unit) })).sort((a, b) => a.addon_id - b.addon_id)
  const lines = rowsOf(pricing.custom_lines).map((r) => { const row = obj(r); return { name: trim(row.name ?? ''), quantity: Math.max(1, int(row.quantity ?? 1)), unit: money(row.unit), recurring: phpBool(row.recurring ?? false) } })
  const discount = obj(pricing.discount), on = truthy(discount.type) && num(discount.value ?? 0) > 0
  // وما زيد بعدها يدخل البصمةَ متى كُتب وحدَه: بصماتُ ما صدر قبله لا تتغيّر
  const extra = Object.fromEntries(Object.entries({ name_en: text(biz.name_en), cr: text(biz.cr), vat_number: text(biz.vat_number) }).filter(([, v]) => truthy(v))), sectors = [...new Set([...rowsOf(biz.sector_ids).map(int), int(biz.sector_id ?? 0)].filter((n) => n))].sort((a, b) => a - b)
  return {
    business: { name: text(biz.name), type: text(biz.type), city: text(biz.city), address: text(biz.address), ...extra, ...(sectors.length > 1 ? { sector_ids: sectors } : {}) }, owner: { name: text(owner.name), phone: phoneOf(payload), email: text(owner.email) },
    subscription: { mode: sub.mode ?? null, plan_id: sub.plan_id === undefined || sub.plan_id === null ? null : int(sub.plan_id), cycle: sub.cycle ?? null }, agreement: { custom, features: sortKeys(features), limits: sortKeys(limits) },
    pricing: {
      plan_price: money(pricing.plan_price), final_price: money(pricing.final_price), setup_fee: fee(pricing.setup_fee), renewal_price: money(pricing.renewal_price), discount: on ? { type: discount.type, value: money(discount.value) } : null, ...(lines.length ? { custom_lines: lines } : {}),
    },
    addons, document: { valid_days: payload.document?.valid_days === undefined || payload.document?.valid_days === null ? null : int(payload.document.valid_days), public_notes: text(payload.document?.public_notes) },
  }
}
const inputsHash = (payload: any): string => sha(JU(inputs(payload)))
const documentMatches = (r: Row, d: Row | null): boolean => d !== null && Boolean(d.is_current) && d.status === 'issued' && r.document_status === 'issued' && d.inputs_hash !== null && d.inputs_hash === inputsHash(json(r.payload) ?? {})

// ───── الوثيقةُ المبدئيّة ─────
const open = (d: Row): boolean => d.token_revoked_at === null && parse(d.token_expires_at) > now() && d.status === 'issued'
const url = (d: Row): string | null => (open(d) ? routeUrl('signup-quote.show', { token: decryptString(d.token_enc) }) : null)
/** أرشيفُ PDF ببصمته كما تركه Laravel */
function archived(d: Row): Buffer | null { const b = d.pdf_status === D.PDF_ARCHIVED ? Files.read('local', d.pdf_path) : null; return b && d.pdf_sha256 !== null && d.pdf_sha256 === sha(b) ? b : null }

// ───── ما تعرضه الشاشة ─────
const R = 'super-admin.signup-requests.'
async function documentView(x: P, d: Row, r: Row): Promise<Row> {
  const i = d.invoice_id ? await x.find('invoices', d.invoice_id) : null, sends = await x.q('select * from signup_request_sends where document_id = $1 order by id desc limit 10', [d.id])
  return {
    id: d.id, number: d.number, revision: d.revision, status: d.status, is_current: Boolean(d.is_current), total: num(d.total), reason: d.change_reason, issued_at: iso(d.issued_at), valid_until: d.valid_until?.slice(0, 10) ?? null,
    url: url(d), link_open: open(d), pdf_status: d.pdf_status, pdf_error: d.pdf_error, pdf_archived_at: iso(d.pdf_archived_at), matches: d.is_current ? documentMatches(r, d) : null, approved: Number(r.approved_document_id ?? 0) === Number(d.id),
    invoice: i ? { id: i.id, number: i.number, status: i.status, amount: num(i.amount) } : null,
    lines: rowsOf(json(d.snapshot)?.quote?.lines).map((l) => ({ type: l.type, name: l.name, quantity: l.quantity ?? 1, unit: l.unit, total: l.total })),
    sends: sends.map((s) => ({ id: s.id, kind: s.kind, status: s.status, phone: s.phone, error: s.error, at: iso(s.created_at), sent_at: iso(s.sent_at), delivered_at: iso(s.delivered_at), read_at: iso(s.read_at) })),
    pdf: routeUrl(R + 'pdf', { id: d.signup_request_id, docId: d.id }), send: routeUrl(R + 'send', { id: d.signup_request_id }), archive: routeUrl(R + 'archive', { id: d.signup_request_id, docId: d.id }), edit: routeUrl(R + 'edit', { id: d.signup_request_id }),
  }
}
export async function requestView(x: P, r: Row): Promise<Row> {
  const documents = []
  for (const d of await x.q('select * from signup_request_documents where signup_request_id = $1 order by revision desc', [r.id])) documents.push(await documentView(x, d, r))
  return {
    id: r.id, ref: r.ref, company_name: r.company_name, owner_name: r.owner_name, phone: r.phone, status: r.status, approval_status: r.approval_status, payment_status: r.payment_status, document_status: r.document_status, send_status: r.send_status,
    total: r.total !== null ? num(r.total) : null, business_id: r.business_id ?? (r.status === S.COMPLETED ? r.converts_business_id : null), converts_business_id: r.converts_business_id, source: r.source, crm_lead_id: r.crm_lead_id, cancel_reason: r.cancel_reason,
    payment: r.paid_at ? { amount: num(r.paid_amount), method: r.payment_method, reference: r.payment_reference, at: iso(r.paid_at), overpaid: r.overpaid_amount !== null ? num(r.overpaid_amount) : null } : null,
    settlement: r.settlement_status !== 'none' ? { status: r.settlement_status, amount: num(r.settlement_amount), method: r.settlement_method, reference: r.settlement_reference, note: r.settlement_note, at: iso(r.settled_at) } : null, documents,
  }
}

// ───── الإرسالُ عبر واتساب ─────
const company = async (x: P, d: Row): Promise<Row | null> => x.find('businesses', await x.value('select business_id from signup_requests where id = $1', [d.signup_request_id]))
async function afterPaymentBlocker(x: P, d: Row, kind: string): Promise<string | null> {
  const b = await company(x, d)
  if (b === null) return x.__('لم يُنشأ حسابُ الشركة بعد — الفاتورةُ النهائيّة تصدر بعد السداد وإنشاء الحساب.')
  const p = await Sends.parts(x, b)
  if (kind !== W.INVOICE && p.agreement === null) return x.__('لا اتفاقيةَ موقّعةً لهذه الشركة.')
  return kind !== W.CONTRACT && (p.invoice === null || p.invoice.status !== K.Billing.PAID) ? x.__('فاتورةُ الاشتراك لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.') : null
}
async function unavailable(x: P, d: Row, phone: string | null, link: string | null, kind: string): Promise<string | null> {
  const after = W.AFTER_PAYMENT.includes(kind)
  if (!after && (!d.is_current || link === null)) return x.__('هذه الوثيقةُ لم تعد المعتمدة أو رابطُها مُلغى — أصدر رابطًا جديدًا.')
  if (phone === null) return x.__('رقمُ العميل غيرُ صالح.')
  const why = after ? await afterPaymentBlocker(x, d, kind) : null
  if (why !== null) return why
  if (kind === W.PDF && archived(d) === null) return x.__('ملفُّ الوثيقة لم يُؤرشف — أعد أرشفته من ملفّ الطلب ثمّ أرسله، أو أرسل الرابط.')
  if (!(await hasSalesLine(x))) return x.__('رقم مبيعات أبعاد غير موصول — شارك الرابط يدويًّا.')
  const lead = await x.find('crm_leads', await x.value('select crm_lead_id from signup_requests where id = $1', [d.signup_request_id]))
  if (lead?.whatsapp_window_at && parse(lead.whatsapp_window_at) > now().minus({ hours: 24 })) return null
  return x.__('نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.')
}
const LABEL: Record<string, string> = { link: 'رابط', pdf: 'ملفّ', invoice: 'الفاتورة النهائيّة', contract: 'الاتفاقية الموقّعة', file: 'ملفّ الاشتراك الكامل' }
const sendJob = (sendId: number, language: string): Job => {
  const queue = env('META_WHATSAPP_QUEUE', 'whatsapp')!, cls = 'App\\Jobs\\SendSignupQuoteWhatsApp'
  return { name: cls, tries: 3, backoff: [30, 120], timeout: null, queue, command: new PhpObject(cls, [['sendId', sendId], ['language', language], ['queue', queue], ['afterCommit', true]]) } as Job
}
export async function send(x: P, d: Row, by: By, lang: string, wanted: string): Promise<{ kind: string; state: string; message: string | null; manual_url: string | null }> {
  const r = (await x.find('signup_requests', d.signup_request_id))!, kind = W.KINDS.includes(wanted) ? wanted : W.LINK, after = W.AFTER_PAYMENT.includes(kind), phone = whatsappPhone(str(json(d.snapshot)?.customer?.phone ?? r.phone)), language = lang === 'en' ? 'en' : 'ar'
  const invoice = d.invoice_id ? await x.find('invoices', d.invoice_id) : null, link = (invoice ? await shareUrl(x, invoice) : null) ?? url(d)
  const manual_url = phone === null ? null : after ? 'https://wa.me/' + phone : link !== null ? 'https://wa.me/' + phone + '?text=' + rawurlencode(W.BODIES[language].replaceAll('{{1}}', link)) : null
  const recent = () => x.one('select * from signup_request_sends where document_id = $1 and kind = $2 and status = any($3) and created_at >= $4 order by id desc limit 1', [d.id, kind, W.IN_FLIGHT, stamp(now().minus({ seconds: W.DEDUPE_SECONDS }))])
  const again = (s: Row) => ({ kind: s.kind, state: s.status, manual_url, message: x.__('أُرسلت قبل لحظات — لم تُكرَّر.') })
  const was = await recent()
  if (was) return again(was)
  const why = await unavailable(x, d, phone, link, kind)
  const { row, fresh } = await x.tx(async () => {
    await x.lock('signup_requests', r.id)
    const other = await recent()
    if (other) return { row: other, fresh: false }
    const made = await x.create('signup_request_sends', { signup_request_id: r.id, document_id: d.id, kind, phone: phone ?? '', status: why === null ? 'queued' : 'unavailable', error: why, requested_by: by.id, idempotency_key: sha([d.id, kind, phone ?? '', Date.now() / 1000, randomInt(1, 2 ** 47)].join('|')) })
    await x.exec('update signup_requests set send_status = $1, updated_at = $2 where id = $3', [made.status, stamp(), r.id])
    await x.log('created', 'طلب إرسال وثيقة ' + d.number + ' عبر واتساب (' + LABEL[kind] + '): ' + made.status, about(r))
    if (why === null) await x.afterCommit(async () => void (await push(x.client, sendJob(Number(made.id), language))))
    return { row: made, fresh: true }
  })
  return fresh ? { kind: row.kind, state: row.status, manual_url, message: row.error } : again(row)
}
