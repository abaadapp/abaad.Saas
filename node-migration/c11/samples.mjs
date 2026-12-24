// C11 — ملفّاتُ استيرادٍ للاختبار: CSV بفواصل وترميزاتٍ واقتباسٍ مختلف، وXLSX مكتوبٌ هنا بلا مكتبة
import { crc32, deflateRawSync } from 'node:zlib'
const cp1256 = (s) => { const d = new TextDecoder('windows-1256'), map = new Map(Array.from({ length: 256 }, (_, i) => [d.decode(Uint8Array.of(i)), i])); return Buffer.from([...s].map((c) => map.get(c) ?? 63)) }
export function zip(files) {
  const local = [], dir = []; let at = 0
  for (const [name, text, store] of files) {
    const raw = Buffer.from(text), data = store ? raw : deflateRawSync(raw), n = Buffer.from(name), h = Buffer.alloc(30), d = Buffer.alloc(46)
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20, 4); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26)
    d.writeUInt32LE(0x02014b50); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt16LE(store ? 0 : 8, 10); d.writeUInt32LE(crc32(raw), 16); d.writeUInt32LE(data.length, 20); d.writeUInt32LE(raw.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(at, 42)
    local.push(h, n, data); dir.push(d, n); at += 30 + n.length + data.length
  }
  const e = Buffer.alloc(22), size = dir.reduce((s, b) => s + b.length, 0)
  e.writeUInt32LE(0x06054b50); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(at, 16)
  return Buffer.concat([...local, ...dir, e])
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org'
/** خلايا: نصٌّ (مشترك) أو عددٌ أو { raw: ‎<c …>‎ } */
export function xlsx(grid, { active = 0, store = false } = {}) {
  const strings = [], ref = (x, y) => { let c = ''; for (let n = x + 1; n; n = Math.floor((n - 1) / 26)) c = String.fromCharCode(65 + ((n - 1) % 26)) + c; return c + (y + 1) }
  const cell = (v, x, y) => (v === null ? '' : v?.raw ? v.raw.replace('@', ref(x, y)) : typeof v === 'number' ? `<c r="${ref(x, y)}"><v>${v}</v></c>` : typeof v === 'boolean' ? `<c r="${ref(x, y)}" t="b"><v>${v ? 1 : 0}</v></c>` : `<c r="${ref(x, y)}" t="s"><v>${strings.push(v) - 1}</v></c>`)
  const sheet = `${X}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetData>${grid.map((r, y) => (r ? `<row r="${y + 1}">${r.map((v, x) => cell(v, x, y)).join('')}</row>` : '')).join('')}</sheetData></worksheet>`
  const other = `${X}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1"><v>7</v></c></row></sheetData></worksheet>`
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><bookViews><workbookView activeTab="${active}"/></bookViews><sheets><sheet name="أ" sheetId="1" r:id="rId1"/><sheet name="ب" sheetId="2" r:id="rId2"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${NS}/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', sheet, store], ['xl/worksheets/sheet2.xml', other],
    ['xl/sharedStrings.xml', `${X}<sst xmlns="${NS}/spreadsheetml/2006/main">${strings.map((s) => (s.startsWith('<') ? `<si>${s}</si>` : `<si><t xml:space="preserve">${esc(s)}</t></si>`)).join('')}</sst>`],
  ])
}
const FIELDS = ['شركة الورد', 'Rose Co', '91234567', '+96891234567', '0912', '٩١٢٣', '1.50', '1e3', '12345678901234567', '', 'a@b.co', 'قال "نعم"', 'سطر\nثانٍ', 'مع, فاصلة', 'x;y', ' حوله ', 'TRUE', 'false', '-5', '.5', '0.5', '007', 'C:\\dir\\', "d'x", '1,234', '#N/A', '5.']
export function samples(r) {
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], out = []
  const quote = (f, d) => (f.includes(d) || /["\n]/.test(f) || r() < 0.2 ? `"${f.replace(/"/g, '""')}"` : f)
  for (let i = 0; i < 400; i++) {
    const d = pick([',', ',', ';', '\t', '|']), w = 1 + int(5), eol = pick(['\n', '\r\n', '\n']), rows = Array.from({ length: 1 + int(6) }, () => (r() < 0.05 ? '' : Array.from({ length: w }, () => quote(pick(FIELDS), d)).join(d)))
    const text = (r() < 0.05 ? 'sep=' + d + eol : '') + rows.join(eol) + (r() < 0.6 ? eol : '')
    out.push(r() < 0.12 ? cp1256(text.replace(/[٠-٩]/g, '1')) : Buffer.from((r() < 0.15 ? '\ufeff' : '') + text))
  }
  for (const t of ['', '\n\n', 'a', 'a\rb\rc\r', 'name,phone\r\n"unclosed,1\r\nx,2', '"a"b,"c" ,d', 'a,b\n\n\nc,d\n', '""', ',,,\n']) out.push(Buffer.from(t))
  for (const t of ['\\"a,b\n1,2\n', 'x\\"a,b\n', 'xy\\"a,b\n', '\ufeff\\"a\n', '"a\\"",b\n']) out.push(Buffer.from(t))
  const rich = { raw: '<c r="@" t="inlineStr"><is><r><t>أ</t></r><r><t xml:space="preserve"> ب</t></r></is></c>' }
  for (let i = 0; i < 60; i++) out.push(xlsx(Array.from({ length: 1 + int(5) }, () => (r() < 0.1 ? null : Array.from({ length: 1 + int(5) }, () => pick([null, pick(FIELDS.filter(Boolean)), int(99999), 1.25, 91234567, true, false, rich, '<r><t>غنيّ</t></r><r><rPr/><t> نصّ</t></r>', 'a_x000D_b', { raw: '<c r="@" t="str"><f>"x"</f><v>x</v></c>' }, { raw: '<c r="@"/>' }])))), { active: r() < 0.1 ? 1 : 0, store: r() < 0.2 }))
  out.push(zip([['x.txt', 'لا شيء']]), Buffer.from('%PDF-1.4\n%âãÏÓ\n'), Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]))
  return out
}
