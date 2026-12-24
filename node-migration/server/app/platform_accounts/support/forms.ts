/** C12 — app/Support/DocumentForms.php: نموذجُ المستند (أقسامٌ وأجزاء) — تطبيعُه وفحصُه وعرضُ رسومه وتنقيةُ إجاباته؛ كلُّ دالّةٍ باسمها */
import { K } from '../constants.js'
import { JU, json, mbLen, mbSub, num, str, trim, truthy, type P } from './ctx.js'
import { plain3 } from './money.js'
const F = K.DocumentForms
type Part = Record<string, any>
type Form = Record<string, any>
const scalar = (v: any): boolean => ['string', 'number', 'boolean'].includes(typeof v)
const isArr = (v: any): boolean => v !== null && typeof v === 'object'
/** قيمُ مصفوفة PHP (قائمةً كانت أو بمفاتيح) */
const vals = (v: any): any[] => (isArr(v) ? Object.values(v) : [])
/** النموذجُ أو null — ومصفوفةُ PHP الفارغة «لا نموذج» */
export const formOf = (v: any): Form | null => { const f = json(v); return isArr(f) && Object.keys(f).length ? f : null }

export function render(form: Form | null, values: { fee?: any; provider?: any }): Form | null {
  if (!form) return null
  const fee = values.fee ?? null, text = fee === null ? '—' : plain3(num(fee))
  const map: Record<string, string> = { fee: text, fee_short: fee === null ? '—' : text.replace(/0+$/, '').replace(/\.+$/, ''), provider: trim(values.provider ?? '') }
  const walk = (v: any): any => (typeof v === 'string' ? v.replace(/\{(fee|fee_short|provider)\}/g, (_m, k) => map[k]) : Array.isArray(v) ? v.map(walk) : isArr(v) ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, walk(y)])) : v)
  const out = walk(form)
  if ((out.highlights ?? null) !== null) out.highlights = vals(out.highlights).filter((h) => trim(h.text ?? '') !== '')
  return out
}
export function tokens(form: Form | null): string[] {
  const found = new Set<string>()
  const walk = (v: any): void => { if (typeof v === 'string') { for (const m of v.matchAll(/\{(fee|fee_short|provider)\}/g)) found.add(m[1]) } else vals(v).forEach(walk) }
  walk(form)
  return [...found]
}
/** أجزاءُ الإدخال لطرفٍ بعينه — وأقسامُ «بعد التوقيع» لا تُسأل */
export const inputs = (form: Form | null, by: string): Part[] =>
  vals(form?.sections).filter((s) => !truthy(s.after)).flatMap((s) => vals(s.parts)).filter((p) => F.INPUTS.includes(p.kind ?? '') && (p.by ?? '') === by)
export const asksClient = (form: Form | null): boolean => inputs(form, 'client').some((p) => p.kind === 'field')
export const showsAmount = (form: Form | null): boolean => vals(form?.sections).some((s) => vals(s.parts).some((p) => (p.kind ?? '') === 'amount'))

const text = (v: any, max: number): string | null => { if (!scalar(v)) return null; const t = trim(v); return t === '' ? null : mbSub(t, max) }
function picked(v: any, count: number): number[] {
  const ids = new Set<number>()
  for (const i of vals(v)) if (scalar(i) && /^\d+$/.test(str(i)) && Number(str(i)) < count) ids.add(Number(str(i)))
  return [...ids].sort((a, b) => a - b)
}
function table(part: Part, v: any): string[][] {
  if (!isArr(v)) return []
  let any = false
  const rows = vals(part.rows).map((_r, r) => vals(part.types).map((type, c) => {
    const cell = (isArr(v[r]) ? v[r] : {})[c] ?? null
    const value = type === 'check' ? (['1', 1, true, 'on'].includes(cell) ? '1' : '') : type === 'pick' ? (typeof cell === 'string' && vals(part.picks).includes(cell) ? cell : '') : (text(cell, 200) ?? '')
    if (value !== '') any = true
    return value
  }))
  return any ? rows : []
}
export function clean(form: Form | null, input: Record<string, any>, by: string): Record<string, any> {
  const out: Record<string, any> = {}
  for (const part of inputs(form, by)) {
    if (!Object.hasOwn(input, part.k)) continue
    const v = input[part.k]
    const value = part.kind === 'field' ? text(v, (part.type ?? 'text') === 'textarea' ? 2000 : 500) : part.kind === 'yesno' ? (['yes', 'no'].includes(v) ? v : null) : part.kind === 'checks' ? picked(v, vals(part.items).length) : table(part, v)
    if (value !== null && value.length) out[part.k] = value
  }
  return out
}

