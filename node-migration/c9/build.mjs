// C9 — صفحاتُ الزبون على **النسخة المبنيّة** (كما تعمل في الإنتاج) أمام Laravel: ما يُقرأ من القرص وقت التشغيل ولا يدخل البناء لا يظهر في وضع التطوير.
//   node c9/build.mjs [--only نمط]     بناءٌ من نسخةٍ نظيفة في c9/results، وخادمٌ على منفذٍ آخر، ثمّ front.mjs عليه
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { POC } from '../t2/lib.mjs'
import { differ, raw } from './front.mjs'
import { id, q, world } from './world.mjs'
const REPO = resolve(POC, '..'), REF = join(POC, 'laravel-ref'), PORT = String(Number(process.env.ABAAD_NODE_PORT ?? 3333) + 67)
mkdirSync(join(POC, 'c9/results'), { recursive: true })
const tmp = mkdtempSync(join(POC, 'c9/results', 'build-')), S = join(tmp, 'node-migration/server'), B = join(S, 'build')
let child = null, php = null, code = 1, log = ''
const up = async (port) => { for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${port}/login`, { redirect: 'manual', signal: AbortSignal.timeout(2000) }); return } catch { await new Promise((r) => setTimeout(r, 500)) } } throw new Error(`لا خادم على ${port}`) }
const stop = async (c, sig = 'SIGTERM') => { if (c) { try { process.kill(-c.pid, sig) } catch {} await new Promise((r) => { c.once('exit', r); setTimeout(r, 5000) }) } }
try {
  for (const f of execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', 'node-migration/server', 'node-migration/manifest/routes.json', 'lang/en.json'], { cwd: REPO, maxBuffer: 1 << 28 }).toString().split('\0').filter(Boolean)) {
    if (!existsSync(join(REPO, f))) continue
    mkdirSync(dirname(join(tmp, f)), { recursive: true }); cpSync(join(REPO, f), join(tmp, f), { dereference: true, recursive: true })
  }
  symlinkSync(join(POC, 'server/node_modules'), join(S, 'node_modules')); cpSync(join(POC, 'server/.env'), join(S, '.env'))
  const b = spawnSync('npm', ['run', 'build', '--silent'], { cwd: S, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 })
  if (b.status !== 0) throw new Error('البناء: ' + (b.stderr || b.stdout).slice(-1500))
  cpSync(join(S, '.env'), join(B, '.env'))
  // المصدرُ يُنقل بعيدًا: لا يقرأ المبنيُّ منه شيئًا بالمصادفة
  rmSync(join(S, 'app'), { recursive: true }); rmSync(join(tmp, 'node-migration/manifest'), { recursive: true })
  child = spawn('node', ['bin/server.js'], { cwd: B, env: { ...process.env, PORT, HOST: '127.0.0.1', NODE_ENV: 'production', LOG_LEVEL: 'warn', ABAAD_DATA_DIR: POC }, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (log += d))
  await up(PORT)
  const r = spawnSync('node', ['c9/front.mjs', ...process.argv.slice(2)], { cwd: POC, env: { ...process.env, C9_NODE_BASE: `http://127.0.0.1:${PORT}` }, encoding: 'utf8', maxBuffer: 1 << 26 })
  console.log((r.stdout + r.stderr).trimEnd().replace(/صفحات الزبون — /, 'صفحات الزبون على النسخة المبنيّة — ')); code = r.status ?? 1
  { const j = spawnSync('node', ['c9/contact_cors.mjs'], { cwd: POC, env: { ...process.env, C9_NODE_BASE: `http://127.0.0.1:${PORT}` }, encoding: 'utf8' }); console.log(j.stdout.split('\n').filter((x) => !/✓/.test(x)).join('\n').trimEnd().replace('التواصل', 'على النسخة المبنيّة: التواصل')); if (j.status) code = 1 }
  // والرحلةُ كاملةً (دفعٌ فتجهيزٌ فإيصالٌ فبوّابة) حيث رُكّبت مساراتُ C6 وC8 وC15
  if (['c6', 'c8', 'c15'].every((k) => readFileSync(join(POC, 'server/start/routes.ts'), 'utf8').includes(`routes_${k}`))) {
    const j = spawnSync('node', ['c9/journey.mjs'], { cwd: POC, env: { ...process.env, C9_NODE_BASE: `http://127.0.0.1:${PORT}` }, encoding: 'utf8', maxBuffer: 1 << 26 })
    console.log(j.stdout.split('\n').filter((x) => !/✓/.test(x)).join('\n').trimEnd().replace('رحلةُ الطلب المدفوع', 'على النسخة المبنيّة: رحلةُ الطلب المدفوع')); if (j.status) code = 1
  }
  // عطبٌ غيرُ متوقَّع (الفرق ب: حقلٌ مصفوفة): صفحةُ 500 كما يردّها Laravel بلا وضع التصحيح، ولا رسالةَ داخليّة تبلغ الزبون
  const LP = String(Number(PORT) + 1); php = spawn('php', ['-S', `127.0.0.1:${LP}`, '-t', '.', join(REF, 'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php')], { cwd: join(REF, 'public'), env: { ...process.env, APP_DEBUG: 'false' }, stdio: 'ignore', detached: true }); await up(LP)
  const bad = []; let n = 0
  await world([], async () => {
    for (const [host, path] of [['ribbon.abaadapp.om', '/checkout'], [undefined, '/s/ribbon/checkout']]) for (const Accept of ['text/html', 'application/json']) {
      const got = []
      for (const port of [LP, PORT]) {
        await q("delete from cache where value like 'i:%'")
        const base = `http://127.0.0.1:${port}`, first = await raw(base, { path: '/', host: 'ribbon.abaadapp.om' }), c = Object.fromEntries(first.headers['set-cookie'].map((x) => x.split(';')[0].split(/=(.*)/s)))
        got.push(await raw(base, { path, host, method: 'POST', body: JSON.stringify({ items: [{ id: id.s_p1, qty: 1 }], name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: ['x'], address: 'Street 5, house 9', date: new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), pay: 'cod' }), headers: { 'Content-Type': 'application/json', Accept, Cookie: Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']) } }))
      }
      n++; const d = differ(got[0], got[1]); if (got[0].status !== 500) d.push(`لم يبلغ العطب: ${got[0].status}`); if (d.length) bad.push(`✗ ${host ?? ''}${path} ${Accept}\n     ${d.join('\n     ')}`)
    }
  })
  bad.forEach((x) => console.log(x)); console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] صفحةُ العطب على النسخة المبنيّة — ${n} مقارنة، ${bad.length} مختلفة`); if (bad.length) code = 1
} catch (e) { console.log(`FAIL  [c9] النسخة المبنيّة: ${e.message}`) } finally {
  if (code && log) console.error(log.slice(-1500))
  await stop(child); await stop(php)
  rmSync(tmp, { recursive: true, force: true })
}
process.exit(code)
