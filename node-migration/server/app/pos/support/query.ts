/** C5 — Symfony HeaderUtils::parseQuery ← normalizeQueryString: اسمُ المفتاح يُحفظ كما هو («a.b»، «a b») حيث يبدّله parse_str شرطةً سفليّة، بحيلة Symfony نفسها (الاسمُ ستّ عشريًّا) */
import { parseStr, urldecode } from '../../core/validation/normalise.js'
import { PhpArray } from '../../core/validation/php.js'
import { httpBuildQuery, rawurlencode } from '../../settings/php.js'

const hex = (s: string) => Buffer.from(s).toString('hex'), plain = (s: string) => Buffer.from(s, 'hex').toString()
const uncut = (s: string) => s.split('\0')[0]
export function normaliseQuery(raw: string): string {
  const named = raw.split('&').map((part) => {
    const v = uncut(part), eq = v.indexOf('=')
    const k = uncut(urldecode(eq < 0 ? v : v.slice(0, eq))).replace(/^ +/, ''), at = k.indexOf('[')
    return (at < 0 ? hex(k) : hex(k.slice(0, at)) + rawurlencode(k.slice(at))) + (eq < 0 ? '' : v.slice(eq))
  })
  const rows = [...parseStr(named.join('&')).entries()].map(([key, v]) => { const k = String(key), i = k.indexOf('_'); return [i < 0 ? plain(k) : plain(k.slice(0, i)) + '[' + k.slice(i + 1), v] as const })
  // ksort: مفتاحان عدديّان يُقارَنان عددًا، وغيرُهما بايتًا بايتًا
  const whole = (k: string) => /^(0|-?[1-9]\d{0,17})$/.test(k)
  return rows.sort(([a], [b]) => (whole(a) && whole(b) ? Number(a) - Number(b) : Buffer.compare(Buffer.from(a), Buffer.from(b)))).map(([k, v]) => httpBuildQuery(PhpArray.of([[k, v]]))).filter(Boolean).join('&')
}
