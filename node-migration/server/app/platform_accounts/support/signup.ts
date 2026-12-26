/** C12 — app/Support/Signup/{SignupRequests, SignupDocuments, SignupFile, SignupQuoteWhatsApp}.php: الطلبُ من مسوّدته إلى شركته. (أرشفةُ PDF غيرُ منقولة) */
import { randomInt } from 'node:crypto'
import { Validator } from '../../core/validation/index.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import * as Rules from '../../core/validation/generated/support_signup_signup_requests.js'
import { fromJs, isArr, PhpArray, toJs } from '../../core/validation/php.js'
import { env } from '../../console/ctx.js'
import { push, type Job } from '../../console/laravel_queue.js'
import { PhpObject } from '../../console/php_serialize.js'
import { rawurlencode } from '../../t5/php.js'
import { roundN } from '../../t5/round.js'
import { K } from '../constants.js'
import { archiveDocument, archiveInvoice } from './archive.js'
import * as Orders from './addon_orders.js'
import * as Agreements from './agreements.js'
import * as Billing from './billing.js'
import * as Companies from './companies.js'
import * as Crm from './crm.js'
import { decryptString, encryptString } from './crypt.js'
import { attempt, DomainException, filled, int, invalid, iso, JU, json, mbLen, mbSub, NotFound, now, num, parse, random, routeUrl, stamp, str, trim, truthy, type Casts, type P, type Row } from './ctx.js'
import { nextNumber as nextInvoice } from './cycle.js'
import { billingSnapshot, designSnapshot, paperLanguage, phpBool, provider, validDays } from './design.js'
import { AGREEMENT, agreementErrors, record } from './editor.js'
import * as Files from './files.js'
import { numberFormat, plain3, round3 } from './money.js'
import { sha, shareUrl } from './paper.js'
import { assertPlanFits, forNewMerchant, onlySector } from './pricing.js'
import { build, obj, rowsOf } from './quote.js'
import { hasSalesLine } from './whatsapp.js'
import * as Sends from './sends.js'
const S = K.SignupRequests, N = K.NewMerchantSubscription, D = K.SignupDocuments, W = K.SignupQuoteWhatsApp, A = K.Agreement, DOC = K.PlatformDocument
type By = { id: number; name: string }
const REQUEST: Casts = { payload: 'json', total: 'dec3', renewal_amount: 'dec3', paid_amount: 'dec3', overpaid_amount: 'dec3', settlement_amount: 'dec3', approved_at: 'datetime', paid_at: 'datetime', completed_at: 'datetime', cancelled_at: 'datetime', settled_at: 'datetime' }
const DOCUMENT: Casts = { snapshot: 'json', is_current: 'bool', total: 'dec3', token_expires_at: 'datetime', token_revoked_at: 'datetime', valid_until: 'datetime' }
const about = (r: Row) => ({ business_id: null, subject_id: r.id, subject_type: 'signup_request' })
const name = (r: Row) => str(r.company_name)

// ───── المدخل ─────
const SECRET = /pass|secret|token|pwd/i
const strip = (a: PhpArray): PhpArray => { const o = new PhpArray(); for (const [k, v] of a.entries()) if (!(typeof k === 'string' && SECRET.test(k))) o.set(k, isArr(v) ? strip(v) : v); return o }
/** ما يُحفظ من الحمولة: المعروفُ من حقولها وحدَه، وبلا سرٍّ في أيّ عمق */
export async function clean(x: P, input: any): Promise<any> {
  const set = Rules.clean(), bag = isArr(input) ? input : input === null || input === undefined ? new PhpArray() : PhpArray.list([input])
  const valid = fromJs(await new Validator(bag, set.rules, {}, {}, { locale: x.locale, db: x.plain as any }).validate())
  return toJs(isArr(valid) ? strip(valid) : new PhpArray())
}
export function assertAgreement(x: P, payload: any): void {
  if (!truthy(payload.agreement?.custom)) return
  const e = agreementErrors(x, obj(payload.agreement.features), obj(payload.agreement.limits))
  if (Object.keys(e).length) throw invalid(x, e)
}
const phoneOf = (payload: any): string | null => whatsappPhone(str(payload?.owner?.phone ?? ''))
/** ما يحكم الوثيقةَ من مدخلات الاتفاق — مطبَّعًا، ومنه البصمة */
export function inputs(payload: any): Record<string, any> {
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
  return {
    business: { name: text(biz.name), type: text(biz.type), city: text(biz.city), address: text(biz.address) }, owner: { name: text(owner.name), phone: phoneOf(payload), email: text(owner.email) },
    subscription: { mode: sub.mode ?? null, plan_id: sub.plan_id === undefined || sub.plan_id === null ? null : int(sub.plan_id), cycle: sub.cycle ?? null }, agreement: { custom, features: sortKeys(features), limits: sortKeys(limits) },
    pricing: {
      plan_price: money(pricing.plan_price), final_price: money(pricing.final_price), setup_fee: fee(pricing.setup_fee), renewal_price: money(pricing.renewal_price), discount: on ? { type: discount.type, value: money(discount.value) } : null, ...(lines.length ? { custom_lines: lines } : {}),
    },
    addons, document: { valid_days: payload.document?.valid_days === undefined || payload.document?.valid_days === null ? null : int(payload.document.valid_days), public_notes: text(payload.document?.public_notes) },
  }
}
export const inputsHash = (payload: any): string => sha(JU(inputs(payload)))
export const documentMatches = (r: Row, d: Row | null): boolean => d !== null && Boolean(d.is_current) && d.status === 'issued' && r.document_status === 'issued' && d.inputs_hash !== null && d.inputs_hash === inputsHash(json(r.payload) ?? {})
const current = Agreements.currentDocument
const locked = async (x: P, id: any): Promise<Row> => (await x.lock('signup_requests', id)) ?? x.findOrFail('signup_requests', id)

