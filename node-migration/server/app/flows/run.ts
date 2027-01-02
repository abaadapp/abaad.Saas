/**
 * أتمتةُ أحداث واتساب — الدورةُ كلَّ دقيقة: ما حدث يُكتب سطرًا في السجلّ، ثمّ يخرج ما حلّ وقتُه.
 *
 * مرّةً واحدةً لا أكثر: المفتاحُ الفريد (الأتمتة، الحدث) يمنع سطرَين، والمطالبةُ بالسطر قبل النداء تمنع إرسالين. وما انقطع بعد المطالبة
 * لا يُعاد: لا نعرف أوصل أم لا، وتكرارُ الرسالة أسوأُ من نقصها.
 */
import { randomUUID } from 'node:crypto'
import { type Ctx } from '../console/ctx.js'
import { day, now, parse, stamp } from '../console/clock.js'
import { TRIAL_OVER } from '../settings/open_trial.js'
import { type Condition, EVENTS, type Lang } from './catalog.js'
import { DETECT, type Found, LOOKBACK_MINUTES, moved, type Timing } from './detect.js'
import { type Engine, type Line, type Row, withEngine } from './engine.js'
import { compile, fill, fingerprint, META_LANGUAGE, type Values, wordsOf } from './text.js'
import { type Custom, marketingAlways, SOURCES } from './sources.js'
import { dated, holds, watched } from './watch.js'

const RUN_SECONDS = 45, PER_RUN = 150, PER_SHOP = 40, STUCK_MINUTES = 10, TRIES = 3, MANY_FAILURES = 10
/** نافذةُ الخدمة 24 ساعة، وتُترك دقائقُ فلا يصل النداءُ بعد انغلاقها */
const WINDOW_MINUTES = 24 * 60 - 5
const OPTED_OUT_AT_META = '131050'
const DEAD_SHOP = ['معطل', 'منتهي', 'بانتظار السداد']
const NO_NAME: Record<Lang, string> = { ar: 'عميلنا العزيز', en: 'dear customer' }
/** الإشعارُ الجاهزُ الذي يقول الشيءَ نفسَه: إن خرج فلا يُراسَل العميلُ مرّتين */
const READY_NOTICE: Record<string, string> = { 'جديد': 'order_received', 'مؤكّد': 'order_confirmed', 'جاهز': 'order_ready', 'خرج للتوصيل': 'order_out_for_delivery', 'تم التسليم': 'order_delivered' }

const json = (v: any): any => (typeof v === 'string' ? JSON.parse(v) : (v ?? {}))
export const readFlow = (f: Row): Row => ({ ...f, conditions: json(f.conditions), timing: json(f.timing), templates: json(f.templates) })
export const templateState = (f: Row, lang: Lang, line: Line | null): Row | null => {
  const t = f.templates?.[lang], body = lang === 'en' ? f.body_en : f.body_ar
  return t && body && t.hash === fingerprint(body, f.purpose) && (!line || t.waba === line.waba) ? t : null
}

// ── الشروط ──
export function passes(c: Row, f: Pick<Found, 'test' | 'language'>): boolean {
  const rules: Record<Exclude<Condition, 'threshold'>, () => boolean> = {
    statuses: () => c.statuses.includes(f.test.status),
    branches: () => c.branches.includes(Number(f.test.branch_id ?? 0)),
    fulfillment: () => f.test.fulfillment === c.fulfillment,
    payment: () => f.test.paid === (c.payment === 'paid'),
    min_total: () => (f.test.total ?? 0) >= c.min_total,
    max_total: () => (f.test.total ?? 0) <= c.max_total,
    language: () => (f.language === 'en' ? 'en' : 'ar') === c.language,
  }
  return Object.entries(rules).every(([k, ok]) => c[k] === undefined || c[k] === null || ok()) && (c.threshold === undefined || f.test.points === undefined || f.test.points >= c.threshold)
}

