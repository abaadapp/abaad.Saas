// C13 — ‎backup:run‎ في Laravel ثمّ في Node، لكلٍّ قرصُه: المخرجُ ورمزُ الخروج، والملفّاتُ التي كُتبت والتي كُنست، ومحتوى كلّ نسخةٍ بعد فكّها، وسجلُّ آخر تشغيل.   node c3/backup.mjs [بادئة]
import '../c16/ts.mjs'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { q, db } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
process.env.APP_LOCALE = 'ar'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'results/c3-backup'), want = process.argv[2] ?? '', { runCommand } = await import('../server/app/console/run.js')
const day = (n) => new Date(Date.now() + 4 * 3600e3 - n * 864e5).toISOString().slice(0, 10), f = (b, n, k = 'backup') => [`backups/${day(n)}/abadpos-${k}-${b}-${day(n)}-020000.json.gz`, 'x']
const freq = (b, v) => `insert into settings (business_id, key, value) values (${b}, 'backup_frequency', '${v}')`
const cases = [
  ['كلُّ المتاجر', ['']], ['متجرٌ واحد', [' --business=2']], ['متجرٌ لا يوجد', [' --business=99999']], ['بيدٍ وأسبوعيّ', [''], { sql: [freq(1, 'manual'), freq(2, 'weekly'), freq(3, 'monthly'), freq(5, 'zzz')], files: [f(2, 3), f(3, 40)] }], ['حلّ الأسبوعُ بيومه', [' --business=2'], { sql: [freq(2, 'weekly')], files: [f(2, 7)] }], ['قبل الأسبوع بيوم', [' --business=2'], { sql: [freq(2, 'weekly')], files: [f(2, 6)] }],
  ['بالقوّة', [' --business=1 --force'], { sql: [freq(1, 'manual')] }], ['ويُكنس القديم', [' --business=1'], { files: [f(1, 20), f(1, 15), f(1, 14), f(1, 13), f(2, 30), f(2, 40), f(3, 90, 'safety'), ['backups/not-a-day/x.json', 'x'], ['backups/2026-01-01/other.txt', 'x']] }], ['بمدّةٍ أقصر', [' --business=1 --keep=2'], { files: [f(1, 5), f(1, 3), f(1, 2), f(4, 3)] }], ['بمدّةٍ صفر', [' --business=1 --keep=0'], { files: [f(1, 5), f(1, 1)] }],
].filter(([k]) => k.startsWith(want))
const tree = (d) => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => resolve(e.parentPath, e.name).slice(d.length + 1)).sort() : [])
const flat = (s, root) => s.replaceAll(root, '«قرص»').replace(new RegExp(`${day(0)}-\\d{6}`, 'g'), '«الآن»').replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00/g, (x) => (Math.abs(Date.parse(x) - Date.now()) < 9e5 ? '«الآن»' : x))
await state.createBaseline()
async function side(node, runs, o) {
  await state.restoreBaseline(); await q("delete from settings where key = 'backup_frequency'"); for (const s of o.sql ?? []) await q(s)
  const root = resolve(OUT, node ? 'node' : 'laravel'), priv = resolve(root, 'app/private'); rmSync(root, { recursive: true, force: true }); for (const d of ['logs', 'framework/views', 'framework/cache/data', 'app/private', 'app/public']) mkdirSync(resolve(root, d), { recursive: true })
  for (const [p, v] of o.files ?? []) { mkdirSync(dirname(resolve(priv, p)), { recursive: true }); writeFileSync(resolve(priv, p), v) }
  const env = { LARAVEL_STORAGE_PATH: root, ABAAD_LARAVEL_STORAGE: resolve(root, 'app') }, out = []
  for (const r of runs) {
    if (node) { const w = process.stdout.write; let text = '', code; Object.assign(process.env, env); process.stdout.write = (s) => ((text += s), true); try { code = await runCommand(`backup:run${r}`.split(' ')) } finally { process.stdout.write = w; for (const k in env) delete process.env[k] } out.push(`${text}«خروج ${code}»`) }
    else { const p = spawnSync('php', ['laravel-ref/artisan', ...`backup:run${r}`.split(' ')], { cwd: POC, encoding: 'utf8', env: { ...process.env, ...env } }); out.push(`${p.stdout}«خروج ${p.status}»`) }
  }
  const names = tree(priv), books = Object.fromEntries(names.filter((x) => x.includes(day(0)) && x.endsWith('.gz')).map((x) => [flat(x, root), flat(gunzipSync(readFileSync(resolve(priv, x))).toString(), root)]))
  return { out: out.map((x) => flat(x, root)), names: names.map((x) => flat(x, root)), books, notes: Object.fromEntries(names.filter((x) => x.endsWith('.json')).map((x) => [x, flat(readFileSync(resolve(priv, x), 'utf8'), root)])) }
}
let bad = 0, books = 0
for (const [name, runs, o = {}] of cases) {
  const diffs = [], eq = (w, a, b) => { const [x, y] = [a, b].map((v) => (typeof v === 'string' ? v : JSON.stringify(v))); if (x !== y) { let i = 0; while (x[i] === y[i]) i++; diffs.push(`${w}: L=…${x.slice(Math.max(0, i - 80), i + 160)}  N=…${y.slice(Math.max(0, i - 80), i + 160)}`) } }
  try { const l = await side(false, runs, o), n = await side(true, runs, o); eq('المخرج', l.out, n.out); eq('الملفّات', l.names, n.names); for (const k in l.books) { eq(k, l.books[k], n.books[k] ?? ''); books++ } eq('ما كُتب عن التشغيل', l.notes, n.notes) } catch (e) { diffs.push(String(e.stack ?? e).slice(0, 600)) }
  console.log(`${diffs.length ? 'FAIL' : 'PASS'}  ${name}`); for (const d of diffs.slice(0, 5)) console.log('   ✗ ' + d.slice(0, 600)); if (diffs.length) bad++
}
await state.restoreBaseline(); await state.dropBaseline(); rmSync(OUT, { recursive: true, force: true })
console.log(`${bad ? 'FAIL' : 'PASS'}  [c3] backup:run: ${cases.length} حالة، ${bad} مختلفة — ${books} نسخةً قورن محتواها`)
await db.end(); process.exit(bad ? 1 : 0)
