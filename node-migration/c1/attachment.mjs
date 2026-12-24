// C1 — RealAttachment أمام SafeAttachment الحقيقيّ في Laravel: كلُّ ملفّات الاختبار، ونصوصٌ وHTML وJSON وCSV فيها توقيعُ PDF في مواضعَ شتّى، ونسخٌ محرَّفة؛ كلٌّ بأسماءٍ شتّى.
//   (1) ‎detect‎: النوعُ من البايتات   (2) ‎accepts‎: مع الاسم
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC, V, mulberry32, php } from './lib/codec.mjs'
import { FILES } from './lib/fixtures.mjs'
const { accepts, detect } = await V('attachment.ts'), { UploadedFile } = await V('files.ts')
const r = mulberry32(478), any = (a) => a[Math.floor(r() * a.length)], cases = Object.entries(FILES).map(([n, b]) => [n, b]), L1 = (s) => Buffer.from(s, 'latin1'), PDF = '%PDF-1.4\n1 0 obj<<>>endobj'
const HEADS = ['', '\n', ' ', '\xef\xbb\xbf', 'junk ', '<html><script>alert(1)</script>', '<!DOCTYPE html>', '<!doctype HTML><body>', '<!-- x --><html>', '<svg>', '<svg onload="x">', '<?xml version="1.0"?><svg>', '<?php echo 1;', '#!/bin/sh\n', 'From: a\n', 'Received: a\n', 'BEGIN:VCARD\n', '{"a":"', '[1,"', 'a,b\n1,2\n', 'a,b\nc,d\n"', '%!PS-Adobe\n', '{\\rtf1 ', 'P3 1 1\n', 'GIF89a', '\x89PNG\r\n\x1a\n', '\xff\xd8\xff\xe0', 'PK\x03\x04', 'BM', '\0\0\0\x18ftypheic', '\0\0\0\x18ftypisom', 'MZ']
for (const h of HEADS) for (const gap of [0, 1, 10, 200, 240, 256, 1000, 1010, 1024, 1100, 4000]) for (const tail of ['', '"}', '"]', '</html>']) cases.push([`${JSON.stringify(h.slice(0, 12))}+${gap}`, L1(h + 'x'.repeat(gap) + PDF + tail)])
for (const h of HEADS) cases.push([JSON.stringify(h), L1(h)], [`${JSON.stringify(h)}+نص`, L1(h + 'hello world\n'.repeat(900))])
// ما يقرّر بين PDF ونصٍّ آخر: JSON تامٌّ أو ناقصٌ بكلّ أجزائه، وCSV بأسطره واقتباسه، وSVG عند حدّ البحث
const P = '%PDF-', J = [`{"a":"${P}"}`, `["${P}"]`, `[1,2,"${P}"]`, `{"a":1,"b":["${P}",true,false,null]}`, ` \n\r\t{ "a" : "${P}" } \n`, `{"a":"${P}",}`, `["${P}",]`, `["${P}"`, `{"a":"${P}"`, `{"a" "${P}"}`, `{a:"${P}"}`, `{"a":"${P}"}x`, `["${P}"]]`, `["${P}"} `, `["${P}" "x"]`, `[["${P}"]]`, `[{"a":["${P}"]}]`, `[[],"${P}"]`, `[{},"${P}"]`, `[ ],"${P}"`, `[ ] "${P}"`, `"${P}"`, `[,"${P}"]`, `["${P}\\u,1]`, `["${P}\\u00,1]`, `["${P}\\x]`, `["${P}",{x]`, `["${P}",{"a"x]`, `["${P}",{"a"x1]`,
  ...['\\n', '\\"', '\\\\', '\\/', '\\b', '\\f', '\\r', '\\t', '\\x', '\\u0041', '\\u00', '\\u00zz', '\\u00AF', '\\u', '\\', '\0', '\n', '\x1b', '\xe9'].flatMap((e) => [`["${P}${e}"]`, `["${e}${P}"]`, `{"${e}":"${P}"}`]),
  ...['1', '-1', '1.5', '-1.5e3', '1E+2', '1e-2', '1e', '.5', '1.', '-', '+1', '01', 'true', 'false', 'null', 'tru', 'nul', 'True', 'x', '1a', '--1', '1 2', '1e5.5', '0x1'].flatMap((v) => [`[${v},"${P}"]`, `["${P}",${v}]`, `{"a":${v},"b":"${P}"}`]),
  ...[5, 19, 20, 21, 22, 49, 50, 51, 200, 249, 250, 251, 254, 255, 256, 257, 300, 350, 498].flatMap((n) => [`${'['.repeat(n)}"${P}"${']'.repeat(n)}`, `${'{"a":'.repeat(n)}"${P}"${'}'.repeat(n)}`]), ...[254, 255, 256, 257, 300].map((n) => `${' '.repeat(n)}["${P}"]`)]