// ── ما حدث ──
async function write(x: Ctx, e: Engine, f: Row, found: Found): Promise<number> {
  // إلى أرقامٍ كتبها صاحبُ المتجر: سطرٌ لكلّ رقم، فلا يمنع تعذّرُ أحدها غيرَه
  if (f.event === 'custom' && f.conditions.to === 'numbers') { let n = 0; for (const phone of f.conditions.numbers as string[]) n += await one(x, e, f, { ...found, key: `${found.key}>${phone}`, phone, customer_id: null, language: f.body_ar ? 'ar' : 'en' }); return n }
  return one(x, e, f, found)
}
/** ما تقوله الرسالةُ من حقول السجلّ وحدَه: لا يُنسخ في السجلّ راتبٌ ولا تكلفةٌ لم تُكتب فيها */
const said = (f: Row, found: Found): Found['values'] => {
  if (f.event !== 'custom') return found.values
  const w = wordsOf(f.event, f.conditions), used = new Set([f.body_ar, f.body_en].flatMap((b) => (b ? compile(b, w).variables : [])))
  return Object.fromEntries(Object.entries(found.values).filter(([k]) => used.has(k)))
}
async function one(x: Ctx, e: Engine, f: Row, found: Found): Promise<number> {
  const at = stamp(), phone = e.phone(found.phone), timing = f.timing as Timing
  const due = timing.delay_minutes ? stamp(parse(found.at).plus({ minutes: timing.delay_minutes })) : at
  const { count } = await x.exec(`insert into whatsapp_flow_runs (business_id, flow_id, flow_name, event, source_key, customer_id, recipient_phone, language, label, facts, status, reason, marketing, due_at, created_at, updated_at)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15) on conflict (flow_id, source_key) do nothing`,
  [f.business_id, f.id, f.name, f.event, found.key.slice(0, 120), found.customer_id, phone, found.language === 'en' ? 'en' : 'ar', found.label?.slice(0, 80) ?? null,
    JSON.stringify({ ref: found.ref, id: found.id, name: found.name, values: said(f, found), expect: found.expect ?? {} }), phone ? 'waiting' : 'skipped', phone ? null : 'no_recipient', f.purpose === 'marketing', due, at])
  return count
}
/** الأقدمُ أوّلًا: القاعدةُ لا تضمن ترتيبًا لم يُطلب، والرسائلُ تخرج كما وقعت أحداثُها */
const inOrder = (all: Found[]): Found[] => all.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id - b.id))
async function detect(x: Ctx, e: Engine, bid: number, flows: Row[]): Promise<number> {
  let n = 0
  const at = now(), low = stamp(at.minus({ minutes: LOOKBACK_MINUTES })), from = (f: Row) => (f.published_at > low ? f.published_at : low)
  const board = flows.filter((f) => f.event === 'board_status')
  if (board.length) await x.tx(async () => {
    const { found, mark } = await moved(x, bid, at)
    for (const f of board) for (const one of inOrder(found)) if (one.at >= from(f) && passes(f.conditions, one)) n += await write(x, e, f, one)
    await mark()
  })
  for (const f of flows) {
    if (f.event === 'board_status') continue
    if (f.event === 'custom') { try { n += await custom(x, e, Number(f.id), at, low) } catch (err) { x.report(err, { flow: f.id }) } continue }
    // أحداثُ الساعة المختارة تُقرأ مرّةً في يومها لا كلَّ دقيقةٍ من ساعتها
    const daily = EVENTS[f.event].clock === 'daily'
    if (daily && (at.hour !== (f.timing.hour ?? 10) || (await x.one("select 1 from whatsapp_flow_marks where business_id = $1 and kind = 'daily' and subject_id = $2 and value = $3", [bid, f.id, day(at)])))) continue
    try {
      for (const one of inOrder(await DETECT[f.event](x, { bid, from: from(f), now: at, timing: f.timing, threshold: Number(f.conditions.threshold ?? 0) }))) if (passes(f.event === 'points_reached' ? { ...f.conditions, threshold: undefined } : f.conditions, one)) n += await write(x, e, f, one)
      if (daily) await x.q("insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) values ($1, 'daily', $2, $3, $4) on conflict (business_id, kind, subject_id) do update set value = excluded.value, updated_at = excluded.updated_at", [bid, f.id, day(at), stamp(at)])
    } catch (err) { x.report(err, { flow: f.id }) }
  }
  return n
}

