/** C8 — app/Support/Lists/SaleCells.php وStore\ShopClock::time: خلايا المنتجات والموعد والمؤكِّد كما تُعرض */
import { C as R } from '../../reports/constants.js'
import { filled, parse, startOfDay, t, ymd, stamp, type T } from '../../reports/php.js'
import type { Row } from '../../reports/sql.js'
import type { Reading } from './ctx.js'

export const DELIVERY = 'delivery'
export const PICKUP = 'pickup'
export const fulfillmentLabel = (r: Reading, kind: string | null): string | null =>
  kind === PICKUP
    ? t(r.locale, 'استلام من المحل')
    : kind === DELIVERY
      ? t(r.locale, 'توصيل')
      : null

const FORMS = {
  product: '{0} لا منتجات|{1} منتج واحد|{2} منتجان|[3,10] :count منتجات|[11,*] :count منتجًا',
  piece: '{0} لا قطع|{1} قطعة واحدة|{2} قطعتان|[3,10] :count قطع|[11,*] :count قطعة',
  addon: '{0} لا إضافات|{1} إضافة واحدة|{2} إضافتان|[3,10] :count إضافات|[11,*] :count إضافةً',
}
/** MessageSelector::choose لصيغٍ كلُّها مشروطة؛ وما لم يُطابق (عددٌ سالب) يأخذ صيغتَه بقاعدة اللغة */
export function count(r: Reading, noun: keyof typeof FORMS, n: number): string {
  const parts = t(r.locale, FORMS[noun])
    .split('|')
    .map((p) => /^[{[]([^\]}]*)[\]}](.*)$/s.exec(p)!)
  const hit = parts.find(([, when]) => {
    const [from, to] = when.split(',')
    if (to === undefined) return Number(from) === n
    return n >= Number(from) && (to === '*' || n <= Number(to))
  })
  const plural = r.locale === 'en' ? 1 : 5
  return (hit ?? parts[plural] ?? parts[0])[2].trim().replaceAll(':count', String(n))
}
export function products(r: Reading, lines: number, quantity: number, addons: number) {
  const pieces = Math.sign(quantity) * Math.round(Math.abs(quantity))
  return {
    lines,
    pieces,
    addons,
    label:
      lines === 0
        ? t(r.locale, 'لا منتجات')
        : `${count(r, 'product', lines)} — ${count(r, 'piece', pieces)}`,
    addons_label: addons > 0 ? '+ ' + count(r, 'addon', addons) : null,
  }
}

export function clock(r: Reading, at: T): string {
  const [hour, minute] = stamp(at).slice(11, 16).split(':')
  const h = Number(hour)
  const suffix = r.locale === 'en' ? (h >= 12 ? 'PM' : 'AM') : h >= 12 ? 'م' : 'ص'
  return `${h % 12 || 12}:${minute} ${suffix}`
}
const comma = (r: Reading) => (r.locale === 'en' ? ', ' : '، ')
export function moment(r: Reading, at: T): string {
  const [y, m, d] = ymd(at).split('-')
  return `${d}/${m}/${y}${comma(r)}${clock(r, at)}`
}
const sameDay = (a: T, b: T) => startOfDay(a) === startOfDay(b)
export function timeWindow(r: Reading, from: T, until: T | null): string {
  if (until === null || until <= from) return moment(r, from)
  return `${moment(r, from)} – ${sameDay(until, from) ? clock(r, until) : moment(r, until)}`
}
const at = (v: string | null): T | null => (v === null ? null : parse(v))
export type Handover = {
  kind: string | null
  type: string | null
  when: string | null
  label: string
}
export function handover(
  r: Reading,
  type: string | null,
  from: string | null,
  until: string | null = null
): Handover | null {
  const kind = type === DELIVERY || type === PICKUP ? type : null
  if (kind === null && from === null) return null
  const when = from === null ? null : timeWindow(r, at(from)!, at(until))
  const name = fulfillmentLabel(r, kind)
  const label = name === null ? String(when) : `${name} — ${when ?? t(r.locale, 'لم يُحدد موعد')}`
  return { kind, type: name, when, label }
}
export function confirmation(r: Reading, o: Row) {
  const l = r.locale
  const pending = o.status === R.SALE.PENDING
  if (o.confirmed_at === null) {
    if (!pending && o.channel !== R.SALE.WEBSITE) return null
    const [state, label] = pending
      ? ['pending', 'بانتظار التأكيد']
      : o.status === R.STR.CANCELLED
        ? ['none', 'لا تأكيد مسجَّل']
        : ['unknown', 'مؤكّد — الموظف غير معروف']
    return { state, by: null, by_id: null, at: null, label: t(l, label) }
  }
  const time = parse(o.confirmed_at)
  const by = filled(o.confirmed_by_name) ? o.confirmed_by_name : null
  const ordered = at(o.ordered_at)
  const [, m, d] = ymd(time).split('-')
  const short = clock(r, time)
  const when = ordered !== null && sameDay(time, ordered) ? short : `${d}/${m}${comma(r)}${short}`
  return {
    state: 'confirmed',
    by,
    by_id: o.confirmed_by === null ? null : Number(o.confirmed_by),
    at: stamp(time).slice(0, 16),
    label:
      by === null
        ? t(l, 'مؤكّد — :when، الموظف غير معروف', { when })
        : t(l, 'أكّده: :name — :when', { name: by, when }),
  }
}
