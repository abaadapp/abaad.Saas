/** C12 — app/Support/PlatformDocuments.php: إصدارُ المستندات والاتفاقيات ورموزُها وبصمتُها (التوقيعُ العامّ خارج القسم، وPDF في 501) */
import { K } from '../constants.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { carbon, type DateTime, JU, json, mbSub, NotFound, now, num, parse, random, routeUrl, RuntimeException, stamp, str, trim, truthy, type Casts, type P, type Row } from './ctx.js'
import { read, has } from './files.js'
import { sha } from './paper.js'
import { dec3, plain3, round3 } from './money.js'
import { extend } from './cycle.js'
import { provider } from './design.js'
import * as Forms from './forms.js'
import * as Templates from './templates.js'
const PD = K.PlatformDocuments, DOC = K.PlatformDocument
export const SUBJECT = 'App\\Models\\PlatformDocument'
export const DOC_CASTS: Casts = {
  terms: 'json', plan: 'json', client: 'json', provider: 'json', form: 'json', team: 'json', answers: 'json', terms_versions: 'json', composed: 'json', order_ids: 'json', amount: 'dec3',
  term_starts_on: 'date', term_ends_on: 'date', expires_at: 'datetime', viewed_at: 'datetime', signed_at: 'datetime', agreed_at: 'datetime', shared_at: 'datetime', cancelled_at: 'datetime',
}
export const keys: string[] = PD.FIELDS.map((f: any) => f.k)
export function clean(client: Record<string, any>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const k of keys) { const v = trim(client[k]); if (v !== '') out[k] = mbSub(v, 190) }
  return out
}
export const label = (c: Record<string, any>): string => { const who = [c.name, c.biz].filter(truthy).join(' — '); return mbSub([who, c.phone].filter(truthy).join(' · '), 250) }
export async function newToken(x: P): Promise<string> { for (;;) { const t = random(32); if (!(await x.exists('select 1 from platform_documents where token = $1', [t]))) return t } }
export const placeholder = (token: string) => 'h' + sha('placeholder|' + token).slice(0, 31)
/** رقمُ المستند من يوم إصداره ومعرّفه — منطقةُ PlatformDocuments::TIMEZONE هي منطقةُ التطبيق نفسها */
export const numberOf = (d: Row): string => 'AB-' + parse(d.created_at).setZone(PD.TIMEZONE).toFormat('yyyyLL') + '-' + String(d.id).padStart(4, '0')
export const expired = (d: Row): boolean => d.status === DOC.SENT && d.expires_at !== null && parse(d.expires_at) < now()
export const stateOf = (d: Row): string => (expired(d) ? 'expired' : d.status)
export const signable = (d: Row): boolean => d.status === DOC.SENT && !expired(d)
const clampDays = (v: any) => Math.max(1, Math.min(90, Math.trunc(num(v ?? PD.DEFAULT_DAYS))))
export { clampDays }