/**
 * ما اختاره التاجرُ بنفسه. وما وُجد وعلامتُه يُكتبان معًا أو لا شيء. والأتمتةُ تُقرأ من جديدٍ وصفُّها مقفل: من عدّلها في أثناء الدورة
 * كتب خطَّ بدايةٍ جديدًا، والشرطُ القديمُ على علاماتٍ جديدةٍ يراسل الناسَ عن قديم.
 */
const custom = (x: Ctx, e: Engine, id: number, at: ReturnType<typeof now>, low: string): Promise<number> => x.tx(async () => {
  const row = await x.one("select * from whatsapp_flows where id = $1 and status = 'published' and event = 'custom' for update", [id]); if (!row) return 0
  const f = readFlow(row), c = f.conditions as Custom, from = f.published_at > low ? f.published_at : low, dates = c.trigger === 'date', due = stamp(at.set({ minute: 0, second: 0, millisecond: 0 }))
  if (dates && (at.hour !== (f.timing.hour ?? 10) || (await x.one("select 1 from whatsapp_flow_marks where business_id = $1 and kind = 'daily' and subject_id = $2 and value = $3", [f.business_id, id, day(at)])))) return 0
  const { found, burst } = !dates ? await watched(x, f, c, at, from) : due >= from ? await dated(x, f, c, at, due) : { found: [], burst: false }
  if (dates) await x.q("insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) values ($1, 'daily', $2, $3, $4) on conflict (business_id, kind, subject_id) do update set value = excluded.value, updated_at = excluded.updated_at", [f.business_id, id, day(at), stamp(at)])
  // تعديلٌ جماعيّ أو استيراد: لا تخرج مئاتُ الرسائل على حساب التاجر من ضغطةٍ واحدة. تقف ويُقال له
  if (burst) { await x.q("update whatsapp_flows set status = 'paused', stop_reason = 'too_many', updated_at = $2 where id = $1", [id, stamp()]); return 0 }
  let n = 0; for (const one of inOrder(found)) n += await write(x, e, f, one)
  return n
})

