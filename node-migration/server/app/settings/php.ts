/** C4 — ما يلزم القسمَ من PHP: ترميزُ الاستعلام وصيغُ الأعداد والتواريخ */
import {
  fromBytes,
  isArr,
  PhpArray,
  smartCompare,
  str,
  toBytes,
  validUtf8,
  type PhpValue,
} from '../core/validation/php.js'
import { parseStr as parse, urldecode } from '../core/validation/normalise.js'
import { rawurlencode as encode } from '../t5/php.js'

/** ‎rawurlencode‎: بايتًا بايتًا إن حمل النصُّ ما ليس UTF-8 (‎encodeURIComponent‎ ترميه) */
export const rawurlencode = (s: string): string =>
  validUtf8(s)
    ? encode(s)
    : [...toBytes(s)]
        .map((b) => {
          const c = String.fromCharCode(b)
          return /[\w.~-]/.test(c) ? c : `%${b.toString(16).toUpperCase().padStart(2, '0')}`
        })
        .join('')

/** ‎http_build_query($data, '', '&', PHP_QUERY_RFC3986)‎ — null يسقط والمصفوفاتُ بأقواسها */
export function httpBuildQuery(data: PhpArray, prefix = ''): string {
  const out: string[] = []
  for (const [k, v] of data.entries()) {
    const key = prefix ? `${prefix}%5B${rawurlencode(String(k))}%5D` : rawurlencode(String(k))
    if (v === null) continue
    const part = isArr(v) ? httpBuildQuery(v, key) : `${key}=${rawurlencode(str(v))}`
    if (part) out.push(part)
  }
  return out.join('&')
}
/** ‎ksort‎: مفتاحان رقميّان يُقارَنان عددًا (صحيحين كانا أو نصّين)، وما سواهما حرفًا */
const byKey = ([a]: [string, unknown], [b]: [string, unknown]) => smartCompare(a, b)
/**
 * Symfony ‎Request::normalizeQueryString‎: ‎HeaderUtils::parseQuery‎ ثمّ ‎ksort‎ ثمّ ‎http_build_query‎.
 * ‎parse_str‎ وحدها تجعل النقطةَ والمسافةَ في أوّل المفتاح شرطةً سفليّة؛ وSymfony تُرمّز أوّلَه بالستّ عشريّ قبلها وتفكّه بعدها فيبقى كما كُتب.
 */
export function parseStr(raw: string): string {
  const cut = (s: string) => (s.includes('\0') ? s.slice(0, s.indexOf('\0')) : s)
  const parts = raw.split('&').map((part) => {
    const text = cut(part)
    const eq = text.indexOf('=')
    const key = cut(urldecode(eq < 0 ? text : text.slice(0, eq))).replace(/^ +/, '')
    const at = key.indexOf('[')
    const head = toBytes(at < 0 ? key : key.slice(0, at)).toString('hex')
    return head + (at < 0 ? '' : rawurlencode(key.slice(at))) + (eq < 0 ? '' : text.slice(eq))
  })
  const plain = (hex: string) => fromBytes(Buffer.from(hex, 'hex'))
  return [...parse(parts.join('&')).entries()]
    .map(([k, v]): [string, PhpValue] => {
      const key = String(k)
      const at = key.indexOf('_') // قوسٌ لم يُغلق: كتبته parse_str شرطةً
      return [at < 0 ? plain(key) : `${plain(key.slice(0, at))}[${key.slice(at + 1)}`, v]
    })
    .sort(byKey)
    .map(([k, v]) => httpBuildQuery(PhpArray.of([[k, v]])))
    .filter(Boolean)
    .join('&')
}
