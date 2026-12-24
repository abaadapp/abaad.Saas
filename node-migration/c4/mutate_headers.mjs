// C4 — طفراتُ الترويسات: تُنزع كلُّ واحدةٍ من الخادم الجاري، ويجب أن يسقط c4/headers.mjs.   node c4/mutate_headers.mjs
import { execSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
const at = (f) => resolve(POC, 'server/app/settings', f), H = 'headers.ts', G = 'http.ts', P = 'profile.ts'
/** [الملفّ، ما يُبدَّل (مرّةً)، البديل، جزءٌ من اسم الحالات التي تكشفه] */
const MUTANTS = [
  [H, "'X-Content-Type-Options': 'nosniff',", '', 'admin_a HTML /admin/branches'],
  [H, "{ 'X-Frame-Options': 'SAMEORIGIN' }", '{}', 'admin_a XHR /admin/branches'],
  [H, "'SAMEORIGIN'", "'DENY'", 'admin_a HTML /admin/branches'],
  [H, "'Referrer-Policy': 'strict-origin-when-cross-origin',", '', 'accountant_a HTML /admin/settings'],
  [H, "policy.includes('frame-ancestors')", 'false', 'لا حالة'],
  [H, "secure ? { 'Strict-Transport-Security'", "false ? { 'Strict-Transport-Security'", 'لا حالة'],
  [H, "secure ? { 'Strict-Transport-Security'", "true ? { 'Strict-Transport-Security'", 'لا حالة'],
  [H, "response.header('Cache-Control', 'no-cache, private')", 'void 0', 'admin_a JSON /admin/branches'],
  [H, 'inside() && !reload', '!reload', 'زائر HTML /admin/branches'],
  [H, 'Object.entries(securityHeaders(request.secure(), policy))', 'Object.entries(inside() ? securityHeaders(request.secure(), policy) : {})', 'زائر HTML /admin/branches'],
  [H, 'Object.entries(securityHeaders(request.secure(), policy))', 'Object.entries(inside() ? securityHeaders(request.secure(), policy) : {})', 'بلا رمز (419)'],
  [H, 'inside() && !reload', 'inside()', 'نسخةٌ قديمة'],
  [H, "response.removeHeader('Vary')", 'void 0', 'كتابةُ زائر'],
  [H, "if (reload || has('location'))", 'if (reload)', 'تعديلٌ ناجح'],
  [H, "response.header('Content-Type', 'application/json')", 'void 0', 'admin_a XHR /admin/branches'],
  [H, "if (reload.startsWith('/'))", 'if (false)', 'نسخةٌ قديمة'],
  [G, 'sealHeaders(ctx, () => trusted && row !== null)', '', 'admin_a HTML /admin/branches'],
  [G, '() => trusted && row !== null', '() => trusted', 'زائر HTML /admin/branches'],
  [G, '() => trusted && row !== null', '() => row !== null', 'بلا رمز (419)'],
  [P, 'sealHeaders(ctx, () => trusted)', '', 'تبديلُ اللغة'],
]
const restart = () => execSync('bash servers.sh restart-node', { cwd: POC, stdio: 'ignore', env: { ...process.env, T4_SESSION_OWNER: 'laravel' } })
let survived = 0
for (const [file, from, to, name] of MUTANTS) {
  const text = readFileSync(at(file), 'utf8'), flat = from.split(/\s+/).map((t) => t.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('\\s+'), found = text.match(new RegExp(flat, 'g'))?.length ?? 0
  if (found !== 1) { console.log(`لا تطابق موضعًا واحدًا (${found}): ${file} «${from}»`); survived++; continue }
  let dead = false
  try { writeFileSync(at(file), text.replace(new RegExp(flat), () => to)); if (name !== 'لا حالة') restart(); dead = spawnSync('node', ['c4/headers.mjs', name], { cwd: POC }).status !== 0 } finally { writeFileSync(at(file), text) }
  if (!dead) survived++
  console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${file} «${from}» ⇒ «${to}» (${name})`)
}
restart()
console.log(`${survived ? 'FAIL' : 'PASS'}  [c4] طفرات الترويسات — ${MUTANTS.length}: ناجية ${survived}`)
process.exit(survived ? 1 : 0)
