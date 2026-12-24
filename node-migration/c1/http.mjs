// C1 — طبقة الطلب والجواب: طلباتٌ خام إلى مسارات Laravel الحقيقيّة تفشل في التحقّق، ثمّ الطلب نفسه ببايتاته إلى LaravelRequest في TypeScript،
// ويُقارن: الحالة والعنوان ونوع المحتوى والجسم، وصفّ الجلسة بعده كاملًا (الأخطاء بترتيبها، المدخل السابق بعد كلّ الوسائط، الوميض).
//   node c1/http.mjs --live     الطلبات المسجّلة نفسها إلى مسار AdonisJS الاختباريّ (server/start/routes_c1.ts) عبر HTTP، بكعكة جلسة Laravel
//   node c1/http.mjs            يسجّل من Laravel (الخادم يعمل) ويقارن       node c1/http.mjs --replay   يعيد المقارنة من التسجيل وحده
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { POC, V, mulberry32 } from './lib/codec.mjs'
import { toRules } from './lib/load.mjs'
import { FILES } from './lib/fixtures.mjs'
import { db, L, login, N, q } from '../t2/lib.mjs'
const { handle } = await V('http.ts'), { jsonDecode, jsonEncode, PhpArray } = await V('php.ts')
const inv = JSON.parse(readFileSync(resolve(POC, 'c1/rules.json'), 'utf8')), dir = resolve(POC, 'c1/results'); mkdirSync(dir, { recursive: true })
const store = resolve(dir, 'http.json'), live = process.argv.includes('--live'), replay = live || process.argv.includes('--replay')
const setOf = (id, ctx) => { const s = inv.sites.find((x) => x.id === id); return ctx ? s.sets.find((x) => x.context === ctx) : s.sets[0] }
const enc = encodeURIComponent
const B = '----C1b0undary'
const part = (name, value, extra = '') => Buffer.concat([Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="${name}"${extra}\r\n\r\n`), Buffer.isBuffer(value) ? value : Buffer.from(value), Buffer.from('\r\n')])
const file = (name, fname, bytes, type = 'image/png') => part(name, bytes, `; filename="${fname}"\r\nContent-Type: ${type}`)
const multi = (...p) => Buffer.concat([...p, Buffer.from(`--${B}--\r\n`)])
const FORM = 'application/x-www-form-urlencoded', JSN = 'application/json', MULTI = `multipart/form-data; boundary=${B}`
const INERTIA = { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', Accept: 'text/html, application/xhtml+xml' }
const PLAIN = { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' }
const ACCEPTS = [INERTIA, PLAIN, { Accept: 'application/json' }, { Accept: '*/*', 'X-Requested-With': 'XMLHttpRequest' }, { Accept: '*/*' }, { Accept: 'text/html;q=0.5, application/vnd.api+json' }, { 'X-Requested-With': 'XMLHttpRequest' }]
const REF = `${L}/admin/customers?x=1`
const C = 'Admin\\CustomerController@store#1', cases = []
const add = (site, method, path, type, body, headers = {}, o = {}) => cases.push({ site, ctx: o.ctx, method, path, headers: { ...INERTIA, Referer: REF, ...headers, ...(type ? { 'Content-Type': type } : {}) }, body: Buffer.isBuffer(body) ? body : Buffer.from(body ?? ''), en: o.en })
// 1) أشكال العميل × لغتين
for (const a of ACCEPTS) for (const en of [false, true]) { add(C, 'POST', '/admin/customers', JSN, '{"name":"","phone":"123","email":"bad"}', { 'X-Inertia': undefined, 'X-Requested-With': undefined, Accept: undefined, ...a }, { en }); add('Admin\\JobTitleController@store#1', 'POST', '/admin/job-titles', FORM, 'name=&x[]=1', { 'X-Inertia': undefined, 'X-Requested-With': undefined, Accept: undefined, ...a }, { en }) }
// 2) الصفحة السابقة
for (const r of [undefined, `${L}/admin/customers`, '/admin/x', 'admin/x/', 'https://evil.example/a?b=1', '//evil.example/x', "http://h/a'b\"<c>", '/a?b=c&d']) add(C, 'POST', '/admin/customers', JSN, '{}', { Referer: r })
// 3) الأفعال: 302 ⇐ 303 لـInertia وحدها
for (const h of [INERTIA, { ...PLAIN, 'X-Inertia': undefined, 'X-Requested-With': undefined }]) { add('ProfileController@update#2', 'PUT', '/profile', JSN, '{"name":"","email":"x","password":"Secret-1","password_confirmation":"n","current_password":"zz"}', h, { ctx: 'merchant' }); add('Admin\\Website\\DomainController@save#1', 'PUT', '/admin/website/domain', FORM, 'x=1', h) }
// 4) ما لا يُحفظ، والسلال المسمّاة، والأقواس، والاستعلام مع الجسم، والأرقام العربيّة
add('Admin\\EmployeeController@store#1', 'POST', '/admin/employees', FORM, 'name=&password=+%D9%A5+&password_confirmation=b&google_api_key=K&salary=%D9%A1%D9%AC%D9%A2%D9%A0%D9%A0&user[password]=+x+', {}, { ctx: 'no-hire-date' })
for (const [t, b] of [[JSN, '{"_error_bag":"other","name":null}'], [FORM, '_error_bag=mine&name='], [FORM, 'name=+&phone=%D9%A9%D9%A1&opening_balance=1.234%2C5&a.b=1&a+c=2&k[z]=1&k[a]=2&l[]=x&l[]=&n[1]=a&n[0]=b&%5B=1&u[v'], [JSN, '[1,2]'], [JSN, '"x"'], [JSN, 'null'], [JSN, '{bad'], [JSN, ''], [JSN, '{"name":" \\u200f ","amount":"١٢٫٥","n":1.0,"big":12345678901234567890,"f":0.1,"o":{"2":"a","1":{"price":"1,5"}},"e":[],"s":true}'], [FORM, `name=&x=${'a'.repeat(5000)}&nul=%00a&d=%5C%2F%3C`], ['text/plain', 'name=x'], [undefined, '']]) add(C, 'POST', '/admin/customers', t, b)
add(C, 'POST', '/admin/customers?q=1&name=&price=%D9%A3%2C%D9%A5&r[]=2&phone=5', FORM, 'phone=%D9%A7%D9%A7&q=b')
add(C, 'POST', '/admin/customers?name=&q=+x+', JSN, '{"q":null,"phone":"7"}')
add('Admin\\Inventory\\BranchTransferController@store#1', 'POST', '/admin/inventory/transfers', JSN, JSON.stringify({ from_branch_id: 'x', items: [{ product_id: 'a', quantity: '٣' }, {}, { quantity: -1 }] }))
add('Admin\\ProductController@bulk#1', 'POST', '/admin/products/bulk', JSN, '{"ids":["a",{"b":1}],"action":"zz"}')
// 5) الملفّات
const logo = (...p) => add('Admin\\SettingController@logo#1', 'POST', '/admin/settings/logo', MULTI, multi(...p)), img = (...p) => add('Admin\\CustomerInvoiceController@branding#1', 'POST', '/admin/customer-invoices/branding', MULTI, multi(...p))
logo(file('logo', 'a.txt', FILES['a.txt'], 'text/plain')); logo(file('logo', '', '')); logo(part('logo', 'text')); logo(file('logo', 'x.php', FILES['a.png'])); logo(file('logo', 'big.png', FILES['big.png'])); logo(file('logo', 'e.png', '')); logo(part('MAX_FILE_SIZE', '10'), file('logo', 'a.png', FILES['a.png'])); logo(file('logo[]', 'a.png', FILES['a.png'])); logo(file('logo', 'C:\\dir\\n"x.pdf', FILES['a.pdf'])); logo()
const two = (n) => Buffer.concat([FILES['a.txt'], Buffer.alloc(n - FILES['a.txt'].length, 97)])
logo(file('logo', 'max.txt', two(2 * 1024 * 1024), 'text/plain')); logo(file('logo', 'over.txt', two(2 * 1024 * 1024 + 1), 'text/plain')); logo(part('MAX_FILE_SIZE', '12'), file('logo', 'a.txt', FILES['a.txt'], 'text/plain')); logo(part('MAX_FILE_SIZE', '11'), file('logo', 'a.txt', FILES['a.txt'], 'text/plain'))
logo(...Array.from({ length: 20 }, (_, i) => file(`f${i}`, 'a.txt', FILES['a.txt'])), file('logo', 'a.txt', FILES['a.txt'], 'text/plain')); logo(...Array.from({ length: 19 }, (_, i) => file(`f${i}`, 'a.txt', FILES['a.txt'])), file('logo', 'a.txt', FILES['a.txt'], 'text/plain'))
// جسمٌ مبتور أو جزءٌ بلا اسم أو بعد الخاتمة
const RAW = (b) => add(C, 'POST', '/admin/customers', MULTI, b)
const D = 'Content-Disposition: form-data; name=', lf = (b) => b.toString('latin1').replace(/\r\n/g, '\n')
RAW(lf(multi(part('q', 'a\nb'), part('w', '2')))); RAW(`--${B}\r\n${D}"q"\r\n\r\n--${B}\r\n${D}"w"\r\n\r\n2\r\n--${B}--\r\n`); RAW(`--${B}\r\n${D}"q"\r\n\r\n\r\n--${B}\r\n${D}"w"\r\n\r\n2\r\n--${B}`)
RAW(`--${B} \r\n${D}"q"\r\n\r\n1\r\n--${B}\r\n${D}"w"\r\n\r\n2\r\n--${B}--\r\n`); RAW(`x--${B}\r\n${D}"q"\r\n\r\n1\r\n--${B}\r\n${D}"w"\r\n\r\n2\r\n--${B}--\r\n`); RAW(`--${B}\r\n${D}"q"\r\n`); RAW(`--${B}\r\n${D}"q"\r\n\r\n12`)
RAW(`--${B}\r\nX-A: 1\r\n\r\n1\r\n--${B}\r\n${D}"w"\r\n\r\n2\r\n--${B}--\r\n`); RAW(`--${B}\r\ncontent-disposition:form-data;\r\n name="q"\r\n\r\n1\r\n--${B}\r\nnocolon\r\n${D}w\r\n\r\n2\r\n--${B}\r\nContent-Disposition : form-data; name="z"\r\n\r\n3\r\n--${B}--\r\n`)
RAW(`--${B}\r\n${D}"q"; name="r"\r\n\r\n1\r\n--${B}\r\n${D}"a;b"; x\r\n\r\n2\r\n--${B}\r\n${D}'s q'\r\n\r\n3\r\n--${B}\r\n${D}"a\\"b"\r\n\r\n4\r\n--${B}\r\n${D}"c\\d"\r\n\r\n5\r\n--${B}\r\n${D}""\r\n\r\n6\r\n--${B}\r\nContent-Disposition: form-data; NAME="up"; filename2="x"\r\n\r\n7\r\n--${B}--\r\n`)
for (const t of [`multipart/form-data; boundary="${B}"`, `multipart/form-data; charset=x; BOUNDARY=${B}; z=1`, `multipart/form-data; boundary=${B},x`, `Multipart/Form-Data; boundary=${B}`, `multipart/form-data;boundary=${B} `]) add(C, 'POST', '/admin/customers', t, multi(part('q', '1')))
RAW(`--${B}\r\n${D}"q"\r\n${D}"r"\r\n\r\n1\r\n--${B}\r\n\r\n2\r\n--${B}\r\n${D} "sp"\r\n\r\n3\r\n--${B}\r\n${D}"open\r\n\r\n4\r\n--${B}--\r\n`)
for (const k of ['logo]', 'logo[', 'logo[a]b', 'logo[[a]]', 'logo[a][b]', 'logo[]', 'lo[go', 'l]o[go]']) logo(file(k, 'a.txt', FILES['a.txt'], 'text/plain; charset=x')); logo(part('max_file_size', '11 z'), file('logo', 'a.txt', FILES['a.txt'], 'text/plain')); logo(part('MAX_FILE_SIZE', '-1'), file('logo', 'a.txt', FILES['a.txt'], 'text/plain'))
RAW(multi(part('name', ''), part('q', 'v')).subarray(0, -30)); RAW(Buffer.concat([part('q', '1'), Buffer.from(`--${B}\r\nContent-Disposition: form-data\r\n\r\nx\r\n`), part('w', '2'), Buffer.from(`--${B}--\r\n`)])); RAW(multi(part('q', '1')).toString('latin1') + part('late', '1').toString('latin1')); RAW(''); RAW(`--${B}`); RAW(`--${B}\r\nContent-Disposition: form-data; name="q"`); RAW(`preamble\r\n${multi(part('q', 'x--'), part('e', ''))}`)
img(part('header', ' رأس '), file('logo', 'a.svg', FILES['a.svg']), part('x[a][]', '1'), part('x[a][]', ''), file('files[0][f]', 'k.png', FILES['a.png']), part('a.b', '٥'), part('footer', 'ا'.repeat(300)))
img(part('font', 'zz'), file('extra', '', ''), file('extra2[]', 'a.gif', FILES['a.gif']), file('extra2[]', '', ''), part('language', 'fr'))
// 6) مدخلاتٌ عشوائيّة: ما يُحفظ في ‎_old_input‎ هو ‎$request->input()‎ بعد كلّ الوسائط
const r = mulberry32(99), pick = (a) => a[Math.floor(r() * a.length)], keys = ['price', 'phone', 'note', 'a[]', 'a[b]', 'a[b][]', 'a[1]', 'a[0]', 'a.b', 'a b', 'x[price]', 'password', 'my_token', 'x[password]', 'z[', 'k]', '٣', 'items[0][cost]', 'items[1][cost]', 'items[0][name]', 'a[b[c]'], vals = ['', ' ', '٣٫٥', '1,234.50', '1.234,5', ' x ', '\u200fأ\u200f', 'é', '4،5', '0', '\t\n', "1'000", '۱۲', '+', '%', '&', 'a\r\nb', '👍', '\u00a07']
const many = Number(process.argv[2]) || 160
for (let i = 0; i < many; i++) {
  const kv = Array.from({ length: 1 + Math.floor(r() * 6) }, () => [pick(keys), pick(vals)]), qs = r() < 0.3 ? '?' + Array.from({ length: 2 }, () => `${enc(pick(keys))}=${enc(pick(vals))}`).join('&') : ''
  const t = pick([FORM, MULTI, JSN])
  const nest = (d) => { const x = r(); return x < 0.5 || d > 2 ? pick([...vals, 1, 2.5, true, null, false]) : x < 0.75 ? Array.from({ length: Math.floor(r() * 3) }, () => nest(d + 1)) : Object.fromEntries(Array.from({ length: Math.floor(r() * 3) }, () => [pick(['price', 'b', '5', '1', 'password', 'x.y']), nest(d + 1)])) }
  add(C, 'POST', '/admin/customers' + qs, t, t === FORM ? kv.map(([k, v]) => `${r() < 0.5 ? k.replace(/ /g, '+') : enc(k)}=${enc(v)}`).join('&') : t === MULTI ? multi(...kv.map(([k, v]) => (r() < 0.12 ? file(k, pick(['f.png', '']), FILES['a.png']) : part(k, v)))) : JSON.stringify(Object.fromEntries(kv.map(([k]) => [k, nest(0)]))))
}

/** طلبٌ خام: fetch يفرض ترويسات من عنده (Accept) */
const raw = (root, method, path, headers, body) => new Promise((ok, no) => {
  const u = new URL(root)
  const h = http.request({ host: u.hostname, port: u.port, method, path, headers }, (x) => { const b = []; x.on('data', (d) => b.push(d)); x.on('end', () => ok({ status: x.statusCode, headers: x.headers, body: Buffer.concat(b).toString('utf8') })) })
  h.on('error', no); h.end(body)
})
const sidOf = async (jar) => (await q('select id from sessions where user_id = $1 order by last_activity desc, id limit 1', [jar.id]))[0].id
const token = async (sid) => jsonDecode(Buffer.from((await q('select payload from sessions where id = $1', [sid]))[0].payload, 'base64').toString())
const b64 = (s) => Buffer.from(jsonEncode(s)).toString('base64')
let rec = []
if (!replay) {
  const jar = await login('admin_a')
  const sid = await sidOf(jar)
  const base = await token(sid)
  for (const c of cases) {
    const s = base.clone(); s.set('locale', c.en ? 'en' : 'ar'); s.set('_flash', PhpArray.of([['old', new PhpArray()], ['new', new PhpArray()]]))
    s.set('_previous', PhpArray.of([['url', `${L}/admin/dashboard`], ['route', 'admin.dashboard']]))
    await q('update sessions set payload = $2 where id = $1', [sid, b64(s)])
    const headers = Object.fromEntries(Object.entries({ ...c.headers, Cookie: jar.ck(), 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), 'Content-Length': String(c.body.length) }).filter(([, v]) => v !== undefined))
    const res = await raw(L, c.method, c.path, headers, c.body)
    rec.push({ c: { ...c, body: c.body.toString('base64') }, before: b64(s), status: res.status, location: res.headers.location ?? null, type: res.headers['content-type'] ?? null, body: res.body, after: b64(await token(sid)) })
  }
  await q('delete from sessions where id = $1', [sid])
  writeFileSync(store, JSON.stringify(rec))
} else rec = JSON.parse(readFileSync(store, 'utf8'))

const fake = (c) => {
  const body = Buffer.from(c.body, 'base64'), h = Object.fromEntries(Object.entries(c.headers).filter(([, v]) => v !== undefined).map(([k, v]) => [k.toLowerCase(), v])), out = { headers: {}, status: 200, body: '' }
  const req = Readable.from([body]); req.url = c.path; req.headers = h
  Object.defineProperty(req, 'readableDidRead', { value: false })
  const response = { status: (s) => { out.status = s; return response }, header: (k, v) => { out.headers[k] = v; return response }, send: (b) => { out.body = b } }
  return [{ request: { request: req, method: () => c.method, header: (n) => h[n.toLowerCase()], raw: () => body.toString('utf8') }, response }, out]
}
const liveJar = live ? await login('admin_a') : null, liveSid = live ? await sidOf(liveJar) : null
let bad = 0, n = 0, parser = 0, json = 0, notInvalid = 0, warned = 0, trimmed = 0
for (const x of rec) {
  const { c } = x
  const after = jsonDecode(Buffer.from(x.after, 'base64').toString())
  if (x.status !== 422 && !after.has('errors')) { notInvalid++; if (process.env.C1_SHOW) console.log('not a validation failure:', c.site, c.path, x.status, x.body.slice(0, 200)); continue }
  // محلّل الجسم في AdonisJS يردّ JSON فاسدًا أو مفردًا («"x"»، null) قبل المتحكّم؛ وLaravel يقرؤه مدخلًا فارغًا (LARAVEL-DIFFERENCES §C1)
  if (live && c.headers['Content-Type'] === JSN) { let v; try { v = JSON.parse(Buffer.from(c.body, 'base64').toString() || '{}') } catch { v = null } if (v === null || typeof v !== 'object') { parser++; continue } }
  // خادم HTTP في Node يقصّ الفراغ في آخر الترويسة (وnginx كذلك)، وخادم PHP التجريبيّ يبقيه: البايتات الواصلة ليست واحدة
  if (live && /\s$/.test(c.headers['Content-Type'] ?? '')) { trimmed++; continue }
  n++; if (x.status === 422) json++
  const l = c.en ? 'en' : 'ar'
  let err = null, out, payload
  if (live) {
    await q('update sessions set payload = $2, last_activity = extract(epoch from now())::int where id = $1', [liveSid, x.before])
    const qs = c.path.includes('?') ? c.path.slice(c.path.indexOf('?')) : ''
    const body = Buffer.from(c.body, 'base64')
    const headers = Object.fromEntries(Object.entries({ ...c.headers, Cookie: liveJar.ck(), 'Content-Length': String(body.length) }).filter(([, v]) => v !== undefined))
    out = await raw(N, c.method, `/__c1/validate/${enc(c.site)}/${c.ctx ?? 'default'}${qs}`, headers, body)
    payload = (await q('select payload from sessions where id = $1', [liveSid]))[0].payload
  } else {
    const [ctx, o] = fake(c), sid = `c1${Math.random().toString(36).slice(2)}`.padEnd(40, 'x')
    out = o
    await q('insert into sessions (id, payload, last_activity) values ($1, $2, 1)', [sid, x.before])
    const set = setOf(c.site, c.ctx)
    try { await handle(ctx, { locale: l, db, base: L, session: { sid, data: { _previous: { url: `${L}/admin/dashboard` } } }, currentPassword: () => false }, async (r2) => { await r2.validate(toRules(set.rules), new Map(set.messages?.[l] ?? []), new Map(set.attributes?.[l] ?? [])); throw new Error('accepted') }) } catch (e) { err = e }
    payload = (await q('delete from sessions where id = $1 returning payload', [sid]))[0].payload
  }
  const mine = jsonDecode(Buffer.from(payload, 'base64').toString())
  const cmp = (k, p, t) => { if (p !== t) { bad++; if (bad <= Number(process.env.C1_SHOW ?? 12)) console.log(`DIFF ${k} ${c.method} ${c.path} ${c.headers['Content-Type']} ${Buffer.from(c.body, 'base64').toString('latin1').slice(0, 300).replace(/\r\n/g, '⏎')}\n  php=${String(p).slice(0, 700)}\n  ts =${String(t).slice(0, 700)}`) } }
  if (err) { cmp('error', 'none', `${err.php ?? ''} ${err.stack?.split('\n').slice(0, 3).join(' ')}`); continue }
  // تحذيرُ بدء PHP يُطبع في الجسم على بيئة الفحص (display_errors) فيُخفي الجواب: تُقارن الجلسة وحدها
  if (x.body.startsWith('<br />\n<b>Warning</b>:  PHP Request Startup')) warned++
  else { cmp('status', x.status, out.status); cmp('location', x.location, out.headers.location ?? null); cmp('type', x.type?.toLowerCase(), out.headers['content-type']?.toLowerCase()); cmp('body', x.body, out.body) }
  for (const k of ['errors', '_old_input', '_flash']) cmp(k, jsonEncode(after.get(k) ?? null), jsonEncode(mine.get(k) ?? null))
}
if (live) await q('delete from sessions where id = $1', [liveSid])
console.log(`${live ? 'http عبر AdonisJS' : 'http'}: ${n} طلبًا فاشلًا في التحقّق (${json} JSON 422، ${n - json} تحويلًا)، ${notInvalid} لم يفشل عند Laravel (خارج المقارنة)${warned ? `، ${warned} قورنت جلستها وحدها` : ''}${parser ? `، ${parser} ردّها محلّل AdonisJS قبل المتحكّم (موثَّقة)` : ''}${trimmed ? `، ${trimmed} قُصّت ترويستها قبل المتحكّم (موثَّقة)` : ''}، ${bad} فرق`)
await db.end()
process.exit(bad ? 1 : 0)
