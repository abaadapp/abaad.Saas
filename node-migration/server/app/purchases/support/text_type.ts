/** C11 — ما يسمّيه libmagic من ملفّات النصّ قبل «نصٍّ عاديّ»: JSON ثمّ CSV ثمّ ما تعرفه قواعدُه من أوّله */
import { sniffMime } from '../../core/validation/mime.js'
import { isText } from './plain_text.js'

const BOM = '(?:\\xef\\xbb\\xbf)?'
const starts = (prefix: string, words: string, flags = '') => new RegExp(`^${prefix}(?:${words})`, flags)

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
  return first > 0 && lines >= 2
}
/** أنواعٌ لا يقبلها قارئُ CSV */
const NAMED = [
  starts(BOM, '<\\?xml|<\\?php|<svg', 'i'),
  starts(BOM, '(?:From|Received|Return-Path|Date|Relay-Version|Path|Xref):|Article|0 HEAD|#!/bin/(?:ba)?sh\\s|#!/usr/bin/(?:php|python)[^]|#!/usr/bin/env node'),
  starts(BOM, '@echo off', 'i'),
  starts(`${BOM}\\s*`, 'diff |Index:|\\\\input|\\\\documentclass|\\[InternetShortcut\\]|P[23]\\s'),
  starts(BOM, '(?:[^]*?\\n)?(?:#include|from \\w+ import )'),
  starts('', 'BEGIN:VCARD', 'i'),
  starts('', '%!|\\{\\\\rtf[^]|BEGIN:VCALENDAR\\n|ID;P[^]{2}'),
  // ‎search/1‎: في أوّل حرفٍ أو ثانيه، لا بعد كلّ فراغ
  starts(BOM, "[^]?'?\\.?\\\\\""),
]
/** وأنواعٌ أقوى من توقيع PDF في داخل النصّ */
const STRONGER = [
  starts(BOM, '<html>|<!doctype\\s+html|<!--[^]*?(?:<html>|<!doctype\\s+html)', 'i'),
  starts(`${BOM}\\s*`, '<!DOCTYPE svg'),
  starts(BOM, '<\\?xml version="|(?:Received|Return-Path|Relay-Version):|Article|#!/bin/(?:ba)?sh\\s|#!/usr/bin/env node'),
  starts('', 'BEGIN:VCARD', 'i'),
  starts('', '%!|\\{\\\\rtf[^]|BEGIN:VCALENDAR\\n|ID;P'),
  starts(`${BOM}\\s*`, 'P[23]\\s'),
]
const head = (file: Buffer) => file.toString('latin1', 0, 4096)
/** ‎Csv::canRead‎: نصٌّ عاديٌّ أو HTML أو CSV */
export const csvReadable = (file: Buffer): boolean => isText(file) && !isJson(file) && (isCsv(file) || (sniffMime(file) === null && !NAMED.some((r) => r.test(head(file)))))
/** توقيعُ PDF في داخل النصّ لا في أوّله، والملفُّ نوعٌ آخر عند libmagic */
export const hidesPdf = (file: Buffer): boolean =>
  !/^(?:\xef\xbb\xbf|\n)?%PDF-/.test(head(file)) && (isJson(file) || isCsv(file) || STRONGER.some((r) => r.test(head(file))))
/** وعكسُه: ما أوّلُه ‎<svg‎ وفيه توقيعُ PDF ملفُّ PDF عنده */
export const svgPdf = (file: Buffer): boolean => /^<svg[^]*%PDF-/.test(file.toString('latin1', 0, 1029)) && !isCsv(file)