// ───── الحفظ ─────
export async function save(x: P, input: any, by: By, existing: Row | null, clientKey: string | null): Promise<Row> {
  const payload = await clean(x, input), business = obj(payload.business), owner = obj(payload.owner), sub = obj(payload.subscription)
  if (trim(business.name ?? '') === '' && trim(owner.phone ?? '') === '') throw invalid(x, { 'business.name': x.__('اكتب اسم الشركة أو رقم هاتف المالك لحفظ المسوّدة.') })
  assertAgreement(x, payload)
  let quote: any = null
  try { quote = await build(x, payload) } catch (e) { if (!(e instanceof DomainException)) throw e }
  const list: Row = {
    company_name: business.name ?? null, owner_name: owner.name ?? null, phone: phoneOf(payload), email: owner.email ?? null, plan_id: sub.plan_id ?? null, subscription_mode: sub.mode ?? null, cycle: sub.cycle ?? null,
    total: quote?.total ?? null, renewal_amount: quote?.renewal ?? null, payload,
  }
  const unkept = (): never => { throw new NotFound('signup_requests', '') } // firstOrFail
  const byKey = () => x.one('select * from signup_requests where client_key = $1 limit 1', [clientKey])
  if (!existing) {
    const dup = clientKey !== null ? await byKey() : null
    if (dup) return dup
    const made = await attempt(x, async () => {
      const r = await x.create('signup_requests', { ...list, ref: ulid(), client_key: clientKey, created_by: by.id, assigned_to: by.id, status: S.DRAFT }, REQUEST)
      await x.log('created', 'بدأ طلب تسجيل: ' + str(truthy(list.company_name) ? list.company_name : list.phone), about(r))
      return r
    })
    // Laravel يردّ النموذجَ المُنشأ بلا إعادة قراءة: ما تكتبه القاعدةُ افتراضًا (الأحوال) يصل الشاشةَ null في هذا الردّ وحده
    return made ? { ...made, approval_status: null, payment_status: null, document_status: null, send_status: null, settlement_status: null } : (await byKey()) ?? unkept()
  }
  return x.tx(async () => {
    const r = await locked(x, existing.id)
    if (r.payment_status !== 'unpaid') throw new DomainException(x.__('سُجّل سدادُ هذا الطلب — لا يُعدَّل اتفاقٌ دُفع. ألغِ الطلب وسوِّ المبلغ ثمّ افتح طلبًا جديدًا.'))
    if (!S.EDITABLE.includes(r.status)) throw new DomainException(x.__('هذا الطلب مغلقٌ للتعديل.'))
    const doc = await current(x, r.id), set: Row = { ...list }
    if (doc) { delete set.total; delete set.renewal_amount }
    if (doc && ['issued', 'outdated'].includes(r.document_status)) {
      if (doc.inputs_hash !== inputsHash(payload)) {
        Object.assign(set, { document_status: 'outdated', approval_status: 'pending', approved_at: null, approved_document_id: null, approved_by: null, status: S.DRAFT })
        if (r.approval_status === 'approved') await x.log('updated', 'عُدِّل اتفاق طلب التسجيل ' + str(set.company_name) + ' بعد اعتماده — سقط الاعتماد وتلزم مراجعةٌ جديدة للوثيقة ' + doc.number, about(r))
      } else if (r.document_status === 'outdated') Object.assign(set, { document_status: 'issued', status: S.AWAITING_APPROVAL })
    }
    await x.save('signup_requests', r, set, REQUEST)
    await Agreements.supersede(x, r)
    return (await x.find('signup_requests', r.id))!
  })
}
function ulid(): string { const L = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; let t = Date.now(), out = ''; for (let i = 0; i < 10; i++) { out = L[t % 32] + out; t = Math.floor(t / 32) } for (let i = 0; i < 16; i++) out += L[randomInt(32)]; return out }

