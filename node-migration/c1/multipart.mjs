// C1 — تفسير multipart أمام محلّل PHP نفسه (rfc1867): أجسامٌ مكتوبة ومولَّدة تُرسل إلى خادم PHP المدمج، ويُقارن ‎$_POST‎ و‎$_FILES‎ بناتج parseMultipart.
//   node c1/multipart.mjs            يسجّل من PHP ويقارن            --replay [--first]  من التسجيل وحده
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { POC, V, mulberry32 } from './lib/codec.mjs'
const { parseMultipart, boundaryOf } = await V('multipart.ts'), { PhpArray, toBytes } = await V('php.ts')
const LIMITS = { maxFile: 64, maxFiles: 3 }, dir = resolve(POC, 'c1/results'), store = resolve(dir, 'multipart.json'), show = Number(process.env.C1_SHOW ?? 12)
const replay = process.argv.includes('--replay'), first = process.argv.includes('--first')
const T = 'multipart/form-data; boundary=B', cases = [], add = (body, type = T) => cases.push({ type, body: Buffer.from(body, 'latin1').toString('base64') })
const part = (disp, value, more = '', nl = '\r\n') => `--B${nl}Content-Disposition: form-data; ${disp}${more}${nl}${nl}${value}${nl}`, END = '--B--\r\n'
const one = (disp, more) => add(part(disp, '1', more) + part('name="z"', '2') + END)
// معاملات الرأس
for (const d of ['name=q\xc2\xa0r', 'name=\xc2\xa0q', '\xc2\xa0name=q', 'name="q[\xc2\xa0a]"; filename="f"', 'name="q[\xe2\x80\x83]"; filename="f"', 'name=\xe3\x80\x80q; filename=\xc2\xa0f', 'name=q\vr', 'name=q', 'name="q"', "name='q r'", 'name= "q"', 'name=q r', 'name="q', 'name="a\\"b"', 'name="a\\";b"', 'name="a\\\\"', 'name="a\\\\";name="b"', "name='a\\'b'", "name='a\"b'", 'name=a\\\\b', 'name=a\\"b', 'NAME=q', 'name=""', 'name=', 'name', 'q', '', 'name="q"; name', 'name="q";;name="r"', 'name="q"; name="r"', 'name="q";x="name=1"', '  name="q"', 'name ="q"', 'name="q" ;x', 'filename="f";name="q"', 'name="q"; filename', 'name="q"; filename=""', 'name="q"; filename="a/b.txt"', 'name="q"; filename="C:\\a\\b.txt"', 'name="q"; filename="a\\"b.txt"', 'name="q"; filename=x y', 'name="q"; filename="f', 'name="q\\', 'name="\xd8\xa7"', 'name="q"; filename="\xd8\xa7.txt"', 'name=;filename=f']) one(d)
// ترويسات الجزء
for (const h of ['\r\n\xc2\xa0X: 1', '\r\nContent-Type:\xc2\xa0a/b', '\r\n\vfolded', '\r\nContent-Type: text/plain', '\r\ncontent-type:text/plain;charset=x', '\r\nContent-Type: a/b\r\nContent-Type: c/d', '\r\nContent-Type: a/b\r\n c', '\r\nContent-Type:', '\r\nContent-Type: a/b ;x', '\r\n\tfilename="g"', '\r\nContent-Type : a/b', '\r\n: x', '\r\nnocolon', '\r\nContent-Disposition: form-data; name="other"']) { one('name="q"; filename="f"', h); one('name="q"', h) }
add('--B\r\nX: 1\r\n\r\n1\r\n' + part('name="z"', '2') + END); add('--B\r\n continued\r\nnocolon\r\nContent-Disposition: form-data; name="q"\r\n\r\n1\r\n' + END); add('--B\r\n\r\n1\r\n' + part('name="z"', '2') + END); add('--B\r\nContent-Disposition: x\r\n\r\n1\r\n' + part('name="z"', '2') + END)
// أسطرٌ وحدود
for (const v of ['', '\r\n', '\n', '\r', 'a\r', 'a\nb', '--B', 'x--B', '\r\n--Bx', '\n--B', '\r\n--B--', '\r\n--B \r\n', '\0', '\xff\xfe', '\r\n--', 'a'.repeat(9000)]) for (const nl of ['\r\n', '\n']) { add(part('name="q"', v, '', nl) + part('name="z"', '2') + END); add(part('name="q"; filename="f"', v.slice(0, 60), '', nl) + part('name="z"', '2') + END) }
for (const b of ['', '--B', '--B\r\n', '--B\n', '\r\n', END, 'pre\r\n', '--B \r\n', '-B\r\n', '--b\r\n']) { add(b); add(b + part('name="q"', '1') + END) }
for (const d of ['name="q"', 'name="q"; filename="f"']) { const s = part(d, 'abc') + END; for (let i = 0; i <= s.length; i++) add(s.slice(0, i)) }
// أقواس اسم الملفّ، والحجم والعدد
for (const k of ['q]', 'q[', 'q[]', 'q[a]b', 'q[a]b]', 'q[[a]]', 'q[a][b]', 'q[a', 'q[a][', 'q]a[', '[q]', 'q[a]]', 'q[a][]', 'q.a', 'q a[b.c]', 'q[ a]', 'q[  a ]', 'q[ ]', 'q[\ta]', 'q[x][ a]', 'q[ a.b c]']) { one(`name="${k}"; filename="f"`); one(`name="${k}"`) }
for (const n of [0, 1, 63, 64, 65]) for (const m of [null, '0', '-1', '63', '64', '65', '64 z', ' 64', 'z', '1e1', '999999999999999999999']) for (const k of ['MAX_FILE_SIZE', 'max_file_size']) add((m === null ? '' : part(`name="${k}"`, m)) + part('name="q"; filename="f"', 'a'.repeat(n)) + END)
for (let n = 1; n < 6; n++) for (const e of ['f', '']) add(part('name="e"; filename="' + e + '"', '') + Array.from({ length: n }, (_, i) => part(`name="q[]"; filename="f${i}"`, `${i}`)).join('') + part('name="z"', '2') + END)
for (let n = 3; n < 5; n++) for (const v of ['a'.repeat(65), 'x']) add(part('name="bad"; filename="f"', v) + part('name="q["; filename="f"', '1') + Array.from({ length: n }, (_, i) => part(`name="q[]"; filename="f${i}"`, `${i}`)).join('') + END)
// نوع الطلب
for (const t of ['multipart/form-data; boundary="B"', 'multipart/form-data; boundary=B; x=1', 'multipart/form-data; boundary=B,x', 'multipart/form-data; BOUNDARY=B', 'multipart/form-data; boundary = B', 'multipart/form-data; boundary="B', 'multipart/form-data; boundary=', 'multipart/form-data; boundary', 'multipart/form-data;x=1;boundary=B', 'multipart/form-data; boundary=B ', 'multipart/form-data; xboundary=B', 'multipart/form-data; boundaryx=B', "multipart/form-data; boundary='B'"]) add(part('name="q"', '1') + END, t)
// عشوائيّ
const r = mulberry32(77), pick = (a) => a[Math.floor(r() * a.length)]
const N = 1500 * Number(process.env.C1_SCALE ?? 1)
const BITS = ['--B', '--B', '--B', '--', '\r\n', '\r\n', '\r\n', '\r\n\r\n', '\n', '\r', 'Content-Disposition: form-data; ', 'Content-Disposition: form-data; ', 'Content-Type: a/b', 'name="q"', 'name="a[b]"', 'name="a[]"', 'name=c', '; filename="f"', '; filename=""', 'x', '"', "'", '\\', ';', '=', ' ', '--B--', ':']
for (let i = 0; i < N; i++) add(Array.from({ length: 1 + Math.floor(r() * 9) }, () => (r() < 0.5 ? part(pick(['name="q"', 'name="a[b]"', 'name="a[]"', 'name="q"; filename="f"', 'name="a[]"; filename=""', 'name="a[]"; filename="g"']), pick(['1', '', 'x\r\n', 'a'.repeat(65)]), '', pick(['\r\n', '\r\n', '\n'])) : pick(BITS))).join('') + pick([END, '', '--B']))

