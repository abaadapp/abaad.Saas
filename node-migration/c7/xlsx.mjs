// C7 — مصنّفُ XLSX أدنى يُبنى بايتًا بايتًا: سلاسلُ مشتركة وتاريخٌ رقمٌ ومعادلةٌ بقيمةٍ محفوظة، أو صفوفُ XML كما هي
import { deflateRawSync, crc32 } from 'node:zlib'
export function zip(parts) {
  const out = [], dir = []; let at = 0
  for (const [name, text] of Object.entries(parts)) {
    const raw = Buffer.from(text), z = deflateRawSync(raw), n = Buffer.from(name), h = Buffer.alloc(26)
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt32LE(crc32(raw), 10); h.writeUInt32LE(z.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(n.length, 22)
    out.push(Buffer.from('504b0304', 'hex'), h, n, z)
    const o = Buffer.alloc(14); o.writeUInt32LE(at, 10); dir.push(Buffer.from('504b01021400', 'hex'), h, o, n); at += 30 + n.length + z.length
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(18); end.writeUInt16LE(Object.keys(parts).length, 4); end.writeUInt16LE(Object.keys(parts).length, 6); end.writeUInt32LE(d.length, 8); end.writeUInt32LE(at, 12)
  return Buffer.concat([...out, d, Buffer.from('504b0506', 'hex'), end])
}
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg = 'http://schemas.openxmlformats.org/package/2006/', main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
/** `sheetData`: محتوى ‎<sheetData>‎؛ `shared`: عناصرُ ‎<si>‎ */
export const workbook = (sheetData, shared = '') => zip({
  '[Content_Types].xml': `<?xml version="1.0"?><Types xmlns="${pkg}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`,
  '_rels/.rels': `<?xml version="1.0"?><Relationships xmlns="${pkg}relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml': `<?xml version="1.0"?><workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="s" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<?xml version="1.0"?><Relationships xmlns="${pkg}relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
  'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${main}"><sheetData>${sheetData}</sheetData></worksheet>`,
  'xl/sharedStrings.xml': `<?xml version="1.0"?><sst xmlns="${main}">${shared}</sst>`,
})
/** صفوفُ قيمٍ: نصٌّ، أو رقمٌ، أو ‎{ f, v }‎، أو null */
export function xlsx(rows) {
  const strings = [], cell = (x, r, c) => { const at = 'ABCDEFG'[c] + (r + 1); if (x === null) return ''; if (typeof x === 'number') return `<c r="${at}"><v>${x}</v></c>`; if (typeof x === 'object') return `<c r="${at}"><f>${x.f}</f><v>${x.v}</v></c>`; strings.push(x); return `<c r="${at}" t="s"><v>${strings.length - 1}</v></c>` }
  const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((x, c) => cell(x, i, c)).join('')}</row>`).join('')
  return workbook(body, strings.map((s) => `<si><t xml:space="preserve">${s}</t></si>`).join(''))
}
