/** C9 — متى يستقبل المتجرُ الطلبات ومتى يُسلّمها: ShopClock وOrderWindow وDeliverySchedule. الوقتُ ساعةُ المتجر ساذجةً (مسقط بلا توقيتٍ صيفيّ) */
import { randomBytes } from 'node:crypto'
import { mbStrlen } from '../core/validation/php.js'
import { addDays, at as stampAt, D, DAY, dow, M, startOfDay, Y, ymd, type T } from '../reports/php.js'
import { appNow } from '../reports/context.js'
import type { Settings } from './base.js'
import { K } from './constants.js'
import { at, decode, encode, isArr, isNumeric, refuse, str, text, trim, uniq, type PhpValue, type Shop } from './json.js'
import { texts } from './ribbon_texts.js'
import { ValidationException } from '../core/validation/index.js'

const W = K.OrderWindow, S = K.DeliverySchedule, C = K.ShopClock
type Lang = string
const lang = (l: Lang) => (l === 'en' ? 'en' : 'ar')
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, SLOT_ID = /^[a-z0-9]{4,12}$/

// ───── ShopClock ─────
export const now = appNow
export const dateOf = (s: string): T => stampAt(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10))
export const weekday = (d: number, l: Lang): string => C.DAYS[lang(l)][d % 7]
export function dayText(t: T, l: Lang): string {
  const s = `${C.DAYS[lang(l)][dow(t)]} ${D(t)} ${C.MONTHS[lang(l)][M(t)]}`
  return Y(t) !== Y(now()) ? `${s} ${Y(t)}` : s
}
const clock = (h: number, m: number, l: Lang) => `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${lang(l) === 'en' ? (h >= 12 ? 'PM' : 'AM') : h >= 12 ? 'م' : 'ص'}`
export const timeText = (t: T, l: Lang) => clock(new Date(t).getUTCHours(), new Date(t).getUTCMinutes(), l)
export const hm = (s: string, l: Lang) => { const [h, m] = s.split(':'); return clock(Number(h) || 0, Number(m) || 0, l) }
export const range = (from: string, to: string, l: Lang) => `${hm(from, l)} – ${hm(to, l)}`
const at24 = (day: T, hhmm: string): T => day + (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))) * 60000

/** تاريخٌ حقيقيٌّ Y-m-d، أو null لغيابه؛ وغيرُه يُرفض */
const realDate = (v: PhpValue, fail: () => never): string | null => {
  if (v === null || v === '') return null
  const s = str(v)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && +s.slice(5, 7) >= 1 && +s.slice(5, 7) <= 12 && ymd(dateOf(s)) === s ? s : fail()
}
type Range = { from: string; to: string }
function closures(c: Shop, key: string, raw: PhpValue, max: number, badDate: string): Range[] {
  if (raw !== null && (!isArr(raw) || raw.size > max)) refuse(c, key, c.t('أيام الإغلاق :n على الأكثر.', { n: max }))
  const date = (v: PhpValue) => realDate(v, () => refuse(c, key, c.t(badDate)))
  const out = (isArr(raw) ? raw.values() : []).map((r) => {
    const from = date(isArr(r) ? at(r, 'from') : null), to = date(isArr(r) ? at(r, 'to') : null) ?? from
    if (from === null) return refuse(c, key, c.t('اختر تاريخ كل إغلاقٍ استثنائيّ.'))
    if (to! < from) refuse(c, key, c.t('نهاية الإغلاق قبل بدايته.'))
    return { from, to: to! }
  })
  return byStart(out)
}
const byStart = <X extends { from: string }>(list: X[]): X[] => list.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
/** القراءةُ لا ترفض: ما لا يصحّ يُقرأ فارغًا */
const quiet: Shop = { bid: 0, locale: 'ar', t: (s) => s }
function forgiving<X>(raw: string, read: (data: PhpValue) => X, empty: () => X): X {
  const data = decode(raw)
  if (!isArr(data)) return empty()
  try { return read(data) } catch (e) { if (e instanceof ValidationException) return empty(); throw e }
}

