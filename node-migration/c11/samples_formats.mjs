// C11 — ملفّاتُ استيرادٍ بصيغٍ غير CSV وXLSX: ‏XLS ‏(BIFF8 وBIFF5)، ODS، ‏XML 2003، ‏Gnumeric، ‏SYLK، ‏HTML؛ وصيغٌ حسابيّةٌ في CSV. تُكتب هنا بلا مكتبة
import { gzipSync } from 'node:zlib'
import { zip } from './samples.mjs'
import { edges, formulaEdges } from './samples_edges.mjs'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const name = (n) => (n > 26 ? name(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))
const bytes = (n, ...v) => { const b = Buffer.alloc(n * v.length); v.forEach((x, i) => (n === 1 ? b.writeUInt8(x, i) : n === 2 ? b.writeUInt16LE(x & 0xffff, i * 2) : b.writeUInt32LE(x >>> 0, i * 4))); return b }
const w = (...v) => bytes(2, ...v), dw = (...v) => bytes(4, ...v), f64 = (n) => { const b = Buffer.alloc(8); b.writeDoubleLE(n); return b }
const rec = (id, ...parts) => { const d = Buffer.concat(parts); return Buffer.concat([w(id, d.length), d]) }

/** حاويةُ OLE2: ترويسةٌ وجدولُ قطاعاتٍ ودليلٌ وتيّار. `mini` تضع التيّارَ الصغير في المخزن المصغَّر */
export function ole(stream, { entry = 'Workbook', mini = false } = {}) {
  const S = 512, end = 0xfffffffe, free = 0xffffffff, pad = (b, n) => Buffer.concat([b, Buffer.alloc((n - (b.length % n)) % n)])
  const small = mini && stream.length < 4096, body = small ? pad(pad(stream, 64), S) : pad(stream.length < 4096 ? Buffer.concat([stream, Buffer.alloc(4096 - stream.length)]) : stream, S)
  const size = small ? stream.length : Math.max(stream.length, 4096), minis = small ? Math.ceil(stream.length / 64) : 0
  const n = body.length / S, extra = small ? 1 : 0, fats = Math.ceil((n + 1 + extra + 8) / 128), fat = new Array(fats * 128).fill(free)
  for (let i = 0; i < fats; i++) fat[i] = 0xfffffffd
  fat[fats] = end; const first = fats + 1; for (let i = 0; i < n; i++) fat[first + i] = i === n - 1 ? end : first + i + 1
  if (small) fat[first + n] = end
  const dir = (label, type, start, length, child = free) => { const b = Buffer.alloc(128); b.write(label, 0, 'utf16le'); b.writeUInt16LE(label.length * 2 + 2, 64); b[66] = type; b[67] = 1; b.writeUInt32LE(free, 68); b.writeUInt32LE(free, 72); b.writeUInt32LE(child, 76); b.writeUInt32LE(start, 116); b.writeUInt32LE(length, 120); return b }
  const head = Buffer.alloc(S); Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(head); head.writeUInt16LE(0x3e, 24); head.writeUInt16LE(3, 26); head.writeUInt16LE(0xfffe, 28); head.writeUInt16LE(9, 30); head.writeUInt16LE(6, 32)
  head.writeUInt32LE(fats, 44); head.writeUInt32LE(fats, 48); head.writeUInt32LE(4096, 56); head.writeUInt32LE(small ? first + n : end, 60); head.writeUInt32LE(extra, 64); head.writeUInt32LE(end, 68); head.writeUInt32LE(0, 72)
  for (let i = 0; i < 109; i++) head.writeUInt32LE(i < fats ? i : free, 76 + i * 4)
  const table = small ? pad(dw(...Array.from({ length: 128 }, (_, i) => (i < minis ? (i === minis - 1 ? end : i + 1) : free))), S) : Buffer.alloc(0)
  return Buffer.concat([head, dw(...fat), pad(Buffer.concat([dir('Root Entry', 5, small ? first : end, small ? minis * 64 : 0, 1), dir(entry, 2, small ? 0 : first, size)]), S), body, table])
}
const wide = (s) => /[^\x00-\xff]/.test(s)
/** خلايا: نصٌّ أو عددٌ أو منطقيٌّ أو null، أو { e } خطأ، أو { f, v } صيغةٌ ونتيجتها */
export function xls(sheets, { old = false, active = 0, page = null, encode = (s) => Buffer.from(s, 'latin1'), entry, mini, cut = 0, chart = false, mulrk = false, rich = false, version = null, lock = false, more = 0, tail = 0, stray = false, extra = [], links = [], names = [] } = {}) {
  const strings = [], long = (s) => (old ? Buffer.concat([w(encode(s).length), encode(s)]) : Buffer.concat([w(s.length), bytes(1, wide(s) ? 1 : 0), Buffer.from(s, wide(s) ? 'utf16le' : 'latin1')]))
  const cell = (v, r, c) => {
    const at = w(r, c, 0)
    if (v === null) return rec(0x201, at)
    if (typeof v === 'boolean') return rec(0x205, at, bytes(1, v ? 1 : 0, 0))
    if (v.e !== undefined) return rec(0x205, at, bytes(1, v.e, 1))
    if (v.f) { const s = typeof v.v === 'string', res = s ? Buffer.from([0, 0, 0, 0, 0, 0, 255, 255]) : typeof v.v === 'boolean' ? Buffer.from([1, 0, v.v ? 1 : 0, 0, 0, 0, 255, 255]) : v.err !== undefined ? Buffer.from([2, 0, v.err, 0, 0, 0, 255, 255]) : v.v === null ? Buffer.from([3, 0, 0, 0, 0, 0, 255, 255]) : f64(v.v); if (Buffer.isBuffer(v.f)) return Buffer.concat([rec(0x06, at, res, w(v.part ? 8 : 0), dw(0), v.f), v.shared ? rec(0x4bc, Buffer.alloc(8), v.shared) : Buffer.alloc(0), s ? rec(0x207, long(v.v)) : Buffer.alloc(0)]); return Buffer.concat([rec(0x06, at, res, w(0), dw(0), ...(() => { const t = s || (v.v === null && v.err === undefined) ? Buffer.concat([bytes(1, 0x17, (v.v ?? '').length, wide(v.v ?? '') ? 1 : 0), Buffer.from(v.v ?? '', wide(v.v ?? '') ? 'utf16le' : 'latin1')]) : typeof v.v === 'boolean' ? bytes(1, 0x1d, v.v ? 1 : 0) : v.err !== undefined ? bytes(1, 0x1c, v.err) : Buffer.concat([bytes(1, 0x1f), f64(v.v)]); return [w(t.length), t] })()), s ? rec(0x207, long(v.v)) : Buffer.alloc(0)]) }
    if (typeof v === 'number' && !(f64(v).readUInt32LE(0) || f64(v).readUInt32LE(4) & 3) && Math.abs(v) > 1 && !Number.isInteger(v)) return rec(0x27e, at, dw(f64(v).readUInt32LE(4)))
    if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) < 2 ** 29 ? rec(0x27e, at, dw((v << 2) | 2)) : Number.isInteger(v * 100) && Math.abs(v * 100) < 2 ** 29 ? rec(0x27e, at, dw((Math.round(v * 100) << 2) | 3)) : rec(0x203, at, f64(v))
    if (old || v.length % 7 === 3) return rec(0x204, at, long(v))
    let i = strings.indexOf(v); if (i < 0) i = strings.push(v) - 1
    return rec(0xfd, at, dw(i))
  }
  const bof = (type) => rec(0x809, w(version ?? (old ? 0x500 : 0x600), type, 0, 0), old ? Buffer.alloc(0) : dw(0, 6))
  const bodies = sheets.map((grid, i) => Buffer.concat([bof(0x10), ...(chart ? [bof(0x20), rec(0x203, w(0, 9, 0), f64(5)), rec(0x0a)] : []), ...grid.flatMap((row, r) => (mulrk && row?.length > 1 && row.every((v) => Number.isInteger(v) && Math.abs(v) < 2 ** 29) ? [rec(0xbd, w(r, 0), ...row.flatMap((v) => [w(0), dw((v << 2) | 2)]), w(row.length - 1))] : (row ?? []).map((v, c) => cell(v, r, c)))), ...(i ? [] : extra.map(([id, ...b]) => rec(id, Buffer.from(b)))), rec(0x23e, w(i === active ? 0x6b6 : 0x2b6), Buffer.alloc(old ? 8 : 16)), rec(0x0a)]))
  // جدولُ النصوص يُقطع عند CONTINUE كلّ 700 بايت: عند بداية نصٍّ أو في وسطه
  const parts = [[dw(strings.length, strings.length + more)]]; let room = 700
  for (const s of strings) {
    const unit = wide(s) ? 2 : 1, h = Buffer.concat([w(s.length), bytes(1, (wide(s) ? 1 : 0) | (rich ? 12 : 0)), ...(rich ? [w(2), dw(6)] : [])]), b = Buffer.from(s, wide(s) ? 'utf16le' : 'latin1')
    if (room < 24) { parts.push([]); room = 700 }
    parts.at(-1).push(h); room -= h.length; let p = 0
    while (p < b.length) { const take = Math.min(b.length - p, room - (room % unit)); parts.at(-1).push(b.subarray(p, p + take)); p += take; room -= take; if (p < b.length) { if (stray) parts.at(-1).push(bytes(1, 0x41)); parts.push([bytes(1, wide(s) ? 1 : 0)]); room = 700 } }
    if (rich) { parts.at(-1).push(Buffer.alloc(14, 0x41)); room -= 14 }
  }
  if (tail) parts.at(-1).push(Buffer.alloc(tail, 1))
  const sst = old ? [] : parts.map((x, i) => rec(i ? 0x3c : 0xfc, ...x))
  const label = (i) => { const s = names[i] ?? 'S' + (i + 1); return old ? Buffer.concat([bytes(1, s.length), Buffer.from(s)]) : Buffer.concat([bytes(1, s.length, wide(s) ? 1 : 0), Buffer.from(s, wide(s) ? 'utf16le' : 'latin1')]) }
  const globals = (offsets) => Buffer.concat([bof(5), ...(lock ? [rec(0x2f, Buffer.alloc(54))] : []), ...(page === null ? [] : [rec(0x42, w(page))]), ...sheets.map((_, i) => rec(0x85, dw(offsets[i] ?? 0), w(0), label(i))), ...links.map(([id, d]) => rec(id, d)), ...sst, rec(0x0a)])
  let at = globals([]).length; const offsets = bodies.map((b) => { const o = at; at += b.length; return o })
  const book = Buffer.concat([globals(offsets), ...bodies])
  return ole(cut ? book.subarray(0, book.length - cut) : book, { entry: entry ?? (old ? 'Book' : 'Workbook'), mini })
}
const O = 'urn:oasis:names:tc:opendocument:xmlns:', NS = ['office', 'table', 'text', 'config', 'style', 'fo', 'number', 'meta', 'manifest'].map((n) => `xmlns:${n}="${O}${n === 'fo' ? 'xsl-fo-compatible' : n === 'number' ? 'datastyle' : n}:1.0"`).join(' ')
/** `cells` نصُّ ‎<table:table-row>‎ جاهزًا */
export const ods = (tables, { active = null, mime = 'application/vnd.oasis.opendocument.spreadsheet', manifest = false, drop = null, before = '' } = {}) => zip([
  ...(mime ? [['mimetype', mime, true]] : []), ...(manifest ? [['META-INF/manifest.xml', `<?xml version="1.0"?><manifest:manifest xmlns:manifest="${O}manifest:1.0">${manifest === 'late' ? '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>' : ''}<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/></manifest:manifest>`]] : []),
  ['meta.xml', `<?xml version="1.0" encoding="UTF-8"?><office:document-meta ${NS}><office:meta/></office:document-meta>`], ['styles.xml', `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS}><office:styles/></office:document-styles>`],
  ['content.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<office:document-content ${NS}>${before}<office:body><office:spreadsheet>${tables.map((t, i) => `<table:table table:name="ورقة${i + 1}">${t}</table:table>`).join('')}</office:spreadsheet></office:body></office:document-content>`],
  ...(active === null ? [] : [['settings.xml', `<?xml version="1.0" encoding="UTF-8"?><office:document-settings ${NS}><office:settings><config:config-item config:name="ActiveTable" config:type="string">ورقة${active + 1}</config:config-item></office:settings></office:document-settings>`]]),
].filter(([n]) => n !== drop))
const SS = 'urn:schemas-microsoft-com:office:spreadsheet'
export const xml2003 = (rows, extra = '') => Buffer.from(`<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="${SS}" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:ss="${SS}" xmlns:html="http://www.w3.org/TR/REC-html40"><Worksheet ss:Name="A"><Table>${rows}</Table></Worksheet>${extra}</Workbook>`)
export const gnumeric = (cells, { zipped = true, sheets = '', selected = null } = {}) => { const b = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n<gnm:Workbook xmlns:gnm="http://www.gnumeric.org/v10.dtd"><gnm:Sheets><gnm:Sheet><gnm:Name>A</gnm:Name><gnm:Cells>${cells}</gnm:Cells></gnm:Sheet>${sheets}</gnm:Sheets>${selected === null ? '' : `<gnm:UIData SelectedTab="${selected}"/>`}</gnm:Workbook>`); return zipped ? gzipSync(b) : b }

const TEXTS = ['شركة الورد', 'Rose & Co', '91234567', '+96891234567', '0912', '', ' حوله ', 'a@b.co', 'x"y', 'سطر\nثانٍ', '<b>', '=1+1', 'TRUE', '1.50', 'é', '0', '#N/A']
export function formats(r) {
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], times = (n, f) => Array.from({ length: n }, (_, i) => f(i)), out = []
  const number = () => pick([int(99999), 91234567, 96891234567, 1.25, -3.5, 0.1, 1e15, 123456789012345680, 1 / 3, 1e-7, 0, 2 ** 31, 536870911, -536870912, 99.99])
  const plain = () => pick([null, pick(TEXTS), pick(TEXTS), number(), true, false]), grid = (f) => times(1 + int(5), () => (r() < 0.1 ? null : times(1 + int(5), f)))
  // XLS
  const biff = () => pick([plain, plain, plain, () => ({ e: pick([0, 7, 15, 23, 29, 36, 42, 99]) }), () => pick([{ f: 1, v: pick(['نتيجة', 'x', 5, 1.5, true, false, null]) }, { f: 1, v: null, err: 7 }])])()
  for (let i = 0; i < 140; i++) out.push(xls(times(1 + int(2), () => grid(biff)), { active: int(2), mini: r() < 0.5, chart: r() < 0.2, rich: r() < 0.3 }))
  for (let i = 0; i < 12; i++) out.push(xls([times(1 + int(3), () => times(1 + int(5), () => int(9999) - 50))], { mulrk: true }))
  out.push(xls([[['a']]], { lock: true }), xls([[['a']]], { version: 0x400 }), xls([times(60, (i) => ['نصٌّ غنيّ ' + i, 'plain ' + i])], { rich: true }), xls([[[2.5, -2.5, 1024.75, 0.0000001, 1e300, -1e-5, 123456.789, 4294967296.5, 3.0000000000000004]]]))
  for (const [p, b] of [[932, [0x83, 0x65, 0x83, 0x58]], [936, [0xc4, 0xe3, 0xba, 0xc3]], [949, [0xc7, 0xd1, 0xb1, 0xdb]], [950, [0xa4, 0xa4, 0xa4, 0xe5]], [65001, [...Buffer.from('نصّ')]], [367, [0x41, 0x42]], [1200, [0x41, 0x00]], [874, [0xa1, 0xa2]], [437, [0x82]], [9999, [0x41]]]) out.push(xls([[['x', 'y']]], { old: true, page: p, encode: (s) => (s === 'x' ? Buffer.from(b) : Buffer.from(s, 'latin1')) }))
  out.push(xls([times(40, (i) => [`مورّد طويلُ الاسم رقم ${i} `.repeat(4), `Latin name ${i} `.repeat(5)])]), xls([times(3000, (i) => [i, `ن${i}`])]), xls([]), xls([[['a']]], { cut: 30 }), xls([[['a']]], { entry: 'Other' }), ole(Buffer.from('ليس سجلّات')))
  const cp = (label) => { const d = new TextDecoder(label), map = new Map(times(256, (i) => [d.decode(Uint8Array.of(i)), i])); return (s) => Buffer.from([...s].map((c) => map.get(c) ?? 63)) }
  for (const [page, label] of [[1256, 'windows-1256'], [1252, 'windows-1252'], [null, 'windows-1252'], [1251, 'windows-1251'], [10000, 'macintosh'], [1254, 'windows-1254']]) for (let i = 0; i < 6; i++) out.push(xls([grid(biff)], { old: true, page, encode: cp(label), mini: r() < 0.5 }))
  // ODS
  const p = (s) => `<text:p>${s}</text:p>`, rep = (n) => (r() < 0.2 ? ` table:number-${n}-repeated="${1 + int(3)}"` : '')
  const odsCell = () => {
    const v = pick([plain, plain, () => ({ x: 1 })])(), k = rep('columns')
    if (v === null) return `<table:table-cell${k}/>`
    if (typeof v === 'string') return `<table:table-cell${k} office:value-type="string">${v.split('\n').map((l) => p(esc(l))).join('')}</table:table-cell>`
    if (typeof v === 'number') return `<table:table-cell${k} office:value-type="float" office:value="${v}">${p(v)}</table:table-cell>`
    if (typeof v === 'boolean') return `<table:table-cell${k} office:value-type="boolean" office:boolean-value="${v}">${p(v)}</table:table-cell>`
    return pick([
      `<table:table-cell office:value-type="percentage" office:value="0.125">${p('12.5%')}</table:table-cell>`, `<table:table-cell office:value-type="currency" office:currency="USD" office:value="12">${p('$12.00')}</table:table-cell>`, `<table:table-cell office:value-type="float" office:value="7">${p('£7')}</table:table-cell>`,
      `<table:table-cell office:value-type="date" office:date-value="${pick(['2026-12-20', '2026-12-20T10:20:30', '1900-01-05', '1999-02-28T23:59:59', '1890-05-06'])}">${p('20/12/2026')}</table:table-cell>`, `<table:table-cell office:value-type="time" office:time-value="${pick(['PT10H20M30S', 'PT26H00M00S', '-PT01H30M00S'])}">${p('10:20')}</table:table-cell>`,
      `<table:table-cell office:value-type="string"><office:annotation>${p('تعليق')}</office:annotation>${p('أ<text:s text:c="3"/>ب<text:line-break/>ج<text:s/><text:span>د<text:tab/></text:span>')}</table:table-cell>`, `<table:table-cell>${p('بلا نوع')}</table:table-cell>`, `<table:covered-table-cell/>`,
      `<table:table-cell table:formula="of:=[.A1]&amp;&quot; . &quot;&amp;SUM([.B1:.B2];3)" office:value-type="string">${p('محفوظ')}</table:table-cell>`, `<table:table-cell table:formula="of:=1+2" office:value-type="float" office:value="3">${p('3')}</table:table-cell>`, `<table:table-cell table:formula="of:=LEFT(&quot;abc&quot;;2)"/>`,
    ])
  }
  const odsRow = () => `<table:table-row${rep('rows')}>${times(int(5), odsCell).join(r() < 0.2 ? '\n ' : '')}</table:table-row>`
  const odsTable = () => times(1 + int(5), () => pick([odsRow, odsRow, () => `<table:table-header-rows>${odsRow()}</table:table-header-rows>`, () => `<table:table-row-group>${odsRow()}<table:table-rows>${odsRow()}</table:table-rows></table:table-row-group>`, () => '<table:table-column table:number-columns-repeated="5"/>'])()).join('')
  for (let i = 0; i < 300; i++) out.push(ods(times(1 + int(2), odsTable), { active: r() < 0.3 ? int(3) : null, ...(r() < 0.1 ? { mime: null, manifest: true } : {}) }))
  const one = `<table:table-row><table:table-cell office:value-type="string">${p('س')}</table:table-cell></table:table-row>`
  out.push(ods([]), ods(['']), ods([one], { drop: 'meta.xml' }), ods([one], { drop: 'styles.xml' }), ods([one], { mime: 'application/zip' }), ods([one + '<bad>']), ods([one.replace('string', 'nope')]), ods([one.replace('<text:p>', '<text:p>&nbsp;')]))
  // XML 2003
  const at = (a) => ` ss:${a}`, xCell = () => {
    const v = pick([plain, plain, () => ({ x: 1 })])(), k = r() < 0.15 ? at(`Index="${1 + int(8)}"`) : '', m = r() < 0.1 ? at(`MergeAcross="${1 + int(2)}"`) : ''
    if (v === null) return `<Cell${k}${m}/>`
    if (v.x) return pick([`<Cell${k}><Data ss:Type="DateTime">2026-12-20T10:20:30.000</Data></Cell>`, `<Cell${k}><Data ss:Type="Error">#REF!</Data></Cell>`, `<Cell${k}><ss:Data ss:Type="String" xmlns="http://www.w3.org/TR/REC-html40">أ<B>ب</B></ss:Data></Cell>`, `<Cell${k} ss:Formula="=RC[-1]&amp;&quot;R1C1&quot;"><Data ss:Type="String">x</Data></Cell>`, `<Cell${k} ss:Formula="=1+R1C1"><Data ss:Type="Number">5</Data></Cell>`, `<Cell${k}><Data ss:Type="String">a&nbsp;&eacute;&amp;b</Data></Cell>`, `<Cell${k}><Data>بلا نوع</Data></Cell>`])
    return `<Cell${k}${m}><Data ss:Type="${typeof v === 'string' ? 'String' : typeof v === 'number' ? 'Number' : 'Boolean'}">${typeof v === 'boolean' ? Number(v) : esc(v)}</Data></Cell>`
  }
  const xRow = () => `<Row${r() < 0.15 ? at(`Index="${1 + int(9)}"`) : ''}>${times(int(6), xCell).join('')}</Row>`
  for (let i = 0; i < 250; i++) out.push(xml2003('<Column ss:Width="90"/>' + times(1 + int(5), xRow).join('\n'), r() < 0.2 ? '<Worksheet ss:Name="B"><Table><Row><Cell><Data ss:Type="String">ثانية</Data></Cell></Row></Table></Worksheet>' : ''))
  out.push(xml2003(''), xml2003('<Row></Bad>'), Buffer.from(xml2003('<Row><Cell><Data ss:Type="String">س</Data></Cell></Row>').toString().replace('<?mso', '<!DOCTYPE x><?mso')))
  // Gnumeric
  const gCell = (row, col) => { const v = pick([plain, plain, () => ({ x: 1 })])(), a = `Row="${row}" Col="${col}"`; if (v === null) return pick(['', `<gnm:Cell ${a} ValueType="10"/>`]); if (v.x) return pick([`<gnm:Cell ${a}>=1+2</gnm:Cell>`, `<gnm:Cell ${a}>=UPPER("ab")&amp;A1</gnm:Cell>`, `<gnm:Cell ${a} ValueType="50">#DIV/0!</gnm:Cell>`, `<gnm:Cell ${a}>نصّ بلا نوع</gnm:Cell>`]); return `<gnm:Cell ${a} ValueType="${typeof v === 'string' ? 60 : typeof v === 'number' ? 40 : 20}">${typeof v === 'boolean' ? String(v).toUpperCase() : esc(v)}</gnm:Cell>` }
  const gSheet = () => times(1 + int(5), (row) => times(int(5), (col) => gCell(row, col)).join('')).join('')
  for (let i = 0; i < 150; i++) out.push(gnumeric(gSheet(), { zipped: r() < 0.8 }))
  out.push(gnumeric('<gnm:Cell Row="0" Col="0" ValueType="40">2</gnm:Cell><gnm:Cell Row="1" Col="0" ValueType="40">3</gnm:Cell><gnm:Cell Row="0" Col="1" ExprID="1">=A1*$A$1+A1</gnm:Cell><gnm:Cell Row="1" Col="1" ExprID="1"/>'), gnumeric('<gnm:Cell Row="0" Col="0" ValueType="60">أ</gnm:Cell>', { sheets: '<gnm:Sheet><gnm:Name>B</gnm:Name><gnm:Cells><gnm:Cell Row="0" Col="0" ValueType="60">ب</gnm:Cell></gnm:Cells></gnm:Sheet>', selected: 1 }), gnumeric('<gnm:Cell Row="0" Col="0" ValueType="40">س</gnm:Cell>'), gnumeric('<bad'))
  // SYLK
  const sCell = (row, col) => { const v = pick([plain, plain, plain, () => ({ x: 1 })])(); if (v === null) return ''; const X = `C;Y${row};X${col}`; if (v.x) return pick([`${X};K6;E1+2+3`, `${X};K"س";ERC[-1]&"x"`, `${X};K"a";AComment`, `F;W1 3 20\nF;P1;FG0G;Y${row};X${col}`, `F;Y${row}\nC;X${col};K7`, `F;SDM1;Y${row};X${col}`, `F;P9;Y${row};X${col}`]); return `${X};K${typeof v === 'number' ? v : typeof v === 'boolean' ? String(v).toUpperCase() : `"${v.replace(/;/g, ';;').replace(/\n/g, ' ')}"`}` }
  for (let i = 0; i < 200; i++) out.push(Buffer.from(['ID;PWXL;N;E', 'P;PGeneral', 'P;P0', ...(r() < 0.5 ? ['P;FArial;M200', 'P;EArial;M200;SB'] : []), 'B;Y9;X9', ...times(1 + int(5), (y) => times(1 + int(4), (x) => sCell(y + 1, x + 1)).filter(Boolean)).flat(), 'E', ''].join(pick(['\n', '\r\n']))))
  out.push(Buffer.from('ID;P\nC;Y1;X1;K"a;;b"\nC;Y1;X2;K"\x1bBAe\x1bBO"\nC;Y2;X1;K5;EA\nE\n'), Buffer.from('ID;P\nC;Y1;X1;K1;\nE\n'), Buffer.from('ID;P\nC;Y1;X1;K2;ER1C1*2\nC;Y2;X1;K4;ER[-1]C+1\nC;Y3;X1;S;R2;C1;K5\nE\n'), Buffer.from('ID;P\nC;K"بلا موضع"\nE\n'))
  // HTML
  const hv = () => pick([plain, plain, plain, () => ({ x: 1 })])(), hCell = () => {
    const v = hv(), k = r() < 0.12 ? ` colspan="${1 + int(3)}"` : '', q = r() < 0.12 ? ` rowspan=${1 + int(3)}` : '', t = pick(['td', 'td', 'th']), end = r() < 0.2 ? '' : `</${t}>`
    if (v === null) return `<${t}${k}${q}>${pick(['', '&nbsp;', ' '])}${end}`
    if (v.x) return pick([`<${t}>أ<br>ب${end}`, `<${t}><b>غامق</b> ثمّ <i>مائل</i>${end}`, `<${t}><p>ف1</p><p>ف2</p>${end}`, `<${t}><a href="x">رابط</a>${end}`, `<${t}><ul><li>1<li>2</ul>${end}`, `<${t}>&eacute; &#1587; &lt;x&gt; &unknown; & x${end}`, `<${t} data-type="s">00123${end}`, `<${t} data-type="n" data-value="5">خمسة${end}`, `<${t} data-type="b">TRUE${end}`, `<${t}><table><tr><td>داخل<td>ثانٍ</table>${end}`, `<${t}><span class="comment">تعليق</span>ظاهر${end}`, `<${t}><img src="">صورة${end}`, `<${t}>=1+2${end}`])
    return `<${t}${k}${q}>${esc(v)}${end}`
  }
  const hRow = () => `<tr>${times(int(5), hCell).join(r() < 0.3 ? '\n  ' : '')}${r() < 0.2 ? '' : '</tr>'}`
  const hTable = () => `<table border=1>${r() < 0.3 ? '<thead>' + hRow() + '</thead><tbody>' : ''}${times(1 + int(4), hRow).join('\n')}</table>`
  for (let i = 0; i < 500; i++) out.push(Buffer.from(pick([(t) => `<html><head><meta charset="utf-8"><title>ع</title><style>td{x:1}</style></head><body>${t}</body></html>`, (t) => `<html><body>\n${t}\n</body></html>\n`, (t) => t, (t) => `${r() < 0.2 ? '<!DOCTYPE html>\n' : ''}<html><body><h1>عنوان</h1><p>فقرة</p>${t}<hr>${hTable()}</body></html>`, (t) => `<div>قبل ${t} بعد</div>`, (t) => `\ufeff<!-- x --><html><body>${t}<ul><li>أ</li><li>ب</li></ul></body></html>`])(hTable())))
  for (const t of ['<p>واحد</p><p>اثنان</p>', '<b>نصّ</b> حرّ<br>سطر<br/>', '<x>', '<table><tr><td>a</td></tr>', '<html><body>نصٌّ مباشر<table><tr><td>1</td></tr></table></body></html>', '<!ENTITY x><table><tr><td>1</td></tr></table>', '<table><tr><td>a<tr><td>b</table>', '<table><td>a<td>b</table>', '<h1>أ</h1></p><h2>ب</h2>', '<table><tr><td>1 < 2 & 3</td></tr></table>', '<b><i>1</b>', '<table><tr><td><font>1</td><td>2</td></tr></table>', '<div><span>1</div>', '<table><tr><td><a href=x>1</td></tr></table>', '<table><tr><td>1</div></td></tr></table>', '<html><body><table><tr><td>1</body></html>', '<body></body><p>1</p>', '<p>a</p></body></html><p>b</p>', '<head><head></head></head><p>1</p>', '<br/>1<br />', '<em><p>1</em>', '<table><tr><td>1<tr><td><table><tr><td>2</td></tr></table></td></tr></table>', '<table><tr><td><script>a<b</script>1</td></tr></table>', '<p>1</p><title>x</title><p>2</p>', '<td>1</td><td>2</td>', '<li>1</li><li>2</li>', '<p>&#65;&#x42;&nbsp;c&amp;d&copy;</p>', '<p>&copy2</p>', '<p>a &amp b</p>', '<table><tr><td data-type="n">x</td><td data-type="e">#N/A</td><td data-type="f">=1+1</td><td data-type="s" data-formula="=2+3">9</td><td data-type="b">x</td><td data-type="zz">7</td><td data-value="55">6</td></tr></table>', '<table><tr><td>a<hr>b</td></tr></table>', '<table><tr><td height=5>a</td></tr></table>x<p>y</p>', '<p>1</body>2</p>', '<p>1</p><body>', '<html><body><html><p>1</p></body></html>', '<x>1</x><p>1</p>', '<b></b><p></p><table><tr><td></td></tr></table><b>1</b>', '<table><tr><td><b></b></td><td><p></p></td><td><a href=x></a></td><td><br></td></tr></table>', '<i>x</i><h2></h2><em></em>', '<table><tr><td a="1" a="2">1</td></tr></table>', '<style>a>b</style><p>1</p>', '<p>1<//p><b>2</b>', '<p>1</ p><b>2</b>']) out.push(Buffer.from(t))
  return out.concat(edges())
}

