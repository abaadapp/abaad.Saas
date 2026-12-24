/** C12 — app/Models/PlatformDocumentTemplate.php: قوالبُ المستندات وشروطُ الخدمات — بصمتُها ومشكلاتُها وإصداراتُها */
import { K } from '../constants.js'
import { contentHash, templateContent } from './agreements.js'
import { JU, json, num, trim, truthy, type Casts, type P, type Row } from './ctx.js'
import * as Forms from './forms.js'
import { numberFormat, round3, plain3 } from './money.js'
export const T = K.PlatformDocumentTemplate
export const TEMPLATE = 'App\\Models\\PlatformDocumentTemplate'
export const CASTS: Casts = { terms: 'json', terms_en: 'json', form: 'json', default_amount: 'dec3', includes_plan: 'bool', includes_amount: 'bool', active: 'bool', legal_approved_at: 'datetime' }
const texts = (v: any): any[] => Object.values(json(v) ?? {})
export const written = (v: any): boolean => texts(v).some((i) => trim(i.b ?? '') !== '')

/** نطاقُ `documents`: القوالبُ وحدها دون شروط الخدمات */
export const find = async (x: P, id: any): Promise<Row | null> => { const t = await x.find('platform_document_templates', id); return t && t.service_code === null ? t : null }
export const findTerms = async (x: P, id: any): Promise<Row | null> => { const t = await x.find('platform_document_templates', id); return t && t.service_code !== null ? t : null }
export const needsFee = (t: Row): boolean => (truthy(t.includes_amount) && (t.amount_rule ?? null) !== null) || Forms.tokens(Forms.formOf(t.form)).some((k) => k !== 'provider')
export function problems(x: P, t: Row): string[] {
  const form = Forms.formOf(t.form), out = form ? Forms.problems(x, Forms.normalize(form)) : []
  if (!form && !written(t.terms)) out.push(x.__('القالب بلا بنود.'))
  if (needsFee(t) && (t.default_amount ?? null) === null) out.push(x.__('اكتب رسوم القالب — نصّه يذكرها.'))
  return out
}
export const hasDraftMarker = (t: Row): boolean => { const text = JU([json(t.terms), json(t.terms_en), t.title, t.title_en]); return T.DRAFT_MARKERS.some((m: string) => text.includes(m)) }
/** firstOrCreate(قالب، إصدار) */
export async function recordVersion(x: P, t: Row): Promise<void> {
  if (await x.exists('select 1 from platform_document_template_versions where template_id = $1 and version = $2', [t.id, t.version])) return
  await x.create('platform_document_template_versions', { template_id: t.id, version: t.version, content: templateContent(t), content_hash: contentHash(t), saved_by: x.user!.id, saved_by_name: x.user!.name }, { content: 'json' })
}
export const versionsOf = (x: P, id: any): Promise<Row[]> => x.q('select * from platform_document_template_versions where template_id = $1 order by version desc', [id])

/** PlatformDocuments::planSnapshot — الباقةُ كما تُكتب في المستند */
export function planSnapshot(plan: Row, cycle: string): Record<string, any> {
  const c = K.PlatformDocuments.CYCLES[cycle], price = cycle === 'yearly' ? num(plan.yearly_price) : cycle === 'semiannual' ? round3(num(plan.monthly_price) * 6) : num(plan.monthly_price)
  return { plan_id: plan.id, name: plan.name, cycle, cycle_label: c.label, unit: c.unit, duration: c.duration, price: plain3(price), limits: limits(plan) }
}
function limits(p: Row): string {
  const part = (n: any, none: string, one: string, many: string) => (n === null ? none : Number(n) === 1 ? one : 'حتى ' + numberFormat(Number(n), 0) + ' ' + many)
  return [part(p.max_branches, 'فروع غير محدودة', 'فرع واحد', 'فروع'), part(p.max_employees, 'مستخدمون بلا حد', 'مستخدم واحد', 'مستخدم'), part(p.max_products, 'منتجات غير محدودة', 'منتج واحد', 'منتج')].join(' · ')
}
export const providerLine = (p: Record<string, any>): string =>
  [trim(p.legal_name ?? ''), (p.trade_name ?? '') !== '' ? 'الاسم التجاري للمنصة: ' + p.trade_name : '', (p.cr ?? '') !== '' ? 'السجل التجاري رقم ' + p.cr : ''].filter((l) => l !== '' && l !== '0').join(' — ')
export const providerMissing = (p: Record<string, any>): string[] => Object.entries(K.PlatformDocuments.PROVIDER_REQUIRED).filter(([k]) => trim(p[k] ?? '') === '').map(([, label]) => label as string)
export { contentHash }
