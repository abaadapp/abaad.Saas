/** C5 — CustomArrangement: ما حُفظ على البند من طلبٍ مخصّص — عرضُه، واستعادتُه إلى السلّة */
import { filled } from '../../reports/php.js'
import { phpInt, phpTrim } from '../../t5/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { ln } from './shop.js'
import type { Row } from './work.js'

export type Details = Record<string, any>
const list = (v: unknown): any[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [])
/** حقولُ النسخة الأولى (ألوان، تغليف، ملاحظات) بشكل حقول القوالب */
export function legacyAsFields(d: Details): Row[] {
  const out: Row[] = []
  for (const [key, [label, label_en, internal]] of Object.entries(C.CUSTOM_LEGACY as unknown as Record<string, [string, string, boolean]>)) {
    const raw = d[key] ?? null
    const many = raw !== null && typeof raw === 'object'
    const values = many
      ? list(raw).map((v) => ({ label: phpTrim(String(v ?? '')), label_en: null })).filter((v) => v.label !== '')
      : raw !== null && (typeof raw !== 'string' || filled(raw)) ? [{ label: phpTrim(String(raw)), label_en: null }] : []
    if (values.length) out.push({ label, label_en, type: many ? C.FIELD.MULTI_SELECT : C.FIELD.SHORT_TEXT, internal, values })
  }
  return out
}
export function view(c: Pick<Ctx, 'locale'>, details: Details | null) {
  const d = details ?? {}
  const fields = phpInt(d.v ?? 1) < C.CUSTOM.SNAPSHOT_VERSION ? legacyAsFields(d) : list(d.fields)
  const named = (v: any, key: string) => (v === undefined || v === null ? null : ln(c, v[key] ?? null, v[key + '_en'] ?? null))
  return {
    template: named(d.template, 'name'), base_label: named(d.base_label, 'label'),
    base_value: (d.base_value ?? null) !== null ? Number(d.base_value) : (d.flower_value ?? null) !== null ? Number(d.flower_value) : null,
    fields: fields.map((f) => ({ label: ln(c, f.label ?? null, f.label_en ?? null), internal: Boolean(f.internal ?? false), values: list(f.values).map((v) => ln(c, v.label ?? null, v.label_en ?? null)) })),
  }
}
export function resumeFields(details: Details | null): { field_id: number; value: unknown }[] {
  return list(details?.fields).flatMap((f) => {
    const id = phpInt(f.id ?? 0)
    if (id < 1) return []
    const values = list(f.values)
    const value = (C.FIELD.OPTION_TYPES as string[]).includes(f.type) ? values.map((v) => phpInt(v.option_id ?? 0)).filter(Boolean) : f.type === C.FIELD.CHECKBOX ? values.length > 0 : String(values[0]?.label ?? '')
    return [{ field_id: id, value }]
  })
}
/** بندٌ مخصّص: لا صنفَ له وله تفاصيل */
export const isCustom = (item: Row): boolean => item.product_id === null && item.custom_details !== null
