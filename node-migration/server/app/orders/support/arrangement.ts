/** C8 — app/Support/CustomArrangement.php::view: لقطةُ الطلب المخصَّص كما تُعرض، والقديمةُ (قبل النسخة 2) بحقولها الثلاثة */
import { ln } from '../../reports/context.js'
import type { Locale } from '../../reports/php.js'
import { C } from '../constants.js'
import { isFilled, phpBool } from './php.js'

type Row = Record<string, any>
type Field = { label: string; internal: boolean; values: string[] }
const isObject = (v: unknown): v is Row => v !== null && typeof v === 'object'
function legacy(details: Row): Row[] {
  const out: Row[] = []
  for (const [key, [ar, en, internal]] of Object.entries(C.LEGACY_FIELDS)) {
    const raw = details[key] ?? null
    const list = isObject(raw) ? Object.values(raw) : isFilled(raw) ? [raw] : []
    const values = list.map((v) => ({ label: String(v ?? '').trim() })).filter((v) => v.label)
    if (values.length) out.push({ label: ar, label_en: en, internal, values })
  }
  return out
}
export function view(l: Locale, details: Row) {
  const old = Math.trunc(Number(details.v ?? 1)) < 2
  const fields: Row[] = old ? legacy(details) : Object.values(details.fields ?? {})
  const name = (x: Row | null | undefined, ar: string, en: string) =>
    isObject(x) ? ln(l, x[ar] ?? null, x[en] ?? null) : null
  return {
    template: name(details.template, 'name', 'name_en'),
    fields: fields.map(
      (f): Field => ({
        label: ln(l, f.label ?? null, f.label_en ?? null),
        internal: phpBool(f.internal),
        values: Object.values((f.values ?? {}) as Row).map((v) =>
          ln(l, v.label ?? null, v.label_en ?? null)
        ),
      })
    ),
  }
}
