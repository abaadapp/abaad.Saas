/**
 * ما قالته Meta عن قوالب المتجر، لغةً لغة: الحالُ والسببُ ووقتُ آخر قراءةٍ وآخر إشعار. يكتبها الإشعارُ (message_template_status_update) والقراءةُ الدوريّة،
 * ولا يقرؤها الإرسال: هو يسأل ‎whatsapp_template_mappings‎ و‎whatsapp_flows.templates‎ كما كان.
 * ‎null‎ صاحبُها أبعاد (الرقمُ المشترك). في جدول الإعدادات لا في جدولٍ جديد: صفٌّ لكلّ متجر، ومفتاحُه داخله حسابُ واتساب.
 */
import { stamp } from '../console/clock.js'
import { rows, transaction } from '../website/base.js'
import type { Row } from './engine.js'

export type Said = { status: string; category: string | null; reason: string | null; note: string | null; at: number }
/** ‎read_at‎ آخرُ قراءةٍ نجحت، و‎failed_at‎ آخرُ قراءةٍ لم تنجح بعدها، و‎heard_at‎ آخرُ إشعارٍ من Meta */
export type Account = { read_at: string | null; failed_at: string | null; heard_at: string | null; said: Record<string, Said> }
const KEY = 'whatsapp_template_states', ACCOUNTS = 4
export const fresh = (): Account => ({ read_at: null, failed_at: null, heard_at: null, said: {} })
/** أحداثٌ في الإشعار ليست حالًا: القالبُ يبقى يُرسل (تحذيرٌ، أو لا يُعدَّل، أو بلغ الحسابُ عددَه) */
const NOT_A_STATE = ['', 'FLAGGED', 'LOCKED', 'LIMIT_EXCEEDED']
/** الحالُ التي يعنيها ما قالته Meta، أو ‎null‎ إن لم تغيّر حالًا */
export const stateOf = (event: unknown): string | null => { const s = String(event ?? '').toUpperCase(); return NOT_A_STATE.includes(s) ? null : ['REINSTATED', 'UNARCHIVED'].includes(s) ? 'APPROVED' : s.slice(0, 20) }
const words = (v: unknown, max: number): string | null => { const s = typeof v === 'string' ? v.trim() : ''; return s === '' || s.toUpperCase() === 'NONE' ? null : s.slice(0, max) }
/** السببُ وشرحُه كما وردا؛ الشرحُ يأتي في الإشعار وحده */
export const whyOf = (value: Row): { reason: string | null; note: string | null } => ({ reason: words(value.reason ?? value.rejected_reason, 60), note: words([value.rejection_info?.reason, value.rejection_info?.recommendation].filter(Boolean).join(' ') || value.other_info?.description, 400) })
export const keyOf = (name: string, language: string): string => `${name}|${language.replace('-', '_')}`

const parse = (v: unknown): Record<string, Account> => { try { const x = JSON.parse(String(v ?? '')); return x !== null && typeof x === 'object' && !Array.isArray(x) ? x : {} } catch { return {} } }
const SELECT = 'select id, value from settings where key = $1 and business_id is not distinct from $2::bigint order by id desc limit 1'
export const accounts = async (bid: number | null): Promise<Record<string, Account>> => parse((await rows(SELECT, [KEY, bid]))[0]?.value)
/** إشعاران للّغتين يصلان معًا: يُكتبان واحدًا بعد واحد */
async function amend(bid: number | null, waba: string, change: (a: Account) => void): Promise<void> {
  if (waba === '') return
  await transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(hashtextextended('whatsapp-templates:' || coalesce($1::text, 'abaad'), 0))", [bid])
    const [row] = await rows(SELECT, [KEY, bid], tx), all = parse(row?.value), { [waba]: mine, ...others } = all, account = { ...fresh(), ...mine }
    change(account)
    const value = JSON.stringify(Object.fromEntries([[waba, account], ...Object.entries(others)].slice(0, ACCOUNTS))), at = stamp()
    if (row) await tx.query('update settings set value = $2, updated_at = $3 where id = $1', [row.id, value, at])
    else await tx.query('insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, $4, $4)', [bid, KEY, value, at])
  })
}