let rec
if (replay) rec = JSON.parse(readFileSync(store, 'utf8'))
else {
  mkdirSync(dir, { recursive: true })
  const port = await new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)) }) })
  const server = spawn('php', ['-d', 'upload_max_filesize=64', '-d', 'max_file_uploads=3', '-d', 'display_errors=0', '-d', 'display_startup_errors=0', '-d', 'log_errors=0', '-S', `127.0.0.1:${port}`, resolve(POC, 'c1/multipart.php')], { stdio: 'ignore' })
  const agent = new http.Agent({ keepAlive: false })
  const send = (c) => new Promise((ok, no) => { const body = Buffer.from(c.body, 'base64'); const h = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/', agent, headers: { 'Content-Type': c.type, 'Content-Length': body.length } }, (x) => { const b = []; x.on('data', (d) => b.push(d)); x.on('end', () => ok(Buffer.concat(b).toString())) }); h.on('error', no); h.end(body) })
  try {
    for (let i = 0; ; i++) try { await send(cases[0]); break } catch (e) { if (i > 50) throw e; await new Promise((ok) => setTimeout(ok, 100)) }
    rec = []
    for (const c of cases) rec.push({ ...c, out: await send(c) })
  } finally { server.kill() }
  writeFileSync(store, JSON.stringify(rec))
}
const hex = (s) => Buffer.from(toBytes(s)).toString('hex')
const dump = (v) => (v instanceof PhpArray ? [...v.entries()].map(([k, x]) => [hex(String(k)), dump(x)]) : hex(v))
let bad = 0
for (const { type, body, out } of rec) {
  const want = JSON.parse(out)
  // UPLOAD_ERR_NO_FILE ⇒ null عند FileBag؛ والملفّ الفاشل بلا نوعٍ ولا محتوى
  want.files = want.files.map(([p, n, t, e, s, m]) => (e === 4 ? [p, null] : [p, n, e, ...(e ? [] : [t || hex('application/octet-stream'), s, m])]))
  const b = boundaryOf(type), files = []
  const got = b === null ? { fields: new PhpArray(), files: new PhpArray() } : parseMultipart(Buffer.from(body, 'base64'), b, LIMITS)
  const walk = (v, p) => { if (v instanceof PhpArray) for (const [k, x] of v.entries()) walk(x, [...p, hex(String(k))]); else files.push(v === null ? [p, null] : [p, hex(v.name), v.error, ...(v.error ? [] : [hex(v.clientMime), v.size(), createHash('md5').update(v.bytes()).digest('hex')])]) }
  walk(got.files, [])
  const [a, z] = [JSON.stringify([want.post, want.files]), JSON.stringify([dump(got.fields), files])]
  if (a !== z) { bad++; if (first) process.exit(1); if (bad <= show) console.log(`DIFF ${type} ${JSON.stringify(Buffer.from(body, 'base64').toString('latin1').slice(0, 260))}\n  php=${a.slice(0, 400)}\n  ts =${z.slice(0, 400)}`) }
}
console.log(`multipart: ${rec.length} جسمًا، ${bad} فرق`)
process.exit(bad ? 1 : 0)
