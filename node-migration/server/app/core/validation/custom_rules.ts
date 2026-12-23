/** C1 — أصناف app/Rules الثلاثة، ودوالّ الهاتف التي تسألها إغلاقات التحقّق */
import { toAscii } from './normalise.js'
import { lower, toBytes, trim, validUtf8 } from './php.js'

const cspn = (s: string, from: number, set: RegExp) => {
  for (let i = from; i < s.length; i++) if (set.test(s[i])) return i
  return s.length
}
/** parse_url($s, PHP_URL_SCHEME) — ترجمة php_url_parse_ex2 ما يكفي للمخطّط: نصٌّ، أو null إن لم يوجد أو كان العنوان فاسدًا */
export function urlScheme(input: string): string | null {
  const s = toBytes(input).toString('latin1')
  const n = s.length
  const e = s.indexOf(':')
  // host:port بعد المخطّط قد يُفسد العنوان كلّه (false) فيضيع المخطّط
  const host = (from: number): boolean => {
    const end = cspn(s, from, /[/?#]/)
    const at = s.lastIndexOf('@', end - 1)
    if (at >= from) from = at + 1
    const v6 = s[from] === '[' && from < n && s[end - 1] === ']'
    let p = v6 ? -1 : s.lastIndexOf(':', end - 1)
    if (p >= from) {
      const port = s.slice(p + 1, end)
      if (port.length > 5) return false
      if (port.length > 0) {
        const m = /^[ \t\n\r\v\f]*[+-]?\d+/.exec(port)
        if (!m || Number(m[0]) < 0 || Number(m[0]) > 65535) return false
      }
    } else p = end
    return p - from >= 1
  }
  if (e > 0) {
    if (/^[A-Za-z0-9+.-]+$/.test(s.slice(0, e))) {
      if (e + 1 === n) return s.slice(0, e)
      if (s[e + 1] !== '/') {
        let p = e + 1
        while (p < n && /\d/.test(s[p])) p++
        if ((p === n || s[p] === '/') && p - e < 7) return null // «a.com:80» منفذٌ لا مخطّط
        return s.slice(0, e)
      }
      const scheme = s.slice(0, e)
      if (s[e + 2] !== '/' || scheme.toLowerCase() === 'file') {
        if (scheme.toLowerCase() === 'file' && s[e + 2] === '/' && s[e + 3] !== '/')
          return host(e + 3) ? scheme : null
        return scheme
      }
      return host(e + 3) ? scheme : null
    }
  }
  return null
}
/** App\Rules\SafeLink::allows */
export function safeLink(link: string): boolean {
  const raw = trim(link)
  if (raw.startsWith('/')) return !raw.startsWith('//')
  return ['https', 'http', 'mailto', 'tel'].includes(lower(urlScheme(raw) ?? ''))
}
/** filter_var(…, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) ثمّ inet_pton: البايتان الأوّلان، أو null */
function ipv6Head(s: string): [number, number] | null {
  let str = s
  let need = 8
  const v4 = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(str)
  if (v4) {
    if (v4.slice(2).some((p) => Number(p) > 255 || (p.length > 1 && p[0] === '0') || p.length > 3))
      return null
    str = v4[1] + '0:0'
  }
  if (!/^[0-9a-fA-F:]+$/.test(str) || /:::/.test(str)) return null
  const halves = str.split('::')
  if (halves.length > 2) return null
  const groups = (h: string) => (h === '' ? [] : h.split(':'))
  const a = groups(halves[0])
  const b = halves.length === 2 ? groups(halves[1]) : []
  if ([...a, ...b].some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return null
  const count = a.length + b.length
  if (halves.length === 1 ? count !== need : count >= need) return null
  const first = Number.parseInt(a[0] ?? '0', 16)
  return [first >> 8, first & 255]
}
/** App\Rules\PrinterAddress::allows */
export function printerAddress(address: string): boolean {
  const s = trim(address)
  const m = /^(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/.exec(s)
  if (m && m.slice(1).every((p) => Number(p) <= 255)) {
    const [a, b] = [Number(m[1]), Number(m[2])]
    if (
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    )
      return true
  }
  if (s.includes(':')) {
    const h = ipv6Head(s)
    if (h && ((h[0] & 0xfe) === 0xfc || (h[0] === 0xfe && (h[1] & 0xc0) === 0x80))) return true
  }
  const name = s.replace(/[A-Z]/g, (c) => c.toLowerCase())
  return (
    name.endsWith('.local') &&
    name
      .slice(0, -6)
      .split('.')
      .every((l) => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(l))
  )
}
/** App\Rules\PlatformEmailDomain::matches */
export const platformEmail = (email: string | null) =>
  email !== null && lower(trim(email)).endsWith('@abaadapp.om')

const COUNTRY = process.env.META_WHATSAPP_COUNTRY_CODE || '968'
/** App\Support\Digits::western — الأرقام وحدها، بلا الفاصلتين */
const western = (s: string) => s.replace(/[٠-٩۰-۹]/g, toAscii)
const blank = (s: string | null | undefined) => s === null || s === undefined || trim(s) === ''
/** App\Support\WhatsAppPhone::normalize */
export function whatsappPhone(raw: string | null): string | null {
  if (blank(raw)) return null
  let d = western(raw!).replace(/[^0-9]+/g, '')
  if (d === '') return null
  if (d.startsWith('00')) d = d.slice(2)
  if (d.length <= 9) d = COUNTRY + d.replace(/^0+/, '')
  return d.length >= 8 && d.length <= 15 ? d : null
}
const INVISIBLE = /[\u00A0\u2000-\u200F\u202A-\u202F\u205F\u2066-\u2069\u3000\uFEFF]/g
const M8 = 'رقم الهاتف العُماني يجب أن يتكون من 8 أرقام.'
/** App\Support\CustomerPhone::refusal — مفتاح الرسالة (يُترجَم عند الاستعمال) أو null */
export function customerPhoneRefusal(raw: string | null): string | null {
  // نصٌّ فاسد UTF-8: ‎preg_replace(/u)‎ تردّ null فيُقرأ فارغًا
  let t = trim(validUtf8(raw ?? '') ? (raw ?? '').replace(INVISIBLE, ' ') : '')
  if (t === '') return null
  t = western(t)
  if (!/^\+?[ \t\n\v\f\r]*[0-9(][0-9 \t\n\v\f\r().-]*$/.test(t) || !/[0-9]/.test(t))
    return 'رقم الهاتف لا يقبل إلّا الأرقام والمسافات والشرطة، و+ في أوّله.'
  const d = t.replace(/[^0-9]+/g, '')
  const omani = (l: string) => (l.length === 8 ? null : M8)
  const foreign =
    'الرقم الدولي غير صحيح — بعد + أو 00 يُكتب مفتاح الدولة ثمّ الرقم، من 9 إلى 15 خانة، مثل +971501234567.'
  if (t.startsWith('+') || d.startsWith('00')) {
    const i = t.startsWith('+') ? d : d.slice(2)
    if (i.startsWith('968')) return omani(i.slice(3))
    if (i.startsWith('0') || i.length < 8 || i.length > 15) return foreign
    return i.length === 8 &&
      !['290', '500', '676', '677', '682', '686', '688'].includes(i.slice(0, 3))
      ? 'هذا رقمٌ عُمانيٌّ بلا مفتاحه — اكتبه +968 ثمّ الأرقام الثمانية، أو اكتب الرقم الدولي كاملًا بمفتاح دولته.'
      : null
  }
  if (d.length > 9 && d.startsWith('968')) return omani(d.slice(3))
  if (COUNTRY !== '968') return whatsappPhone(d) !== null ? null : foreign
  if (d.length > 8)
    return `${M8} أمّا الرقم الدولي فيُكتب بـ + أو 00 ثمّ مفتاح الدولة، مثل +971501234567 أو 00971501234567.`
  return omani(d)
}
