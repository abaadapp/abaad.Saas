import { phpDouble } from '../php_serialize.js'

/** mb_strwidth: عرضُ حروف شرق آسيا 2 وما عداها 1 (والحركاتُ العربيّة 1 كذلك) */
const wide = (c: number) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x11a3 && c <= 0x11a7) || (c >= 0x11fa && c <= 0x11ff) || (c >= 0x2329 && c <= 0x232a) || (c >= 0x2e80 && c <= 0x303e) || (c >= 0x3041 && c <= 0xa4cf) || (c >= 0xa960 && c <= 0xa97c) || (c >= 0xac00 && c <= 0xd7fb) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe10 && c <= 0xfe19) || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f000 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd)
/** Str::limit */
export function strLimit(s: string, limit: number, end = '...'): string {
  let w = 0; let cut = 0; let over = false
  for (const ch of s) { const n = wide(ch.codePointAt(0)!) ? 2 : 1; if (w + n > limit) { over = true; break } w += n; cut += ch.length }
  return over ? s.slice(0, cut).replace(/[ \t\n\r\0\x0B]+$/, '') + end : s
}
/** json_decode($s, true) لما سيُعاد كتابتُه: كلُّ عددٍ يبقى بالنصّ الذي تكتبه به json_encode (1.50 ← 1.5، و2.0 ← 2، وما فوق int64 عائم) */
export const jsonDecode = (s: string): any => (JSON as any).parse(s, (_k: string, v: any, c?: { source: string }) => {
  if (typeof v !== 'number' || !c) return v
  const int = /^-?\d+$/.test(c.source) && c.source !== '-0' && BigInt.asIntN(64, BigInt(c.source)) === BigInt(c.source)
  return Number.isSafeInteger(v) && int ? v : (JSON as any).rawJSON(int ? c.source : phpDouble(v, 'e'))
})
/** json_encode بالعلامات الافتراضيّة */
export const jsonEncode = (v: any): string => JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => (c === '\u007f' ? c : '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))).replace(/\//g, '\\/')
