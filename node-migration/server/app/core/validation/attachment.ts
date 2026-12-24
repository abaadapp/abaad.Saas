/**
 * C1 — App\Rules\RealAttachment وApp\Support\SafeAttachment (‏#478): نوعُ المرفق من بايتاته يوافق امتدادَ اسمه. PDF صارمٌ في الاتجاهين، والصورةُ بأيّ امتداد صورةٍ مسموح.
 * الموضعُ الواحد للقاعدة ولكشف النوع: يستورده C6 وC11 بدل نسختيهما. وتمييزُ PDF داخل النصّ (isJson وisCsv وSTRONGER) من عمل C11، نُقل إلى هنا.
 */
import { UploadedFile } from './files.js'
import { sniffMime } from './mime.js'
import type { PhpValue } from './php.js'
import { RuleObject, type Fail } from './rule.js'
import { trans } from './translator.js'
import type { Validator } from './validator.js'

const HEAD = 8192
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'heic']
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'image/heic', 'image/heif']
/** علاماتُ HEIC/HEIF في صندوق ftyp */
const BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']

const BOM = '(?:\\xef\\xbb\\xbf)?'
const starts = (prefix: string, words: string, flags = '') =>
  new RegExp(`^${prefix}(?:${words})`, flags)
export function isJson(file: Buffer): boolean {
  if (!/^\s*[[{]/.test(file.toString('latin1', 0, 256))) return false
  try {
    JSON.parse(file.toString('utf8'))
    return true
  } catch {
    return false
  }
}
/** ‎is_csv‎: سطران فأكثر في كلٍّ منها عددُ الفواصل نفسُه، ولا يُنظر بعد العاشر */
export function isCsv(file: Buffer): boolean {
  const s = file.toString('latin1')
  let [fields, first, lines] = [0, 0, 0]
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"') {
      // إلى الاقتباس الذي يغلقه، والمزدوجُ منه
      let closing = false
      for (i++; i < s.length; i++) {
        if (s[i] === '"') closing = !closing
        else if (closing) break
      }
      i--
    } else if (s[i] === ',') fields++
    else if (s[i] === '\n') {
      if (++lines === 10) return first === fields
      if (first === 0) first = fields
      if (fields === 0 || fields !== first) return false
      fields = 0
    }
  }
  return lines >= 2
}
/** وأنواعٌ أقوى من توقيع PDF في داخل النصّ */
const STRONGER = [
  starts(BOM, '<html>|<!doctype\\s+html|<!--[^]*?(?:<html>|<!doctype\\s+html)', 'i'),
  starts(`${BOM}\\s*`, '<!DOCTYPE svg'),
  starts(BOM, '<\\?xml version="|(?:Received|Return-Path|Relay-Version):|Article|#!/bin/(?:ba)?sh\\s|#!/usr/bin/env node'),
  starts('', 'BEGIN:VCARD', 'i'),
  starts('', '%!|\\{\\\\rtf[^]|BEGIN:VCALENDAR\\n|ID;P'),
  starts(`${BOM}\\s*`, 'P[23]\\s'),
]
const latin = (file: Buffer) => file.toString('latin1', 0, 4096)
/** توقيعُ PDF في داخل النصّ لا في أوّله، والملفُّ نوعٌ آخر عند libmagic */
const hidesPdf = (file: Buffer): boolean =>
  !/^(?:\xef\xbb\xbf|\n)?%PDF-/.test(latin(file)) &&
  (isJson(file) || isCsv(file) || STRONGER.some((r) => r.test(latin(file))))
/** وعكسُه: ما أوّلُه ‎<svg‎ وفيه توقيعُ PDF ملفُّ PDF عنده */
const svgPdf = (file: Buffer): boolean =>
  /^<svg[^]*%PDF-/.test(file.toString('latin1', 0, 1029)) && !isCsv(file)

/** ‎SafeAttachment::detect‎: النوعُ من أوّل البايتات، أو null لما ليس من القائمة */
export function detect(file: Buffer): string | null {
  const head = file.subarray(0, HEAD)
  if (
    head.length >= 12 &&
    head.toString('latin1', 4, 8) === 'ftyp' &&
    BRANDS.includes(head.toString('latin1', 8, 12))
  )
    return 'image/heic'
  const mime = sniffMime(head)
  if (mime === 'application/pdf' && hidesPdf(head)) return null
  if (mime === 'image/svg+xml' && svgPdf(head)) return 'application/pdf'
  return mime !== null && TYPES.includes(mime) ? mime : null
}
/** ‎SafeAttachment::accepts‎ */
export function accepts(file: UploadedFile): boolean {
  const ext = file.clientExtension().toLowerCase()
  if (!EXTENSIONS.includes(ext) || !file.hasPath()) return false
  const type = detect(file.bytes())
  return type !== null && (ext === 'pdf') === (type === 'application/pdf')
}
export class RealAttachment extends RuleObject {
  readonly php = 'App\\Rules\\RealAttachment'
  validate(_: string, value: PhpValue, fail: Fail, v: Validator) {
    if ((value as unknown) instanceof UploadedFile && !accepts(value as unknown as UploadedFile))
      fail(
        trans(
          v.locale,
          'محتوى الملفّ لا يطابق صيغته — ارفع صورةً أو PDF حقيقيًّا (JPG، PNG، PDF، WEBP، HEIC).'
        )
      )
  }
}
