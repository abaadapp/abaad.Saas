// C1 — كاشف نوع الملفّ أمام finfo الحقيقيّ: كلّ الملفّات، ثمّ نسخٌ محرَّفة منها (بتّ/بايت/قصّ/إدراج). يُقارن الجواب الذي تراه القاعدة: امتدادٌ من الأنواع المدعومة أو «غيرها»
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC, V, mulberry32, php } from './lib/codec.mjs'
import { FILES } from './lib/fixtures.mjs'
const { sniffMime, guessExtension } = await V('mime.ts')
const KNOWN = ['jpg', 'png', 'gif', 'bmp', 'webp', 'pdf', 'heic', 'doc', 'docx', 'xls', 'xlsx']
const cached = process.argv.includes('--cached')
const N = Number(cached ? 6000 : (process.argv[2] ?? 6000)), dir = resolve(POC, 'c1/results'); mkdirSync(dir, { recursive: true })
const r = mulberry32(7), names = Object.keys(FILES).filter((n) => FILES[n].length < 100000), cases = names.map((n) => [n, FILES[n]])
for (let i = 0; i < N; i++) {
  const n = names[Math.floor(r() * names.length)]
  let b = Buffer.from(FILES[n])
  for (let k = 0; k < 1 + Math.floor(r() * 3) && b.length; k++) {
    const at = Math.floor(r() ** 3 * Math.min(b.length, 700)), op = r()
    if (op < 0.45) b[at] = Math.floor(r() * 256)
    else if (op < 0.6) b[at] ^= 1 << Math.floor(r() * 8)
    else if (op < 0.75) b = b.subarray(0, at)
    else if (op < 0.9) b = Buffer.concat([b.subarray(0, at), Buffer.from([Math.floor(r() * 256)]), b.subarray(at)])
    else b = Buffer.concat([b.subarray(0, at), b.subarray(at + 1)])
  }
  cases.push([n, b])
}
// حقولُ مستند OLE وجدولُ قطّاعاته بقيمٍ حدّيّة، وتواقيعُ الأنواع المجاورة، وقاعدةُ PDF النصّيّة وقواعد الأرشيف عند حدودها
const extra = (n, b) => cases.push([n, b]), L1 = (s) => Buffer.from(s, 'latin1'), pad = (s, n) => Buffer.concat([L1(s), Buffer.alloc(Math.max(0, n - s.length))])
for (const n of ['word.doc', 'noclsid.doc', 'noclsid.xls', 'bookonly.xls', 'other.ole']) {
  const at = [44, 48, 56, 60, 64, 68, 72, 76, 80, 84, ...Array.from({ length: 8 }, (_, i) => 512 + i * 4)]
  for (const o of at) for (const v of [0, 1, 2, 3, 4, 7, 100, 127, 128, 200, -1, -2, -3, -4, 0x7fffffff]) { const b = Buffer.from(FILES[n]); if (b.length >= o + 4) { b.writeInt32LE(v, o); extra(`${n}@${o}=${v}`, b) } }
  for (const o of [30, 32]) for (const v of [0, 1, 6, 7, 8, 9, 10, 12, 19, 20, 21, 255]) { const b = Buffer.from(FILES[n]); b.writeUInt16LE(v, o); extra(`${n}@${o}=${v}`, b) }
  // جدول القطّاعات عبر DIFAT: مدخل الترويسة فارغ وقطّاعٌ ملحقٌ يدلّ عليه
  for (const [left, next, second] of [[1, -2, -1], [1, 0, -1], [2, -2, -1], [0, -2, -1], [1, -2, 0], [1, -2, 99], [3, 'self', -1]]) { const b = Buffer.from(FILES[n]), k = Math.floor((b.length - 512) / 512), whole = Buffer.concat([b.subarray(0, 512 + k * 512), Buffer.alloc(512, 0xff)]); const first = whole.readInt32LE(76); whole.writeInt32LE(-1, 76); whole.writeInt32LE(k, 68); whole.writeUInt32LE(left, 72); const o = 512 + k * 512; whole.writeInt32LE(first, o); whole.writeInt32LE(second, o + 4); whole.writeInt32LE(next === 'self' ? k : next, o + 508); extra(`${n} difat ${left},${next},${second}`, whole) }
  for (const [from, to] of [['WordDocument', 'EncryptedPackage'], ['WordDocument', 'EncryptedSummary'], ['Workbook', 'EncryptedPackage']]) { const b = Buffer.from(FILES[n]), i = b.indexOf(Buffer.from(from, 'utf16le')); if (i < 0) continue; Buffer.from(to.padEnd(from.length, '\0'), 'utf16le').copy(b, i); b.writeUInt16LE(to.length * 2 + 2, i + 64); extra(`${n} ${to}`, b); const c = Buffer.from(b); c[i + 66] = 1; extra(`${n} ${to} storage`, c) }
  for (const k of [511, 512, 1023, 1024, 1025, FILES[n].length - 1]) extra(`${n} cut ${k}`, FILES[n].subarray(0, k))
}
for (const n of ['word.doc', 'noclsid.xls']) for (const more of ['EncryptedPackage', 'EncryptedSummary', 'Workbook', 'Book', 'WordDocument', 'Other']) { const b = Buffer.from(FILES[n]), o = 1024 + 128; b.copy(b, o + 128, o, o + 128); b.fill(0, o + 128, o + 192); Buffer.from(more, 'utf16le').copy(b, o + 128); b.writeUInt16LE(more.length * 2 + 2, o + 192); extra(`${n} + ${more}`, b) }
for (const s of ['\xef\xbb\xbf%PDF-1.4\x01', '\n%PDF-1.4\x01', ' %PDF-1.4\x01', '\xff\xd8\xff', '\xff\xd8\xff\xe0', '\xff\xd8\xffx', '\xef\xbb\xbf%PDF-1.4\n', '\xef\xbb\xbf%PDF', '\n%PDF-1.4', '\n\n%PDF-1.4', '%PDF-', '%PDF', 'II*\0', 'MM\0*', 'II*', 'II+\0', 'MM*\0', 'GIF8', 'GIF87a', 'GIF', '\0\0\x01\0', '\0\0\x01\0\x01\0', '\0\0\x02\0', '<svg', '<svg xmlns="http://www.w3.org/2000/svg"/>', '<?xml version="1.0"?><svg/>', '<?xml version="1.0"?>\n<!-- x -->\n<svg xmlns="x"></svg>', '<?xml?><a/>', ' <svg/>', '<?xml ?>' + ' '.repeat(4080) + '<svg/>', '<?xml ?>' + ' '.repeat(4087) + '<svg/>', '<?xml ?>' + ' '.repeat(4088) + '<svg/>', '<?xml ?>' + ' '.repeat(4100) + '<svg/>', '%', '', 'BM', 'BMx']) { extra(s, L1(s)); extra(s + ' padded', pad(s, 200)) }
for (const b of ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'avic', 'mif1', 'msf1', 'avif', 'avis', 'isom', 'mp42', 'jp2 ', 'qt  ']) { extra(b, pad(`\0\0\0\x18ftyp${b}\0\0\0\0mif1heic`, 64)); extra(b + ' cut', L1(`\0\0\0\x18ftyp${b}`)) }
for (const tail of ['\0\0\0\x04CgBI' + 'P\0 \x02' + 'xxxx' + '\0\0\0\rIHDR', '\0\0\0\x04CgBI' + 'P\0 \x02' + 'xxxx' + '\0\0\0\rIDAT', '\0\0\0\x05CgBI' + 'P\0 \x02' + 'xxxx' + '\0\0\0\rIHDR', '\0\0\0\rIHDR', '\0\0\0\rIDAT', 'xxxxxxxxxxxxxxxx\0\0\0\rIHDR']) extra('png ' + tail, pad('\x89PNG\r\n\x1a\n' + tail, 60))
for (const v of ['\x02\xcb', '\x03\xcb', '\x04\xcb']) for (const six of ['\0\0', '\x01\0']) for (const h of [40, 0, 12, 16, 52, 56, 64, 108, 124, 41]) extra(`bmp ${escape(v)} ${escape(six)} ${h}`, pad(`BM${v}\0\0${six}\0\0\x36\0\0\0${String.fromCharCode(h)}\0\0\0`, 80)), extra('bmp 18', L1(`BM${v}\0\0${six}\0\0\x36\0\0\0${String.fromCharCode(h)}\0\0\0`)), extra('bmp 17', L1(`BM${v}\0\0${six}\0\0\x36\0\0\0${String.fromCharCode(h)}\0\0`))
for (const k of [0, 1, 5, 1018, 1019, 1023, 1024, 1025, 1100]) for (const end of ['', '\0', '\0\0\0', '\x07', '\x06', '\x0d', '\x0e', '\x1b', '\x1f', '\x7f', '\x80', '\0a']) extra(`pdf text ${k}`, L1('a'.repeat(k) + '%PDF-1.4 hello' + end))
for (const n of [65500, 65535, 65536, 65537, 70000]) extra(`pdf long ${n}`, L1('x%PDF-1.4' + 'a'.repeat(n - 9) + '\x01'))
for (const n of ['a.docx', 'a.xlsx'].filter((x) => FILES[x])) for (const [a, z] of [['word/', 'Word/'], ['xl/', 'xL/'], ['word/', 'visio'], ['[Content_Types].xml', '[Content_Typez].xml'], ['_rels/.rels', '_rels/.relz']]) extra(`${n} ${a}→${z}`, L1(FILES[n].toString('latin1').replaceAll(a, z)))
const local = (name, body = '', more = '') => { const h = Buffer.alloc(30); h.write('PK\x03\x04', 'latin1'); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(body.length, 22); h.writeUInt16LE(name.length, 26); return Buffer.concat([h, L1(name + more + body)]) }
for (const lead of ['[Content_Types].xml', '_rels/.rels', 'docProps/app.xml', 'customXml/item1.xml', 'mimetype', 'META-INF/', 'x'])
  for (const at of [0, 1, 2, 3, 4, 5]) for (const target of ['word/document.xml', 'xl/workbook.xml', 'ppt/x', 'visio/x', 'AppManifest.xaml', 'zzz/x']) for (const size of [0, 40, 5900, 6100]) if (size < 100 || at === 2) extra(`zip ${lead} ${at} ${target} ${size}`, Buffer.concat([local(lead, 'c'.repeat(size)), ...Array.from({ length: at }, (_, i) => local(`docProps/p${i}.xml`, 'd'.repeat(i === 1 ? size : 10))), local(target, 'body'), Buffer.alloc(30)]))
