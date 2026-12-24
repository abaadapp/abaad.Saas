/** C12 — app/Support/Agreements/UnifiedAgreement.php: تركيبُ الاتفاقية والملاحق وإصدارُها وحراسةُ السداد بالتوقيع */
import { K } from '../constants.js'
import { attempt, DomainException, filled, invalid, iso, J, JU, json, num, routeUrl, stamp, str, trim, truthy, type P, type Row } from './ctx.js'
import { paperLanguage, provider } from './design.js'
import * as Docs from './documents.js'
import { plain3 } from './money.js'
import { sha } from './paper.js'
import { allowedBy, cycleLabel } from './pricing.js'
const U = K.UnifiedAgreement, DOC = K.PlatformDocument, C = K.Catalog, B = K.Billing, GENERAL = K.PlatformDocumentTemplate.GENERAL
type By = { id: number; name: string }
type Section = Record<string, any>

export const required = async (x: P): Promise<boolean> => ['1', 'true', 'on'].includes(String(await x.platform(U.SETTING, '0')))

// ───── قوالب شروط الخدمات ─────
export const template = (x: P, code: string): Promise<Row | null> => x.one('select * from platform_document_templates where service_code is not null and service_code = $1 limit 1', [code])
export const needsSpecialTerms = async (x: P, code: string): Promise<boolean> => U.SPECIAL_TERMS.includes(code) || (await template(x, code)) !== null
/** PlatformDocumentTemplate::content */
export function templateContent(t: Row): Record<string, any> {
  const form = json(t.form)
  return {
    ...(t.service_code === null ? {} : { service_code: t.service_code, terms_en: Object.values(json(t.terms_en) ?? []) }),
    service: t.service, title: t.title, title_en: t.title_en, terms: Object.values(json(t.terms) ?? []), form: form !== null && Object.keys(form).length ? form : null,
    includes_plan: truthy(t.includes_plan), includes_amount: truthy(t.includes_amount), default_amount: (t.default_amount ?? null) === null ? null : plain3(num(t.default_amount)),
    default_amount_label: t.default_amount_label, amount_rule: t.amount_rule,
  }
}
export const contentHash = (t: Row): string => sha(JU(templateContent(t)))
export const legallyApproved = (t: Row): boolean =>
  t.legal_status === K.PlatformDocumentTemplate.LEGAL_APPROVED && Number(t.legal_approved_version ?? 0) === Number(t.version ?? 0) && t.legal_approved_hash !== null && t.legal_approved_hash === contentHash(t)

async function withTerms(x: P, given: string[]): Promise<string[]> {
  const codes = [...new Set(given.filter((c) => c !== '' && c !== GENERAL))]
  const known: string[] = codes.length ? await x.column('select service_code from platform_document_templates where service_code is not null and service_code = any($1) order by section_sort asc, id asc', [codes]) : []
  return [GENERAL, ...known, ...codes.filter((c) => U.SPECIAL_TERMS.includes(c) && !known.includes(c))]
}
/** رموزُ شروط ما في اللقطة: الميزاتُ الممنوحة والإضافات */
export async function services(x: P, snapshot: any): Promise<string[]> {
  const q = snapshot?.quote ?? {}, granted: string[] = []
  for (const f of Object.values(q.features ?? {}) as any[]) if (f && typeof f === 'object' && filled(f.key ?? null)) granted.push(String(f.key))
  for (const l of Object.values(q.lines ?? {}) as any[]) if (l && typeof l === 'object' && l.type === 'addon') granted.push(str(filled(l.capability ?? null) ? l.capability : (l.code ?? '')))
  return withTerms(x, granted)
}

// ───── الأقسام ─────
const money = (x: P, v: any): string => plain3(num(v)) + ' ' + x.__('ر.ع')
function kv(key: string, title: string, pairs: [string, any][]): Section | null {
  const rows = pairs.filter((p) => filled(p[1] ?? null))
  return rows.length ? { key, type: 'kv', title, rows } : null
}
const list = (v: any): any[] => (v === null || v === undefined ? [] : Object.values(v))
export const consent = (x: P, lang: string): Promise<string> => x.inLanguage(lang, () => x.__('أقرّ بأنني مخوَّلٌ بالتوقيع عن الشركة، وأنني قرأت هذه الاتفاقية كاملةً — الباقة والخدمات والأسعار والمدّة وكلّ الشروط — وأوافق عليها، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيعٌ مني على هذه الاتفاقية.'))
const acknowledgement = async (x: P, lang: string): Promise<Section> => ({ key: 'acknowledgement', type: 'text', title: x.__('إقرار العميل'), text: await consent(x, lang) })
function termsSection(t: Row, lang: string): Section {
  const items = list(json(lang === 'en' ? t.terms_en : t.terms))
  return { key: 'terms:' + t.service_code, type: 'terms', code: t.service_code, title: lang === 'en' ? (truthy(t.title_en) ? t.title_en : t.title) : t.title, items: items.map((i) => ({ h: str(i.h ?? ''), b: str(i.b ?? '') })) }
}
async function termsVersions(x: P, codes: string[]): Promise<Record<string, any>> {
  const out: Record<string, any> = {}
  for (const code of codes) { const t = await template(x, code); if (t) out[code] = { template_id: t.id, version: Number(t.version), hash: contentHash(t) } }
  return out
}
const flatTerms = (sections: Section[]) => sections.filter((s) => s.type === 'terms').flatMap((s) => s.items)