const C = [`a,${P}\n1,2\n`, `a,${P}\n1,2`, `a,${P}\n1,2\n3`, `a,${P}\n1,2,3\n`, `a,b,c\n1,${P},3\n`, `a,${P}\n`, `${P},\n,\n`, `x${P}\n1\n`, `x${P}\n1\n2\n`, `x${P},b\n1\n`, `x${P}\n1,2\n1,2\n`, `a,"${P}"\n1,2\n`, `a,"${P},"\n1,2\n`, `a,"${P}\n"\n1,2\n`, `a,"${P}""x,"\n1,2\n`, `a,"${P}"","\n1,2\n`, `a,"${P}\n1,2\n`, `"x${P}\n",b\n1,2\n`, `a,x${P}\r\n1,2\r\n`,
  ...[8, 9, 10, 11, 12].flatMap((n) => [`a,x${P}\n${'1,2\n'.repeat(n - 1)}`, `a,x${P}\n${'1,2\n'.repeat(n - 2)}1\n`, `a,x${P}\n${'1,2\n'.repeat(n - 1)}1,2,3\n`])]
for (const t of [...J, ...C]) cases.push([`${JSON.stringify(t.slice(0, 40))}#${t.length}`, L1(t)], [`${JSON.stringify(t.slice(0, 40))}/BOM`, L1('\xef\xbb\xbf' + t)])
for (const n of [1010, 1015, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025, 1026, 1027, 1028, 1029]) for (const h of ['<svg', 'x', '\xef\xbb\xbf', '<svg a="1,2"\n1,2,3\n']) cases.push([`${JSON.stringify(h)}@${n}`, L1(h.padEnd(n, 'x') + P)])
for (const n of [11, 12, 13]) cases.push([`heic/${n}`, L1('\0\0\0\x18ftypheic\0\0').subarray(0, n)], [`mif1/${n}`, L1('\0\0\0\x18ftypmif1\0\0').subarray(0, n)])
for (const b of ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1', 'avif', 'HEIC', 'isom']) cases.push([`ftyp ${b}`, L1(`\0\0\0\x18ftyp${b}\0\0\0\0mif1heic`)])
const small = Object.keys(FILES).filter((n) => FILES[n].length < 100000)
for (let i = 0; i < Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 6000); i++) { const n = any(small); let b = Buffer.from(FILES[n]); for (let k = 0; k < 1 + Math.floor(r() * 3) && b.length; k++) { const at = Math.floor(r() ** 3 * Math.min(b.length, 700)); if (r() < 0.6) b[at] = Math.floor(r() * 256); else b = r() < 0.5 ? b.subarray(0, at) : Buffer.concat([b.subarray(0, at), L1(any(HEADS)), b.subarray(at)]) } cases.push([`~${n}`, b]) }
const NAMES = ['a.pdf', 'A.PDF', 'a.png', 'a.jpg', 'a.jpeg', 'a.webp', 'a.heic', 'a.gif', 'a', 'a.pdf.png', 'a.png.pdf'], dir = resolve(POC, 'c1/results'); mkdirSync(dir, { recursive: true })
const [i, o] = ['b64', 'out'].map((x) => resolve(dir, `attachment.${x}`))
writeFileSync(i, cases.map(([, b]) => b.toString('base64')).join('\n') + '\n')
writeFileSync(resolve(dir, 'attachment.php'), `<?php require '${resolve(POC, 'laravel-ref/vendor/autoload.php')}';
$names = ${JSON.stringify(NAMES)}; $f = tempnam(sys_get_temp_dir(), 'c1a');
foreach (file($argv[1], FILE_IGNORE_NEW_LINES) as $line) { $b = base64_decode($line); file_put_contents($f, $b);
  $out[] = json_encode([App\\Support\\SafeAttachment::detect(substr($b, 0, 8192)), implode('', array_map(fn ($n) => (int) App\\Support\\SafeAttachment::accepts(new Illuminate\\Http\\UploadedFile($f, $n, null, null, true)), $names))]); }
file_put_contents($argv[2], implode("\\n", $out)); unlink($f);`)
if (!process.argv.includes('--cached')) php([resolve(dir, 'attachment.php'), i, o])
// أوّلُ بايتاتٍ محرَّفة تطابق صدفةً توقيعَ نوعٍ ثنائيٍّ آخر عند libmagic (برنامج DOS ونحوه) وفي داخلها توقيعُ PDF: Laravel يرفضها وNode يقبلها PDF. معدودتان بعينهما، وغيرُهما فرق
const DOCUMENTED = [/^\x8cun\xbb junk\r\n%PDF-/, /^\xb8x{40}/]
const want = readFileSync(o, 'utf8').split('\n').map((l) => JSON.parse(l)), bad = [], known = [], seen = {}
cases.forEach(([n, b], k) => {
  const [type, ok] = want[k], mine = [detect(b.subarray(0, 8192)), NAMES.map((name) => Number(accepts(new UploadedFile({ bytes: b, name })))).join('')]
  seen[type] = (seen[type] ?? 0) + 1
  if (mine[0] !== type || mine[1] !== ok) (DOCUMENTED.some((x) => x.test(b.toString('latin1', 0, 60))) ? known : bad).push([n, 'laravel', type, ok, 'node', ...mine, b.subarray(0, 60).toString('latin1')])
})
for (const [w, l] of [['DIFF', bad], ['موثَّق', known]]) for (const b of l.slice(0, 25)) console.log(w, JSON.stringify(b))
console.log(JSON.stringify(seen)); console.log(`attachment: ${cases.length} ملفًّا × ${NAMES.length} اسمًا، ${bad.length} فرق، و${known.length} موثَّقان على بايتاتٍ محرَّفة`)
process.exit(bad.length ? 1 : 0)
