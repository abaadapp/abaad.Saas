/** C11 — قارئاتُ PhpSpreadsheet المبنيّةُ على XML: ODS وجدولُ XML 2003. بوضع «البيانات وحدها» */
import type { DateTime } from 'luxon'
import { parseDate } from '../parse_date.js'
import { type Bounds, errorCode, Grid, integral, isNumeric, real, string, Unreadable, wrapped, type Cell } from './cell.js'
import { columnName } from './shift.js'

// ───── XML ─────
export type Node = { name: string; local: string; ns: string; attrs: { name: string; local: string; ns: string; value: string }[]; children: (Node | string)[] }
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
export const entities = (s: string) =>
  s.replace(/&([^;\s&]*);?/g, (m, k: string) => {
    if (!m.endsWith(';')) throw new Unreadable('xml entity')
    const n = /^#x[0-9a-f]+$/i.test(k) ? Number.parseInt(k.slice(2), 16) : /^#\d+$/.test(k) ? Number(k.slice(1)) : null
    if (n !== null) return String.fromCodePoint(n)
    if (NAMED[k] === undefined) throw new Unreadable('xml entity')
    return NAMED[k]
  })
/** شجرةُ المستند؛ وما لا يصحّ XML يُرفض كما ترفضه libxml */
export function parse(source: string, cdata = true): Node {
  const text = source.replace(/\r\n?/g, '\n')
  const root: Node = { name: '', local: '', ns: '', attrs: [], children: [] }
  const stack: { node: Node; scope: Record<string, string> }[] = [{ node: root, scope: { xml: 'http://www.w3.org/XML/1998/namespace' } }]
  const token = /<!--[^]*?-->|<\?[^]*?\?>|<!\[CDATA\[([^]*?)\]\]>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>|([^<]+)|</g
  for (let m; (m = token.exec(text)); ) {
    const top = stack[stack.length - 1]
    if (m[1] !== undefined) {
      if (cdata) top.node.children.push(m[1])
    }
    else if (m[2] !== undefined) {
      if (stack.length < 2 || top.node.name !== m[2]) throw new Unreadable('xml tag mismatch')
      stack.pop()
    } else if (m[3] !== undefined) {
      if (stack.length === 1 && root.children.some((c) => typeof c !== 'string')) throw new Unreadable('xml roots')
      const raw = [...m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], entities(a[2] ?? a[3]).replace(/[\t\n]/g, ' ')] as const)
      const scope = { ...top.scope }
      for (const [k, v] of raw) if (k === 'xmlns') scope[''] = v
        else if (k.startsWith('xmlns:')) scope[k.slice(6)] = v
      const split = (name: string, dflt: string) => {
        const at = name.indexOf(':')
        return at < 0 ? { name, local: name, ns: dflt } : { name, local: name.slice(at + 1), ns: scope[name.slice(0, at)] ?? '' }
      }
      const node: Node = { ...split(m[3], scope[''] ?? ''), attrs: raw.filter(([k]) => !/^xmlns(:|$)/.test(k)).map(([k, value]) => ({ ...split(k, ''), value })), children: [] }
      top.node.children.push(node)
      if (!m[5]) stack.push({ node, scope })
    } else if (m[6] !== undefined) {
      if (stack.length === 1) {
        if (m[6].trim() !== '') throw new Unreadable('text outside xml root')
      } else top.node.children.push(entities(m[6]))
    } else if (m[0] === '<') throw new Unreadable('xml markup')
  }
  const main = root.children.find((c): c is Node => typeof c !== 'string')
  if (stack.length !== 1 || !main) throw new Unreadable('xml end')
  return main
}
const kids = (n: Node) => n.children.filter((c): c is Node => typeof c !== 'string')
const named = (n: Node, ns: string, local: string) => kids(n).filter((c) => c.ns === ns && c.local === local)
const attr = (n: Node, ns: string, local: string): string | null => n.attrs.find((a) => a.ns === ns && a.local === local)?.value ?? null
/** ‎getElementsByTagNameNS‎ — بترتيب المستند */
const within = (n: Node, ns: string, local: string): Node[] => kids(n).flatMap((c) => [...(c.ns === ns && c.local === local ? [c] : []), ...within(c, ns, local)])
/** ‎(string) $simpleXml‎: نصُّ العنصر نفسه بلا أبنائه */
const own = (n: Node) => n.children.filter((c) => typeof c === 'string').join('')
const everything = (n: Node): string => n.children.map((c) => (typeof c === 'string' ? c : everything(c))).join('')
const phpInt = (s: string | null) => Number(/^[ \t\n\r\v\f]*[+-]?\d+/.exec(s ?? '')?.[0] ?? 0)
const phpFloat = (s: string | null) => Number(/^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(s ?? '')?.[0] ?? 0)