// ───── الوثيقةُ المبدئيّة ─────
export async function snapshot(x: P, payload: any, quote: any, revision: number, language: string, design: Row | null = null): Promise<Row> {
  const biz = obj(payload.business), owner = obj(payload.owner), days = Math.max(1, int(payload.document?.valid_days ?? (await validDays(x)))), custom = truthy(payload.agreement?.custom)
  return {
    revision, language, issued_at: now().toFormat('yyyy-MM-dd'), valid_until: now().plus({ days }).toFormat('yyyy-MM-dd'),
    customer: { company: biz.name ?? null, type: biz.type ?? null, city: biz.city ?? null, address: biz.address ?? null, owner: owner.name ?? null, phone: owner.phone ?? null, email: owner.email ?? null },
    provider: await provider(x), platform: await billingSnapshot(x), paper: { version: K.PlatformPaper.VERSION, design: await designSnapshot(x, design) }, quote, custom, notes: payload.document?.public_notes ?? null,
    terms: { mode: quote.mode, cycle: quote.cycle, policy: quote.policy, plan: quote.plan, custom, reason: payload.agreement?.reason ?? null, strict_integrations: true, ...quote.entitlements },
  }
}
const comparable = ({ revision: _r, issued_at: _i, valid_until: _v, language: _l, paper: _p, ...rest }: Row) => rest
export async function quoteFor(x: P, payload: any, language: string): Promise<any> {
  try { return await x.inLanguage(language, () => build(x, payload)) } catch (e) { if (e instanceof DomainException) throw invalid(x, { 'subscription.plan_id': e.message }); throw e }
}
export const nextNumber = async (x: P): Promise<string> => { const last = await x.value(`select number from signup_request_documents where number like 'QT-P-%' order by length(number) desc, number desc limit 1`); return 'QT-P-' + String((last ? int(String(last).slice(5)) : 0) + 1).padStart(4, '0') }
export async function issue(x: P, given: Row, by: By, reason: string | null): Promise<Row> {
  const request = await linkLead(x, given)
  let doc: Row | null = null
  for (let i = 0; i < 5 && doc === null; i++) doc = await attempt(x, () => issueUnderLock(x, request.id, by, reason))
  if (doc === null) throw new DomainException(x.__('تعذّر إصدار رقمٍ للوثيقة — أعد المحاولة.'))
  return doc.pdf_status === D.PDF_ARCHIVED ? doc : archiveDocument(x, doc.id)
}
async function issueUnderLock(x: P, id: any, by: By, reason: string | null): Promise<Row> {
  const r = await locked(x, id), payload = json(r.payload) ?? {}
  if (![S.DRAFT, S.AWAITING_APPROVAL, S.AWAITING_PAYMENT].includes(r.status) || r.payment_status !== 'unpaid') throw new DomainException(x.__('لا تصدر وثيقةٌ لطلبٍ مغلق.'))
  const problems: Record<string, string> = {}
  for (const [field, a] of [['business.name', 'business'], ['owner.name', 'owner']]) if (!filled(payload[a]?.name ?? null)) problems[field] = x.__('هذا الحقل مطلوبٌ لإصدار الوثيقة.')
  if ((payload.subscription?.mode ?? null) !== 'paid') problems['subscription.mode'] = x.__('الوثيقةُ المبدئيّة للاشتراك المدفوع — التجربةُ والمنحةُ بلا فاتورة.')
  if (Object.keys(problems).length) throw invalid(x, problems)
  const was = await current(x, r.id), hashed = inputsHash(payload)
  if (was && was.inputs_hash === hashed && r.document_status === 'issued' && !filled(reason)) return was
  const language = await paperLanguage(x), quote = await quoteFor(x, payload, language), revision = (was?.revision ?? 0) + 1, snap = await snapshot(x, payload, quote, revision, language), hash = sha(JU(comparable(snap)))
  if (was && was.snapshot_hash === hash && r.document_status === 'issued') return was
  if (was && mbLen(trim(reason)) < 5) throw invalid(x, { reason: x.__('اكتب سبب التعديل — الوثيقةُ الأولى لا تُعدَّل بصمت.') })
  if (was) await x.save('signup_request_documents', was, { is_current: false, status: 'superseded', token_revoked_at: stamp() }, DOCUMENT)
  const token = random(48), until = stamp(now().plus({ days: Math.max(1, int(payload.document?.valid_days ?? (await validDays(x)))) }))
  const doc = await x.create('signup_request_documents', {
    signup_request_id: r.id, number: await nextNumber(x), revision, is_current: true, status: 'issued', snapshot: snap, snapshot_hash: hash, inputs_hash: hashed, total: quote.total, pdf_status: D.PDF_PENDING, token_hash: sha(token), token_enc: encryptString(token),
    token_expires_at: until, valid_until: until, change_reason: was ? mbSub(trim(reason), 255) : null, issued_by: by.id, issued_at: stamp(),
  }, DOCUMENT)
  await x.save('signup_requests', r, { document_status: 'issued', approval_status: 'pending', approved_at: null, approved_document_id: null, approved_by: null, total: quote.total, renewal_amount: quote.renewal, status: S.AWAITING_APPROVAL }, REQUEST)
  await Agreements.supersede(x, r)
  await x.log('created', (was ? 'أصدر مراجعةً جديدةً ' : 'أصدر وثيقةً مبدئيّةً ') + doc.number + ' لطلب ' + name(r) + (was ? ' — ' + str(reason) : ''), about(r))
  return doc
}
export const open = (d: Row): boolean => d.token_revoked_at === null && parse(d.token_expires_at) > now() && d.status === 'issued'
export const url = (d: Row): string | null => (open(d) ? routeUrl('signup-quote.show', { token: decryptString(d.token_enc) }) : null)
export async function reissueLink(x: P, given: Row): Promise<void> {
  await x.tx(async () => {
    const d = (await x.lock('signup_request_documents', given.id))!
    if (d.status !== 'issued') throw new DomainException(x.__('هذه المراجعةُ لم تعد المعتمدة.'))
    const token = random(48)
    await x.save('signup_request_documents', d, { token_hash: sha(token), token_enc: encryptString(token), token_expires_at: stamp(now().plus({ days: D.LINK_DAYS })), token_revoked_at: null }, DOCUMENT)
  })
}
export const revokeLink = (x: P, d: Row) => x.save('signup_request_documents', d, { token_revoked_at: stamp() }, DOCUMENT)
/** أرشيفُ PDF ببصمته كما تركه Laravel */
export function archived(d: Row): Buffer | null { const b = d.pdf_status === D.PDF_ARCHIVED ? Files.read('local', d.pdf_path) : null; return b && d.pdf_sha256 !== null && d.pdf_sha256 === sha(b) ? b : null }

