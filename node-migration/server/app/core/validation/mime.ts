/**
 * C1 — نوع الملفّ من بايتاته لما تسأل عنه قواعد النظام: image وmimes (jpg png gif bmp webp pdf heic doc docx xls xlsx).
 *
 * ليست libmagic كاملة: هي قواعدها نفسها لهذه الأنواع (قُرئت من قاعدة fileinfo المترجَمة في PHP 8.4.29) **بترتيب قوّتها هناك**، فأوّل ما يطابق يُؤخذ.
 * وما سواها يعود null («نوعٌ آخر») لا اسمًا مخترعًا؛ والقاعدة تردّه كما يردّه Laravel. يحرسها c1/mime.mjs ببايتاتٍ محرَّفة أمام finfo.
 */
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'image/heic': 'heic',
  'application/msword': 'doc',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/zip': 'zip',
  'image/heif': 'heif',
  'image/avif': 'avif',
  'image/tiff': 'tif',
  'image/vnd.microsoft.icon': 'ico',
  'image/svg+xml': 'svg',
}
/** Symfony MimeTypes: أوّل امتدادٍ للنوع */
export const guessExtension = (mime: string): string | null => EXT[mime] ?? null

const at = (b: Buffer, o: number, s: string) =>
  b.length >= o + s.length && b.toString('latin1', o, o + s.length) === s