const f = resolve(dir, 'mime.b64'); if (!cached) writeFileSync(f, cases.map(([, b]) => b.toString('base64')).join('\n') + '\n')
const code = `require '${resolve(POC, 'laravel-ref/vendor/autoload.php')}'; $f = new finfo(FILEINFO_MIME_TYPE); $m = Symfony\\Component\\Mime\\MimeTypes::getDefault(); $t = tempnam(sys_get_temp_dir(), 'c1'); foreach (file('${f}') as $l) { file_put_contents($t, base64_decode($l)); $x = $f->file($t); echo $x, ' ', $m->getExtensions($x)[0] ?? '-', PHP_EOL; } unlink($t);`
const save = resolve(dir, 'mime.out')
if (!cached) writeFileSync(save, php(['-r', code]))
const out = readFileSync(save, 'utf8').trimEnd().split('\n')
let bad = 0
const diffs = []
const by = {}
cases.forEach(([n, b], i) => {
  const [mime, ext] = out[i].split(' '), m = sniffMime(b), mine = m && guessExtension(m)
  // وما يسمّيه المحرّك خارج الأنواع المدعومة (tiff، svg…) يُسمّيه finfo كذلك
  const NAMED = [...KNOWN, 'tif', 'avif', 'heif'], a = NAMED.includes(ext) ? ext : 'other', c = NAMED.includes(mine) ? mine : m && m !== mime ? m : 'other'
  by[a] = (by[a] ?? 0) + 1
  if (a !== c) { bad++; diffs.push(i); const k = `${mime} ≠ ${m}`; by._ ??= {}; (by._[k] ??= []).push(i < names.length ? n : `${n}~ ${b.subarray(0, 40).toString('hex')}`) }
})
for (const [k, l] of Object.entries(by._ ?? {}).sort((a, b) => b[1].length - a[1].length).slice(0, 15)) console.log(`DIFF ×${l.length} finfo ${k}: ${l.slice(0, Number(process.env.C1_SHOW ?? 2)).join(' | ')}`)
delete by._
console.log(`mime: ${cases.length} ملفًّا (${Object.entries(by).map(([k, v]) => `${k}=${v}`).join(' ')})، ${bad} فرق`)
const pristine = names.filter((n, i) => { const [, ext] = out[i].split(' '), m = sniffMime(FILES[n]), mine = m && guessExtension(m); return (KNOWN.includes(ext) ? ext : 'other') !== (KNOWN.includes(mine) ? mine : 'other') })
writeFileSync(resolve(dir, 'mime.json'), JSON.stringify({ files: cases.length, differences: bad, pristine_differences: pristine }))
if (!cached) writeFileSync(resolve(dir, 'mime.base'), diffs.join())
process.exit(cached ? (diffs.join() !== readFileSync(resolve(dir, 'mime.base'), 'utf8') ? 1 : 0) : pristine.length ? 1 : 0)