async function linkLead(x: P, r: Row): Promise<Row> {
  const phone = str(json(r.payload)?.owner?.phone ?? ''), normalized = whatsappPhone(phone)
  if (normalized === null) throw invalid(x, { 'owner.phone': x.__('اكتب رقم هاتفٍ صالحًا للمالك.') })
  if (r.crm_lead_id && (await x.value('select phone from crm_leads where id = $1', [r.crm_lead_id])) === normalized) return r
  const lead = await Crm.leadByPhone(x, phone, truthy(r.owner_name) ? r.owner_name : r.company_name)
  await x.save('signup_requests', r, { crm_lead_id: lead.id }, REQUEST)
  return r
}

// ───── الاعتمادُ والسدادُ والإلغاءُ والتسوية ─────
export async function approve(x: P, given: Row, by: By): Promise<Row> {
  return x.tx(async () => {
    const r = await locked(x, given.id)
    if (r.approval_status === 'approved') return r
    let doc: Row | null = null
    if ([N.TRIAL, N.GRANT].includes(r.subscription_mode)) { if (![S.DRAFT, S.AWAITING_APPROVAL].includes(r.status)) throw new DomainException(x.__('لا يُعتمد طلبٌ مغلق.')) }
    else {
      if (r.status !== S.AWAITING_APPROVAL) throw new DomainException(x.__('لا يُعتمد طلبٌ لم تُصدَر وثيقتُه.'))
      doc = await current(x, r.id)
      if (!documentMatches(r, doc)) throw new DomainException(x.__('تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.'))
    }
    const pays = doc !== null && num(doc.total) > 0
    await x.save('signup_requests', r, { approval_status: 'approved', approved_at: stamp(), approved_by: by.id, approved_document_id: doc?.id ?? null, status: pays ? S.AWAITING_PAYMENT : S.READY, payment_status: doc !== null && !pays ? 'waived' : r.payment_status }, REQUEST)
    await x.log('updated', 'اعتُمد طلب التسجيل: ' + name(r) + (doc ? ' — الوثيقة ' + doc.number + ' (مراجعة ' + doc.revision + ')' : ''), about(r))
    return r
  })
}
const outdated = (r: Row, doc: Row | null) => !documentMatches(r, doc) || Number(r.approved_document_id ?? 0) !== Number(doc!.id)
export async function recordPayment(x: P, given: Row, amount: number, method: string, reference: string | null, by: By, acceptOver: boolean): Promise<Row> {
  return x.tx(async () => {
    const r = await locked(x, given.id)
    if (r.payment_status === 'paid') throw new DomainException(x.__('سُجّل سدادُ هذا الطلب من قبل.'))
    if (r.status !== S.AWAITING_PAYMENT) throw new DomainException(x.__('الطلبُ ليس بانتظار السداد.'))
    const doc = await current(x, r.id)
    if (outdated(r, doc)) throw new DomainException(x.__('أصدر وثيقةً محدَّثةً واعتمدها قبل تسجيل السداد.'))
    const paid = Math.trunc(round0(amount * 1000)), due = Math.trunc(round0(num(doc!.total) * 1000)), over = paid - due
    if (paid < due) throw new DomainException(x.__('المبلغ أقلُّ من إجمالي الوثيقة :t.', { t: numberFormat(due / 1000, 3) }))
    if (over > 0 && !acceptOver) throw invalid(x, { amount: x.__('المبلغ يزيد عن إجمالي الوثيقة بـ:o. صحّح المبلغ، أو أكّد تسجيلَ الزائد مستحقًّا للردّ.', { o: numberFormat(over / 1000, 3) }) })
    const extra = over > 0 ? round3(over / 1000) : null
    await x.save('signup_requests', r, {
      payment_status: 'paid', paid_at: stamp(), paid_amount: round3(paid / 1000), paid_by: by.id, payment_method: mbSub(method, 40), payment_reference: truthy(reference) ? mbSub(reference!, 80) : null,
      overpaid_amount: extra, settlement_status: over > 0 ? 'refund_due' : 'none', settlement_amount: extra, status: S.READY,
    }, REQUEST)
    await x.log('created', 'سجّل سداد طلب التسجيل ' + name(r) + ' بمبلغ ' + numberFormat(paid / 1000, 3) + (over > 0 ? ' — منه ' + numberFormat(over / 1000, 3) + ' زائدٌ مستحقُّ الردّ' : ''), about(r))
    return r
  })
}
export async function cancel(x: P, given: Row, reason: string): Promise<Row> {
  return x.tx(async () => {
    const r = await locked(x, given.id)
    if (r.status === S.COMPLETED) throw new DomainException(x.__('أُنشئت الشركةُ من هذا الطلب — لا يُلغى.'))
    if (r.status === S.CANCELLED) return r
    if (mbLen(trim(reason)) < 3) throw invalid(x, { reason: x.__('اكتب سبب الإلغاء.') })
    const paid = r.payment_status === 'paid' ? num(r.paid_amount) : 0
    await x.save('signup_requests', r, {
      status: S.CANCELLED, cancelled_at: stamp(), cancel_reason: mbSub(trim(reason), 255), document_status: r.document_status === 'none' ? 'none' : 'cancelled',
      settlement_status: paid > 0 ? 'refund_due' : r.settlement_status, settlement_amount: paid > 0 ? round3(paid) : r.settlement_amount,
    }, REQUEST)
    await x.exec(`update signup_request_documents set token_revoked_at = $1, updated_at = $1 where signup_request_id = $2 and status = 'issued'`, [stamp(), r.id])
    await Agreements.supersede(x, r)
    await x.log('deleted', 'أُلغي طلب التسجيل: ' + name(r) + ' — ' + reason + (paid > 0 ? ' — المدفوع ' + numberFormat(paid, 3) + ' مستحقُّ الردّ' : ''), about(r))
    return r
  })
}
export async function settle(x: P, given: Row, method: string, reference: string | null, note: string | null, by: By): Promise<Row> {
  return x.tx(async () => {
    const r = await locked(x, given.id)
    if (r.settlement_status !== 'refund_due') throw new DomainException(x.__('لا مبلغَ مستحقَّ الردّ على هذا الطلب.'))
    if (trim(method) === '') throw invalid(x, { method: x.__('اكتب طريقة الردّ.') })
    await x.save('signup_requests', r, { settlement_status: 'refunded', settled_at: stamp(), settled_by: by.id, settlement_method: mbSub(trim(method), 40), settlement_reference: truthy(reference) ? mbSub(trim(reference), 80) : null, settlement_note: truthy(note) ? mbSub(trim(note), 255) : null }, REQUEST)
    await x.log('updated', 'سُجّل ردُّ ' + numberFormat(num(r.settlement_amount), 3) + ' لطلب التسجيل ' + name(r) + ' — ' + method, about(r))
    return r
  })
}
const round0 = (v: number) => roundN(v, 0)

