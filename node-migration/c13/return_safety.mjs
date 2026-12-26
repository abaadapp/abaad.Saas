// C13 — أمانُ العودة بعد الدخول: لا وجهةَ خارج الموقع، ولا جلسةَ يثبّتها غريب، ولا تفتح الوجهةُ المحفوظةُ لأحدٍ ما ليس له. النظامان معًا، ولكلٍّ شرطٌ قائمٌ بذاته لا المقارنةُ وحدها.
//   node c13/return_safety.mjs
import { L, N, db, q } from '../auto/lib.mjs'
import { PASSWORD, KEY_OF } from './return_kit.mjs'
import { raw } from '../c9/front.mjs'
const UA = 'c13-safety'; let n = 0, bad = 0
const ok = (what, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  ${what}${c ? '' : ' — ' + info}`) }
class Browser {
  constructor(at) { this.at = at; this.c = {} }
  async go(path, { method = 'GET', form, headers = {} } = {}) {
    const body = form && new URLSearchParams(form).toString()
    const r = await raw(this.at, { path, method, body, headers: { 'accept': 'text/html', 'user-agent': UA, 'cookie': Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; '), ...(body !== undefined && { 'content-type': 'application/x-www-form-urlencoded', 'content-length': String(Buffer.byteLength(body)) }), ...headers } })
    for (const x of [r.headers['set-cookie'] ?? []].flat()) { const [k, ...v] = x.split(';')[0].split('='); this.c[k] = v.join('=') }
    return r
  }
  token() { return decodeURIComponent(this.c['XSRF-TOKEN'] ?? '') }
  login(who, headers) { return this.go('/login', { method: 'POST', form: { email: `${who}@poc.test`, password: PASSWORD }, headers: { 'x-xsrf-token': this.token(), ...headers } }) }
  sid() { return KEY_OF(this.c) }
}
const strip = (at, s) => { const u = new URL(s ?? '/', at); return u.host === new URL(at).host || u.host === new URL(L).host ? u.pathname + u.search : u.href }
const clear = () => q("delete from cache where key like '%throttle%' or key ~ '[0-9a-f]{40}'")
const both = async (f) => { const out = []; for (const at of [L, N]) out.push(await f(at)); return out }
const same = (what, [a, b]) => ok(`${what}: النظامان سواء`, JSON.stringify(a) === JSON.stringify(b), JSON.stringify([a, b]))

// ١) وجهةٌ خارج الموقع: ما يستطيعه غريبٌ برابطٍ أو نموذجٍ من صفحته
for (const [what, path] of [['عنوانٌ في الاستعلام', '/admin/orders?url=https://evil.test/&next=//evil.test'], ['مسارٌ بشرطتين', '//evil.test/admin/orders'], ['شرطةٌ مقلوبة', '/%5Cevil.test/admin/orders'], ['مسارٌ مُرمَّز', '/admin/orders/%2F%2Fevil.test'], ['سطرٌ جديد', '/admin/orders?x=%0d%0aLocation:%20https://evil.test']]) {
  const r = await both(async (at) => { await clear(); const b = new Browser(at); const g = await b.go(path); await b.go('/login'); const l = await b.login('admin_a'); return { at, g: g.status, to: l.headers.location, host: new URL(l.headers.location, at).host, split: 'location' in l.headers && /evil/.test(Object.values(l.headers).filter((x) => x !== l.headers.location).join()) } })
  ok(`${what}: يبقى في الموقع`, r.every((x) => [new URL(x.at).host, new URL(L).host].includes(x.host) && !x.split), JSON.stringify(r)); if (path.includes('%2F')) console.log('       ', JSON.stringify(r.map((x) => x.g)), '(Laravel يفكّ ‎%2F‎ قبل المطابقة فيردّ 404 للزائر؛ وNode يسأله الدخولَ أوّلًا. لا وجهةَ خارجيّة في أيّهما)'); else same(what, r.map((x) => [x.g, strip(x.at, x.to)]))
}
// ترويسةُ المضيف المنقول: لا يضعها رابطٌ ولا نموذج، ومع ذلك لا تُخرج أحدًا
{ const r = await both(async (at) => { await clear(); const b = new Browser(at); await b.go('/admin/orders', { headers: { 'x-forwarded-host': 'evil.test', 'x-original-url': '/evil', 'forwarded': 'host=evil.test' } }); await b.go('/login'); const l = await b.login('admin_a'); return strip(at, l.headers.location) })
  ok('X-Forwarded-Host مزوَّر: يبقى في الموقع', r.every((x) => x === '/admin/orders'), JSON.stringify(r)); same('X-Forwarded-Host مزوَّر', r) }
// نموذجٌ من موقعٍ آخر: يُرفض قبل أن تُحفظ وجهة
{ const r = await both(async (at) => { await clear(); const b = new Browser(at); const p = await b.go('/admin/expenses', { method: 'POST', form: { a: '1' }, headers: { referer: 'https://evil.test/x', origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' } }); await b.go('/login'); const l = await b.login('admin_a'); return { at, p: p.status, to: strip(at, l.headers.location) } })
  ok('نموذجٌ من موقعٍ آخر: 419، ولا وجهةَ محفوظة', r.every((x) => x.p === 419 && !/evil/.test(x.to)), JSON.stringify(r)); same('نموذجٌ من موقعٍ آخر', r.map((x) => [x.p, x.to])) }

// ٢) تثبيتُ الجلسة: معرّفٌ جديدٌ عند الدخول، والقديمُ يموت، ورمزٌ مجهولٌ لا يُتبنّى
{ const r = await both(async (at) => { await clear(); const b = new Browser(at); await b.go('/admin/orders'); const old = b.sid(), cookie = { ...b.c }; await b.go('/login'); await b.login('admin_a'); const now = b.sid(), left = (await q('select 1 from sessions where id = $1', [old])).length; const thief = new Browser(at); thief.c = cookie; const t = await thief.go('/admin/orders'); return { changed: old !== now, left, thief: t.status, size: old?.length } })
  ok('الدخولُ يبدّل المعرّفَ ويحذف القديم، ومن معه الكعكةُ القديمة زائر', r.every((x) => x.changed && x.size === 40 && x.left === 0 && x.thief === 302), JSON.stringify(r)); same('تثبيتُ الجلسة', r) }
{ const r = await both(async (at) => { const b = new Browser(at); await b.go('/login'); const known = b.sid(); await q('delete from sessions where id = $1', [known]); await b.go('/admin/orders'); return { fresh: b.sid() !== known, rows: (await q('select 1 from sessions where id = $1', [known])).length } })
  ok('معرّفٌ لا صفَّ له لا يُتبنّى', r.every((x) => x.fresh && x.rows === 0), JSON.stringify(r)) }
{ const r = await both(async (at) => { const b = new Browser(at); await b.go('/admin/orders'); const [s] = await q('select user_id, payload from sessions where id = $1', [b.sid()]), p = JSON.parse(Buffer.from(s.payload, 'base64').toString()); return { user: s.user_id, login: Object.keys(p).filter((k) => k.startsWith('login_')).length } }); ok('جلسةُ الزائر بلا مستخدم', r.every((x) => x.user === null && x.login === 0), JSON.stringify(r)) }

// ٣) الوجهةُ لا تفتح بابًا: متجرُ غيره، وقسمٌ ليس له، والمنصّة
const [[mine], [theirs]] = await Promise.all([1, 2].map((b) => q('select id from products where business_id = $1 and deleted_at is null order by id limit 1', [b])))
ok('في البذور صنفٌ لكلٍّ من المتجرين', Boolean(mine && theirs))
for (const [what, path, who, want] of [
  ['صنفُ متجرٍ آخر', `/admin/products/${theirs?.id}/edit`, 'admin_a', [404, 403]], ['صنفُه هو يُفتح (ضابط)', `/admin/products/${mine?.id}/edit`, 'admin_a', [200]], ['تصديرٌ برقم متجرٍ آخر', '/admin/products/export-pdf?expected_business_id=2', 'admin_a', [409]],
  ['موظّفو المتجر لكاشير', '/admin/employees', 'cashier_a', [403]], ['ماليّةٌ لكاشير', '/admin/finance', 'cashier_a', [403]], ['المنصّةُ لصاحب متجر', '/super-admin/dashboard', 'admin_a', [403, 404]], ['المنصّةُ لكاشير', '/super-admin/businesses', 'cashier_a', [403, 404]],
]) { const r = await both(async (at) => { await clear(); const b = new Browser(at); await b.go(path); await b.go('/login'); const l = await b.login(who), to = strip(at, l.headers.location), d = await b.go(to); return { to, status: d.status } })
  ok(`${what}: يُردّ بعد الدخول`, r.every((x) => x.to.split('?')[0] === path.split('?')[0] && (want.includes(x.status) || (x.status === 302))), JSON.stringify(r)); same(what, r) }
// والوجهةُ لمرّةٍ واحدة: من خرج ودخل غيرُه على الجهاز لا يجد وجهةَ الأوّل
{ const r = await both(async (at) => { await clear(); const b = new Browser(at); await b.go('/admin/finance'); await b.go('/login'); const one = strip(at, (await b.login('admin_a')).headers.location); await b.go('/logout', { method: 'POST', form: {}, headers: { 'x-xsrf-token': b.token() } }); await b.go('/login'); return { one, two: strip(at, (await b.login('cashier_a')).headers.location) } })
  ok('الوجهةُ لمرّةٍ واحدة', r.every((x) => x.one === '/admin/finance' && x.two !== '/admin/finance'), JSON.stringify(r)); same('الوجهةُ لمرّةٍ واحدة', r) }
// والوجهةُ لا تضيع: ثلاثون دخولًا على كلّ نظام
{ const r = await both(async (at) => { let hit = 0; for (let i = 0; i < 30; i++) { await clear(); const b = new Browser(at); await b.go('/admin/products?page=2'); await b.go('/login'); hit += strip(at, (await b.login('admin_a')).headers.location) === '/admin/products?page=2' } return hit }); ok('ثلاثون دخولًا: كلُّها عادت إلى صفحتها', r.every((x) => x === 30), JSON.stringify(r)) }
await q('delete from sessions where user_agent = $1', [UA])
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] أمانُ العودة بعد الدخول — ${n} فحصًا، ${bad} فشل`); await db.end(); process.exit(bad ? 1 : 0)