// ── ما يخرج ──
/** أما زال ما كُتب عنه قائمًا؟ — طلبٌ أُلغي، أو تحرّك قبل أن يحلّ وقتُ رسالته، أو فاتورةٌ سُدّدت */
async function stands(x: Ctx, e: Engine, r: Row, f: Row): Promise<string | null> {
  const { ref, id, expect } = r.facts, bid = r.business_id, one = (sql: string) => x.one(sql, [id, bid])
  if (r.customer_id && !(await x.one('select 1 from customers where id = $1 and business_id = $2 and deleted_at is null', [r.customer_id, bid]))) return 'customer_gone'
  if (ref === 'custom') return (await holds(x, r, f.conditions as Custom)) ? null : 'moved_on'
  if (ref === 'order' || ref === 'prep') {
    const o = await one(ref === 'order' ? 'select status, scheduled_for from orders where id = $1 and business_id = $2' : "select case when i.status = 'صادرة' then p.status else 'ملغي' end as status, p.scheduled_for from customer_invoice_preparations p join customer_invoices i on i.id = p.customer_invoice_id where p.id = $1 and p.business_id = $2")
    if (!o || (o.status === 'ملغي' && expect.status !== 'ملغي')) return 'cancelled'
    if (expect.status !== undefined && o.status !== expect.status) return 'moved_on'
    if (expect.scheduled_for !== undefined && (o.scheduled_for !== expect.scheduled_for || ['تم التسليم', 'تم الاستلام', 'مكتمل'].includes(o.status))) return 'moved_on'
  }
  if (ref === 'invoice') {
    if (!(await one("select 1 from customer_invoices where id = $1 and business_id = $2 and status = 'صادرة'"))) return 'cancelled'
    if (expect.owes && (await e.owed(bid, id)) <= 0) return 'already_paid'
  }
  if (ref === 'link' && !(await x.one("select 1 from customer_payment_links where id = $1 and business_id = $2 and status = 'pending' and (expires_at is null or expires_at > $3)", [id, bid, stamp()]))) return 'link_closed'
  if (ref === 'payment' && !(await one('select 1 from customer_payments where id = $1 and business_id = $2 and cancelled_at is null'))) return 'cancelled'
  if (ref === 'away' && (await x.one("select 1 from orders where customer_id = $1 and business_id = $2 and id > $3 and status <> 'ملغي' and not is_held limit 1", [id, bid, expect.last_order]))) return 'bought_again'
  return null
}
/** «اختر بنفسك» إلى العميل عن حدثٍ له إشعارٌ جاهز: طلبٌ جديد أو حالتُه، وفاتورةٌ صدرت، ودفعةٌ سُجّلت. وما عداه (إجماليٌّ تجاوز حدًّا) خبرٌ آخر */
async function noticeOf(x: Ctx, r: Row, c: Custom): Promise<Row | null> {
  const n = SOURCES[c.source].notice, id = r.facts.id
  if (!n || c.to !== 'person' || !(c.trigger === 'created' || c.field === n.field || (c.trigger === 'becomes' && c.rules.some((q) => q.field === n.field)))) return null
  if (n.ref !== 'order') return { ...r, event: n.ref === 'invoice' ? 'invoice_issued' : 'payment_received', facts: { ref: n.ref, id, expect: {} } }
  const o = await x.one('select status from orders where id = $1 and business_id = $2', [id, r.business_id])
  return o && { ...r, event: 'board_status', facts: { ref: 'order', id, expect: { status: o.status } } }
}
/** أخرج الإشعارُ الجاهزُ عن الشيء نفسه؟ */
async function told(x: Ctx, r: Row, f: Row): Promise<boolean> {
  if (r.facts.ref === 'custom') { const same = await noticeOf(x, r, f.conditions as Custom); return same !== null && told(x, same, f) }
  const { ref, id, expect } = r.facts, out = "status in ('queued', 'sent', 'delivered', 'read')"
  const event = r.event === 'website_order' ? 'order_received' : r.event === 'board_status' ? READY_NOTICE[expect.status] : undefined
  if (event && ref === 'order') return (await x.one(`select 1 from whatsapp_messages where business_id = $1 and order_id = $2 and event_type = $3 and ${out} limit 1`, [r.business_id, id, event])) !== null
  if (event && ref === 'prep') return (await x.one(`select 1 from whatsapp_messages m join customer_invoice_preparations p on p.customer_invoice_id = m.customer_invoice_id where m.business_id = $1 and p.id = $2 and m.event_type = $3 and m.${out} limit 1`, [r.business_id, id, event])) !== null
  if (ref === 'invoice') return (await x.one(`select 1 from whatsapp_messages where business_id = $1 and customer_invoice_id = $2 and event_type = $3 and ${out} and created_at >= $4 limit 1`, [r.business_id, id, r.event === 'invoice_issued' ? 'invoice_send' : r.event, stamp(now().startOf('day'))])) !== null
  // طلبُ المحادثة يرسل رابطَه وتأكيدَ دفعه بنفسه
  const chat = 'select 1 from whatsapp_order_sessions s join customer_payment_links l on l.id = s.payment_link_id where s.business_id = $1 and l.business_id = $1 and'
  if (ref === 'link') return (await x.one(`${chat} l.id = $2 limit 1`, [r.business_id, id])) !== null
  if (ref === 'payment' && (await x.one(`${chat} l.customer_payment_id = $2 limit 1`, [r.business_id, id]))) return true
  if (ref === 'payment') return (await x.one(`select 1 from whatsapp_messages m join customer_payment_links l on l.id = (m.metadata->>'payment_link_id')::bigint where m.business_id = $1 and l.business_id = $1 and l.customer_payment_id = $2 and m.event_type = 'invoice_paid' and m.${out} limit 1`, [r.business_id, id])) !== null
  return false
}
async function valuesOf(e: Engine, business: any, r: Row, body: string, lang: Lang, f: Row): Promise<Values> {
  const { ref, id, name, values } = r.facts, out: Values = {}
  for (const key of new Set(compile(body, wordsOf(f.event, f.conditions)).variables)) {
    const raw = values[key], field = ref === 'custom' ? SOURCES[f.conditions.source].fields[key] : undefined
    if (field) {
      out[key] = raw === null || raw === undefined || raw === '' ? '' : field.kind === 'money' ? await e.money(business, raw, lang) : field.kind === 'bool' ? e.word(raw ? 'نعم' : 'لا', lang)
        : field.kind === 'choice' ? e.word(field.choices![raw] ?? String(raw), lang) : field.kind === 'branch' ? e.word(String(raw), lang) : field.kind === 'number' ? String(Number(raw)) : field.kind === 'datetime' ? String(raw).slice(0, 16) : String(raw)
      continue
    }
    if (key === 'name') out[key] = String(name ?? '').trim() || NO_NAME[lang]
    else if (key === 'store') out[key] = e.storeName(business, lang)
    else if (key === 'store_link') out[key] = (await e.storeLink(business)) ?? ''
    else if (key === 'order_link') out[key] = (ref === 'order' ? await e.paper(r.business_id, 'Order', id) : null) ?? ''
    else if (key === 'invoice_link') out[key] = (ref === 'invoice' ? await e.paper(r.business_id, 'CustomerInvoice', id) : null) ?? ''
    else if (key === 'due_amount') out[key] = await e.money(business, await e.owed(r.business_id, id), lang)
    else if (key === 'total' || key === 'amount') out[key] = await e.money(business, raw, lang)
    else if (key === 'status' || key === 'branch') out[key] = raw ? e.word(String(raw), lang) : ''
    else out[key] = raw === null || raw === undefined ? '' : String(raw)
  }
  return out
}
const windowOpen = async (x: Ctx, bid: number, line: Line, phone: string): Promise<boolean> =>
  (await x.one('select 1 from whatsapp_inbound_messages where business_id = $1 and whatsapp_connection_id = $2 and from_phone = $3 and received_at > $4 limit 1', [bid, line.id, phone, stamp(now().minus({ minutes: WINDOW_MINUTES }))])) !== null

