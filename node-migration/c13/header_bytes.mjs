// هل تُسقط ترويسةٌ عربيّةٌ خادمَ Node كلَّه؟ خادمُ Adonis الحقيقيّ بمخرجه الحقيقيّ، بلا قاعدةٍ ولا مسارات المشروع.
// يبدأ بالشاهد العكسيّ: بلا الوسيط يجب أن يموت الخادم، وإلّا فالفحصُ لا يثبت شيئًا.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import http from 'node:http'
const here = fileURLToPath(import.meta.url), server = fileURLToPath(new URL('../server/', import.meta.url))
const AR = 'attachment; filename=فاتورة-١٢.pdf', DONE = Buffer.from('é', 'utf8').toString('latin1')
if (process.argv[2] === 'serve') {
  const { createRequire } = await import('node:module')
  const at = (m) => import(createRequire(server + 'package.json').resolve(m))
  const { ServerFactory } = await at('@adonisjs/http-server/factories')
  const { AppFactory } = await at('@adonisjs/core/factories/app')
  const app = new AppFactory().create(new URL('file://' + server), () => {})
  await app.init()
  const s = new ServerFactory().merge({ app }).create()
  if (process.argv[3] === 'with') s.use([() => import(server + 'app/middleware/header_bytes_middleware.ts')])
  const r = s.getRouter()
  r.get('/arabic', ({ response }) => response.header('content-disposition', AR).send('ok'))
  r.get('/cookies', ({ response }) => { response.append('set-cookie', 'a=ب'); response.append('set-cookie', 'c=d'); return response.send('ok') })
  r.get('/newline', ({ response }) => response.header('x-bad', 'a\r\nx-injected: 1').header('x-good', 'g').send('ok'))
  r.get('/bytes', ({ response }) => response.header('x-done', DONE).send('ok'))
  r.get('/stream', async ({ response }) => { const { Readable } = await import('node:stream'); response.header('content-disposition', AR); return response.stream(Readable.from([Buffer.from('ok')])) })
  r.get('/json', ({ response }) => response.header('x-name', 'سعود').json({ a: 'ب' }))
  r.get('/empty', ({ response }) => response.header('x-name', 'سعود').status(204).send(null))
  r.get('/framed', ({ response }) => response.header('content-security-policy', "frame-ancestors 'self' https://x.example").send('ok'))
  r.get('/own', ({ response }) => response.header('referrer-policy', 'no-referrer').send('ok'))
  r.get('/alive', () => 'alive')
  await s.boot()
  const h = http.createServer(s.handle.bind(s)).listen(0, '127.0.0.1', () => console.log('PORT ' + h.address().port))
} else {
  const get = (port, path) => new Promise((ok) => http.get({ host: '127.0.0.1', port, path }, (r) => { let b = ''; r.on('data', (x) => (b += x)).on('end', () => ok({ status: r.statusCode, h: r.headers, b })) }).on('error', (e) => ok({ dead: e.code })))
  const run = async (mode, probe) => {
    const p = spawn(process.execPath, ['--experimental-transform-types', '--import', server + 'node_modules/@poppinss/ts-exec/build/index.js', here, 'serve', mode], { env: { ...process.env, TS_EXEC_PWD: server }, stdio: ['ignore', 'pipe', 'pipe'] })
    let err = ''; p.stderr.on('data', (x) => (err += x))
    const port = await new Promise((ok, no) => { p.stdout.on('data', (x) => { const m = /PORT (\d+)/.exec(x); if (m) ok(+m[1]) }); p.on('exit', () => no(new Error('did not start: ' + err.slice(0, 800)))) })
    try { return await probe(port, () => err) } finally { p.kill() }
  }
  let bad = 0
  const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' :: ' + JSON.stringify(got)}`); if (!ok) bad++ }
  const text = (x) => Buffer.from(x ?? '', 'latin1').toString('utf8')
  for (const path of ['/arabic', '/newline']) await run('without', async (port, err) => {
    const before = await get(port, '/alive'); check('control: server answers before ' + path, before.b === 'alive', before)
    const x = await get(port, path); await new Promise((r) => setTimeout(r, 500)); const a = await get(port, '/alive')
    check(`control: without the middleware ${path} kills the server, by that header`, Boolean(a.dead) && /ERR_INVALID_CHAR/.test(err()), { x, a, err: err().slice(-600) })
  })
  await run('with', async (port) => {
    const a = await get(port, '/arabic'); check('arabic header arrives as UTF-8 bytes', a.status === 200 && text(a.h['content-disposition']) === AR, a)
    const c = await get(port, '/cookies'); check('two cookies, both kept', c.status === 200 && c.h['set-cookie']?.map(text).join('|') === 'a=ب|c=d', c)
    const n = await get(port, '/newline'); check('header with a new line dropped, nothing injected, others kept', n.status === 200 && !('x-bad' in n.h) && !('x-injected' in n.h) && n.h['x-good'] === 'g', n)
    const d = await get(port, '/bytes'); check('value already in bytes is not converted twice', text(d.h?.['x-done']) === 'é', d)
    const t = await get(port, '/stream'); check('streamed answer', t.status === 200 && t.b === 'ok' && text(t.h?.['content-disposition']) === AR, t)
    const j = await get(port, '/json'); check('json body and header both right', text(j.h?.['x-name']) === 'سعود' && j.b === '{"a":"ب"}', j)
    const e = await get(port, '/empty'); check('answer without a body', e.status === 204 && text(e.h?.['x-name']) === 'سعود', e)
    const S3 = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin' }, sealed = (x) => Object.entries(S3).every(([k, v]) => x.h?.[k] === v)
    check('security headers on every kind of answer', [a, c, n, t, j, e].every(sealed), [a, c, n, t, j, e].map((x) => x.h))
    const fr = await get(port, '/framed'), o = await get(port, '/own'); check('a page that names its framers gets no X-Frame-Options; a header already written stays', !('x-frame-options' in fr.h) && fr.h['x-content-type-options'] === 'nosniff' && o.h['referrer-policy'] === 'no-referrer', [fr.h, o.h])
    const l = await get(port, '/alive'); check('server alive afterwards', l.b === 'alive', l)
  })
  console.log(bad ? `FAIL  ${bad}` : 'PASS  header bytes'); process.exit(bad ? 1 : 0)
}
