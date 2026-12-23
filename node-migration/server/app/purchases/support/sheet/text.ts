/** C11 — قارئا PhpSpreadsheet لنصٍّ موسوم: SYLK ‏(.slk) وHTML (وهو ما تصدّره أنظمةٌ كثيرة باسم ‎.xls‎) */
import { bind, errorCode, Formula, Grid, isNumeric, real, string, typed, Unreadable, whole, type Cell } from './cell.js'
import { shift } from './formula.js'
import { HTML_ENTITIES, SYLK } from './tables.js'

const php = (s: string) => Number(/^[ \t\n\r\v\f]*[+-]?\d+/.exec(s)?.[0] ?? 0)

// ───── SYLK ─────
export const isSylk = (b: Buffer): boolean => {
  const head = b.toString('latin1', 0, 2048)
  return head.startsWith('ID;P') && head.includes(';')
}
export function readSylk(b: Buffer): Cell[][] {
  const grid = new Grid()
  let row = ''
  let column = ''
  let formats = 0
  let fonts = 0
  for (const line of b.toString('utf8').match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    let text = line
    if (text.includes('\x1b')) for (const [k, v] of SYLK) text = text.replaceAll(k, v)
    const [type, ...fields] = text.replace(/[ \t\n\r\0\x0B]+$/, '').replaceAll(';;', '¤').replaceAll(';', '\t').replaceAll('¤', ';').split('\t')
    if (type === 'P') {
      if (fields.includes('')) throw new Unreadable('empty field')
      if (fields.some((f) => f[0] === 'P')) formats++
      else if (fields.some((f) => 'EFMLS'.includes(f[0]))) fonts++
      continue
    }
    let data = ''
    let formula: string | null = null
    let shared: { row: number; column: number; on: boolean } = { row: -1, column: -1, on: false }
    for (const f of fields) {
      if (f === '') throw new Unreadable('empty field')
      const v = f.slice(1)
      if (type === 'F' && f[0] === 'W') {
        const wide = v.split(' ')
        if (wide.length < 3) throw new Unreadable('width')
        if (wide[2] !== '') grid.widen(php(wide[1]))
      }
      if (type === 'C') {
        if (f[0] === 'X') column = v
        else if (f[0] === 'Y') row = v
        else if (f[0] === 'K') data = v
        else if (f[0] === 'E') formula = a1(`=${v}`, row, column)
        else if (f[0] === 'C') shared = { ...shared, column: php(v) }
        else if (f[0] === 'R') shared = { ...shared, row: php(v) }
        else if (f[0] === 'S') shared = { ...shared, on: true }
      } else if (type === 'F' ? 'CX'.includes(f[0]) : f[0] === 'X' || f[0] === 'C') column = v
      else if (type === 'F' ? 'RY'.includes(f[0]) : f[0] === 'Y' || f[0] === 'R') row = v
    }
    const [y, x] = [php(row) - 1, php(column) - 1]
    if (type === 'F' && row !== '' && column !== '') {
      const format = fields.findLast((f) => f[0] === 'P')
      const style = fields.filter((f) => f[0] === 'S').join('')
      const font = Number(/M([1-9]\d*)/.exec(style)?.[1] ?? 0)
      if ((format && /^P\d+$/.test(format) && php(format.slice(1)) < formats) || /[DIBLRTS]/.test(style.replace(/^S/, '')) || (font > 0 && font <= fonts)) {
        if (y < 0 || x < 0) throw new Unreadable('coordinate')
        grid.mark(y, x)
      }
    }
    if (type !== 'C') continue
    if (x < 0 || row === '') throw new Unreadable('coordinate')
    if (y < 0) continue // الصفُّ صفر لا يظهر في الجدول
    const numeric = isNumeric(data)
    const plain = data.length > 1 && data.startsWith('"') && data.endsWith('"') ? data.slice(1, -1) : data === '"' ? '' : data
    const saved: Cell = numeric ? Number(plain) : plain
    if (shared.on && shared.row >= 0 && shared.column >= 0) {
      const from = grid.get(shared.row - 1, shared.column - 1)
      const source = from instanceof Formula ? from.text : from
      if (typeof source !== 'string') throw new Unreadable('shared formula')
      grid.set(y, x, typed(shift(source, y + 1 - shared.row, x + 1 - shared.column), saved))
    } else grid.set(y, x, formula !== null ? typed(formula, saved) : typed(plain))
  }
  return grid.toArray()
}
/** ‎R1C1‎ إلى ‎A1‎ خارج النصوص المقتبسة */
function a1(formula: string, row: string, column: string): string {
  const letters = (n: number): string => (n > 26 ? letters(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))
  const at = (ref: string, here: string) => (ref === '' ? php(here) : ref[0] === '[' ? php(here) + php(ref.slice(1)) : php(ref))
  return formula
    .split('"')
    .map((p, i) =>
      i % 2
        ? p
        : p.replace(/(R(\[?-?\d*\]?))(C(\[?-?\d*\]?))/g, (_m, _r, r: string, _c, c: string) => {
            if (at(c, column) <= 0) throw new Unreadable('R1C1')
            return letters(at(c, column)) + at(r, row)
          })
    )
    .join('"')
}

