/** C15 — دوالُّ PHP وLaravel العامّة التي تستعملها الأوراق، باسمها. اسمٌ محجوزٌ في JS يُذيَّل بـ_ */
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { WIDE } from '../tables.js'
import { conf } from '../conf.js'
import { accessSync, constants, existsSync, mkdtempSync, readFileSync, statSync, unlinkSync } from 'node:fs'
import { isIP } from 'node:net'
import { tmpdir } from 'node:os'
import { join as pjoin } from 'node:path'
import { roundN } from '../../../t5/round.js'
import { numberFormat, t as trans_ } from '../../../reports/php.js'
import {
  arr,
  at,
  cmp,
  cp,
  each,
  eq,
  fn,
  fromJs,
  int,
  l,
  list,
  m,
  Named,
  NEXT,
  num,
  numStr,
  Optional,
  PArr,
  PhpError,
  run,
  s,
  same,
  sorted,
  StdClass,
  strcmp,
  t,
  type Key,
  NUMERIC,
  cls,
  prop, call as callOn } from './core.js'
import { Carbon } from './carbon.js'
import { Collection } from './collection.js'
import { classOf } from './eloquent.js'
import { clock, ctx } from './ctx.js'
import { re } from './pcre.js'
import { Auth, config_, Response, responses, HtmlString, HttpException, route_, Str, url_, View } from './facades.js'

