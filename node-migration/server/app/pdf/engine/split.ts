/**
 * C15 — تقريرٌ طويلٌ يُرسم دفعات. ذاكرةُ المتصفّح بعدد الصفوف التي أمامه (نحو 0.45 ميغابايت للصفّ، منها النصفُ تخطيطُ الطباعة)،
 * فبلغ تقريرُ 3000 صفٍّ 1.5 غيغابايت. هنا يُقطع جدولُه: كلُّ دفعةٍ صفحةٌ وحدها في المتصفّح تُغلق بعد رسمها، والتاليةُ تبدأ من أوّل صفٍّ
 * في آخر صفحةٍ من التي قبلها، فتقع الصفحاتُ حيث كانت تقع. ولا يُقسم إلّا ما يُضمن تساويه، وغيرُه يُرسم كاملًا كما كان.
 */
/**
 * ‎batch‎ صفوفُ الدفعة، و‎split‎ ما يُقسم فوقه، و‎tail‎ ما يُوسم من آخرها فيُعرف أين انتهت الصفحة: يجب أن يفوق صفوفَ صفحةٍ واحدة (نحو 40).
 * والدفعةُ الصغيرة لخادمٍ ضيّق الذاكرة (ABAAD_PDF_PART)
 */
export type Size = { split: number; batch: number; tail: number }
export const sizeOf = (batch: number): Size => {
  const b = Math.max(120, batch || 500), tail = b < 500 ? 60 : 100
  return { split: b + tail * 2, batch: b, tail }
}
export type Table = { open: string; cols: string; head: string; rows: string[]; foot: string }
/** ‎front‎: الأنماطُ وما قبل المتن، في كلّ دفعة. و‎flow‎: نصٌّ أو جدولٌ طويل، بترتيب الورقة */
export type Plan = { front: string; flow: (string | Table)[]; rows: number; size: Size }
export type Slice = { from: number; to: number }

const cut = (html: string): { front: string; body: string } => {
  const styles = [...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map((m) => m[0]).join('')
  return { front: styles, body: html.replace(/<style\b[^>]*>[\s\S]*?<\/style>|<!DOCTYPE[^>]*>|<head\b[\s\S]*?<\/head>|<\/?html\b[^>]*>|<\/body>/gi, '') }
}
/** جدولٌ صفوفُه متشابهة: رأسٌ فمتنٌ فذيل. والممتدُّ في أوّله (رصيدٌ سابق) يُقاس مع الدفعة الأولى. وما فيه خليّةٌ ممتدّة بعد ذلك أو جدولٌ داخله أو شيءٌ بين صفوفه لا يُقسم */
function table(html: string): Table | null {
  const m = /^(<table\b[^>]*>)\s*(<colgroup\b[\s\S]*?<\/colgroup>)?\s*(<thead\b[^>]*>[\s\S]*?<\/thead>)?([\s\S]*?)(<tfoot\b[^>]*>[\s\S]*?<\/tfoot>)?\s*<\/table>$/i.exec(html)
  if (!m) return null
  const mid = m[4].replace(/<\/?tbody>/gi, ''), rows = mid.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? []
  if (mid.replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi, '').trim() !== '' || rows.some((r, i) => /\browspan\s*=/i.test(r) || (i > 2 && /\bcolspan\s*=/i.test(r)))) return null
  return { open: m[1], cols: m[2] ?? '', head: m[3] ?? '', rows, foot: m[5] ?? '' }
}
/** خطّةُ التقسيم، أو ‎null‎ لما يُرسم كاملًا */
export function plan(html: string, batch = 500): Plan | null {
  const size = sizeOf(batch)
  if ((html.match(/<tr\b/gi)?.length ?? 0) <= size.split) return null
  const { front, body } = cut(html), start = /<body\b[^>]*>/i.exec(body)
  const text = start ? body.slice(start.index + start[0].length) : body, flow: Plan['flow'] = []
  let depth = 0, at = 0, last = 0, rows = 0
  // جداولُ المتن الأولى وحدها: ما كان داخل صندوقٍ أو جدولٍ لا يُقسم
  for (const m of text.matchAll(/<!--[\s\S]*?-->|<(\/?)(table|div|section|ul|ol)\b[^>]*>/gi)) {
    if (!m[2]) continue
    if (!m[1]) { if (depth++ === 0) at = m.index; continue }
    if (--depth !== 0 || m[2].toLowerCase() !== 'table') continue
    const end = m.index + m[0].length, t = table(text.slice(at, end))
    if (!t || t.rows.length < size.tail * 2) continue
    flow.push(text.slice(last, at), t)
    last = end
    rows += t.rows.length
  }
  flow.push(text.slice(last))
  const rest = flow.reduce((n, f) => n + (typeof f === 'string' ? (f.match(/<tr\b/gi)?.length ?? 0) : 0), 0)
  return depth !== 0 || rows <= size.split || rest > size.split ? null : { front: front + (start?.[0] ?? ''), flow, rows, size }
}
/** الدفعةُ التي تبدأ من هذا الصفّ: آخرُها في عمق جدولٍ لا عند أوّله، فلا يضيع عنوانٌ بين دفعتين */
export function next(p: Plan, from: number): Slice {
  let to = from + p.size.batch, n = 0
  for (const t of p.flow) {
    if (typeof t === 'string') continue
    if (to > n && to < n + p.size.tail + 1) to = n + p.size.tail + 1
    n += t.rows.length
  }
  return { from, to: p.rows - to < p.size.tail ? p.rows : to }
}
export const steps = (p: Plan): Slice[] => {
  const o: Slice[] = []
  for (let at = 0; at < p.rows; at = o[o.length - 1].to) o.push(next(p, at))
  return o
}
/** HTML الدفعة. وجدولٌ تكملُه الدفعةُ يبدأ في رأس الصفحة بلا هامشه ولا ما سبقه */
export function part(p: Plan, { from, to }: Slice): string {
  let n = 0, big = 0, o = ''
  for (const t of p.flow) {
    if (typeof t === 'string') { if ((from === 0 || from < n) && (n < to || to === p.rows)) o += t; continue }
    const a = Math.max(from - n, 0), b = Math.min(to - n, t.rows.length)
    if (a < b) {
      const open = t.open.replace(/^<table\b/i, `<table data-big="${big}"${a > 0 ? ' data-more="1"' : ''}`)
      o += `${open}${t.cols}${t.head}<tbody>${a > 0 && !t.head ? t.rows[a - 1].replace(/^<tr\b/i, '<tr data-prev="1"') : ''}${t.rows.slice(a, b).join('')}</tbody>${t.foot}</table>`
    }
    n += t.rows.length
    big++
  }
  return p.front + '<style>table[data-more]{margin-top:0!important}</style>' + o
}
/** الورقةُ بأعرض صفوفها وحدها */
export function widest(p: Plan, t: Record<string, { top?: string[]; best?: [number, string][][] }>): Plan {
  let big = 0
  const flow = p.flow.map((f) => {
    if (typeof f === 'string') return ''
    const { top, best = [] } = t[big++] ?? {}
    return { ...f, rows: top ? [...new Set([...top, ...best.flat().map((b) => b[1])])].filter(Boolean) : f.rows.slice(0, 3) }
  })
  return { ...p, flow, rows: flow.reduce((n, f) => n + (typeof f === 'string' ? 0 : f.rows.length), 0) }
}