/** الاتفاقيةُ الموحّدة من لقطة الوثيقة المبدئيّة — أقسامٌ مهيكلة لا HTML */
export function compose(x: P, snap: any, lang: string): Promise<Section[]> {
  return x.inLanguage(lang, async () => {
    const q = snap.quote ?? {}, p = snap.provider ?? {}, c = snap.customer ?? {}, plan = q.plan ?? {}, lines: Row[] = list(q.lines).map((l) => (l !== null && typeof l === 'object' ? l : {})), planLine = lines.find((l) => l.type === 'plan')
    const seen = new Set<string>(), src: Record<string, string> = { plan: x.__('ضمن الباقة'), custom: x.__('اتفاق مخصّص'), addon: x.__('إضافة مدفوعة') }
    const features: [string, any][] = []
    for (const raw of list(q.features)) { const f: Row = raw !== null && typeof raw === 'object' ? raw : {}, k = str(f.key) + '|' + str(f.label); if (seen.has(k)) continue; seen.add(k); features.push([str(f.label ?? f.key ?? ''), src[f.source ?? ''] ?? str(f.source ?? '')]) }
    const tax = q.tax ?? {}, foot: [string, string][] = []
    if (num(q.discount?.amount) > 0 || truthy(tax.applicable)) foot.push([x.__('المجموع'), money(x, q.subtotal ?? 0)])
    if (truthy(tax.applicable)) foot.push([x.__('الضريبة') + ' (' + str(tax.rate ?? 0) + '%)', money(x, tax.amount ?? 0)])
    foot.push([x.__('الإجمالي المستحق'), money(x, q.total ?? 0)])
    const cycle = q.cycle === undefined || q.cycle === null ? null : x.__(cycleLabel(q.cycle)), rb = q.renewal_breakdown ?? null
    const term: [string, any][] = [
      [x.__('دورة الاشتراك'), cycle], [x.__('بداية الاشتراك'), x.__('من تاريخ سداد رسوم الدورة الأولى وتفعيلها — لا يبدأ بالتوقيع وحده')],
      [x.__('التجديد'), x.__('لا يتجدد الاشتراك تلقائيًّا ولا يُخصم شيءٌ دون سداد؛ يُمدَّد بسداد رسوم الدورة الجديدة')],
    ]
    if (rb !== null && typeof rb === 'object') {
      term.push([x.__('مبلغ التجديد القادم'), money(x, rb.total ?? q.renewal ?? 0)])
      for (const a of [...list(rb.addons), ...list(rb.custom)]) term.push([x.__('تجديد') + ' ' + str(a.name ?? ''), money(x, a.amount ?? 0)])
      if (num(rb.one_time) > 0) term.push([x.__('رسوم التأسيس (مرّة واحدة)'), money(x, rb.one_time)])
    }
    const sections: (Section | null)[] = [
      kv('provider', x.__('الطرف الأول · مزوّد الخدمة'), [
        [x.__('الاسم القانوني'), p.legal_name ?? p.name ?? null], [x.__('الاسم التجاري للمنصة'), p.trade_name ?? null], [x.__('السجل التجاري'), p.cr ?? null],
        [x.__('العنوان'), p.address ?? null], [x.__('البريد الإلكتروني'), p.email ?? null], [x.__('الهاتف'), p.phone ?? null]]),
      kv('customer', x.__('الطرف الثاني · العميل والموقّع المخوَّل'), [
        [x.__('اسم الشركة'), c.company ?? null], [x.__('نوع النشاط'), c.type ?? null], [x.__('المدينة'), c.city ?? null], [x.__('العنوان'), c.address ?? null],
        [x.__('المالك / الموقّع المخوَّل'), c.owner ?? null], [x.__('الهاتف'), c.phone ?? null], [x.__('البريد الإلكتروني'), c.email ?? null]]),
      kv('plan', x.__('الباقة'), [[x.__('الباقة'), plan.name ?? null], [x.__('دورة الاشتراك'), cycle], [x.__('سعر الباقة'), planLine ? money(x, planLine.total) : null]]),
      kv('limits', x.__('الحدود'), list(q.limits).map((l): [string, any] => [str(l.label ?? ''), truthy(l.unlimited) ? x.__('غير محدود') : str(l.value ?? '')])),
      kv('features', x.__('المزايا والخدمات المشمولة'), features),
      { key: 'financial', type: 'table', title: x.__('الملخّص المالي'), head: [x.__('البند'), x.__('الكمية'), x.__('سعر الوحدة'), x.__('الإجمالي')],
        rows: lines.map((l) => [str(l.name ?? ''), str(l.quantity ?? 1), money(x, l.unit ?? 0), money(x, l.total ?? 0)]), foot,
        figures: { lines: lines.map((l) => ({ name: l.name ?? null, quantity: l.quantity ?? null, unit: l.unit ?? null, total: l.total ?? null })), subtotal: q.subtotal ?? null, discount: q.discount ?? null, tax: q.tax ?? null,
          total: q.total ?? null, renewal: q.renewal ?? null, setup: rb?.one_time ?? null } },
      kv('term', x.__('المدة والتجديد'), term),
    ]
    for (const code of await services(x, snap)) { const t = await template(x, code); if (t) sections.push(termsSection(t, lang)) }
    sections.push(await acknowledgement(x, lang))
    return sections.filter((s): s is Section => s !== null)
  })
}

