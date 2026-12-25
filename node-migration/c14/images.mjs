// C13 — ‎images:optimize‎ المجدول (‎--apply‎ و‎--backlog‎): الأمرُ في Laravel ثمّ في Node على صورٍ واحدة وقاعدةٍ واحدة، لكلٍّ قرصُه.
// يُقارَن المخرجُ ورمزُ الخروج، والملفّاتُ بأسمائها وبايتاتها (وWebP بمقاسه وحجمه إن اختلف المرمِّز)، وحالُ الصور وقائمةُ الانتظار والعلَم، والمؤشّرُ والأقفال.   node c14/images.mjs [بادئة]
import '../c16/ts.mjs'
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { q, db } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'results/c14-images'), want = process.argv[2] ?? '', n = (k) => k.padEnd(20, 'x')
const GATE = { IMAGES_GATE_MAX_LOAD: '100000', IMAGES_GATE_AVAILABLE_MB: '1', IMAGES_GATE_MIN_DISK_MB: '0', IMAGES_RESERVE_MB: '0', IMAGES_BACKFILL_PAUSE_MS: '0', IMAGES_GATE_MAX_QUEUE: '100000' }
rmSync(OUT, { recursive: true, force: true }); mkdirSync(resolve(OUT, 'seed/app/public'), { recursive: true })
{ const p = spawnSync('php', ['c14/images.php', resolve(OUT, 'seed/app/public')], { cwd: POC, encoding: 'utf8' }); if (p.status || p.stderr) throw new Error(p.stdout + p.stderr) }
const P = (k, e = 'jpg') => `products/${n(k)}.${e}`, old = Date.parse('2026-10-01T00:00:00Z') / 1000
// ثلاثةُ أصنافٍ على الأقلّ في كلّ متجر: لا يعتمد على ما سبقه في القاعدة
const seed = [...[1, 2, 5].map((b) => `insert into products (business_id, name, price, created_at, updated_at) select ${b}, 'صنف صور ' || n, 1, now(), now() from generate_series(1, 3 - (select count(*) from products where business_id = ${b} and deleted_at is null)::int) n`),
  "update products set image = null where image like 'products/%'", "delete from product_images where path like 'products/%'",
  ...[['big', 'jpg', 1], ['png', 'png', 1], ['small', 'jpg', 1], ['webp', 'webp', 1], ['gif', 'gif', 2], ['broken', 'jpg', 2], ['cut', 'jpg', 2], ['lowq', 'jpg', 5], ['second', 'jpg', 5]].map(([k, e, b], i) => `update products set image = '${P(k, e)}' where id = (select id from products where business_id = ${b} and deleted_at is null order by id offset ${i % 3} limit 1)`),
  `insert into product_images (business_id, product_id, path, sort_order, created_at, updated_at) select 5, min(id), '${P('third')}', 1, now(), now() from products where business_id = 5`, `insert into product_images (business_id, product_id, path, sort_order, created_at, updated_at) select 1, min(id), '${P('gonefile')}', 1, now(), now() from products where business_id = 1`,
  `insert into settings (business_id, key, value) values (1, 'c14_banner', '{"image":"\\/storage\\/website\\/1\\/${n('banner')}.jpg"}'), (2, 'c14_hero', '/storage/website/2/${n('hero')}.png')`]
