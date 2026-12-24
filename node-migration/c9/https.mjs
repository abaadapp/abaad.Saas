// C9 — صفحاتُ الزبون كما يفتحها في الإنتاج: **https**. الروابطُ والتحويلاتُ وعلمُ secure في الكعكات وHSTS وجسرُ السلّة القديمة لا يظهر شيءٌ منها على http.
//   node c9/https.mjs [ما يقبله front.mjs]      مرجعٌ ثانٍ على منفذٍ مجاور يُقال له إنّ الطلب https كما يقول nginx لـPHP، وNode برأس الوكيل نفسه
import { spawn, spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { POC } from '../t2/lib.mjs'
const REF = resolve(POC, 'laravel-ref'), PORT = String(Number(process.env.ABAAD_LARAVEL_PORT ?? 8000) + 69), OUT = process.argv.slice(2)
const php = spawn('php', ['-d', `auto_prepend_file=${resolve(POC, 'c9/https.php')}`, '-S', `127.0.0.1:${PORT}`, '-t', '.', resolve(REF, 'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php')], { cwd: resolve(REF, 'public'), env: { ...process.env, PGOPTIONS: '-c enable_indexscan=off', PHP_CLI_SERVER_WORKERS: '6', INERTIA_DEVTOOLS_ENABLED: 'false', SESSION_MERGE: '1' }, stdio: 'ignore', detached: true })
let code = 1
try {
  for (let i = 0; ; i++) { try { await fetch(`http://127.0.0.1:${PORT}/login`, { redirect: 'manual' }); break } catch (e) { if (i > 60) throw e; await new Promise((r) => setTimeout(r, 250)) } }
  // المرجعُ يرى https فعلًا، وإلّا قيس http مرّتين
  { const h = (await fetch(`http://127.0.0.1:${PORT}/s/ribbon`, { redirect: 'manual', headers: { 'X-Forwarded-Proto': 'https' } })).headers; if (!h.get('strict-transport-security') || !/secure/i.test(h.getSetCookie().join())) throw new Error('المرجعُ لا يرى https') }
  const r = spawnSync('node', ['c9/front.mjs', ...OUT], { cwd: POC, env: { ...process.env, C9_LARAVEL_BASE: `http://127.0.0.1:${PORT}`, C9_HTTPS: '1' }, encoding: 'utf8', maxBuffer: 1 << 26 })
  console.log((r.stdout + r.stderr).trimEnd().replace('صفحات الزبون — ', 'صفحات الزبون بـhttps — ')); code = r.status ?? 1
} finally { try { process.kill(-php.pid, 'SIGTERM') } catch {} }
process.exit(code)