/** XmlScanner::scan: ما فيه تعريفُ مستندٍ يُرفض، وما عداه يصير UTF-8 */
export function scan(bytes: Buffer, forbidden = '<!DOCTYPE'): string {
  const bare = bytes.toString('latin1').replace(/\0/g, '')
  if (bare.includes(forbidden)) throw new Unreadable('XXE')
  const bom = bytes.toString('hex', 0, 4)
  let charset = bom.startsWith('feff') ? 'utf-16be' : bom.startsWith('fffe') ? 'utf-16le' : null
  charset ??= (/encoding\s*=\s*(["'])(.+?)\1/s.exec(bare)?.[2] ?? 'utf-8').toLowerCase()
  let text: string
  try {
    text = new TextDecoder(charset).decode(bytes)
  } catch {
    throw new Unreadable(`charset ${charset}`)
  }
  return text.replace(/^\uFEFF/, '')
}

// ───── التاريخ ─────
/** Date::PHPToExcel بتقويم 1900 */
export function serial(value: string): number {
  const m = /^\s*(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,6})\d*)?)?)?\s*Z?\s*$/.exec(value)
  if (!m) {
    let at: DateTime
    try {
      at = parseDate(value)
    } catch {
      throw new Unreadable(`date ${value}`)
    }
    return days(at.year, at.month, at.day) + (at.hour * 3600 + at.minute * 60 + at.second) / 86400
  }
  const [y, mo, d, h, mi, s] = [1, 2, 3, 4, 5, 6].map((i) => Number(m[i] ?? 0))
  const at = Date.UTC(y, mo - 1, d)
  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59 || new Date(at).getUTCDate() !== d) throw new Unreadable(`date ${value}`)
  return days(y, mo, d) + (h * 3600 + mi * 60 + Number(`${s}.${(m[7] ?? '').padEnd(6, '0')}`)) / 86400
}
function days(y: number, mo: number, d: number): number {
  // في كانون الثاني وشباط 1900 وحدهما يومٌ أقلّ: 29 شباط الذي زاده إكسل لم يأتِ بعد (وما قبل 1900 يحسبه PhpSpreadsheet بالزيادة)
  return Math.round(Date.UTC(y, mo - 1, d) / 86400000) + 25569 - (y === 1900 && mo <= 2 ? 1 : 0)
}

