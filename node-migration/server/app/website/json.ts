/** C9 — قراءةُ إعداداتٍ مخزَّنةٍ نصَّ JSON كما تقرؤها PHP (مصفوفاتٌ مرتّبة، int غيرُ float) وكتابتُها كما تكتبها json_encode */
import { fromJs, isArr, isInt, isNumeric, isScalar, jsonDecode, PhpArray, str, trim, truthy, type PhpValue } from '../core/validation/php.js'
import { ValidationException } from '../core/validation/index.js'
import type { Ctx } from '../settings/http.js'
import type { Settings } from './base.js'

/** من يُحفظ له ومن يُقرأ له */
export type Shop = Pick<Ctx, 'bid' | 't' | 'locale'>
/** متجرٌ وإعداداتُ موقعه (المنشورةُ، أو المسودةُ في المعاينة) */
export type Site = { bid: number; site: Settings }

/** ‎json_decode($raw, true)‎ ولا شيءَ على المشوَّه */
export function decode(raw: string): PhpValue { try { return jsonDecode(raw) } catch { return null } }
/** ‎$a[$k] ?? null‎ — والنصُّ يُقرأ بايتُه */
export function at(v: PhpValue | undefined, k: string | number): PhpValue {
  if (isArr(v)) return v.get(k) ?? null
  return typeof v === 'string' && typeof k === 'number' ? (v[k] ?? null) : null
}
export const isList = (v: PhpValue): v is PhpArray => isArr(v) && v.isList()
/** ‎is_scalar($v) ? trim((string) $v) : ''‎ */
export const text = (v: PhpValue): string => (isScalar(v) ? trim(str(v)) : '')
/** ومثلُه لما تُكتب فيه أسطر */
export const lines = (v: PhpValue): string => (isScalar(v) ? trim(str(v).replaceAll('\r\n', '\n')) : '')
export const string = (v: PhpValue): string => (typeof v === 'string' ? v : '')
/** ‎$v ?? $d‎ ثمّ filter_var(FILTER_VALIDATE_BOOL) */
export const flag = (v: PhpValue, dflt: boolean): boolean => (v === null ? dflt : isScalar(v) && /^(1|true|on|yes)$/i.test(str(v).trim()))
/** ‎(bool) ($v ?? $d)‎ */
export const bool = (v: PhpValue, dflt: boolean): boolean => (v === null ? dflt : truthy(v))
/** ‎(int)‎ لمعرّفٍ من أرقام؛ ما فوق المدى الآمن لا صفَّ له في القاعدة */
export const intval = (s: string): number => Math.min(Number(s), Number.MAX_SAFE_INTEGER)
/** ‎is_int($v) || (is_string($v) && preg_match('/^[1-9]\d{0,18}$/', $v))‎ */
export const isId = (v: PhpValue): boolean => isInt(v) || (typeof v === 'string' && /^[1-9]\d{0,18}$/.test(v))
export const idOf = (v: PhpValue): number => (typeof v === 'string' ? intval(v) : Number(v))
/** ‎is_numeric($v) ? (int) $v : 0‎ */
export const looseInt = (v: PhpValue): number => { const n = isNumeric(v) ? Math.trunc(Number(str(v))) : 0; return Number.isFinite(n) ? n : 0 }
export const uniq = <T>(list: T[]): T[] => [...new Set(list)]
/** ‎array_values(array_filter(array_map('trim', explode(',', $raw)), fn ($t) => $t !== ''))‎ */
export const tokens = (raw: string): string[] => raw.split(',').map(trim).filter((t) => t !== '')
/** ‎json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)‎ */
export const encode = (v: unknown): string => JSON.stringify(v).replace(/[\u2028\u2029]/g, (c) => (c === '\u2028' ? '\\u2028' : '\\u2029'))
/** المفتاحُ ورسالتُه المترجَمة */
export const refuse = (c: Shop, key: string, message: string): never => { throw ValidationException.withMessages({ [key]: message }, c.locale) }
export { fromJs, isArr, isInt, isNumeric, isScalar, PhpArray, str, trim, truthy, type PhpValue }