const B = (rows) => ({ 'image-variants/backlog.json': JSON.stringify(Object.fromEntries(rows.map(([p, a = 0]) => [p, { since: '2026-12-01T10:00:00+04:00', reason: 'busy_cpu', attempts: a }]))) })
const A = 'images:optimize --apply', W = 'images:optimize --backlog'
const cases = [
  ['جولةٌ كاملة', [`${A} --limit=50`]], ['بالدور ثلاثًا ثلاثًا', [`${A} --limit=3`, `${A} --limit=3`, `${A} --limit=10`]], ['متجرٌ واحد', [`${A} --business=5 --limit=9`]], ['مرّتين ولا جديد', [`${A} --limit=50`, `${A} --limit=50`]],
  ['الأصلُ في الإعداد بحدِّه', [`${A} --limit=1`]], ['فشلت من قبل', [`${A} --limit=50`], { files: { 'image-variants/state.json': JSON.stringify({ [P('big')]: { status: 'failed', reason: 'x', attempts: 3, at: 'x' }, [P('png', 'png')]: { status: 'failed', reason: 'x', attempts: 2, at: 'x' }, [P('second')]: { status: 'skipped', reason: 'no_saving', at: 'x' }, [P('third')]: { status: 'made', skips: ['mid', 'thumb'], at: 'x' } }) } }],
  ['ويُعاد ما فشل', [`${A} --limit=50 --retry-failed`], { files: { 'image-variants/state.json': JSON.stringify({ [P('big')]: { status: 'failed', reason: 'x', attempts: 3, at: 'x' } }) } }], ['ملفُّ الحال تالف', [`${A} --limit=2`], { files: { 'image-variants/state.json': `{"${P('big')}":{"status":"skipped","reason":"type"},"x":` } }],
  ['الخادمُ مشغول', [`${A} --limit=5`], { env: { IMAGES_GATE_MAX_LOAD: '0' }, load: true }], ['أُوقفت ثمّ أُعيدت', ['images:optimize --halt', `${A} --limit=5`, 'images:optimize --resume', `${A} --limit=2`]], ['والمفتاحُ مطفأ', [`${A} --limit=5`], { env: { PRODUCT_IMAGES_WEBP: 'false' } }], ['أكبرُ من السقف', [`${A} --limit=50`], { env: { IMAGES_MAX_MEGAPIXELS: '2' } }],
  ['جولةٌ أخرى تعمل', [`${A} --limit=5`], { sql: ["insert into cache_locks (key, owner, expiration) select replace(key, 'x', '') , 'other', 4102444800 from (values ('abad-pos-cache-images:optimize')) v(key)"] }],
  ['قائمةُ الانتظار', [`${W} --limit=10`], { files: B([[P('big')], [P('gif', 'gif')], [P('gonefile')], [P('lowq')], [`website/1/${n('banner')}.jpg`]]) }], ['قائمةٌ أطولُ من الحدّ', [`${W} --limit=2`, `${W} --limit=2`], { files: B([[P('big')], [P('second')], [P('third')]]) }], ['ولا شيء ينتظر', [`${W} --limit=10`]],
  ['قائمةٌ والخادمُ مشغول', [`${W} --limit=5`], { env: { IMAGES_GATE_MAX_LOAD: '0' }, load: true, files: B([[P('big')]]) }], ['قائمةٌ تالفة', [`${W} --limit=5`], { files: { 'image-variants/backlog.json': `{"${P('big')}":{"since":"2026-12-01T10:00:00+04:00","reason":"x","attempts":0},"y":{` } }],
  ['فات انتظارُ رفعٍ فيُستدرك', [`${W} --limit=50`], { files: { 'image-variants/missed.json': '{"since":1700000000,"count":2,"reasons":{"backlog_full":2},"at":"x"}' } }], ['فات ولا مرشَّحَ بعد العلَم', [`${W} --limit=50`], { files: { 'image-variants/missed.json': `{"since":${old + 9e6},"count":1,"reasons":{"backlog_full":1},"at":"x"}` } }], ['فات انتظارُه وقفلُ العلَم مأخوذٌ أربع ثوانٍ', [`${W} --limit=50`], { hold: 4, files: { 'image-variants/missed.json': '{"since":1700000000,"count":2,"reasons":{"backlog_full":2},"at":"x"}' } }],
  ['علَمٌ تالف', [`${W} --limit=50`], { files: { 'image-variants/missed.json': '{"since":' , 'image-variants/horizon.json': '{"since":1700000000}' } }],
].filter(([k]) => k.startsWith(want))