/** كتابةُ مستندٍ — ورفضُ تعديل الاتفاقية الموقّعة (PlatformDocument::updating) */
export async function saveDocument(x: P, doc: Row, changes: Row): Promise<boolean> {
  if (doc.kind !== null && doc.status === DOC.SIGNED && Object.keys(changes).some((k) => !DOC.SIGNED_KIND_MAY_CHANGE.includes(k))) throw new Error(x.__('الاتفاقية الموقّعة لا تُعدَّل ولا تُلغى — التغيير اللاحق بملحقٍ مستقل.'))
  return x.save('platform_documents', doc, changes, DOC_CASTS)
}
export async function issueComposed(x: P, by: { id: number; name: string }, d: Record<string, any>): Promise<[Row, string]> {
  const token = await newToken(x), phone = whatsappPhone(d.client.phone ?? null), days = clampDays(d.days), client = clean(d.client), addendum = d.kind === DOC.KIND_ADDENDUM
  const doc = await x.tx(async () => {
    const row = await x.create('platform_documents', {
      number: 'TMP-' + random(24), kind: d.kind, service: addendum ? 'ملحق اتفاقية' : 'اتفاقية اشتراك وخدمات', title: d.title, title_en: d.title_en ?? null,
      terms: d.terms, composed: d.composed, language: d.language, terms_versions: d.terms_versions, source_hash: d.source_hash ?? null,
      signup_request_id: d.signup_request_id ?? null, signup_document_id: d.signup_document_id ?? null, parent_document_id: d.parent_document_id ?? null, client_business_id: d.client_business_id ?? null,
      order_ids: d.order_ids ?? null, amount: d.amount ?? null, amount_label: d.amount_label ?? null, provider: d.provider, client, client_label: label(client), client_phone: phone,
      token: placeholder(token), token_hash: sha(token), status: DOC.SENT, expires_at: stamp(now().plus({ days }).endOf('day')), created_by: by.id, created_by_name: by.name, notes: truthy(trim(d.notes)) ? trim(d.notes) : null,
    }, DOC_CASTS)
    await saveDocument(x, row, { number: numberOf(row) })
    await x.log('created', 'أصدر ' + (addendum ? 'ملحق اتفاقيةٍ' : 'اتفاقيةً موحّدةً') + ' للتوقيع: ' + row.number + ' — ' + (client.biz ?? client.name ?? ''), { business_id: null, subject_id: row.id, subject_type: SUBJECT })
    return row
  })
  return [doc, token]
}
export async function reissueToken(x: P, document: Row, days: number | null = null): Promise<string> {
  return x.tx(async () => {
    const doc = (await x.lock('platform_documents', document.id))!
    if (doc.kind === null || doc.status !== DOC.SENT) throw new RuntimeException(x.__('يُجدَّد رابطُ اتفاقيةٍ لم تُوقَّع بعد وحدَها.'))
    const token = await newToken(x)
    await saveDocument(x, doc, { token: placeholder(token), token_hash: sha(token), viewed_at: null, expires_at: stamp(now().plus({ days: clampDays(days) }).endOf('day')) })
    await x.log('updated', 'جدّد رابط توقيع الاتفاقية ' + doc.number + ' — الرابط السابق لم يعد يعمل', { business_id: null, subject_id: doc.id, subject_type: SUBJECT })
    return token
  })
}
export const signUrl = (token: string) => routeUrl('documents.sign', { token })

/** بصمةُ ما وُقِّع عليه */
export function hashOf(d: Row): string {
  const png = d.signature_path ? (read('local', d.signature_path) ?? Buffer.alloc(0)) : Buffer.alloc(0)
  const signed: Record<string, any> = {
    number: d.number, issued: d.created_at === null ? null : d.created_at.slice(0, 10), renews: d.renews_document_id, provider: json(d.provider), service: d.service, title: d.title, title_en: d.title_en,
    terms: json(d.terms), plan: json(d.plan), term: [d.term_starts_on, d.term_ends_on], amount: d.amount === null ? null : dec3(num(d.amount)), amount_label: d.amount_label, client: json(d.client),
    consent: d.consent_text, agreed_at: d.agreed_at, signed_at: d.signed_at, signer_ip: d.signer_ip, signer_agent: d.signer_agent, signature: sha(png),
  }
  if (d.kind !== null) Object.assign(signed, {
    kind: d.kind, id: d.id, language: d.language, signer_role: d.signer_role, consent_version: d.consent_version, composed: json(d.composed), terms_versions: json(d.terms_versions),
    source_hash: d.source_hash, signup_document_id: d.signup_document_id, parent: d.parent_document_id, orders: json(d.order_ids), signature_path: d.signature_path,
  })
  const form = json(d.form)
  if (form !== null && Object.keys(form).length) Object.assign(signed, { form, team: json(d.team), answers: json(d.answers) })
  return sha(JU(signed))
}
export function intact(d: Row): boolean {
  if (d.content_hash === null) return false
  if (d.kind !== null && !str(d.signature_path).startsWith('documents/' + d.id + '/')) return false
  return d.content_hash === hashOf(d)
}
export const signatureDataUri = (d: Row): string | null => (d.signature_path && has('local', d.signature_path) ? 'data:image/png;base64,' + read('local', d.signature_path)!.toString('base64') : null)

