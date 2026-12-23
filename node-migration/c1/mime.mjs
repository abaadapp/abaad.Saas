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
const f = resolve(dir, 'mime.b64'); if (!cached) writeFileSync(f, cases.map(([, b]) => b.toString('base64')).join('\n') + '\n')
const code = `require '${resolve(POC, 'laravel-ref/vendor/autoload.php')}'; $f = new finfo(FILEINFO_MIME_TYPE); $m = Symfony\\Component\\Mime\\MimeTypes::getDefault(); $t = tempnam(sys_get_temp_dir(), 'c1'); foreach (file('${f}') as $l) { file_put_contents($t, base64_decode($l)); $x = $f->file($t); echo $x, ' ', $m->getExtensions($x)[0] ?? '-', PHP_EOL; } unlink($t);`
const save = resolve(dir, 'mime.out')
if (!cached) writeFileSync(save, php(['-r', code]))
const out = readFileSync(save, 'utf8').trimEnd().split('\n')
let bad = 0
const by = {}
cases.forEach(([n, b], i) => {
  const [mime, ext] = out[i].split(' '), m = sniffMime(b), mine = m && guessExtension(m)
  const a = KNOWN.includes(ext) ? ext : 'other', c = KNOWN.includes(mine) ? mine : 'other'
  by[a] = (by[a] ?? 0) + 1
  if (a !== c) { bad++; const k = `${mime} ≠ ${m}`; by._ ??= {}; (by._[k] ??= []).push(i < names.length ? n : `${n}~ ${b.subarray(0, 24).toString('hex')}`) }
})
for (const [k, l] of Object.entries(by._ ?? {}).sort((a, b) => b[1].length - a[1].length).slice(0, 15)) console.log(`DIFF ×${l.length} finfo ${k}: ${l.slice(0, 2).join(' | ')}`)
delete by._
console.log(`mime: ${cases.length} ملفًّا (${Object.entries(by).map(([k, v]) => `${k}=${v}`).join(' ')})، ${bad} فرق`)
const pristine = names.filter((n, i) => { const [, ext] = out[i].split(' '), m = sniffMime(FILES[n]), mine = m && guessExtension(m); return (KNOWN.includes(ext) ? ext : 'other') !== (KNOWN.includes(mine) ? mine : 'other') })
writeFileSync(resolve(dir, 'mime.json'), JSON.stringify({ files: cases.length, differences: bad, pristine_differences: pristine }))
if (!cached) writeFileSync(resolve(dir, 'mime.base'), String(bad))
process.exit(cached ? (bad > Number(readFileSync(resolve(dir, 'mime.base'), 'utf8')) ? 1 : 0) : pristine.length ? 1 : 0)
