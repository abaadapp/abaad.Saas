// C13 — من طلب صفحةً ولم يدخل بعدُ يعود إليها بعد الدخول (redirect()->guest()): زائرٌ بلا كعكة، وزائرٌ بكعكةٍ حيّة. كلُّ المسارات وراء الدخول، قراءةً وكتابة.
//   node c13/guest_return.mjs [--list]     الحالةُ والوجهةُ والكعكاتُ وصفُّ الجلسة (الوجهةُ المحفوظة ومفاتيحُها)، ثمّ دخولٌ حقيقيّ يصل إليها
import { L, N, db, q } from '../auto/lib.mjs'
import { loadRoutes } from '../manifest/lib.mjs'
import { readFileSync } from 'node:fs'
const { decryptLaravelCookie } = await import('../server/app/t4/laravel_cookie.ts')
const env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(new URL('../laravel-ref/.env', import.meta.url), 'utf8'))?.[1].replace(/^"|"$/g, '')
const KEY = Buffer.from(env('APP_KEY').replace(/^base64:/, ''), 'base64'), UA = 'c13-guest'
const rows = loadRoutes().routes.filter((r) => r.method === 'GET' && !r.ref_patch && !r.domain && (r.middleware_resolved ?? r.middleware ?? []).some((m) => /Authenticate|^auth/.test(String(m))))
const url = (r) => '/' + r.uri.replace(/^\//, '').replace(/\{(\w+)\??\}/g, '999999') + '?b=2&a=1'
const jar = (r, c = {}) => { for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); c[k] = v.join('=') } return c }
const ask = async (at, path, c = {}, o = {}) => { for (let i = 0; ; i++) try { return await fetch(at + path, { redirect: 'manual', ...o, headers: { 'accept': 'text/html', 'user-agent': UA, 'cookie': Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), ...o.headers } }) } catch (e) { if (i === 4) throw e; await new Promise((z) => setTimeout(z, 300)) } }
const flat = (at, s) => (s === undefined || s === null ? null : String(s).replaceAll(at, '«الأصل»').replaceAll(L, '«الأصل»'))
const NAME = Object.keys(jar(await ask(L, '/login'))).find((k) => k !== 'XSRF-TOKEN')
async function look(at, path, c, o) {
  const r = await ask(at, path, c, o), got = jar(r), sid = got[NAME] && decryptLaravelCookie(NAME, decodeURIComponent(got[NAME]), KEY), [s] = sid ? await q('select payload, user_id from sessions where id = $1', [sid]) : []
  const p = s ? JSON.parse(Buffer.from(s.payload, 'base64').toString()) : null
  return { got, out: { status: r.status, to: flat(at, r.headers.get('location'))?.replace(/\/$/, ''), cookies: Object.keys(got).sort().join(), row: Boolean(s), user: s?.user_id ?? null, keys: p && Object.keys(p).filter((k) => k !== '_token').sort().join(), token: p?._token?.length ?? null, intended: flat(at, p?.url?.intended), previous: p?._previous ? flat(at, p._previous.url) : null } }
}
let bad = 0, n = 0; const kinds = {}
const judge = (what, l, m) => { n++; const d = Object.keys(l).filter((k) => JSON.stringify(l[k]) !== JSON.stringify(m[k])); if (d.length) { bad++; const k = what.split(' ')[0] + ' ' + d.join(); (kinds[k] ??= []).push(what); if (kinds[k].length <= 2) console.log(`✗ ${what}\n   L ${JSON.stringify(l)}\n   N ${JSON.stringify(m)}`) } }
if (rows.length < 200) { bad++; console.log('✗ لم تُقرأ المسارات', rows.length) }
const live = {}; for (const at of [L, N]) live[at] = null
for (let i = 0; i < rows.length; i += 4) await Promise.all(rows.slice(i, i + 4).map(async (r) => {
  const [a, b] = await Promise.all([L, N].map((at) => look(at, url(r)))); judge(`جديد ${url(r)}`, a.out, b.out)
  // كعكةٌ حيّةٌ لزائر: جلسةٌ من صفحة الدخول
  const [c, d] = await Promise.all([L, N].map(async (at) => look(at, url(r), jar(await ask(at, '/login'))))); judge(`حيّ ${url(r)}`, c.out, d.out)
}))
// كلُّ مسارات الكتابة وراء الدخول: الوجهةُ هي الصفحةُ التي كان فيها، لا عنوانُ الكتابة
const writes = loadRoutes().routes.filter((r) => r.method && !['GET', 'HEAD'].includes(r.method) && !r.ref_patch && !r.domain && (r.middleware_resolved ?? r.middleware ?? []).some((m) => /Authenticate|^auth/.test(String(m))))
if (writes.length < 300) { bad++; console.log('✗ لم تُقرأ مساراتُ الكتابة', writes.length) }
for (let i = 0; i < writes.length; i += 4) await Promise.all(writes.slice(i, i + 4).map(async (r) => { const h = i % 8 ? { referer: `${L}/admin/orders?x=1` } : {}, p = url(r).split('?')[0]; const [a, b] = await Promise.all([L, N].map((at) => look(at, p, {}, { method: r.method, headers: { 'sec-fetch-site': 'same-origin', ...h } }))); judge(`كتابة ${r.method} ${p} ${h.referer ? 'بمُحيل' : ''}`, a.out, b.out) }))
for (const p of ['/admin/orders', '/pos']) { const [a, b] = await Promise.all([L, N].map((at) => look(at, p, {}, { headers: { accept: 'application/json' } }))); judge(`JSON ${p}`, a.out, b.out) }
console.log(JSON.stringify(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, v.length]))))
await q('delete from sessions where user_agent = $1', [UA])
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] العودةُ إلى الصفحة المطلوبة بعد الدخول — ${rows.length} مسارَ قراءة و${writes.length} مسارَ كتابة، ${n} مقارنة، ${bad} مختلفة`); await db.end(); process.exit(bad ? 1 : 0)