// ───── الموانع ─────
async function termsBlockers(x: P, codes: string[], lang: string): Promise<string[]> {
  const out: string[] = []
  for (const code of codes) {
    const t = await template(x, code)
    if (!t) out.push(x.__('الخدمة «:c» تلزمها شروطٌ خاصّة ولا قالبَ شروطٍ لها — لا تُصدَر اتفاقيةٌ ملزمة قبل إضافته واعتماده.', { c: code }))
    else if (!legallyApproved(t)) out.push(x.__('شروط «:t» (:c) غير معتمدةٍ قانونيًّا للإصدار :v — لا تُصدَر اتفاقيةٌ ملزمة.', { t: t.title, c: code, v: t.version }))
    else if (lang === 'en' && !list(json(t.terms_en)).some((i) => trim(i.b ?? '') !== '')) out.push(x.__('لا نصَّ إنجليزيًّا لشروط «:t» (:c).', { t: t.title, c: code }))
  }
  return out
}
/** SignupDocuments::languageOf */
/** compose(SignupRequestDocument) */
export const composeFor = (x: P, doc: Row): Promise<Section[]> => compose(x, json(doc.snapshot) ?? {}, languageOf(doc))
export function languageOf(document: Row | null): string {
  const snap = document ? (json(document.snapshot) ?? {}) : {}
  if (['ar', 'en'].includes(snap.language)) return snap.language
  const labels = list(snap.quote?.limits).map((l) => (l && typeof l === 'object' ? str(l.label ?? '') : '')).join(' ')
  return trim(labels) !== '' && !/\p{Script=Arabic}/u.test(labels) ? 'en' : 'ar'
}
export async function blockers(x: P, doc: Row, request: Row | null): Promise<string[]> {
  const out: string[] = []
  if (!doc.is_current || doc.status !== 'issued' || (request && request.document_status !== 'issued')) out.push(x.__('الوثيقة المبدئية ليست الحالية المطابقة للاتفاق — أصدر نسخةً محدَّثةً أوّلًا.'))
  return [...out, ...(await termsBlockers(x, await services(x, json(doc.snapshot) ?? {}), languageOf(doc)))]
}

// ───── الاتفاقية ─────
const live = (x: P, signupDocumentId: number) => x.one('select * from platform_documents where signup_document_id = $1 and kind = $2 and status <> $3 limit 1', [signupDocumentId, DOC.KIND_AGREEMENT, DOC.CANCELLED])
const FULL_PROVIDER = { name: '', legal_name: '', trade_name: '', cr: '', address: '', email: '', phone: '', website: '' }
export type Issued = Row & { plainToken?: string }
/** إصدارُ اتفاقيةٍ من وثيقةٍ معتمدة — ولا ثانيةَ لها */
export async function issue(x: P, doc: Row, by: By, signatory: Record<string, any> = {}): Promise<Issued> {
  for (let i = 0; i < 3; i++) {
    const out = (await attempt(x, () => issueUnderLock(x, Number(doc.signup_request_id), Number(doc.id), by, signatory))) ?? (await live(x, doc.id))
    if (out) return out
  }
  throw new DomainException(x.__('تعذّر إصدار الاتفاقية — أعد المحاولة.'))
}
async function issueUnderLock(x: P, requestId: number, docId: number, by: By, signatory: Record<string, any>): Promise<Issued> {
  const request = (await x.lock('signup_requests', requestId))!, doc = (await x.find('signup_request_documents', docId))!
  const existing = await live(x, doc.id)
  if (existing) return existing
  const stop = await blockers(x, doc, request)
  if (stop.length) throw invalid(x, { agreement: stop })
  const snap = json(doc.snapshot) ?? {}, c = snap.customer ?? {}, lang = languageOf(doc), sections = await compose(x, snap, lang), codes = await services(x, snap)
  const [agreement, token] = await Docs.issueComposed(x, by, {
    kind: DOC.KIND_AGREEMENT, title: await x.inLanguage('ar', () => x.__('اتفاقية اشتراك وخدمات')), title_en: 'Subscription & Services Agreement', language: lang, composed: sections, terms: flatTerms(sections),
    provider: { ...(snap.provider ?? {}), ...Object.fromEntries(Object.entries(FULL_PROVIDER).filter(([k]) => !(k in (snap.provider ?? {})))) },
    client: { name: truthy(trim(signatory.name ?? '')) ? trim(signatory.name) : str(c.owner ?? ''), biz: str(c.company ?? ''), phone: str(truthy(signatory.phone) ? signatory.phone : (c.phone ?? '')), email: str(truthy(signatory.email) ? signatory.email : (c.email ?? '')), addr: str(c.address ?? '') },
    terms_versions: await termsVersions(x, codes), source_hash: doc.snapshot_hash, signup_request_id: request.id, signup_document_id: doc.id, amount: snap.quote?.total ?? null,
    amount_label: await x.inLanguage(lang, () => x.__('الإجمالي المستحق')), days: K.PlatformDocuments.DEFAULT_DAYS * 2,
  })
  const out: Issued = agreement
  out.plainToken = token
  await x.log('created', 'ركّب اتفاقيةً موحّدةً ' + agreement.number + ' من الوثيقة ' + doc.number + ' — خدمات: ' + codes.join('، '), { business_id: null, subject_id: request.id, subject_type: 'signup_request' })
  return out
}
export const reissueLink = async (x: P, agreement: Row): Promise<string> => Docs.signUrl(await Docs.reissueToken(x, agreement))
export const currentDocument = (x: P, requestId: any) => x.one('select * from signup_request_documents where signup_request_id = $1 and is_current = true order by id desc limit 1', [requestId])

