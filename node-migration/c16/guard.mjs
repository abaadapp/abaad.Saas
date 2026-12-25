// C16 — لا نداءَ يخرج من البيئة المعزولة: كلُّ مضيفٍ غير ‎127.0.0.1‎ يُرفض قبل fetch، ولا موضعَ آخر في شيفرة القسم يفتح اتّصالًا.   node c16/guard.mjs
import './ts.mjs'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const DIR = resolve(import.meta.dirname, '../server/app/t11/gen'); delete process.env.ABAAD_LARAVEL_ENV
const BARE = process.argv.includes('--bare') // بلا C9_HTTP_STUB: التحويلُ مطفأ والحارسُ وحده
if (BARE) process.env.C9_HTTP_STUB = ''
let n = 0, bad = 0, out = []
const ok = (what, pass) => { n++; if (!pass) { bad++; console.log('FAIL ', what) } }
await import('../server/app/t11/gen/runtime/index.js'); const { Http } = await import('../server/app/t11/gen/runtime/ext.js')
globalThis.fetch = async (u) => { out.push(String(u)); return new Response('{}') }
for (const u of ['https://graph.facebook.com/v26.0/1/messages', 'https://graph.instagram.com/me', 'https://api.instagram.com/oauth/access_token', 'https://lookaside.fbsbx.com/x', 'https://places.googleapis.com/v1/x', 'https://oman.paymob.com/api/auth/tokens', 'http://127.0.0.1.evil.test:80/', 'http://127.0.0.1@graph.facebook.com/', 'http://localhost:8981/', 'https://127.0.0.1:8981/'])
  for (const [m, go] of [['get', () => Http.withToken('x').get(u)], ['post', () => Http.asForm().post(u)], ['delete', () => Http.delete(u)]]) { let e; try { await go() } catch (x) { e = x } const sent = out.splice(0); BARE ? ok(`${m} ${u}: ${e?.message} ${sent}`, /مرفوض في البيئة المعزولة/.test(e?.message ?? '') && !sent.length) : ok(`${m} ${u} خرج إلى ${sent} ${e?.message}`, sent.every((x) => new URL(x).hostname === '127.0.0.1' && new URL(x).protocol === 'http:') && (sent.length || /مرفوض/.test(e?.message ?? ''))) }
await Http.get('http://127.0.0.1:8981/x'); ok('البديلُ المحلّيّ مسموح', out.length === 1)
if (!BARE) { const r = spawnSync('node', [import.meta.filename, '--bare'], { encoding: 'utf8' }); if (r.status) console.log(r.stdout.slice(0, 1500), r.stderr.slice(0, 600)); ok('الحارسُ وحده بلا تحويل', r.status === 0); n += 31 }
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'resources' ? [] : walk(resolve(d, e.name))) : e.name.endsWith('.ts') ? [resolve(d, e.name)] : []))
const doors = walk(DIR).flatMap((f) => [...readFileSync(f, 'utf8').replace(/import \{ isIP(v6)? \} from 'node:net'/, '') /* فحصُ عنوانٍ لا اتّصال */.matchAll(/\bfetch\(|node:https?'|node:net'|undici|axios/g)].map(() => f.slice(DIR.length + 1)))
ok(`بابُ الشبكة واحد: ${doors}`, String(doors) === 'runtime/ext.ts')
if (!BARE || bad) console.log(`${bad ? 'FAIL' : 'PASS'}  [c16] حارسُ الشبكة — ${n} فحصًا، ${bad} فشل`); process.exit(bad ? 1 : 0)