type Shop = { business: any; senders: Map<string, { line: Line | null; why: string | null; free?: boolean }> }
async function send(x: Ctx, e: Engine, shop: Shop, f: Row | null, r: Row): Promise<'sent' | 'no' | 'later'> {
  const end = async (status: 'skipped' | 'failed', reason: string, more: Row = {}): Promise<'no'> => { await save(x, r.id, { status, reason: reason.slice(0, 60), ...more }); return 'no' }
  if (!f || f.status !== 'published' || f.event !== r.event || r.created_at < f.published_at) return end('skipped', 'flow_stopped')
  // المفتاحُ أُغلق ثمّ فُتح، أو توقّف المجدول: ما فات وقتُه بساعةٍ لا يخرج متأخّرًا
  if (r.due_at < stamp(now().minus({ minutes: LOOKBACK_MINUTES }))) return end('skipped', 'too_late')
  const phone = r.recipient_phone as string, gone = (await stands(x, e, r, f)) ?? ((await told(x, r, f)) ? 'already_notified' : null)
  if (gone) return end('skipped', gone)

  if (!shop.senders.has(f.line ?? '')) shop.senders.set(f.line ?? '', await e.sender(shop.business, f.line))
  const { line, why, free: replies } = shop.senders.get(f.line ?? '')!
  if (!line || (why && !replies)) return end('skipped', why ?? 'no_connection')

  const wanted: Lang = r.language === 'en' ? 'en' : 'ar', lang: Lang = wanted === 'en' ? (f.body_en ? 'en' : 'ar') : f.body_ar ? 'ar' : 'en', body = (lang === 'en' ? f.body_en : f.body_ar) as string
  const tpl = templateState(f, lang, line)
  // ما صنّفته Meta تسويقًا يُعامَل تسويقًا، ولو كتبه التاجرُ خدمة
  // والنصُّ الحرُّ ليس قالبًا: يُسأل عن النافذة أوّلًا
  const free = f.purpose !== 'marketing' && (await windowOpen(x, r.business_id, line, phone)), marketing = f.purpose === 'marketing' || (!free && tpl?.category === 'MARKETING')
  if (why && !free) return end('skipped', why)
  if (marketing && (await e.optedOut(r.business_id, phone))) return end('skipped', 'opted_out')
  if (marketing && !f.consent_at) return end('skipped', 'consent_missing')
  // جودةُ الرقم حمراء: التسويقُ يزيدها هبوطًا وقد يُوقف الرقم. وإشعارُ الطلب يبقى
  if (marketing && (await e.low(line))) return end('skipped', 'quality_low')
  if (marketing && e.quiet()) { const t = now(), eight = t.set({ hour: 8, minute: 0, second: 0 }); await save(x, r.id, { status: 'waiting', due_at: stamp(eight > t ? eight : eight.plus({ days: 1 })) }); return 'later' }

  const w = wordsOf(f.event, f.conditions), values = await valuesOf(e, shop.business, r, body, lang, f), text = fill(body, values, w)
  if (text === null) return end('skipped', 'missing_value')
  // النصُّ الحرُّ داخل نافذة 24 ساعة وحدها، وليس للتسويق؛ وما عداه بقالبٍ اعتمدته Meta
  if (!free && tpl?.status !== 'APPROVED') return end('skipped', !tpl ? 'template_missing' : tpl.status === 'REJECTED' ? 'template_rejected' : 'template_pending')

  const sent = free ? await e.text(line, phone, text) : await e.template(line, phone, tpl!.name, META_LANGUAGE[lang], compile(body, w).variables.map((k) => values[k].replace(/\s+/gu, ' ').trim().slice(0, 500)))
  const via = { via: free ? 'text' : 'template', body: text, marketing, whatsapp_connection_id: line.id }
  if (sent.ok) {
    await save(x, r.id, { status: 'sent', reason: null, wamid: sent.id, sent_at: stamp(), ...via })
    // خبرٌ لصاحب المتجر أو فريقه لا يُكتب في صندوقٍ يقرؤه كلُّ موظّف: قد يكون راتبًا أو تكلفة
    if (r.event !== 'custom' || r.customer_id) await inChat(x, r.id)
    return 'sent'
  }
  const code = sent.code ?? 'provider_failed'
  // Meta قالت «أبطئ» ولم تأخذ الرسالة: تُعاد. أمّا انقطاعُ الشبكة فلا يُعرف معه أوصلت أم لا، فلا تُعاد
  if (e.code('THROTTLED').includes(code) && r.tries + 1 < TRIES) { await save(x, r.id, { status: 'waiting', reason: code, due_at: stamp(now().plus({ minutes: 5 * (r.tries + 1) })) }); return 'later' }
  if (code === OPTED_OUT_AT_META) await e.optOut(r.business_id, phone)
  shop.senders.delete(f.line ?? '') // قد يكون القفلُ أُغلق بهذه الرسالة: يُسأل من جديد قبل التالية
  await end('failed', code, via)
  await stopIfBroken(x, f)
  return 'no'
}
const COLUMNS = new Set(['status', 'reason', 'due_at', 'wamid', 'sent_at', 'via', 'body', 'marketing', 'whatsapp_connection_id'])
async function save(x: Ctx, id: number, v: Row): Promise<void> {
  const keys = Object.keys(v).filter((k) => COLUMNS.has(k))
  await x.q(`update whatsapp_flow_runs set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}, updated_at = $2 where id = $1 and status = 'sending'`, [id, stamp(), ...keys.map((k) => v[k])])
}
/**
 * في صندوق المحادثات: يرى الموظّفُ ما وصل عميلَه وحالَه. ومن لا محادثةَ له مع الرقم تُفتح له (بلا وارد: النافذةُ تبقى مغلقة) — كان ما يصله لا يُرى في أيّ محادثة.
 * من السجلّ نفسه لا من الذاكرة: إشعارُ التسليم قد يسبق هذه الكتابة. و‎wamid‎ فريد: إعادتُها لا تكرّر.
 */
