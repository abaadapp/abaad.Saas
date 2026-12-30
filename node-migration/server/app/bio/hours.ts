/** صفحة الروابط — ساعاتُ العمل: مفتوحٌ الآن أم مغلق، وإلى متى، بتوقيت مسقط. والفترةُ التي تمتدّ بعد منتصف الليل تخصّ يومَها الذي بدأت فيه */
import { DAYS } from './document.js'

const DAY = 1440, OFFSET = 4 * 3600e3 // Asia/Muscat بلا توقيتٍ صيفيّ
type Days = Record<string, [string, string][]>
export type Now = { date: string; day: string; before: { date: string; day: string }; minute: number }
/** ساعةُ المتجر: اليومُ باسمه، وتاريخُه، ودقيقتُه */
export function muscat(at: Date): Now {
  const of = (d: Date) => ({ date: d.toISOString().slice(0, 10), day: DAYS[(d.getUTCDay() + 1) % 7] }), local = new Date(at.getTime() + OFFSET)
  return { ...of(local), before: of(new Date(local.getTime() - DAY * 60e3)), minute: local.getUTCHours() * 60 + local.getUTCMinutes() }
}
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const spans = (list: [string, string][], shift: number) => (list ?? []).map(([a, b]) => { const from = minutes(a), to = minutes(b); return { from: from + shift, to: (to <= from ? to + DAY : to) + shift } })
export type State = { open: boolean; until: number | null; today: boolean }
/** ‎until‎ دقيقةُ الإغلاق، وnull إن كان الدوامُ متّصلًا يومًا كاملًا. و‎today‎ أغلقه التاجرُ اليوم بيده */
export function stateAt(days: Days, closedOn: string | null, now: Now): State {
  if (closedOn === now.date) return { open: false, until: null, today: true }
  const next = DAYS[(DAYS.indexOf(now.day) + 1) % 7]
  const all = [...(closedOn === now.before.date ? [] : spans(days[now.before.day], -DAY)), ...spans(days[now.day], 0), ...spans(days[next], DAY)].sort((a, b) => a.from - b.from)
  let end: number | null = null
  // فترةٌ تبدأ حيث انتهت التي قبلها دوامٌ واحد
  for (const s of all) if (end === null ? s.from <= now.minute && now.minute < s.to : s.from <= end) end = Math.max(end ?? 0, s.to)
  return { open: end !== null, until: end === null || end - now.minute >= DAY ? null : end % DAY, today: false }
}
/** أيّامٌ متتاليةٌ بدوامٍ واحد في سطرٍ واحد */
export function grouped(days: Days): { from: string; to: string; periods: [string, string][] }[] {
  const out: { from: string; to: string; periods: [string, string][] }[] = []
  for (const d of DAYS) {
    const periods = days[d] ?? [], last = out.at(-1)
    if (last && JSON.stringify(last.periods) === JSON.stringify(periods)) last.to = d
    else out.push({ from: d, to: d, periods })
  }
  return out
}
export const none = (days: Days) => DAYS.every((d) => !(days[d] ?? []).length)