/**
 * قراءةٌ كاملةٌ لحساب: ما فيها هو الحال، وما غاب عنها ليس عند Meta. و‎since‎ ثواني بدئها: إشعارٌ وصل أثناءها أحدثُ منها.
 * ‎names‎ قوالبُ إشعارات النظام (`WhatsAppTemplates.names`): قوالبُ الأتمتة والحملات تحفظ حالَها في صفوفها.
 */
export const wasRead = (bid: number | null, waba: string, list: Row[], names: string[], since: number): Promise<void> => amend(bid, waba, (a) => {
  const said: Record<string, Said> = {}
  for (const t of list) { const name = String(t.name ?? ''), status = String(t.status ?? '').toUpperCase().slice(0, 20); if (names.includes(name) && status) said[keyOf(name, String(t.language ?? ''))] = { status, category: words(t.category, 20), ...whyOf(t), at: since - 1 } }
  for (const [k, v] of Object.entries(a.said)) {
    if (v.at >= since) said[k] = v
    // القراءةُ تحمل رمزَ السبب وحده: شرحُه من الإشعار يبقى ما دامت الحالُ والسببُ هما هما
    else if (said[k] && said[k].status === v.status && (said[k].reason ?? v.reason) === v.reason) said[k] = { ...said[k], reason: v.reason, note: v.note }
  }
  a.said = said; a.read_at = stamp(); a.failed_at = null
})
/** لم تُجب Meta: يُكتب أنّها لم تُقرأ، ولا يُمسّ حالُ قالب */
export const wasNotRead = (bid: number | null, waba: string): Promise<void> => amend(bid, waba, (a) => { a.failed_at = stamp() })

export async function approvedOn(bid: number, notOn: string, name: string): Promise<boolean> {
  const all = await accounts(bid), linked = await rows("select waba_id from whatsapp_connections where business_id = $1 and owner_type = 'business' and status <> 'inactive' and waba_id <> $2", [bid, notOn])
  return linked.some((c) => Object.entries(all[c.waba_id]?.said ?? {}).some(([k, v]) => k.startsWith(name + '|') && v.status === 'APPROVED'))
}
/** لمن هذا الحساب؟ ‎pinned‎ حين يأتي الإشعارُ من تطبيق تاجرٍ بعينه: لا يمسّ غيرَه */
const owners = async (waba: string, pinned: number | null): Promise<(number | null)[]> =>
  (await rows("select distinct owner_type, business_id from whatsapp_connections where waba_id = $1 and status <> 'inactive' and ($2::bigint is null or business_id = $2) and (business_id is not null or owner_type = 'platform')", [waba, pinned])).map((r) => (r.business_id === null ? null : Number(r.business_id)))
/**
 * إشعارُ حالٍ عن قالبٍ من إشعارات النظام. ‎at‎ ثواني Meta: إشعارٌ أعادت إرسالَه بعد ما هو أحدثُ منه لا يُرجع الحالَ إلى الوراء.
 * ‎mapped‎ يحدّث الصفَّ الذي يسأله الإرسال، لمن رقمُ إشعاراته على هذا الحساب.
 */
export async function wasTold(waba: string, value: Row, pinned: number | null, at: number, names: string[], mapped: (bid: number | null, name: string, language: string, status: string) => Promise<void>): Promise<void> {
  const name = String(value.message_template_name ?? ''), language = String(value.message_template_language ?? '').replace('-', '_'), status = stateOf(value.event)
  if (waba === '' || language === '' || !names.includes(name)) return
  for (const bid of await owners(waba, pinned)) {
    let newer = false
    await amend(bid, waba, (a) => {
      a.heard_at = stamp()
      const was = a.said[keyOf(name, language)]
      if (!status || (was && was.at > at)) return
      newer = true
      a.said[keyOf(name, language)] = { status, category: words(value.message_template_category, 20) ?? was?.category ?? null, ...whyOf(value), at }
    })
    if (newer) await mapped(bid, name, language, status!)
  }
}
