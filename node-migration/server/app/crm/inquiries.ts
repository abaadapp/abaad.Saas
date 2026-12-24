/** C5 — App\Support\CrmWebsiteInquiries: قراءةُ طلبات «تواصل معنا» من ملاحظاتها، وما لم يقرأه هذا الموظّفُ منها (الاستقبالُ والبريدُ عند C9) */
import { int, stamp, trim, type P, type Row } from '../platform_accounts/support/ctx.js'
const AUTHOR = 'الموقع الإلكتروني', HEADER = 'طلب تواصل من الموقع الإلكتروني', MESSAGE = 'الرسالة:', UNREAD_AFTER = 'crm_website_inquiries_unread_after_note_id'
const LABELS = { name: 'الاسم', business_name: 'اسم النشاط', phone: 'الهاتف', email: 'البريد', activity: 'نوع النشاط', locale: 'لغة الصفحة' } as const
type Field = keyof typeof LABELS
const FIELD = Object.fromEntries(Object.entries(LABELS).map(([k, v]) => [v, k])) as Record<string, Field>
/** بنيةُ الطلب كما كُتب: ملاحظةٌ باسم الموقع على غير شكله لا تُعدّ */
const SHAPE = HEADER + Object.values(LABELS).map((l) => `\n${l}: _%`).join('') + `\n${MESSAGE}\n_%`

async function latest(x: P, leads: number[]): Promise<Map<number, number>> {
  const after = int(await x.value('select value from settings where business_id is null and key = $1 limit 1', [UNREAD_AFTER]))
  const rows = await x.q('select lead_id, max(id) as latest from crm_notes where user_id is null and user_name = $1 and body like $2 and id > $3 and lead_id = any($4) group by lead_id', [AUTHOR, SHAPE, after, leads])
  return new Map(rows.map((r) => [Number(r.lead_id), Number(r.latest)]))
}
export async function unreadMap(x: P, leads: number[], userId: number): Promise<Map<number, boolean>> {
  if (!leads.length) return new Map()
  const last = await latest(x, leads), read = new Map((await x.q('select lead_id, last_read_note_id from crm_website_inquiry_reads where user_id = $1 and lead_id = any($2)', [userId, leads])).map((r) => [Number(r.lead_id), Number(r.last_read_note_id)]))
  return new Map(leads.map((id) => [id, last.has(id) && last.get(id)! > (read.get(id) ?? 0)]))
}
/** المؤشّرُ يتقدّم ولا يرجع: فتحان معًا لا يُعيدان الأقدم */
export async function markRead(x: P, leadId: number, userId: number): Promise<void> {
  const note = (await latest(x, [leadId])).get(leadId) ?? 0
  if (note === 0) return
  const at = stamp()
  await x.exec('insert into crm_website_inquiry_reads (user_id, lead_id, last_read_note_id, created_at, updated_at) values ($1, $2, $3, $4, $4) on conflict do nothing', [userId, leadId, note, at])
  await x.exec('update crm_website_inquiry_reads set last_read_note_id = $3, updated_at = $4 where user_id = $1 and lead_id = $2 and last_read_note_id < $3', [userId, leadId, note, at])
}
export function parse(x: P, body: string): Row | null {
  const lines = body.replace(/\r\n|\r/g, '\n').split('\n')
  if (trim(lines[0]) !== HEADER) return null
  const found: Record<Field, string | null> = { name: null, business_name: null, phone: null, email: null, activity: null, locale: null }
  let message: string | null = null
  for (let i = 1; i < lines.length; i++) {
    if (trim(lines[i]) === MESSAGE) { message = trim(lines.slice(i + 1).join('\n')); break }
    const at = lines[i].indexOf(': ')
    if (at < 0) continue
    const field = FIELD[trim(lines[i].slice(0, at))], value = trim(lines[i].slice(at + 2))
    if (field && found[field] === null && value !== '') found[field] = value
  }
  for (const f of ['activity', 'locale'] as const) if (found[f] !== null) found[f] = x.__(found[f]!)
  return { name: found.name, businessName: found.business_name, phone: found.phone, email: found.email, activity: found.activity, locale: found.locale, message: message === '' ? null : message }
}
export async function forLead(x: P, leadId: number): Promise<Row[]> {
  const notes = await x.q('select id, body, created_at from crm_notes where lead_id = $1 and user_id is null and user_name = $2 order by created_at desc, id desc limit 50', [leadId, AUTHOR])
  return notes.flatMap((n) => { const f = parse(x, String(n.body)); return f ? [{ id: n.id, ...f, receivedAt: n.created_at?.slice(0, 16) ?? null }] : [] })
}
