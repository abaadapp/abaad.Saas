/** C1 — مترجم Laravel لما يحتاجه المحقّق: أسطر `validation.*` باللغتين مع الرجوع إلى الإنجليزيّة، وقاموس lang/en.json، و`__()` ببدائلها */
import { tr } from '../../t5/lang.js'
import { LINES } from './lang_data.js'
import { ucfirst, upper } from './php.js'

export const FALLBACK = 'en'
/** قاموس JSON للغة: العربيّة بلا ملفّ */
const json = (locale: string, key: string): string | null => {
  const v = tr(locale, key)
  return v !== key || locale === 'en' ? (v === key ? null : v) : null
}

/** ‎strtr($line, [':Key' => …, ':KEY' => …, ':key' => …])‎ — الأطول أوّلًا، ومرورٌ واحد */
export function replaceLine(line: string, replace: Record<string, unknown>): string {
  const map = new Map<string, string>()
  for (const [k, v] of Object.entries(replace)) {
    const s = v === null || v === undefined ? '' : String(v)
    map.set(`:${ucfirst(k)}`, ucfirst(s))
    map.set(`:${upper(k)}`, upper(s))
    map.set(`:${k}`, s)
  }
  if (!map.size) return line
  const keys = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'))
  return line.replace(new RegExp(keys.join('|'), 'g'), (m) => map.get(m)!)
}
/** `__($key, $replace)` في Laravel */
export const trans = (locale: string, key: string, replace: Record<string, unknown> = {}): string =>
  replaceLine(json(locale, key) ?? key, replace)

function lookup(locale: string, item: string): string | Record<string, any> | null {
  const root = LINES[locale]
  if (!root) return null
  if (Object.hasOwn(root, item)) return ok(root[item])
  let cur: any = root
  for (const seg of item.split('.')) {
    if (cur !== null && typeof cur === 'object' && Object.hasOwn(cur, seg)) cur = cur[seg]
    else return null
  }
  return ok(cur)
}
const ok = (v: any) =>
  typeof v === 'string' || (v !== null && typeof v === 'object' && Object.keys(v).length > 0)
    ? v
    : null
/** ‎$translator->get("validation.$item")‎ — المفتاح نفسه إن لم يوجد */
export function validationLine(locale: string, item: string): string | Record<string, any> {
  if (!item.includes('::'))
    for (const l of new Set([locale, FALLBACK])) {
      const v = lookup(l, item)
      if (v !== null) return v || `validation.${item}`
    }
  return `validation.${item}`
}
/** ‎$translator->choice('(and :count more errors)', n)‎ */
export function moreErrors(locale: string, n: number): string {
  const key = `(and :count more ${n === 1 ? 'error' : 'errors'})`
  return replaceLine(json(locale, key) ?? json(FALLBACK, key) ?? key, { count: n })
}
