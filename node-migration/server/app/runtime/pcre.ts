import { Unsupported } from './core.js'
/** C15 — أنماطُ PCRE كما كُتبت في Laravel ← RegExp. ما لا مقابل له يرمي ولا يُقارَب. */
const cache = new Map<string, RegExp>()
export function re(p: string, global = true): RegExp {
  const key = (global ? 'g' : '') + p
  const hit = cache.get(key)
  if (hit) {
    hit.lastIndex = 0
    return hit
  }
  const open = p[0]
  const close = ({ '(': ')', '{': '}', '[': ']', '<': '>' } as Record<string, string>)[open] ?? open
  const end = p.lastIndexOf(close)
  const flags = p.slice(end + 1)
  const src = p.slice(1, end)
  if (/[^uimsDx]/.test(flags)) throw new Unsupported('pcre flags: ' + p)
  const u = flags.includes('u')
  const x = flags.includes('x')
  const multi = flags.includes('m')
  const S = u ? '\\s\\x85' : ' \\t\\n\\r\\f\\v'
  const D = u ? '\\p{Nd}' : '0-9'
  const W = u ? '\\p{L}\\p{N}\\p{M}\\p{Pc}' : 'A-Za-z0-9_'
  let out = ''
  let cls = false
  let from = 0 // موضعُ بداية الفئة في الناتج: «]» أوّلَها حرفٌ لا إغلاق
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (c === '\\') {
      const n = src[++i]
      const set = { s: S, d: D, w: W, h: ' \\t\\xA0' }[n] as string | undefined
      if (set) out += cls ? set : `[${set}]`
      else if ({ S: 1, D: 1, W: 1, H: 1 }[n]) {
        const neg = { S, D, W, H: ' \\t\\xA0' }[n as 'S']
        if (cls) throw new Unsupported('pcre negated class in class: ' + p)
        out += `[^${neg}]`
      } else if (n === 'R') out += '(?:\\r\\n|\\n|\\r|\\f|\\v|\\x85|\\u2028|\\u2029)'
      else if (n === 'A') out += '(?<![\\s\\S])'
      else if (n === 'z') out += '(?![\\s\\S])'
      else if (n === 'Z') out += '(?=\\n?(?![\\s\\S]))'
      else if (n === 'x' && src[i + 1] === '{') {
        const e = src.indexOf('}', i)
        out += `\\u{${src.slice(i + 2, e)}}`
        i = e
      } else if (n === 'b' && u && !cls) out += `(?:(?<=[${W}])(?![${W}])|(?<![${W}])(?=[${W}]))`
      else if (n === 'X') throw new Unsupported('pcre \\X: ' + p)
      else if (/[A-Za-z0-9]/.test(n)) {
        out += '\\' + n
        if ((n === 'p' || n === 'P') && src[i + 1] === '{') {
          const e = src.indexOf('}', i)
          const name = src.slice(i + 2, e)
          out += /^(Arabic|Latin|Han|Hebrew|Cyrillic|Greek|Common|Inherited)$/.test(name)
            ? `{Script=${name}}`
            : `{${name}}`
          i = e
        } else if ((n === 'p' || n === 'P') && /[A-Z]/.test(src[i + 1] ?? ''))
          out += `{${src[++i]}}`
      } else out += /[\^$\\.*+?()[\]{}|/]/.test(n) || (n === '-' && cls) ? '\\' + n : n
      continue
    }
    if (cls) {
      if (c === ']' && !/^\[\^?$/.test(out.slice(from))) cls = false
      out += c === '[' || (c === ']' && cls) ? '\\' + c : c
      continue
    }
    if (c === '[') {
      cls = true
      from = out.length
      out += c
    } else if (x && /\s/.test(c)) continue
    else if (x && c === '#') while (i < src.length && src[i] !== '\n') i++
    else if (c === '$' && !multi)
      out += flags.includes('D') ? '(?![\\s\\S])' : '(?=\\n?(?![\\s\\S]))'
    else if (c === '^' && !multi) out += '(?<![\\s\\S])'
    else if (c === '(' && src.startsWith('(?P<', i)) {
      out += '(?<'
      i += 3
    } else if (/[+*?}]/.test(c) && src[i + 1] === '+') throw new Unsupported('pcre possessive: ' + p)
    else if ((c === '}' || c === ']') && !/\{\d*,?\d*$/.test(out)) out += '\\' + c
    else if (c === '{' && !/^\{\d+(,\d*)?\}/.test(src.slice(i))) out += '\\{'
    else out += c
  }
  const r = new RegExp(
    out,
    'u' +
      (global ? 'g' : '') +
      (flags.includes('i') ? 'i' : '') +
      (flags.includes('s') ? 's' : '') +
      (multi ? 'm' : '')
  )
  cache.set(key, r)
  return r
}
