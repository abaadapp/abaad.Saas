/**
 * T2 — ما بقي مشتركًا من «تسجيل مصروف» بعد انتقاله إلى purchases/expenses/store.ts: ثوابتُه، وترميزُ بصمته، ووسيطُ NormalizeNumbers الذي تقرؤه الصندوقُ والمخزون.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'

export const E = JSON.parse(readFileSync(resolve(pocRoot, 't2/data/constants.json'), 'utf8'))

/** json_encode(…, JSON_UNESCAPED_UNICODE) — الشرطة المائلة تُهرَّب وU+2028/9 */
export function phpJson(v: any): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16))
  if (typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(phpJson).join(',') + ']'
  return '{' + Object.entries(v).map(([k, x]) => phpJson(k) + ':' + phpJson(x)).join(',') + '}'
}


/** Numerals::toAscii */
const toAscii = (v: string) => [...v].map((ch) => (Object.hasOwn(E.DIGIT_MAP, ch) ? E.DIGIT_MAP[ch] : ch)).join('')
/** NormalizeNumbers::normalize */
function normalizeNumber(orig: string): string {
  let v = toAscii(orig).trim()
  if (v === '') return v
  v = v.replaceAll('،', ',').replaceAll(' ', '').replaceAll('\u00a0', '').replaceAll("'", '')
  const hasDot = v.includes('.'); const hasComma = v.includes(',')
  if (hasDot && hasComma) {
    v = v.lastIndexOf(',') > v.lastIndexOf('.') ? v.replaceAll('.', '').replaceAll(',', '.') : v.replaceAll(',', '')
  } else if (hasComma) {
    v = v.split(',').length - 1 === 1 ? v.replace(',', '.') : v.replaceAll(',', '')
  } else if (hasDot && v.split('.').length - 1 > 1) {
    const parts = v.split('.'); const dec = parts.pop()
    v = parts.join('') + '.' + dec
  }
  return /^-?\d+(\.\d+)?$/.test(v) ? v : orig
}
/** وسيط NormalizeNumbers: كلّ نصٍّ غير فارغ تُحوَّل أرقامه، وحقول المال تُوحَّد صيغتها — عدا ما في اسمه password/secret/token */
export function normalizeNumbers(input: any, key = ''): any {
  if (Array.isArray(input)) return input.map((v, i) => normalizeNumbers(v, String(i)))
  if (input !== null && typeof input === 'object') return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, normalizeNumbers(v, k)]))
  if (typeof input !== 'string' || input === '' || E.NUMBER_UNTOUCHED.some((n: string) => key.toLowerCase().includes(n))) return input
  const ascii = toAscii(input)
  return E.NUMBER_FIELDS.includes(key) ? normalizeNumber(ascii) : ascii
}
