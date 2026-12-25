// C1 — ما لا تبلغه طلبات c1/http.mjs من طبقة HTTP: قارئات الطلب أمام Illuminate\Http\Request، ووميض الجلسة (قفلٌ، معاملةٌ، سلالٌ سابقة)، والحالات الطرفيّة.   (--replay: نواتج PHP المحفوظة)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { POC, V, php } from './lib/codec.mjs'
import { db, q } from '../t2/lib.mjs'
const { LaravelRequest, handle, flashInvalid, expectsJson } = await V('http.ts'), { PhpArray, jsonDecode, jsonEncode } = await V('php.ts'), { UploadedFile } = await V('files.ts')
let n = 0, bad = 0
const eq = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`DIFF ${name}\n  got =${JSON.stringify(got)}\n  want=${JSON.stringify(want)}`) } }
const ctx = (body, headers = {}, o = {}) => {
  const h = { 'content-type': 'application/json', ...headers }, out = { headers: {} }, req = Readable.from([Buffer.from(body)])
  req.url = o.url ?? '/x'; for (const [k, v] of Object.entries(o.stream ?? { readableDidRead: false })) Object.defineProperty(req, k, { value: v })
  const response = { status: (s) => { out.status = s; return response }, header: (k, v) => { out.headers[k] = v; return response }, send: (b) => { out.body = b } }
  return [{ request: { request: req, method: () => o.method ?? 'POST', header: (k) => h[k.toLowerCase()], raw: () => body }, response }, out]
}
const from = (body, h, o) => LaravelRequest.from(ctx(body, h, o)[0], { locale: 'ar', db })
// القارئات
const VALS = [null, '', ' ', 'x', '0', '1', 'true', 'TRUE', ' on ', 'yes', 'no', 'off', '2', 0, 1, 2, 1.5, true, false, [], ['1'], { a: 1 }]
const body = JSON.stringify(Object.fromEntries(VALS.map((v, i) => [`k${i}`, v]))), store = resolve(POC, 'c1/results/http_unit.json'); mkdirSync(resolve(POC, 'c1/results'), { recursive: true })
if (!process.argv.includes('--replay')) writeFileSync(store, php(['-r', `require '${resolve(POC, 't4/boot.php')}'; $r = Illuminate\\Http\\Request::create('/x', 'POST', [], [], [], ['CONTENT_TYPE' => 'application/json'], ${JSON.stringify(body).replace(/\$/g, '\\$')}); foreach ([Illuminate\\Foundation\\Http\\Middleware\\TrimStrings::class, Illuminate\\Foundation\\Http\\Middleware\\ConvertEmptyStringsToNull::class] as $m) { app($m)->handle($r, fn ($x) => $x); } $o = []; for ($i = 0; $i <= ${VALS.length}; $i++) { $o[] = [$r->filled("k$i"), $r->boolean("k$i")]; } echo json_encode($o);`]))
const r = await from(body)
eq('filled/boolean', Array.from({ length: VALS.length + 1 }, (_, i) => [r.filled(`k${i}`), r.boolean(`k${i}`)]), JSON.parse(readFileSync(store, 'utf8')))
eq('input', [r.input('k3'), r.input('none'), r.input('none', 'd'), r.input('k20.0')], ['x', null, 'd', '1'])
const B = 'b', up = `--${B}\r\nContent-Disposition: form-data; name="f"; filename="a.txt"\r\n\r\nhi\r\n--${B}\r\nContent-Disposition: form-data; name="t"\r\n\r\nx\r\n--${B}--`, mp = { 'content-type': `multipart/form-data; boundary=${B}` }
const m = await from(up, mp)
eq('file', [m.file('f') instanceof UploadedFile, m.file('t'), m.boolean('f'), m.filled('f'), jsonEncode(m.oldInput())], [true, null, false, true, '{"t":"x"}'])
for (const s of [{ readableDidRead: true }, { readableDidRead: false, readableEnded: true }]) eq('consumed body', await from(up, mp, { stream: s }).then(() => 'read', (e) => e.message.includes('processManually')), true)
// الأسرارُ في old input: كلُّ حقلٍ يسمّيه وسيطُ Laravel، في السطح وفي العمق وداخل قائمة، وما يشبهه ولا يساويه — أمام KeepSecretsOutOfTheSession نفسِه
{
  const file = resolve(POC, 'c1/results/secrets.json'), W = 'App\\Http\\Middleware\\KeepSecretsOutOfTheSession'
  const near = ['Password', 'password2', 'passwords', 'tokens', '_token', 'api-key', 'pin_code', 'PIN', '0', 'name']
  if (!process.argv.includes('--replay')) writeFileSync(file, php(['-r', `require '${resolve(POC, 't4/boot.php')}'; $f = [...${W}::FIELDS, ...json_decode('${JSON.stringify(near)}', true)]; $one = array_fill_keys($f, 's'); $in = [...$one, 'a' => $one, 'b' => [$one, 'x'], 'c' => ['d' => ['e' => $one]], 'token' => ['deep' => 'kept?']]; $m = new ReflectionMethod(${W}::class, 'without'); echo json_encode([$in, $m->invoke(null, $in), count(${W}::FIELDS)]);`]))
  const [input, clean, fields] = JSON.parse(readFileSync(file, 'utf8'))
  eq(`old input without the ${fields} secret fields, at every depth`, JSON.parse(jsonEncode((await from(JSON.stringify(input))).oldInput())), clean)
}
eq('no boundary', (await from(up, { 'content-type': 'multipart/form-data' })).all.size, 0)
eq('query without ?', [(await from('{}', {}, { url: '/a=1' })).all.size, (await from('{}', {}, { url: '?a=1' })).input('a')], [0, '1'])
// Accept
const ej = (accept, xhr, pjax) => expectsJson((k) => ({ accept, 'x-requested-with': xhr ? 'XMLHttpRequest' : undefined, 'x-pjax': pjax ? 'true' : undefined })[k])
eq('expectsJson', [ej('application/json'), ej('text/html, application/json'), ej('text/html;q=0.1, application/json;q=0.2'), ej('text/html;q=zz, application/json;q=0.2'), ej(undefined, true), ej('*/*', true), ej('*', true), ej('*/*', true, true), ej('*/*'), ej('text/html', true), ej('application/problem+JSON'), ej('text/x-json')], [true, false, true, true, true, true, true, false, false, false, true, false])
// validateSet بلغته، والعودة بلا صفحةٍ سابقة
const SET = { rules: { a: 'required' }, messages: { ar: { 'a.required': 'ع' }, en: { 'a.required': 'E' } } }
const answer = async (o, h = {}) => { const [c, out] = ctx('{}', h); await handle(c, { db, ...o }, (x) => x.validateSet(SET)); return out }
eq('set ar', JSON.parse((await answer({ locale: 'ar' }, { accept: 'application/json' })).body).message, 'ع'); eq('set en', JSON.parse((await answer({ locale: 'en' }, { accept: 'application/json' })).body).message, 'E')
eq('back', [(await answer({ locale: 'ar' })).headers.location, (await answer({ locale: 'ar', base: 'http://h' })).headers.location, (await answer({ locale: 'ar', base: 'http://h', session: { sid: null, data: { _previous: { url: 'http://h/p' } } } })).headers.location], ['/', 'http://h', 'http://h/p'])
eq('other errors pass', await handle(ctx('{}')[0], { db, locale: 'ar' }, () => { throw new TypeError('x') }).catch((e) => e.name), 'TypeError')
// الوميض
const sid = 'c1unit'.padEnd(40, 'z'), put = (s) => q('insert into sessions (id, payload, last_activity) values ($1, $2, 1) on conflict (id) do update set payload = excluded.payload, last_activity = 1', [sid, Buffer.from(s).toString('base64')]), get = async () => { const x = (await q('select payload, last_activity from sessions where id = $1', [sid]))[0]; return [Buffer.from(x.payload, 'base64').toString(), Number(x.last_activity) > 1] }
const E = { b: ['1'], 'a.0': ['2'] }, OLD = PhpArray.of([['z', '\0é'], ['a', 1]])
await put('{"_token":"t","_flash":{"old":["toast","errors","_old_input"],"new":[]},"toast":{"msg":"x"},"errors":{"other":{"format":":message","messages":{"q":["w"]}}},"_old_input":{"k":1}}')
await flashInvalid(db, sid, 'default', E, OLD)
eq('flash merges bags, keeps order', await get(), ['{"_token":"t","_flash":{"old":["toast","_old_input","errors"],"new":[]},"toast":{"msg":"x"},"errors":{"other":{"format":":message","messages":{"q":["w"]}},"default":{"format":":message","messages":{"b":["1"],"a.0":["2"]}}},"_old_input":{"z":"\\u0000\\u00e9","a":1}}', true])
for (const p of ['[]', '{"_flash":5}', '{"_flash":{"old":7}}', '5']) { await put(p); await flashInvalid(db, sid, 'default', { a: ['x'] }, new PhpArray()); const s = jsonDecode((await get())[0]); eq(`flash on ${p}`, [jsonEncode(s.get('_flash')), jsonEncode(s.get('errors'))], ['{"old":["_old_input","errors"],"new":[]}', '{"default":{"format":":message","messages":{"a":["x"]}}}']) }
await put('{}'); await Promise.all(Array.from({ length: 12 }, (_, i) => flashInvalid(db, sid, `b${i}`, { a: ['x'] }, new PhpArray())))
eq('12 concurrent writers lose nothing', jsonDecode((await get())[0]).get('errors').size, 12)
await flashInvalid(db, 'nosuch', 'default', { a: ['x'] }, new PhpArray())
// اتّصالُ المتحكّم داخل معاملته: لا begin ولا commit من هنا؛ وPool: معاملةٌ تُغلق ويُعاد الاتّصال حتى عند الخطأ
const spy = (fail) => { const log = []; const c = { query: async (s) => { log.push(s.split(' ')[0]); if (fail && s.startsWith('update')) throw new Error('boom'); return { rows: [{ payload: Buffer.from('{}').toString('base64') }] } }, release: () => log.push('release') }; return [log, c] }
{ const [log, c] = spy(); await flashInvalid(c, 's', 'd', {}, new PhpArray()); eq('client', log, ['select', 'update']) }
{ const [log, c] = spy(); await flashInvalid({ ...c, connect: async () => c }, 's', 'd', {}, new PhpArray()); eq('connected client (has connect)', log, ['select', 'update']) }
{ const [log, c] = spy(); await flashInvalid({ connect: async () => c, totalCount: 0 }, 's', 'd', {}, new PhpArray()); eq('pool', log, ['begin', 'select', 'update', 'commit', 'release']) }
{ const [log, c] = spy(true); eq('pool error', [await flashInvalid({ connect: async () => c, totalCount: 0 }, 's', 'd', {}, new PhpArray()).catch((e) => e.message), log], ['boom', ['begin', 'select', 'update', 'rollback', 'release']]) }
await q('delete from sessions where id = $1', [sid]); await db.end()
console.log(`http unit: ${n} فحصًا، ${bad} فرق`)
process.exit(bad ? 1 : 0)