// ── الترجمة والهروب
export const __ = (k: any = null, vars: any = null, loc: any = null): any => {
  if (k === null) return null
  const v =
    vars instanceof PArr && vars.size
      ? Object.fromEntries([...vars].map(([a, b]) => [String(a), s(b)]))
      : undefined
  return trans_((loc ?? ctx().locale) as any, s(k), v)
}
export const trans = __
const HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;',
}
export const e = (x: any, dbl = true): string => {
  if (x instanceof HtmlString) return x.toHtml()
  if (x && typeof x === 'object' && 'value' in x && 'name' in x) x = x.value
  return htmlspecialchars(x, 3, null, dbl)
}
export const htmlspecialchars = (
  x: any,
  flags: any = 3,
  _enc: any = null,
  dbl: any = true
): string => {
  const src = s(x).toWellFormed()
  const q = int(flags) & 3
  return src.replace(
    dbl ? /[&<>"']/g : /&(?!(?:#\d+|#[xX][\da-fA-F]+|[A-Za-z][A-Za-z\d]*);)|[<>"']/g,
    (c) => ((c === '"' && !(q & 2)) || (c === "'" && !(q & 1)) ? c : HTML[c])
  )
}
export const htmlspecialchars_decode = (x: any): string =>
  s(x).replace(
    /&(amp|lt|gt|quot|#0*39|#[xX]0*27|apos);/g,
    (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: '&apos;' })[n as string] ?? "'"
  )
export const html_entity_decode = (x: any, _f: any = null): string =>
  s(x).replace(/&(#(\d+)|#[xX]([\da-fA-F]+)|\w+);/g, (z, n, d, h) =>
    d
      ? String.fromCodePoint(+d)
      : h
        ? String.fromCodePoint(parseInt(h, 16))
        : ((
            {
              amp: '&',
              lt: '<',
              gt: '>',
              quot: '"',
              apos: "'",
              nbsp: '\u00a0',
              ndash: '–',
              mdash: '—',
              hellip: '…',
              laquo: '«',
              raquo: '»',
              copy: '©',
              reg: '®',
              times: '×',
              bull: '•',
              middot: '·',
              rsquo: '’',
              lsquo: '‘',
              ldquo: '“',
              rdquo: '”',
              zwnj: '\u200c',
              zwj: '\u200d',
              lrm: '\u200e',
              rlm: '\u200f',
            } as any
          )[n] ?? z)
  )
export const nl2br = (x: any, xhtml: any = true): string =>
  s(x).replace(/\r\n|\n\r|\n|\r/g, t(xhtml) ? '<br />$&' : '<br>$&')
/** strip_tags بلا مسموحات — آلةُ حالاتِ PHP للحالات الواردة (وسومٌ وتعليقات) */
export function strip_tags(x: any, allowed: any = null): string {
  if (allowed !== null && (!(allowed instanceof PArr) || allowed.size)) {
    const ok = new Set(
      (allowed instanceof PArr
        ? allowed.vals().map(s)
        : [...s(allowed).matchAll(/<(\w+)>/g)].map((y) => y[1])
      ).map((y) => y.toLowerCase())
    )
    return tagStrip(s(x), ok)
  }
  return tagStrip(s(x), new Set())
}
function tagStrip(src: string, ok: Set<string>): string {
  let out = ''
  let i = 0
  while (i < src.length) {
    if (src[i] !== '<' || /\s/.test(src[i + 1] ?? ' ')) {
      if (src[i] === '<' && i + 1 >= src.length) break
      if (src[i] !== '>' || true) out += src[i]
      i++
      continue
    }
    if (src.startsWith('<!--', i)) {
      const z = src.indexOf('-->', i + 4)
      i = z < 0 ? src.length : z + 3
      continue
    }
    let j = i + 1
    let q = ''
    let depth = 0
    for (; j < src.length; j++) {
      const c = src[j]
      if (q) {
        if (c === q) q = ''
      } else if (c === '"' || c === "'") q = c
      else if (c === '<') depth++
      else if (c === '>') {
        if (!depth) break
        depth--
      }
    }
    const tag = /^<\/?\s*([\w-]+)/.exec(src.slice(i, j + 1))?.[1]?.toLowerCase()
    if (tag && ok.has(tag)) out += src.slice(i, j + 1)
    i = j + 1
  }
  return out
}

// ── النصوص
const chars = (x: any) => [...s(x)]
/** بايتٌ مفردٌ فوق 127 من chr() يُحمل بديلًا منفردًا (U+DC80–DCFF) ويُردّ بايتًا هنا */
const bytes = (x: any): Buffer => {
  if (Buffer.isBuffer(x)) return x
  const v = s(x)
  return /[\udc80-\udcff]/.test(v) && !v.isWellFormed()
    ? Buffer.concat(
        [...v].map((c) =>
          /^[\udc80-\udcff]$/.test(c) ? Buffer.from([c.charCodeAt(0) & 0xff]) : Buffer.from(c)
        )
      )
    : Buffer.from(v, 'utf8')
}
const isAscii = (x: string) => !/[^\x00-\x7f]/.test(x)
const WS = ' \n\r\t\v\0'
const mask = (cs: any): Set<string> => {
  const c = s(cs)
  const out = new Set<string>()
  for (let i = 0; i < c.length; i++)
    if (c.slice(i + 1, i + 3) === '..' && i + 3 < c.length) {
      for (let k = c.charCodeAt(i); k <= c.charCodeAt(i + 3); k++) out.add(String.fromCharCode(k))
      i += 3
    } else out.add(c[i])
  return out
}
/** trim يقصّ بايتات؛ وقناعٌ فيه حرفٌ متعدّد البايتات قد يشقّ جاره — يُعمَل على البايتات عندها */
const trimmer =
  (left: boolean, right: boolean) =>
  (x: any, cs: any = WS): string => {
    const v = s(x)
    const c = s(cs)
    if (isAscii(c)) {
      const k = mask(c)
      let a = 0
      let b = v.length
      while (left && a < b && k.has(v[a])) a++
      while (right && b > a && k.has(v[b - 1])) b--
      return v.slice(a, b)
    }
    const set = new Set(Buffer.from(c))
    const buf = Buffer.from(v)
    let a = 0
    let b = buf.length
    while (left && a < b && set.has(buf[a])) a++
    while (right && b > a && set.has(buf[b - 1])) b--
    return buf.subarray(a, b).toString('utf8')
  }
export const trim = trimmer(true, true)
export const ltrim = trimmer(true, false)
export const rtrim = trimmer(false, true)
export const strlen = (x: any): number => bytes(x).length
export const mb_strlen = (x: any, _enc: any = null): number => chars(x).length
/** جدولُ العرض من PHP نفسِها (c16/gen-constants.php › tables.ts): أزواجُ [أوّل، آخر] لما عرضُه 2 — ومنه الرموزُ التعبيريّة */
const wide = (c: number): boolean => {
  if (c < WIDE[0][0]) return false
  let a = 0, b = WIDE.length - 1
  while (a <= b) { const k = (a + b) >> 1; if (c < WIDE[k][0]) b = k - 1; else if (c > WIDE[k][1]) a = k + 1; else return true }
  return false
}
export const mb_strwidth = (x: any): number => chars(x).reduce((n, c) => n + (wide(c.codePointAt(0)!) ? 2 : 1), 0)
const slice = (n: number, from: any, len: any): [number, number] => {
  let a = int(from)
  if (a < 0) a = Math.max(0, n + a)
  let b = len === null || len === undefined ? n : int(len) < 0 ? n + int(len) : a + int(len)
  a = Math.min(a, n)
  b = Math.min(Math.max(b, a), n)
  return [a, b]
}
export const substr = (x: any, from: any, len: any = null): string => {
  const v = s(x)
  if (isAscii(v)) return v.slice(...slice(v.length, from, len))
  const b = bytes(x)
  return b.subarray(...slice(b.length, from, len)).toString('utf8')
}
export const mb_substr = (x: any, from: any, len: any = null, _enc: any = null): string => {
  const c = chars(x)
  return c.slice(...slice(c.length, from, len)).join('')
}
export const mb_strcut = (x: any, from: any, len: any = null, _enc: any = null): string => {
  const b = bytes(x)
  let [a, z] = slice(b.length, from, len)
  while (a > 0 && (b[a] & 0xc0) === 0x80) a--
  if (len !== null) z = Math.min(b.length, a + int(len))
  while (z > a && z < b.length && (b[z] & 0xc0) === 0x80) z--
  return b.subarray(a, z).toString('utf8')
}
export const strtolower = (x: any): string => s(x).replace(/[A-Z]+/g, (c) => c.toLowerCase())
export const strtoupper = (x: any): string => s(x).replace(/[a-z]+/g, (c) => c.toUpperCase())
export const mb_strtolower = (x: any, _enc: any = null): string => s(x).toLowerCase()
export const mb_strtoupper = (x: any, _enc: any = null): string => s(x).toUpperCase()
export const ucfirst = (x: any): string => s(x).replace(/^[a-z]/, (c) => c.toUpperCase())
export const lcfirst = (x: any): string => s(x).replace(/^[A-Z]/, (c) => c.toLowerCase())
export const ucwords = (x: any): string =>
  s(x).replace(/(^|[ \t\r\n\f\v])([a-z])/g, (_, a, b) => a + b.toUpperCase())
export const str_contains = (h: any, n: any): boolean => s(h).includes(s(n))
export const str_starts_with = (h: any, n: any): boolean => s(h).startsWith(s(n))
export const str_ends_with = (h: any, n: any): boolean => s(h).endsWith(s(n))
export const str_repeat = (x: any, n: any): string => s(x).repeat(int(n))
export const strpos = (h: any, n: any, off: any = 0): any => {
  const i = bytes(h).indexOf(bytes(n), int(off))
  return i < 0 ? false : i
}
export const mb_strpos = (h: any, n: any, off: any = 0): any => {
  const v = chars(h)
  const i = v.slice(int(off)).join('').indexOf(s(n))
  return i < 0 ? false : chars(v.slice(int(off)).join('').slice(0, i)).length + int(off)
}
export const strrpos = (h: any, n: any): any => {
  const i = bytes(h).lastIndexOf(bytes(n))
  return i < 0 ? false : i
}
export const stripos = (h: any, n: any): any => strpos(strtolower(h), strtolower(n))
export const strstr = (h: any, n: any, before: any = false): any => {
  const v = s(h)
  const i = v.indexOf(s(n))
  return i < 0 ? false : before ? v.slice(0, i) : v.slice(i)
}
export const strrchr = (h: any, n: any): any => {
  const v = s(h)
  const i = v.lastIndexOf(s(n)[0])
  return i < 0 ? false : v.slice(i)
}
export const substr_count = (h: any, n: any): number => s(h).split(s(n)).length - 1
export const strrev = (x: any): string => [...s(x)].reverse().join('')
export const strcmp_ = strcmp
export const strcasecmp = (a: any, b: any): number => strcmp(strtolower(a), strtolower(b))
export const strtr = (x: any, a: any, b: any = null): string => {
  if (b !== null) {
    const f = s(a)
    const g = s(b)
    if (!isAscii(f + g)) throw new Error('strtr على بايتاتٍ متعدّدة')
    return [...s(x)]
      .map((c) => (f.lastIndexOf(c) >= 0 && f.lastIndexOf(c) < g.length ? g[f.lastIndexOf(c)] : c))
      .join('')
  }
  const map = new Map<string, string>(
    [...each(a)].map(([k, v]) => [String(k), s(v)] as [string, string]).filter(([k]) => k !== '')
  )
  if (!map.size) return s(x)
  const keys = [...map.keys()]
    .sort((p, q) => q.length - p.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
  return s(x).replace(new RegExp(keys.join('|'), 'g'), (k) => map.get(k)!)
}
export function str_replace(a: any, b: any, x: any): any {
  if (x instanceof PArr) return mapArr(x, (v) => str_replace(a, b, v))
  let v = s(x)
  if (!(a instanceof PArr)) return s(a) === '' ? v : v.replaceAll(s(a), () => s(b))
  const to = b instanceof PArr ? b.vals() : null
  a.vals().forEach((k, i) => {
    if (s(k) !== '') v = v.replaceAll(s(k), () => (to ? s(to[i] ?? '') : s(b)))
  })
  return v
}
export const str_pad = (x: any, n: any, pad: any = ' ', side: any = 1): string => {
  const v = s(x)
  const need = int(n) - strlen(v)
  if (need <= 0) return v
  const p = s(pad)
  const fill = (k: number) => p.repeat(Math.ceil(k / p.length)).slice(0, k)
  return side === 0
    ? fill(need) + v
    : side === 2
      ? fill(need >> 1) + v + fill(need - (need >> 1))
      : v + fill(need)
}
export const str_split = (x: any, n: any = 1): PArr => {
  const v = s(x)
  const k = int(n)
  if (!isAscii(v)) throw new Error('str_split على بايتات')
  if (v === '') return l('')
  return list(v.match(new RegExp(`[\\s\\S]{1,${k}}`, 'g'))!)
}
export const mb_str_split = (x: any, n: any = 1): PArr => {
  const c = chars(x)
  const out: string[] = []
  for (let i = 0; i < c.length; i += int(n)) out.push(c.slice(i, i + int(n)).join(''))
  return list(out)
}
export const wordwrap = (x: any, w: any = 75, br: any = '\n', cut: any = false): string => {
  if (cut) throw new Error('wordwrap cut')
  const out: string[] = []
  let line = ''
  for (const word of s(x).split(' ')) {
    if (line !== '' && strlen(line + ' ' + word) > int(w)) {
      out.push(line)
      line = word
    } else
      line =
        line === '' && !out.length && line === ''
          ? line
            ? line + ' ' + word
            : word
          : line + ' ' + word
  }
  return [...out, line].join(s(br))
}
export const implode = (sep: any, a: any = null): string =>
  a === null
    ? vs(sep).map(s).join('')
    : sep instanceof PArr
      ? sep.vals().map(s).join(s(a))
      : vs(a).map(s).join(s(sep))
export const join = implode
export const explode = (d: any, x: any, lim: any = null): PArr => {
  const p = s(x).split(s(d))
  if (lim === null) return list(p)
  const n = int(lim)
  if (n < 0) return list(p.slice(0, n))
  const k = Math.max(1, n)
  return list(p.length <= k ? p : [...p.slice(0, k - 1), p.slice(k - 1).join(s(d))])
}
export const number_format = (x: any, n: any = 0, dp: any = '.', ts: any = ','): string => {
  const v = numberFormat(num(x), Math.max(0, int(n))).replace(/^-(0(?:\.0*)?)$/, '$1')
  return dp === '.' && ts === ',' ? v : v.replace(/[.,]/g, (c) => (c === '.' ? s(dp) : s(ts)))
}
export function sprintf(f: any, ...a: any[]): string {
  let i = 0
  return s(f).replace(
    /%(?:(\d+)\$)?([-+ 0]|'.)*(\d+)?(?:\.(\d+))?([bcdeEfFgGosuxX%])/g,
    (all, pos, _fl, width, prec, c) => {
      if (c === '%') return '%'
      const flags = /^%(?:\d+\$)?((?:[-+ 0]|'.)*)/.exec(all)![1]
      const v = pos ? a[+pos - 1] : a[i++]
      let r = ''
      if (c === 'd') r = String(int(v))
      else if (c === 'u') r = String(int(v))
      else if (c === 's') r = prec !== undefined ? substr(v, 0, +prec) : s(v)
      else if (c === 'f' || c === 'F')
        r = number_format(v, prec === undefined ? 6 : +prec, '.', '').replace(
          /^-(?=0(?:\.0*)?$)/,
          ''
        )
      else if (c === 'x') r = int(v).toString(16)
      else if (c === 'X') r = int(v).toString(16).toUpperCase()
      else if (c === 'b') r = int(v).toString(2)
      else if (c === 'c') r = String.fromCharCode(int(v))
      else throw new Error('sprintf %' + c)
      if (flags.includes('+') && /[dfF]/.test(c) && !r.startsWith('-')) r = '+' + r
      const pad = /'(.)/.exec(flags)?.[1] ?? (/(^|[^'])0/.test(flags) ? '0' : ' ')
      const need = Number(width ?? 0) - strlen(r)
      if (need <= 0) return r
      if (flags.includes('-')) return r + (pad === '0' ? ' ' : pad).repeat(need)
      return pad === '0' && /^[+-]/.test(r)
        ? r[0] + '0'.repeat(need) + r.slice(1)
        : pad.repeat(need) + r
    }
  )
}
export const chr = (n: any): any => {
  const b = ((int(n) % 256) + 256) % 256
  return String.fromCharCode(b > 127 ? 0xdc00 + b : b)
}
export const ord = (x: any): number => bytes(x)[0] ?? 0
export const mb_ord = (x: any, _enc: any = null): number => s(x).codePointAt(0)!
export const mb_chr = (n: any, _enc: any = null): string => String.fromCodePoint(int(n))
export const hexdec = (x: any): number => parseInt(s(x).replace(/[^\da-fA-F]/g, '') || '0', 16)
export const dechex = (x: any): string => int(x).toString(16)
export const bin2hex = (x: any): string => bytes(x).toString('hex')
export const base64_encode = (x: any): string =>
  (Buffer.isBuffer(x) ? x : bytes(x)).toString('base64')
/** ما ليس UTF-8 يبقى بايتاتٍ (Buffer). والصارمةُ ترفض ما خرج عن الأبجديّة */
export const base64_decode = (x: any, strict: any = false): any => {
  const v = s(x)
  if (t(strict) && !/^[A-Za-z0-9+/\s]*(?:=\s*){0,2}$/.test(v)) return false
  const b = Buffer.from(v.replace(t(strict) ? /\s/g : /[^A-Za-z0-9+/]/g, ''), 'base64')
  const u = b.toString('utf8')
  return Buffer.from(u, 'utf8').equals(b) ? u : b
}
export const rawurlencode = (x: any): string =>
  encodeURIComponent(s(x)).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()
  )
export const urlencode = (x: any): string =>
  rawurlencode(x).replace(/%20/g, '+').replace(/~/g, '%7E')
export const urldecode = (x: any): string => decodeURIComponent(s(x).replace(/\+/g, ' '))
export const http_build_query = (a: any): string => {
  const walk = (x: any, pre: string): string[] =>
    [...each(x)].flatMap(([k, v]) => {
      const n = pre === '' ? urlencode(k) : `${pre}%5B${urlencode(k)}%5D`
      if (v === null || v === undefined) return []
      return v instanceof PArr ? walk(v, n) : [`${n}=${urlencode(v === true ? 1 : v === false ? 0 : v)}`]
    })
  return walk(a, '').join('&')
}
export const parse_url = (x: any, part: any = -1): any => {
  const r =
    /^(?:([a-zA-Z][\w+.-]*):)?(?:\/\/(?:([^:@/]*)(?::([^@/]*))?@)?([^:/?#]*)(?::(\d+))?)?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(
      s(x)
    )
  if (!r) return part === -1 ? false : null
  const all: [string, any][] = [
    ['scheme', r[1]],
    ['host', r[4]],
    ['port', r[5] ? +r[5] : undefined],
    ['user', r[2]],
    ['pass', r[3]],
    ['path', r[6] || undefined],
    ['query', r[7]],
    ['fragment', r[8]],
  ]
  if (part !== -1) return all[int(part)][1] ?? null
  return m(...all.filter(([, v]) => v !== undefined && v !== ''))
}
export const md5 = (x: any): string => createHash('md5').update(bytes(x)).digest('hex')
export const sha1 = (x: any): string => createHash('sha1').update(bytes(x)).digest('hex')
export const crc32 = (x: any): number => {
  let c = ~0
  for (const b of bytes(x)) {
    c ^= b
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return ~c >>> 0
}
export const hash = (a: any, x: any): string => createHash(s(a)).update(bytes(x)).digest('hex')
export const hash_hmac = (a: any, x: any, k: any, raw: any = false): any => {
  const h = createHmac(s(a), s(k)).update(bytes(x))
  return t(raw) ? h.digest() : h.digest('hex')
}
export const hash_equals = (a: any, b: any): boolean =>
  bytes(a).length === bytes(b).length && timingSafeEqual(bytes(a), bytes(b))
let rnd: ((n: number) => Buffer) | null = null
/** للمقارنة وحدها */
export const setRandomBytes = (f: typeof rnd) => (rnd = f)
export const random_bytes = (n: any): any => (rnd ? rnd(int(n)) : randomBytes(int(n)))
export const strncmp = (a: any, b: any, n: any): number => Math.sign(Buffer.compare(bytes(a).subarray(0, int(n)), bytes(b).subarray(0, int(n))))
/** القطعةُ الأولى وحدها (لا أحدَ في الأوراق يتابع strtok) */
export const strtok = (x: any, d: any): any => s(x).split(new RegExp(`[${s(d).replace(/[\]\\^-]/g, '\\$&')}]`)).find((p) => p !== '') ?? false
export const ctype_alnum = (x: any): boolean => typeof x === 'string' && /^[A-Za-z0-9]+$/.test(x)
export const is_file = (x: any): boolean => existsSync(s(x)) && statSync(s(x)).isFile()
export const file_get_contents = (x: any): any => readFileSync(s(x))
export const unlink = (x: any): boolean => { try { unlinkSync(s(x)); return true } catch { return false } } // كلُّ نداءٍ لها في Laravel مكتومٌ بـ@
export const is_readable = (x: any): boolean => { try { accessSync(s(x), constants.R_OK); return true } catch { return false } }
/** ‎storage_path‎: مجلّدُ التخزين المشترك (كما في conf.storage) */
export const storage_path = (x: any = ''): string => pjoin(conf.storage('local'), '../..', s(x))
/** قاموسُ الشاشة تكتبه السلاسلُ (t5/lang.ts): لا يُقرأ من هنا */
export const lang_path = (_x: any = ''): string => { throw new Error('C13: lang_path — القاموسُ من t5/lang.ts') }
/** بايتاتٌ نصًّا كما يحملها ‎bytes()‎: ما فوق 127 بديلٌ منفرد */
const raw = (xs: number[]) => xs.map((n) => String.fromCharCode(n < 128 ? n : 0xdc00 + n)).join('')
/** بايتاتُ العنوان نصًّا (4 أو 16)، وfalse لما ليس عنوانًا */
export const inet_pton = (x: any): any => {
  const v = s(x), kind = isIP(v)
  if (kind === 4) return raw(v.split('.').map(Number))
  if (kind !== 6 || v.includes('%')) return false
  const tail = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(v), full = tail ? `${tail[1]}${((+tail[2] << 8) | +tail[3]).toString(16)}:${((+tail[4] << 8) | +tail[5]).toString(16)}` : v
  const [a, b] = full.split('::').map((p) => (p === '' ? [] : p.split(':'))), words = b === undefined ? a : [...a, ...Array(8 - a.length - b.length).fill('0'), ...b]
  return raw(words.flatMap((w) => { const n = parseInt(w, 16); return [n >> 8, n & 255] }))
}
export const sys_get_temp_dir = (): string => tmpdir()
export const tempnam = (d: any, p: any): string => pjoin(mkdtempSync(pjoin(s(d), s(p))), 'f')
export const class_exists = (_: any): boolean => true
export const pathinfo = (x: any, w: any = null): any => { const b = s(x).split('/').pop()!; const i = b.lastIndexOf('.'); if (int(w) === 8) return i < 0 ? b : b.slice(0, i); if (int(w) === 4) return i < 0 ? '' : b.slice(i + 1); throw new Error('pathinfo') }
export const nullish = (x: any) => x ?? null

// ── الأنماط
export const preg_quote = (x: any, d: any = null): string =>
  s(x).replace(/[.\\+*?[^\]$(){}=!<>|:\-#/]/g, (c) => (c === '/' && d !== '/' ? c : '\\' + c))
const groups = (r: RegExpMatchArray | RegExpExecArray, trimEnd = true): PArr => {
  const names = r.groups ? Object.keys(r.groups) : []
  const a = new PArr()
  let last = r.length - 1
  if (trimEnd) while (last > 0 && r[last] === undefined) last--
  // أسماءُ المجموعات تسبق أرقامها
  const src = names.slice()
  const idx = names.length ? nameIndexes(r) : new Map<number, string>()
  for (let i = 0; i <= last; i++) {
    const nm = idx.get(i)
    if (nm && src.includes(nm)) a.set(nm, r[i] ?? '')
    a.set(i, r[i] ?? '')
  }
  return a
}
const nameCache = new Map<string, Map<number, string>>()
let lastSource = ''
function nameIndexes(_r: any): Map<number, string> {
  const hit = nameCache.get(lastSource)
  if (hit) return hit
  const out = new Map<number, string>()
  let n = 0
  let cls = false
  for (let i = 0; i < lastSource.length; i++) {
    const c = lastSource[i]
    if (c === '\\') i++
    else if (cls) cls = c !== ']'
    else if (c === '[') cls = true
    else if (c === '(') {
      const g = /^\(\?<([A-Za-z_]\w*)>/.exec(lastSource.slice(i))
      if (g) out.set(++n, g[1])
      else if (lastSource[i + 1] !== '?') n++
    }
  }
  nameCache.set(lastSource, out)
  return out
}
export const preg_match = (p: any, x: any, set: ((a: any) => void) | null = null): number => {
  const r0 = re(s(p), false)
  lastSource = r0.source
  const r = r0.exec(s(x))
  set?.(r ? groups(r) : new PArr())
  return r ? 1 : 0
}
export const preg_match_all = (
  p: any,
  x: any,
  set: ((a: any) => void) | null = null,
  flags: any = 0
): number => {
  const r0 = re(s(p))
  lastSource = r0.source
  const all = [...s(x).matchAll(r0)]
  if (int(flags) & 2) set?.(list(all.map((r) => groups(r))))
  else {
    const n = new RegExp(r0.source + '|', r0.flags.replace('g', '')).exec('')!.length
    const idx = nameIndexes(null)
    const a = new PArr()
    for (let i = 0; i < n; i++) {
      const col = list(all.map((r) => r[i] ?? ''))
      if (idx.get(i)) a.set(idx.get(i), col)
      a.set(i, col)
    }
    set?.(a)
  }
  return all.length
}
const sub = (tpl: string, r: string[]) =>
  tpl.replace(/\\\\|(?:\$|\\)(\d{1,2})|\$\{(\d{1,2})\}/g, (z, a, b) =>
    z === '\\\\' ? '\\' : (r[+(a ?? b)] ?? '')
  )
export function preg_replace(p: any, to: any, x: any, limit: any = -1): any {
  if (x instanceof PArr) return mapArr(x, (v) => preg_replace(p, to, v, limit))
  if (p instanceof PArr)
    return p
      .vals()
      .reduce(
        (v, q, i) => preg_replace(q, to instanceof PArr ? (to.vals()[i] ?? '') : to, v, limit),
        s(x)
      )
  let n = int(limit)
  return s(x).replace(re(s(p)), (...a) => {
    if (n === 0) return a[0]
    n--
    return sub(
      s(to),
      a
        .filter((v, i) => i === 0 || typeof v !== 'number')
        .slice(
          0,
          a.findIndex((v) => typeof v === 'number')
        ) as string[]
    )
  })
}
export function preg_replace_callback(p: any, f: any, x: any): any {
  const r = re(s(p))
  lastSource = r.source
  const src = s(x)
  const g = fn(f)
  return run(
    (function* (): any {
      let out = ''
      let i = 0
      for (const h of [...src.matchAll(r)]) {
        out += src.slice(i, h.index) + s(yield g(groups(h)))
        i = h.index! + h[0].length
      }
      return out + src.slice(i)
    })()
  )
}
export const preg_split = (p: any, x: any, limit: any = -1, flags: any = 0): PArr => {
  const src = s(x)
  const fl = int(flags)
  const out: string[] = []
  const lim = limit === null ? -1 : int(limit)
  let i = 0
  const push = (v: string) => {
    if (!(fl & 1) || v !== '') out.push(v)
  }
  for (const h of src.matchAll(re(s(p)))) {
    if (lim > 0 && out.length >= lim - 1) break
    // PCRE لا يقسم على مطابقةٍ فارغة في أوّل النصّ وآخره
    if (h[0] === '' && (h.index === 0 || h.index! >= src.length || h.index === i)) continue
    push(src.slice(i, h.index))
    if (fl & 2)
      h.slice(1).forEach((g) => (g !== undefined && (!(fl & 1) || g !== '') ? out.push(g) : 0))
    i = h.index! + h[0].length
  }
  push(src.slice(i))
  return list(out)
}

// ── المصفوفات
const vs = (x: any): any[] => (x instanceof PArr ? x.vals() : [...each(x)].map(([, v]) => v))
const mapArr = (a: PArr, f: (v: any, k: Key) => any): PArr => {
  const o = new PArr()
  for (const [k, v] of a) o.set(k, f(v, k))
  return o
}
export const count = (x: any, _mode: any = 0): number => {
  if (x instanceof PArr) return x.size
  if (x && typeof x.count === 'function') return x.count()
  throw new PhpError('TypeError', 'count(): Argument #1 must be of type Countable|array')
}
export function array_map(f: any, a: any, ...more: any[]): any {
  if (more.length) {
    const cols = [a, ...more].map(vs)
    const n = Math.max(...cols.map((c) => c.length))
    const g = f === null ? (...x: any[]) => l(...x) : fn(f)
    return run(
      (function* (): any {
        const o = new PArr()
        for (let i = 0; i < n; i++) o.set(NEXT, yield g(...cols.map((c) => c[i] ?? null)))
        return o
      })()
    )
  }
  const g = fn(f)
  return run(
    (function* (): any {
      const o = new PArr()
      for (const [k, v] of each(a)) o.set(k, yield g(v))
      return o
    })()
  )
}
export function array_filter(a: any, f: any = null, mode: any = 0): any {
  const g = f === null || f === undefined ? (v: any) => v : fn(f)
  return run(
    (function* (): any {
      const o = new PArr()
      for (const [k, v] of each(a))
        if (t(yield mode === 2 ? g(k) : mode === 1 ? g(v, k) : g(v))) o.set(k, v)
      return o
    })()
  )
}
export function array_reduce(a: any, f: any, init: any = null): any {
  return run(
    (function* (): any {
      let r = init
      for (const [, v] of each(a)) r = yield fn(f)(r, v)
      return r
    })()
  )
}
export function array_walk(a: any, f: any): any {
  return run(
    (function* (): any {
      for (const [k, v] of each(a)) yield fn(f)(v, k)
      return true
    })()
  )
}
/** النداءُ بمرجعٍ (‎function (&$v)‎) يعيد القيمةَ الجديدة — يسمه المولِّد بـR.byref */
export function array_walk_recursive(a: any, f: any): boolean {
  for (const [k, v] of [...a] as [Key, any][]) {
    if (v instanceof PArr) {
      const c = v.copy()
      array_walk_recursive(c, f)
      a.set(k, c)
    } else {
      const r = f(v, k)
      if (f.ref) a.set(k, r)
    }
  }
  return true
}
export const array_values = (a: any): PArr => list(vs(a))
export const array_keys = (a: any, needle?: any): PArr =>
  list(
    needle === undefined
      ? a.keys()
      : [...a].filter(([, v]: any) => eq(v, needle)).map(([k]: any) => k)
  )
export const array_merge = (...xs: any[]): PArr => {
  const o = new PArr()
  for (const x of xs) for (const [k, v] of each(x)) o.set(typeof k === 'number' ? NEXT : k, v)
  return o
}
export const array_merge_recursive = (...xs: any[]): PArr => {
  const o = new PArr()
  for (const x of xs)
    for (const [k, v] of each(x))
      if (typeof k === 'number') o.set(NEXT, v)
      else if (!o.has(k)) o.set(k, v)
      else o.set(k, array_merge_recursive(arr(o.get(k)), arr(v)))
  return o
}
export const array_replace = (...xs: any[]): PArr => {
  const o = new PArr()
  for (const x of xs) for (const [k, v] of each(x)) o.set(k, v)
  return o
}
export const array_combine = (k: any, v: any): PArr => {
  const w = vs(v)
  const o = new PArr()
  vs(k).forEach((x, i) => o.set(x, w[i]))
  return o
}
export const array_flip = (a: any): PArr => {
  const o = new PArr()
  for (const [k, v] of each(a)) o.set(v, k)
  return o
}
export const array_fill = (from: any, n: any, v: any): PArr => {
  const o = new PArr()
  for (let i = 0; i < int(n); i++) o.set(int(from) + i, v)
  return o
}
export const array_fill_keys = (ks: any, v: any): PArr => {
  const o = new PArr()
  for (const k of vs(ks)) o.set(k, v)
  return o
}
export const array_pad = (a: any, n: any, v: any): PArr => {
  const x = vs(a)
  const k = Math.abs(int(n)) - x.length
  if (k <= 0) return cp(a)
  const f = Array(k).fill(v)
  return list(int(n) > 0 ? [...x, ...f] : [...f, ...x])
}
export const array_key_exists = (k: any, a: any): boolean =>
  a instanceof PArr ? a.has(k) : Boolean(a?.has?.(k))
export const array_key_first = (a: any): any => a.keys()[0] ?? null
export const array_key_last = (a: any): any => a.keys().at(-1) ?? null
export const array_is_list = (a: any): boolean => a.isList()
export const in_array = (x: any, a: any, strict: any = false): boolean =>
  vs(a).some((v) => (t(strict) ? same(v, x) : eq(v, x)))
export const array_search = (x: any, a: any, strict: any = false): any => {
  for (const [k, v] of each(a)) if (t(strict) ? same(v, x) : eq(v, x)) return k
  return false
}
export const array_sum = (a: any): number => vs(a).reduce((n, v) => n + num(v), 0)
export const array_product = (a: any): number => vs(a).reduce((n, v) => n * num(v), 1)
export const array_reverse = (a: any, keep: any = false): PArr => {
  const o = new PArr()
  for (const [k, v] of [...a].reverse() as any)
    o.set(typeof k === 'number' && !t(keep) ? NEXT : k, v)
  return o
}
export const array_slice = (a: any, from: any, len: any = null, keep: any = false): PArr => {
  const x: any[] = [...a]
  const o = new PArr()
  for (const [k, v] of x.slice(...slice(x.length, from, len)))
    o.set(typeof k === 'number' && !t(keep) ? NEXT : k, v)
  return o
}
export const array_chunk = (a: any, n: any, keep: any = false): PArr => {
  const x: any[] = [...a]
  const o: PArr[] = []
  for (let i = 0; i < x.length; i += int(n)) {
    const c = new PArr()
    for (const [k, v] of x.slice(i, i + int(n))) c.set(t(keep) ? k : NEXT, v)
    o.push(c)
  }
  return list(o)
}
export const array_column = (a: any, c: any, k: any = null): PArr => {
  const o = new PArr()
  const g = (r: any, n: any) => (r instanceof PArr ? r.get(n) : prop(r, s(n)))
  for (const r of vs(a)) {
    const v = c === null ? r : g(r, c)
    if (c !== null && (r instanceof PArr ? !r.has(c) : v === null)) continue
    o.set(k === null ? NEXT : g(r, k), v)
  }
  return o
}
export const array_unique = (a: any, _f: any = 2): PArr => {
  const o = new PArr()
  const seen: any[] = []
  const set = new Set<string>()
  for (const [k, v] of each(a)) {
    const key = typeof v === 'object' && v !== null ? null : s(v)
    if (key === null) {
      if (seen.some((x) => eq(x, v))) continue
      seen.push(v)
    } else {
      if (set.has(key)) continue
      set.add(key)
    }
    o.set(k, v)
  }
  return o
}
export const array_count_values = (a: any): PArr => {
  const o = new PArr()
  for (const v of vs(a)) o.set(v, num(o.get(v)) + 1)
  return o
}
const keep = (a: any, f: (k: Key, v: any) => boolean): PArr => {
  const o = new PArr()
  for (const [k, v] of each(a)) if (f(k, v)) o.set(k, v)
  return o
}
export const array_diff = (a: any, ...b: any[]): PArr => {
  const x = new Set(b.flatMap(vs).map(s))
  return keep(a, (_, v) => !x.has(s(v)))
}
export const array_intersect = (a: any, ...b: any[]): PArr => {
  const x = b.map((y) => new Set(vs(y).map(s)))
  return keep(a, (_, v) => x.every((y) => y.has(s(v))))
}
export const array_diff_key = (a: any, ...b: any[]): PArr =>
  keep(a, (k) => !b.some((y) => y.has(k)))
export const array_intersect_key = (a: any, ...b: any[]): PArr =>
  keep(a, (k) => b.every((y) => y.has(k)))
export const array_diff_assoc = (a: any, b: any): PArr =>
  keep(a, (k, v) => !(b.has(k) && s(b.get(k)) === s(v)))
export const range = (a: any, b: any, step: any = 1): PArr => {
  const o: any[] = []
  const st = Math.abs(num(step)) || 1
  if (typeof a === 'string' && !NUMERIC.test(a)) {
    const [x, y] = [a.charCodeAt(0), s(b).charCodeAt(0)]
    for (let i = x; x <= y ? i <= y : i >= y; i += x <= y ? st : -st) o.push(String.fromCharCode(i))
    return list(o)
  }
  const [x, y] = [num(a), num(b)]
  for (let i = x; x <= y ? i <= y : i >= y; i += x <= y ? st : -st) o.push(i)
  return list(o)
}
const refill = (a: PArr, ents: [Key, any][], keepKeys: boolean) => {
  a.m = new Map()
  a.n = 0
  for (const [k, v] of ents) a.set(keepKeys ? k : NEXT, v)
  return true
}
const flagCmp = (f: any) =>
  int(f ?? 0) === 2
    ? (a: any, b: any) => strcmp(s(a), s(b))
    : int(f ?? 0) === 1
      ? (a: any, b: any) => num(a) - num(b)
      : cmp
const srt = (a: PArr, f: (x: [Key, any], y: [Key, any]) => any, keepKeys: boolean) =>
  run(
    (function* (): any {
      return refill(a, yield* sorted([...a.m], f), keepKeys)
    })()
  )
export const sort = (a: any, f: any = 0) => srt(a, (x, y) => flagCmp(f)(x[1], y[1]), false)
export const rsort = (a: any, f: any = 0) => srt(a, (x, y) => flagCmp(f)(y[1], x[1]), false)
export const usort = (a: any, f: any) => srt(a, (x, y) => fn(f)(x[1], y[1]), false)
export const uasort = (a: any, f: any) => srt(a, (x, y) => fn(f)(x[1], y[1]), true)
export const uksort = (a: any, f: any) => srt(a, (x, y) => fn(f)(x[0], y[0]), true)
export const ksort = (a: any, f: any = 0) => srt(a, (x, y) => flagCmp(f)(x[0], y[0]), true)
export const krsort = (a: any, f: any = 0) => srt(a, (x, y) => flagCmp(f)(y[0], x[0]), true)
export const asort = (a: any, f: any = 0) => srt(a, (x, y) => flagCmp(f)(x[1], y[1]), true)
export const arsort = (a: any, f: any = 0) => srt(a, (x, y) => flagCmp(f)(y[1], x[1]), true)
export const array_push = (a: any, ...v: any[]): number => {
  for (const x of v) a.set(NEXT, x)
  return a.size
}
export const array_pop = (a: any): any => {
  const k = a.keys().at(-1)
  if (k === undefined) return null
  const v = a.get(k)
  a.del(k)
  a.n = Math.max(
    0,
    ...a
      .keys()
      .filter((x: any) => typeof x === 'number')
      .map((x: any) => x + 1)
  )
  return v
}
export const array_shift = (a: any): any => {
  const e0 = [...a] as [Key, any][]
  if (!e0.length) return null
  a.m = new Map()
  a.n = 0
  for (const [k, v] of e0.slice(1)) a.set(typeof k === 'number' ? NEXT : k, v)
  return e0[0][1]
}
export const array_unshift = (a: any, ...v: any[]): number => {
  const e0 = [...a] as [Key, any][]
  a.m = new Map()
  a.n = 0
  for (const x of v) a.set(NEXT, x)
  for (const [k, x] of e0) a.set(typeof k === 'number' ? NEXT : k, x)
  return a.size
}
export const array_splice = (a: any, from: any, len: any = null, rep: any = null): PArr => {
  const e0 = [...a] as [Key, any][]
  const [x, y] = slice(e0.length, from, len)
  const cut = e0.slice(x, y)
  a.m = new Map()
  a.n = 0
  for (const [k, v] of e0.slice(0, x)) a.set(typeof k === 'number' ? NEXT : k, v)
  for (const v of rep === null ? [] : vs(arr(rep))) a.set(NEXT, v)
  for (const [k, v] of e0.slice(y)) a.set(typeof k === 'number' ? NEXT : k, v)
  const o = new PArr()
  for (const [k, v] of cut) o.set(typeof k === 'number' ? NEXT : k, v)
  return o
}
export const reset = (a: any): any => a.vals()[0] ?? false
export const current = reset
export const end = (a: any): any => a.vals().at(-1) ?? false
export const key = array_key_first
export const iterator_to_array = (x: any): PArr => m(...each(x))

// ── الأعداد
export const round = (x: any, n: any = 0): number => {
  const k = int(n)
  return k >= 0 ? roundN(num(x), k) : roundN(num(x) / 10 ** -k, 0) * 10 ** -k
}
export const floor = (x: any): number => Math.floor(num(x))
export const ceil = (x: any): number => Math.ceil(num(x))
export const abs = (x: any): number => Math.abs(num(x))
export const intdiv = (a: any, b: any): number => Math.trunc(int(a) / int(b))
export const fmod = (a: any, b: any): number => num(a) % num(b)
export const pow = (a: any, b: any): number => num(a) ** num(b)
export const sqrt = (a: any): number => Math.sqrt(num(a))
export const log10 = (a: any): number => Math.log10(num(a))
export const max = (...xs: any[]): any =>
  (xs.length === 1 ? vs(xs[0]) : xs).reduce((a, b) => (cmp(b, a) > 0 ? b : a))
export const min = (...xs: any[]): any =>
  (xs.length === 1 ? vs(xs[0]) : xs).reduce((a, b) => (cmp(b, a) < 0 ? b : a))
export const is_finite = (x: any): boolean => Number.isFinite(x)
export const is_nan = (x: any): boolean => Number.isNaN(x)
export const intval = (x: any): number => int(x)
export const floatval = (x: any): number => num(x)
export const strval = (x: any): string => s(x)
export const boolval = (x: any): boolean => t(x)
/** ومدًى أوسعُ من 2^48 (‎PHP_INT_MAX‎ في مفتاح إرسال العرض) لا تقبله ‎randomInt‎: عشوائيٌّ من 52 بتًّا */
export const random_int = (a: any, b: any): number => (int(b) - int(a) < 2 ** 48 - 1 ? randomInt(int(a), int(b) + 1) : int(a) + randomInt(2 ** 26) * 2 ** 26 + randomInt(2 ** 26))

// ── الأنواع
export const is_array = (x: any): boolean => x instanceof PArr
export const is_string = (x: any): boolean => typeof x === 'string'
export const is_int = (x: any): boolean => Number.isInteger(x)
export const is_float = (x: any): boolean => typeof x === 'number' && !Number.isInteger(x)
export const is_bool = (x: any): boolean => typeof x === 'boolean'
export const is_null = (x: any): boolean => x === null || x === undefined
export const is_numeric = (x: any): boolean =>
  typeof x === 'number' || (typeof x === 'string' && NUMERIC.test(x))
export const is_scalar = (x: any): boolean => ['string', 'number', 'boolean'].includes(typeof x)
export const is_object = (x: any): boolean =>
  typeof x === 'object' && x !== null && !(x instanceof PArr)
export const is_callable = (x: any): boolean => typeof x === 'function'
export const is_iterable = (x: any): boolean => x instanceof PArr || x instanceof Collection
export const ctype_digit = (x: any): boolean => typeof x === 'string' && /^\d+$/.test(x)
export const method_exists = (x: any, n: any): boolean =>
  typeof x?.[s(n)] === 'function' || typeof x?.prototype?.[s(n)] === 'function'
export const property_exists = (x: any, n: any): boolean => s(n) in x
export const filter_var = (x: any, f: any = 516, o: any = null): any => {
  const v = s(x).trim()
  if (f === 258) return ['1', 'true', 'on', 'yes'].includes(v.toLowerCase()) ? true : ['0', 'false', 'off', 'no', ''].includes(v.toLowerCase()) ? false : int(o instanceof PArr ? o.get('flags') : o) & 134217728 ? null : false
  if (f === 257) return /^[+-]?(0|[1-9]\d*)$/.test(v) ? Number(v) : false
  if (f === 273) return /^[a-zA-Z][\w+.-]*:\/\/[^\s/?#]+[^\s]*$/.test(v) && isAscii(v) ? v : false
  if (f === 274) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : false
  throw new Error('filter_var ' + f)
}

// ── JSON
export const json_decode = (x: any, assoc: any = false, _d: any = 512, flags: any = 0): any => {
  if (assoc instanceof Named) assoc = assoc.a.find(([k]) => k === 'associative')?.[1] ?? false
  try {
    const v = JSON.parse(s(x))
    const conv = (y: any): any =>
      Array.isArray(y)
        ? list(y.map(conv))
        : y && typeof y === 'object'
          ? t(assoc)
            ? m(...Object.entries(y).map(([k, z]) => [k, conv(z)]))
            : StdClass.of(Object.fromEntries(Object.entries(y).map(([k, z]) => [k, conv(z)])))
          : y
    return conv(v)
  } catch (err) {
    if (int(flags) & 4194304) throw new PhpError('JsonException', 'Syntax error')
    return null
  }
}
export function json_encode(x: any, flags: any = 0): string {
  const f = int(flags)
  const q = (v: string) => {
    let r = JSON.stringify(v.toWellFormed())
    if (!(f & 64)) r = r.replace(/\//g, '\\/')
    if (!(f & 256))
      r = r.replace(/[\u007f-\uffff]/g, (c) =>
        c === '\u007f' ? c : '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
      )
    else r = r.replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16))
    if (f & 1) r = r.replace(/[<>]/g, (c) => (c === '<' ? '\\u003C' : '\\u003E'))
    if (f & 2) r = r.replace(/&/g, '\\u0026')
    if (f & 4) r = r.replace(/'/g, '\\u0027')
    if (f & 8) r = r.slice(0, 1) + r.slice(1, -1).replace(/\\"/g, '\\u0022') + r.slice(-1)
    return r
  }
  const pretty = Boolean(f & 128)
  const w = (v: any, d: number): string => {
    if (v === null || v === undefined) return 'null'
    if (typeof v === 'string') return q(v)
    if (typeof v === 'number')
      return Object.is(v, -0)
        ? '-0.0'
        : String(v)
            .replace(/e\+?(-?)/, 'e$1')
            .replace(/^(-?\d)e/, '$1.0e')
            .replace(/e(\d)/, 'e+$1')
    if (typeof v === 'boolean') return String(v)
    if (v instanceof Carbon) return q(v.toJSON())
    if (v instanceof Collection) return w(v.jsonable(), d)
    if (typeof v?.toArr === 'function') {
      const y = v.toArr()
      return y.size ? w(y, d) : '{}'
    }
    if (!(v instanceof PArr)) throw new Error('json_encode')
    const nl = pretty ? '\n' + '    '.repeat(d + 1) : ''
    const end = pretty ? '\n' + '    '.repeat(d) : ''
    if (!v.size) return '[]'
    return v.isList()
      ? `[${nl}${v
          .vals()
          .map((y) => w(y, d + 1))
          .join(',' + nl)}${end}]`
      : `{${nl}${[...v].map(([k, y]) => `${q(String(k))}:${pretty ? ' ' : ''}${w(y, d + 1)}`).join(',' + nl)}${end}}`
  }
  return w(x, 0)
}

// ── Laravel
export const filled = (x: any): boolean => !blank(x)
export const blank = (x: any): boolean => {
  if (x === null || x === undefined) return true
  if (typeof x === 'string') return trim(x) === ''
  if (typeof x === 'number' || typeof x === 'boolean') return false
  if (x instanceof PArr) return x.size === 0
  if (typeof x.isEmpty === 'function') return x.isEmpty()
  return false
}
export const collect = (x: any = null): Collection =>
  new Collection(x instanceof Collection ? x.a.copy() : arr(x).copy())
export const optional = (x: any = null): any => (x instanceof Optional ? x : new Optional(x))
export const value = (x: any, ...a: any[]): any => (typeof x === 'function' ? x(...a) : x)
/** ‎tap($x)->update(…)‎: يُنادى الفعلُ ويعود الكائنُ نفسُه (HigherOrderTapProxy) */
class TapProxy {
  constructor(private x: any) {}
  async __call(n: string, a: any[]): Promise<any> {
    await callOn(this.x, n, a)
    return this.x
  }
}
export const tap = (x: any, f: any = null): any =>
  f === null ? new TapProxy(x) :
  run(
    (function* (): any {
      if (f) yield fn(f)(x)
      return x
    })()
  )
export const with_ = (x: any, f: any = null): any => (f ? fn(f)(x) : x)
export const data_get = (x: any, k: any, d: any = null): any => {
  let c = x
  for (const p of k instanceof PArr ? k.vals() : s(k).split('.')) {
    c = c instanceof PArr ? c.get(p) : c instanceof Collection ? c.get(p) : prop(c, s(p))
    if (c === null || c === undefined) return value(d)
  }
  return c
}
export const now = (_z: any = null): Carbon => Carbon.now()
export const today = (): Carbon => Carbon.today()
export const date = (f: any, ts: any = null): string =>
  (ts === null ? Carbon.now() : Carbon.createFromTimestamp(ts)).format(s(f))
export const time = (): number => Math.floor((clock() - 4 * 3600 * 1000) / 1000)
export const microtime = (_f: any = false): number => Date.now() / 1000
export const strtotime = (x: any): any => {
  try {
    return Carbon.parse(x).getTimestamp()
  } catch {
    return false
  }
}
export const checkdate = (mo: any, d: any, y: any): boolean => {
  const x = new Date(Date.UTC(int(y), int(mo) - 1, int(d)))
  return x.getUTCMonth() === int(mo) - 1 && x.getUTCDate() === int(d)
}
export const app = (x: any = null, _p: any = null): any => {
  if (x === null) return AppShim
  if (x === 'translator') return { getLocale: () => ctx().locale }
  return new (classOf(s(x)))()
}
const AppShim = {
  getLocale: () => ctx().locale,
  setLocale: (v: any) => {
    ctx().locale = s(v)
  },
  isLocale: (v: any) => ctx().locale === s(v),
  runningInConsole: () => ctx().console === true,
  runningUnitTests: () => false,
  isProduction: () => config('app.env') === 'production',
  environment: () => 'local',
  bound: () => false,
}
export const auth = (): any => Auth
export const request = (k: any = null, d: any = null): any =>
  k === null ? (ctx().request ?? null) : (ctx().request?.input(k) ?? d)
export const session = (k: any = null, d: any = null): any =>
  k === null
    ? {
        get: (a: any, b: any = null) => ctx().session!.get(s(a)) ?? value(b),
        has: (a: any) => ctx().session!.get(s(a)) != null,
        put: (a: any, b: any) => void ctx().session!.set(s(a), b),
        forget: (a: any) => void ctx().session!.delete(s(a)),
      }
    : (ctx().session!.get(s(k)) ?? d)
export const config = (k: any, d: any = null): any => config_(s(k), d)
export const route = (n: any, p: any = null, abs_: any = true): string => route_(s(n), p, t(abs_))
export const url = (p: any = null): any => url_(p)
export const asset = (p: any): string => url_(s(p))
export const view = (n: any, d: any = null, merge: any = null): View =>
  new View(s(n), array_merge(arr(d), arr(merge)))
export const report = (err: any): void => {
  // ‎report()‎: في سجلّ العمليّة دائمًا — عطبٌ التُقط ولم يُكتب لا يعلم به أحد
  process.stderr.write(JSON.stringify({ level: 'error', message: String(err?.message ?? err), stack: String(err?.stack ?? '').split('\n').slice(1, 6).map((x) => x.trim()) }) + '\n')
}
export const abort = (code: any, msg: any = ''): never => {
  throw new HttpException(int(code), s(msg))
}
export const abort_if = (c: any, code: any, msg: any = ''): void => {
  if (t(c)) abort(code, msg)
}
export const abort_unless = (c: any, code: any, msg: any = ''): void => {
  if (!t(c)) abort(code, msg)
}
export const throw_if = (c: any, err: any): void => {
  if (t(c)) throw err
}
export const throw_unless = (c: any, err: any): void => {
  if (!t(c)) throw err
}
export const class_basename = (x: any): string =>
  (typeof x === 'string' ? x : cls(x)).split('\\').pop()!
export const str = (x: any): any => Str.of(x)
export const response = (body: any = undefined, status: any = 200, headers: any = null): any => (body === undefined ? responses : new Response(body instanceof View ? body : Buffer.isBuffer(body) ? body : s(body), status, headers))
export const spl_object_id = (x: any): number => {
  let i = IDS.get(x)
  if (!i) IDS.set(x, (i = ++ids))
  return i
}
const IDS = new WeakMap<any, number>()
let ids = 0
export const call_user_func = (f: any, ...a: any[]): any => fn(f)(...a)
export const usleep = (): void => {}
export const set_time_limit = (): void => {}
export const at_ = at
export const js_ = fromJs
export const numStr_ = numStr
export { strcmp_ as strcmp, with_ as with }

/** ‎mb_strimwidth‎: العرضُ (لا العدد) بما فيه علامةُ القصّ */
export const mb_strimwidth = (x: any, from: any, width: any, mark: any = ''): string => {
  const v = [...s(x)].slice(int(from)).join('')
  const w = int(width)
  if (mb_strwidth(v) <= w) return v
  const room = w - mb_strwidth(mark)
  let o = '', n = 0
  for (const c of v) { const k = mb_strwidth(c); if (n + k > room) break; n += k; o += c }
  return o + s(mark)
}

/** ‎basename‎ بمحدِّد Unix وحده */
export const basename = (x: any, suffix: any = ''): string => {
  const v = s(x).replace(/\/+$/, '').split('/').pop() ?? ''
  const e = s(suffix)
  return e !== '' && v !== e && v.endsWith(e) ? v.slice(0, -e.length) : v
}

/** ‎mt_srand/mt_rand‎: مولِّدُ MT19937 كما يبذره PHP 7.1 فما فوق ويقصره على مدًى بلا انحياز. حالتُه تموت مع الطلب */
type Twister = { s: Uint32Array; i: number }
const twister = (): Twister => {
  const memo = ctx().memo!
  if (!memo.has('mt')) memo.set('mt', seeded(randomInt(0x100000000)))
  return memo.get('mt')
}
const seeded = (seed: number): Twister => {
  const a = new Uint32Array(624)
  a[0] = seed
  for (let i = 1; i < 624; i++) a[i] = Math.imul(1812433253, a[i - 1] ^ (a[i - 1] >>> 30)) + i
  return { s: a, i: 624 }
}
const draw = (m: Twister): number => {
  if (m.i >= 624) {
    const a = m.s
    for (let k = 0; k < 624; k++) { const y = (a[k] & 0x80000000) | (a[(k + 1) % 624] & 0x7fffffff); a[k] = a[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0) }
    m.i = 0
  }
  let y = m.s[m.i++]
  y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18
  return y >>> 0
}
export const mt_srand = (seed: any = null): void => void ctx().memo!.set('mt', seeded(Number(BigInt.asUintN(32, BigInt(int(seed))))))
export const mt_rand = (min: any = null, max: any = null): number => {
  const m = twister()
  if (min === null) return draw(m) >>> 1
  const from = int(min), size = int(max) - from + 1
  if (size < 1) throw new PhpError('ValueError', 'mt_rand(): Argument #2 ($max) must be greater than or equal to argument #1 ($min)')
  if (size > 0xffffffff) throw new PhpError('Error', 'mt_rand over 32 bits is not ported')
  let r = draw(m)
  if (Number.isInteger(Math.log2(size))) return from + (r % size)
  const limit = 0xffffffff - (0xffffffff % size) - 1
  while (r > limit) r = draw(m)
  return from + (r % size)
}