const CANCEL = `update platform_documents set status = '${DOC.CANCELLED}', cancelled_at = $1, cancel_reason = 'superseded', updated_at = $1 where status = '${DOC.SENT}'`
export async function supersede(x: P, given: Row): Promise<number> {
  const request = (await x.find('signup_requests', given.id)) ?? given, current = await currentDocument(x, request.id)
  const matches = current !== null && request.document_status === 'issued' && request.status !== K.SignupRequests.CANCELLED
  const stale = await x.column(`select id from platform_documents where signup_request_id = $1 and kind = $2 and status = $3 ${matches ? 'and signup_document_id <> ' + Number(current!.id) : ''}`, [request.id, DOC.KIND_AGREEMENT, DOC.SENT])
  if (!stale.length) return 0
  const n = (await x.exec(`${CANCEL} and id = any($2)`, [stamp(), stale])).count
  if (n > 0) await x.log('updated', 'أُلغيت الاتفاقية غير الموقّعة لطلب ' + str(request.company_name) + ' لتغيّر الوثيقة المبدئية — رابطها لم يعد يعمل', { business_id: null, subject_id: request.id, subject_type: 'signup_request' })
  return n
}

// ───── الملاحق ─────
const ordersHash = (orders: Row[]): string => sha(J([...orders].sort((a, b) => a.id - b.id).map((o) => [o.id, str(o.amount), o.cycle, Number(o.quantity)])))
function invoiceHash(i: Row | null): string {
  if (i === null) return ''
  const paper = json(i.paper)
  return sha(J([i.id, str(i.amount), Number(i.plan_id ?? 0), list(paper?.quote?.lines), paper?.quote?.cycle ?? null]))
}
const intIds = (v: any): number[] => list(json(v)).map((i) => Math.trunc(num(i)))
const sorted = (v: number[]) => [...v].sort((a, b) => a - b)
const sameIds = (a: number[], b: number[]) => J(sorted(a)) === J(sorted(b))
export async function superseded(x: P, doc: Row): Promise<boolean> {
  if (doc.status === DOC.SIGNED) return false
  if (doc.kind === DOC.KIND_ADDENDUM) return addendumStale(x, doc)
  if (doc.kind !== DOC.KIND_AGREEMENT || !truthy(doc.signup_document_id)) return false
  const source = await x.find('signup_request_documents', doc.signup_document_id), request = source ? await x.find('signup_requests', source.signup_request_id) : null
  return source === null || !source.is_current || source.status !== 'issued' || request?.document_status !== 'issued' || request?.status === K.SignupRequests.CANCELLED || (doc.source_hash !== null && source.snapshot_hash !== doc.source_hash)
}
async function addendumStale(x: P, doc: Row): Promise<boolean> {
  const invoice = truthy(doc.invoice_id) ? await x.find('invoices', doc.invoice_id) : null
  if (truthy(doc.invoice_id) && (invoice === null || invoice.status === B.CANCELLED)) return true
  const ids = intIds(doc.order_ids)
  if (!ids.length) return doc.invoice_id !== null && doc.source_hash !== null && doc.source_hash !== invoiceHash(invoice)
  const orders = await x.q('select * from addon_orders where id = any($1) order by id', [ids])
  return orders.length !== ids.length || orders.some((o) => o.status === 'cancelled') || (doc.source_hash !== null && doc.source_hash !== ordersHash(orders))
}
export async function cancelIfSuperseded(x: P, doc: Row): Promise<boolean> {
  if (!(await superseded(x, doc))) return false
  await x.exec(`${CANCEL} and id = $2`, [stamp(), doc.id])
  Object.assign(doc, await x.find('platform_documents', doc.id))
  return doc.status === DOC.CANCELLED
}
export async function assertSigned(x: P, doc: Row): Promise<void> {
  if (!(await required(x)) || num(doc.total) <= 0) return
  const signed = await x.one('select * from platform_documents where signup_document_id = $1 and kind = $2 and status = $3 limit 1', [doc.id, DOC.KIND_AGREEMENT, DOC.SIGNED])
  if (!signed || !Docs.intact(signed) || signed.source_hash === null || signed.source_hash !== str(doc.snapshot_hash)) throw invalid(x, { agreement: x.__('لا تُنشأ الشركةُ قبل أن يوقّع العميلُ اتفاقية الاشتراك والخدمات المطابقة للوثيقة المعتمدة.') })
}
export const linkToCompany = async (x: P, requestId: any, businessId: any): Promise<number> =>
  (await x.exec('update platform_documents set client_business_id = $1, updated_at = $2 where signup_request_id = $3 and client_business_id is null', [businessId, stamp(), requestId])).count