async function inChat(x: Pick<Ctx, 'q' | 'one'>, id: number): Promise<void> {
  const r = await x.one("select r.*, c.phone_number_id from whatsapp_flow_runs r join whatsapp_connections c on c.id = r.whatsapp_connection_id where r.id = $1 and r.wamid is not null and c.business_id = r.business_id", [id]); if (!r) return
  await x.q(`insert into whatsapp_chats (business_id, whatsapp_connection_id, phone_number_id, source_mode, customer_phone, customer_id, created_at, updated_at) values ($1, $2, $3, 'business_own', $4, (select id from customers where id = $5 and business_id = $1), $6, $6) on conflict (business_id, phone_number_id, customer_phone) do nothing`,
    [r.business_id, r.whatsapp_connection_id, r.phone_number_id, r.recipient_phone, r.customer_id, r.sent_at])
  const chat = (await x.one('select id from whatsapp_chats where business_id = $1 and phone_number_id = $2 and customer_phone = $3', [r.business_id, r.phone_number_id, r.recipient_phone]))!
  await x.q(`insert into whatsapp_chat_messages (business_id, chat_id, direction, body, wamid, whatsapp_connection_id, phone_number_id, sender_name, status, error_code, sent_at, delivered_at, read_at, failed_at, created_at, updated_at)
    select business_id, $2, 'out', body, wamid, whatsapp_connection_id, $3, $4, status, case when status = 'failed' then reason end, sent_at, delivered_at, read_at, case when status = 'failed' then updated_at end, sent_at, sent_at from whatsapp_flow_runs where id = $1 on conflict do nothing`,
    [r.id, chat.id, r.phone_number_id, `أتمتة · ${r.flow_name}`.slice(0, 150)])
  await x.q("update whatsapp_chats set last_message_at = $2, last_preview = $3, last_direction = 'out', updated_at = $2 where id = $1 and (last_message_at is null or last_message_at <= $2)", [chat.id, r.sent_at, String(r.body ?? '').slice(0, 120)])
}
/** ما أُرسل إلى عميلٍ ولم يُكتب في محادثته: أُرسل قبل أن تُفتح المحادثاتُ به، أو انقطع بين الإرسال والكتابة. لا يُرسل شيئًا. كلَّ ساعة */
const UNSEEN_DAYS = 30, UNSEEN = 200
export async function showUnseen(x: Ctx): Promise<void> {
  for (const { id } of await x.q(`select r.id from whatsapp_flow_runs r join whatsapp_connections c on c.id = r.whatsapp_connection_id and c.business_id = r.business_id
      where r.wamid is not null and r.status in ('sent', 'delivered', 'read', 'failed') and r.sent_at > $1 and r.recipient_phone is not null and (r.event <> 'custom' or r.customer_id is not null)
        and not exists (select 1 from whatsapp_chat_messages m where m.wamid = r.wamid) order by r.id limit $2`, [stamp(now().minus({ days: UNSEEN_DAYS })), UNSEEN]))
    try { await inChat(x, id) } catch (err) { x.report(err, { run: id }) }
}
/** عشرُ رسائلَ فشلت على التوالي: الأتمتةُ تقف ويُقال لصاحبها لماذا، فلا تهبط جودةُ رقمه */
export async function stopIfBroken(x: Pick<Ctx, 'q'>, f: Row): Promise<void> {
  const last = await x.q("select status, reason from whatsapp_flow_runs where flow_id = $1 and status in ('sent', 'delivered', 'read', 'failed') and updated_at >= $2 order by updated_at desc, id desc limit $3", [f.id, f.published_at, MANY_FAILURES])
  if (last.length < MANY_FAILURES || last.some((r) => r.status !== 'failed')) return
  await x.q("update whatsapp_flows set status = 'paused', stop_reason = 'many_failures', updated_at = $2 where id = $1 and status = 'published'", [f.id, stamp()])
  f.status = 'paused'
}