const host = await import('../server/app/console/run.js')
const near = (s) => s.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00/g, (x) => (Math.abs(Date.parse(x) - Date.now()) < 9e5 ? '«الآن»' : x)).replace(/"since":(\d{10})/g, (x, t) => (Math.abs(t * 1000 - Date.now()) < 9e5 ? '"since":«الآن»' : x))
const tree = (d) => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !/lock$/.test(e.name)).map((e) => resolve(e.parentPath, e.name).slice(d.length + 1)).sort() : [])
const vp8 = (b) => { const t = b.toString('latin1', 12, 16); return t === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : t === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : t === 'VP8L' ? [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1] : t }
await state.createBaseline()
async function side(node, runs, o) {
  await state.restoreBaseline(); await q("delete from cache where key like '%images:%'"); await q("delete from cache_locks where key like '%images:%'")
  for (const s of [...seed, ...(o.sql ?? [])]) await q(s)
  const root = resolve(OUT, node ? 'node' : 'laravel'), priv = resolve(root, 'app/private'); rmSync(root, { recursive: true, force: true }); cpSync(resolve(OUT, 'seed'), root, { recursive: true })
  for (const d of ['logs', 'framework/views', 'framework/cache/data', 'app/private']) mkdirSync(resolve(root, d), { recursive: true })
  for (const f of tree(resolve(root, 'app/public'))) utimesSync(resolve(root, 'app/public', f), old, old)
  for (const [f, v] of Object.entries(o.files ?? {})) { mkdirSync(dirname(resolve(priv, f)), { recursive: true }); writeFileSync(resolve(priv, f), v) }
  const env = { ...GATE, ...o.env, LARAVEL_STORAGE_PATH: root, ABAAD_LARAVEL_STORAGE: resolve(root, 'app') }, out = []
  // يُؤخذ القفلُ قبل الأمر ويُترك بعد مدّته: Laravel ينتظره مهما طال
  if (o.hold) await new Promise((held) => spawn('flock', ['-x', resolve(priv, 'image-variants/.missed.lock'), 'sh', '-c', `echo ok; sleep ${o.hold}`], { stdio: ['ignore', 'pipe', 'ignore'] }).stdout.once('data', held))
  for (const run of runs) {
    if (node) { const was = { ...process.env }, w = process.stdout.write; let text = ''; Object.assign(process.env, env); process.stdout.write = (s) => ((text += s), true); const err = process.stderr.write; process.stderr.write = () => true; let code; try { code = await host.runCommand(run.split(' ')) } finally { process.stdout.write = w; process.stderr.write = err; for (const k of Object.keys(env)) if (k in was) process.env[k] = was[k]; else delete process.env[k] } out.push(`${text}«خروج ${code}»`) }
    else { const p = spawnSync('php', ['laravel-ref/artisan', ...run.split(' ')], { cwd: POC, encoding: 'utf8', env: { ...process.env, ...env } }); out.push(`${p.stdout}«خروج ${p.status}»`) }
  }
  return { out, pub: tree(resolve(root, 'app/public')), priv: tree(priv), read: (d, f) => readFileSync(resolve(root, 'app', d, f)), cache: (await q("select key, value from cache where key like '%images:%' order by key")).map((r) => [r.key, near(r.value)]), locks: await q("select key from cache_locks where key like '%images:%' order by key") }
}
let bad = 0, same = 0, close = 0
for (const [name, runs, o = {}] of cases) {
  const diffs = [], eq = (what, a, b) => { const [x, y] = [a, b].map((v) => (typeof v === 'string' ? v : JSON.stringify(v))); if (x !== y) { let i = 0; while (x[i] === y[i]) i++; diffs.push(`${what}: L=…${x.slice(Math.max(0, i - 70), i + 150)}  N=…${y.slice(Math.max(0, i - 70), i + 150)}`) } }
  try {
    const l = await side(false, runs, o), r = await side(true, runs, o)
    // حملُ الخادم رقمُ لحظته؛ وما وُفّر يتبع حجمَ WebP، فيُقارَن مقرَّبًا
    const tidy = (s) => (o.load ? s.replace(/الآن [\d.]+/g, 'الآن «حمل»') : s).replace(/بـ [\d.]+ MB/g, 'بـ «م»'), mb = (s) => [...s.matchAll(/بـ ([\d.]+) MB/g)].map((m) => Number(m[1]))
    l.out.forEach((s, i) => { eq(`مخرجُ ${i + 1}`, tidy(s), tidy(r.out[i])); mb(s).forEach((v, k) => { if (Math.abs(v - (mb(r.out[i])[k] ?? NaN)) > 0.11) diffs.push(`ما وُفّر: ${v} ${mb(r.out[i])}`) }) })
    eq('الصور', l.pub, r.pub); eq('الحال', l.priv, r.priv); eq('الذاكرة', l.cache, r.cache); eq('الأقفال', l.locks, r.locks)
    for (const f of l.priv.filter((x) => r.priv.includes(x))) eq(f, near(l.read('private', f).toString()), near(r.read('private', f).toString()))
    for (const f of l.pub.filter((x) => r.pub.includes(x))) {
      const [a, b] = [l.read('public', f), r.read('public', f)]
      if (a.equals(b)) { same++; continue }
      if (!/\.w\d+\.webp$/.test(f)) { diffs.push(`الأصلُ ${f} تبدّل`); continue }
      eq(`مقاسُ ${f}`, vp8(a), vp8(b)); if (Math.abs(a.length / b.length - 1) > 0.05) diffs.push(`حجمُ ${f}: ${a.length} ${b.length}`); close++
    }
    if (process.env.C14_SHOW) console.log(l.out.join('\n'))
  } catch (e) { diffs.push(String(e.stack ?? e).slice(0, 500)) }
  console.log(`${diffs.length ? 'FAIL' : 'PASS'}  ${name}`); for (const d of diffs.slice(0, 6)) console.log('   ✗ ' + d.slice(0, 600)); if (diffs.length) bad++
}
await state.restoreBaseline(); await state.dropBaseline(); rmSync(OUT, { recursive: true, force: true })
console.log(`${bad ? 'FAIL' : 'PASS'}  [c14] images:optimize المجدول: ${cases.length} حالة، ${bad} مختلفة — ${same} ملفًّا ببايتاته، ${close} نسخةً بمقاسها وحجمها`)
await db.end(); process.exit(bad ? 1 : 0)
