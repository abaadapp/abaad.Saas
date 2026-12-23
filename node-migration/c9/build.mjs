// C9 — صفحاتُ الزبون على **النسخة المبنيّة** (كما تعمل في الإنتاج) أمام Laravel: ما يُقرأ من القرص وقت التشغيل ولا يدخل البناء لا يظهر في وضع التطوير.
//   node c9/build.mjs [--only نمط]     بناءٌ من نسخةٍ نظيفة في c9/results، وخادمٌ على منفذٍ آخر، ثمّ front.mjs عليه
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { POC } from '../t2/lib.mjs'
const REPO = resolve(POC, '..'), REF = join(POC, 'laravel-ref'), PORT = String(Number(process.env.ABAAD_NODE_PORT ?? 3333) + 67)
mkdirSync(join(POC, 'c9/results'), { recursive: true })
const tmp = mkdtempSync(join(POC, 'c9/results', 'build-')), S = join(tmp, 'node-migration/server'), B = join(S, 'build')
let child = null, code = 1, log = ''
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
  child = spawn('node', ['bin/server.js'], { cwd: B, env: { ...process.env, PORT, HOST: '127.0.0.1', NODE_ENV: 'production', LOG_LEVEL: 'warn', ABAAD_DATA_DIR: POC }, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (log += d))
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/login`, { redirect: 'manual', signal: AbortSignal.timeout(2000) }); break } catch { await new Promise((r) => setTimeout(r, 500)) } }
  const r = spawnSync('node', ['c9/front.mjs', ...process.argv.slice(2)], { cwd: POC, env: { ...process.env, C9_NODE_BASE: `http://127.0.0.1:${PORT}` }, encoding: 'utf8', maxBuffer: 1 << 26 })
  console.log((r.stdout + r.stderr).trimEnd().replace(/صفحات الزبون — /, 'صفحات الزبون على النسخة المبنيّة — ')); code = r.status ?? 1
} catch (e) { console.log(`FAIL  [c9] النسخة المبنيّة: ${e.message}`) } finally {
  if (code && log) console.error(log.slice(-1500))
  if (child) { child.kill('SIGTERM'); await new Promise((r) => { child.once('exit', r); setTimeout(r, 5000) }) }
  rmSync(tmp, { recursive: true, force: true })
}
process.exit(code)