/** صيغٌ في CSV: صفٌّ من قيمٍ ثمّ صيغةٌ في كلّ سطر */
export function formulas(r) {
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], out = []
  const DATA = ['شركة', '91234567', '5', '-2.5', '', 'abc def', 'TRUE', '0'], leaf = () => pick([() => String(int(20)), () => pick(['10/3', '1/7', '-10/3', '100.25', 'AA1']), () => pick(['1.5', '.5', '2e3', '10%', '-3', '+4', 'TRUE', 'false']), () => `"${pick(['a', 'x""y', '', '5', '1,234', '5%', '$3', '1/2', 'س', ' ', '#N/A', 'TRUE'])}"`, () => pick(['A1', 'B1', '$C$1', 'D1', 'E1', 'F1', 'G1', 'h1', 'Z9', ...(r() < 0.1 ? ['A1:C1', 'B1:B2'] : [])]), () => pick(['A1', 'C1', 'D1'])])()
  const one = (d) => (d <= 0 || r() < 0.25 ? leaf() : pick([
    () => `${one(d - 1)}${pick(['+', '-', '*', '/', '^', '&', '=', '<', '>', '<=', '>=', '<>', ' + ', ' & '])}${one(d - 1)}`, () => `(${one(d - 1)})`, () => `-${one(d - 1)}`, () => `(${one(d - 1)}&${pick(['C1:C3', 'B1:D1', 'B1:B4', 'B3:B4'])})`, () => `${one(d - 1)}%`, call(d), call(d), call(d),
  ])())
  const call = (d) => () => { const a = () => one(d - 1), range = () => pick(['A1:H1', 'B1:D1', 'A1', 'C1:C1', a()]), [f, ...args] = pick([
    ['LEFT', a, a], ['LEFT', a], ['RIGHT', a, () => int(9)], ['MID', a, () => int(4), () => int(5)], ['LEN', a], ['UPPER', a], ['LOWER', a], ['TRIM', a], ['CLEAN', a], ['EXACT', a, a], ['T', a], ['FIND', a, a], ['FIND', a, a, () => int(3)], ['SEARCH', a, a], ['REPLACE', a, () => int(3), () => int(3), a], ['SUBSTITUTE', a, () => pick(['"a"', '"1"', a()]), a], ['SUBSTITUTE', a, () => '"1"', a, () => int(3)], ['REPT', a, () => int(4)],
    ['ISBLANK', a], ['ISNUMBER', a], ['ISTEXT', a], ['ISERROR', a], ['ISNA', a], ['ISLOGICAL', a], ['ISNONTEXT', a], ['ISERR', a], ['NOT', a], ['ABS', a], ['INT', a], ['SQRT', a], ['SIGN', a], ['ROUND', a, () => int(4) - 1], ['MOD', a, a], ['POWER', a, () => int(4)],
    ['CONCATENATE', a, () => pick([a(), 'B1:D1', 'B1:B9'])], ['CONCAT', range, a], ['TEXTJOIN', () => '"-"', () => pick(['TRUE', 'FALSE']), range], ['SUM', range, a], ['SUM', range], ['COUNT', range, a], ['COUNTA', range], ['AVERAGE', range], ['MAX', range, a], ['MIN', range], ['PRODUCT', range, a], ['AND', a, range], ['OR', a, a], ['XOR', a, a], ['HYPERLINK', a, a], ['HYPERLINK', a], ['IF', a, a, a], ['IF', a, a], ['IFERROR', a, a], ['IFNA', a, a], ['TRUE'], ['NA'], ['VALUE', () => pick(['"5"', '"1,200"', '"$7"', 'B1', '"abc"', 'TRUE'])], ['NOSUCH', a]]); return `${pick([f, f, f.toLowerCase()])}(${args.map((x) => x()).join(pick([',', ', ']))})` }
  const quote = (s) => `"${s.replace(/"/g, '""')}"`
  const file = (list) => DATA.map(quote).join(',') + '\n' + list.map((f) => quote(f)).join('\n') + '\n'
  for (let i = 0; i < 400; i++) out.push(file(['=' + one(1 + int(3))]))
  for (const f of ['="0912345"', '=+96891234567', '=-5', '=', '==', '=5+', '=*5', '=abc', '=abc def', '=5 5', '=(1', '=1)', '=A1:', '=SUM(A:A)', '=SUM(B:D)', '=LEFT()', '=LEFT("a",1,2)', '=SUM()', '=IF(TRUE,,2)', '=IF(FALSE,1,)', '= 1 + 2 ', '=1,2', '="a', '=1!', '=A2', '=B3', '=[x]', '={1,2}', '=TODAY1', '=cmd|x', '=1=1=1', '=2^3^2', '=-2^2', '=5%%', '="a"&"b"="ab"', '=1><2', '=<b>', '=شركة', '=شركة الورد', '=#N/A', '=#REF!', '=TRUE', '=A0', '=1.', '=1..2', '=@SUM(1)', "='x'!A1", '=ERROR.TYPE(#N/A)', '=ROUND(2.5,0)', '=ROUND(-1234.5,-2)', '=10/3', '=1/0', '=0.1+0.2', '=1e20', '=99999999999999999', '=REPT("ab",3)', '=~1', '=1;2', '=;', '=//', '=--5', '=+', '=()', '=SUM(1;2)']) out.push(file([f]))
  for (const f of formulaEdges()) out.push(file([f]))
  out.push(file(['=A3+1', '=A2+1']), file(['=A2']), file(['=A3&"x"', 'قيمة']), file(['=A3', '=B1*2', '=A3+A4']))
  return out
}
