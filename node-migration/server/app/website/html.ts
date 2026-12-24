/** C9 — نصُّ HTML كما تعامله PHP: ‎e()‎ وstrip_tags وhtml_entity_decode(ENT_QUOTES | ENT_HTML5) */
import { HTML5 } from './html_entities.js'

const ESC: Record<string, string> = { '&': '&amp;', '"': '&quot;', "'": '&#039;', '<': '&lt;', '>': '&gt;' }
/** ‎e($x)‎ في Blade */
export const e = (v: unknown): string => (v === null || v === undefined || v === false ? '' : v === true ? '1' : String(v)).replace(/[&"'<>]/g, (c) => ESC[c])

/** أرقامٌ لا تُفكّ في HTML5: محارفُ التحكّم والبدائلُ وغيرُ المحارف */
const allowed = (n: number) => (n >= 0x20 && n <= 0x7e) || (n >= 0x09 && n <= 0x0d && n !== 0x0b) || (n >= 0xa0 && n <= 0xd7ff) || (n >= 0xe000 && n <= 0x10ffff && (n & 0xffff) !== 0xfffe && (n & 0xffff) !== 0xffff && !(n >= 0xfdd0 && n <= 0xfdef))
export const decodeEntities = (s: string): string =>
  s.replace(/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([A-Za-z0-9]+));/g, (all, dec, hex, name) => {
    if (name) return Object.hasOwn(HTML5, name) ? HTML5[name] : all
    const n = dec ? Number.parseInt(dec, 10) : Number.parseInt(hex, 16)
    return n <= 0x10ffff && allowed(n) ? String.fromCodePoint(n) : all
  })

/** ‎strip_tags($s)‎ بلا مسموحات — آلةُ حالات php_strip_tags_ex: الوسمُ حتى ‎>‎ خارج الاقتباس، والتعليقُ، و‎<?…?>‎ */
export function stripTags(s: string): string {
  let out = '', state = 0, depth = 0, quote = '', br = 0, last = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i], prev = s[i - 1] ?? ''
    if (state === 0) {
      if (c === '\0') continue
      if (c === '<') {
        if (/[ \t\n\r\v\f]/.test(s[i + 1] ?? '')) out += c
        else { state = 1; quote = ''; last = '<' }
      } else if (c === '>' && depth) depth-- // عمقٌ بقي من تعليقٍ فُتح داخل وسم
      else out += c // و‎>‎ خارج الوسم يبقى
    } else if (state === 1) {
      if (c === '<') { if (quote) continue; if (/[ \t\n\r\v\f]/.test(s[i + 1] ?? '')) continue; depth++ }
      else if (c === '>') {
        if (depth) { depth--; continue }
        if (quote) continue
        last = '>'; state = 0; quote = ''
      } else if (c === '"' || c === "'") { if (quote === '' || quote === c) quote = quote ? '' : c }
      else if (c === '!' && last === '<' && prev === '<') { state = 3; last = c }
      else if (c === '?' && prev === '<') { state = 2; br = 0 }
    } else if (state === 2) {
      if (c === '(' && last !== '"' && last !== "'") { last = '('; br++ }
      else if (c === ')' && last !== '"' && last !== "'") { last = ')'; br-- }
      else if (c === '>') {
        if (depth) { depth--; continue }
        if (quote) continue
        if (!br && prev !== '-' && last !== '"' && prev === '?') { state = 0; quote = '' }
      } else if (c === '"' || c === "'") { if (prev !== '\\') { if (last === c) last = '\0'; else if (last !== '\\') last = c; if (quote === '' || quote === c) quote = quote ? '' : c } }
    } else if (state === 3) {
      if (c === '>') { if (depth) { depth--; continue } if (quote) continue; state = 0; quote = '' }
      else if (c === '"' || c === "'") { if (prev !== '\\' && (quote === '' || quote === c)) quote = quote ? '' : c }
      else if (c === '-') { if (i >= 2 && prev === '-' && s[i - 2] === '!') state = 4 }
    } else if (c === '>') { if (!quote && prev === '-' && s[i - 2] === '-') { state = 0; quote = '' } }
  }
  return out
}
