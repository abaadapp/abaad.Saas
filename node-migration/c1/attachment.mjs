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