// ───── ODS ─────
const O = 'urn:oasis:names:tc:opendocument:xmlns:'
const [OFFICE, TABLE, TEXT, CONFIG] = [`${O}office:1.0`, `${O}table:1.0`, `${O}text:1.0`, `${O}config:1.0`]
/** نصُّ الفقرة: السطرُ والمسافاتُ عناصرُ لا محارف */
function paragraph(n: Node): string {
  return n.children
    .map((c) => (typeof c === 'string' ? c : (c.name === 'text:line-break' ? '\n' : c.name === 'text:s' ? ' '.repeat(Math.max(0, attr(c, TEXT, 'c') === null ? 1 : phpInt(attr(c, TEXT, 'c')))) : '') + paragraph(c)))
    .join('')
}
/** FormulaTranslator::convertToExcelFormulaValue */
function excelFormula(open: string): string {
  // عمقُ الأقواس يستمرّ بعد كلّ نصٍّ مقتبس: «;» تفصل الوسائطَ داخلها وحدها
  const depth = { call: 0, matrix: 0 }
  const separate = (from: string, to: string, text: string, level: keyof typeof depth) => {
    const [opening, closing] = level === 'call' ? '()' : '{}'
    return [...text]
      .map((c) => {
        if (c === opening) depth[level]++
        else if (c === closing) depth[level]--
        return c === from && depth[level] > 0 ? to : c
      })
      .join('')
  }
  return open
    .split('"')
    .map((part, i) => {
      if (i % 2) return part
      let quoted = false
      const guarded = [...part].map((c) => ((quoted = c === "'" ? !quoted : quoted), c === '.' && quoted ? '\uFFFE' : c)).join('')
      const plain = guarded
        .replace(/\[\$?([^.]+)\.([^.]+):\.([^.]+)\]/gimu, '$1!$2:$3')
        .replace(/\[\$?([^.]+)\.([^.]+)\]/gimu, '$1!$2')
        .replace(/\[\.([^.]+):\.([^.]+)\]/gimu, '$1:$2')
        .replace(/\[\.([^.]+)\]/gimu, '$1')
        .replace(/\uFFFE/g, '.')
        .replaceAll('$$', '')
      return separate('|', ';', separate(';', ',', separate(';', ',', plain, 'call'), 'matrix'), 'matrix')
        .replace(/(?<![\p{L}\p{N}_])(?<!com\.microsoft\.)(floor|ceiling)\s*\(/giu, '$1.ODS(')
        .replace(/COM\.MICROSOFT\./gi, '')
    })
    .join('"')
}
export const isOds = (zip: Map<string, () => Buffer>): boolean => {
  const mime = zip.get('mimetype')?.()
  if (mime) return mime.toString() === 'application/vnd.oasis.opendocument.spreadsheet'
  const manifest = zip.get('META-INF/manifest.xml')?.()
  if (!manifest) return false
  const M = `${O}manifest:1.0`
  return kids(parse(scan(manifest))).find((e) => e.ns === M && attr(e, M, 'full-path') === '/')?.attrs.find((a) => a.ns === M && a.local === 'media-type')?.value === 'application/vnd.oasis.opendocument.spreadsheet'
}
export function readOds(zip: Map<string, () => Buffer>, bounds: Bounds): Cell[][] {
  const read = (name: string) => {
    const part = zip.get(name)?.()
    if (!part) throw new Unreadable(name)
    return parse(scan(part), false) // قارئُ ODS لا يأخذ من الفقرة إلّا عُقدَ النصّ
  }
  read('meta.xml')
  read('styles.xml')
  const content = read('content.xml')
  const tables = within(content, OFFICE, 'body').slice(0, 1).flatMap((b) => within(b, OFFICE, 'spreadsheet')).flatMap((s) => within(s, TABLE, 'table'))
  if (!tables.length) throw new Unreadable('no sheet')
  let active = tables[0]
  if (zip.has('settings.xml')) {
    const chosen = within(read('settings.xml'), CONFIG, 'config-item').find((i) => attr(i, CONFIG, 'name') === 'ActiveTable')
    active = tables.find((t) => chosen && attr(t, TABLE, 'name') === everything(chosen)) ?? active
  }
  // كلُّ الأوراق تُقرأ وتُعدّ في الحدود، والنشطةُ وحدها تُعاد
  const grids = tables.map((t) => odsTable(t, bounds))
  return Grid.chosen(grids, grids[tables.indexOf(active)])
}
function odsTable(table: Node, bounds: Bounds): Grid {
  const grid = new Grid(bounds)
  let row = 0
  const readRow = (n: Node) => {
    const repeat = attr(n, TABLE, 'number-rows-repeated') === null ? 1 : phpInt(attr(n, TABLE, 'number-rows-repeated'))
    let column = 0
    for (const cell of kids(n)) {
      const wide = attr(cell, TABLE, 'number-columns-repeated') === null ? 1 : phpInt(attr(cell, TABLE, 'number-columns-repeated'))
      const columns = Array.from({ length: Math.max(0, wide) }, (_, i) => column + i)
      // ‎for ($i = 0; $i < $colRepeats; ++$i)‎ ثمّ زيادةٌ واحدة: التكرارُ الصفريّ يتقدّم خليّةً
      const at = column
      column += Math.max(1, wide)
      if (!grid.allow(row, at)) continue // وما بعدها أبعدُ منها
      const value = odsValue(cell)
      const formula = attr(cell, TABLE, 'formula')
      const literal = formula === null ? null : excelFormula(formula.slice(Math.max(formula.indexOf(':='), 0) + 1))
      for (const c of columns) {
        // الفارغةُ تُسأل عنها الحدودُ ولا تُكتب، ولو تكرّر صفُّها مليون مرّة
        if (!grid.allow(row, c) || (literal === null && value === undefined)) continue
        for (let r = 0; r < repeat; r++) {
          if (literal !== null) grid.formula(row + r, c, literal, value)
          else grid.set(row + r, c, value!)
        }
      }
    }
    row += repeat
  }
  const rows = (n: Node, group: boolean) => {
    for (const c of kids(n)) {
      if (c.local === 'table-row') readRow(c)
      else if (group && (c.local === 'table-header-rows' || c.local === 'table-rows')) rows(c, false)
      else if (group && c.local === 'table-row-group') rows(c, true)
    }
  }
  for (const c of kids(table).filter((k) => k.ns === TABLE)) {
    if (c.local === 'table-row') readRow(c)
    else if (c.local === 'table-header-rows' || c.local === 'table-rows') rows(c, false)
    else if (c.local === 'table-row-group') rows(c, true)
  }
  return grid
}
/** undefined: خليّةٌ لا تُكتب أصلًا */
function odsValue(cell: Node): Cell | undefined {
  const paragraphs = kids(cell).filter((c) => c.name === 'text:p')
  const formula = attr(cell, TABLE, 'formula')
  let value: Cell | undefined
  if (paragraphs.length) {
    const text = paragraphs.map(paragraph).join('\n')
    let type = attr(cell, OFFICE, 'value-type') ?? ''
    if (/\$|£|￥/.test(text)) type = type.replaceAll('float', 'currency')
    const number = () => phpFloat(attr(cell, OFFICE, 'value'))
    if (type === 'string') value = string(text)
    else if (type === 'boolean') value = attr(cell, OFFICE, 'boolean-value') === 'true'
    else if (type === 'percentage' || type === 'currency') value = real(number())
    else if (type === 'float') value = integral(number())
    else if (type === 'date') value = real(serial(attr(cell, OFFICE, 'date-value') ?? ''))
    else if (type === 'time') {
      const m = /^(-?)PT(\d+)H(\d+)M(\d+)/.exec(attr(cell, OFFICE, 'time-value') ?? '')
      if (!m || Number(m[3]) > 59 || Number(m[4]) > 60) throw new Unreadable('time')
      const day = new Date(Date.UTC(1899, 11, 30 + Math.floor(Number(m[2]) / 24)))
      value = days(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()) + ((Number(m[2]) % 24) * 3600 + Number(m[3]) * 60 + Number(m[4])) / 86400
      if (m[1]) value = -value
    } else if (type !== '' && formula === null) throw new Unreadable(`cell type ${type}`)
    else value = null
  }
  return value
}

// ───── XML 2003 ─────
const SS = 'urn:schemas-microsoft-com:office:spreadsheet'
export const isXml2003 = (text: string): boolean => text.includes('<?xml version="1.0"') && text.includes('xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet')
/** AddressHelper::convertFormulaToA1 */
function a1(formula: string, row: number, column: number): string {
  if (formula.startsWith('of:')) return formula.slice(3).split('"').map((p, i) => (i % 2 ? p : p.replaceAll('[.', '').replaceAll(':.', ':').replaceAll(']', ''))).join('"')
  const at = (ref: string | undefined, here: number) => (!ref ? here : ref[0] === '[' ? here + phpInt(ref.slice(1)) : phpInt(ref))
  return formula
    .split('"')
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(/(R((?:\[-?\d*\])|(?:\d*))?)(C((?:\[-?\d*\])|(?:\d*))?)/gi, (_m, _r, r, _c, c) => {
            const [y, x] = [at(r, row), at(c, column)]
            if (y <= 0 || x <= 0) throw new Unreadable('R1C1')
            return columnName(x) + y
          })
    )
    .join('"')
}
export function readXml2003(text: string, unentity: (s: string) => string, bounds: Bounds): Cell[][] {
  const book = parse(unentity(text))
  const sheets = named(book, SS, 'Worksheet')
  if (!sheets.length) throw new Unreadable('no worksheet')
  // ‎setActiveSheetIndex(0)‎ في الختام: الأولى تُعاد، وكلُّها يُقرأ
  const grids = sheets.map((sheet) => xmlTable(named(sheet, SS, 'Table')[0], bounds))
  return Grid.chosen(grids, grids[0])
}
function xmlTable(table: Node | undefined, bounds: Bounds): Grid {
  const grid = new Grid(bounds)
  let row = 0
  let merged = 0
  for (const r of table ? named(table, SS, 'Row') : []) {
    row++
    if (attr(r, SS, 'Index') !== null) row = phpInt(attr(r, SS, 'Index'))
    if (row < 1 || row > 1_048_576) continue
    let column = 0
    let before = 0
    for (const c of named(r, SS, 'Cell')) {
      if (attr(c, SS, 'Index') !== null) column = phpInt(attr(c, SS, 'Index'))
      else if (column === before) column++
      before = column
      if (!grid.allow(row - 1, column - 1)) continue
      merged += phpInt(attr(c, SS, 'MergeAcross'))
      const data = named(c, SS, 'Data')[0]
      if (data) {
        const formula = attr(c, SS, 'Formula')
        const value = xmlValue(data)
        if (formula !== null && attr(data, SS, 'Type') !== 'Error') grid.formula(row - 1, column - 1, a1(formula, row, column), value)
        else grid.set(row - 1, column - 1, value)
      } else if (attr(c, SS, 'MergeAcross') !== null || attr(c, SS, 'MergeDown') !== null) grid.mark(row - 1, column - 1)
      column++
      for (; merged > 0; merged--) column++
    }
  }
  return grid
}
function xmlValue(data: Node): Cell {
  const type = attr(data, SS, 'Type')
  const text = own(data)
  if (type === 'String') return string(everything(data))
  if (type === 'Number') return wrapped(phpFloat(text))
  if (type === 'Boolean') return isNumeric(text) ? Number(text) !== 0 : true
  if (type === 'DateTime') return real(serial(text))
  if (type === 'Error') return errorCode(text)
  return null
}