const parentAgreement = (x: P, businessId: any) => x.one('select * from platform_documents where client_business_id = $1 and kind = $2 and status = $3 order by id desc limit 1', [businessId, DOC.KIND_AGREEMENT, DOC.SIGNED])
const addendumLanguage = async (x: P, businessId: any): Promise<string> => (await parentAgreement(x, businessId))?.language ?? (await paperLanguage(x))
const addonsOf = async (x: P, orders: Row[]): Promise<Map<number, Row>> => new Map((await x.q('select * from subscription_addons where id = any($1)', [orders.map((o) => o.subscription_addon_id)])).map((a) => [a.id, a]))
const orderCodes = async (x: P, orders: Row[]): Promise<string[]> => { const by = await addonsOf(x, orders); return orders.map((o) => { const a = by.get(o.subscription_addon_id); return filled(a?.capability) ? a!.capability : str(a?.code) }) }
const liveAddenda = (x: P, businessId: any) => x.q('select * from platform_documents where client_business_id = $1 and kind = $2 and status <> $3 order by id', [businessId, DOC.KIND_ADDENDUM, DOC.CANCELLED])
export async function addendumBlockers(x: P, business: Row, orders: Row[]): Promise<string[]> {
  if (!orders.length) return [x.__('لا طلبات إضافاتٍ للملحق.')]
  const out: string[] = []
  for (const o of orders) {
    if (Number(o.business_id) !== Number(business.id)) out.push(x.__('طلبٌ لشركةٍ أخرى.'))
    else if (!['requested', 'invoiced'].includes(o.status)) out.push(x.__('الطلب :n ليس بانتظار الاعتماد أو السداد.', { n: o.id }))
  }
  const ids = orders.map((o) => Number(o.id))
  const covered = (await liveAddenda(x, business.id)).find((d) => intIds(d.order_ids).some((i) => ids.includes(i)) && !sameIds(intIds(d.order_ids), ids))
  if (covered) out.push(x.__('بعض هذه الطلبات في ملحقٍ قائم: :n.', { n: covered.number }))
  const codes = await withTerms(x, await orderCodes(x, orders))
  return [...out, ...(await termsBlockers(x, codes.filter((c) => c !== GENERAL), await addendumLanguage(x, business.id)))]
}
export async function addendum(x: P, business: Row, orders: Row[], by: By): Promise<Issued> {
  const ids = orders.map((o) => Number(o.id))
  const out = await attempt(x, async () => {
    if (!(await x.lock('businesses', business.id))) throw new Error('No query results')
    const same = (await liveAddenda(x, business.id)).find((d) => sameIds(intIds(d.order_ids), ids))
    if (same && !(await cancelIfSuperseded(x, same))) return same as Issued
    const fresh = await x.q('select * from addon_orders where id = any($1) order by id', [ids])
    const stop = await addendumBlockers(x, business, fresh)
    if (stop.length) throw invalid(x, { agreement: stop })
    return issueAddendum(x, business, fresh, by)
  })
  if (!out) throw new DomainException(x.__('تعذّر إصدار الملحق — أعد المحاولة.'))
  return out
}
const clientOf = (parent: Row | null, business: Row) => ({ ...{ name: str(business.owner_name), biz: str(business.name), phone: str(business.phone), email: str(business.email) }, ...(json(parent?.client ?? null) ?? {}) })
const providerFor = async (x: P, parent: Row | null) => { const p = json(parent?.provider ?? null); return p !== null && Object.keys(p).length ? p : provider(x) }
const ADDENDUM = async (x: P) => ({ kind: DOC.KIND_ADDENDUM, title: await x.inLanguage('ar', () => x.__('ملحق اتفاقية اشتراك وخدمات')), title_en: 'Addendum to the Subscription & Services Agreement' })
async function issueAddendum(x: P, business: Row, orders: Row[], by: By): Promise<Issued> {
  const parent = await parentAgreement(x, business.id), lang = await addendumLanguage(x, business.id), addons = await addonsOf(x, orders), codes = (await withTerms(x, await orderCodes(x, orders))).filter((c) => c !== GENERAL)
  const sum = orders.reduce((s, o) => s + num(o.amount), 0)
  const sections = await x.inLanguage(lang, async () => {
    const out: (Section | null)[] = [
      kv('original', x.__('الاتفاقية الأصلية'), [[x.__('رقم الاتفاقية الأصلية'), parent?.number ?? x.__('لا اتفاقية موقّعة مسجّلة لهذه الشركة')], [x.__('اسم الشركة'), business.name]]),
      { key: 'services', type: 'table', title: x.__('الخدمات الجديدة والأسعار'), head: [x.__('الخدمة'), x.__('الكمية'), x.__('سعر الوحدة'), x.__('الإجمالي'), x.__('الدورة')],
        rows: orders.map((o) => { const a = addons.get(o.subscription_addon_id)!; return [str(lang === 'en' ? (truthy(a.name_en) ? a.name_en : a.name) : a.name), str(o.quantity), money(x, o.unit_price), money(x, o.amount), x.__(cycleLabel(o.cycle))] }),
        foot: [[x.__('الإجمالي المستحق'), money(x, sum)]],
        figures: { total: plain3(sum), orders: orders.map((o) => ({ id: o.id, unit: str(o.unit_price), amount: str(o.amount), cycle: o.cycle, quantity: Number(o.quantity) })) } },
      kv('effect', x.__('الأثر على التجديد'), [
        [x.__('التفعيل'), x.__('تُفعَّل الخدمات الجديدة عند سداد فاتورتها فقط — لا يفعّلها التوقيع')],
        [x.__('التجديد'), x.__('تتجدّد كل إضافةٍ بسعرها المبيَّن مع دورتها، ولا يتجدّد شيءٌ تلقائيًّا دون سداد')],
        [x.__('الخصومات ورسوم التأسيس'), x.__('لا خصمَ ولا رسومَ تأسيسٍ في هذا الملحق غيرُ المبيَّن في الجدول')]]),
    ]
    for (const code of codes) { const t = await template(x, code); if (t) out.push(termsSection(t, lang)) }
    out.push(await acknowledgement(x, lang))
    return out.filter((s): s is Section => s !== null)
  })
  const [doc, token] = await Docs.issueComposed(x, by, {
    ...(await ADDENDUM(x)), language: lang, composed: sections, terms: flatTerms(sections), provider: await providerFor(x, parent), client: clientOf(parent, business), terms_versions: await termsVersions(x, codes),
    source_hash: ordersHash(orders), parent_document_id: parent?.id ?? null, client_business_id: business.id, signup_request_id: parent?.signup_request_id ?? null, order_ids: sorted(orders.map((o) => Number(o.id))),
    amount: plain3(sum), amount_label: await x.inLanguage(lang, () => x.__('الإجمالي المستحق')),
  })
  const out: Issued = doc
  out.plainToken = token
  const invoices = [...new Set(orders.map((o) => o.invoice_id).filter(truthy))]
  if (invoices.length === 1) {
    const invoice = await x.find('invoices', invoices[0])
    if (invoice && sameIds((await newOrders(x, invoice)).map((o) => Number(o.id)), orders.map((o) => Number(o.id)))) await linkInvoice(x, invoice, doc)
  }
  return out
}
export async function linkInvoice(x: P, invoice: Row, doc: Row): Promise<void> {
  await x.exec('update invoices set agreement_document_id = $1, updated_at = $2 where id = $3', [doc.id, stamp(), invoice.id])
  invoice.agreement_document_id = doc.id
  if (doc.invoice_id === null) {
    await x.exec('update platform_documents set invoice_id = $1, updated_at = $2 where id = $3 and invoice_id is null', [invoice.id, stamp(), doc.id])
    doc.invoice_id = invoice.id
  }
}
const newOrders = (x: P, invoice: Row) => x.q(`select * from addon_orders where invoice_id = $1 and kind = 'new' and status <> 'cancelled' order by id`, [invoice.id])
const kindOf = (i: Row): string => i.kind ?? B.KIND_SUBSCRIPTION
const subscriptionOf = (x: P, invoice: Row) => x.one('select * from subscriptions where invoice_id = $1 limit 1', [invoice.id])
/** أتحتاج هذه الفاتورةُ موافقةً جديدة؟ خدمةٌ جديدة أو باقةٌ أخرى أو سعرٌ تغيّر */
export async function consentNeeded(x: P, invoice: Row): Promise<boolean> {
  if (truthy(invoice.signup_document_id) || num(invoice.amount) <= 0) return false
  if (invoice.kind === B.KIND_ADDON) return (await newOrders(x, invoice)).length > 0
  if (kindOf(invoice) !== B.KIND_SUBSCRIPTION) return false
  const sub = await subscriptionOf(x, invoice)
  if (sub === null) return false
  if (sub.from_plan_id !== null) return true
  const previous = await x.one(`select * from subscriptions where business_id = $1 and id < $2 and plan_id is not distinct from $3 and cycle is not distinct from $4 and payment_status = 'مدفوع' order by id desc limit 1`, [sub.business_id, sub.id, sub.plan_id, sub.cycle])
  return previous !== null && Math.abs(num(previous.amount) - num(sub.amount)) > 0.0005
}
export async function addendumOf(x: P, invoice: Row): Promise<Row | null> {
  const doc = await x.one('select * from platform_documents where invoice_id = $1 and kind = $2 and status <> $3 order by id desc limit 1', [invoice.id, DOC.KIND_ADDENDUM, DOC.CANCELLED])
  if (doc) return doc
  const ids = (await newOrders(x, invoice)).map((o) => Number(o.id))
  return ids.length ? ((await liveAddenda(x, invoice.business_id)).reverse().find((d) => sameIds(intIds(d.order_ids), ids)) ?? null) : null
}
export async function invoiceAddendumBlockers(x: P, invoice: Row): Promise<string[]> {
  if (!(await consentNeeded(x, invoice))) return [x.__('هذه الفاتورة لا تحتاج ملحقًا: لا خدمةَ جديدةً فيها ولا تغييرَ في الباقة أو السعر.')]
  if (invoice.status === B.CANCELLED) return [x.__('الفاتورة ملغاة.')]
  const business = await x.findOrFail('businesses', invoice.business_id), orders = await newOrders(x, invoice)
  return orders.length ? addendumBlockers(x, business, orders) : termsBlockers(x, await planChangeCodes(x, invoice), await addendumLanguage(x, business.id))
}
export async function invoiceAddendum(x: P, invoice: Row, by: By): Promise<Issued> {
  const business = await x.findOrFail('businesses', invoice.business_id), orders = await newOrders(x, invoice)
  if (orders.length) {
    if (!(await consentNeeded(x, invoice)) || invoice.status === B.CANCELLED) throw invalid(x, { agreement: await invoiceAddendumBlockers(x, invoice) })
    const doc = await addendum(x, business, orders, by)
    await linkInvoice(x, invoice, doc)
    return doc
  }
  const out = await attempt(x, async () => {
    await x.lock('businesses', business.id)
    const standing = await addendumOf(x, invoice)
    if (standing && !(await cancelIfSuperseded(x, standing))) return standing as Issued
    const stop = await invoiceAddendumBlockers(x, invoice)
    if (stop.length) throw invalid(x, { agreement: stop })
    return issuePlanChange(x, invoice, business, by)
  })
  if (!out) throw new DomainException(x.__('تعذّر إصدار الملحق — أعد المحاولة.'))
  return out
}
/** يُجهَّز الملحقُ مع فاتورته متى تيسّر — وتعذّرُه لا يُسقط الفاتورة */
export async function prepareAddendum(x: P, invoice: Row, by: By | null = x.user): Promise<Row | null> {
  try {
    if (!by || !(await consentNeeded(x, invoice))) return null
    const business = await x.find('businesses', invoice.business_id)
    if (business === null || (!(await required(x)) && (await parentAgreement(x, business.id)) === null)) return null
    if ((await invoiceAddendumBlockers(x, invoice)).length) return null
    return await invoiceAddendum(x, invoice, by)
  } catch (e: any) { x.note('warning', 'addendum not prepared', { invoice: invoice.number, error: e.message }); return null }
}
/** لا يُسجَّل سدادُ ما يحتاج موافقةً قبل توقيع ملحقه المطابق — حين تُطلب التوقيعات */
export async function assertInvoiceSigned(x: P, invoice: Row): Promise<void> {
  if (!(await required(x)) || !(await consentNeeded(x, invoice))) return
  const doc = await addendumOf(x, invoice), orders = await newOrders(x, invoice), expected = orders.length ? ordersHash(orders) : invoiceHash(invoice)
  if (!doc || doc.status !== DOC.SIGNED || !Docs.intact(doc) || doc.source_hash === null || doc.source_hash !== expected)
    throw new DomainException(x.__('لا يُسجَّل سدادُ الفاتورة :n قبل أن يوقّع العميلُ ملحقَ الاتفاقية المطابق لها — الخدماتُ الجديدة لا تُفعَّل بلا توقيعٍ وسداد.', { n: invoice.number }))
  if (Number(invoice.agreement_document_id ?? 0) !== Number(doc.id)) await linkInvoice(x, invoice, doc)
}
export async function supersedeForInvoice(x: P, invoice: Row, orderIds: number[] | null = null): Promise<number> {
  const docs = await x.q('select id, invoice_id, order_ids from platform_documents where kind = $1 and status = $2 and client_business_id = $3', [DOC.KIND_ADDENDUM, DOC.SENT, invoice.business_id])
  const ids = docs.filter((d) => Number(d.invoice_id ?? 0) === Number(invoice.id) || (orderIds !== null && intIds(d.order_ids).some((i) => orderIds.includes(i)))).map((d) => d.id)
  return ids.length ? (await x.exec(`${CANCEL} and id = any($2)`, [stamp(), ids])).count : 0
}
const customizable: string[] = [...new Set([...Object.keys(K.PlanFeatures.CAPABILITIES), C.POS])]
async function planChangeCodes(x: P, invoice: Row): Promise<string[]> {
  const sub = await subscriptionOf(x, invoice)
  if (sub === null || sub.from_plan_id === null) return []
  const to = await x.find('plans', sub.plan_id), from = await x.find('plans', sub.from_plan_id)
  return (await withTerms(x, customizable.filter((k) => allowedBy(to, k) && !allowedBy(from, k)))).filter((c) => c !== GENERAL)
}
async function issuePlanChange(x: P, invoice: Row, business: Row, by: By): Promise<Issued> {
  const parent = await parentAgreement(x, business.id), lang = await addendumLanguage(x, business.id), codes = await planChangeCodes(x, invoice), paper = json(invoice.paper)
  const lines = list(paper?.quote?.lines), cycle = paper?.quote?.cycle ?? (await subscriptionOf(x, invoice))?.cycle ?? null
  const sections = await x.inLanguage(lang, async () => {
    const rows = lines.map((l) => [str(l.name ?? ''), str(l.quantity ?? 1), money(x, l.unit ?? 0), money(x, l.total ?? 0), x.__(cycleLabel(cycle))])
    if (!rows.length) rows.push([str(invoice.note), '1', money(x, invoice.amount), money(x, invoice.amount), x.__(cycleLabel(cycle))])
    const out: (Section | null)[] = [
      kv('original', x.__('الاتفاقية الأصلية'), [[x.__('رقم الاتفاقية الأصلية'), parent?.number ?? x.__('لا اتفاقية موقّعة مسجّلة لهذه الشركة')], [x.__('اسم الشركة'), business.name], [x.__('رقم الفاتورة'), invoice.number]]),
      { key: 'services', type: 'table', title: x.__('التغيير في الباقة والأسعار'), head: [x.__('البند'), x.__('الكمية'), x.__('سعر الوحدة'), x.__('الإجمالي'), x.__('الدورة')], rows,
        foot: [[x.__('الإجمالي المستحق'), money(x, invoice.amount)]], figures: { total: plain3(num(invoice.amount)), invoice: invoice.number } },
      kv('effect', x.__('الأثر على التجديد'), [
        [x.__('السريان'), x.__('يسري التغيير عند سداد فاتورته فقط — لا يفعّله التوقيع')],
        [x.__('التجديد'), x.__('يتجدّد الاشتراك بالسعر المبيَّن هنا مع دورته، ولا يتجدّد شيءٌ تلقائيًّا دون سداد')]]),
    ]
    for (const code of codes) { const t = await template(x, code); if (t) out.push(termsSection(t, lang)) }
    out.push(await acknowledgement(x, lang))
    return out.filter((s): s is Section => s !== null)
  })
  const [doc, token] = await Docs.issueComposed(x, by, {
    ...(await ADDENDUM(x)), language: lang, composed: sections, terms: flatTerms(sections), provider: await providerFor(x, parent), client: clientOf(parent, business), terms_versions: await termsVersions(x, codes),
    source_hash: invoiceHash(invoice), parent_document_id: parent?.id ?? null, client_business_id: business.id, signup_request_id: parent?.signup_request_id ?? null,
    amount: plain3(num(invoice.amount)), amount_label: await x.inLanguage(lang, () => x.__('الإجمالي المستحق')),
  })
  const out: Issued = doc
  out.plainToken = token
  await linkInvoice(x, invoice, doc)
  return out
}
/** ما تعرضه شاشةُ طلب التسجيل من اتفاقيته — بلا رابط توقيعٍ قديم */
export async function forRequest(x: P, request: Row): Promise<Record<string, any>> {
  const doc = await x.one('select * from platform_documents where signup_request_id = $1 and kind = $2 and status <> $3 order by id desc limit 1', [request.id, DOC.KIND_AGREEMENT, DOC.CANCELLED]), current = await currentDocument(x, request.id), need = await required(x)
  if (!doc) return { exists: false, required: need, source_matches: false, sign_url: null, id: null, number: null, status: 'none', signed_at: null, signer_name: null, signer_role: null, intact: null, pdf_url: null, show_url: null }
  const signed = doc.status === DOC.SIGNED
  return {
    exists: true, required: need, id: doc.id, number: doc.number, status: Docs.stateOf(doc), signed_at: iso(doc.signed_at), signer_name: signed ? (json(doc.client)?.name ?? null) : null, signer_role: signed ? doc.signer_role : null,
    intact: signed ? Docs.intact(doc) : null, source_matches: current !== null && doc.source_hash !== null && doc.source_hash === str(current.snapshot_hash), sign_url: null,
    pdf_url: routeUrl('super-admin.documents.pdf', { id: doc.id }), show_url: routeUrl('super-admin.documents.show', { id: doc.id }), expires_at: iso(doc.expires_at),
  }
}
