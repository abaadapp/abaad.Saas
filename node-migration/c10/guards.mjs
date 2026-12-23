// C10 — أبوابٌ يغلقها إعدادُ البيئة: زوجٌ ثانٍ من الخادمين بـ‎APP_ENV=production‎ وبلا بريدٍ مضبوط (قاعدةُ الاختبار نفسُها). تجربةُ الدخول 404، والاستعادةُ كلُّها 404
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { compareResponses, fetchPage, gaps, POC, db } from '../auto/lib.mjs'
const LP = Number(process.env.ABAAD_LARAVEL_PORT ?? 8000) + 50, NP = Number(process.env.ABAAD_NODE_PORT ?? 3333) + 50
const env = { ...process.env, APP_ENV: 'production', MAIL_MAILER: 'log', INERTIA_DEVTOOLS_ENABLED: 'false', SESSION_MERGE: '1' }
delete env.MAIL_HOST
const kids = [spawn('php', ['artisan', 'serve', '--no-reload', '--host=127.0.0.1', `--port=${LP}`], { cwd: resolve(POC, 'laravel-ref'), env, stdio: 'ignore', detached: true }), spawn('node', ['bin/server.ts'], { cwd: resolve(POC, 'server'), env: { ...env, PORT: String(NP), NODE_OPTIONS: '--import=@poppinss/ts-exec' }, stdio: 'ignore', detached: true })]
const L = `http://127.0.0.1:${LP}`, N = `http://127.0.0.1:${NP}`; let bad = 0, n = 0
try {
  for (const u of [L, N]) for (let i = 0; ; i++) { try { if ((await fetch(u + '/health')).status === 200) break } catch {} if (i > 300) throw new Error('no server ' + u); await new Promise((r) => setTimeout(r, 100)) }
  const t = 'a'.repeat(48)
  for (const [path, want] of [['/demo-login/admin', 404], ['/demo-login/super-admin', 404], ['/forgot-password', 404], [`/recovery/verify/${t}`, 404], [`/recovery/password/${t}`, 404], [`/reset-password/${t}`, 200], ['/', 200]]) {
    const [l, m] = [await fetchPage(L, null, path), await fetchPage(N, null, path)]
    const diffs = compareResponses(l, m, gaps(), { noGaps: true }).diffs.filter((d) => !(path.startsWith('/demo') && d.path === 'body-html') && !/csrf/.test(d.path))
    const ok = l.status === want && m.status === want && !diffs.length; n++; if (!ok) bad++
    console.log(`${ok ? 'PASS' : 'FAIL'}  [guards] ${path} → ${l.status}/${m.status}${ok ? '' : ' ' + JSON.stringify(diffs).slice(0, 300)}`)
  }
  for (const path of ['/recovery/start', '/recovery/verify', '/recovery/resend', '/recovery/password', '/forgot-password']) {
    const post = (u) => fetch(u + path, { method: 'POST', redirect: 'manual', headers: { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'email=x@y.z' }).then((r) => r.status)
    const [l, m] = [await post(L), await post(N)], ok = l === 404 && m === 404; n++; if (!ok) bad++
    console.log(`${ok ? 'PASS' : 'FAIL'}  [guards] POST ${path} → ${l}/${m}`)
  }
} finally { for (const k of kids) try { process.kill(-k.pid) } catch {} }
console.log(`guards: ${n - bad}/${n}`); await db.end(); process.exit(bad ? 1 : 0)
