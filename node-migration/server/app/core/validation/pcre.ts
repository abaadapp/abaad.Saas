/**
 * C1 — تعبيرات PCRE المكتوبة في Laravel على محرّك JavaScript بمعناها هناك لا بشبهها:
 *   - بلا ‎/u‎: PHP يطابق **بايتات**، فيُطابَق هنا على بايتات UTF-8 (latin1) والحرف العربيّ بايتان؛
 *   - ومع ‎/u‎: ‎\d \w \s‎ في PHP شاملةٌ ليونيكود (PCRE2_UCP) وفي JavaScript لاتينيّة، والنصّ الفاسد UTF-8 يردّ false؛
 *   - و`$` تطابق قبل سطرٍ أخير، و`.` تستثني ‎\n‎ وحدها، و`++`/`(?>…)` بلا رجوع.
 * ما لا يُترجَم بيقين يُطلق خطأً عند أوّل استعمال، لا نتيجةً خاطئة.
 */
import { toBytes, validUtf8 } from './php.js'

type Compiled = { re: RegExp; utf: boolean }
const cache = new Map<string, Compiled>()
const UCP: Record<string, string> = {
  d: '\\p{Nd}',
  w: '\\p{L}\\p{N}\\p{Mn}\\p{Pc}',
  s: '\\p{Z}\\t\\n\\v\\f\\r\\u0085\\u180e',
  h: '\\p{Zs}\\t\\u180e',
  v: '\\n\\v\\f\\r\\u0085\\u2028\\u2029',
}
const ASC: Record<string, string> = {
  d: '0-9',
  w: 'A-Za-z0-9_',
  s: ' \\t\\n\\v\\f\\r',
  h: ' \\t\\xa0',
  v: '\\n\\v\\f\\r\\x85',
}