// ───── مستندٌ يُصدر من قالب ─────
export const dateOf = (v: any): string => (v === null || v === undefined ? '—' : parse(v).toFormat('yyyy-MM-dd HH:mm'))
export const dayOf = (v: any): string => (v === null || v === undefined ? '—' : String(v).slice(0, 10))
export const defaultStart = (b: Row | null): DateTime => (b?.ends_at && parse(b.ends_at) > now() ? parse(b.ends_at) : now()).startOf('day')
async function prefill(x: P, b: Row): Promise<Record<string, any>> {
  const branches = Number(await x.value('select count(*) from branches where business_id = $1 and deleted_at is null', [b.id]))
  return { name: b.owner_name, biz: b.name, phone: b.phone, email: b.email, addr: [b.city, b.address].filter(truthy).join('، '), branches: branches ? String(branches) : null }
}
const isNumeric = (v: any): boolean => typeof v === 'number' || (typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v))
/** PlatformDocuments::issue */
export async function issue(x: P, d: Record<string, any>): Promise<Row> {
  const by = x.user!, t = await Templates.find(x, d.template_id)
  if (!t) throw new NotFound('platform_document_templates', d.template_id)
  const problems = Templates.problems(x, t)
  if (problems.length) throw new RuntimeException(x.__('لا يُصدر من هذا القالب حتى يُصحَّح: :problems', { problems: problems.join(' ') }))
  if (Templates.contentHash(t) !== str(d.template_hash)) throw new RuntimeException(x.__('تغيّر القالب منذ عاينت المستند — راجعه من جديد ثمّ أكّد إصداره.'))
  const from = await provider(x), renews = truthy(d.renews_document_id) ? await x.findOrFail('platform_documents', d.renews_document_id) : null
  if (renews) {
    if (renews.status !== DOC.SIGNED) throw new RuntimeException(x.__('لا يُجدَّد إلا عقدٌ موقّع.'))
    const open = (await renewalsOf(x, renews)).find((r) => r.status === DOC.SIGNED || signable(r))
    if (open) throw new RuntimeException(x.__('لهذا العقد تجديدٌ قائم: :n. ألغِه قبل إصدار غيره.', { n: open.number }))
  }
  const businessId = renews ? renews.client_business_id : d.business_id, business = truthy(businessId) ? await x.find('businesses', businessId) : null
  const client = { ...clean(business ? await prefill(x, business) : {}), ...clean(json(renews?.client) ?? {}), ...clean(d.client ?? {}) }
  if ((client.name ?? '') === '' && (client.biz ?? '') === '') throw new RuntimeException(x.__('اذكر اسم العميل أو اسم نشاطه.'))
  const phone = whatsappPhone(client.phone ?? null)
  if (phone === null) throw new RuntimeException(x.__('اكتب هاتف العميل صحيحًا.'))
  let plan: Record<string, any> | null = null, start: DateTime | null = null, end: DateTime | null = null
  if (t.includes_plan) {
    const was = json(renews?.plan ?? null), model = await x.find('plans', d.plan_id ?? was?.plan_id ?? business?.plan_id)
    if (!model) throw new RuntimeException(x.__('اختر الباقة.'))
    plan = Templates.planSnapshot(model, d.cycle ?? was?.cycle ?? 'monthly')
    start = truthy(d.term_starts_on) ? carbon(d.term_starts_on).startOf('day') : renews?.term_ends_on ? parse(renews.term_ends_on) : defaultStart(business)
    end = truthy(d.term_ends_on) ? carbon(d.term_ends_on).startOf('day') : extend(start, plan.cycle).startOf('day')
    if (end <= start) throw new RuntimeException(x.__('نهاية الاشتراك يجب أن تكون بعد بدايته.'))
  }
  let amount: number | null = null
  if (t.includes_amount) {
    const fee = t.default_amount === null ? null : round3(num(t.default_amount))
    let given = d.amount ?? null
    if (t.amount_rule === Templates.T.AMOUNT_FIXED && fee !== null) {
      if (given !== null && round3(num(given)) !== fee) throw new RuntimeException(x.__('رسوم هذه الخدمة ثابتة: :fee ر.ع كما في القالب. لتغييرها عدّل القالب.', { fee: plain3(fee) }))
      given = fee
    }
    if (!isNumeric(given)) throw new RuntimeException(x.__('اكتب مبلغ الخدمة.'))
    amount = round3(num(given))
    if (t.amount_rule === Templates.T.AMOUNT_MIN && fee !== null && amount < fee) throw new RuntimeException(x.__('سعر هذه الخدمة يبدأ من :fee ر.ع كما في القالب.', { fee: plain3(fee) }))
  }
  const form = Forms.render(Forms.formOf(t.form), { fee: t.default_amount, provider: Templates.providerLine(from) }), team = form ? Forms.clean(form, d.team ?? {}, 'team') : {}
  return x.tx(async () => {
    const doc = await x.create('platform_documents', {
      number: 'TMP-' + random(24), template_id: t.id, client_business_id: business?.id ?? null, renews_document_id: renews?.id ?? null, service: t.service, title: t.title, title_en: t.title_en,
      terms: Object.values(json(t.terms) ?? {}), form, team: Object.keys(team).length ? team : null, plan, term_starts_on: start?.toFormat('yyyy-MM-dd') ?? null, term_ends_on: end?.toFormat('yyyy-MM-dd') ?? null, amount,
      amount_label: amount === null ? null : [trim(d.amount_label), t.default_amount_label].find(truthy) ?? t.name, provider: from, template_version: t.version, client, client_label: label(client), client_phone: phone,
      token: await newToken(x), status: DOC.SENT, expires_at: stamp(now().plus({ days: clampDays(d.days) }).endOf('day')), created_by: by.id, created_by_name: by.name, notes: truthy(trim(d.notes)) ? trim(d.notes) : null,
    }, DOC_CASTS)
    await saveDocument(x, doc, { number: numberOf(doc) })
    await x.log('created', (renews ? 'أصدر عقد تجديد للتوقيع: ' : 'أصدر مستندًا للتوقيع: ') + doc.number + ' — ' + (client.biz ?? client.name), { business_id: null, subject_id: doc.id, subject_type: SUBJECT })
    return doc
  })
}
export const renewalsOf = (x: P, d: Row): Promise<Row[]> => x.q('select * from platform_documents where renews_document_id = $1', [d.id])
export async function share(x: P, doc: Row, via: string): Promise<void> {
  await saveDocument(x, doc, { shared_via: via, shared_at: stamp() })
  await x.log('updated', (via === 'whatsapp' ? 'فتح واتساب لإرسال المستند ' : 'نسخ رابط توقيع المستند ') + doc.number, { business_id: null, subject_id: doc.id, subject_type: SUBJECT })
}
/** إلغاءُ ما لم يُوقَّع وحده — بشرط الحالة في الجملة نفسها */
export async function cancel(x: P, doc: Row, reason: string | null): Promise<boolean> {
  const done = await x.q("update platform_documents set status = $1, cancelled_at = $2, cancel_reason = $3, updated_at = $2 where id = $4 and status = $5 returning id", [DOC.CANCELLED, stamp(), reason, doc.id, DOC.SENT])
  if (!done.length) return false
  await x.log('updated', 'ألغى رابط المستند: ' + doc.number, { business_id: null, subject_id: doc.id, subject_type: SUBJECT })
  return true
}
export const providerName = (p: Record<string, any> | null): string => (truthy(trim(p?.trade_name)) ? trim(p!.trade_name) : trim(p?.name))
export function whatsappText(x: P, doc: Row, link: string): string {
  const client = json(doc.client) ?? {}, provider = providerName(json(doc.provider)), what = { provider, title: doc.title, number: doc.number }
  return [
    x.__('مرحبًا :name،', { name: client.name ?? client.biz ?? '' }),
    provider !== '' ? x.__('يسعدنا في :provider إرسال :title رقم :number لمراجعته وتوقيعه إلكترونيًا عبر الرابط التالي:', what) : x.__('يسعدنا إرسال :title رقم :number لمراجعته وتوقيعه إلكترونيًا عبر الرابط التالي:', what),
    link, x.__('الرابط صالح حتى :date.', { date: doc.expires_at ? dayOf(doc.expires_at) : '—' }), x.__('مع التحية،'), provider,
  ].filter((l) => l !== '').join('\n')
}