// ───── الشركةُ من الطلب ─────
export async function create(x: P, given: Row, username: string, password: string, by: By): Promise<{ business: Row; invoice: Row | null }> {
  const set = Rules.create(), l = x.locale === 'en' ? 'en' : 'ar'
  await new Validator(fromJs({ login_username: username, login_password: password }) as PhpArray, set.rules, set.messages?.[l] ?? {}, set.attributes?.[l] ?? {}, { locale: x.locale, db: x.plain as any }).validate()
  if (await Companies.usernameTaken(x, username)) throw invalid(x, { login_username: x.__('اسم المستخدم محجوز — اختر غيره.') })
  const out = await attempt(x, () => createUnderLock(x, given.id, username, password, by))
  if (out === null) throw invalid(x, { login_username: x.__('أُضيفت شركةٌ بهذا الحساب للتوّ — لم يُكرَّر شيء.') })
  if (out.invoice) await archiveInvoice(x, out.invoice.id)
  return out
}
async function createUnderLock(x: P, id: any, username: string, password: string, by: By): Promise<{ business: Row; invoice: Row | null }> {
  const r = await locked(x, id)
  if (r.business_id || r.status === S.COMPLETED) throw new DomainException(x.__('أُنشئت الشركةُ من هذا الطلب من قبل.'))
  if (r.status !== S.READY || r.approval_status !== 'approved') throw new DomainException(x.__('لا تُنشأ الشركةُ قبل اعتماد الطلب واستيفاء سداده.'))
  const payload = json(r.payload) ?? {}, sub = obj(payload.subscription), mode = sub.mode ?? N.TRIAL, paid = mode === N.PAID
  let doc: Row | null = null, quote: any, terms: any
  if (paid) {
    doc = await current(x, r.id)
    if (outdated(r, doc)) throw new DomainException(x.__('تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.'))
    const snap = json(doc!.snapshot)
    quote = snap.quote; terms = snap.terms
    if (num(doc!.total) > 0 && r.payment_status !== 'paid') throw new DomainException(x.__('لم يُسجَّل سدادُ هذا الطلب.'))
    await Agreements.assertSigned(x, doc!)
  } else { quote = await build(x, payload); terms = { policy: quote.policy, plan: quote.plan, cycle: sub.cycle ?? null, custom: truthy(payload.agreement?.custom), ...quote.entitlements } }
  const biz = obj(payload.business), owner = obj(payload.owner)
  let data: Row = {
    name: biz.name ?? null, type: biz.type ?? null, owner_name: owner.name ?? null, phone: owner.phone ?? null, email: owner.email ?? null, country: biz.country ?? 'عُمان', city: biz.city ?? null, address: biz.address ?? null,
    sector_id: biz.sector_id ?? (await onlySector(x))?.id ?? null, plan_id: paid ? (terms.plan?.id ?? null) : (sub.plan_id ?? null),
  }
  for (const [k, label] of [['name', 'اسم الشركة'], ['type', 'نوع النشاط'], ['sector_id', 'القطاع']]) if (!filled(data[k])) throw invalid(x, { ['business.' + k]: x.__('اكتب :f.', { f: x.__(label) }) })
  if (mode !== N.TRIAL && !filled(data.plan_id)) throw invalid(x, { 'subscription.plan_id': x.__('اختر الباقة.') })
  data = { ...data, ...(await Companies.shape(x, { subscription_mode: mode, grant_until: sub.grant_until ?? null }, data.plan_id)) }
  await assertPlanFits(x, data.sector_id, data.plan_id ?? null, 'subscription.plan_id')
  const business = await Companies.createBusiness(x, { ...data, registration_source: K.Business.SOURCE_PLATFORM_MANUAL, whatsapp_mode: K.WHATSAPP_MODE_DEFAULT, whatsapp_shared_allowed: false, pricing_policy: K.PricingPolicy.POLICIES.includes(terms.policy) ? terms.policy : await forNewMerchant(x) })
  await Companies.createOwner(x, business, username, password)
  await Companies.provisionCategories(x, business)
  const pricing = obj(payload.pricing), agreement = obj(payload.agreement)
  const row = await x.create('subscription_agreements', {
    business_id: business.id, reference_plan_id: business.plan_id, features: terms.features, limits: terms.limits, strict_integrations: true, cycle: paid ? quote.cycle : (sub.cycle ?? null), plan_price: paid ? (quote.lines[0]?.unit ?? null) : null,
    discount_type: quote.discount?.type ?? null, discount_value: quote.discount?.value ?? null, setup_fee: paid ? (quote.renewal_breakdown?.one_time ?? null) : null, agreed_total: paid ? quote.total : null,
    renewal_price: paid ? quote.plan_renewal : pricing.renewal_price !== undefined && pricing.renewal_price !== null && pricing.renewal_price !== '' ? round3(num(pricing.renewal_price)) : null,
    reason: agreement.reason ?? null, internal_notes: agreement.internal_notes ?? null, signup_request_id: r.id, created_by: by.id, version: 1,
    terms: { sources: terms.sources, limit_sources: terms.limit_sources, policy: business.pricing_policy, custom: truthy(terms.custom), mode, document: doc ? { id: doc.id, number: doc.number, revision: doc.revision } : null, quote: paid ? quote : null },
  }, AGREEMENT)
  await record(x, row, 'signup', null, [], by)
  let invoice: Row | null = null
  if (paid) invoice = await invoiceFor(x, business, doc!, quote, by)
  else if (mode === N.GRANT) {
    const follow = truthy(sub.grant_paid_cycle ?? false) && truthy(sub.cycle)
    try { await Companies.start(x, business, { subscription_mode: mode, grant_reason: sub.grant_reason ?? '', cycle: follow ? sub.cycle : null, addons: follow ? (payload.addons ?? []) : [] }, by) } catch (e) { if (e instanceof DomainException) throw invalid(x, { 'subscription.cycle': e.message }); throw e }
  }
  await x.save('signup_requests', r, { business_id: business.id, status: S.COMPLETED, completed_at: stamp() }, REQUEST)
  if (doc && invoice) await x.save('signup_request_documents', doc, { invoice_id: invoice.id }, DOCUMENT)
  await x.exec('update platform_attachments set business_id = $1, updated_at = $2 where signup_request_id = $3 and business_id is null', [business.id, stamp(), r.id])
  await Agreements.linkToCompany(x, r.id, business.id)
  if (doc && invoice) {
    const signed = await x.one('select * from platform_documents where signup_document_id = $1 and kind = $2 and status <> $3 order by id desc limit 1', [doc.id, DOC.KIND_AGREEMENT, DOC.CANCELLED])
    if (signed) await Agreements.linkInvoice(x, invoice, signed)
  }
  const lead = await x.find('crm_leads', r.crm_lead_id)
  if (lead) {
    if (lead.status === K.Crm.ACTIVE && !lead.converted_business_id) await Crm.convertLead(x, lead, business)
    else if (Number(lead.converted_business_id ?? 0) !== Number(business.id)) await x.log('created', 'شركةٌ ثانيةٌ «' + business.name + '» لصاحب الرقم نفسِه — لم تُدمج في ملفّ شركته السابقة', { business_id: null, subject_id: business.id, subject_type: 'business' })
  }
  await x.log('created', 'أضاف شركة من طلب تسجيل: ' + business.name, { business_id: null, subject_id: business.id })
  return { business: (await x.find('businesses', business.id))!, invoice: invoice ? await x.find('invoices', invoice.id) : null }
}
/** فاتورةُ الطلب المجمَّعة: الباقةُ وإضافاتُها بسعر العرض، وسدادُها يفعّل الكلّ */
async function invoiceFor(x: P, business: Row, doc: Row, quote: any, by: By): Promise<Row> {
  const cycle = str(quote.cycle), free = num(quote.total) <= 0, B = K.Billing
  const invoice = await x.create('invoices', {
    number: await nextInvoice(x, business.id), business_id: business.id, plan_id: business.plan_id, signup_document_id: doc.id, amount: quote.total, issued_at: stamp(), status: B.UNPAID, kind: B.KIND_SUBSCRIPTION,
    note: mbSub(str(quote.plan?.name ?? '') + ' — ' + doc.number + (free ? ' — ' + x.__('بلا مقابل') : ''), 160),
  })
  const subscription = await x.create('subscriptions', { business_id: business.id, plan_id: business.plan_id, starts_at: null, ends_at: null, amount: quote.total, payment_status: 'غير مدفوع', status: B.SUB_PENDING, invoice_id: invoice.id, cycle })
  for (const line of quote.lines) {
    if (line.type !== 'addon') continue
    const addon = await x.find('subscription_addons', line.addon_id)
    if (!addon) throw new DomainException(x.__('«:n» حُذفت من الكتالوج بعد إصدار الوثيقة — أعدها أو أصدر مراجعةً بدونها.', { n: line.name }))
    await Orders.onInvoice(x, business, addon, cycle, int(line.quantity), num(line.unit), invoice, by, line.pricing ?? addon.pricing)
  }
  const settled = await Billing.markPaid(x, invoice)
  if (free) await x.save('subscriptions', (await x.find('subscriptions', subscription.id))!, { payment_status: 'بلا مقابل' }, Billing.SUB)
  return settled
}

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
    total: r.total !== null ? num(r.total) : null, business_id: r.business_id, crm_lead_id: r.crm_lead_id, cancel_reason: r.cancel_reason,
    payment: r.paid_at ? { amount: num(r.paid_amount), method: r.payment_method, reference: r.payment_reference, at: iso(r.paid_at), overpaid: r.overpaid_amount !== null ? num(r.overpaid_amount) : null } : null,
    settlement: r.settlement_status !== 'none' ? { status: r.settlement_status, amount: num(r.settlement_amount), method: r.settlement_method, reference: r.settlement_reference, note: r.settlement_note, at: iso(r.settled_at) } : null, documents,
  }
}
export const attachments = async (x: P, column: 'business_id' | 'signup_request_id', id: any) =>
  (await x.q(`select * from platform_attachments where ${column} = $1 and kind is null order by id desc limit 100`, [id])).map((a) => ({ id: a.id, name: a.name, size: a.size, mime: a.mime, note: a.note, by: a.uploaded_by_name, at: a.created_at?.slice(0, 16) ?? null, url: routeUrl('super-admin.platform-attachments.show', { attachment: a.id }) }))
