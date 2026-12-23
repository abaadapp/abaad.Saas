/** C4 — ما يلزم القسمَ من PHP: ترميزُ الاستعلام وصيغُ الأعداد والتواريخ */
import { isArr, PhpArray, str } from '../core/validation/php.js'
import { parseStr as parse } from '../core/validation/normalise.js'
import { rawurlencode } from '../t5/php.js'
export { rawurlencode }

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
/** Symfony Request::normalizeQueryString: ‎parse_str‎ ثمّ ‎ksort‎ ثمّ ‎http_build_query‎ */
export function parseStr(raw: string): string {
  const data = parse(raw)
  const keys = [...data.entries()]
    .map(([k]) => k)
    .sort((a, b) => Buffer.compare(Buffer.from(String(a)), Buffer.from(String(b))))
  return keys
    .map((k) => httpBuildQuery(PhpArray.of([[k, data.get(k)!]])))
    .filter(Boolean)
    .join('&')
}
