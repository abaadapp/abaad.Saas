// ملفّات الاختبار: بايتاتٌ حقيقيّة لكلّ نوعٍ تسأل عنه القواعد، وأقاربُها المبتورة أو المتنكّرة — تُكتب في c1/results/files
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deflateRawSync, deflateSync } from 'node:zlib'
import { POC } from './codec.mjs'
const dir = resolve(POC, 'c1/results/files')
const B = (...x) => Buffer.concat(x.map((v) => (typeof v === 'string' ? Buffer.from(v, 'latin1') : typeof v === 'number' ? Buffer.from([v]) : Buffer.from(v))))
const u32be = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b }, u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b }, u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b }
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
export const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (t, d) => B(u32be(d.length), t, d, u32be(crc32(B(t, d))))
const png = (w, h) => B('\x89PNG\r\n\x1a\n', chunk('IHDR', B(u32be(w), u32be(h), 8, 2, 0, 0, 0)), chunk('IDAT', deflateSync(Buffer.alloc((w * 3 + 1) * h))), chunk('IEND', B('')))
const jpeg = B([0xff, 0xd8, 0xff, 0xe0, 0, 16], 'JFIF\0', [1, 1, 0, 0, 1, 0, 1, 0, 0], [0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0], [0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 0x7f, 0xff, 0xd9])
const zip = (files) => {
  const parts = [], cd = []
  let at = 0
  for (const [name, body, store] of files) {
    const raw = Buffer.from(body), z = store ? raw : deflateRawSync(raw), h = B(u16(20), u16(0), u16(store ? 0 : 8), u16(0), u16(0x5a21), u32(crc32(raw)), u32(z.length), u32(raw.length), u16(name.length), u16(0))
    parts.push(B('PK\x03\x04', h, name, z)); cd.push(B('PK\x01\x02', u16(20), h, u16(0), u16(0), u16(0), u32(0), u32(at), name)); at += 30 + name.length + z.length
  }
  const c = B(...cd)
  return B(...parts, c, 'PK\x05\x06', u32(0), u16(files.length), u16(files.length), u32(c.length), u32(at), u16(0))
}
const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'
const ooxml = (d) => zip([['[Content_Types].xml', ct], ['_rels/.rels', '<Relationships/>'], [`${d}/document.xml`, '<x/>'], ['docProps/app.xml', '<x/>']])
/** مستند OLE2 (doc/xls قديم) بجذرٍ وتيّارٍ واحد باسمٍ معلوم */
const cfb = (stream, clsid) => {
  const sec = Buffer.alloc(512 * 4)
  const head = Buffer.alloc(512)
  Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(head, 0); head.writeUInt16LE(0x3e, 24); head.writeUInt16LE(3, 26); head.writeUInt16LE(0xfffe, 28); head.writeUInt16LE(9, 30); head.writeUInt16LE(6, 32)
  head.writeUInt32LE(1, 44); head.writeUInt32LE(1, 48); head.writeUInt32LE(4096, 56); head.writeInt32LE(-2, 60); head.writeInt32LE(-2, 68)
  for (let i = 76; i < 512; i += 4) head.writeInt32LE(-1, i)
  head.writeUInt32LE(0, 76)
  for (let i = 0; i < 512; i += 4) sec.writeInt32LE(-1, i)
  sec.writeInt32LE(-3, 0); sec.writeInt32LE(-2, 4)
  const dirent = (n, name, type, start, size, child) => { const o = 512 + n * 128; const nm = Buffer.from(name + '\0', 'utf16le'); nm.copy(sec, o); sec.writeUInt16LE(nm.length, o + 64); sec[o + 66] = type; sec[o + 67] = 1; sec.writeInt32LE(-1, o + 68); sec.writeInt32LE(-1, o + 72); sec.writeInt32LE(child, o + 76); if (n === 0 && clsid) Buffer.from(clsid, 'hex').copy(sec, o + 80); sec.writeInt32LE(start, o + 116); sec.writeUInt32LE(size, o + 120) }
  dirent(0, 'Root Entry', 5, -2, 0, 1); dirent(1, stream, 2, -2, 0, -1)
  return B(head, sec)
}
const box = (t, d) => B(u32be(8 + d.length), t, d)
const ftyp = (major, ...compat) => B(box('ftyp', B(major, u32be(0), ...compat)), box('meta', Buffer.alloc(40)), box('mdat', Buffer.alloc(64)))
const bmp = (hdr) => B('BM', u32(14 + hdr + 12), u32(0), u32(14 + hdr), u32(hdr), hdr === 12 ? B(u16(2), u16(2), u16(1), u16(24)) : B(u32(2), u32(2), u16(1), u16(24), u32(0), u32(12), u32(0), u32(0), u32(0), u32(0), Buffer.alloc(Math.max(0, hdr - 40))), Buffer.alloc(16))
const riff = (t, d = Buffer.alloc(20)) => B('RIFF', u32(4 + d.length), t, d)
export const FILES = {
  'dimx.webp': riff('WEBPVP8X', B([10, 0, 0, 0, 1, 2, 3, 4, 2, 0, 0, 1, 0, 0], Buffer.alloc(10))), 'diml.webp': riff('WEBPVP8L', B([10, 0, 0, 0, 0x2f, 0x05, 0xc3, 0x47, 0x9e, 0x22], Buffer.alloc(20, 9))), 'dimv.webp': riff('WEBPVP8 ', B([10, 0, 0, 0, 0, 0, 0, 0x9d, 1, 0x2a, 0x05, 0xc1, 0x03, 0x42], Buffer.alloc(20, 9))),
  'one.png': png(1, 1), 'cut25.png': png(3, 2).subarray(0, 25), 'gif10.gif': B('GIF89a', u16(3), u16(2)), 'gif11.gif': B('GIF89a', u16(3), u16(2), 0), 'bmp29.bmp': bmp(40).subarray(0, 29), 'bmp30.bmp': bmp(40).subarray(0, 30), 'webp29.webp': riff('WEBPVP8X', B([10, 0, 0, 0, 1, 2, 3, 4, 2, 0, 0, 1, 0, 0])).subarray(0, 29), 'webp30.webp': riff('WEBPVP8X', B([10, 0, 0, 0, 1, 2, 3, 4, 2, 0, 0, 1, 0, 0])).subarray(0, 30),
  // JPEG: بايتاتُ حشوٍ بين الأجزاء، وجزءُ DHT قبل الإطار، وبيانات المسح قبله
  'pad.jpg': B([0xff, 0xd8, 0xff, 0xff, 0xff, 0xc4, 0, 4, 0, 0, 0xff, 0xcf, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0]), 'sos.jpg': B([0xff, 0xd8, 0xff, 0xda, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0]), 'eoi.jpg': B([0xff, 0xd8, 0xff, 0xd9, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0]), 'gap.jpg': B([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 7, 7, 0xff, 0xc2, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0]), 'short.jpg': B([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3]), 'shorter.jpg': B([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 2, 0]), 'c4.jpg': B([0xff, 0xd8, 0xff, 0xc8, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0, 0, 0]),
  'h0.jpg': B([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8]), 'len1.jpg': B([0xff, 0xd8, 0xff, 0xe0, 0, 1, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0]), 'len2.jpg': B([0xff, 0xd8, 0xff, 0xe0, 0, 2, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0]),
  // فوق سقف واتساب للصور بكيلوبايت، وعنده تمامًا
  'huge.png': B(png(4, 4), Buffer.alloc(5121 * 1024)), 'limit.png': B(png(4, 4), Buffer.alloc(5120 * 1024)).subarray(0, 5120 * 1024),
  'a.png': png(3, 2), 'big.png': B(png(4, 4), Buffer.alloc(2100 * 1024)), 'cut.png': png(3, 2).subarray(0, 12), 'cut16.png': png(3, 2).subarray(0, 16), 'cut24.png': png(3, 2).subarray(0, 24), 'badihdr.png': B('\x89PNG\r\n\x1a\n', u32be(13), 'IXXX', Buffer.alloc(30)), 'sig.png': B('\x89PNG\r\n\x1a\n', Buffer.alloc(40)),
  'a.jpg': jpeg, 'b.jpg': B([0xff, 0xd8, 0xff, 0xe1, 0, 20], 'Exif\0\0MM\0*', Buffer.alloc(40)), 'c.jpg': B([0xff, 0xd8, 0xff, 0xdb], Buffer.alloc(80, 7)), 'two.jpg': B([0xff, 0xd8]), 'three.jpg': B([0xff, 0xd8, 0xff]), 'jls.jpg': B([0xff, 0xd8, 0xff, 0xf7], Buffer.alloc(40)), 'notjpg.jpg': B([0xff, 0xd8, 0x00, 0xe0], Buffer.alloc(40)), 'trail.jpg': B('  ', jpeg),
  'a.gif': B('GIF89a', u16(3), u16(2), 0x80, 0, 0, [0, 0, 0, 255, 255, 255], 0x2c, Buffer.alloc(8), 0, 2, 2, 0x44, 1, 0, 0x3b), 'b.gif': B('GIF87a', u16(1), u16(1), Buffer.alloc(20)), 'gif8.gif': B('GIF8'), 'c.gif': B('GIF80a', Buffer.alloc(20)), 'low.gif': B('gif89a', Buffer.alloc(20)),
  'a.bmp': bmp(40), 'v4.bmp': bmp(108), 'v5.bmp': bmp(124), 'os2.bmp': bmp(12), 'os64.bmp': bmp(64), 'odd.bmp': bmp(41), 'bm.bmp': B('BM hello world text here'), 'bmzero.bmp': B('BM', Buffer.alloc(60)),
  'a.webp': riff('WEBPVP8 '), 'x.webp': riff('WEBPVP8X'), 'l.webp': riff('WEBPVP8L'), 'n.webp': riff('WEBPNOPE'), 'short.webp': B('RIFF', u32(4), 'WEBP'), 'a.wav': riff('WAVEfmt ', B(u32(16), u16(1), u16(1), u32(8000), u32(8000), u16(1), u16(8), 'data', u32(4), Buffer.alloc(4))), 'a.avi': riff('AVI LIST'),
  'a.svg': B('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'), 'x.svg': B('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>'),
  'a.heic': ftyp('heic', 'mif1', 'heic'), 'heix.heic': ftyp('heix', 'mif1'), 'mif1.heic': ftyp('mif1', 'heic'), 'msf1.heic': ftyp('msf1', 'hevc'), 'hevc.heic': ftyp('hevc', 'heic'), 'hevx.heic': ftyp('hevx'), 'a.avif': ftyp('avif', 'mif1'), 'a.mp4': ftyp('isom', 'mp42'), 'mp42.mp4': ftyp('mp42'), 'a.mov': ftyp('qt  '), 'm4v.mp4': ftyp('M4V '),
  'a.pdf': B('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'), 'lead.pdf': B('\n%PDF-1.4\n'), 'bom.pdf': B('\xef\xbb\xbf%PDF-1.4\n'), 'junk.pdf': B('junk junk\r\n%PDF-1.4\n1 0 obj'), 'late.pdf': B('x'.repeat(260), '%PDF-1.4\n'), 'at250.pdf': B('x'.repeat(250), '%PDF-1.4\n'), 'nopdf.pdf': B('%PD-1.4 not'), 'pdf.pdf': B('%PDF-'), 'pdfdash.pdf': B('%PDF1.4'), 'bin.pdf': B(Buffer.alloc(20, 1), '%PDF-1.4\n'), 'huge.pdf': B('%PDF-1.7\n', Buffer.alloc(5200 * 1024, 32)), 'mid.pdf': B('%PDF-1.7\n', Buffer.alloc(2100 * 1024, 32)),
  'a.docx': ooxml('word'), 'a.xlsx': ooxml('xl'), 'a.pptx': ooxml('ppt'), 'a.zip': zip([['a.txt', 'hello']]), 'st.zip': zip([['a.txt', 'hello', true]]), 'e.zip': B('PK\x05\x06', Buffer.alloc(18)), 'late.docx': zip([['_rels/.rels', '<R/>'], ['[Content_Types].xml', ct], ['word/document.xml', '<x/>']]), 'ct.docx': zip([['[Content_Types].xml', ct], ['foo/x.xml', '<x/>']]), 'word1.docx': zip([['word/document.xml', '<x/>'], ['[Content_Types].xml', ct]]), 'odt.odt': zip([['mimetype', 'application/vnd.oasis.opendocument.text', true], ['content.xml', '<x/>']]), 'jar.jar': zip([['META-INF/MANIFEST.MF', 'Manifest-Version: 1.0']]), 'five.xlsx': zip([['[Content_Types].xml', ct], ['_rels/.rels', '<R/>'], ['docProps/app.xml', '<x/>'], ['docProps/core.xml', '<x/>'], ['xl/workbook.xml', '<x/>']]), 'custom.xlsx': zip([['[Content_Types].xml', ct], ['_rels/.rels', '<R/>'], ['customXml/item1.xml', '<x/>'], ['xl/workbook.xml', '<x/>']]), 'storedct.docx': zip([['[Content_Types].xml', ct, true], ['_rels/.rels', '<R/>', true], ['word/document.xml', '<x/>', true]]),
  'word.doc': cfb('WordDocument', '0609020000000000c000000000000046'), 'noclsid.doc': cfb('WordDocument'), 'book.xls': cfb('Workbook', '2008020000000000c000000000000046'), 'noclsid.xls': cfb('Workbook'), 'bookonly.xls': cfb('Book'), 'other.ole': cfb('Stuff'), 'ppt.ppt': cfb('PowerPoint Document'), 'cut.doc': cfb('WordDocument').subarray(0, 40),
  'a.txt': B('hello world\n'), 'ar.txt': Buffer.from('مرحبا بالعالم'), 'a.csv': B('name,qty\nrose,5\ntulip,7\n'), 'a.json': B('{"a":1}'), 'a.html': B('<!DOCTYPE html><html><body>x</body></html>'), 'a.xml': B('<?xml version="1.0"?><a/>'), 'a.php': B('<?php echo 1;'), 'empty.png': B(''), 'zero.bin': Buffer.alloc(100), 'one.bin': B('x'), 'rnd.bin': Buffer.from(Array.from({ length: 300 }, (_, i) => (i * 197 + 31) & 255)), 'a.mp3': B('ID3', 3, 0, 0, 0, 0, 0, 0, Buffer.alloc(100)), 'a.ogg': B('OggS', 0, 2, Buffer.alloc(20), 1, 19, 'OpusHead', 1, 1, Buffer.alloc(20)), 'a.webm': B([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84], 'webm', Buffer.alloc(30)), 'a.ico': B([0, 0, 1, 0, 1, 0, 16, 16, 0, 0, 1, 0, 32, 0], u32(100), u32(22), Buffer.alloc(100)), 'a.tif': B('II*\0', u32(8), Buffer.alloc(30)), 'a.psd': B('8BPS', 0, 1, Buffer.alloc(40)),
}
mkdirSync(dir, { recursive: true })
// فحوصٌ كثيرة تجري معًا وتقرأ الملفّات نفسها: لا يُكتب إلّا ما تغيّر، وبالتبديل لا فوق الملفّ، فلا يراه قارئٌ فارغًا
const same = (f, b) => { try { return readFileSync(f).equals(b) } catch { return false } }
for (const [n, b] of Object.entries(FILES)) {
  const f = resolve(dir, n)
  if (same(f, b)) continue
  writeFileSync(`${f}.${process.pid}.tmp`, b); renameSync(`${f}.${process.pid}.tmp`, f)
}
export const DIR = dir
