/**
 * C5 — App\Support\CrmLeads: كلُّ ما يُكتب في دفتر المبيعات. المتحكّماتُ (وC14 لتحويل المحادثة) تنادي ولا تكتب العمودَ بيدها.
 * على سياق C12 ‏(P). المرحلةُ وتاريخُها في معاملةٍ واحدة، وسطورُ السجلّ بعدها، كما في Laravel.
 */
import { whatsappPhone } from '../core/validation/custom_rules.js'
import { attempt, mbSub, NotFound, stamp, str, trim, truthy, type P, type Row, type User } from '../platform_accounts/support/ctx.js'
import { displayName } from '../platform_accounts/support/crm.js'
import { C12 } from '../t12/shared.js'
export { displayName }

export const CRM = C12.crm as Record<'stages' | 'boardStages' | 'sources' | 'statuses' | 'lostReasons' | 'taskPriorities' | 'taskStatuses', string[]> & Record<'stageLabel' | 'stageTone' | 'sourceLabel' | 'statusLabel' | 'lostReasonLabel' | 'taskPriorityLabel' | 'taskStatusLabel', Record<string, string>>
export const ACTIVE = 'active', WON = 'won', LOST = 'lost'
type Labels = 'stageLabel' | 'sourceLabel' | 'statusLabel' | 'lostReasonLabel' | 'taskPriorityLabel' | 'taskStatusLabel'
export const label = (x: P, kind: Labels, v: any): string => x.__(CRM[kind][str(v)] ?? str(v))
/** InvalidArgumentException: من يعرضها للمستخدم يحوّلها رسالةَ تحقّق، وما سواها 500 */
export class InvalidArgument extends Error {}
/** User::usesCrm */
export const usesCrm = (u: { role?: string } | null): boolean => u?.role === 'super_admin' || u?.role === 'platform_sales'

const byPhone = (x: P, phone: string) => x.one('select * from crm_leads where phone = $1 limit 1', [phone])
const event = (x: P, lead: Row, from: string | null, to: string, actor: { id: any; name: string } | null, reason: string | null) =>
  x.insert('crm_stage_events', { lead_id: lead.id, from_stage: from, to_stage: to, user_id: actor?.id ?? null, user_name: actor?.name ?? x.__('النظام'), reason: truthy(reason) ? mbSub(reason!, 300) : null, created_at: stamp() }, false)

export async function findOrCreateByPhone(x: P, rawPhone: string, source = 'manual', name: string | null = null, extra: Row = {}): Promise<{ lead: Row; created: boolean }> {
  const phone = whatsappPhone(rawPhone)
  if (phone === null) throw new InvalidArgument('رقمٌ لا يصلح للتطبيع: ' + rawPhone)
  const existing = await byPhone(x, phone)
  if (existing) return { lead: existing, created: false }
  const lead = await attempt(x, () =>
    x.create('crm_leads', {
      phone, phone_raw: mbSub(trim(rawPhone), 40), name: truthy(name) ? mbSub(trim(name), 150) : null, source: CRM.sources.includes(source) ? source : 'manual',
      status: ACTIVE, stage: 'new', first_contact_at: stamp(), last_contact_at: stamp(), ...extra,
    })
  )
  if (!lead) {
    const other = await byPhone(x, phone)
    if (!other) throw new NotFound('crm_leads')
    return { lead: other, created: false }
  }
  await event(x, lead, null, 'new', x.user, null)
  await x.log('created', 'أضاف عميلًا محتملًا ' + displayName(lead))
  return { lead, created: true }
}

export async function moveStage(x: P, lead: Row, stage: string, actor: User, reason: string | null = null): Promise<void> {
  if (!CRM.stages.includes(stage)) throw new InvalidArgument('مرحلةٌ لا يعرفها المسار: ' + stage)
  if (lead.stage === stage) return
  const from = str(lead.stage)
  await x.tx(async () => {
    await x.save('crm_leads', lead, { stage, status: stage === WON ? 'converted' : stage === LOST ? 'lost' : ACTIVE, last_contact_at: lead.last_contact_at ?? stamp() }, { last_contact_at: 'datetime' })
    await event(x, lead, from, stage, actor, reason)
  })
  await x.log('status', 'نقل العميل المحتمل ' + displayName(lead) + ' إلى مرحلة ' + label(x, 'stageLabel', stage))
}
export async function lose(x: P, lead: Row, reason: string, note: string | null, actor: User): Promise<void> {
  if (!CRM.lostReasons.includes(reason)) throw new InvalidArgument('سببٌ لا تعرفه القائمة: ' + reason)
  await x.save('crm_leads', lead, { lost_reason: reason, lost_note: truthy(note) ? mbSub(note!, 300) : null })
  await moveStage(x, lead, LOST, actor, label(x, 'lostReasonLabel', reason))
}
export async function reopen(x: P, lead: Row, actor: User): Promise<void> {
  await x.save('crm_leads', lead, { lost_reason: null, lost_note: null })
  await moveStage(x, lead, 'contacted', actor, x.__('أُعيد فتحه'))
}
export async function assign(x: P, lead: Row, assignee: Row | null, actor: User): Promise<void> {
  if (assignee && !usesCrm(assignee)) throw new InvalidArgument('لا يُسنَد عميلٌ محتمَل إلا إلى موظّف منصّة.')
  await x.save('crm_leads', lead, { assigned_to: assignee?.id ?? null, assigned_by: assignee ? actor.id : null, assigned_at: assignee ? stamp() : null }, { assigned_at: 'datetime' })
  await x.log('updated', assignee ? 'أسند العميل المحتمل ' + displayName(lead) + ' إلى ' + assignee.name : 'ألغى إسناد العميل المحتمل ' + displayName(lead))
}
export async function note(x: P, lead: Row, author: User, body: string): Promise<Row> {
  const row = await x.create('crm_notes', { lead_id: lead.id, user_id: author.id, user_name: author.name, body: mbSub(trim(body), 5000) })
  await x.save('crm_leads', lead, { notes_summary: mbSub(row.body, 300) })
  await x.log('updated', 'كتب ملاحظة على العميل المحتمل ' + displayName(lead))
  return row
}
/** ربطٌ بمتجرٍ قائم، ولا يُنشأ متجرٌ من هنا */
export async function convert(x: P, lead: Row, business: Row, actor: User): Promise<void> {
  const taken = await x.one('select * from crm_leads where converted_business_id = $1 and id <> $2 limit 1', [business.id, lead.id])
  if (taken) throw new InvalidArgument('هذا المتجر مرتبطٌ بعميلٍ محتمَلٍ آخر: ' + displayName(taken))
  await x.save('crm_leads', lead, { converted_business_id: business.id, converted_at: stamp() }, { converted_at: 'datetime' })
  await x.log('created', 'حوّل العميل المحتمل ' + displayName(lead) + ' إلى المتجر ' + business.name)
  await moveStage(x, lead, WON, actor, business.name)
}
/** أهو تاجرٌ عندنا؟ يُقال في الشاشة ولا يُكتب، ولا يُقال إلّا إن كان واحدًا بعينه */
export async function existingMerchant(x: P, lead: Row): Promise<Row | null> {
  const users = await x.q('select u.name, u.phone, u.business_id, b.name as business_name from users u left join businesses b on b.id = u.business_id where u.business_id is not null and u.phone is not null and u.deleted_at is null')
  const matches = users.filter((u) => whatsappPhone(u.phone) === lead.phone)
  return matches.length === 1 ? matches[0] : null
}