const phpTrue = (v: any): boolean => (v === true ? true : scalar(v) ? ['1', 'true', 'on', 'yes'].includes(trim(v).toLowerCase()) : false)
export function normalize(form: Form): Form {
  const s = (v: any): string => (scalar(v) ? trim(v) : ''), lines = (v: any): string[] => vals(v).map(s).filter((t) => t !== ''), list = (v: any): any[] => vals(v).filter(isArr), or = (v: any): string => s(v ?? '')
  const optional = (v: any): string | null => { const t = s(v); return t === '' ? null : t }
  const part = (p: Part): Part => {
    const kind = or(p.kind), input = (more: Part): Part => ({ kind, by: p.by === 'team' ? 'team' : 'client', k: or(p.k), ...more })
    switch (kind) {
      case 'p': case 'note': return { kind, text: or(p.text) }
      case 'list': return { kind, items: lines(p.items) }
      case 'cols': return { kind, cols: list(p.cols).map((c) => ({ head: or(c.head), items: lines(c.items) })) }
      case 'amount': return { kind, label: or(p.label) }
      case 'field': return input({ label: or(p.label), req: phpTrue(p.req), type: truthy(or(p.type)) ? or(p.type) : 'text', dir: p.dir === 'ltr' ? 'ltr' : 'rtl', ph: or(p.ph) })
      case 'checks': return input({ head: or(p.head), items: lines(p.items) })
      case 'yesno': return input({ label: or(p.label) })
      case 'table': {
        const types = vals(p.types).map(s), at = (v: any, n: number): string[] => Array.from({ length: Math.max(1, n) }, (_, i) => or(vals(v)[i]))
        return input({ head: at(p.head, types.length + 1), types, ph: types.length ? at(p.ph, types.length) : [], rows: lines(p.rows), picks: lines(p.picks) })
      }
      default: return { kind }
    }
  }
  return {
    intro: optional(form.intro ?? null), highlights: list(form.highlights).map((h) => ({ label: or(h.label), text: or(h.text) })).filter((h) => h.label !== '' || h.text !== ''),
    sections: list(form.sections).map((sec) => ({ title: or(sec.title), after: phpTrue(sec.after ?? false), parts: list(sec.parts).map(part) })),
    consent: or(form.consent), agree: or(form.agree), footer: optional(form.footer ?? null),
  }
}
/** ما يمنع إصدارَ النموذج — يُعطى مطبَّعًا */
export function problems(x: P, form: Form): string[] {
  const out: string[] = [], sections: Part[] = form.sections, keys = new Set<string>()
  if (!sections.length || sections.length > 60) out.push(sections.length ? x.__('الأقسام أكثر من 60.') : x.__('أضف قسمًا واحدًا على الأقل.'))
  sections.forEach((section, i) => {
    const where = section.title !== '' ? '«' + section.title + '»' : x.__('القسم :n', { n: i + 1 })
    if (section.title === '') out.push(x.__('القسم :n بلا عنوان.', { n: i + 1 }))
    if (section.parts.length > 80) out.push(x.__('في :where أكثر من 80 جزءًا.', { where }))
    for (const p of section.parts as Part[]) {
      const kind: string = p.kind
      if (!F.PARTS.includes(kind)) { out.push(x.__('في :where جزء من نوع غير معروف.', { where })); continue }
      const empty = kind === 'p' || kind === 'note' ? p.text === '' || mbLen(p.text) > 5000
        : kind === 'list' || kind === 'checks' ? !p.items.length
        : kind === 'cols' ? !p.cols.length || p.cols.length > 6 || p.cols.some((c: Part) => c.head === '' && !c.items.length)
        : kind === 'table' ? !p.rows.length || !p.types.length
        : p.label === ''
      if (empty) out.push(x.__('في :where جزء ناقص (:kind) — اكتبه أو احذفه.', { where, kind: x.__(F.LABELS[kind]) }))
      if (!F.INPUTS.includes(kind)) continue
      if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(p.k)) out.push(x.__('مفتاح الإدخال «:k» في :where غير صالح — حروف إنجليزية وأرقام، يبدأ بحرف.', { k: p.k, where }))
      else if (keys.has(p.k)) out.push(x.__('المفتاح «:k» مكرر — لكل إدخال مفتاحه.', { k: p.k }))
      keys.add(p.k)
      if (kind === 'field' && !F.FIELD_TYPES.includes(p.type)) out.push(x.__('نوع الحقل «:label» غير معروف.', { label: p.label }))
      if (kind !== 'table') continue
      if (p.types.length > 8 || p.rows.length > 40) out.push(x.__('الجدول «:k» أكبر من المسموح (8 أعمدة و40 صفًّا).', { k: p.k }))
      if (p.types.some((t: string) => !F.CELL_TYPES.includes(t))) out.push(x.__('في الجدول «:k» عمود من نوع غير معروف.', { k: p.k }))
      if (p.types.includes('pick') && !p.picks.length) out.push(x.__('في الجدول «:k» عمود اختيار بلا خيارات.', { k: p.k }))
    }
  })
  if (form.consent === '') out.push(x.__('اكتب نص الإقرار — يوقّع عليه العميل.'))
  if (form.agree === '') out.push(x.__('اكتب نص خانة الموافقة.'))
  return [...new Set(out)]
}
/** نموذجان بنصٍّ واحد مهما اختلف ترتيبُ مفاتيحهما */
export const same = (a: Form | null, b: Form | null): boolean => {
  const canon = (v: any): any => (Array.isArray(v) ? v.map(canon) : isArr(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v), of = (f: Form | null) => (f === null ? 'null' : JU(canon(normalize(f))))
  return of(a) === of(b)
}