// ───── OrderWindow: متى يُفتح الاستقبال ─────
export type Window = { week: Range[][]; starts: string | null; ends: string | null; closed: Range[] }
export type Status = { open: boolean; why: string | null; next: T | null }
const noWindow = (): Window => ({ week: Array.from({ length: 7 }, () => []), starts: null, ends: null, closed: [] })
function readWindow(c: Shop, data: PhpValue): Window {
  const fail = (msg: string, o?: Record<string, unknown>) => refuse(c, W.KEY, c.t(msg, o))
  const week: Range[][] = []
  for (let d = 0; d < 7; d++) {
    const list = at(at(data, 'week'), d)
    if (list !== null && (!isArr(list) || list.size > W.MAX_WINDOWS)) fail('لكل يومٍ :n فترات استقبالٍ على الأكثر.', { n: W.MAX_WINDOWS })
    week.push(byStart((isArr(list) ? list.values() : []).map((w) => {
      const from = isArr(w) ? str(at(w, 'from')) : '', to = isArr(w) ? str(at(w, 'to')) : ''
      if (!TIME.test(from) || !TIME.test(to)) fail('اكتب ساعتي البداية والنهاية لكل فترة استقبال.')
      return { from, to }
    })))
  }
  const date = (k: string) => realDate(at(data, k), () => fail('تاريخٌ غير صحيح في جدول الاستقبال.'))
  const starts = date('starts'), ends = date('ends')
  if (starts !== null && ends !== null && ends < starts) fail('تاريخ نهاية الاستقبال قبل تاريخ بدايته.')
  return { week, starts, ends, closed: closures(c, W.KEY, at(data, 'closed'), W.MAX_CLOSURES, 'تاريخٌ غير صحيح في جدول الاستقبال.') }
}
export const windowFrom = (raw: string): Window => forgiving(raw, (d) => readWindow(quiet, d), noWindow)
/** ما يُحفظ: الجدولُ مطبَّعًا نصَّ JSON، أو رفض */
function given(c: Shop, key: string, raw: PhpValue, unreadable: string): PhpValue {
  const data = isArr(raw) ? raw : decode(str(raw))
  return isArr(data) ? data : refuse(c, key, c.t(unreadable))
}
export const windowValidated = (c: Shop, raw: PhpValue): string => (raw === null || raw === '' ? '' : encode(readWindow(c, given(c, W.KEY, raw, 'تعذّرت قراءة جدول الاستقبال — أعد ضبطه.'))))
export const hasWindows = (raw: string): boolean => windowFrom(raw).week.some((d) => d.length)
export function assertMessage(c: Shop, field: string, s: string): void {
  for (const token of uniq(s.match(/\{[^{}\s]*\}/gu) ?? [])) if (!W.PLACEHOLDERS.includes(token)) refuse(c, field, c.t('المتغيّر :token غير معروف — المتاح: {next_open_date} و{next_open_time}.', { token }))
}
const within = (s: string, list: Range[]) => list.some((r) => s >= r.from && s <= r.to)
const takes = (w: Window, day: string) => !(w.starts !== null && day < w.starts) && !(w.ends !== null && day > w.ends) && !within(day, w.closed)
function windowsOn(w: Window, day: T): [T, T][] {
  if (!takes(w, ymd(day))) return []
  const midnight = day + DAY, next = takes(w, ymd(midnight))
  return w.week[dow(day)].map(({ from, to }) => {
    const start = at24(day, from)
    let end = at24(day, to)
    if (end <= start) end += DAY // تمتدّ بعد منتصف الليل
    return [start, !next && end > midnight ? midnight : end]
  })
}
export function evaluate(w: Window, t: T): Status {
  const today = startOfDay(t)
  if ([today - DAY, today].some((day) => windowsOn(w, day).some(([start, end]) => start <= t && t < end))) return { open: true, why: null, next: null }
  for (let i = 0; i <= W.HORIZON_DAYS; i++) {
    const starts = windowsOn(w, addDays(today, i)).map(([s]) => s).filter((s) => s > t)
    if (starts.length) return { open: false, why: 'schedule', next: Math.min(...starts) }
  }
  return { open: false, why: 'schedule', next: null }
}
export function status(site: Settings, t: T = now()): Status {
  if (site[W.MANUAL] !== '1') return { open: false, why: 'manual', next: null }
  return site[W.ON] !== '1' ? { open: true, why: null, next: null } : evaluate(windowFrom(site[W.KEY]), t)
}
export function fill(s: string, next: T | null, l: Lang): string | null {
  const out: string[] = []
  for (let line of trim(s.replaceAll('\r\n', '\n')).split(/\r\n|[\n\v\f\r\x85\u2028\u2029]/)) {
    if (line.includes('{next_open_date}') || line.includes('{next_open_time}')) {
      if (next === null) continue
      line = line.replaceAll('{next_open_date}', dayText(next, l)).replaceAll('{next_open_time}', timeText(next, l))
    }
    out.push(line.replace(/[ \t\n\r\0\x0B]+$/, ''))
  }
  const r = trim(out.join('\n'))
  return r === '' ? null : r
}
export function closedMessage(site: Settings, l: Lang, s: Status = status(site)): string {
  const fallback = texts(l).closed as string
  return site[W.MESSAGE_ON] !== '1' ? fallback : (fill(site[l === 'en' ? W.MESSAGE_EN : W.MESSAGE], s.next, l) ?? fallback)
}