function compile(pattern: string): Compiled {
  const p0 = pattern.trimStart()
  const open = p0[0]
  const close = ({ '(': ')', '[': ']', '{': '}', '<': '>' } as Record<string, string>)[open] ?? open
  const end = p0.lastIndexOf(close)
  if (/[A-Za-z0-9\\]/.test(open) || end <= 0) throw new Error(`PCRE: ${pattern}`)
  const mods = p0.slice(end + 1).trim()
  if (/[^iusxmD]/.test(mods)) throw new Error(`PCRE: معدِّلٌ غير منقول ${mods}`)
  const utf = mods.includes('u')
  const ext = mods.includes('x')
  const dot = mods.includes('s')
  const multi = mods.includes('m')
  const src = utf ? p0.slice(1, end) : toBytes(p0.slice(1, end)).toString('latin1')
  const T = utf ? UCP : ASC
  let out = ''
  let i = 0
  let atoms = 0
  let last = -1 // last: بداية الذرّة الأخيرة في out، للمحدِّد المتملّك
  const starts: number[] = []
  const lit = (c: string) => (/[\\^$.*+?()[\]{}|/]/.test(c) ? '\\' + c : c)
  const esc = (inClass: boolean): string => {
    const c = src[++i]
    i++
    if (c in T) return inClass ? T[c] : `[${T[c]}]`
    if (c.toLowerCase() in T) {
      if (inClass) throw new Error(`PCRE: \\${c} داخل صنف`)
      return `[^${T[c.toLowerCase()]}]`
    }
    if (c === 'p' || c === 'P') {
      const m = /\{\^?([A-Za-z_]+)\}|([A-Z])/y
      m.lastIndex = i
      const h = m.exec(src)
      if (!h || !utf) throw new Error('PCRE: \\p')
      i = m.lastIndex
      const name = h[1] ?? h[2]
      const negated = (c === 'P') !== (h[0][1] === '^')
      return `\\${negated ? 'P' : 'p'}{${name.length > 2 ? 'Script_Extensions=' : ''}${name}}`
    }
    if (c === 'x') {
      const m = /\{([0-9A-Fa-f]+)\}|([0-9A-Fa-f]{1,2})/y
      m.lastIndex = i
      const h = m.exec(src)
      if (!h) throw new Error('PCRE: \\x بلا أرقام')
      i = m.lastIndex
      const n = Number.parseInt(h[1] ?? h[2], 16)
      return utf ? `\\u{${n.toString(16)}}` : `\\x${n.toString(16).padStart(2, '0')}`
    }
    if (!inClass) {
      if (c === 'A') return '^'
      if (c === 'z') return '$'
      if (c === 'Z') return '(?=\\n?$)'
      if (c === 'b' || c === 'B') {
        if (utf)
          return c === 'b'
            ? `(?:(?<=[${T.w}])(?![${T.w}])|(?<![${T.w}])(?=[${T.w}]))`
            : `(?:(?<=[${T.w}])(?=[${T.w}])|(?<![${T.w}])(?![${T.w}]))`
        return '\\' + c
      }
      if (/[1-9]/.test(c)) throw new Error('PCRE: مرجعٌ خلفيّ')
    }
    if ('nrtf'.includes(c)) return '\\' + c
    if (c === '0') return '\\0'
    if (c === 'e') return '\\x1b'
    if (/[A-Za-z]/.test(c)) throw new Error(`PCRE: \\${c}`)
    return /[\\^$.*+?()[\]{}|/-]/.test(c) ? '\\' + c : c
  }
  while (i < src.length) {
    const c = src[i]
    if (ext && /\s/.test(c)) {
      i++
      continue
    }
    if (ext && c === '#') {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    if (c === '\\') {
      last = out.length
      out += esc(false)
      continue
    }
    if (c === '[') {
      last = out.length
      i++
      let body = '['
      if (src[i] === '^') {
        body += '^'
        i++
      }
      if (src[i] === ']') {
        body += '\\]'
        i++
      }
      while (src[i] !== ']') {
        if (i >= src.length) throw new Error('PCRE: صنفٌ لم يُغلق')
        if (src[i] === '[' && src[i + 1] === ':') throw new Error('PCRE: POSIX class')
        if (src[i] === '\\') body += esc(true)
        else {
          // شرطةٌ حرفيّة في آخر الصنف أو أوّله أو بعد صنفٍ مختصر
          const ch = String.fromCodePoint(src.codePointAt(i)!)
          const literalDash =
            ch === '-' &&
            (body.length <= 1 ||
              body.endsWith('[^') ||
              src[i + 1] === ']' ||
              /(?:\\p\{\w+\}|0-9|\\r|_)$/.test(body))
          body += literalDash
            ? '\\-'
            : /[[\]{}()/|^$.*+?&~!#%,:;<=>@`]/.test(ch) && ch !== '-' && /[[\]{}()/|^]/.test(ch)
              ? '\\' + ch
              : ch
          i += ch.length
        }
      }
      i++
      out += body + ']'
      continue
    }
    if (c === '(') {
      if (src.startsWith('(?>', i)) {
        starts.push(-out.length - 1)
        out += `(?=(`
        i += 3
        atoms++
        continue
      }
      starts.push(out.length)
      if (src[i + 1] === '?') {
        const m = /\(\?(?:[:=!]|<[=!]|P?<[A-Za-z_]\w*>)/y
        m.lastIndex = i
        const h = m.exec(src)
        if (!h) throw new Error('PCRE: مجموعة')
        if (/<[A-Za-z_]/.test(h[0])) atoms++
        out += h[0].replace('?P<', '?<')
        i = m.lastIndex
      } else {
        out += '('
        atoms++
        i++
      }
      continue
    }
    if (c === ')') {
      const s = starts.pop()!
      if (s < 0) {
        out += `))\\${atoms}`
        last = -s - 1
        if (starts.some((x) => x < 0)) throw new Error('PCRE: ذرّيّةٌ متداخلة')
      } else {
        out += ')'
        last = s
      }
      i++
      continue
    }
    if (
      c === '*' ||
      c === '+' ||
      c === '?' ||
      (c === '{' && /^\{\d*,?\d*\}/.test(src.slice(i)) && !/^\{,?\}/.test(src.slice(i)))
    ) {
      const raw = c === '{' ? src.slice(i, src.indexOf('}', i) + 1) : c
      const q = raw.replace('{,', '{0,')
      i += raw.length
      if (src[i] === '+') {
        // متملّك: ‎(?=(X+))\n‎
        i++
        const at = out.slice(last)
        if (/\((?!\?)/.test(at)) throw new Error('PCRE: متملّكٌ على مجموعةٍ ملتقطة')
        atoms++
        out = `${out.slice(0, last)}(?:(?=(${at}${q}))\\${atoms})`
      } else {
        out += q
        if (src[i] === '?') {
          out += '?'
          i++
        }
      }
      continue
    }
    last = out.length
    if (c === '^') out += multi ? '(?<=^|\\n)' : '^'
    else if (c === '$') out += multi ? '(?=\\n|$)' : mods.includes('D') ? '$' : '(?=\\n?$)'
    else if (c === '.') out += dot ? '[^]' : '[^\\n]'
    else if (c === '|') {
      out += '|'
      last = -1
    } else {
      const ch = String.fromCodePoint(src.codePointAt(i)!)
      out += lit(ch)
      i += ch.length
      continue
    }
    i++
  }
  return { re: new RegExp(out, (utf ? 'u' : '') + (mods.includes('i') ? 'i' : '')), utf }
}
/** preg_match: المطابقة، أو null (ومعه الخطأ على نصٍّ فاسد UTF-8 حين ‎/u‎، فهو في PHP ‏false) */
export function pregMatch(pattern: string, subject: string): RegExpExecArray | null {
  let c = cache.get(pattern)
  if (!c) cache.set(pattern, (c = compile(pattern)))
  if (c.utf) return validUtf8(subject) ? c.re.exec(subject) : null
  return c.re.exec(toBytes(subject).toString('latin1'))
}