/** search/N: أوّل موضعٍ من N موضعٍ يبدأ عندها النصّ */
const search = (b: Buffer, from: number, range: number, s: string) => {
  if (from < 0 || from > b.length) return -1
  const i = b.subarray(from, from + range - 1 + s.length).indexOf(s, 0, 'latin1')
  return i < 0 ? -1 : from + i
}
const OOXML: Array<[string, string | null]> = [
  ['word/', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['ppt/', null],
  ['xl/', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['visio/', null],
  ['AppManifest.xaml', null],
]

/** مجلّدات مستند OLE2 (doc/xls) ‎[النوع، الاسم]‎ كما يقرؤها readcdf.c؛ قائمةٌ فارغة لمستندٍ تالف، وundefined إن لم يكن مستندًا */
function oleEntries(b: Buffer): Array<[number, string]> | undefined {
  if (b.length < 512 || !b.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex')))
    return undefined
  if (b.readUInt16LE(30) > 20 || b.readUInt16LE(32) > 20) return undefined
  const size = 1 << b.readUInt16LE(30)
  const sector = (n: number): Buffer | null => {
    const o = (n + 1) * size
    return o + size <= b.length ? b.subarray(o, o + size) : null
  }
  const sat: number[] = []
  const add = (n: number) => {
    const s = sector(n)
    if (s) for (let i = 0; i + 4 <= size; i += 4) sat.push(s.readInt32LE(i))
    return s !== null
  }
  for (let i = 0; i < 109; i++) {
    const n = b.readInt32LE(76 + i * 4)
    if (n < 0) break
    if (!add(n)) return []
  }
  let d = b.readInt32LE(68)
  if (b.readUInt32LE(72) > 1032) return []
  for (let left = b.readUInt32LE(72), hop = 0; d >= 0 && left > 0; left--) {
    const s = sector(d)
    if (!s || ++hop > 10000) return []
    for (let i = 0; i + 8 <= size; i += 4) {
      const n = s.readInt32LE(i)
      if (n < 0) break
      if (!add(n)) return []
    }
    d = s.readInt32LE(size - 4)
  }
  /** سلسلة قطّاعات؛ null لسلسلةٍ مكسورة أو دائرة */
  const chain = (n: number): Buffer[] | null => {
    if (n === -2) return []
    const out: Buffer[] = []
    for (; n >= 0; n = sat[n]) {
      const s = n < sat.length ? sector(n) : null
      if (!s || out.length >= 10000) return null
      out.push(s)
    }
    return out.length ? out : null
  }
  const dir = chain(b.readInt32LE(48))
  if (!dir || !chain(b.readInt32LE(60))) return []
  return dir.flatMap((s) =>
    Array.from({ length: Math.floor(size / 128) }, (_, i): [number, string] => [
      s[i * 128 + 66],
      s.toString('utf16le', i * 128, i * 128 + 64).split('\0')[0],
    ])
  )
}

// ───── نصٌّ فيه توقيعُ PDF: ما يسمّيه libmagic قبله ─────
const BOM = '(?:\\xef\\xbb\\xbf)?'
const starts = (prefix: string, words: string, flags = '') =>
  new RegExp(`^${prefix}(?:${words})`, flags)
/**
 * ‎is_json.c‎: قائمةٌ أو كائنٌ تامّ. أرخى من JSON.parse: محارفُ التحكّم داخل النصوص مقبولة (إلّا الصفر)، والأعدادُ والثوابتُ بأوّلها.
 */
function isJson(b: Buffer): boolean {
  const s = b.toString('latin1')
  let i = 0
  const space = () => {
    while (i < s.length && ' \n\r\t'.includes(s[i])) i++
  }
  const string = (): boolean => {
    while (i < s.length) {
      const c = s[i++]
      if (c === '\0') return false
      if (c === '"') return true
      if (c !== '\\') continue
      const e = s[i++]
      if (e === 'u') {
        if (!/^[0-9a-f]{4}$/i.test(s.slice(i, i + 4))) return false
        i += 4
      } else if (e === undefined || !'"\\/bfnrt'.includes(e)) return false
    }
    return false
  }
  const value = (depth: number): boolean => {
    if (depth > 250) return false
    space()
    const c = s[i]
    if (c === undefined) return false
    let ok = false
    if (c === '"') {
      i++
      ok = string()
    } else if (c === '[' || c === '{') {
      i++
      ok = members(c === '[' ? ']' : '}', depth)
    } else {
      const m = /^(?:true|false|null|-?\d*(?:\.\d*)?(?:[eE][+-]?\d+)?)/.exec(s.slice(i, i + 400))
      ok = m !== null && m[0] !== '' && m[0] !== '-'
      if (ok) i += m![0].length
    }
    space()
    return ok
  }
  const members = (end: string, depth: number): boolean => {
    while (i < s.length) {
      space()
      // فاصلةٌ زائدة قبل الإغلاق مقبولةٌ عنده
      if (s[i] === end) {
        i++
        return true
      }
      if (end === '}') {
        if (s[i++] !== '"' || !string()) return false
        space()
        if (s[i++] !== ':') return false
      }
      if (!value(depth + 1)) return false
      const c = s[i++]
      if (c === end) return true
      if (c !== ',') return false
    }
    return false
  }
  return /^\s*[[{]/.test(s) && value(0) && i >= s.length
}
/** ‎is_csv‎: سطران فأكثر في كلٍّ منها عددُ الفواصل نفسُه، ولا يُنظر بعد العاشر */
function isCsv(file: Buffer): boolean {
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
  return lines >= 2
}
/** وأنواعٌ أقوى من توقيع PDF في داخل النصّ */
const STRONGER = [
  starts(BOM, '<html>|<!doctype\\s+html|<!--[^]*?(?:<html>|<!doctype\\s+html)', 'i'),
  starts(`${BOM}\\s*`, '<!DOCTYPE svg'),
  starts(BOM, '<\\?xml version="|(?:Received|Return-Path|Relay-Version):|Article|#!/bin/(?:ba)?sh\\s|#!/usr/bin/env node'),
  starts('', 'BEGIN:VCARD', 'i'),
  starts('', '%!|\\{\\\\rtf[^]|BEGIN:VCALENDAR\\n|ID;P'),
  starts(`${BOM}\\s*`, 'P[23]\\s'),
]
/** بلا بايتات تحكّم، والأصفارُ في آخره تُقصّ */
function isText(b: Buffer): boolean {
  let n = Math.min(b.length, 65536)
  while (n > 1 && b[n - 1] === 0) n--
  if (n % 2 && n < b.length) n++ // القصّ إلى طولٍ زوجيّ، احتمالَ UTF-16
  return !b.subarray(0, n).some((c) => c < 7 || (c > 13 && c < 32 && c !== 27) || c === 127)
}
/** أيسبق نوعٌ نصّيٌّ آخر توقيعَ PDF الذي في داخله؟ */
const otherText = (b: Buffer): boolean =>
  isJson(b) || isCsv(b) || STRONGER.some((r) => r.test(b.toString('latin1', 0, 4096)))

export function sniffMime(b: Buffer): string | null {
  if (b.length < 2) return null
  const ole = oleEntries(b)
  if (ole) {
    const has = (...n: string[]) => ole.some(([t, x]) => t === 2 && n.includes(x))
    if (has('EncryptedPackage', 'EncryptedSummary')) return null
    if (has('Workbook', 'Book')) return 'application/vnd.ms-excel'
    return has('WordDocument') ? 'application/msword' : null
  }
  if (at(b, 0, '\xff\xd8\xff') && b.length >= 4) return 'image/jpeg'
  if (
    at(b, 0, '\x89PNG\r\n\x1a\n') &&
    (at(b, 8, '\0\0\0\rIHDR') || (at(b, 8, '\0\0\0\x04CgBI') && at(b, 24, '\0\0\0\rIHDR')))
  )
    return 'image/png'
  if (/^(?:\xef\xbb\xbf|\n)?%PDF-/.test(b.toString('latin1', 0, 8)))
    return isText(b) && isCsv(b) ? null : 'application/pdf'
  if (at(b, 0, 'GIF8')) return 'image/gif'
  if (at(b, 0, 'II*\0') || at(b, 0, 'MM\0*') || at(b, 0, 'II+\0') || at(b, 0, 'MM\0+'))
    return 'image/tiff'
  if (at(b, 0, 'PK\x03\x04')) return zip(b)
  if (at(b, 4, 'ftyp')) {
    const brand = b.toString('latin1', 8, 12)
    return brand === 'heic' || brand === 'heix'
      ? 'image/heic'
      : ['mif1', 'heim', 'heis', 'avic'].includes(brand)
        ? 'image/heif'
        : brand === 'avif' || brand === 'avis'
          ? 'image/avif'
          : null
  }
  if (at(b, 0, 'RIFF')) return at(b, 8, 'WEBP') ? 'image/webp' : null
  if (
    at(b, 0, 'BM') &&
    b.length >= 18 &&
    [12, 16, 40, 52, 56, 64, 108, 124].includes(b.readUInt32LE(14))
  )
    return 'image/bmp'
  if (at(b, 0, '\0\0\x01\0') && b[9] === 0 && b.readUInt16LE(4) > 0)
    return 'image/vnd.microsoft.icon'
  if (at(b, 0, '<svg') && search(b, 0, 1025, '%PDF-') >= 0 && !isCsv(b)) return 'application/pdf'
  if (at(b, 0, '<svg') || (at(b, 0, '<?xml version=') && search(b, 0, 4096, '<svg') >= 0))
    return 'image/svg+xml'
  // آخرها قاعدةٌ للنصوص وحدها: ملفٌّ في أوّل 1024 موضعًا منه توقيع PDF
  if (search(b, at(b, 0, '\xef\xbb\xbf') ? 3 : 0, 1025, '%PDF-') >= 0 && !otherText(b)) {
    if (isText(b)) return 'application/pdf'
  }
  return null
}
/** ‎PK\3\4‎: مستندُ Office يُعرف باسم الملفّ الأوّل، أو الثالث فالرابع فالخامس إن بدأ الأرشيف بأجزاء OOXML — وإلّا zip */
function zip(b: Buffer): string | null {
  const name = (o: number): string | null | undefined => OOXML.find(([p]) => at(b, o, p))?.[1]
  const first = name(30)
  if (first !== undefined) return first
  if (
    b.length >= 22 &&
    /\[Content_Types\]\.xml|_rels\/\.rels|docProps|customXml/.test(
      b.toString('latin1', 30, 30 + 8192)
    )
  ) {
    let p = search(b, b.readUInt32LE(18) + 49, 6000, 'PK\x03\x04')
    if (p >= 0) p = search(b, p + 30, 6000, 'PK\x03\x04')
    for (let i = 0; i < 3 && p >= 0; i++) {
      const t = name(p + 30)
      if (t !== undefined) return t
      p = search(b, p + 56, 6000, 'PK\x03\x04')
    }
  }
  return at(b, 30, 'mimetypeapplication/') ? null : 'application/zip'
}
