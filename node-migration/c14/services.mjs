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
  const { SHOPS } = await load('support/constants.js'), { POLICIES_AVAILABLE } = await load('support/boutique_access.js')
  const want = JSON.parse(php('constants_oracle.php', ...Object.keys(POLICIES_AVAILABLE))), got = { SHOPS, POLICIES: POLICIES_AVAILABLE }
  report('[c14] الثوابتُ والسياسات', 1, JSON.stringify(want) === JSON.stringify(got) ? [] : [{ want, got }])
}
process.exit(failed ? 1 : 0)