/** تسلسلُ Eloquent للتاريخ: UTC بكسورٍ صفريّة */
const isoZ = (v: string | null) => (v === null ? null : parse(v).toUTC().toFormat("yyyy-MM-dd'T'HH:mm:ss") + '.000000Z')
async function phoneMatches(x: P, r: Row) {
  const phone = phoneOf(json(r.payload) ?? {})
  if (phone === null) return { lead_business: null, other_requests: [] }
  const lead = await x.one('select converted_business_id from crm_leads where phone = $1 limit 1', [phone]), b = lead?.converted_business_id ? await x.find('businesses', lead.converted_business_id) : null
  return {
    lead_business: b && Number(b.id) !== Number(r.business_id ?? 0) ? { id: b.id, name: b.name } : null,
    other_requests: await x.q(`select id, company_name, status from signup_requests where phone = $1 and id <> $2 and status <> $3 order by id desc limit 5`, [phone, r.id, S.CANCELLED]),
  }
}
export async function detail(x: P, r: Row): Promise<Row> {
  const file = await requestView(x, r), doc = (file.documents as Row[]).find((d) => d.is_current) ?? null, raw = doc ? await x.find('signup_request_documents', doc.id) : null, ready: Row = {}
  if (doc) for (const k of [W.LINK, W.PDF, ...(r.business_id ? W.AFTER_PAYMENT : [])]) ready[k] = await unavailable(x, raw!, r.phone, doc.url, k)
  return {
    ...file, payload: r.payload === null ? {} : json(r.payload), paid_amount: r.paid_amount, document: doc, revisions: file.documents,
    sends: (await x.q('select kind, status, phone, error, created_at from signup_request_sends where signup_request_id = $1 order by id desc limit 10', [r.id])).map((s) => ({ ...s, created_at: isoZ(s.created_at) })),
    phone_matches: await phoneMatches(x, r), attachments: await attachments(x, 'signup_request_id', r.id), send_ready: doc ? ready : null, subscription_file: r.business_id ? await Sends.summary(x, await x.find('businesses', r.business_id)) : null,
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