// ───── HTML ─────
type El = { name: string; attrs: Record<string, string>; children: (El | string)[]; up: El | null }
const VOID = new Set(['area', 'base', 'basefont', 'br', 'col', 'frame', 'hr', 'img', 'input', 'isindex', 'link', 'meta', 'param', 'embed'])
/** libxml2: htmlStartClose — فتحُ الثاني يُغلق الأوّل */
const CLOSES: Record<string, string> = {
  a: 'a fieldset table td th', address: 'dd dl dt form li ul', b: 'center p td th', big: 'p', caption: 'col colgroup tbody tfoot thead tr', col: 'col colgroup tbody tfoot thead tr', colgroup: 'colgroup tbody tfoot thead tr',
  dd: 'dt', dir: 'dd dl dt form ul', dl: 'form ul', dt: 'dd dl', font: 'center td th', form: 'form', h1: 'fieldset form li p table', h2: 'fieldset form li p table', h3: 'fieldset form li p table',
  h4: 'fieldset form li p table', h5: 'fieldset form li p table', h6: 'fieldset form li p table',
  head: 'a abbr acronym address b bdo big blockquote body br center cite code dd dfn dir div dl dt em fieldset font form frameset h1 h2 h3 h4 h5 h6 hr i iframe img kbd li listing map menu ol p pre q s samp small span strike strong sub sup table tt u ul var xmp',
  hr: 'form', i: 'center', legend: 'fieldset', li: 'li', link: 'body frameset', listing: 'dd dl dt fieldset form li table ul', menu: 'dd dl dt form ul', ol: 'form', option: 'optgroup option',
  p: 'address blockquote body caption center col colgroup dd dir div dl dt fieldset form frameset h1 h2 h3 h4 h5 h6 head hr li listing menu ol p pre table tbody td tfoot th title tr ul xmp',
  pre: 'dd dl dt fieldset form li table ul', s: 'p', script: 'noscript', small: 'p', span: 'td th', strike: 'p', style: 'body frameset', tbody: 'tbody tfoot', td: 'tbody td tfoot th tr', tfoot: 'tbody',
  th: 'tbody td tfoot th tr', thead: 'tbody tfoot', title: 'body frameset', tr: 'tbody tfoot tr', tt: 'p', u: 'p td th', ul: 'address form menu ol pre', xmp: 'dd dl dt fieldset form li table ul',
}
const closes = new Map(Object.entries(CLOSES).map(([k, v]) => [k, new Set(v.split(' '))]))
const PRIORITY: Record<string, number> = { div: 150, td: 160, th: 160, tr: 170, thead: 180, tbody: 180, tfoot: 180, table: 190, head: 200, body: 200, html: 220 }
const priority = (n: string) => PRIORITY[n] ?? 100
const entities = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]+);?|#(\d+);?|([a-zA-Z][a-zA-Z0-9]*)(;?))/gi, (m, hex, dec, name) => {
    const n = hex ? Number.parseInt(hex, 16) : dec ? Number(dec) : null
    if (n !== null) return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\ufffd'
    if (HTML_ENTITIES[name] !== undefined) return HTML_ENTITIES[name]
    // أطولُ اسمٍ معروفٍ في أوّله، وما بعده نصّ
    for (let n = name.length - 1; n > 1; n--) if (HTML_ENTITIES[name.slice(0, n)] !== undefined) return HTML_ENTITIES[name.slice(0, n)] + m.slice(n + 1)
    return m
  })