// ───── DeliverySchedule: أيّامُ التسليم وفتراتُه ─────
export type Cutoff = { time: string; day: string }
export type Slot = { id: string; from: string; to: string; ar: string; en: string; cutoff?: Cutoff }
export type Delivery = { delivery: Slot[][]; pickup: Slot[][] | null; closed: Range[]; lead: number }
export type Snapshot = { id: string; date: string; from: string; to: string; ar: string; en: string }
const noDelivery = (): Delivery => ({ delivery: Array.from({ length: 7 }, () => []), pickup: null, closed: [], lead: 0 })
function readDelivery(c: Shop, data: PhpValue, assignIds: boolean): Delivery {
  const fail = (msg: string, o?: Record<string, unknown>) => refuse(c, S.KEY, c.t(msg, o)), l = lang(c.locale)
  const cutoffOf = (raw: PhpValue, from: string, to: string): Cutoff | null => {
    if (raw === null || raw === '' || (isArr(raw) && (at(raw, 'time') ?? '') === '')) return null
    const time = isArr(raw) ? str(at(raw, 'time')) : '', day = isArr(raw) ? str(at(raw, 'day') ?? S.SAME_DAY) : ''
    if (!TIME.test(time)) fail('اكتب آخر وقت للحجز بالساعة والدقيقة.')
    if (day !== S.SAME_DAY && day !== S.DAY_BEFORE) fail('آخر وقت للحجز في يوم الفترة نفسه أو في اليوم السابق.')
    if (day === S.SAME_DAY && time > from) fail('آخر حجز لفترة :range بعد بدايتها — اجعله :from أو قبلها، أو في اليوم السابق.', { range: range(from, to, l), from: hm(from, l) })
    return { time, day }
  }
  const week = (raw: PhpValue): Slot[][] => Array.from({ length: 7 }, (_, d) => {
    const seen = new Set<string>(), slots = isArr(raw) ? at(raw, d) : null
    if (slots !== null && (!isArr(slots) || slots.size > S.MAX_SLOTS)) fail('لكل يومٍ :n فترات تسليمٍ على الأكثر.', { n: S.MAX_SLOTS })
    return byStart((isArr(slots) ? slots.values() : []).map((s) => {
      const from = str(isArr(s) ? at(s, 'from') : ''), to = str(isArr(s) ? at(s, 'to') : '')
      if (!TIME.test(from) || !TIME.test(to)) fail('اكتب ساعتي البداية والنهاية لكل فترة تسليم.')
      if (to <= from) fail('نهاية فترة التسليم بعد بدايتها، في اليوم نفسه.')
      const ar = trim(str(at(s, 'ar'))), en = trim(str(at(s, 'en')))
      if (mbStrlen(ar) > S.LABEL_MAX || mbStrlen(en) > S.LABEL_MAX) fail('اسم الفترة :n حرفًا على الأكثر.', { n: S.LABEL_MAX })
      let id = str(at(s, 'id'))
      if (!SLOT_ID.test(id) || seen.has(id)) {
        if (!assignIds) fail('فترةٌ بلا معرّف.')
        do id = `s${randomBytes(3).toString('hex')}`; while (seen.has(id))
      }
      seen.add(id)
      const cutoff = cutoffOf(at(s, 'cutoff'), from, to)
      return { id, from, to, ar, en, ...(cutoff ? { cutoff } : {}) }
    }))
  })
  const delivery = week(at(data, 'delivery')), pick = at(data, 'pickup'), pickup = pick === null ? null : week(pick)
  const closed = closures(c, S.KEY, at(data, 'closed'), S.MAX_CLOSURES, 'تاريخٌ غير صحيح في أيام الإغلاق.')
  const lead = at(data, 'lead') ?? 0, n = isNumeric(lead) ? Number(str(lead)) : Number.NaN
  if (!Number.isInteger(n) || n < 0 || n > S.LEAD_MAX) fail('مدة التجهيز بالدقائق، من صفرٍ إلى أسبوع.')
  return { delivery, pickup, closed, lead: n }
}
export const deliveryFrom = (raw: string): Delivery => forgiving(raw, (d) => readDelivery(quiet, d, false), noDelivery)
function assertNoOverlap(c: Shop, week: Slot[][], pickup: boolean): void {
  const l = lang(c.locale)
  week.forEach((slots, d) => slots.slice(1).forEach((slot, i) => {
    const prev = slots[i]
    if (slot.from >= prev.to) return
    const words = { day: weekday(d, l), a: range(prev.from, prev.to, l), b: range(slot.from, slot.to, l) }
    refuse(c, S.KEY, c.t(pickup ? 'فترتا استلامٍ يوم :day متداخلتان: :a و:b — ابدأ كل فترة عند نهاية التي قبلها أو بعدها.' : 'فترتا توصيلٍ يوم :day متداخلتان: :a و:b — ابدأ كل فترة عند نهاية التي قبلها أو بعدها.', words))
  }))
}
export function deliveryValidated(c: Shop, raw: PhpValue): string {
  if (raw === null || raw === '') return ''
  const cfg = readDelivery(c, given(c, S.KEY, raw, 'تعذّرت قراءة جدول التسليم — أعد ضبطه.'), true)
  assertNoOverlap(c, cfg.delivery, false)
  if (cfg.pickup !== null) assertNoOverlap(c, cfg.pickup, true)
  return encode(cfg)
}
const weekFor = (cfg: Delivery, fulfil: string) => (fulfil === K.FlowerOrder.PICKUP && cfg.pickup !== null ? cfg.pickup : cfg.delivery)
export function assertUsable(c: Shop, raw: string, fulfilments: string[]): void {
  const cfg = deliveryFrom(raw), has = (w: Slot[][]) => w.some((d) => d.length)
  if (fulfilments.includes(K.FlowerOrder.DELIVERY) && !has(cfg.delivery)) refuse(c, S.KEY, c.t('أضف فترة توصيلٍ واحدةً على الأقل، أو أطفئ جدول المواعيد.'))
  if (fulfilments.includes(K.FlowerOrder.PICKUP) && !has(weekFor(cfg, K.FlowerOrder.PICKUP))) refuse(c, S.KEY, c.t('أضف فترة استلامٍ واحدةً على الأقل، أو اجعل الاستلام بجدول التوصيل.'))
}
export type Day = { date: string; slots: Slot[] }
export function daysFor(cfg: Delivery, fulfil: string, maxDays: number, t: T = now()): Day[] {
  const week = weekFor(cfg, fulfil), ready = t + cfg.lead * 60000, out: Day[] = []
  for (let i = 0; i <= maxDays; i++) {
    const day = startOfDay(t) + i * DAY, date = ymd(day)
    if (within(date, cfg.closed)) continue
    const slots = week[dow(day)].filter((s) => at24(day, s.from) >= ready && !(s.cutoff && t >= at24(s.cutoff.day === S.DAY_BEFORE ? day - DAY : day, s.cutoff.time)))
    if (slots.length) out.push({ date, slots })
  }
  return out
}
export const scheduleOn = (site: Settings) => site[S.ON] === '1'
export const deliveryOf = (site: Settings) => deliveryFrom(site[S.KEY])
/** ‎CheckoutFields::maxDays‎ */
export const maxDays = (site: Settings): number => { const raw = trim(site.store_max_days); return raw === '' || !isNumeric(raw) ? K.CheckoutFields.DEFAULT_MAX_DAYS : Math.max(0, Math.min(365, Math.trunc(Number(raw)))) }
export const days = (site: Settings, fulfil: string, t?: T) => daysFor(deliveryOf(site), fulfil, maxDays(site), t)
export const unavailableSays = (site: Settings, l: Lang): string | null => { const s = trim(site[l === 'en' ? S.UNAVAILABLE_EN : S.UNAVAILABLE]); return s === '' ? null : s }
export const snapshot = (s: Slot, date: string): Snapshot => ({ id: s.id, date, from: s.from, to: s.to, ar: s.ar, en: s.en })
export function pick(site: Settings, fulfil: string, date: string | null, slotId: string | null, t?: T): Snapshot | null {
  if (!date?.trim() || !slotId?.trim()) return null
  const s = days(site, fulfil, t).find((d) => d.date === date)?.slots.find((x) => x.id === slotId)
  return s ? snapshot(s, date) : null
}
/** فترةٌ حُجزت سلفًا تُقرأ ولو أُغلقت بعدها: يومُها أوّلًا ثمّ أيُّ يوم */
export function lookup(site: Settings, fulfil: string, date: PhpValue, slotId: PhpValue): Snapshot | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || slotId === null || text(slotId) === '') return null
  const week = weekFor(deliveryOf(site), fulfil)
  const s = [week[dow(dateOf(date))], ...week].flat().find((x) => x.id === str(slotId))
  return s ? snapshot(s, date) : null
}
export function fromSnapshot(raw: PhpValue): Snapshot | null {
  if (!isArr(raw)) return null
  const v = (k: string) => str(at(raw, k)), s = { id: v('id'), date: v('date'), from: v('from'), to: v('to'), ar: v('ar'), en: v('en') }
  return /^\d{4}-\d{2}-\d{2}$/.test(s.date) && TIME.test(s.from) && TIME.test(s.to) ? s : null
}
export const snapshotBounds = (s: Snapshot): [T, T] => [at24(dateOf(s.date), s.from), at24(dateOf(s.date), s.to)]
export function slotLabel(s: Pick<Slot, 'from' | 'to' | 'ar' | 'en'>, l: Lang): string {
  const r = range(s.from, s.to, l), name = trim(s[l === 'en' ? 'en' : 'ar'])
  return name === '' ? r : `${name} (${r})`
}
export const deliveryForPage = (site: Settings, fulfilments: string[], l: Lang) =>
  Object.fromEntries(fulfilments.map((f) => [f, days(site, f).map((d) => ({ date: d.date, label: dayText(dateOf(d.date), l), slots: d.slots.map((s) => ({ id: s.id, label: slotLabel(s, l) })) }))]))
