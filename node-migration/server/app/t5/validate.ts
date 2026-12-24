/**
 * T5-0 — مُحقِّق Laravel لمجموعة القواعد التي تحتاجها شاشات المنتجات: required, nullable, string, numeric, integer, boolean, in, min, max.
 * القوالب (الرسائل) تأتي من t5/data/constants.json المولَّد من Laravel لا من نصٍّ هنا. التقاطع مع الوسطاء:
 * TrimStrings ثمّ ConvertEmptyStringsToNull ثمّ NormalizeNumbers (t2/expense.ts) يجريها المستدعي قبل التحقّق.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'
import { normalizeNumbers } from '../t2/expense.js'

const C = JSON.parse(readFileSync(resolve(pocRoot, 't5/data/constants.json'), 'utf8'))
export const T5C = C
export { normalizeNumbers }

const len = (v: string) => [...v].length
/** is_numeric في PHP 8: مسافات بادئة/لاحقة، إشارة، كسر، أسّ؛ لا سداسيّ عشريّ */
const isNumeric = (v: any) => typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v)
/** filter_var(FILTER_VALIDATE_INT) */
const isInt = (v: any) => typeof v === 'number' ? Number.isInteger(v) : typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(0|[1-9]\d*)[ \t\n\r\v\f]*$/.test(v)
const phpStr = (v: any) => (v === null || v === undefined ? '' : v === true ? '1' : v === false ? '' : String(v))

/** TrimStrings + ConvertEmptyStringsToNull على جسم الطلب */
export function prepare(body: Record<string, any>): Record<string, any> {
  const norm = (v: any): any => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : Array.isArray(v) ? v.map(norm) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v)
  return normalizeNumbers(norm(body))
}

export type Rules = Record<string, string[]>
export function validate(input: Record<string, any>, rules: Rules, locale: 'ar' | 'en', attributes: Record<string, string> = {}): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  const tpl = C.VALIDATION[locale]
  for (const [field, list] of Object.entries(rules)) {
    const present = Object.hasOwn(input, field)
    const value = present ? input[field] : undefined
    const nullable = list.includes('nullable')
    const isNumericType = list.includes('numeric') || list.includes('integer')
    const label = attributes[field] ?? tpl.attributes?.[field] ?? field.replaceAll('_', ' ')
    const say = (key: string, extra: Record<string, string | number> = {}) => {
      let m: string = tpl[key]
      for (const [k, v] of Object.entries({ attribute: label, ...extra })) m = m.replaceAll(':' + k, String(v))
      ;(out[field] ??= []).push(m)
    }
    const size = () => (isNumericType && isNumeric(value) ? Number(value) : len(phpStr(value)))
    let stop = false // shouldStopValidating: بعد فشل قاعدةٍ ضمنيّة (required) لا تُفحص ما بعدها
    for (const rule of list) {
      if (stop) break
      const [name, param] = rule.split(':')
      if (name === 'nullable') continue
      const implicit = name === 'required'
      // presentOrRuleIsImplicit: النصّ الفارغ لا يُفحص إلّا بقاعدةٍ ضمنيّة؛ وإلّا فيلزم أن يكون الحقل موجودًا
      if (typeof value === 'string' && value.trim() === '') { if (!implicit) continue } else if (!present && !implicit) continue
      // isNotNullIfMarkedAsNullable
      if (nullable && value === null) continue
      let ok = true
      switch (name) {
        case 'required': ok = !(value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0)); if (!ok) { say('required'); stop = true } continue
        case 'string': ok = typeof value === 'string'; if (!ok) say('string'); continue
        case 'numeric': ok = isNumeric(value); if (!ok) say('numeric'); continue
        case 'integer': ok = isInt(value); if (!ok) say('integer'); continue
        case 'boolean': ok = [true, false, 0, 1, '0', '1'].includes(value); if (!ok) say('boolean'); continue
        case 'in': ok = param.split(',').includes(phpStr(value)); if (!ok) say('in'); continue
        case 'min': ok = size() >= Number(param); if (!ok) say(isNumericType ? 'min.numeric' : 'min.string', { min: param }); continue
        case 'max': ok = size() <= Number(param); if (!ok) say(isNumericType ? 'max.numeric' : 'max.string', { max: param }); continue
        default: throw new Error('قاعدة غير منقولة: ' + rule)
      }
    }
  }
  return out
}
