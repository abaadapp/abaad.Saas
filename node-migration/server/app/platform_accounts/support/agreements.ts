/** C12 — app/Support/Agreements/UnifiedAgreement.php: تركيبُ الاتفاقية والملاحق وإصدارُها وحراسةُ السداد بالتوقيع */
import { K } from '../constants.js'
import { attempt, DomainException, filled, invalid, J, JU, json, num, stamp, str, trim, truthy, type P, type Row } from './ctx.js'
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
const template = (x: P, code: string): Promise<Row | null> => x.one('select * from platform_document_templates where service_code is not null and service_code = $1 limit 1', [code])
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

// ───── الأقسام ─────
const money = (x: P, v: any): string => plain3(num(v)) + ' ' + x.__('ر.ع')
function kv(key: string, title: string, pairs: [string, any][]): Section | null {
  const rows = pairs.filter((p) => filled(p[1] ?? null))
  return rows.length ? { key, type: 'kv', title, rows } : null
}
const list = (v: any): any[] => (v === null || v === undefined ? [] : Object.values(v))
const consent = (x: P, lang: string): Promise<string> => x.inLanguage(lang, () => x.__('أقرّ بأنني مخوَّلٌ بالتوقيع عن الشركة، وأنني قرأت هذه الاتفاقية كاملةً — الباقة والخدمات والأسعار والمدّة وكلّ الشروط — وأوافق عليها، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيعٌ مني على هذه الاتفاقية.'))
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

// ───── الاتفاقية ─────
export type Issued = Row & { plainToken?: string }
export const reissueLink = async (x: P, agreement: Row): Promise<string> => Docs.signUrl(await Docs.reissueToken(x, agreement))

const CANCEL = `update platform_documents set status = '${DOC.CANCELLED}', cancelled_at = $1, cancel_reason = 'superseded', updated_at = $1 where status = '${DOC.SENT}'`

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
async function superseded(x: P, doc: Row): Promise<boolean> {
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

const parentAgreement = (x: P, businessId: any) => x.one('select * from platform_documents where client_business_id = $1 and kind = $2 and status = $3 order by id desc limit 1', [businessId, DOC.KIND_AGREEMENT, DOC.SIGNED])
const addendumLanguage = async (x: P, businessId: any): Promise<string> => (await parentAgreement(x, businessId))?.language ?? (await paperLanguage(x))
const addonsOf = async (x: P, orders: Row[]): Promise<Map<number, Row>> => new Map((await x.q('select * from subscription_addons where id = any($1)', [orders.map((o) => o.subscription_addon_id)])).map((a) => [a.id, a]))
const orderCodes = async (x: P, orders: Row[]): Promise<string[]> => { const by = await addonsOf(x, orders); return orders.map((o) => { const a = by.get(o.subscription_addon_id); return filled(a?.capability) ? a!.capability : str(a?.code) }) }
const liveAddenda = (x: P, businessId: any) => x.q('select * from platform_documents where client_business_id = $1 and kind = $2 and status <> $3 order by id', [businessId, DOC.KIND_ADDENDUM, DOC.CANCELLED])
async function addendumBlockers(x: P, business: Row, orders: Row[]): Promise<string[]> {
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
async function addendum(x: P, business: Row, orders: Row[], by: By): Promise<Issued> {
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
async function linkInvoice(x: P, invoice: Row, doc: Row): Promise<void> {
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