export async function sweep(x: Ctx): Promise<{ found: number; sent: number }> {
  return withEngine(x.locale, async (e) => {
    const until = Date.now() + RUN_SECONDS * 1000, open = new Map<number, Shop | null>()
    const shop = async (bid: number): Promise<Shop | null> => {
      if (!open.has(bid)) open.set(bid, (await e.allows(bid)) && (await x.one(`select 1 from businesses b where b.id = $1 and b.status <> all($2) and not ${TRIAL_OVER}`, [bid, DEAD_SHOP])) ? { business: await e.business(bid), senders: new Map() } : null)
      return open.get(bid)!
    }
    let found = 0, sent = 0
    for (const { business_id: bid } of await x.q("select distinct business_id from whatsapp_flows where status = 'published' order by 1")) {
      if (!(await shop(bid))) continue
      try { found += await detect(x, e, bid, (await x.q("select * from whatsapp_flows where business_id = $1 and status = 'published' order by id", [bid])).map(readFlow)) } catch (err) { x.report(err, { business: bid }) }
    }
    await x.q("update whatsapp_flow_runs set status = 'failed', reason = 'interrupted', updated_at = $1 where status = 'sending' and claimed_at < $2", [stamp(), stamp(now().minus({ minutes: STUCK_MINUTES }))])
    // ما فات وقتُه يُغلق دفعةً واحدة: لا يُمرّ عليه سطرًا سطرًا، ولا يقف متجرٌ مغلقٌ في أوّل الطابور
    await x.q("update whatsapp_flow_runs set status = 'skipped', reason = 'too_late', updated_at = $1 where status = 'waiting' and due_at < $2", [stamp(), stamp(now().minus({ minutes: LOOKBACK_MINUTES }))])
    const seen: number[] = [0], full: number[] = [0], took = new Map<number, number>()
    while (sent < PER_RUN && Date.now() < until) {
      const next = await x.one("select id, business_id from whatsapp_flow_runs where status = 'waiting' and due_at <= $1 and id <> all($2::bigint[]) and business_id <> all($3::bigint[]) order by due_at, id limit 1", [stamp(), seen, full])
      if (!next) break
      seen.push(next.id)
      const s = await shop(next.business_id)
      if (!s) { full.push(next.business_id); continue }
      // ولكلّ متجرٍ نصيبٌ من الدقيقة: دفعةُ متجرٍ كبيرٍ لا تؤخّر غيره
      took.set(next.business_id, (took.get(next.business_id) ?? 0) + 1); if (took.get(next.business_id)! >= PER_SHOP) full.push(next.business_id)
      const r = await x.one("update whatsapp_flow_runs set status = 'sending', claimed_at = $2, tries = tries + 1, updated_at = $2 where id = $1 and status = 'waiting' returning *", [next.id, stamp()])
      if (!r) continue
      r.facts = json(r.facts); r.tries -= 1
      // تُقرأ لكلّ رسالة: من أوقفها أو بدّلها الآن يُسمع من الرسالة التالية
      const f = r.flow_id ? await x.one('select * from whatsapp_flows where id = $1 and business_id = $2', [r.flow_id, r.business_id]) : null
      try { if ((await send(x, e, s, f && readFlow(f), r)) === 'sent') sent++ } catch (err) {
        const ref = randomUUID().slice(0, 8); x.report(err, { run: r.id, ref })
        await x.q("update whatsapp_flow_runs set status = 'failed', reason = $2, updated_at = $3 where id = $1 and status = 'sending'", [r.id, `error:${ref}`, stamp()])
      }
    }
    return { found, sent }
  }, x)
}
/** أعملٌ لهذه الدقيقة؟ — والمفتاحُ مغلقٌ لا تُسأل الجداول: قد لا تكون رُكّبت */
export async function waiting(x: Ctx): Promise<boolean> {
  const mode = await x.one("select value from settings where business_id is null and key = 'whatsapp_flows' order by id desc limit 1")
  if (!['pilot', 'all'].includes(mode?.value)) return false
  return (await x.one("select 1 where exists (select 1 from whatsapp_flows where status = 'published') or exists (select 1 from whatsapp_flow_runs where status in ('waiting', 'sending'))")) !== null
}
/** أحداثُ الخدمة لا تُطلب لها موافقة، والتسويقُ يلزمه إقرارُ صاحب المتجر */
export const alwaysMarketing = (event: string, conditions?: unknown, days = 0): boolean => (event === 'custom' ? marketingAlways(conditions as Custom, days) : EVENTS[event]?.marketing === true)
