// C14 — الخدماتُ دالّةً دالّة أمام PHP نفسه (بلا خادم): قارئُ الجداول.   node c14/services.mjs [--replay]
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
const load = (file) => import(pathToFileURL(resolve(process.env.C14_SRC ?? resolve(POC, 'server/app/products'), file)).href)
const php = (script, ...args) => { const p = spawnSync('php', [resolve(POC, 'c14', script), ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (p.status !== 0) throw new Error(`${script}: ${p.stderr}${p.stdout}`.slice(0, 3000)); return p.stdout }
let failed = 0
/** أوّلُ موضعٍ يختلف */
const first = (a, b, path = '') => { if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null } return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: PHP=${JSON.stringify(a)?.slice(0, 200)} Node=${JSON.stringify(b)?.slice(0, 200)}` }
const report = (name, total, bad) => { for (const b of bad.slice(0, 8)) console.log('  ✗', JSON.stringify(b).slice(0, 900)); if (bad.length) failed++; console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name} — ${total} حالة، ${bad.length} مختلفة`) }

{
  const dir = resolve(OUT, 'sheets')
  if (!process.argv.includes('--replay') || !existsSync(resolve(dir, 'expected.jsonl'))) php('sheet_oracle.php', dir)
  const { readSheet } = await load('support/sheet/index.js')
  const { str } = await import(pathToFileURL(resolve(POC, 'server/app/core/validation/php.js')).href)
  const show = (v) => (v === null ? null : typeof v === 'boolean' ? (v ? 'b1' : 'b0') : typeof v === 'string' ? 's' + v : 'n' + str(v))
  const bad = [], skipped = {}; let n = 0
  for (const line of readFileSync(resolve(dir, 'expected.jsonl'), 'utf8').trimEnd().split('\n')) {
    const { file, ...want } = JSON.parse(line); n++
    let got
    try { const s = readSheet(readFileSync(resolve(dir, file))); got = { sheets: s.sheets, rows: s.rows.map((r) => r.map(show)) } } catch (e) { got = { error: e.constructor.name, message: e.message } }
    if (got.error === 'NotPorted') { skipped[got.message] = (skipped[got.message] ?? 0) + 1; continue }
    if (want.error ? !got.error : JSON.stringify(want) !== JSON.stringify(got)) bad.push({ file, d: first(want, got) })
  }
  console.log('  غير منقول (501):', JSON.stringify(skipped))
  report('[c14] قارئ الجداول', n, bad)
}
{
  const dir = resolve(OUT, 'gd'), G = await load('support/gd.js'), { createHash } = await import('node:crypto'), sha1 = (b) => createHash('sha1').update(b).digest('hex')
  if (!process.argv.includes('--replay') || !existsSync(resolve(dir, 'expected.jsonl'))) php('gd_oracle.php', dir)
  const hash = (im) => `${im.w}x${im.h} ${sha1(Buffer.from(im.px.buffer))}`, bad = []; let n = 0
  for (const line of readFileSync(resolve(dir, 'expected.jsonl'), 'utf8').trimEnd().split('\n')) {
    const { file, info, ...want } = JSON.parse(line), bytes = readFileSync(resolve(dir, file)); n++
    let im = await G.read(bytes, { jpg: 'jpeg', png: 'png', webp: 'webp' }[file.split('.')[1]])
    const got = { orientation: G.orientation(bytes), read: im !== null }
    if (im) {
      if (file.endsWith('.jpg')) im = G.oriented(im, got.orientation)
      got.px = im.w * im.h > 4e6 ? null : await G.fingerprint(im)
      im = await G.fitted(im, 1600); got.fitted = hash(im); got.webp = sha1(await G.webp(im, 80)); if (file.endsWith('.jpg')) got.jpeg = sha1(await G.jpeg(im, 88)); got.png = hash(await G.read(await G.png7(im), 'png'))
      const small = await G.fitted(im, 640); got.small = hash(small); got.thumb = sha1(await G.webp(small, 75))
    }
    const off = Object.keys({ ...want, ...got }).filter((k) => want[k] !== got[k])
    if (off.length) bad.push({ file, info, off, want: want[off[0]], got: got[off[0]] })
  }
  report('[c14] صور GD', n, bad)
}
{
  // ‏xxh128: كلُّ طولٍ قصير وحدودُ الكتل، مقابل hash('xxh128') في PHP
  const { xxh128 } = await load('support/xxh128.js'), { createHash } = await import('node:crypto'), lengths = [...Array(400).keys()].map((i) => i + 17).concat([511, 512, 513, 1023, 1024, 1025, 1088, 1089, 2047, 2048, 2049, 65536, 100003, 1048577, 5000000])
  const file = resolve(OUT, 'xxh.bin'); let seed = Buffer.from('c14'), parts = []
  for (let i = 0; i < 156251; i++) parts.push((seed = createHash('sha256').update(seed).digest()))
  const all = Buffer.concat(parts); (await import('node:fs')).writeFileSync(file, all)
  const p = spawnSync('php', ['-r', '$b = file_get_contents($argv[1]); foreach (json_decode($argv[2]) as $n) echo hash("xxh128", substr($b, 0, $n)), "\\n";', file, JSON.stringify(lengths)], { encoding: 'utf8' }), want = p.stdout.trim().split('\n')
  report('[c14] xxh128', lengths.length, lengths.map((n, i) => ({ n, want: want[i], got: xxh128(all.subarray(0, n)) })).filter((r) => r.want !== r.got))
}
{
  const { SHOPS, POLICIES_AVAILABLE } = await load('support/constants.js')
  const want = JSON.parse(php('constants_oracle.php', ...Object.keys(POLICIES_AVAILABLE))), got = { SHOPS, POLICIES: POLICIES_AVAILABLE }
  report('[c14] الثوابتُ والسياسات', 1, JSON.stringify(want) === JSON.stringify(got) ? [] : [{ want, got }])
}
process.exit(failed ? 1 : 0)