/** عناصرُ تجب نهايتُها قبل نهاية ما يحويها */
const STRICT = new Set(['b', 'big', 'center', 'em', 'font', 'i', 's', 'small', 'strike', 'strong', 'sub', 'sup', 'tt', 'u'])
/** شجرةُ libxml2 لـHTML: عناصرُ ضمنيّة، وإغلاقٌ تلقائيّ، ووسمُ نهايةٍ لا يُغلق ما هو أعلى منه */
function dom(source: string): El {
  const doc: El = { name: '#document', attrs: {}, children: [], up: null }
  let at = doc
  const push = (name: string, attrs: Record<string, string> = {}) => {
    const el: El = { name, attrs, children: [], up: at }
    at.children.push(el)
    at = el
  }
  const open = () => {
    const out: string[] = []
    for (let e: El | null = at; e && e !== doc; e = e.up) out.push(e.name)
    return out
  }
  const autoClose = (name: string) => {
    while (at !== doc && closes.get(at.name)?.has(name)) at = at.up!
  }
  const implied = (name: string) => {
    if (name === 'html') return
    if (at === doc && !open().length) {
      const html = doc.children.find((c): c is El => typeof c !== 'string' && c.name === 'html')
      if (html) at = html
      else push('html')
    }
    if (name === 'body' || name === 'frameset' || name === 'head') return
    if (open().length <= 1 && ['script', 'style', 'meta', 'link', 'title', 'base'].includes(name)) {
      if (!(at.children as (El | string)[]).some((c) => typeof c !== 'string' && c.name === 'head')) push('head')
    } else if (!['noframes', 'frame', 'frameset'].includes(name) && !open().some((n) => n === 'body' || n === 'head')) push('body')
  }
  const text = (s: string) => {
    if (s.trim() === '' && ['#document', 'html', 'head'].includes(at.name)) return
    // بعد ‎</head>‎ صريحةٍ لا يُفتح الجسمُ لنصّ
    const headed = at.name === 'html' && at.children.some((c) => typeof c !== 'string' && c.name === 'head')
    if (['#document', 'html', 'head'].includes(at.name) && !headed) {
      autoClose('p')
      implied('p')
      push('p')
    }
    const last = at.children.length - 1
    if (typeof at.children[last] === 'string') at.children[last] += s
    else at.children.push(s)
  }
  const token = /<!--[^]*?(?:-->|$)|<![^>]*>|<\?[^>]*>|<\/[^a-zA-Z>][^>]*>|<\/([a-zA-Z][^\s>/]*)[^>]*>|<([a-zA-Z][^\s>/]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)|</g
  for (let m; (m = token.exec(source)); ) {
    if (m[1] !== undefined) {
      const name = m[1].toLowerCase()
      const names = open()
      // خطأُ libxml يصير في Laravel استثناءً يردّ الملفّ: نهايةٌ بلا بداية، ونهايةٌ تقفز فوق ما تجب نهايتُه
      if (name === 'body' || name === 'html') {
        const keep = names.length - 1 - (names.includes('body') ? names.lastIndexOf('body') : names.length - 1)
        while (open().length > keep + 1) at = at.up! // والعنصران يبقيان مفتوحين إلى آخر المستند
        continue
      }
      const depth = names.indexOf(name)
      if (depth < 0) throw new Unreadable(`unexpected </${name}>`)
      if (names.slice(0, depth).some((n) => priority(n) > priority(name))) throw new Unreadable(`misplaced </${name}>`)
      if (names.slice(0, depth).some((n) => STRICT.has(n))) throw new Unreadable(`</${name}> mismatch`)
      for (let i = 0; i <= depth; i++) at = at.up!
    } else if (m[2] !== undefined) {
      const name = m[2].toLowerCase()
      const attrs: Record<string, string> = {}
      for (const a of m[3].matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attrs[a[1].toLowerCase()] ??= entities(a[2] ?? a[3] ?? a[4] ?? '')
      autoClose(name)
      const names = open()
      implied(name)
      if ((name === 'html' && names.length) || (name === 'head' && names.length !== 1) || (name === 'body' && names.includes('body'))) throw new Unreadable(`misplaced <${name}>`)
      push(name, attrs)
      if (VOID.has(name) || m[4]) at = at.up!
      else if (name === 'script' || name === 'style') {
        const end = source.toLowerCase().indexOf(`</${name}`, token.lastIndex)
        at.children.push(source.slice(token.lastIndex, end < 0 ? undefined : end))
        token.lastIndex = end < 0 ? source.length : end
      }
    } else if (m[5] !== undefined) text(entities(m[5]))
    else if (m[0] === '<') text('<')
  }
  return doc
}
export function isHtml(b: Buffer): boolean {
  const head = b.toString('latin1', 0, 2048).replace(/^\xef\xbb\xbf/, '')
  const trim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
  return trim(head).startsWith('<') && /<[a-zA-Z/!?]|\0/.test(head) && trim(b.toString('latin1', Math.max(0, b.length - 2048))).endsWith('>')
}
/** ما يُنسَّق في FORMATS، والتنسيقُ يُنشئ الخليّة */
const STYLED = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'hr', 'strong', 'b', 'i', 'em'])
const SPAN = ['span', 'div', 'font', 'i', 'em', 'strong', 'b']
const BLOCK = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ol', 'ul', 'p']
export function readHtml(text: string): Cell[][] {
  const grid = new Grid()
  let row = 0
  let column = 0
  let content = ''
  let level = 0
  let starts = [0]
  const taken = new Set<string>()
  const trimmed = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
  const flush = (attrs: Record<string, string>) => {
    if (trimmed(content) !== '') {
      if (row < 1) throw new Unreadable('row 0')
      grid.set(row - 1, column, cell(attrs, content))
    }
    content = ''
  }
  const mark = () => {
    if (row < 1) throw new Unreadable('row 0')
    grid.mark(row - 1, column)
  }
  const inner = (el: El) => {
    for (const c of el.children) {
      if (typeof c === 'string') {
        const t = trimmed(c).replace(/[ \t\n\r\v\f]+/g, ' ')
        content += t === '\u00a0' ? '' : t
      } else element(c)
    }
  }
  const element = (el: El): void => {
    const { name, attrs } = el
    if (name === 'body') {
      row = 1
      column = 0
      content = ''
      level = 0
      inner(el)
    } else if (name === 'title') {
      inner(el)
      content = ''
    } else if (SPAN.includes(name)) {
      if (attrs.class !== 'comment') inner(el)
      if (STYLED.has(name)) mark()
    } else if (name === 'hr' || name === 'br') {
      if (name === 'hr') {
        flush(attrs)
        row++
        mark()
        row++
      }
      if (level > 0) {
        content += '\n'
        mark()
      } else {
        flush(attrs)
        row++
      }
    } else if (name === 'a') {
      if (attrs.href !== undefined) mark()
      inner(el)
    }    else if (BLOCK.includes(name)) {
      if (level > 0) {
        content += content !== '' && content !== '0' ? '\n' : ''
        mark()
        inner(el)
      } else {
        if (content > '') {
          flush(attrs)
          row++
        }
        inner(el)
        flush(attrs)
        if (STYLED.has(name)) mark()
        row++
        column = 0
      }
    } else if (name === 'li') {
      if (level > 0) {
        content += content !== '' && content !== '0' ? '\n' : ''
        inner(el)
      } else {
        if (content > '') flush(attrs)
        row++
        inner(el)
        flush(attrs)
        column = 0
      }
    } else if (name === 'img') return
    else if (name === 'table') {
      flush(attrs)
      if (level === 0) column = 0
      starts[++level] = column
      if (level > 1 && row > 1) row--
      inner(el)
      level--
      column = starts.pop() ?? 0
      if (level > 1) column++
      else row++
    } else if (name === 'tr') {
      column = starts[level]
      content = ''
      inner(el)
      row++
    } else if (name === 'td' || name === 'th') {
      while (taken.has(`${row},${column}`)) column++
      inner(el)
      flush(attrs)
      const down = attrs.rowspan === undefined ? 1 : php(attrs.rowspan)
      const across = attrs.colspan === undefined ? 1 : Math.max(1, php(attrs.colspan))
      if (down < 1) throw new Unreadable('rowspan')
      if (attrs.rowspan !== undefined) for (let r = 0; r < Math.min(down, 5000); r++) for (let c = 0; c < across; c++) taken.add(`${row + r},${column + c}`)
      if ((attrs.rowspan !== undefined || attrs.colspan !== undefined) && grid.get(row - 1, column) === undefined) grid.set(row - 1, column, null)
      column += across
    } else inner(el)
  }
  inner(dom(text.replace(/\0[^]*$/, '').replace(/<$/, ''))) // libxml تقف عند أوّل بايتٍ صفريّ
  return grid.toArray()
}
/** flushCell: ‎data-type‎ يحدّد النوع، و‎data-value‎ القيمة، و‎data-formula‎ الصيغة */
function cell(attrs: Record<string, string>, content: string): Cell | Formula {
  const type = attrs['data-type']
  if (type === undefined) return typed(attrs['data-value'] ?? content)
  if (attrs['data-formula'] !== undefined) return new Formula(attrs['data-formula'], bind(content))
  const value = attrs['data-value'] ?? content
  switch (type) {
    case 's':
    case 'str':
    case 'inlineStr':
      return string(value)
    case 'null':
      return null
    case 'n':
      return isNumeric(value) ? (/^\s*[+-]?\d+\s*$/.test(value) ? whole(value) : real(Number(value))) : typed(content)
    case 'b': {
      const word = content.toUpperCase()
      const known = content === '☑' || content === '1' || word === 'TRUE' ? true : content === '☐' || content === '0' || word === 'FALSE' ? false : null
      if (known === null) return string(value)
      return attrs['data-value'] === undefined ? known : value !== '' && value !== '0'
    }
    case 'e':
      return errorCode(value)
    case 'f':
      return new Formula(value)
    default:
      return typed(content)
  }
}
