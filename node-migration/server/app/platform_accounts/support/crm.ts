/** C12 — ما يلزم طلبَ التسجيل من CRM: CrmLeads::{findOrCreateByPhone, convert, moveStage} (الباقي في L-T12) */
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { K } from '../constants.js'
import { attempt, mbSub, NotFound, stamp, str, trim, truthy, type P, type Row } from './ctx.js'
const C = K.Crm
const LABELS: Record<string, string> = { new: 'جديد', contacted: 'تم التواصل', interested: 'مهتم', qualified: 'مؤهل', trial: 'تجربة', quotation: 'عرض سعر', decision: 'قرار', won: 'تم الاشتراك', lost: 'مفقود' }
export const displayName = (l: Row): string => str(truthy(l.name) ? l.name : truthy(l.business_name) ? l.business_name : truthy(l.phone_raw) ? l.phone_raw : l.phone)
const byPhone = (x: P, phone: string) => x.one('select * from crm_leads where phone = $1 limit 1', [phone])
const stage = (x: P, lead: Row, from: string | null, to: string, reason: string | null = null) =>
  x.insert('crm_stage_events', { lead_id: lead.id, from_stage: from, to_stage: to, user_id: x.user?.id ?? null, user_name: x.user?.name ?? x.__('النظام'), ...(reason === null ? {} : { reason: mbSub(reason, 300) }), created_at: stamp() }, false)
export async function leadByPhone(x: P, raw: string, name: string | null): Promise<Row> {
  const phone = whatsappPhone(raw)!, existing = await byPhone(x, phone)
  if (existing) return existing
  const lead = await attempt(x, () => x.create('crm_leads', { phone, phone_raw: mbSub(trim(raw), 40), name: truthy(name) ? mbSub(trim(name), 150) : null, source: C.SOURCE_MANUAL, status: C.ACTIVE, stage: C.NEW, first_contact_at: stamp(), last_contact_at: stamp() }))
  if (!lead) { const other = await byPhone(x, phone); if (!other) throw new NotFound('crm_leads', ''); return other } // firstOrFail
  await stage(x, lead, null, C.NEW)
  await x.log('created', 'أضاف عميلًا محتملًا ' + displayName(lead))
  return lead
}
export async function convertLead(x: P, lead: Row, business: Row): Promise<void> {
  await x.save('crm_leads', lead, { converted_business_id: business.id, converted_at: stamp() }, { converted_at: 'datetime' })
  await x.log('created', 'حوّل العميل المحتمل ' + displayName(lead) + ' إلى المتجر ' + business.name)
  if (lead.stage === C.WON) return
  const from = str(lead.stage)
  await x.tx(async () => { await x.save('crm_leads', lead, { stage: C.WON, status: C.CONVERTED, last_contact_at: lead.last_contact_at ?? stamp() }, { last_contact_at: 'datetime' }); await stage(x, lead, from, C.WON, business.name) })
  await x.log('status', 'نقل العميل المحتمل ' + displayName(lead) + ' إلى مرحلة ' + x.__(LABELS.won))
}
