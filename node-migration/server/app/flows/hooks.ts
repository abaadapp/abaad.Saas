/** أتمتةُ أحداث واتساب — ما يصلها من إشعارات Meta: تسليمُ رسالتها، وحالُ قوالبها. والمفتاحُ مغلقٌ لا تُسأل جداولُها: قد لا تكون رُكّبت */
import { stamp } from '../console/clock.js'
import { db } from '../t4/env.js'
import { rows } from '../website/base.js'
import { templateNotice } from './flows.js'

/** ما زالت الجداولُ موجودةً بعد إغلاق المفتاح: حالُ ما خرج قبله يُكتب */
let there = false
const ready = async (): Promise<boolean> => (there ||= (await db.query("select to_regclass('public.whatsapp_flow_runs') is not null as ok")).rows[0].ok)
const RANK: Record<string, number> = { sending: 0, sent: 1, delivered: 2, read: 3 }
/** ‎connection‎ معرّفُ الوصلة التي جاء عليها الإشعارُ الموقّع: لا يغيّر إشعارُ متجرٍ رسالةَ غيره */
export async function delivered(connection: number, wamid: string, status: string, code: string | null): Promise<void> {
  if (!wamid || !(await ready())) return
  const [r] = await rows('select id, status, business_id, recipient_phone from whatsapp_flow_runs where wamid = $1 and whatsapp_connection_id = $2', [wamid, connection]); if (!r) return
  const at = stamp()
  if (status === 'failed') {
    await db.query("update whatsapp_flow_runs set status = 'failed', reason = $2, updated_at = $3 where id = $1 and status in ('sending', 'sent')", [r.id, (code || 'provider_failed').slice(0, 60), at])
    if (code === '131050') await db.query("insert into whatsapp_optouts (business_id, phone, source, created_at) values ($1, $2, 'meta', $3) on conflict do nothing", [r.business_id, r.recipient_phone, at])
    return
  }
  if (!(status in RANK)) return
  // الإشعاراتُ تصل بغير ترتيب: لا تعود «قُرئت» إلى «سُلّمت»
  await db.query(`update whatsapp_flow_runs set status = case when $3 > (case status when 'sent' then 1 when 'delivered' then 2 when 'read' then 3 when 'sending' then 0 else 9 end) then $2 else status end,
    delivered_at = case when $3 >= 2 then coalesce(delivered_at, $4) else delivered_at end, read_at = case when $3 = 3 then coalesce(read_at, $4) else read_at end, updated_at = $4 where id = $1`, [r.id, status, RANK[status], at])
}
export async function templateChanged(waba: string, value: Record<string, any>, business: number | null): Promise<void> { if (await ready()) await templateNotice(waba, value, business) }
/** أأرسلنا إليه تسويقًا؟ — فمن يكتب «إيقاف» يُسمع كما يُسمع بعد حملة */
export const marketed = async (bid: number, phone: string, since: string): Promise<boolean> =>
  (await ready()) && (await rows("select 1 from whatsapp_flow_runs where business_id = $1 and recipient_phone = $2 and marketing and status in ('sent', 'delivered', 'read') and sent_at > $3 limit 1", [bid, phone, since])).length > 0
