/** أتمتةُ أحداث واتساب — ما يصلها من إشعارات Meta: تسليمُ رسالتها، وحالُ قوالبها. والمفتاحُ مغلقٌ لا تُسأل جداولُها: قد لا تكون رُكّبت */
import { stamp } from '../console/clock.js'
import { db } from '../t4/env.js'
import { rows } from '../website/base.js'
import { templateNotice, templatesRead } from './flows.js'
import { stopIfBroken } from './run.js'
import { approvedOn, wasNotRead, wasRead, wasTold } from './templates.js'

/** ما زالت الجداولُ موجودةً بعد إغلاق المفتاح: حالُ ما خرج قبله يُكتب */
let there = false
const ready = async (): Promise<boolean> => (there ||= (await db.query("select to_regclass('public.whatsapp_flow_runs') is not null as ok")).rows[0].ok)
const RANK: Record<string, number> = { sending: 0, sent: 1, delivered: 2, read: 3 }
/** ‎connection‎ معرّفُ الوصلة التي جاء عليها الإشعارُ الموقّع: لا يغيّر إشعارُ متجرٍ رسالةَ غيره */
async function writeStatus(connection: number, wamid: string, status: string, code: string | null): Promise<void> {
  const [r] = await rows('select id, status, business_id, recipient_phone from whatsapp_flow_runs where wamid = $1 and whatsapp_connection_id = $2', [wamid, connection]); if (!r) return
  const at = stamp()
  if (status === 'failed') {
    await db.query("update whatsapp_flow_runs set status = 'failed', reason = $2, updated_at = $3 where id = $1 and status in ('sending', 'sent')", [r.id, (code || 'provider_failed').slice(0, 60), at])
    const [f] = await rows("select f.* from whatsapp_flows f join whatsapp_flow_runs r on r.flow_id = f.id where r.id = $1 and f.status = 'published'", [r.id])
    if (f) await stopIfBroken({ q: rows }, f)
    if (code === '131050') await db.query("insert into whatsapp_optouts (business_id, phone, source, created_at) values ($1, $2, 'meta', $3) on conflict do nothing", [r.business_id, r.recipient_phone, at])
    return
  }
  if (!(status in RANK)) return
  // الإشعاراتُ تصل بغير ترتيب: لا تعود «قُرئت» إلى «سُلّمت»
  await db.query(`update whatsapp_flow_runs set status = case when $3 > (case status when 'sent' then 1 when 'delivered' then 2 when 'read' then 3 when 'sending' then 0 else 9 end) then $2 else status end,
    delivered_at = case when $3 >= 2 then coalesce(delivered_at, $4) else delivered_at end, read_at = case when $3 = 3 then coalesce(read_at, $4) else read_at end, updated_at = $4 where id = $1`, [r.id, status, RANK[status], at])
}
const heard = (what: string, e: unknown): void => void process.stderr.write(JSON.stringify({ level: 'error', at: stamp(), message: `whatsapp.flows.${what}: ${e instanceof Error ? e.message : e}` }) + '\n')
/** ما يتعطّل هنا يُسجَّل ولا يرتفع: الإشعارُ نفسُه يحمل رسائلَ الزبائن وحالَ ما أرسلته بقيّةُ واتساب */
async function safely<T>(what: string, work: () => Promise<T>, otherwise: T): Promise<T> {
  try { return (await ready()) ? await work() : otherwise } catch (e) { heard(what, e); return otherwise }
}
export const delivered = (connection: number, wamid: string, status: string, code: string | null): Promise<void> => (wamid ? safely('status', () => writeStatus(connection, wamid, status, code), undefined) : Promise.resolve())
export const templateChanged = (waba: string, value: Record<string, any>, business: number | null): Promise<void> => safely('template', () => templateNotice(waba, value, business), undefined)
/** أأرسلنا إليه تسويقًا؟ — فمن يكتب «إيقاف» يُسمع كما يُسمع بعد حملة */
export const marketed = async (bid: number, phone: string, since: string): Promise<boolean> =>
  safely('marketed', async () => (await rows("select 1 from whatsapp_flow_runs where business_id = $1 and recipient_phone = $2 and marketing and status in ('sent', 'delivered', 'read') and sent_at > $3 limit 1", [bid, phone, since])).length > 0, false)
const seconds = (): number => Math.floor(Date.now() / 1000)
const quietly = async (what: string, work: () => Promise<void>): Promise<void> => { try { await work() } catch (e) { heard(what, e) } }
type Mapped = (business: number | null, name: string, language: string, status: string) => Promise<void>
/** إشعارُ حالٍ عن قالبٍ من إشعارات النظام الجاهزة. ‎time‎ ثواني Meta في رأس الإشعار */
export const noticeTold = (waba: string, value: Record<string, any>, business: number | null, time: unknown, names: string[], mapped: Mapped): Promise<void> =>
  quietly('notice', () => wasTold(waba, value, business, Number(time) > 0 ? Number(time) : seconds(), names, mapped))
/** قراءةُ قوالب الحساب من Meta: متى بدأت، ثمّ ما جاءت به — أو أنّها لم تأتِ بشيء (‎null‎)، وذلك ليس رفضًا لقالب */
export const readStarts = seconds
export async function noticeRead(business: number | null, waba: string, list: Record<string, any>[] | null, names: string[], since: number): Promise<void> {
  await quietly('read', () => (list === null ? wasNotRead(business, waba) : wasRead(business, waba, list, names, since)))
  // القراءةُ نفسُها تحمل قوالبَ أتمتة المتجر: لا نداءَ آخر من أجلها
  if (list !== null && business !== null) await safely('read', () => templatesRead(business, waba, list, since), undefined)
}
/** أاعتُمد هذا القالبُ على حسابٍ آخر مربوطٍ لهذا المتجر؟ */
export const approvedElsewhere = approvedOn
